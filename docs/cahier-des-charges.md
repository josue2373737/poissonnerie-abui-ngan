# CAHIER DES CHARGES FONCTIONNEL ET TECHNIQUE
## Application de gestion et de digitalisation d'une poissonnerie

**Version :** 1.0  
**Type de projet :** Application Web Progressive (PWA)  
**Secteur :** Commerce de poissons et produits de la mer  
**Localisation :** Cameroun  
**Devise :** Franc CFA (FCFA)  
**Utilisateurs principaux :** Clients, administratrice et vendeurs  
**Support principal :** Smartphone Android et iOS

---

# 1. PRÉSENTATION GÉNÉRALE DU PROJET

## 1.1. Contexte

Dans le cadre du développement de son activité commerciale, la poissonnerie souhaite mettre en place un système numérique permettant de centraliser et d'automatiser la gestion de ses opérations quotidiennes.

L'objectif est de digitaliser l'ensemble du processus commercial : consultation des marchandises, commandes en ligne, ventes physiques, gestion des stocks, paiements, livraisons et suivi financier.

La solution devra fonctionner principalement depuis un smartphone, sans nécessiter l'utilisation d'un ordinateur.

Elle devra également offrir aux clients une expérience d'achat simple, accessible depuis un navigateur web ou après installation de l'application sur leur téléphone.

## 1.2. Objectifs du projet

Les objectifs principaux sont :

- Digitaliser les ventes physiques et en ligne.
- Faciliter les commandes et les livraisons.
- Automatiser le suivi des stocks en kilogrammes.
- Centraliser les recettes et les dépenses.
- Calculer automatiquement les marges et les bénéfices.
- Conserver l'historique des achats des clients.
- Développer la fidélisation grâce aux recommandations personnalisées.
- Réduire les erreurs de facturation et les pertes de marchandises.
- Permettre à l'administratrice de piloter son activité depuis son téléphone.

## 1.3. Périmètre du projet

La première version concerne une seule poissonnerie physique.

Elle comprend trois espaces principaux :

1. Une interface publique destinée aux clients.
2. Un portail de vente physique accessible par QR code.
3. Un espace d'administration privé destiné à la gestion de la poissonnerie.

---

# 2. DESCRIPTION DES UTILISATEURS ET DES RÔLES

L'application devra gérer trois catégories d'utilisateurs.

## 2.1. Le client

Le client doit pouvoir utiliser l'application sans créer de compte traditionnel.

Il pourra :
- Consulter les marchandises disponibles.
- Consulter les prix au kilogramme.
- Constituer un panier.
- Passer une commande.
- Renseigner ses coordonnées.
- Choisir un mode de paiement.
- Demander une livraison.
- Consulter les informations relatives à sa commande.
- Retrouver ses achats précédents après identification de son numéro de téléphone.
- Recevoir des propositions de paniers personnalisés.

## 2.2. Le vendeur

Le vendeur intervient principalement dans les ventes physiques.

Il pourra :
- Accéder à une interface de validation des ventes.
- Consulter les achats initiés depuis le QR code.
- Vérifier les produits et les poids.
- Corriger les quantités si nécessaire.
- Confirmer les prix appliqués.
- Appliquer les réductions autorisées.
- Valider une vente.
- Enregistrer le mode de paiement.
- Consulter les ventes qu'il a réalisées, selon les permissions accordées.

Le vendeur ne devra pas avoir accès aux informations financières globales, aux paramètres sensibles ou à la gestion complète de la boutique.

## 2.3. L'administratrice

L'administratrice est la propriétaire ou la responsable principale de la poissonnerie.

Elle dispose de tous les droits de gestion.

Elle pourra :
- Gérer les produits et leurs prix.
- Gérer les stocks et les approvisionnements.
- Consulter et superviser toutes les ventes.
- Gérer les commandes et les livraisons.
- Gérer les dépenses.
- Configurer les réductions.
- Consulter les statistiques.
- Consulter les bénéfices.
- Gérer les vendeurs et leurs permissions.
- Consulter les historiques et les rapports.
- Configurer les paramètres de la poissonnerie.

L'espace administrateur devra être optimisé pour une utilisation exclusivement mobile.

