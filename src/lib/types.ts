export type Role = 'admin' | 'vendeur' | 'livreur'
export type Profil = { id: string; email: string | null; nom: string; telephone: string | null; role: Role | null; actif: boolean }
export type Categorie = { id: string; nom: string; ordre: number }
export type Produit = {
  id: string; categorie_id: string | null; nom: string; description: string | null; photo: string | null
  prix_kg: number; seuil_g: number; stock_g: number; actif: boolean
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
  total_brut: number; remise: number; total: number; cree_le: string; validee_le: string | null; motif_annulation: string | null
  lignes_vente: LigneVente[]; paiements: Paiement | null
}
export type Promotion = {
  id: string; nom: string; type: 'pourcentage' | 'montant'; valeur: number; minimum: number; produit_id: string | null
  debut: string | null; fin: string | null; limite: number | null; utilisations: number; actif: boolean
}
export type Facture = {
  statut: StatutVente; numero: number | null; facture: string | null; date: string
  total_brut: number; remise: number; total: number; mode: ModePaiement | null; paiement: StatutPaiement | null
  lignes: { nom: string; poids_g: number; prix_kg: number; montant: number }[]
}
