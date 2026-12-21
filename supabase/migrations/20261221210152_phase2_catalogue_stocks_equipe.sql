-- Phase 2 : équipe, catalogue et stocks.
-- Montants en FCFA entiers, poids en grammes.

create schema if not exists prive;
grant usage on schema prive to anon, authenticated;

create type public.role_personnel as enum ('admin', 'vendeur', 'livreur');
create type public.type_mouvement as enum ('arrivage', 'perte', 'deterioration', 'prelevement', 'correction', 'vente', 'annulation');

-- Personnel. Un compte nouvellement créé n'a aucun droit.
create table public.profils (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  nom text not null default '',
  telephone text,
  role public.role_personnel,
  actif boolean not null default false,
  cree_le timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  nom text not null unique check (length(trim(nom)) > 0),
  ordre int not null default 0
);

create table public.produits (
  id uuid primary key default gen_random_uuid(),
  categorie_id uuid references public.categories (id) on delete set null,
  nom text not null check (length(trim(nom)) > 0),
  description text,
  photo text,
  prix_kg int not null check (prix_kg > 0),
  seuil_g int not null default 0 check (seuil_g >= 0),
  stock_g int not null default 0 check (stock_g >= 0),
  actif boolean not null default true,
  cree_le timestamptz not null default now(),
  modifie_le timestamptz not null default now()
);

create table public.fournisseurs (
  id uuid primary key default gen_random_uuid(),
  nom text not null check (length(trim(nom)) > 0),
  telephone text,
  notes text
);

create table public.lots (
  id uuid primary key default gen_random_uuid(),
  produit_id uuid not null references public.produits (id) on delete restrict,
  fournisseur_id uuid references public.fournisseurs (id) on delete set null,
  date_arrivee date not null default current_date,
  initial_g int not null check (initial_g > 0),
  restant_g int not null check (restant_g >= 0),
  cout_total int not null check (cout_total >= 0),
  cout_kg int generated always as (round(cout_total::numeric * 1000 / initial_g)::int) stored,
  observation text,
  cle uuid unique,
  cree_le timestamptz not null default now()
);

create table public.mouvements_stock (
  id bigint generated always as identity primary key,
  produit_id uuid not null references public.produits (id) on delete restrict,
  lot_id uuid not null references public.lots (id) on delete restrict,
  type public.type_mouvement not null,
  quantite_g int not null check (quantite_g <> 0),
  motif text,
  auteur uuid,
  cle uuid,
  cree_le timestamptz not null default now()
);

create table public.journal (
  id bigint generated always as identity primary key,
  auteur uuid,
  operation text not null,
  table_nom text not null,
  ligne_id text,
  avant jsonb,
  apres jsonb,
  cree_le timestamptz not null default now()
);

create index on public.produits (categorie_id);
create index on public.lots (produit_id, date_arrivee, cree_le);
create index on public.lots (fournisseur_id);
create index on public.mouvements_stock (produit_id, cree_le desc);
create index on public.mouvements_stock (lot_id);
create index on public.mouvements_stock (cle);

-- Rôle de la personne connectée
create function prive.mon_role() returns public.role_personnel
language sql stable security definer set search_path = '' as
$$ select role from public.profils where id = auth.uid() and actif $$;

create function prive.est_admin() returns boolean
language sql stable set search_path = '' as
$$ select coalesce(prive.mon_role() = 'admin', false) $$;

create function prive.est_personnel() returns boolean
language sql stable set search_path = '' as
$$ select prive.mon_role() is not null $$;

grant execute on function prive.mon_role(), prive.est_admin(), prive.est_personnel() to anon, authenticated;

create function prive.creer_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profils (id, email) values (new.id, new.email);
  return new;
end $$;
create trigger creer_profil after insert on auth.users for each row execute function prive.creer_profil();

-- Personne ne peut retirer ses propres droits (évite de se bloquer dehors)
create function prive.proteger_profil() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.id = auth.uid() and (new.role is distinct from old.role or new.actif is distinct from old.actif) then
    raise exception 'Vous ne pouvez pas modifier vos propres droits.';
  end if;
  return new;
end $$;
create trigger proteger_profil before update on public.profils for each row execute function prive.proteger_profil();

create function prive.dater_modification() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.modifie_le := now();
  return new;
