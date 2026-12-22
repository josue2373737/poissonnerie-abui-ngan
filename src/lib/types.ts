export type Role = 'admin' | 'vendeur' | 'livreur'
export type Profil = { id: string; email: string | null; nom: string; telephone: string | null; role: Role | null; actif: boolean }
export type Categorie = { id: string; nom: string; ordre: number }
export type Produit = {
  id: string; categorie_id: string | null; nom: string; description: string | null; photo: string | null; etiquette: string | null
  prix_kg: number; seuil_g: number; stock_g: number; actif: boolean
  /** Stock moins le poids réservé par les commandes confirmées (calculé par la base). */
  disponible_g: number
}
export type Fournisseur = { id: string; nom: string; telephone: string | null }
export type Lot = {
  id: string; produit_id: string; date_arrivee: string; initial_g: number; restant_g: number
  cout_total: number; cout_kg: number; observation: string | null
  fournisseurs: { nom: string } | null
}
export type TypeMouvement = 'arrivage' | 'perte' | 'deterioration' | 'prelevement' | 'correction' | 'vente' | 'annulation'
export type Mouvement = { id: number; type: TypeMouvement; quantite_g: number; motif: string | null; cree_le: string }

export type StatutVente = 'a_valider' | 'validee' | 'annulee'
export type ModePaiement = 'especes' | 'orange_money'
export type StatutPaiement = 'en_attente' | 'verification' | 'paye' | 'echoue' | 'rembourse'
export type LigneVente = { id: number; produit_id: string; nom: string; poids_declare_g: number | null; poids_g: number; prix_kg: number; montant: number }
export type Paiement = { montant: number; mode: ModePaiement; statut: StatutPaiement; reference: string | null }
export type Vente = {
  id: string; jeton: string; statut: StatutVente; jour: string; numero_attente: number | null; facture: string | null
  total_brut: number; remise: number; total: number; frais: number; canal: 'comptoir' | 'en_ligne'; cree_le: string; validee_le: string | null; motif_annulation: string | null
  lignes_vente: LigneVente[]; paiements: Paiement | null
}
export type Transaction = {
  id: number; vente_id: string; type: 'enregistrement' | 'verification' | 'encaissement' | 'rejet' | 'annulation' | 'remboursement'
  montant: number; montant_vente: number; mode: ModePaiement; reference: string | null; motif: string | null; auteur: string | null; cree_le: string
  ventes: { facture: string | null } | null
}
export type Promotion = {
  id: string; nom: string; type: 'pourcentage' | 'montant'; valeur: number; minimum: number; produit_id: string | null
  debut: string | null; fin: string | null; limite: number | null; utilisations: number; actif: boolean
}
export type Facture = {
  statut: StatutVente | 'expiree'; numero: number | null; facture: string | null; date: string
  total_brut: number; remise: number; frais: number; total: number; mode: ModePaiement | null; paiement: StatutPaiement | null
  lignes: { nom: string; poids_g: number; prix_kg: number; montant: number }[]
}

export type StatutCommande = 'nouvelle' | 'attente' | 'confirmee' | 'preparation' | 'prete' | 'livraison' | 'livree' | 'annulee'
export type Accord = 'requis' | 'accepte' | 'refuse' | null
export type LigneCommande = { produit_id: string; nom: string; poids_g: number; prix_kg: number; montant: number }
export type Commande = {
  id: string; jeton: string; numero: string; statut: StatutCommande; client_nom: string; telephone: string; adresse: string
  note: string | null; mode: ModePaiement; total_produits: number; total_initial: number; frais: number; total: number
  livreur_id: string | null; vente_id: string | null; cree_le: string; motif_annulation: string | null
  accord: Accord; accord_par: 'client' | 'administration' | null; confirmee_le: string | null
  affectee_le: string | null; parti_le: string | null; echec_le: string | null; echec_motif: string | null; livree_le: string | null
  lignes_commande: LigneCommande[]
  ventes?: { jeton: string; paiements: Paiement | null } | null
}
export type APreparer = {
  id: string; numero: string; statut: 'confirmee' | 'preparation'; client: string; note: string | null
  lignes: { produit_id: string; nom: string; poids_g: number; prix_kg: number }[]
}
export type SuiviCommande = {
  numero: string; statut: StatutCommande; date: string; mode: ModePaiement; paiement: StatutPaiement | null
  total_produits: number; frais: number; total: number; total_initial: number; accord: Accord; echec: boolean; affectee: boolean; pesee: boolean
  lignes: { produit_id: string; nom: string; poids_g: number; montant: number }[]
}
export type Depense = {
  id: string; montant: number; categorie: string; jour: string; moyen: string; description: string | null; justificatif: string | null
  annulee_le: string | null; motif_annulation: string | null
}
export type CategorieDepense = { id: string; nom: string; actif: boolean; ordre: number }
export type Reglages = {
  frais_livraison: number; reference_om_obligatoire: boolean; seuil_ecart_pct: number; reservation_heures: number; declaration_heures: number
}
export type Regularisation = {
  id: number; comptees_avant: number; comptees_apres: number; attendues_avant: number; attendues_apres: number; motif: string; cree_le: string
}
export type Rapport = {
  ca: number; ca_produits: number; frais_livraison: number; remises: number; nombre: number; comptoir: number; en_ligne: number
  especes: number; orange: number; rembourse: number; attente: number
  cout_vendu: number; marge: number; pertes_valeur: number; pertes_g: number; ecarts_valeur: number; ecarts_g: number
  depenses: number; charges: number; resultat: number
  par_categorie: { categorie: string; nom: string; montant: number }[]
  par_jour: { jour: string; ca: number; marge: number }[]
  produits: { nom: string; poids_g: number; montant: number }[]
  especes_attendues_fin: number
  cloture: { especes_attendues: number; especes_comptees: number; ecart: number; fond: number; regularisations: Regularisation[] } | null
}
