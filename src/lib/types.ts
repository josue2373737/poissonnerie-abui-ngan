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
