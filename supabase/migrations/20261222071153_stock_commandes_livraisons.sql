-- Audit du 22/12/2026 : stock réservé, accord du client après pesée, livraisons, déclarations.

alter table public.commandes
  add column total_initial int,
  add column accord text check (accord in ('requis', 'accepte', 'refuse')),
  add column accord_le timestamptz,
  add column accord_par text check (accord_par in ('client', 'administration')),
  add column confirmee_le timestamptz,
  add column affectee_le timestamptz,
  add column parti_le timestamptz,
  add column echec_le timestamptz,
  add column echec_motif text;
update public.commandes set total_initial = total_produits where total_initial is null;
update public.commandes set confirmee_le = now() where statut in ('confirmee', 'preparation');

-- E1, E2 : une commande confirmée réserve son poids, pendant la durée prévue dans les réglages.
create index on public.commandes (confirmee_le) where statut in ('confirmee', 'preparation');
create function prive.reserve_g(p_produit uuid) returns int
language sql stable security definer set search_path = '' as $$
  select coalesce(sum(l.poids_g), 0)::int
  from public.lignes_commande l join public.commandes c on c.id = l.commande_id
  where l.produit_id = p_produit and c.statut in ('confirmee', 'preparation')
    and c.confirmee_le > now() - make_interval(hours => (select reservation_heures from public.reglages))
$$;
revoke all on function prive.reserve_g(uuid) from public;

-- Champ calculé lu par la boutique : stock moins réservations.
create function public.disponible_g(p public.produits) returns int
language sql stable security definer set search_path = '' as $$
  select greatest(p.stock_g - prive.reserve_g(p.id), 0)
$$;
revoke all on function public.disponible_g(public.produits) from public;
grant execute on function public.disponible_g(public.produits) to anon, authenticated;

create or replace function prive.sortir_fifo(p_produit uuid, p_poids_g int, p_type public.type_mouvement, p_motif text, p_cle uuid, p_vente uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  l record;
  v_nom text;
  v_stock bigint;
  v_reserve int;
  reste int := p_poids_g;
  prise int;
begin
  if p_poids_g is null or p_poids_g <= 0 then
    raise exception 'Le poids doit être supérieur à zéro.';
  end if;
  select nom into v_nom from public.produits where id = p_produit for update;
  if not found then
    raise exception 'Produit introuvable.';
  end if;
  if p_cle is not null and exists (select 1 from public.mouvements_stock where cle = p_cle) then
    return;
  end if;
  select coalesce(sum(restant_g), 0) into v_stock from public.lots where produit_id = p_produit;
  if v_stock < p_poids_g then
    raise exception 'Stock insuffisant pour %.', v_nom;
  end if;
  -- Une vente ne touche pas au poids réservé. Une perte, elle, s'enregistre toujours : c'est un fait.
  if p_type = 'vente' then
    v_reserve := prive.reserve_g(p_produit);
    if v_stock - v_reserve < p_poids_g then
      raise exception 'Stock insuffisant pour % : % kg sont réservés pour des commandes confirmées.', v_nom, replace(trim_scale(v_reserve / 1000.0)::text, '.', ',');
    end if;
  end if;
  for l in
    select id, restant_g from public.lots
    where produit_id = p_produit and restant_g > 0
    order by date_arrivee, cree_le, id
    for update
  loop
    prise := least(reste, l.restant_g);
    update public.lots set restant_g = restant_g - prise where id = l.id;
    insert into public.mouvements_stock (produit_id, lot_id, type, quantite_g, motif, auteur, cle, vente_id)
    values (p_produit, l.id, p_type, -prise, p_motif, auth.uid(), p_cle, p_vente);
    reste := reste - prise;
    exit when reste = 0;
  end loop;
end $$;

-- M4 : pas d'arrivage daté du futur (il fausserait l'ordre FIFO).
create function prive.controler_lot() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.date_arrivee > (now() at time zone 'Africa/Douala')::date then
    raise exception 'La date d''arrivée est dans le futur.';
  end if;
  return new;
end $$;
create trigger controler before insert on public.lots for each row execute function prive.controler_lot();

