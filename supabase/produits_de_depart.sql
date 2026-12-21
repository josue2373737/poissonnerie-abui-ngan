-- Produits de départ, repris de la maquette, avec photos d'illustration. Prix à vérifier.
-- Sans arrivage enregistré, ils s'affichent « Bientôt disponible » et ne peuvent pas être commandés.
insert into public.produits (categorie_id, nom, description, photo, prix_kg, etiquette)
select (select id from public.categories where nom = v.categorie), v.nom, v.description, v.photo, v.prix, v.etiquette
from (values
  ('Poissons de mer', 'Capitaine entier', 'Pêché frais, nettoyé à la demande', '/photos/capitaine.jpg', 4800, null),
  ('Poissons de mer', 'Maquereau frais', 'Idéal braisé ou en sauce', '/photos/maquereau.jpg', 3500, null),
  ('Crustacés', 'Crevettes royales', 'Chair ferme', '/photos/crevettes.jpg', 8500, null),
  ('Poissons d''eau douce', 'Carpe du Nyong', 'Poisson local, généreux et savoureux', '/photos/carpe.jpg', 4200, 'Sélection locale'),
  ('Préparés', 'Filets de poisson', 'Sans arêtes, prêts à cuisiner', '/photos/filets.jpg', 5200, 'Prêt à cuisiner')
) as v (categorie, nom, description, photo, prix, etiquette)
where not exists (select 1 from public.produits p where p.nom = v.nom);
