-- Phase 3 : ventes au comptoir, paiements et réductions.

create type public.statut_vente as enum ('a_valider', 'validee', 'annulee');
create type public.mode_paiement as enum ('especes', 'orange_money');
create type public.statut_paiement as enum ('en_attente', 'verification', 'paye', 'echoue', 'rembourse');
create type public.type_reduction as enum ('pourcentage', 'montant');

create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (length(trim(nom)) > 0),
  type public.type_reduction not null,
  valeur int not null check (valeur > 0),
  minimum int not null default 0 check (minimum >= 0),
  produit_id uuid references public.produits (id) on delete cascade,
  debut date,
  fin date,
  limite int check (limite > 0),
  utilisations int not null default 0,
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  check (type <> 'pourcentage' or valeur <= 100),
  check (fin is null or debut is null or fin >= debut)
);

create sequence public.numero_facture;

create table public.ventes (
  id uuid primary key default gen_random_uuid(),
  jeton uuid not null unique default gen_random_uuid(),
  statut public.statut_vente not null default 'a_valider',
  jour date not null default (now() at time zone 'Africa/Douala')::date,
  numero_attente int,
  facture text unique,
  total_brut int not null default 0,
  remise int not null default 0,
  total int not null default 0 check (total >= 0),
  promotion_id uuid references public.promotions (id) on delete set null,
  vendeur_id uuid,
  cle_declaration uuid unique,
  cle_validation uuid unique,
  cree_le timestamptz not null default now(),
  validee_le timestamptz,
  annulee_le timestamptz,
  motif_annulation text
);

create table public.lignes_vente (
  id bigint generated always as identity primary key,
  vente_id uuid not null references public.ventes (id) on delete cascade,
  produit_id uuid not null references public.produits (id) on delete restrict,
  nom text not null,
  poids_declare_g int,
  poids_g int not null check (poids_g > 0),
  prix_kg int not null,
  montant int not null,
  unique (vente_id, produit_id)
);

create table public.paiements (
  id uuid primary key default gen_random_uuid(),
  vente_id uuid not null unique references public.ventes (id) on delete restrict,
  montant int not null check (montant >= 0),
  mode public.mode_paiement not null,
  statut public.statut_paiement not null,
  reference text unique,
  confirme_par uuid,
  confirme_le timestamptz,
  cree_le timestamptz not null default now()
);

alter table public.mouvements_stock add column vente_id uuid references public.ventes (id) on delete restrict;

create index on public.mouvements_stock (vente_id);
create index on public.lignes_vente (produit_id);
create index on public.ventes (statut, cree_le desc);
create index on public.ventes (vendeur_id, validee_le desc);
create index on public.ventes (promotion_id);
create index on public.promotions (produit_id);

-- La sortie FIFO retient désormais la vente, et nomme le produit en cas de manque.
drop function prive.sortir_fifo(uuid, int, public.type_mouvement, text, uuid);
create function prive.sortir_fifo(p_produit uuid, p_poids_g int, p_type public.type_mouvement, p_motif text, p_cle uuid, p_vente uuid default null)
returns void language plpgsql security definer set search_path = '' as $$
declare
  l record;
  v_nom text;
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
  if (select coalesce(sum(restant_g), 0) from public.lots where produit_id = p_produit) < p_poids_g then
    raise exception 'Stock insuffisant pour %.', v_nom;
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
revoke all on function prive.sortir_fifo(uuid, int, public.type_mouvement, text, uuid, uuid) from public;

-- Vérifie la liste reçue d'un téléphone : seuls le produit et le poids sont acceptés, jamais un prix.
create function prive.lire_lignes(p_lignes jsonb)
returns table (produit_id uuid, poids_g int) language plpgsql stable set search_path = '' as $$
begin
  if p_lignes is null or jsonb_typeof(p_lignes) <> 'array' or jsonb_array_length(p_lignes) not between 1 and 30 then
    raise exception 'Choisissez au moins un produit.';
  end if;
  if exists (select 1 from jsonb_array_elements(p_lignes) x
             where (x ->> 'poids_g') is null or (x ->> 'poids_g')::numeric not between 50 and 500000) then
    raise exception 'Un poids est manquant ou hors limites.';
  end if;
  if (select count(distinct x ->> 'produit_id') from jsonb_array_elements(p_lignes) x) <> jsonb_array_length(p_lignes) then
    raise exception 'Un produit est en double.';
  end if;
  return query select (x ->> 'produit_id')::uuid, round((x ->> 'poids_g')::numeric)::int from jsonb_array_elements(p_lignes) x;
