# Ce qu'il faut avant de commencer

## 1. Pour démarrer tout de suite

| Élément | État |
|---|---|
| Compte GitHub | Disponible |
| Compte Supabase | Disponible. Prévoir un projet séparé pour la poissonnerie : le projet existant sert à une autre application |
| Node.js sur l'ordinateur | Installé |
| Logo et couleurs | L'affiche suffit pour commencer |

Le développement peut commencer avec des produits fictifs.

## 2. Informations à demander à la propriétaire

- [ ] Liste des produits avec le prix au kilo et la catégorie
- [ ] Vend-elle aussi du poulet, de la viande ou des saucisses ? L'affiche en montre, le cahier des charges ne parle que de poissons et produits de la mer
- [ ] Photos des produits (prises au téléphone, sur fond propre)
- [ ] Fichier du logo ou de l'affiche en haute qualité, s'il existe
- [ ] Adresse de la boutique et horaires
- [ ] Numéro WhatsApp à utiliser (affiche : 6 79 64 69 07 / 6 58 81 51 01)
- [ ] Nombre de vendeurs et de livreurs
- [ ] Quartiers livrés et frais de livraison
- [ ] Réductions pratiquées aujourd'hui
- [ ] Seuil d'alerte de stock par produit

## 3. Décisions qui changent la conception

- [ ] **Poids réel différent du poids commandé** : que se passe-t-il si le client commande 3 kg et que la pesée donne 3,2 kg, surtout s'il a déjà payé par Orange Money ?
- [ ] **Stock d'une commande en ligne** : à quel moment est-il réservé, puis déduit ?
- [ ] **Nettoyage et découpe** : gratuits ou facturés ?
- [ ] **MTN Mobile Money** : faut-il l'accepter en plus d'Orange Money ?
- [ ] **Historique client** : code envoyé par SMS ou par WhatsApp (chaque envoi est payant) ?

## 4. Démarches à lancer tôt (délais possibles)

- [ ] **Paiement Orange Money automatique** : compte marchand Orange Money et accès API, ou un prestataire de paiement camerounais. Des documents d'entreprise seront probablement demandés. En attendant, l'administratrice vérifie les paiements à la main.
- [ ] **Nom de domaine** (facultatif), par exemple `abuingan.com`.

## 5. Coûts à prévoir

- **Supabase** : l'offre gratuite suffit pour développer. Pour la mise en production, prévoir l'offre Pro (environ 25 USD par mois) pour les sauvegardes quotidiennes et pour éviter la mise en pause du projet.
- **Hébergement** : l'offre gratuite de Vercel est réservée à un usage non commercial. Cloudflare Pages permet un usage commercial gratuitement.
- **SMS de vérification** et **frais de paiement** : selon le prestataire choisi.