end $$;
create trigger dater before update on public.produits for each row execute function prive.dater_modification();

-- Journal des actions sensibles
create function prive.journaliser() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  a jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) - 'stock_g' - 'modifie_le' end;
  b jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) - 'stock_g' - 'modifie_le' end;
begin
  if a is distinct from b then
    insert into public.journal (auteur, operation, table_nom, ligne_id, avant, apres)
    values (auth.uid(), tg_op, tg_table_name, coalesce(b ->> 'id', a ->> 'id'), a, b);
  end if;
  return null;
end $$;
create trigger journal after insert or update or delete on public.produits for each row execute function prive.journaliser();
create trigger journal after update or delete on public.profils for each row execute function prive.journaliser();

-- Le stock d'un produit est toujours la somme de ses lots
create function prive.recalculer_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
declare p uuid := coalesce(new.produit_id, old.produit_id);
begin
  update public.produits
  set stock_g = (select coalesce(sum(restant_g), 0) from public.lots where produit_id = p)
  where id = p;
  return null;
end $$;
create trigger recalculer_stock after insert or update or delete on public.lots for each row execute function prive.recalculer_stock();

-- Sortie de stock, lots les plus anciens d'abord. Réutilisée par les ventes en phase 3.
create function prive.sortir_fifo(p_produit uuid, p_poids_g int, p_type public.type_mouvement, p_motif text, p_cle uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  l record;
  reste int := p_poids_g;
  prise int;
begin
  if p_poids_g is null or p_poids_g <= 0 then
    raise exception 'Le poids doit être supérieur à zéro.';
  end if;
  perform 1 from public.produits where id = p_produit for update;
  if not found then
    raise exception 'Produit introuvable.';
  end if;
  if p_cle is not null and exists (select 1 from public.mouvements_stock where cle = p_cle) then
    return;
  end if;
  if (select coalesce(sum(restant_g), 0) from public.lots where produit_id = p_produit) < p_poids_g then
    raise exception 'Stock insuffisant.';
  end if;
  for l in
    select id, restant_g from public.lots
    where produit_id = p_produit and restant_g > 0
    order by date_arrivee, cree_le, id
    for update
  loop
    prise := least(reste, l.restant_g);
    update public.lots set restant_g = restant_g - prise where id = l.id;
    insert into public.mouvements_stock (produit_id, lot_id, type, quantite_g, motif, auteur, cle)
    values (p_produit, l.id, p_type, -prise, p_motif, auth.uid(), p_cle);
    reste := reste - prise;
    exit when reste = 0;
  end loop;
end $$;
revoke all on function prive.sortir_fifo(uuid, int, public.type_mouvement, text, uuid) from public;

create function public.enregistrer_arrivage(
  p_produit uuid, p_poids_g int, p_cout_total int, p_cle uuid,
  p_fournisseur uuid default null, p_date date default current_date, p_observation text default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_lot uuid;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if p_poids_g is null or p_poids_g <= 0 then
    raise exception 'Le poids doit être supérieur à zéro.';
  end if;
  perform 1 from public.produits where id = p_produit for update;
  if not found then
    raise exception 'Produit introuvable.';
  end if;
  select id into v_lot from public.lots where cle = p_cle;
  if found then
    return v_lot;
  end if;
  insert into public.lots (produit_id, fournisseur_id, date_arrivee, initial_g, restant_g, cout_total, observation, cle)
  values (p_produit, p_fournisseur, coalesce(p_date, current_date), p_poids_g, p_poids_g, p_cout_total, p_observation, p_cle)
  returning id into v_lot;
  insert into public.mouvements_stock (produit_id, lot_id, type, quantite_g, motif, auteur, cle)
  values (p_produit, v_lot, 'arrivage', p_poids_g, p_observation, auth.uid(), p_cle);
  return v_lot;
end $$;

create function public.sortir_stock(p_produit uuid, p_poids_g int, p_type public.type_mouvement, p_motif text, p_cle uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if p_type is null or p_type not in ('perte', 'deterioration', 'prelevement') then
    raise exception 'Type de sortie non autorisé.';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  perform prive.sortir_fifo(p_produit, p_poids_g, p_type, p_motif, p_cle);
end $$;

create function public.corriger_lot(p_lot uuid, p_restant_g int, p_motif text)
returns void language plpgsql security definer set search_path = '' as $$
declare l public.lots;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  if p_restant_g is null or p_restant_g < 0 then
    raise exception 'Le poids ne peut pas être négatif.';
  end if;
  select * into l from public.lots where id = p_lot;
  if not found then
    raise exception 'Lot introuvable.';
  end if;
  perform 1 from public.produits where id = l.produit_id for update;
  select * into l from public.lots where id = p_lot for update;
  if l.restant_g = p_restant_g then
    return;
  end if;
  update public.lots set restant_g = p_restant_g where id = p_lot;
  insert into public.mouvements_stock (produit_id, lot_id, type, quantite_g, motif, auteur)
  values (l.produit_id, l.id, 'correction', p_restant_g - l.restant_g, p_motif, auth.uid());
end $$;

revoke all on function public.enregistrer_arrivage(uuid, int, int, uuid, uuid, date, text) from public, anon;
revoke all on function public.sortir_stock(uuid, int, public.type_mouvement, text, uuid) from public, anon;
revoke all on function public.corriger_lot(uuid, int, text) from public, anon;
grant execute on function public.enregistrer_arrivage(uuid, int, int, uuid, uuid, date, text) to authenticated;
grant execute on function public.sortir_stock(uuid, int, public.type_mouvement, text, uuid) to authenticated;
grant execute on function public.corriger_lot(uuid, int, text) to authenticated;

-- Droits : on part de rien, puis on ouvre colonne par colonne
revoke all on public.profils, public.categories, public.produits, public.fournisseurs, public.lots, public.mouvements_stock, public.journal from anon, authenticated;

grant select on public.categories, public.produits to anon, authenticated;
grant insert, update, delete on public.categories, public.fournisseurs to authenticated;
grant select on public.fournisseurs, public.lots, public.mouvements_stock, public.journal, public.profils to authenticated;
grant insert (categorie_id, nom, description, photo, prix_kg, seuil_g, actif), update (categorie_id, nom, description, photo, prix_kg, seuil_g, actif), delete on public.produits to authenticated;
grant update (nom, telephone, role, actif) on public.profils to authenticated;

alter table public.profils enable row level security;
alter table public.categories enable row level security;
alter table public.produits enable row level security;
alter table public.fournisseurs enable row level security;
alter table public.lots enable row level security;
alter table public.mouvements_stock enable row level security;
alter table public.journal enable row level security;

create policy lecture on public.profils for select to authenticated using (id = (select auth.uid()) or (select prive.est_admin()));
create policy modification on public.profils for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));

create policy lecture on public.categories for select to anon, authenticated using (true);
create policy ajout on public.categories for insert to authenticated with check ((select prive.est_admin()));
create policy modification on public.categories for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));
create policy suppression on public.categories for delete to authenticated using ((select prive.est_admin()));

