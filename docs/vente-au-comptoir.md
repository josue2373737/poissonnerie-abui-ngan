# Vente au comptoir

## Déroulement

1. Le client scanne le QR code de la caisse, choisit ses produits et les poids, puis envoie sa demande. Il reçoit un numéro.
2. Le vendeur ouvre la demande, pèse, corrige les poids, choisit la réduction et le mode de paiement, touche **Vérifier la vente**, relit le total, puis confirme.
3. La page du client affiche la facture, qu'il peut partager ou enregistrer en PDF.

Un client sans smartphone est servi avec le bouton **Nouvelle vente**.

## Règles

- Les prix viennent toujours de la base, jamais du téléphone.
- La validation sort le stock des lots les plus anciens. Si le stock enregistré est insuffisant, la vente est refusée : enregistrer d'abord l'arrivage ou corriger le lot.
- Un paiement Orange Money saisi par un vendeur reste « en cours de vérification » jusqu'à la confirmation de l'administratrice, dans **Ventes**.
- Seule l'administratrice annule une vente. La marchandise revient dans ses lots, ou passe en perte si elle n'est pas récupérée, et un paiement reçu passe à « Remboursé ».
- Le stock réservé par une commande confirmée ne peut pas être vendu au comptoir.
- Une déclaration non validée expire après 12 heures (réglable).
- Les vendeurs n'appliquent que les réductions créées dans **Plus**, **Réductions**.

## Limites connues

- Le QR code ne fonctionne qu'une fois l'application en ligne.
- La déclaration est ouverte sans compte. Elle est limitée à 100 demandes en attente sur deux heures ; un envoi abusif pourrait donc la bloquer un moment. La vente par **Nouvelle vente** reste possible.
- La liste des demandes se relit toutes les 8 secondes, et demande une connexion.
