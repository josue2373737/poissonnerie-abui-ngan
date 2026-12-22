# Audit d'Abui ngan (22 décembre 2026)

Méthode : lecture de tout le dépôt (6 migrations, application, documentation), contrôle de la base en ligne (droits, fonctions, conseils de sécurité Supabase) et reproduction des failles dans une transaction entièrement annulée. La base ne contenait alors aucune vente, commande ni dépense.

## Suite donnée (22 décembre 2026)

- **Corrigés** : C1 à C4, E1 à E8, M1 à M10, F5 et F6. Les corrections de base sont dans trois migrations (`20261222070601`, `20261222071153`, `20261222071156`) et vérifiées par les [scénarios](tests.md).
- **Trouvé pendant les vérifications et corrigé** : le catalogue ne s'affichait pas hors connexion, car la règle de cache ne s'appliquait jamais à l'adresse de Supabase.
- **Restent ouverts** : F1 et F2 (réglages Supabase, action du propriétaire), F3 et F4 (acceptés).
- Les règles commerciales modifiées sont à valider : voir [décisions](decisions.md).

## Ce qui tient

- Sécurité par ligne (RLS) active sur toutes les tables, droits retirés puis rouverts colonne par colonne.
- Prix, montants et remises recalculés par la base : le navigateur n'envoie que des produits et des poids.
- Sorties de stock FIFO atomiques, avec verrou sur le produit ; stock jamais négatif.
- Liens de facture et de suivi impossibles à deviner (identifiants aléatoires).
- Aucune clé secrète dans le code ni dans l'historique (la clé « publishable » est faite pour être publique).

## Problèmes critiques

| N° | Problème | Fichiers | Risque | Correction |
|---|---|---|---|---|
| C1 | Un compte **sans aucun droit** (inscription ouverte, ou personnel désactivé) peut marquer « livrée » une commande sans livreur affecté. Reproduit. Il lui faut l'identifiant interne de la commande, qui n'est pas public. | `confirmer_livraison` | Livraison et encaissement falsifiés | Contrôle de rôle qui refuse par défaut |
| C2 | Un remboursement efface l'encaissement du **jour d'origine** au lieu de sortir l'argent le jour du remboursement. Reproduit : la caisse d'hier passe de 17 500 à 0. | `especes_attendues`, `annuler_vente` | Écarts de caisse inexplicables | Journal des mouvements d'argent, non modifiable |
| C3 | La clôture d'une journée peut être réécrite à volonté, sans motif ni trace. Reproduit. | `cloturer_journee` | Écarts de caisse maquillés | Clôture définitive, régularisation motivée et historisée |
| C4 | Une commande « Orange Money » payée en espèces reste comptée en Orange Money. | `confirmer_livraison`, `confirmer_paiement` | Caisse fausse | Choisir le moyen réellement reçu |

## Problèmes élevés

| N° | Problème | Fichiers | Risque | Correction |
|---|---|---|---|---|
| E1 | Le stock réservé par une commande confirmée peut être vendu au comptoir. Reproduit : la commande devient impossible à préparer. | `sortir_fifo` | Client non servi | Stock disponible = stock − réservé |
| E2 | Des commandes sont acceptées au-delà du disponible (16 kg commandés pour 10 kg). | `passer_commande` | Promesses intenables | Vérifier le disponible |
| E3 | Aucun accord du client quand le montant pesé s'écarte de plus de 10 %. Reproduit avec −50 %. | `preparer_commande` | Litiges à la livraison | Accord obligatoire avant le départ |
| E4 | Un stock supprimé par « correction » n'apparaît pas dans le résultat. Reproduit. | `rapport` | Bénéfice surévalué | Compter les écarts d'inventaire |
| E5 | La marge brute inclut les frais de livraison. | `rapport` | Marge surévaluée | Frais de livraison présentés à part |
| E6 | Impossible de rejeter un paiement, ni d'encaisser après un paiement échoué. | paiements | Ventes bloquées | Rejet motivé, nouvel encaissement possible |
| E7 | Pas d'historique propre des paiements ; les dépenses se suppriment. | `paiements`, `depenses` | Traçabilité incomplète | Historique des paiements, dépenses annulées et non supprimées |
| E8 | Pas de livraison « échouée » ni « affectée ». | commandes | Suivi faux | Nouvelles étapes |

## Problèmes moyens

| N° | Problème | Correction |
|---|---|---|
| M1 | Le vendeur peut lire, par l'interface technique, le nom, le téléphone et l'adresse des clients, et n'a pas d'écran de préparation. | Liste de préparation limitée au nécessaire |
| M2 | Le livreur garde accès à toutes ses anciennes commandes et aux coordonnées. | Limiter aux livraisons en cours et du jour |
| M3 | Une déclaration au comptoir n'expire jamais. | Validité limitée (12 h) |
| M4 | Un arrivage daté du futur est accepté (fausse l'ordre FIFO). Reproduit. | Refuser |
| M5 | La mise à jour de l'application recharge la page sans prévenir, même pendant une vente. | Bandeau « Actualiser » |
| M6 | Si un écran ne se charge pas après une mise à jour, l'application affiche une erreur technique. | Écran d'erreur avec « Réessayer » |
| M7 | Une coupure réseau à la connexion affiche « Accès en attente ». | Message réseau distinct |
| M8 | Aucun en-tête de sécurité sur le site. | Fichier `_headers` |
| M9 | Aucun test automatisé. | Scénarios automatisés en base (`supabase/tests/scenarios.sql`) |
| M10 | Les nouvelles tables recevraient par défaut tous les droits publics. | Droits par défaut retirés |

## Problèmes faibles

| N° | Problème | Suite |
|---|---|---|
| F1 | L'inscription publique Supabase est ouverte (les comptes créés n'ont aucun droit). | À fermer dans Supabase (action du propriétaire) |
| F2 | La protection contre les mots de passe divulgués est désactivée (offre payante). | Signalé |
| F3 | Le poids exact en stock est lisible publiquement. | Accepté : sert à limiter les commandes |
| F4 | Cent fausses commandes ou déclarations bloqueraient les envois pendant deux heures. | Accepté ; un anti-robot demanderait un service externe |
| F5 | L'icône Android « maskable » peut être rognée. | Icône avec marge |
| F6 | La boutique affiche des textes génériques et des photos de décoration. | Refonte visuelle |

## Fonctionnalités absentes ou dépendantes d'un service externe

- **Orange Money automatique** : aucun prestataire configuré. La confirmation reste manuelle.
- **Historique client par code SMS** : demande un fournisseur de SMS. L'historique reste sur le téléphone du client.
- **Notifications** (WhatsApp, push) : non réalisées.
- **Paniers personnalisés et fidélité** (phase 6) : non réalisés.