---

# 3. MODULE CLIENT : BOUTIQUE EN LIGNE

## 3.1. Accès à la boutique

L'application devra être accessible depuis une adresse web publique.

Le client pourra :
- Accéder directement au site depuis son navigateur.
- Installer l'application sur son téléphone grâce à la technologie PWA.
- Utiliser les principales fonctionnalités sans télécharger une application depuis Play Store ou App Store.

L'interface devra être responsive et adaptée aux écrans mobiles.

## 3.2. Catalogue des marchandises

La boutique devra afficher les produits disponibles.

Chaque produit devra posséder :
- Un nom.
- Une photographie.
- Une description facultative.
- Un prix au kilogramme.
- Une quantité disponible.
- Un statut de disponibilité.

Exemples de catégories :
- Poissons de mer.
- Poissons d'eau douce.
- Poissons entiers.
- Poissons découpés.
- Autres produits de la mer.

L'administratrice pourra créer, modifier, désactiver ou supprimer les produits.

Un produit dont le stock est épuisé ne devra plus pouvoir être commandé.

## 3.3. Gestion du panier

Le client pourra ajouter plusieurs produits à son panier.

Pour chaque produit, il devra pouvoir sélectionner la quantité souhaitée en kilogrammes.

Le panier affichera :
- Le nom du produit.
- La quantité souhaitée.
- Le prix unitaire.
- Le montant correspondant.
- Le montant total provisoire.

Le système devra recalculer automatiquement le montant à chaque modification.

Les prix devront être vérifiés au moment de la confirmation de la commande.

## 3.4. Identification du client sans compte

Le système ne devra pas imposer la création d'un compte avec mot de passe.

Au moment de la validation de la commande, le client renseignera :

- Nom et prénom.
- Numéro de téléphone.
- Adresse de livraison.

Le numéro de téléphone servira d'identifiant commercial pour retrouver son historique d'achats.

Pour protéger les données personnelles, l'accès à cet historique devra nécessiter une vérification du numéro, par exemple au moyen d'un code OTP.

Les informations ne devront pas être exposées à une personne qui connaîtrait simplement le numéro de téléphone du client.

## 3.5. Paiement et confirmation

Deux modes de paiement devront être proposés :

**Paiement à la livraison**
- Le client confirme sa commande.
- La commande est transmise à la poissonnerie.
- Le paiement est enregistré après encaissement.

**Orange Money**
- Le client sélectionne Orange Money.
- Le système déclenche le parcours de paiement disponible.
- La transaction est vérifiée automatiquement si une API compatible est intégrée.
- En cas de traitement manuel, l'administratrice vérifie le paiement avant de confirmer son statut.

Les statuts de paiement devront être distincts :
- En attente.
- En cours de vérification.
- Payé.
- Échoué.
- Remboursé.

Une commande ne devra jamais être considérée comme payée sur la seule base d'une déclaration du client.

## 3.6. Historique et recommandations personnalisées

Le système devra enregistrer les achats associés à chaque numéro de téléphone vérifié.

Il devra analyser :
- Les produits achetés.
- Les quantités habituelles.
- La fréquence des commandes.
- Les préférences d'achat.
- Les paniers précédemment constitués.

À partir de ces informations, il pourra proposer des paniers personnalisés.

Exemple :

Une cliente achète régulièrement :
- 3 kg de maquereau.
- 2 kg de carpe.

L'application pourra lui proposer automatiquement un panier similaire lors de sa prochaine visite.

Les recommandations devront rester facultatives et modifiables.

La première version pourra utiliser un système de règles simples basé sur l'historique, sans nécessiter une intelligence artificielle coûteuse.

---

# 4. MODULE DE VENTE PHYSIQUE PAR QR CODE

## 4.1. Principe de fonctionnement

Un QR code permanent sera affiché à la caisse de la poissonnerie.

Lorsqu'un client vient acheter des poissons physiquement, il pourra scanner ce QR code avec son smartphone.

Il sera automatiquement redirigé vers un portail de déclaration de ses achats.

Ce portail devra être accessible sans création de compte.

## 4.2. Déclaration des achats

Le client pourra sélectionner les produits achetés et renseigner les quantités en kilogrammes.

