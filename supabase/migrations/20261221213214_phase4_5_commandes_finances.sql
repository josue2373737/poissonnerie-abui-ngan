-- Phases 4 et 5 : commandes en ligne, livraisons, dépenses, clôtures et rapports.

create type public.statut_commande as enum ('nouvelle', 'attente', 'confirmee', 'preparation', 'prete', 'livraison', 'livree', 'annulee');

create table public.reglages (
  unique_ligne boolean primary key default true check (unique_ligne),
  frais_livraison int not null default 0 check (frais_livraison >= 0)
);
insert into public.reglages default values;

create sequence public.numero_commande;

alter table public.ventes
  add column canal text not null default 'comptoir' check (canal in ('comptoir', 'en_ligne')),
  add column frais int not null default 0 check (frais >= 0);

create table public.commandes (
  id uuid primary key default gen_random_uuid(),
  jeton uuid not null unique default gen_random_uuid(),
  numero text not null unique default 'CMD-' || lpad(nextval('public.numero_commande')::text, 5, '0'),
  statut public.statut_commande not null default 'nouvelle',
  client_nom text not null,
  telephone text not null,
  adresse text not null,
  note text,
  mode public.mode_paiement not null,
  total_produits int not null default 0,
  frais int not null default 0,
  total int not null default 0,
  livreur_id uuid references public.profils (id) on delete set null,
  vente_id uuid unique references public.ventes (id) on delete restrict,
  cle uuid not null unique,
  motif_annulation text,
  cree_le timestamptz not null default now(),
  livree_le timestamptz
);

create table public.lignes_commande (
  id bigint generated always as identity primary key,
  commande_id uuid not null references public.commandes (id) on delete cascade,
  produit_id uuid not null references public.produits (id) on delete restrict,
  nom text not null,
  poids_g int not null check (poids_g > 0),
  prix_kg int not null,
  montant int not null,
  unique (commande_id, produit_id)
);

create table public.depenses (
  id uuid primary key default gen_random_uuid(),
  montant int not null check (montant > 0),
  categorie text not null check (categorie in ('marchandises', 'transport', 'glace', 'electricite', 'emballages', 'entretien', 'livraison', 'salaires', 'autres')),
  jour date not null default (now() at time zone 'Africa/Douala')::date,
  moyen text not null check (moyen in ('especes', 'orange_money', 'autre')),
  description text,
  justificatif text,
  cree_par uuid default auth.uid(),
  cree_le timestamptz not null default now()
);

create table public.clotures (
  jour date primary key,
  especes_attendues int not null,
  especes_comptees int not null check (especes_comptees >= 0),
  ecart int generated always as (especes_comptees - especes_attendues) stored,
  cree_par uuid,
  cree_le timestamptz not null default now()
);

create index on public.commandes (statut, cree_le desc);
create index on public.commandes (livreur_id);
create index on public.commandes (telephone, cree_le);
create index on public.lignes_commande (produit_id);
create index on public.depenses (jour);

