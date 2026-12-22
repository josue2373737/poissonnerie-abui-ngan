-- Audit du 22/12/2026 (docs/audit.md) : droits, paiements, caisse et dépenses.
-- Aucune donnée n'est supprimée.

-- M10 : un nouvel objet n'est ouvert à personne tant qu'une migration ne l'a pas décidé.
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;
revoke execute on all functions in schema prive from public;

-- Réglages commerciaux. Les valeurs par défaut suivent le cahier des charges.
alter table public.reglages
  add column reference_om_obligatoire boolean not null default false,
  add column seuil_ecart_pct int not null default 10 check (seuil_ecart_pct between 1 and 100),
  add column reservation_heures int not null default 48 check (reservation_heures between 1 and 720),
  add column declaration_heures int not null default 12 check (declaration_heures between 1 and 72);
grant update (reference_om_obligatoire, seuil_ecart_pct, reservation_heures, declaration_heures) on public.reglages to authenticated;
create trigger journal after update on public.reglages for each row execute function prive.journaliser();

create function prive.interdire_modification() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception 'Cet historique ne se modifie pas.';
end $$;

-- C2, E7 : chaque étape d'un paiement est conservée. Argent reçu en positif, rendu en négatif, à sa vraie date.
create table public.transactions (
  id bigint generated always as identity primary key,
  paiement_id uuid not null references public.paiements (id) on delete restrict,
  vente_id uuid not null references public.ventes (id) on delete restrict,
  type text not null check (type in ('enregistrement', 'verification', 'encaissement', 'rejet', 'annulation', 'remboursement')),
  montant int not null,
  montant_vente int not null,
  mode public.mode_paiement not null,
  reference text,
  motif text,
  auteur uuid,
  cree_le timestamptz not null default now()
);
create index on public.transactions (cree_le);
create index on public.transactions (vente_id);
create index on public.transactions (paiement_id);
create trigger immuable before update or delete on public.transactions for each row execute function prive.interdire_modification();
alter table public.transactions enable row level security;
revoke all on public.transactions from anon, authenticated;
grant select on public.transactions to authenticated;
create policy lecture on public.transactions for select to authenticated using ((select prive.est_admin()));

insert into public.transactions (paiement_id, vente_id, type, montant, montant_vente, mode, reference, auteur, cree_le)
select id, vente_id, case when statut = 'paye' then 'encaissement' else 'enregistrement' end,
  case when statut = 'paye' then montant else 0 end, montant, mode, reference, confirme_par, coalesce(confirme_le, cree_le)
from public.paiements;

create function prive.tracer_paiement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_avant public.statut_paiement;
  v_ref text := new.reference;
  v_type text;
  v_montant int := 0;
begin
  if tg_op = 'UPDATE' then
    if new.statut = old.statut and new.mode = old.mode and new.montant = old.montant and new.reference is not distinct from old.reference then
      return null;
    end if;
    v_avant := old.statut;
    v_ref := coalesce(new.reference, old.reference);
  end if;
  if new.statut = 'paye' and v_avant is distinct from 'paye' then
    v_type := 'encaissement'; v_montant := new.montant;
  elsif new.statut = 'rembourse' and v_avant = 'paye' then
    v_type := 'remboursement'; v_montant := -new.montant;
  elsif new.statut = 'echoue' then
    v_type := coalesce(nullif(current_setting('abui.evenement', true), ''), 'rejet');
  elsif new.statut = 'verification' then
    v_type := 'verification';
  else
    v_type := 'enregistrement';
  end if;
  insert into public.transactions (paiement_id, vente_id, type, montant, montant_vente, mode, reference, motif, auteur)
  values (new.id, new.vente_id, v_type, v_montant, new.montant, new.mode, v_ref, nullif(current_setting('abui.motif', true), ''), auth.uid());
  return null;
end $$;
create trigger tracer after insert or update on public.paiements for each row execute function prive.tracer_paiement();