Exemple :

- Maquereau : 5 kg.
- Carpe : 3 kg.
- Bar : 2 kg.

L'application calculera un montant provisoire à partir des tarifs enregistrés.

## 4.3. Validation par le vendeur

La déclaration du client ne constitue pas une vente définitive.

Le vendeur devra obligatoirement :
1. Accéder à la demande de vente.
2. Vérifier les poissons sélectionnés.
3. Contrôler les poids réellement achetés.
4. Corriger les quantités si nécessaire.
5. Vérifier les tarifs.
6. Appliquer les réductions autorisées.
7. Confirmer le montant définitif.

La vente ne pourra être finalisée qu'après cette validation.

Le système devra empêcher la modification d'une vente déjà finalisée sans autorisation administrative.

## 4.4. Facturation automatique

Après validation, l'application générera une facture numérique.

La facture devra contenir :
- Un numéro unique.
- La date et l'heure.
- Les produits achetés.
- Les quantités validées.
- Les prix unitaires.
- Les réductions appliquées.
- Le montant total.
- Le mode de paiement.
- Le statut de paiement.

Le client pourra consulter sa facture depuis son téléphone.

Il pourra également la télécharger ou la partager.

## 4.5. Gestion des réductions

L'administratrice pourra créer des règles commerciales.

Exemples :
- Réduction selon un code promotionnel.
- Réduction à partir d'un certain montant.
- Réduction pour les clients fidèles.
- Réduction sur certains produits.
- Réduction exceptionnelle.

Chaque réduction devra posséder des paramètres configurables :
- Nom ou code.
- Type de réduction.
- Valeur ou pourcentage.
- Date de début.
- Date d'expiration.
- Conditions d'utilisation.
- Limite éventuelle.

Les vendeurs ne pourront appliquer que les réductions autorisées.

---

# 5. MODULE DE GESTION DES STOCKS

La gestion des stocks est essentielle pour une poissonnerie.

Le stock devra être exprimé principalement en kilogrammes.

## 5.1. Enregistrement des arrivages

À chaque approvisionnement, l'administratrice devra pouvoir enregistrer :

- Le produit reçu.
- Le fournisseur.
- Le poids reçu.
- Le prix d'achat total.
- Le coût d'achat au kilogramme.
- La date d'arrivée.
- Les observations éventuelles.

Le stock disponible sera automatiquement augmenté.

## 5.2. Sorties de stock

Les sorties devront être enregistrées automatiquement lors des ventes validées.

Le système devra également permettre d'enregistrer :
- Les pertes.
- Les produits détériorés.
- Les prélèvements internes.
- Les corrections exceptionnelles de stock.

Chaque mouvement devra être historisé avec sa date, son motif et son auteur.

## 5.3. Alertes

L'administratrice pourra définir un seuil minimal pour chaque produit.

Lorsque le stock atteint ce seuil, une notification sera affichée.

## 5.4. Gestion des lots et de la fraîcheur

Le système devra permettre de distinguer les différents arrivages d'un même produit.

Chaque lot pourra avoir :
- Une date d'arrivée.
- Une quantité initiale.
- Une quantité restante.
- Un prix d'achat.
- Une observation sur son état.

Le système devra favoriser l'écoulement des lots les plus anciens en priorité, selon une logique FIFO, afin de limiter les pertes.

---

# 6. MODULE DE GESTION DES COMMANDES ET LIVRAISONS

La poissonnerie assurera elle-même ses livraisons.

## 6.1. Gestion des commandes

L'administratrice pourra consulter toutes les commandes.

Les statuts seront :
1. Nouvelle commande.
2. En attente de confirmation.
3. Confirmée.
4. En préparation.
5. Prête pour livraison.
6. En cours de livraison.
7. Livrée.
8. Annulée.

## 6.2. Organisation des livraisons

L'administratrice pourra :
- Consulter les commandes à livrer.
- Consulter les coordonnées des clients.
- Consulter leurs adresses.
- Affecter une livraison à un livreur.
- Modifier le statut de livraison.
- Enregistrer les frais de livraison.

Un espace livreur simplifié pourra être prévu pour permettre à la personne chargée de la livraison de consulter uniquement les commandes qui lui sont affectées et de confirmer leur remise.