drop function public.passer_commande(jsonb, text, text, text, public.mode_paiement, uuid, text);
create function public.passer_commande(
  p_lignes jsonb, p_nom text, p_telephone text, p_adresse text, p_mode public.mode_paiement, p_cle uuid,
  p_note text default null, p_total_attendu int default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  c public.commandes;
  l record;
  p public.produits;
  v_tel text := regexp_replace(coalesce(p_telephone, ''), '\D', '', 'g');
  v_total int;
  v_frais int;
begin
  if p_cle is null or p_mode is null then
    raise exception 'Commande invalide.';
  end if;
  perform pg_advisory_xact_lock(hashtext('passer_commande'));
  select * into c from public.commandes where cle = p_cle;
  if found then
    return jsonb_build_object('jeton', c.jeton);
  end if;
  if v_tel like '237%' and length(v_tel) = 12 then
    v_tel := substr(v_tel, 4);
  end if;
  if v_tel !~ '^[26][0-9]{8}$' then
    raise exception 'Numéro de téléphone invalide (9 chiffres).';
  end if;
  if length(trim(coalesce(p_nom, ''))) not between 2 and 80 or length(trim(coalesce(p_adresse, ''))) not between 3 and 200 then
    raise exception 'Indiquez votre nom et votre adresse de livraison.';
  end if;
  if (select count(*) from public.commandes where telephone = v_tel and statut = 'nouvelle' and cree_le > now() - interval '1 hour') >= 3
     or (select count(*) from public.commandes where statut = 'nouvelle' and cree_le > now() - interval '2 hours') >= 100 then
    raise exception 'Trop de commandes en attente. Appelez la poissonnerie.';
  end if;
  insert into public.commandes (client_nom, telephone, adresse, note, mode, cle)
  values (trim(p_nom), v_tel, trim(p_adresse), nullif(left(trim(coalesce(p_note, '')), 300), ''), p_mode, p_cle)
  returning * into c;
  for l in select * from prive.lire_lignes(p_lignes) loop
    select * into p from public.produits where id = l.produit_id and actif;
    if not found or public.disponible_g(p) < l.poids_g then
      raise exception 'La quantité demandée n''est plus disponible%.', coalesce(' pour ' || p.nom, '');
    end if;
    insert into public.lignes_commande (commande_id, produit_id, nom, poids_g, prix_kg, montant)
    values (c.id, p.id, p.nom, l.poids_g, p.prix_kg, round(l.poids_g::numeric * p.prix_kg / 1000));
  end loop;
  select sum(montant) into v_total from public.lignes_commande where commande_id = c.id;
  select frais_livraison into v_frais from public.reglages;
  if p_total_attendu is not null and p_total_attendu <> v_total + v_frais then
    raise exception 'Les prix ont changé. Vérifiez le nouveau total avant de confirmer.';
  end if;
  update public.commandes set total_produits = v_total, total_initial = v_total, frais = v_frais, total = v_total + v_frais where id = c.id;
  return jsonb_build_object('jeton', c.jeton);
end $$;

create or replace function public.avancer_commande(p_commande uuid, p_statut public.statut_commande) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.commandes;
  l record;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  select * into c from public.commandes where id = p_commande for update;
  if not found then
    raise exception 'Commande introuvable.';
  end if;
  if not ((c.statut = 'nouvelle' and p_statut in ('attente', 'confirmee'))
       or (c.statut = 'attente' and p_statut = 'confirmee')
       or (c.statut = 'confirmee' and p_statut in ('preparation', 'confirmee'))
       or (c.statut = 'preparation' and p_statut = 'confirmee')) then
    raise exception 'Cette étape n''est pas possible pour cette commande.';
  end if;
  if p_statut = 'confirmee' then
    -- Sa propre réservation ne compte pas pendant la vérification (renouvellement).
    update public.commandes set confirmee_le = null where id = c.id;
    perform 1 from public.produits where id in (select produit_id from public.lignes_commande where commande_id = c.id) order by id for update;
    for l in select lc.nom, lc.poids_g, pr.id, pr.stock_g from public.lignes_commande lc
             join public.produits pr on pr.id = lc.produit_id where lc.commande_id = c.id loop
      if l.stock_g - prive.reserve_g(l.id) < l.poids_g then
        raise exception 'Stock insuffisant pour %.', l.nom;
      end if;
    end loop;
    update public.commandes set confirmee_le = now(), statut = case when c.statut = 'preparation' then c.statut else p_statut end where id = c.id;
  else
    update public.commandes set statut = p_statut where id = c.id;
  end if;
end $$;

-- E3 : au-delà du seuil d'écart, le client doit accepter le nouveau montant avant le départ.
create or replace function public.preparer_commande(p_commande uuid, p_lignes jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.commandes;
  v public.ventes;
  l record;
  o public.lignes_commande;
  v_total int;
  v_seuil int;
begin
  if not prive.est_vendeur() then
    raise exception 'Réservé au personnel de vente.' using errcode = '42501';
  end if;
  select * into c from public.commandes where id = p_commande for update;
  if not found or c.statut not in ('confirmee', 'preparation') then
    raise exception 'Cette commande n''est pas à préparer.';
  end if;
  -- La commande libère d'abord sa réservation : la sortie FIFO ne doit pas la compter contre elle-même.
  update public.commandes set statut = 'prete' where id = c.id;
  insert into public.ventes (canal, frais, vendeur_id) values ('en_ligne', c.frais, auth.uid()) returning * into v;
  for l in select * from prive.lire_lignes(p_lignes) order by 1 loop
    select * into o from public.lignes_commande where commande_id = c.id and produit_id = l.produit_id;
    if not found then
      raise exception 'Ce produit ne fait pas partie de la commande.';
    end if;
    insert into public.lignes_vente (vente_id, produit_id, nom, poids_declare_g, poids_g, prix_kg, montant)
    values (v.id, o.produit_id, o.nom, o.poids_g, l.poids_g, o.prix_kg, round(l.poids_g::numeric * o.prix_kg / 1000));
    perform prive.sortir_fifo(o.produit_id, l.poids_g, 'vente', null, null, v.id);
  end loop;
  select sum(montant) into v_total from public.lignes_vente where vente_id = v.id;
  update public.ventes set statut = 'validee', jour = (now() at time zone 'Africa/Douala')::date, validee_le = now(),
    facture = 'AN-' || to_char(now() at time zone 'Africa/Douala', 'YYYY') || '-' || lpad(nextval('public.numero_facture')::text, 5, '0'),
    total_brut = v_total, total = v_total
  where id = v.id;
  insert into public.paiements (vente_id, montant, mode, statut) values (v.id, v_total + c.frais, c.mode, 'en_attente');
  select seuil_ecart_pct into v_seuil from public.reglages;
  update public.commandes set vente_id = v.id,
    accord = case when abs(v_total - c.total_initial)::bigint * 100 > c.total_initial::bigint * v_seuil then 'requis' end,
    accord_le = null, accord_par = null, affectee_le = null, parti_le = null, echec_le = null, echec_motif = null
  where id = c.id;
end $$;

create function public.repondre_ecart(p_jeton uuid, p_accepte boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_accepte is null then
    raise exception 'Réponse invalide.';
  end if;
  update public.commandes set accord = case when p_accepte then 'accepte' else 'refuse' end, accord_le = now(), accord_par = 'client'
  where jeton = p_jeton and statut = 'prete' and accord = 'requis';
  if not found then
    raise exception 'Cette commande n''attend pas de réponse.';
  end if;
end $$;

create function public.enregistrer_accord(p_commande uuid, p_accepte boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  update public.commandes set accord = case when p_accepte then 'accepte' else 'refuse' end, accord_le = now(), accord_par = 'administration'
  where id = p_commande and statut = 'prete' and accord in ('requis', 'refuse') and p_accepte is not null;
  if not found then
    raise exception 'Cette commande n''attend pas d''accord.';
  end if;
end $$;

create function public.refaire_pesee(p_commande uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.commandes;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  select * into c from public.commandes where id = p_commande for update;
  if not found or c.statut <> 'prete' or c.vente_id is null then
    raise exception 'Seule une commande prête peut être pesée à nouveau.';
  end if;
  if exists (select 1 from public.paiements where vente_id = c.vente_id and statut = 'paye') then
    raise exception 'Le paiement est déjà encaissé : annulez la commande.';
  end if;
  perform prive.annuler_vente(c.vente_id, 'Nouvelle pesée de la commande ' || c.numero, true);
  update public.commandes set statut = 'preparation', vente_id = null, accord = null, accord_le = null, accord_par = null,
    total_produits = total_initial, total = total_initial + frais, confirmee_le = now(), affectee_le = null
  where id = c.id;
end $$;

-- E8 : livraison affectée, en cours, échouée.
create or replace function public.envoyer_en_livraison(p_commande uuid, p_livreur uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.commandes;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if p_livreur is not null and not exists (select 1 from public.profils where id = p_livreur and actif and role = 'livreur') then
    raise exception 'Livreur inconnu.';
  end if;
  select * into c from public.commandes where id = p_commande for update;
  if not found or c.statut not in ('prete', 'livraison') then
    raise exception 'La commande n''est pas prête.';
  end if;
  if c.accord in ('requis', 'refuse') then
    raise exception 'Le client doit d''abord accepter le nouveau montant.';
  end if;
  update public.commandes set statut = 'livraison', livreur_id = p_livreur, affectee_le = coalesce(affectee_le, now()),
    parti_le = now(), echec_le = null, echec_motif = null
  where id = c.id;
end $$;

create function public.affecter_livreur(p_commande uuid, p_livreur uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profils where id = p_livreur and actif and role = 'livreur') then
    raise exception 'Livreur inconnu.';
  end if;
  update public.commandes set livreur_id = p_livreur, affectee_le = now(), echec_le = null, echec_motif = null
  where id = p_commande and statut = 'prete';
  if not found then
    raise exception 'La commande n''est pas prête.';
  end if;
end $$;

create function public.demarrer_livraison(p_commande uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.commandes;
begin
  select * into c from public.commandes where id = p_commande for update;
  if not found or not coalesce(prive.est_admin() or (prive.mon_role() = 'livreur' and c.livreur_id = auth.uid()), false) then
    raise exception 'Cette livraison ne vous est pas affectée.' using errcode = '42501';
  end if;
  if c.statut <> 'prete' or c.affectee_le is null then
    raise exception 'Cette commande n''est pas à livrer.';
  end if;
  if c.accord in ('requis', 'refuse') then
    raise exception 'Le client doit d''abord accepter le nouveau montant.';
  end if;
  update public.commandes set statut = 'livraison', parti_le = now() where id = c.id;
end $$;

create function public.signaler_echec_livraison(p_commande uuid, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.commandes;
begin
  select * into c from public.commandes where id = p_commande for update;
  if not found or not coalesce(prive.est_admin() or (prive.mon_role() = 'livreur' and c.livreur_id = auth.uid()), false) then
    raise exception 'Cette livraison ne vous est pas affectée.' using errcode = '42501';
  end if;
  if c.statut <> 'livraison' then
    raise exception 'Cette commande n''est pas en livraison.';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez pourquoi la livraison a échoué.';
  end if;
  update public.commandes set statut = 'prete', echec_le = now(), echec_motif = left(trim(p_motif), 200), affectee_le = null where id = c.id;
end $$;

-- M1, M2 : le vendeur ne voit plus les coordonnées des clients ; le livreur, seulement ses livraisons en cours ou du jour.
drop policy lecture on public.commandes;
create policy lecture on public.commandes for select to authenticated using (
  (select prive.est_admin())
  or ((select prive.mon_role()) = 'livreur' and livreur_id = (select auth.uid())
      and (statut in ('prete', 'livraison') or (statut = 'livree' and livree_le > now() - interval '1 day'))));

create function public.commandes_a_preparer() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not prive.est_vendeur() then
    raise exception 'Réservé au personnel de vente.' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'numero', c.numero, 'statut', c.statut, 'client', split_part(c.client_nom, ' ', 1), 'note', c.note,
      'lignes', (select jsonb_agg(jsonb_build_object('produit_id', l.produit_id, 'nom', l.nom, 'poids_g', l.poids_g, 'prix_kg', l.prix_kg) order by l.id)
                 from public.lignes_commande l where l.commande_id = c.id)) order by c.cree_le), '[]'::jsonb)
    from public.commandes c where c.statut in ('confirmee', 'preparation'));
end $$;

create or replace function public.consulter_commande(p_jeton uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'numero', c.numero, 'statut', c.statut, 'date', c.cree_le, 'mode', c.mode, 'paiement', p.statut,
    'total_produits', coalesce(v.total, c.total_produits), 'frais', c.frais, 'total', coalesce(v.total + v.frais, c.total),
    'total_initial', c.total_initial + c.frais, 'accord', c.accord, 'echec', c.echec_le is not null, 'affectee', c.affectee_le is not null,
    'pesee', c.vente_id is not null,
    'lignes', case when c.vente_id is null then
      (select jsonb_agg(jsonb_build_object('produit_id', l.produit_id, 'nom', l.nom, 'poids_g', l.poids_g, 'montant', l.montant) order by l.id) from public.lignes_commande l where l.commande_id = c.id)
      else (select jsonb_agg(jsonb_build_object('produit_id', l.produit_id, 'nom', l.nom, 'poids_g', l.poids_g, 'montant', l.montant) order by l.id) from public.lignes_vente l where l.vente_id = c.vente_id) end)
  from public.commandes c
  left join public.ventes v on v.id = c.vente_id
  left join public.paiements p on p.vente_id = c.vente_id
  where c.jeton = p_jeton
$$;

-- M3 : une déclaration au comptoir expire.
create or replace function public.consulter_vente(p_jeton uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'statut', case when v.statut = 'a_valider' and v.cree_le < now() - make_interval(hours => (select declaration_heures from public.reglages))
                   then 'expiree' else v.statut::text end,
    'numero', v.numero_attente, 'facture', v.facture,
    'date', coalesce(v.validee_le, v.cree_le), 'total_brut', v.total_brut, 'remise', v.remise, 'frais', v.frais, 'total', v.total + v.frais,
    'mode', p.mode, 'paiement', p.statut,
    'lignes', (select coalesce(jsonb_agg(jsonb_build_object('nom', l.nom, 'poids_g', l.poids_g, 'prix_kg', l.prix_kg, 'montant', l.montant) order by l.id), '[]'::jsonb)
               from public.lignes_vente l where l.vente_id = v.id))
  from public.ventes v left join public.paiements p on p.vente_id = v.id
  where v.jeton = p_jeton
$$;

create or replace function public.valider_vente(
  p_vente uuid, p_lignes jsonb, p_mode public.mode_paiement, p_paye boolean, p_cle uuid,
  p_promotion uuid default null, p_reference text default null
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v public.ventes;
  r public.promotions;
  l record;
  p public.produits;
  v_declare jsonb := '{}';
  v_brut int;
  v_base int;
  v_remise int := 0;
  v_statut public.statut_paiement;
  v_ref text := case when p_mode = 'orange_money' then nullif(trim(p_reference), '') end;
  v_jour date := (now() at time zone 'Africa/Douala')::date;
  v_contrainte text;
begin
  if not prive.est_vendeur() then
    raise exception 'Réservé au personnel de vente.' using errcode = '42501';
  end if;
  if p_cle is null or p_mode is null then
    raise exception 'Demande invalide.';
  end if;
  perform pg_advisory_xact_lock(hashtext(p_cle::text));
  select * into v from public.ventes where cle_validation = p_cle;
  if found then
    return jsonb_build_object('id', v.id, 'jeton', v.jeton);
  end if;
  -- Orange Money encaissé par l'administratrice : la référence peut être exigée (réglage).
  if p_mode = 'orange_money' and coalesce(p_paye, false) and v_ref is null and (select reference_om_obligatoire from public.reglages) then
    raise exception 'Indiquez le numéro de la transaction Orange Money.';
  end if;
  if p_vente is null then
    insert into public.ventes default values returning * into v;
  else
    select * into v from public.ventes where id = p_vente for update;
    if not found then
      raise exception 'Demande introuvable.';
    end if;
    if v.statut <> 'a_valider' then
      raise exception 'Cette vente a déjà été traitée.';
    end if;
    if v.cree_le < now() - make_interval(hours => (select declaration_heures from public.reglages)) then
      raise exception 'Cette demande a expiré. Faites une nouvelle vente.';
    end if;
    select coalesce(jsonb_object_agg(produit_id, poids_declare_g), '{}') into v_declare
    from public.lignes_vente where vente_id = v.id;
    delete from public.lignes_vente where vente_id = v.id;
  end if;

  -- Toujours dans le même ordre de produits, pour que deux caisses ne se bloquent pas
  for l in select * from prive.lire_lignes(p_lignes) order by 1 loop
    select * into p from public.produits where id = l.produit_id;
    if not found then
      raise exception 'Produit introuvable.';
    end if;
    insert into public.lignes_vente (vente_id, produit_id, nom, poids_declare_g, poids_g, prix_kg, montant)
    values (v.id, p.id, p.nom, (v_declare ->> p.id::text)::int, l.poids_g, p.prix_kg, round(l.poids_g::numeric * p.prix_kg / 1000));
    perform prive.sortir_fifo(p.id, l.poids_g, 'vente', null, null, v.id);
  end loop;
  select sum(montant) into v_brut from public.lignes_vente where vente_id = v.id;

  if p_promotion is not null then
    select * into r from public.promotions where id = p_promotion for update;
    if not found or not r.actif or (r.debut is not null and v_jour < r.debut) or (r.fin is not null and v_jour > r.fin)
       or (r.limite is not null and r.utilisations >= r.limite) then
      raise exception 'Cette réduction n''est pas disponible.';
    end if;
    if v_brut < r.minimum then
      raise exception 'Le montant minimum de cette réduction n''est pas atteint.';
    end if;
    if r.produit_id is null then
      v_base := v_brut;
    else
      select coalesce(sum(montant), 0) into v_base from public.lignes_vente where vente_id = v.id and produit_id = r.produit_id;
      if v_base = 0 then
        raise exception 'Cette réduction ne concerne aucun produit de la vente.';
      end if;
    end if;
    v_remise := case r.type when 'pourcentage' then round(v_base::numeric * r.valeur / 100) else least(r.valeur, v_base) end;
    update public.promotions set utilisations = utilisations + 1 where id = r.id;
  end if;

  update public.ventes set
    statut = 'validee', jour = v_jour, validee_le = now(), vendeur_id = auth.uid(), cle_validation = p_cle,
    facture = 'AN-' || to_char(v_jour, 'YYYY') || '-' || lpad(nextval('public.numero_facture')::text, 5, '0'),
    total_brut = v_brut, remise = v_remise, total = v_brut - v_remise, promotion_id = p_promotion
  where id = v.id;

  -- Orange Money déclaré par un vendeur reste à vérifier par l'administratrice
  v_statut := case
    when not coalesce(p_paye, false) then 'en_attente'
    when p_mode = 'especes' or prive.est_admin() then 'paye'
    else 'verification' end;
  insert into public.paiements (vente_id, montant, mode, statut, reference, confirme_par, confirme_le)
  values (v.id, v_brut - v_remise, p_mode, v_statut, v_ref,
          case when v_statut = 'paye' then auth.uid() end, case when v_statut = 'paye' then now() end);
  return jsonb_build_object('id', v.id, 'jeton', v.jeton);
exception when unique_violation then
  get stacked diagnostics v_contrainte = constraint_name;
  if v_contrainte = 'paiements_reference_key' then
    raise exception 'Cette référence Orange Money a déjà été utilisée.';
  end if;
  raise;
end $$;

revoke all on function public.passer_commande(jsonb, text, text, text, public.mode_paiement, uuid, text, int), public.repondre_ecart(uuid, boolean),
  public.enregistrer_accord(uuid, boolean), public.refaire_pesee(uuid), public.affecter_livreur(uuid, uuid), public.demarrer_livraison(uuid),
  public.signaler_echec_livraison(uuid, text), public.commandes_a_preparer() from public, anon, authenticated;
grant execute on function public.passer_commande(jsonb, text, text, text, public.mode_paiement, uuid, text, int), public.repondre_ecart(uuid, boolean)
  to anon, authenticated;
grant execute on function public.enregistrer_accord(uuid, boolean), public.refaire_pesee(uuid), public.affecter_livreur(uuid, uuid),
  public.demarrer_livraison(uuid), public.signaler_echec_livraison(uuid, text), public.commandes_a_preparer() to authenticated;
