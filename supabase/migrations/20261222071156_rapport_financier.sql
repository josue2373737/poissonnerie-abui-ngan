-- Audit du 22/12/2026 (E4, E5) : marge hors livraison, écarts d'inventaire comptés, argent daté du jour réel.
create or replace function public.rapport(p_debut date, p_fin date) returns jsonb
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
  arg as (select mode, montant from public.transactions where (cree_le at time zone 'Africa/Douala')::date between p_debut and p_fin),
  cout as (select v.id, v.jour, sum(-m.quantite_g::numeric * l.cout_kg / 1000) c
           from v join public.mouvements_stock m on m.vente_id = v.id and m.type = 'vente' join public.lots l on l.id = m.lot_id group by v.id, v.jour),
  mouv as (select m.type, -m.quantite_g::numeric * l.cout_kg / 1000 valeur, -m.quantite_g poids
           from public.mouvements_stock m join public.lots l on l.id = m.lot_id
           where m.type in ('perte', 'deterioration', 'prelevement', 'correction') and (m.cree_le at time zone 'Africa/Douala')::date between p_debut and p_fin),
  pertes as (select coalesce(round(sum(valeur) filter (where type <> 'correction')), 0) valeur,
                    coalesce(sum(poids) filter (where type <> 'correction'), 0) poids,
                    coalesce(round(sum(valeur) filter (where type = 'correction')), 0) ecarts,
                    coalesce(sum(poids) filter (where type = 'correction'), 0) ecarts_g from mouv),
  dep as (select d.categorie, k.nom, sum(d.montant) s from public.depenses d join public.categories_depense k on k.id = d.categorie
          where d.jour between p_debut and p_fin and d.annulee_le is null group by d.categorie, k.nom),
  t as (select coalesce(sum(total + frais), 0) ca, coalesce(sum(total), 0) produits, coalesce(sum(frais), 0) frais,
          coalesce(sum(remise), 0) remises, count(*) nb,
          coalesce(sum(total + frais) filter (where canal = 'comptoir'), 0) comptoir,
          coalesce(sum(total + frais) filter (where canal = 'en_ligne'), 0) en_ligne from v),
  c as (select coalesce(round(sum(c)), 0) total from cout),
  d as (select coalesce(sum(s), 0) total, coalesce(sum(s) filter (where categorie <> 'marchandises'), 0) charges from dep)
  select jsonb_build_object(
    'ca', t.ca, 'ca_produits', t.produits, 'frais_livraison', t.frais, 'remises', t.remises,
    'nombre', t.nb, 'comptoir', t.comptoir, 'en_ligne', t.en_ligne,
    'especes', (select coalesce(sum(montant), 0) from arg where mode = 'especes'),
    'orange', (select coalesce(sum(montant), 0) from arg where mode = 'orange_money'),
    'rembourse', (select coalesce(-sum(montant), 0) from arg where montant < 0),
    'attente', (select coalesce(sum(montant), 0) from pay where statut in ('en_attente', 'verification', 'echoue')),
    'cout_vendu', c.total, 'marge', t.produits - c.total,
    'pertes_valeur', pertes.valeur, 'pertes_g', pertes.poids, 'ecarts_valeur', pertes.ecarts, 'ecarts_g', pertes.ecarts_g,
    'depenses', d.total, 'charges', d.charges,
    'resultat', t.produits - c.total + t.frais - pertes.valeur - pertes.ecarts - d.charges,
    'par_categorie', (select coalesce(jsonb_agg(jsonb_build_object('categorie', categorie, 'nom', nom, 'montant', s) order by s desc), '[]') from dep),
    'par_jour', (select jsonb_agg(jsonb_build_object('jour', g::date,
                   'ca', (select coalesce(sum(total + frais), 0) from v where v.jour = g::date),
                   'marge', (select coalesce(sum(total), 0) from v where v.jour = g::date) - (select coalesce(round(sum(c)), 0) from cout where cout.jour = g::date)) order by g)
                 from generate_series(p_debut, p_fin, interval '1 day') g),
    'produits', (select coalesce(jsonb_agg(x order by x.montant desc), '[]') from (
                   select lv.nom, sum(lv.poids_g) poids_g, sum(lv.montant) montant from public.lignes_vente lv join v on v.id = lv.vente_id
                   group by lv.nom order by sum(lv.montant) desc limit 5) x),
    'especes_attendues_fin', prive.especes_attendues(p_fin),
    'cloture', (select to_jsonb(k) || jsonb_build_object('regularisations',
                  (select coalesce(jsonb_agg(to_jsonb(g) order by g.id), '[]') from public.regularisations_caisse g where g.jour = k.jour))
                from public.clotures k where k.jour = p_fin))
  into r from t, c, d, pertes;
  return r;
end $$;