-- C4, E6 : confirmer avec le moyen réellement reçu, rejeter, puis encaisser à nouveau.
drop function public.confirmer_paiement(uuid, text);
create function public.confirmer_paiement(p_vente uuid, p_reference text default null, p_mode public.mode_paiement default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  pa public.paiements;
  v_mode public.mode_paiement;
  v_ref text;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  select * into pa from public.paiements where vente_id = p_vente for update;
  if not found or pa.statut not in ('en_attente', 'verification', 'echoue')
     or not exists (select 1 from public.ventes where id = p_vente and statut = 'validee') then
    raise exception 'Aucun paiement à confirmer pour cette vente.';
  end if;
  v_mode := coalesce(p_mode, pa.mode);
  v_ref := case when v_mode = 'orange_money' then coalesce(nullif(trim(p_reference), ''), pa.reference) end;
  if v_mode = 'orange_money' and v_ref is null and (select reference_om_obligatoire from public.reglages) then
    raise exception 'Indiquez le numéro de la transaction Orange Money.';
  end if;
  update public.paiements set statut = 'paye', mode = v_mode, reference = v_ref, confirme_par = auth.uid(), confirme_le = now() where id = pa.id;
exception when unique_violation then
  raise exception 'Cette référence Orange Money a déjà été utilisée.';
end $$;

create function public.rejeter_paiement(p_vente uuid, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  perform set_config('abui.motif', trim(p_motif), true);
  -- La référence reste dans l'historique mais redevient utilisable (saisie sur la mauvaise vente, par exemple).
  update public.paiements set statut = 'echoue', reference = null where vente_id = p_vente and statut in ('en_attente', 'verification');
  if not found then
    raise exception 'Aucun paiement à rejeter pour cette vente.';
  end if;
  perform set_config('abui.motif', '', true);
end $$;

-- C1, C4 : contrôle de rôle qui refuse par défaut, et moyen réellement encaissé.
drop function public.confirmer_livraison(uuid, boolean);
create function public.confirmer_livraison(p_commande uuid, p_encaisse boolean, p_mode public.mode_paiement default null) returns void
language plpgsql security definer set search_path = '' as $$
declare
  c public.commandes;
  v_admin boolean := prive.est_admin();
begin
  select * into c from public.commandes where id = p_commande for update;
  if not found or not coalesce(v_admin or (prive.mon_role() = 'livreur' and c.livreur_id = auth.uid()), false) then
    raise exception 'Cette livraison ne vous est pas affectée.' using errcode = '42501';
  end if;
  if c.statut <> 'livraison' then
    raise exception 'Cette commande n''est pas en livraison.';
  end if;
  update public.commandes set statut = 'livree', livree_le = now() where id = c.id;
  if coalesce(p_encaisse, false) then
    update public.paiements set
      mode = coalesce(p_mode, mode),
      statut = case when v_admin then 'paye'::public.statut_paiement else 'verification' end,
      confirme_par = case when v_admin then auth.uid() end,
      confirme_le = case when v_admin then now() end
    where vente_id = c.vente_id and statut in ('en_attente', 'echoue');
  end if;
end $$;

-- Annulation d'une vente. p_retour = false : la marchandise n'est pas récupérée, elle est comptée en perte.
drop function public.annuler_commande(uuid, text);
drop function public.annuler_vente(uuid, text);
drop function prive.annuler_vente(uuid, text);
create function prive.annuler_vente(p_vente uuid, p_motif text, p_retour boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v public.ventes;
  m record;
begin
  select * into v from public.ventes where id = p_vente for update;
  if not found or v.statut <> 'validee' then
    raise exception 'Seule une vente validée peut être annulée.';
  end if;
  if exists (select 1 from public.paiements where vente_id = v.id and statut = 'verification') then
    raise exception 'Confirmez ou rejetez d''abord le paiement à vérifier.';
  end if;
  perform 1 from public.produits where id in (select produit_id from public.lignes_vente where vente_id = v.id) order by id for update;
  for m in select * from public.mouvements_stock where vente_id = v.id and type = 'vente' loop
    update public.lots set restant_g = restant_g - m.quantite_g where id = m.lot_id;
    insert into public.mouvements_stock (produit_id, lot_id, type, quantite_g, motif, auteur, vente_id)
    values (m.produit_id, m.lot_id, 'annulation', -m.quantite_g, p_motif, auth.uid(), v.id);
    if not coalesce(p_retour, true) then
      update public.lots set restant_g = restant_g + m.quantite_g where id = m.lot_id;
      insert into public.mouvements_stock (produit_id, lot_id, type, quantite_g, motif, auteur)
      values (m.produit_id, m.lot_id, 'perte', m.quantite_g, 'Marchandise non récupérée : ' || p_motif, auth.uid());
    end if;
  end loop;
  update public.promotions set utilisations = greatest(utilisations - 1, 0) where id = v.promotion_id;
  perform set_config('abui.motif', p_motif, true);
  perform set_config('abui.evenement', 'annulation', true);
  update public.paiements set statut = case when statut = 'paye' then 'rembourse'::public.statut_paiement else 'echoue' end
  where vente_id = v.id and statut <> 'rembourse';
  perform set_config('abui.motif', '', true);
  perform set_config('abui.evenement', '', true);
  update public.ventes set statut = 'annulee', annulee_le = now(), motif_annulation = p_motif where id = v.id;
end $$;

create function public.annuler_vente(p_vente uuid, p_motif text, p_retour boolean default true) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  perform prive.annuler_vente(p_vente, trim(p_motif), p_retour);
  update public.commandes set statut = 'annulee', motif_annulation = trim(p_motif) where vente_id = p_vente;
end $$;

create function public.annuler_commande(p_commande uuid, p_motif text, p_retour boolean default true) returns void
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
    perform prive.annuler_vente(c.vente_id, trim(p_motif), p_retour);
  end if;
  update public.commandes set statut = 'annulee', motif_annulation = trim(p_motif) where id = c.id;
end $$;

-- E7 : une dépense ne se supprime plus, elle s'annule avec un motif. Catégories configurables.
alter table public.depenses
  add column annulee_le timestamptz,
  add column annulee_par uuid,
  add column motif_annulation text,
  add column cle uuid unique;
revoke delete on public.depenses from authenticated;
grant insert (cle) on public.depenses to authenticated;

create table public.categories_depense (
  id text primary key default gen_random_uuid()::text,
  nom text not null unique check (length(trim(nom)) > 0),
  actif boolean not null default true,
  ordre int not null default 100
);
insert into public.categories_depense (id, nom, ordre) values
  ('marchandises', 'Achat de marchandises', 1), ('transport', 'Transport', 2), ('glace', 'Glace et conservation', 3),
  ('electricite', 'Électricité', 4), ('emballages', 'Emballages', 5), ('entretien', 'Entretien', 6),
  ('livraison', 'Livraison', 7), ('salaires', 'Salaires', 8), ('autres', 'Autres charges', 999);
alter table public.depenses drop constraint depenses_categorie_check;
alter table public.depenses add constraint depenses_categorie_fk foreign key (categorie) references public.categories_depense (id);
alter table public.categories_depense enable row level security;
revoke all on public.categories_depense from anon, authenticated;
grant select, insert (nom), update (nom, actif) on public.categories_depense to authenticated;
create policy lecture on public.categories_depense for select to authenticated using ((select prive.est_admin()));
create policy ajout on public.categories_depense for insert to authenticated with check ((select prive.est_admin()));
create policy modification on public.categories_depense for update to authenticated using ((select prive.est_admin())) with check ((select prive.est_admin()));

create function prive.controler_depense() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.jour > (now() at time zone 'Africa/Douala')::date then
    raise exception 'La date de la dépense est dans le futur.';
  end if;
  return new;
end $$;
create trigger controler before insert on public.depenses for each row execute function prive.controler_depense();

create function public.annuler_depense(p_depense uuid, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  update public.depenses set annulee_le = now(), annulee_par = auth.uid(), motif_annulation = trim(p_motif)
  where id = p_depense and annulee_le is null;
  if not found then
    raise exception 'Dépense introuvable ou déjà annulée.';
  end if;
end $$;

-- C3 : la clôture est définitive ; une erreur se corrige par une régularisation motivée et historisée.
alter table public.clotures add column fond int not null default 0 check (fond >= 0);
create trigger journal after insert or update or delete on public.clotures for each row execute function prive.journaliser();

create table public.regularisations_caisse (
  id bigint generated always as identity primary key,
  jour date not null references public.clotures (jour) on delete restrict,
  comptees_avant int not null,
  comptees_apres int not null,
  attendues_avant int not null,
  attendues_apres int not null,
  motif text not null,
  auteur uuid,
  cree_le timestamptz not null default now()
);
create index on public.regularisations_caisse (jour);
create trigger immuable before update or delete on public.regularisations_caisse for each row execute function prive.interdire_modification();
alter table public.regularisations_caisse enable row level security;
revoke all on public.regularisations_caisse from anon, authenticated;
grant select on public.regularisations_caisse to authenticated;
create policy lecture on public.regularisations_caisse for select to authenticated using ((select prive.est_admin()));

-- Espèces reçues moins rendues ce jour-là, moins les dépenses en espèces.
create or replace function prive.especes_attendues(p_jour date) returns int
language sql stable security definer set search_path = '' as $$
  select (coalesce((select sum(montant) from public.transactions
                    where mode = 'especes' and (cree_le at time zone 'Africa/Douala')::date = p_jour), 0)
        - coalesce((select sum(montant) from public.depenses where moyen = 'especes' and jour = p_jour and annulee_le is null), 0))::int
$$;

drop function public.cloturer_journee(date, int);
create function public.cloturer_journee(p_jour date, p_comptees int, p_fond int default 0) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if p_jour is null or p_jour > (now() at time zone 'Africa/Douala')::date or p_comptees is null or p_comptees < 0 or coalesce(p_fond, 0) < 0 then
    raise exception 'Clôture invalide.';
  end if;
  insert into public.clotures (jour, especes_attendues, especes_comptees, fond, cree_par)
  values (p_jour, coalesce(p_fond, 0) + prive.especes_attendues(p_jour), p_comptees, coalesce(p_fond, 0), auth.uid());
exception when unique_violation then
  raise exception 'Cette journée est déjà clôturée. Faites une régularisation.';
end $$;

create function public.regulariser_cloture(p_jour date, p_comptees int, p_motif text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  k public.clotures;
  v_attendues int;
begin
  if not prive.est_admin() then
    raise exception 'Réservé à l''administratrice.' using errcode = '42501';
  end if;
  if coalesce(trim(p_motif), '') = '' then
    raise exception 'Indiquez le motif.';
  end if;
  if p_comptees is null or p_comptees < 0 then
    raise exception 'Somme invalide.';
  end if;
  select * into k from public.clotures where jour = p_jour for update;
  if not found then
    raise exception 'Cette journée n''est pas clôturée.';
  end if;
  v_attendues := k.fond + prive.especes_attendues(p_jour);
  insert into public.regularisations_caisse (jour, comptees_avant, comptees_apres, attendues_avant, attendues_apres, motif, auteur)
  values (p_jour, k.especes_comptees, p_comptees, k.especes_attendues, v_attendues, trim(p_motif), auth.uid());
  update public.clotures set especes_comptees = p_comptees, especes_attendues = v_attendues where jour = p_jour;
end $$;

revoke all on function public.confirmer_paiement(uuid, text, public.mode_paiement), public.rejeter_paiement(uuid, text),
  public.confirmer_livraison(uuid, boolean, public.mode_paiement), public.annuler_vente(uuid, text, boolean),
  public.annuler_commande(uuid, text, boolean), public.annuler_depense(uuid, text), public.cloturer_journee(date, int, int),
  public.regulariser_cloture(date, int, text) from public, anon;
grant execute on function public.confirmer_paiement(uuid, text, public.mode_paiement), public.rejeter_paiement(uuid, text),
  public.confirmer_livraison(uuid, boolean, public.mode_paiement), public.annuler_vente(uuid, text, boolean),
  public.annuler_commande(uuid, text, boolean), public.annuler_depense(uuid, text), public.cloturer_journee(date, int, int),
  public.regulariser_cloture(date, int, text) to authenticated;