## 6.3. Confirmation de livraison

Une commande sera considérée comme livrée après confirmation de la remise au client.

Pour les paiements à la livraison, le livreur devra également pouvoir signaler que le paiement a été encaissé.

L'administratrice pourra vérifier et rapprocher les encaissements.

---

# 7. MODULE DE GESTION FINANCIÈRE ET COMPTABLE

Ce module constitue l'un des éléments les plus importants de l'application.

Il doit permettre à l'administratrice de connaître précisément la situation financière de son commerce.

## 7.1. Suivi des recettes

Toutes les ventes devront être enregistrées automatiquement.

Les recettes seront classées selon :
- Ventes physiques.
- Commandes en ligne.
- Paiements Orange Money.
- Paiements en espèces.

Les ventes non payées devront être distinguées des recettes réellement encaissées.

## 7.2. Gestion des dépenses

L'administratrice pourra enregistrer toutes les dépenses.

Exemples :
- Achat de marchandises.
- Transport des marchandises.
- Glace et conservation.
- Électricité.
- Emballages.
- Entretien.
- Livraison.
- Salaires et rémunérations.
- Autres charges.

Chaque dépense devra comporter :
- Un montant.
- Une catégorie.
- Une date.
- Un moyen de paiement.
- Une description facultative.
- Une pièce justificative facultative.

## 7.3. Calcul automatique des bénéfices

Le système devra distinguer plusieurs indicateurs.

**Chiffre d'affaires :**

Somme des ventes validées sur une période.

**Coût des marchandises vendues :**

Coût d'achat correspondant aux quantités réellement vendues.

**Marge brute :**

Chiffre d'affaires - coût des marchandises vendues.

**Résultat d'exploitation estimé :**

Marge brute - autres charges d'exploitation.

Les pertes de marchandises devront être intégrées dans le suivi des charges et de la rentabilité.

Le système devra éviter de soustraire une deuxième fois le coût des marchandises déjà comptabilisé dans le coût des ventes.

Les indicateurs financiers devront distinguer les ventes réalisées, les sommes effectivement encaissées et les montants restant à recevoir.

## 7.4. Clôture journalière

L'application devra proposer un bilan journalier comprenant :

- Total des ventes physiques.
- Total des ventes en ligne.
- Total encaissé en espèces.
- Total encaissé par Orange Money.
- Paiements en attente.
- Total des dépenses.
- Coût des marchandises vendues.
- Marge brute estimée.
- Résultat estimé.
- Écarts éventuels de caisse.

L'administratrice pourra consulter les bilans des jours précédents.

## 7.5. Rapports périodiques

Le système devra produire des rapports :
- Journaliers.
- Hebdomadaires.
- Mensuels.
- Personnalisés selon une période.

Les rapports pourront être consultés directement sur téléphone et exportés au format PDF.

---

# 8. TABLEAU DE BORD DE L'ADMINISTRATRICE

L'écran d'accueil de l'administration devra présenter les indicateurs essentiels.

## 8.1. Indicateurs principaux

- Chiffre d'affaires du jour.
- Nombre de ventes.
- Total des commandes en ligne.
- Montant encaissé.
- Dépenses du jour.
- Marge brute estimée.
- Résultat estimé.
- Niveau des stocks.

## 8.2. Visualisations

L'application devra intégrer des graphiques simples :
- Évolution du chiffre d'affaires.
- Produits les plus vendus.
- Répartition des ventes physiques et en ligne.
- Répartition des dépenses.
- Évolution des marges.
- Évolution des stocks.

Les graphiques devront rester lisibles sur un écran de smartphone.

---

# 9. NOTIFICATIONS

Le système devra gérer plusieurs types de notifications :

- Nouvelle commande.
- Paiement confirmé.
- Paiement en attente de vérification.
- Commande annulée.
- Livraison à effectuer.
- Stock faible.
- Dépense enregistrée.
- Bilan journalier disponible.

Les clients pourront recevoir des confirmations de commande et des mises à jour de livraison.

Les notifications pourront être intégrées progressivement avec les notifications PWA et WhatsApp, selon les possibilités techniques et les coûts des services utilisés.