end $$;

-- Déclaration du client au comptoir (sans compte)
create function public.declarer_achat(p_lignes jsonb, p_cle uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v public.ventes;
  l record;
  p public.produits;
  v_jour date := (now() at time zone 'Africa/Douala')::date;
begin
  if p_cle is null then
    raise exception 'Demande invalide.';
  end if;
  perform pg_advisory_xact_lock(hashtext('declarer_achat'));
  select * into v from public.ventes where cle_declaration = p_cle;
  if found then
    return jsonb_build_object('jeton', v.jeton, 'numero', v.numero_attente);
  end if;
  -- Garde-fou contre les envois abusifs
  if (select count(*) from public.ventes where statut = 'a_valider' and cree_le > now() - interval '2 hours') >= 100 then
    raise exception 'Trop de demandes en attente. Adressez-vous directement au vendeur.';
  end if;
  insert into public.ventes (cle_declaration, numero_attente)
  values (p_cle, (select coalesce(max(numero_attente), 0) + 1 from public.ventes where jour = v_jour))
  returning * into v;
  for l in select * from prive.lire_lignes(p_lignes) loop
    select * into p from public.produits where id = l.produit_id and actif;
    if not found then
      raise exception 'Un produit choisi n''est plus disponible.';
    end if;
    insert into public.lignes_vente (vente_id, produit_id, nom, poids_declare_g, poids_g, prix_kg, montant)
    values (v.id, p.id, p.nom, l.poids_g, l.poids_g, p.prix_kg, round(l.poids_g::numeric * p.prix_kg / 1000));
  end loop;
  update public.ventes set total_brut = t.s, total = t.s
  from (select sum(montant)::int s from public.lignes_vente where vente_id = v.id) t
  where id = v.id;
  return jsonb_build_object('jeton', v.jeton, 'numero', v.numero_attente);
end $$;

-- Consultation par le lien personnel : aucune donnée interne (vendeur, coûts, références)
create function public.consulter_vente(p_jeton uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'statut', v.statut, 'numero', v.numero_attente, 'facture', v.facture,
    'date', coalesce(v.validee_le, v.cree_le), 'total_brut', v.total_brut, 'remise', v.remise, 'total', v.total,
    'mode', p.mode, 'paiement', p.statut,
    'lignes', (select coalesce(jsonb_agg(jsonb_build_object('nom', l.nom, 'poids_g', l.poids_g, 'prix_kg', l.prix_kg, 'montant', l.montant) order by l.id), '[]'::jsonb)
               from public.lignes_vente l where l.vente_id = v.id))
  from public.ventes v left join public.paiements p on p.vente_id = v.id
  where v.jeton = p_jeton
$$;

-- Validation par le personnel : prix, réduction, stock et paiement dans une seule transaction
create function public.valider_vente(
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
  v_jour date := (now() at time zone 'Africa/Douala')::date;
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
  values (v.id, v_brut - v_remise, p_mode, v_statut, nullif(trim(p_reference), ''),
          case when v_statut = 'paye' then auth.uid() end, case when v_statut = 'paye' then now() end);
  return jsonb_build_object('id', v.id, 'jeton', v.jeton);
exception when unique_violation then
  raise exception 'Cette référence Orange Money a déjà été utilisée.';
end $$;

create function public.rejeter_demande(p_vente uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_vendeur() then
    raise exception 'Réservé au personnel de vente.' using errcode = '42501';
  end if;
  update public.ventes set statut = 'annulee', annulee_le = now(), vendeur_id = auth.uid(), motif_annulation = 'Demande rejetée'
  where id = p_vente and statut = 'a_valider';
  if not found then
    raise exception 'Cette demande a déjà été traitée.';
  end if;
end $$;

create function public.confirmer_paiement(p_vente uuid, p_reference text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  update public.paiements set statut = 'paye', confirme_par = auth.uid(), confirme_le = now(),
    reference = coalesce(nullif(trim(p_reference), ''), reference)
  where vente_id = p_vente and statut in ('en_attente', 'verification');
  if not found then
    raise exception 'Aucun paiement à confirmer pour cette vente.';
  end if;
exception when unique_violation then
  raise exception 'Cette référence Orange Money a déjà été utilisée.';
end $$;

-- Annulation : la marchandise retourne dans ses lots d'origine et le paiement est régularisé
create function public.annuler_vente(p_vente uuid, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.ventes;
  m record;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  select * into v from public.ventes where id = p_vente for update;
  if not found or v.statut <> 'validee' then
    raise exception 'Seule une vente validée peut être annulée.';
  end if;
  perform 1 from public.produits where id in (select produit_id from public.lignes_vente where vente_id = v.id) order by id for update;
  for m in select * from public.mouvements_stock where vente_id = v.id and type = 'vente' loop
    update public.lots set restant_g = restant_g - m.quantite_g where id = m.lot_id;
    insert into public.mouvements_stock (produit_id, lot_id, type, quantite_g, motif, auteur, vente_id)
    values (m.produit_id, m.lot_id, 'annulation', -m.quantite_g, p_motif, auth.uid(), v.id);
  end loop;
  update public.promotions set utilisations = greatest(utilisations - 1, 0) where id = v.promotion_id;
  update public.paiements set statut = case when statut = 'paye' then 'rembourse'::public.statut_paiement else 'echoue' end where vente_id = v.id;
  update public.ventes set statut = 'annulee', annulee_le = now(), motif_annulation = p_motif where id = v.id;
end $$;

create function prive.est_vendeur() returns boolean
language sql stable set search_path = '' as
$$ select coalesce(prive.mon_role() in ('admin', 'vendeur'), false) $$;
grant execute on function prive.est_vendeur() to authenticated;

revoke all on function public.declarer_achat(jsonb, uuid), public.consulter_vente(uuid),
  public.valider_vente(uuid, jsonb, public.mode_paiement, boolean, uuid, uuid, text),
  public.rejeter_demande(uuid), public.confirmer_paiement(uuid, text), public.annuler_vente(uuid, text) from public, anon, authenticated;
grant execute on function public.declarer_achat(jsonb, uuid), public.consulter_vente(uuid) to anon, authenticated;
grant execute on function public.valider_vente(uuid, jsonb, public.mode_paiement, boolean, uuid, uuid, text),
  public.rejeter_demande(uuid), public.confirmer_paiement(uuid, text), public.annuler_vente(uuid, text) to authenticated;

create trigger journal after insert or update or delete on public.promotions for each row execute function prive.journaliser();
create trigger journal after update on public.ventes for each row execute function prive.journaliser();
create trigger journal after update on public.paiements for each row execute function prive.journaliser();

revoke all on public.promotions, public.ventes, public.lignes_vente, public.paiements from anon, authenticated;
revoke all on sequence public.numero_facture from anon, authenticated;
grant select on public.promotions, public.ventes, public.lignes_vente, public.paiements to authenticated;
grant insert (nom, type, valeur, minimum, produit_id, debut, fin, limite, actif),
      update (nom, type, valeur, minimum, produit_id, debut, fin, limite, actif), delete on public.promotions to authenticated;

alter table public.promotions enable row level security;
alter table public.ventes enable row level security;
alter table public.lignes_vente enable row level security;
alter table public.paiements enable row level security;

create policy lecture on public.promotions for select to authenticated using ((select prive.est_vendeur()));
create policy ajout on public.promotions for insert to authenticated with check ((select prive.est_admin()));
create policy modification on public.promotions for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));
create policy suppression on public.promotions for delete to authenticated using ((select prive.est_admin()));

-- Le vendeur voit les demandes à traiter et ses propres ventes
create policy lecture on public.ventes for select to authenticated using (
  (select prive.est_admin()) or ((select prive.est_vendeur()) and (statut = 'a_valider' or vendeur_id = (select auth.uid()))));
create policy lecture on public.lignes_vente for select to authenticated using (exists (select 1 from public.ventes v where v.id = vente_id));
create policy lecture on public.paiements for select to authenticated using (exists (select 1 from public.ventes v where v.id = vente_id));
