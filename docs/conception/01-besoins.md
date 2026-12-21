# Analyse des besoins

Synthèse du [cahier des charges](../cahier-des-charges.md). Les points marqués « proposition » sont à valider avec la propriétaire.

## Utilisateurs

| Rôle | Contexte | Ce qui compte pour cette personne |
|---|---|---|
| Client en ligne | Téléphone, données mobiles limitées | Voir les prix au kilo, commander vite, être livré |
| Client au comptoir | Debout, scanne le QR code | Déclarer ses poissons en quelques gestes |
| Vendeur | Au comptoir, mains souvent mouillées | Gros boutons, corriger un poids, encaisser |
| Livreur | En déplacement | Adresse, téléphone, montant à encaisser |
| Administratrice | Tout depuis son téléphone | Ce qui est vendu, ce qui reste, ce qui est gagné |

## Droits

| Action | Client | Vendeur | Livreur | Administratrice |
|---|:---:|:---:|:---:|:---:|
| Consulter le catalogue | ✓ | ✓ | ✓ | ✓ |
| Commander ou déclarer un achat | ✓ | ✓ | | ✓ |
| Valider une vente physique | | ✓ | | ✓ |
| Voir ses propres ventes | | ✓ | | ✓ |
| Modifier une vente finalisée | | | | ✓ |
| Voir et confirmer ses livraisons | | | ✓ | ✓ |
| Gérer produits, stocks, dépenses, réductions | | | | ✓ |
| Voir les bénéfices et les rapports | | | | ✓ |

## Règles structurantes

1. Une déclaration faite par le client n'est pas une vente : seul un vendeur la valide.
2. Les prix et les totaux sont calculés par le serveur, jamais acceptés depuis le téléphone.
3. Le stock ne devient jamais négatif et chaque mouvement garde son motif et son auteur.
4. Une commande n'est « payée » qu'après vérification.
5. Les lots les plus anciens sortent en premier (FIFO), et leur coût sert au calcul de la marge.
6. Une vente validée ne s'efface pas : elle se corrige par une annulation ou un remboursement tracé.

## Propositions sur les points ouverts

| Question | Proposition |
|---|---|
| Poids réel différent du poids commandé | Le prix affiché à la commande est provisoire. Le prix final suit la pesée. Au-delà de 10 % d'écart, on appelle le client. |
| Paiement Orange Money et écart de poids | L'écart se règle à la livraison, en plus ou en moins. |
| Stock d'une commande en ligne | Réservé à la confirmation, déduit à la préparation après pesée. |
| Mise en service du paiement | Vérification manuelle d'abord, API ensuite. |
| Historique client par code de vérification | Après la première version des commandes (phase 4), selon le coût des messages. |

## Ordre de priorité

La vente au comptoir et le stock viennent avant la boutique en ligne : ils servent dès le premier jour et alimentent les chiffres du tableau de bord.