---

# 10. EXIGENCES TECHNIQUES

## 10.1. Architecture générale

La solution devra être développée sous la forme d'une application web progressive (PWA).

Elle devra être composée de :
- Une interface publique.
- Un portail de vente physique.
- Une interface d'administration.
- Un backend centralisé.
- Une base de données relationnelle.

## 10.2. Technologies recommandées

| Composant | Technologie |
|---|---|
| Frontend | React + Vite |
| Langage | JavaScript ou TypeScript |
| Styles | CSS personnalisé |
| PWA | Vite PWA |
| Backend | Supabase |
| Base de données | PostgreSQL |
| Authentification | Supabase Auth |
| Stockage des images | Supabase Storage |
| Hébergement | Vercel ou solution équivalente |
| Paiement | Intégration Orange Money compatible |

Ces technologies constituent une proposition technique et pourront être adaptées selon les contraintes du développement.

## 10.3. Compatibilité

L'application devra :
- Fonctionner sur Android et iOS.
- Être compatible avec les navigateurs modernes.
- Être installable depuis le site.
- Être adaptée aux petits écrans.
- Limiter la consommation de données mobiles.
- Permettre la consultation de certaines informations déjà chargées en cas de coupure Internet.

Les opérations sensibles, notamment les paiements, les validations et les mouvements de stock, devront nécessiter une connexion au serveur.

## 10.4. Sécurité

Les mesures suivantes seront obligatoires :

- Authentification sécurisée de l'administratrice et des vendeurs.
- Gestion des permissions par rôle.
- Protection des données personnelles.
- Protection contre les modifications non autorisées.
- Historisation des transactions.
- Sauvegardes régulières.
- Protection des opérations financières.
- Vérification des paiements.
- Prévention des doubles validations et doubles débits.
- Journalisation des actions sensibles.

Les données clients devront être traitées conformément aux exigences applicables en matière de protection des données personnelles.

---

# 11. STRUCTURE PRÉVISIONNELLE DE LA BASE DE DONNÉES

Les principales entités seront :

1. **Administrateurs** : informations et permissions.
2. **Vendeurs** : informations et accès.
3. **Clients** : identité et coordonnées.
4. **Produits** : catalogue et prix.
5. **Catégories** : classification des marchandises.
6. **Fournisseurs** : informations commerciales.
7. **Lots de marchandises** : arrivages et coûts d'achat.
8. **Mouvements de stock** : entrées, sorties et pertes.
9. **Commandes** : commandes en ligne.
10. **Détails des commandes** : produits et quantités.
11. **Ventes physiques** : transactions réalisées en boutique.
12. **Détails des ventes** : produits et poids validés.
13. **Paiements** : transactions et statuts.
14. **Livraisons** : affectations et suivi.
15. **Dépenses** : charges commerciales.
16. **Promotions** : codes et règles de réduction.
17. **Historique des actions** : traçabilité des opérations.
18. **Préférences clients** : données utilisées pour les recommandations.

Les relations entre ces entités devront garantir la cohérence des données et l'historisation des opérations.

---

# 12. RÈGLES DE GESTION IMPORTANTES

Les règles suivantes devront être respectées :

1. Aucun client ne peut modifier une vente physique après sa validation.
2. Toute vente physique doit être validée par un vendeur autorisé.
3. Toute vente validée doit générer un enregistrement financier et un mouvement de stock.
4. Une commande en ligne ne doit pas diminuer définitivement le stock avant la confirmation prévue par le processus commercial.
5. Le stock ne peut pas devenir négatif.
6. Toute modification exceptionnelle du stock doit être justifiée.
7. Les paiements doivent être vérifiés avant de passer au statut payé.
8. Une transaction ne peut être comptabilisée deux fois.
9. Les réductions doivent respecter les conditions définies par l'administratrice.
10. Les opérations sensibles doivent être historisées.
11. Les dépenses doivent être enregistrées séparément des recettes.
12. Les bénéfices doivent être calculés sur les coûts réels des marchandises vendues.
13. Les ventes annulées ou remboursées doivent faire l'objet d'une régularisation cohérente du stock et des finances.
14. Les informations personnelles des clients ne doivent être accessibles qu'aux personnes autorisées.

