create or replace function public.consulter_vente(p_jeton uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'statut', v.statut, 'numero', v.numero_attente, 'facture', v.facture,
    'date', coalesce(v.validee_le, v.cree_le), 'total_brut', v.total_brut, 'remise', v.remise, 'frais', v.frais, 'total', v.total + v.frais,
    'mode', p.mode, 'paiement', p.statut,
    'lignes', (select coalesce(jsonb_agg(jsonb_build_object('nom', l.nom, 'poids_g', l.poids_g, 'prix_kg', l.prix_kg, 'montant', l.montant) order by l.id), '[]'::jsonb)
               from public.lignes_vente l where l.vente_id = v.id))
  from public.ventes v left join public.paiements p on p.vente_id = v.id
  where v.jeton = p_jeton
$$;
