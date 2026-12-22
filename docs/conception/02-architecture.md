# Architecture et arborescence

## Vue d'ensemble

```mermaid
flowchart LR
  C[Boutique publique] --> S
  Q[Portail QR code] --> S
  V[Espace vendeur] --> S
  L[Espace livreur] --> S
  A[Administration] --> S
  subgraph S[Supabase]
    Auth[Authentification] --- DB[(PostgreSQL)]
    F[Fonctions serveur] --- DB
    I[Images] --- DB
  end
  F -.-> OM[Orange Money, non connecté]
```

Une seule application web (React, Vite, PWA). Chaque espace est chargé séparément pour économiser les données.

## Arborescence

| Adresse | Écran | Accès |
|---|---|---|
| `/` | Catalogue | Public |
| `/panier` | Panier | Public |
| `/commande` | Coordonnées et paiement | Public |
| `/suivi/:jeton` | Suivi d'une commande | Lien personnel |
| `/mes-commandes` | Commandes passées depuis ce téléphone | Public |
| `/comptoir` | Déclaration d'achat (cible du QR code) | Public |
| `/facture/:jeton` | Facture | Lien personnel |
| `/connexion` | Connexion du personnel | Personnel |
| `/vendeur` | Ventes à valider | Vendeur |
| `/vendeur/vente/:id` | Vérification et encaissement | Vendeur |
| `/vendeur/preparer` | Pesée des commandes confirmées | Vendeur |
| `/livraisons` | Livraisons affectées | Livreur |
| `/admin` | Tableau de bord | Administratrice |
| `/admin/stocks` | Stocks, lots, arrivages, pertes | Administratrice |
| `/admin/commandes` | Commandes et livraisons | Administratrice |
| `/admin/ventes` | Ventes et historique des paiements | Administratrice |
| `/admin/depenses`, `/admin/rapports` | Dépenses, rapports et clôture | Administratrice |
| `/admin/plus` | Produits, réductions, équipe, réglages | Administratrice |

## Parcours d'une vente au comptoir

```mermaid
sequenceDiagram
  participant C as Client
  participant S as Serveur
  participant V as Vendeur
  C->>S: Scanne le QR, déclare ses poissons
  S-->>C: Numéro d'attente et montant provisoire
  V->>S: Ouvre la demande, pèse, corrige
  V->>S: Valide et enregistre le paiement
  S->>S: Sort le stock (FIFO), écrit la recette
  S-->>C: Facture numérique
```

## Cycle d'une commande en ligne

```mermaid
stateDiagram-v2
  [*] --> Nouvelle
  Nouvelle --> EnAttente: à vérifier
  EnAttente --> Confirmee: stock réservé
  Confirmee --> EnPreparation: pesée
  EnPreparation --> Prete: stock déduit
  Prete --> Prete: accord du client si écart
  Prete --> EnLivraison
  EnLivraison --> Prete: livraison échouée
  EnLivraison --> Livree
  Nouvelle --> Annulee
  Confirmee --> Annulee: stock libéré
  Livree --> [*]
```

Le statut de paiement (en attente, en vérification, payé, échoué, remboursé) est suivi à part du statut de la commande.

## Modèle de données

```mermaid
erDiagram
  CATEGORIE ||--o{ PRODUIT : classe
  PRODUIT ||--o{ LOT : "arrive en"
  FOURNISSEUR ||--o{ LOT : livre
  LOT ||--o{ MOUVEMENT_STOCK : subit
  CLIENT ||--o{ COMMANDE : passe
  COMMANDE ||--|{ LIGNE_COMMANDE : contient
  COMMANDE ||--o| LIVRAISON : "est livrée par"
  VENTE ||--|{ LIGNE_VENTE : contient
  PRODUIT ||--o{ LIGNE_COMMANDE : concerne
  PRODUIT ||--o{ LIGNE_VENTE : concerne
  VENTE ||--o{ PAIEMENT : "réglée par"
  COMMANDE ||--o{ PAIEMENT : "réglée par"
  PROMOTION |o--o{ VENTE : réduit
  PROMOTION |o--o{ COMMANDE : réduit
  PROFIL ||--o{ VENTE : valide
  PROFIL ||--o{ JOURNAL : agit
```

S'y ajoutent les dépenses et les préférences client. `PROFIL` regroupe administratrice, vendeurs et livreurs avec un rôle.

## Choix techniques de sécurité

- Règles d'accès par ligne (RLS) sur toutes les tables.
- La validation d'une vente se fait dans une seule transaction en base : stock, recette et facture réussissent ou échouent ensemble.
- Chaque validation porte un identifiant unique pour empêcher le double enregistrement.
- Les montants sont des entiers en FCFA et les poids des entiers en grammes, pour éviter les erreurs d'arrondi.
