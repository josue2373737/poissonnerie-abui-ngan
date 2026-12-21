-- Étiquette facultative affichée sur la photo (« Arrivage du jour », « Bon plan »…), saisie par l'administration.
alter table public.produits add column etiquette text check (length(etiquette) <= 30);
grant insert (etiquette), update (etiquette) on public.produits to authenticated;
insert into public.categories (nom, ordre) values ('Crustacés', 5), ('Préparés', 6) on conflict (nom) do nothing;