create policy lecture on public.produits for select to anon, authenticated using (actif or (select prive.est_personnel()));
create policy ajout on public.produits for insert to authenticated with check ((select prive.est_admin()));
create policy modification on public.produits for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));
create policy suppression on public.produits for delete to authenticated using ((select prive.est_admin()));

create policy admin on public.fournisseurs for all to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));
create policy lecture on public.lots for select to authenticated using ((select prive.est_admin()));
create policy lecture on public.mouvements_stock for select to authenticated using ((select prive.est_admin()));
create policy lecture on public.journal for select to authenticated using ((select prive.est_admin()));

-- Photos des produits : lecture publique, écriture réservée à l'administratrice
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('produits', 'produits', true, 524288, array['image/webp', 'image/jpeg', 'image/png']);
create policy "photos produits lecture" on storage.objects for select to authenticated using (bucket_id = 'produits' and (select prive.est_admin()));
create policy "photos produits ajout" on storage.objects for insert to authenticated with check (bucket_id = 'produits' and (select prive.est_admin()));
create policy "photos produits suppression" on storage.objects for delete to authenticated using (bucket_id = 'produits' and (select prive.est_admin()));

insert into public.categories (nom, ordre) values
  ('Poissons de mer', 1), ('Poissons d''eau douce', 2), ('Poissons découpés', 3), ('Autres produits de la mer', 4);
