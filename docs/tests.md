# Tests et résultats (22 décembre 2026)

## Scénarios en base

Fichier : `supabase/tests/scenarios.sql`. Il s'exécute sur la vraie base et annule tout à la fin : aucune donnée ne reste. Résultat : **56 contrôles réussis sur 56**.

| Scénario | Vérifié |
|---|---|
| A. Arrivage | 30 kg de maquereau en stock, un lot créé, arrivage daté du futur refusé |
| B. Vente de 5 kg | Montant recalculé, stock diminué, coût du lot le plus ancien, double envoi sans doublon, seconde validation refusée |
| C. Commande en ligne | Total falsifié refusé, réservation, préparation, pesée modifiée, accord au-delà de 10 %, échec de livraison, livraison, paiement en espèces |
| D. Orange Money | En vérification, confirmé, double confirmation et référence en double refusées, rejet puis nouvel encaissement. **Simulation : aucun vrai paiement.** |
| E. Dépense | Prise en compte dans le rapport, annulation motivée, achat de marchandises non déduit deux fois |
| F. Accès interdits | Finances, stocks et commandes d'autrui refusés au vendeur, au livreur, au compte sans droit et au visiteur |

## Application

| Test | Résultat |
|---|---|
| Compilation TypeScript stricte et construction Vite | Réussi |
| Vulnérabilités connues des dépendances (`npm audit --omit=dev`) | Aucune |
| 28 écrans en 320, 768 et 1280 px : pas de débordement, boutons d'au moins 40 px en 320 px | Réussi, avec données fictives |
| États panne, chargement et vide | Vus sur la boutique et le tableau de bord |
| Chaque lecture et fonction utilisée existe dans la vraie base et refuse le visiteur | Réussi |
| En-têtes de sécurité : aucune ressource bloquée | Réussi sur la boutique, en local |
| Installation proposée par le navigateur (Edge) | Aucun obstacle |
| Boutique ouverte sans réseau | Réussi : 5 produits affichés, message de coupure |
| Passage de l'ancienne version à la nouvelle (Edge) | Réussi : une seule visite suffit, y compris pour un appareil bloqué |
| Mise à jour suivante | Réussi : message « Une nouvelle version est prête », pas de rechargement d'office |

## Pas encore testé

- Un parcours complet **connecté** (administratrice, vendeur, livreur) dans la nouvelle interface avec la vraie base.
- Deux ventes exactement simultanées. La base verrouille le produit, mais aucun essai de charge n'a été fait.
- De vrais téléphones, le clavier ouvert, l'installation sur Android et iPhone, l'impression.
- Un vrai paiement Orange Money.