---

# 13. INTERFACE ET EXPÉRIENCE UTILISATEUR

L'application devra adopter un design professionnel, moderne et commercial.

Les principes de conception seront :

- Approche mobile-first.
- Navigation simple.
- Interface épurée.
- Bonne lisibilité.
- Photographies de qualité des produits.
- Boutons suffisamment grands.
- Formulaires simples.
- Tableaux de bord visuels.
- Navigation intuitive entre les modules.

L'espace client devra favoriser la simplicité et la rapidité d'achat.

L'espace administration devra favoriser la visibilité des informations et la rapidité des opérations.

L'identité graphique de la poissonnerie sera définie dans une charte graphique distincte.

---

# 14. PHASES DE DÉVELOPPEMENT

Le projet pourra être réalisé progressivement.

## Phase 1 : Conception et identité graphique
- Analyse des besoins.
- Architecture fonctionnelle.
- Arborescence.
- Charte graphique.
- Maquettes des interfaces.

## Phase 2 : Développement du catalogue et de l'administration
- Gestion des produits.
- Gestion des prix.
- Gestion des stocks.
- Tableau de bord.
- Gestion des accès.

## Phase 3 : Développement des ventes physiques
- Génération du QR code.
- Portail de déclaration des achats.
- Validation par le vendeur.
- Facturation.
- Enregistrement des paiements.

## Phase 4 : Développement de la boutique en ligne
- Catalogue public.
- Panier.
- Identification client.
- Commandes.
- Paiements.
- Historique des achats.

## Phase 5 : Gestion financière et logistique
- Gestion des dépenses.
- Calcul des marges.
- Rapports financiers.
- Gestion des livraisons.
- Notifications.

## Phase 6 : Personnalisation et fidélisation
- Analyse des historiques.
- Suggestions de paniers.
- Promotions personnalisées.
- Programme de fidélité.

## Phase 7 : Tests et mise en production
- Tests fonctionnels.
- Tests de sécurité.
- Tests de paiement.
- Tests de stock.
- Tests sur différents téléphones.
- Installation PWA.
- Formation de l'administratrice et des vendeurs.

---

# 15. CRITÈRES DE VALIDATION ET DE LIVRAISON

Le projet sera considéré comme fonctionnel lorsque :

- Le client pourra commander sans créer de compte classique.
- Les commandes seront correctement enregistrées.
- Les produits et prix seront consultables.
- Le QR code permettra d'accéder au portail de vente physique.
- Le vendeur pourra vérifier et valider les poids.
- Une facture sera générée pour chaque vente validée.
- Les stocks seront actualisés automatiquement.
- Les paiements seront correctement suivis.
- Les livraisons pourront être suivies.
- Les dépenses pourront être enregistrées.
- Les marges et résultats seront calculés correctement.
- L'administratrice pourra consulter les rapports depuis son téléphone.
- L'application pourra être installée comme PWA.
- Les accès et permissions fonctionneront correctement.

---

# 16. ÉVOLUTIONS ENVISAGÉES

Après la mise en production de la première version, plusieurs évolutions pourront être envisagées :

- Ajout de nouvelles boutiques.
- Gestion de plusieurs points de vente.
- Application mobile native.
- Balance électronique connectée.
- Gestion avancée des fournisseurs.
- Comptabilité plus complète.
- Programme de fidélité avancé.
- Recommandations intelligentes basées sur l'intelligence artificielle.
- Analyse prédictive des ventes.
- Automatisation avancée des campagnes commerciales.

---

# 17. RÉSULTAT ATTENDU

La solution finale devra constituer un véritable système de gestion commerciale centralisé.

Elle devra permettre à la poissonnerie de gérer ses ventes physiques et numériques, ses stocks, ses commandes, ses livraisons et ses finances depuis un simple smartphone.

Le système devra réduire les interventions manuelles, améliorer la traçabilité des opérations et fournir à l'administratrice une vision claire de la rentabilité de son activité.

**L'objectif final est de permettre à la propriétaire de gérer efficacement son commerce sans dépendre d'un ordinateur, tout en offrant aux clients une expérience d'achat moderne, simple et rapide.**
