-- Après la pesée, la commande porte le montant final : le livreur n'a pas accès aux ventes.
create function prive.reporter_total_commande() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.vente_id is not null and new.vente_id is distinct from old.vente_id then
    select v.total, v.total + v.frais into new.total_produits, new.total from public.ventes v where v.id = new.vente_id;
  end if;
  return new;
end $$;
create trigger reporter_total before update on public.commandes for each row execute function prive.reporter_total_commande();