-- Annulation d'une vente, partagée entre le comptoir et les commandes
create function prive.annuler_vente(p_vente uuid, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.ventes;
  m record;
begin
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
revoke all on function prive.annuler_vente(uuid, text) from public;

create or replace function public.annuler_vente(p_vente uuid, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  perform prive.annuler_vente(p_vente, p_motif);
  update public.commandes set statut = 'annulee', motif_annulation = p_motif where vente_id = p_vente;
end $$;

create function public.passer_commande(
  p_lignes jsonb, p_nom text, p_telephone text, p_adresse text, p_mode public.mode_paiement, p_cle uuid, p_note text default null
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
    if not found or p.stock_g < l.poids_g then
      raise exception 'La quantité demandée n''est plus disponible%.', coalesce(' pour ' || p.nom, '');
    end if;
    insert into public.lignes_commande (commande_id, produit_id, nom, poids_g, prix_kg, montant)
    values (c.id, p.id, p.nom, l.poids_g, p.prix_kg, round(l.poids_g::numeric * p.prix_kg / 1000));
  end loop;
  select sum(montant) into v_total from public.lignes_commande where commande_id = c.id;
  select frais_livraison into v_frais from public.reglages;
  update public.commandes set total_produits = v_total, frais = v_frais, total = v_total + v_frais where id = c.id;
  return jsonb_build_object('jeton', c.jeton);
end $$;

create function public.consulter_commande(p_jeton uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'numero', c.numero, 'statut', c.statut, 'date', c.cree_le, 'mode', c.mode, 'paiement', p.statut,
    'total_produits', coalesce(v.total, c.total_produits), 'frais', c.frais, 'total', coalesce(v.total + v.frais, c.total),
    'pesee', c.vente_id is not null,
    'lignes', case when c.vente_id is null then
      (select jsonb_agg(jsonb_build_object('produit_id', l.produit_id, 'nom', l.nom, 'poids_g', l.poids_g, 'montant', l.montant) order by l.id) from public.lignes_commande l where l.commande_id = c.id)
      else (select jsonb_agg(jsonb_build_object('produit_id', l.produit_id, 'nom', l.nom, 'poids_g', l.poids_g, 'montant', l.montant) order by l.id) from public.lignes_vente l where l.vente_id = c.vente_id) end)
  from public.commandes c
  left join public.ventes v on v.id = c.vente_id
  left join public.paiements p on p.vente_id = c.vente_id
  where c.jeton = p_jeton
$$;

-- Étapes avant la pesée. La confirmation vérifie le stock non déjà promis à d'autres commandes.
create function public.avancer_commande(p_commande uuid, p_statut public.statut_commande) returns void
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
       or (c.statut = 'confirmee' and p_statut = 'preparation')) then
    raise exception 'Cette étape n''est pas possible pour cette commande.';
  end if;
  if p_statut = 'confirmee' then
    for l in select lc.nom, lc.poids_g, pr.id, pr.stock_g from public.lignes_commande lc
             join public.produits pr on pr.id = lc.produit_id where lc.commande_id = c.id order by pr.id for update of pr loop
      if l.stock_g - (select coalesce(sum(x.poids_g), 0) from public.lignes_commande x join public.commandes o on o.id = x.commande_id
                      where x.produit_id = l.id and o.statut in ('confirmee', 'preparation')) < l.poids_g then
        raise exception 'Stock insuffisant pour %.', l.nom;
      end if;
    end loop;
  end if;
  update public.commandes set statut = p_statut where id = c.id;
end $$;

-- Pesée : crée la vente, sort le stock et fixe le prix final (au prix promis à la commande)
create function public.preparer_commande(p_commande uuid, p_lignes jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.commandes;
  v public.ventes;
  l record;
  o public.lignes_commande;
  v_total int;
begin
  if not prive.est_vendeur() then
    raise exception 'Réservé au personnel de vente.' using errcode = '42501';
  end if;
  select * into c from public.commandes where id = p_commande for update;
  if not found or c.statut not in ('confirmee', 'preparation') then
    raise exception 'Cette commande n''est pas à préparer.';
  end if;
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
  update public.commandes set statut = 'prete', vente_id = v.id where id = c.id;
end $$;

create function public.envoyer_en_livraison(p_commande uuid, p_livreur uuid default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if p_livreur is not null and not exists (select 1 from public.profils where id = p_livreur and actif and role = 'livreur') then
    raise exception 'Livreur inconnu.';
  end if;
  update public.commandes set statut = 'livraison', livreur_id = p_livreur where id = p_commande and statut in ('prete', 'livraison');
  if not found then
    raise exception 'La commande n''est pas prête.';
  end if;
end $$;

-- Le livreur signale l'encaissement ; l'administratrice le confirme ensuite
create function public.confirmer_livraison(p_commande uuid, p_encaisse boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.commandes;
begin
  select * into c from public.commandes where id = p_commande for update;
  if not found or not (prive.est_admin() or (prive.mon_role() = 'livreur' and c.livreur_id = auth.uid())) then
    raise exception 'Cette livraison ne vous est pas affectée.' using errcode = '42501';
  end if;
  if c.statut <> 'livraison' then
    raise exception 'Cette commande n''est pas en livraison.';
  end if;
  update public.commandes set statut = 'livree', livree_le = now() where id = c.id;
  if coalesce(p_encaisse, false) then
    update public.paiements set statut = case when prive.est_admin() then 'paye'::public.statut_paiement else 'verification' end,
      confirme_par = case when prive.est_admin() then auth.uid() end, confirme_le = case when prive.est_admin() then now() end
    where vente_id = c.vente_id and statut = 'en_attente';
  end if;
end $$;

create function public.annuler_commande(p_commande uuid, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
declare c public.commandes;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  select * into c from public.commandes where id = p_commande for update;
  if not found or c.statut = 'annulee' then
    raise exception 'Commande introuvable ou déjà annulée.';
  end if;
  if c.vente_id is not null then
    perform prive.annuler_vente(c.vente_id, p_motif);
  end if;
  update public.commandes set statut = 'annulee', motif_annulation = p_motif where id = c.id;
end $$;

-- Espèces confirmées du jour moins dépenses en espèces du jour
create function prive.especes_attendues(p_jour date) returns int
language sql stable security definer set search_path = '' as $$
  select (coalesce((select sum(p.montant) from public.paiements p join public.ventes v on v.id = p.vente_id
                    where p.mode = 'especes' and p.statut = 'paye' and (p.confirme_le at time zone 'Africa/Douala')::date = p_jour), 0)
        - coalesce((select sum(montant) from public.depenses where moyen = 'especes' and jour = p_jour), 0))::int
$$;

create function public.cloturer_journee(p_jour date, p_comptees int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if p_jour is null or p_jour > (now() at time zone 'Africa/Douala')::date or p_comptees is null or p_comptees < 0 then
    raise exception 'Clôture invalide.';
  end if;
  insert into public.clotures (jour, especes_attendues, especes_comptees, cree_par)
  values (p_jour, prive.especes_attendues(p_jour), p_comptees, auth.uid())
  on conflict (jour) do update set especes_attendues = excluded.especes_attendues, especes_comptees = excluded.especes_comptees, cree_par = excluded.cree_par, cree_le = now();
end $$;

-- Tous les indicateurs d'une période. Les achats de marchandises ne sont pas déduits une seconde fois :
-- leur coût est déjà compté dans le coût des marchandises vendues.
create function public.rapport(p_debut date, p_fin date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if p_debut is null or p_fin is null or p_fin < p_debut or p_fin - p_debut > 366 then
    raise exception 'Période invalide (un an au maximum).';
  end if;
  with v as (select * from public.ventes where statut = 'validee' and jour between p_debut and p_fin),
  pay as (select p.* from public.paiements p join v on v.id = p.vente_id),
  cout as (select v.id, v.jour, sum(-m.quantite_g::numeric * l.cout_kg / 1000) c
           from v join public.mouvements_stock m on m.vente_id = v.id and m.type = 'vente' join public.lots l on l.id = m.lot_id group by v.id, v.jour),
  pertes as (select coalesce(sum(-m.quantite_g::numeric * l.cout_kg / 1000), 0) valeur, coalesce(sum(-m.quantite_g), 0) poids
             from public.mouvements_stock m join public.lots l on l.id = m.lot_id
             where m.type in ('perte', 'deterioration', 'prelevement') and (m.cree_le at time zone 'Africa/Douala')::date between p_debut and p_fin),
  dep as (select categorie, sum(montant) s from public.depenses where jour between p_debut and p_fin group by categorie),
  t as (select coalesce(sum(total + frais), 0) ca, count(*) nb,
          coalesce(sum(total + frais) filter (where canal = 'comptoir'), 0) comptoir,
          coalesce(sum(total + frais) filter (where canal = 'en_ligne'), 0) en_ligne from v),
  c as (select coalesce(round(sum(c)), 0) total from cout),
  d as (select coalesce(sum(s), 0) total, coalesce(sum(s) filter (where categorie <> 'marchandises'), 0) charges from dep)
  select jsonb_build_object(
    'ca', t.ca, 'nombre', t.nb, 'comptoir', t.comptoir, 'en_ligne', t.en_ligne,
    'especes', (select coalesce(sum(montant), 0) from pay where statut = 'paye' and mode = 'especes'),
    'orange', (select coalesce(sum(montant), 0) from pay where statut = 'paye' and mode = 'orange_money'),
    'attente', (select coalesce(sum(montant), 0) from pay where statut in ('en_attente', 'verification')),
    'cout_vendu', c.total, 'marge', t.ca - c.total,
    'pertes_valeur', round(pertes.valeur), 'pertes_g', pertes.poids,
    'depenses', d.total, 'charges', d.charges,
    'resultat', t.ca - c.total - round(pertes.valeur) - d.charges,
    'par_categorie', (select coalesce(jsonb_agg(jsonb_build_object('categorie', categorie, 'montant', s) order by s desc), '[]') from dep),
    'par_jour', (select jsonb_agg(jsonb_build_object('jour', g::date,
                   'ca', (select coalesce(sum(total + frais), 0) from v where v.jour = g::date),
                   'marge', (select coalesce(sum(total + frais), 0) from v where v.jour = g::date) - (select coalesce(round(sum(c)), 0) from cout where cout.jour = g::date)) order by g)
                 from generate_series(p_debut, p_fin, interval '1 day') g),
    'produits', (select coalesce(jsonb_agg(x order by x.montant desc), '[]') from (
                   select lv.nom, sum(lv.poids_g) poids_g, sum(lv.montant) montant from public.lignes_vente lv join v on v.id = lv.vente_id
                   group by lv.nom order by sum(lv.montant) desc limit 5) x),
    'especes_attendues_fin', prive.especes_attendues(p_fin),
    'cloture', (select to_jsonb(k) from public.clotures k where k.jour = p_fin))
  into r from t, c, d, pertes;
  return r;
end $$;

revoke all on function public.passer_commande(jsonb, text, text, text, public.mode_paiement, uuid, text), public.consulter_commande(uuid),
  public.avancer_commande(uuid, public.statut_commande), public.preparer_commande(uuid, jsonb), public.envoyer_en_livraison(uuid, uuid),
  public.confirmer_livraison(uuid, boolean), public.annuler_commande(uuid, text), public.cloturer_journee(date, int), public.rapport(date, date)
  from public, anon, authenticated;
revoke all on function prive.especes_attendues(date) from public;
grant execute on function public.passer_commande(jsonb, text, text, text, public.mode_paiement, uuid, text), public.consulter_commande(uuid) to anon, authenticated;
grant execute on function public.avancer_commande(uuid, public.statut_commande), public.preparer_commande(uuid, jsonb), public.envoyer_en_livraison(uuid, uuid),
  public.confirmer_livraison(uuid, boolean), public.annuler_commande(uuid, text), public.cloturer_journee(date, int), public.rapport(date, date) to authenticated;

create trigger journal after update on public.commandes for each row execute function prive.journaliser();
create trigger journal after insert or update or delete on public.depenses for each row execute function prive.journaliser();

revoke all on public.reglages, public.commandes, public.lignes_commande, public.depenses, public.clotures from anon, authenticated;
revoke all on sequence public.numero_commande from anon, authenticated;
grant select on public.reglages to anon, authenticated;
grant update (frais_livraison) on public.reglages to authenticated;
grant select on public.commandes, public.lignes_commande, public.clotures, public.depenses to authenticated;
grant insert (montant, categorie, jour, moyen, description, justificatif), delete on public.depenses to authenticated;

alter table public.reglages enable row level security;
alter table public.commandes enable row level security;
alter table public.lignes_commande enable row level security;
alter table public.depenses enable row level security;
alter table public.clotures enable row level security;

create policy lecture on public.reglages for select to anon, authenticated using (true);
create policy modification on public.reglages for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));
create policy lecture on public.commandes for select to authenticated using (
  (select prive.est_admin())
  or ((select prive.mon_role()) = 'vendeur' and statut in ('confirmee', 'preparation'))
  or ((select prive.mon_role()) = 'livreur' and livreur_id = (select auth.uid())));
create policy lecture on public.lignes_commande for select to authenticated using (exists (select 1 from public.commandes c where c.id = commande_id));
create policy admin on public.depenses for all to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));
create policy lecture on public.clotures for select to authenticated using ((select prive.est_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('justificatifs', 'justificatifs', false, 1048576, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);
create policy "justificatifs admin" on storage.objects for all to authenticated
  using (bucket_id = 'justificatifs' and (select prive.est_admin()))
  with check (bucket_id = 'justificatifs' and (select prive.est_admin()));
