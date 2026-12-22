# Installation et premier compte

## Lancer l'application sur un ordinateur

```powershell
npm install
Copy-Item .env.example .env
npm run dev
```

L'application s'ouvre sur `http://localhost:5173`. `npm run build` prépare la version à mettre en ligne (dossier `dist`).

## Créer le compte de l'administratrice

1. Dans Supabase, ouvrir le projet `poissonnerie-abui-ngan`.
2. Aller dans **Authentication**, **Users**, **Add user**, **Create new user**.
3. Saisir l'e-mail et le mot de passe, cocher **Auto Confirm User**.
4. Donner les droits, dans **SQL Editor** (remplacer l'adresse) :

```sql
update public.profils set role = 'admin', actif = true where email = 'adresse@exemple.com';
```

Les comptes suivants (vendeurs, livreurs) se créent de la même façon, puis s'activent dans l'application : **Plus**, **Équipe**.

Conseil : dans les réglages d'Authentication, désactiver l'inscription libre (**Allow new users to sign up**). Un compte créé ainsi n'aurait aucun droit, mais autant l'empêcher.

## Base de données

- Schéma et règles d'accès : `supabase/migrations/`.
- Montants en FCFA entiers, poids en grammes.
- Le stock d'un produit est la somme de ses lots. Il ne se modifie que par un arrivage, une sortie ou une correction, chacun tracé.
- Le contrôle de sécurité de Supabase signale les fonctions de stock et de vente comme « SECURITY DEFINER ». C'est voulu : les fonctions réservées au personnel vérifient elles-mêmes le rôle de l'appelant, et seules `declarer_achat`, `consulter_vente`, `passer_commande`, `consulter_commande`, `repondre_ecart` et `disponible_g` sont ouvertes sans compte.
- Tests des règles : exécuter `supabase/tests/scenarios.sql` dans **SQL Editor**. Il se termine volontairement par une erreur « RESULTATS » qui affiche le bilan et annule tout.
