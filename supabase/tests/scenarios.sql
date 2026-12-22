-- Scénarios métier A à F et non-régression de l'audit (docs/audit.md).
-- À exécuter d'un bloc dans l'éditeur SQL. Le bloc se termine TOUJOURS par une erreur « RESULTATS … » :
-- c'est elle qui annule tout. Aucune donnée d'essai ne reste dans la base.
do $$
declare
  r jsonb := '[]';
  admin uuid := gen_random_uuid();
  vendeur uuid := gen_random_uuid();
  livreur uuid := gen_random_uuid();
  autre_livreur uuid := gen_random_uuid();
  intrus uuid := gen_random_uuid();
  maq uuid;
  cap uuid;
  j jsonb;
  v uuid;
  v2 uuid;
  c public.commandes;
  c2 public.commandes;
  cle uuid;
  n bigint;
  x int;
  y int;
  rap jsonb;
  rap2 jsonb;
  auj date := (now() at time zone 'Africa/Douala')::date;
  d uuid;

  -- Petites aides d'écriture
  l1 jsonb;
begin
  insert into auth.users (instance_id, id, aud, role, email)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u || '@essai.test'
  from unnest(array[admin, vendeur, livreur, autre_livreur, intrus]) u;
  update public.profils set role = 'admin', actif = true where id = admin;
  update public.profils set role = 'vendeur', actif = true where id = vendeur;
  update public.profils set role = 'livreur', actif = true where id in (livreur, autre_livreur);
  update public.reglages set frais_livraison = 1000, reference_om_obligatoire = false;
  insert into public.produits (nom, prix_kg) values ('ESSAI Maquereau', 3500) returning id into maq;
  insert into public.produits (nom, prix_kg) values ('ESSAI Capitaine', 4800) returning id into cap;

  -- A. Arrivage
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.enregistrer_arrivage(maq, 30000, 60000, gen_random_uuid());
  perform public.enregistrer_arrivage(cap, 10000, 30000, gen_random_uuid());
  select stock_g into x from public.produits where id = maq;
  select cout_kg into y from public.lots where produit_id = maq;
  r := r || jsonb_build_array(jsonb_build_array('A arrivage 30 kg : stock et lot', x = 30000 and y = 2000, x || ' g, ' || y || ' F/kg'));
  begin
    perform public.enregistrer_arrivage(maq, 1000, 1000, gen_random_uuid(), null, auj + 1);
    r := r || jsonb_build_array(jsonb_build_array('A arrivage daté du futur refusé', false, 'accepté'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('A arrivage daté du futur refusé', true, sqlerrm));
  end;

  -- B. Vente au comptoir de 5 kg
  l1 := jsonb_build_array(jsonb_build_object('produit_id', maq, 'poids_g', 5000));
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  j := public.declarer_achat(l1, gen_random_uuid());
  reset role;
  select id into v from public.ventes where jeton = (j ->> 'jeton')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', vendeur)::text, true);
  cle := gen_random_uuid();
  j := public.valider_vente(v, l1, 'especes', true, cle);
  select total into x from public.ventes where id = v;
  select stock_g into y from public.produits where id = maq;
  r := r || jsonb_build_array(jsonb_build_array('B vente 5 kg : total recalculé et stock', x = 17500 and y = 25000, x || ' F, reste ' || y || ' g'));
  select round(sum(-m.quantite_g::numeric * l.cout_kg / 1000)) into x from public.mouvements_stock m join public.lots l on l.id = m.lot_id where m.vente_id = v;
  r := r || jsonb_build_array(jsonb_build_array('B coût FIFO et marge', x = 10000, 'coût ' || x || ' F, marge ' || (17500 - x) || ' F'));
  perform public.valider_vente(v, l1, 'especes', true, cle);
  select count(*) into n from public.paiements where vente_id = v;
  r := r || jsonb_build_array(jsonb_build_array('B double envoi de la même validation sans effet', n = 1, n || ' paiement'));
  begin
    perform public.valider_vente(v, l1, 'especes', true, gen_random_uuid());
    r := r || jsonb_build_array(jsonb_build_array('B seconde validation refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('B seconde validation refusée', true, sqlerrm));
  end;

  -- C. Commande en ligne, deux produits, paiement à la livraison
  l1 := jsonb_build_array(jsonb_build_object('produit_id', maq, 'poids_g', 3000), jsonb_build_object('produit_id', cap, 'poids_g', 2000));
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    perform public.passer_commande(l1, 'Client Essai', '699000001', 'Quartier Essai', 'especes', gen_random_uuid(), null, 100);
    r := r || jsonb_build_array(jsonb_build_array('C total modifié dans le navigateur refusé', false, 'accepté'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('C total modifié dans le navigateur refusé', true, sqlerrm));
  end;
  j := public.passer_commande(l1, 'Client Essai', '699000001', 'Quartier Essai', 'especes', gen_random_uuid(), null, 21100);
  reset role;
  select * into c from public.commandes where jeton = (j ->> 'jeton')::uuid;
  r := r || jsonb_build_array(jsonb_build_array('C commande enregistrée au bon total', c.total = 21100 and c.total_initial = 20100, c.total || ' F'));
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.avancer_commande(c.id, 'confirmee');
  select public.disponible_g(p) into x from public.produits p where id = cap;
  r := r || jsonb_build_array(jsonb_build_array('C confirmation : stock réservé', x = 8000, 'disponible ' || x || ' g sur 10000'));
  perform public.avancer_commande(c.id, 'preparation');
  perform set_config('request.jwt.claims', json_build_object('sub', vendeur)::text, true);
  j := public.commandes_a_preparer();
  r := r || jsonb_build_array(jsonb_build_array('C liste de préparation sans téléphone ni adresse', j::text not like '%699000001%' and j::text not like '%Quartier Essai%' and jsonb_array_length(j) = 1, j -> 0 ->> 'numero'));
  perform public.preparer_commande(c.id, jsonb_build_array(jsonb_build_object('produit_id', maq, 'poids_g', 3100), jsonb_build_object('produit_id', cap, 'poids_g', 2050)));
  select * into c from public.commandes where id = c.id;
  r := r || jsonb_build_array(jsonb_build_array('C pesée : montant final, écart < 10 % sans accord', c.statut = 'prete' and c.total = 21690 and c.accord is null, c.total || ' F, accord ' || coalesce(c.accord, 'non requis')));
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.affecter_livreur(c.id, livreur);
  perform set_config('request.jwt.claims', json_build_object('sub', autre_livreur)::text, true);
  begin
    perform public.demarrer_livraison(c.id);
    r := r || jsonb_build_array(jsonb_build_array('C un autre livreur ne peut pas partir avec', false, 'accepté'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('C un autre livreur ne peut pas partir avec', true, sqlerrm));
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', livreur)::text, true);
  perform public.demarrer_livraison(c.id);
  perform public.signaler_echec_livraison(c.id, 'Client absent');
  select * into c from public.commandes where id = c.id;
  r := r || jsonb_build_array(jsonb_build_array('C livraison échouée signalée', c.statut = 'prete' and c.echec_motif = 'Client absent', c.statut::text));
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.affecter_livreur(c.id, livreur);
  perform set_config('request.jwt.claims', json_build_object('sub', livreur)::text, true);
  perform public.demarrer_livraison(c.id);
  perform public.confirmer_livraison(c.id, true);
  select statut::text into j from (select to_jsonb(statut) statut from public.paiements where vente_id = c.vente_id) s;
  r := r || jsonb_build_array(jsonb_build_array('C encaissement signalé par le livreur : à vérifier', j #>> '{}' = 'verification', j #>> '{}'));
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.confirmer_paiement(c.vente_id);
  select count(*) into n from public.transactions where vente_id = c.vente_id;
  r := r || jsonb_build_array(jsonb_build_array('C paiement confirmé, historique en 3 étapes', n = 3 and exists (select 1 from public.paiements where vente_id = c.vente_id and statut = 'paye'), n || ' lignes'));

  -- Réservation : ni survente au comptoir, ni commande au-delà du disponible
  perform set_config('request.jwt.claims', '{}', true);
  j := public.passer_commande(jsonb_build_array(jsonb_build_object('produit_id', cap, 'poids_g', 7000)), 'Client Deux', '699000002', 'Quartier Essai', 'especes', gen_random_uuid());
  select * into c2 from public.commandes where jeton = (j ->> 'jeton')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.avancer_commande(c2.id, 'confirmee');
  begin
    perform public.valider_vente(null, jsonb_build_array(jsonb_build_object('produit_id', cap, 'poids_g', 2000)), 'especes', true, gen_random_uuid());
    r := r || jsonb_build_array(jsonb_build_array('Comptoir ne prend pas le stock réservé', false, 'vente acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('Comptoir ne prend pas le stock réservé', true, sqlerrm));
  end;
  begin
    perform public.passer_commande(jsonb_build_array(jsonb_build_object('produit_id', cap, 'poids_g', 1000)), 'Client Trois', '699000003', 'Quartier Essai', 'especes', gen_random_uuid());
    r := r || jsonb_build_array(jsonb_build_array('Commande au-delà du disponible refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('Commande au-delà du disponible refusée', true, sqlerrm));
  end;
  update public.commandes set confirmee_le = now() - interval '49 hours' where id = c2.id;
  select public.disponible_g(p) into x from public.produits p where id = cap;
  r := r || jsonb_build_array(jsonb_build_array('Réservation abandonnée expirée après 48 h', x = 7950, 'disponible ' || x || ' g'));
  perform public.annuler_commande(c2.id, 'Essai terminé');

  -- Écart de plus de 10 % : accord du client
  perform set_config('request.jwt.claims', '{}', true);
  j := public.passer_commande(jsonb_build_array(jsonb_build_object('produit_id', maq, 'poids_g', 2000)), 'Client Quatre', '699000004', 'Quartier Essai', 'orange_money', gen_random_uuid());
  select * into c2 from public.commandes where jeton = (j ->> 'jeton')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.avancer_commande(c2.id, 'confirmee');
  perform public.preparer_commande(c2.id, jsonb_build_array(jsonb_build_object('produit_id', maq, 'poids_g', 1000)));
  select * into c2 from public.commandes where id = c2.id;
  r := r || jsonb_build_array(jsonb_build_array('Écart de 50 % : accord demandé', c2.accord = 'requis', coalesce(c2.accord, 'aucun')));
  begin
    perform public.envoyer_en_livraison(c2.id, livreur);
    r := r || jsonb_build_array(jsonb_build_array('Pas de départ sans accord', false, 'parti'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('Pas de départ sans accord', true, sqlerrm));
  end;
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  perform public.repondre_ecart(c2.jeton, false);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  select stock_g into x from public.produits where id = maq;
  perform public.refaire_pesee(c2.id);
  select stock_g into y from public.produits where id = maq;
  r := r || jsonb_build_array(jsonb_build_array('Refus puis nouvelle pesée : stock rendu', y = x + 1000, x || ' → ' || y || ' g'));
  perform public.preparer_commande(c2.id, jsonb_build_array(jsonb_build_object('produit_id', maq, 'poids_g', 1000)));
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  perform public.repondre_ecart(c2.jeton, true);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.envoyer_en_livraison(c2.id, livreur);
  -- Orange Money prévu, espèces reçues à la porte
  perform public.confirmer_livraison(c2.id, true, 'especes');
  select * into c2 from public.commandes where id = c2.id;
  r := r || jsonb_build_array(jsonb_build_array('Accord client puis encaissement en espèces', c2.statut = 'livree' and exists (select 1 from public.paiements where vente_id = c2.vente_id and mode = 'especes' and statut = 'paye'), c2.statut::text));

  -- D. Orange Money (confirmation manuelle)
  l1 := jsonb_build_array(jsonb_build_object('produit_id', maq, 'poids_g', 1000));
  perform set_config('request.jwt.claims', json_build_object('sub', vendeur)::text, true);
  j := public.valider_vente(null, l1, 'orange_money', true, gen_random_uuid(), null, 'OM-ESSAI-1');
  v := (j ->> 'id')::uuid;
  r := r || jsonb_build_array(jsonb_build_array('D déclaré par un vendeur : à vérifier', exists (select 1 from public.paiements where vente_id = v and statut = 'verification' and montant = 3500), '3500 F'));
  begin
    perform public.confirmer_paiement(v);
    r := r || jsonb_build_array(jsonb_build_array('D le vendeur ne confirme pas lui-même', false, 'confirmé'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('D le vendeur ne confirme pas lui-même', true, sqlerrm));
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.confirmer_paiement(v, 'OM-ESSAI-1');
  begin
    perform public.confirmer_paiement(v, 'OM-ESSAI-1');
    r := r || jsonb_build_array(jsonb_build_array('D double confirmation refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('D double confirmation refusée', true, sqlerrm));
  end;
  begin
    perform public.valider_vente(null, l1, 'orange_money', true, gen_random_uuid(), null, 'OM-ESSAI-1');
    r := r || jsonb_build_array(jsonb_build_array('D référence déjà utilisée refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('D référence déjà utilisée refusée', true, sqlerrm));
  end;
  perform set_config('request.jwt.claims', json_build_object('sub', vendeur)::text, true);
  j := public.valider_vente(null, l1, 'orange_money', true, gen_random_uuid(), null, 'OM-ESSAI-2');
  v2 := (j ->> 'id')::uuid;
  perform set_config('request.jwt.claims', json_build_object('sub', admin)::text, true);
  perform public.rejeter_paiement(v2, 'Argent jamais reçu');
  r := r || jsonb_build_array(jsonb_build_array('D paiement rejeté avec motif historisé', exists (select 1 from public.transactions where vente_id = v2 and type = 'rejet' and motif = 'Argent jamais reçu' and reference = 'OM-ESSAI-2' and montant = 0), 'rejet'));
  perform public.confirmer_paiement(v2, null, 'especes');
  r := r || jsonb_build_array(jsonb_build_array('D puis encaissement en espèces possible', exists (select 1 from public.paiements where vente_id = v2 and statut = 'paye' and mode = 'especes'), 'payé'));
  update public.reglages set reference_om_obligatoire = true;
  begin
    perform public.valider_vente(null, l1, 'orange_money', true, gen_random_uuid());
    r := r || jsonb_build_array(jsonb_build_array('D réglage « référence obligatoire »', false, 'acceptée sans référence'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('D réglage « référence obligatoire »', true, sqlerrm));
  end;

  -- Remboursement : la caisse d'hier ne bouge pas, l'argent sort le jour du remboursement
  j := public.valider_vente(null, l1, 'especes', true, gen_random_uuid());
  v := (j ->> 'id')::uuid;
  alter table public.transactions disable trigger immuable;
  update public.transactions set cree_le = cree_le - interval '1 day' where vente_id = v;
  alter table public.transactions enable trigger immuable;
  x := prive.especes_attendues(auj - 1);
  y := prive.especes_attendues(auj);
  perform public.annuler_vente(v, 'Essai de remboursement');
  r := r || jsonb_build_array(jsonb_build_array('Remboursement : hier inchangé', x = 3500 and prive.especes_attendues(auj - 1) = 3500, x || ' F → ' || prive.especes_attendues(auj - 1) || ' F'));
  r := r || jsonb_build_array(jsonb_build_array('Remboursement : sorti de la caisse du jour', prive.especes_attendues(auj) = y - 3500, y || ' F → ' || prive.especes_attendues(auj) || ' F'));
  begin
    update public.transactions set montant = 0 where vente_id = v;
    r := r || jsonb_build_array(jsonb_build_array('Historique des paiements non modifiable', false, 'modifié'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('Historique des paiements non modifiable', true, sqlerrm));
  end;

  -- E. Dépense, rapport et corrections
  rap := public.rapport(auj, auj);
  r := r || jsonb_build_array(jsonb_build_array('E marge = ventes de produits − coût FIFO', (rap ->> 'marge')::int = (rap ->> 'ca_produits')::int - (rap ->> 'cout_vendu')::int and (rap ->> 'ca')::int = (rap ->> 'ca_produits')::int + (rap ->> 'frais_livraison')::int, 'CA ' || (rap ->> 'ca') || ', dont livraison ' || (rap ->> 'frais_livraison') || ', marge ' || (rap ->> 'marge')));
  insert into public.depenses (montant, categorie, moyen, description) values (5000, 'glace', 'especes', 'Essai') returning id into d;
  rap2 := public.rapport(auj, auj);
  r := r || jsonb_build_array(jsonb_build_array('E dépense : résultat diminué de 5000', (rap ->> 'resultat')::int - (rap2 ->> 'resultat')::int = 5000, (rap ->> 'resultat') || ' → ' || (rap2 ->> 'resultat')));
  insert into public.depenses (montant, categorie, moyen) values (7000, 'marchandises', 'autre');
  rap2 := public.rapport(auj, auj);
  r := r || jsonb_build_array(jsonb_build_array('E achat de marchandises non déduit deux fois', (rap ->> 'resultat')::int - (rap2 ->> 'resultat')::int = 5000 and (rap2 ->> 'depenses')::int = 12000, 'dépenses ' || (rap2 ->> 'depenses') || ', charges ' || (rap2 ->> 'charges')));
  perform public.annuler_depense(d, 'Saisie en double');
  rap2 := public.rapport(auj, auj);
  r := r || jsonb_build_array(jsonb_build_array('E dépense annulée : conservée et non comptée', (rap2 ->> 'resultat') = (rap ->> 'resultat') and exists (select 1 from public.depenses where id = d and annulee_le is not null), rap2 ->> 'resultat'));
  perform public.corriger_lot((select id from public.lots where produit_id = cap), (select restant_g - 1000 from public.lots where produit_id = cap), 'Inventaire');
  rap2 := public.rapport(auj, auj);
  r := r || jsonb_build_array(jsonb_build_array('E écart d''inventaire visible dans le résultat', (rap ->> 'resultat')::int - (rap2 ->> 'resultat')::int = 3000, 'écart ' || (rap2 ->> 'ecarts_valeur') || ' F'));
  begin
    insert into public.depenses (montant, categorie, moyen, jour) values (1, 'glace', 'especes', auj + 1);
    r := r || jsonb_build_array(jsonb_build_array('E dépense datée du futur refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('E dépense datée du futur refusée', true, sqlerrm));
  end;

  -- Clôture définitive et régularisation
  x := prive.especes_attendues(auj);
  perform public.cloturer_journee(auj, x + 5000, 5000);
  r := r || jsonb_build_array(jsonb_build_array('Clôture avec fond de caisse', (select ecart from public.clotures where jour = auj) = 0, 'attendu ' || (x + 5000)));
  begin
    perform public.cloturer_journee(auj, 999999);
    r := r || jsonb_build_array(jsonb_build_array('Clôture non réécrivable', false, 'réécrite'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('Clôture non réécrivable', true, sqlerrm));
  end;
  perform public.regulariser_cloture(auj, x + 4000, 'Billet oublié');
  r := r || jsonb_build_array(jsonb_build_array('Régularisation motivée et historisée', exists (select 1 from public.regularisations_caisse where jour = auj and comptees_avant = x + 5000 and comptees_apres = x + 4000), 'écart ' || (select ecart from public.clotures where jour = auj)));

  -- Déclaration expirée
  perform set_config('request.jwt.claims', '{}', true);
  j := public.declarer_achat(l1, gen_random_uuid());
  update public.ventes set cree_le = now() - interval '13 hours' where jeton = (j ->> 'jeton')::uuid;
  r := r || jsonb_build_array(jsonb_build_array('Déclaration de plus de 12 h : expirée', public.consulter_vente((j ->> 'jeton')::uuid) ->> 'statut' = 'expiree', public.consulter_vente((j ->> 'jeton')::uuid) ->> 'statut'));
  perform set_config('request.jwt.claims', json_build_object('sub', vendeur)::text, true);
  begin
    perform public.valider_vente((select id from public.ventes where jeton = (j ->> 'jeton')::uuid), l1, 'especes', true, gen_random_uuid());
    r := r || jsonb_build_array(jsonb_build_array('Déclaration expirée non validable', false, 'validée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('Déclaration expirée non validable', true, sqlerrm));
  end;

  -- F. Sécurité : vendeur
  set local role authenticated;
  begin
    perform public.rapport(auj, auj);
    r := r || jsonb_build_array(jsonb_build_array('F vendeur : finances refusées', false, 'rapport lu'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F vendeur : finances refusées', true, sqlerrm));
  end;
  select (select count(*) from public.depenses) + (select count(*) from public.clotures) + (select count(*) from public.transactions)
       + (select count(*) from public.lots) + (select count(*) from public.journal) into n;
  r := r || jsonb_build_array(jsonb_build_array('F vendeur : aucune ligne financière lisible', n = 0, n || ' ligne(s)'));
  select count(*) into n from public.commandes;
  r := r || jsonb_build_array(jsonb_build_array('F vendeur : aucune coordonnée de client lisible', n = 0, n || ' commande(s)'));
  begin
    perform public.corriger_lot((select gen_random_uuid()), 0, 'fraude');
    r := r || jsonb_build_array(jsonb_build_array('F vendeur : stock non modifiable', false, 'accepté'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F vendeur : stock non modifiable', sqlstate = '42501', sqlerrm));
  end;
  begin
    update public.produits set stock_g = 999999 where id = maq;
    r := r || jsonb_build_array(jsonb_build_array('F écriture directe du stock refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F écriture directe du stock refusée', true, sqlerrm));
  end;
  begin
    perform public.annuler_vente(v2, 'fraude');
    r := r || jsonb_build_array(jsonb_build_array('F vendeur : annulation refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F vendeur : annulation refusée', true, sqlerrm));
  end;

  -- F. Sécurité : compte sans aucun droit (faille C1)
  reset role;
  update public.commandes set statut = 'livraison', livreur_id = null where id = c.id;
  perform set_config('request.jwt.claims', json_build_object('sub', intrus)::text, true);
  set local role authenticated;
  begin
    perform public.confirmer_livraison(c.id, true);
    r := r || jsonb_build_array(jsonb_build_array('F compte sans droit : livraison refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F compte sans droit : livraison refusée', true, sqlerrm));
  end;
  begin
    perform public.commandes_a_preparer();
    r := r || jsonb_build_array(jsonb_build_array('F compte sans droit : préparation refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F compte sans droit : préparation refusée', true, sqlerrm));
  end;

  -- F. Sécurité : visiteur anonyme
  reset role;
  perform set_config('request.jwt.claims', '{}', true);
  set local role anon;
  begin
    select count(*) into n from public.commandes;
    r := r || jsonb_build_array(jsonb_build_array('F anonyme : commandes illisibles', false, n || ' lues'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F anonyme : commandes illisibles', true, sqlerrm));
  end;
  begin
    perform public.valider_vente(null, l1, 'especes', true, gen_random_uuid());
    r := r || jsonb_build_array(jsonb_build_array('F anonyme : validation refusée', false, 'acceptée'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F anonyme : validation refusée', true, sqlerrm));
  end;
  begin
    update public.reglages set frais_livraison = 0;
    r := r || jsonb_build_array(jsonb_build_array('F anonyme : réglages non modifiables', false, 'modifiés'));
  exception when others then r := r || jsonb_build_array(jsonb_build_array('F anonyme : réglages non modifiables', true, sqlerrm));
  end;
  r := r || jsonb_build_array(jsonb_build_array('F suivi avec un code inventé : rien', public.consulter_commande(gen_random_uuid()) is null, 'vide'));
  select public.disponible_g(p) into x from public.produits p where id = maq;
  r := r || jsonb_build_array(jsonb_build_array('F anonyme : lit le disponible pour la boutique', x > 0, x || ' g'));
  reset role;

  raise exception 'RESULTATS %', (select jsonb_build_object(
    'reussis', count(*) filter (where (e ->> 1)::boolean),
    'echoues', coalesce(jsonb_agg(e) filter (where not coalesce((e ->> 1)::boolean, false)), '[]'),
    'detail', jsonb_agg(concat(case when (e ->> 1)::boolean then 'OK ' else 'ÉCHEC ' end, e ->> 0, ' | ', e ->> 2)))
    from jsonb_array_elements(r) e);
end $$;
