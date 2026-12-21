import { aujourdhui, montantLigne } from './format'
import type { Promotion } from './types'

/**
 * Aperçu de la remise à l'écran. La base refait le même calcul et fait seule autorité.
 * Renvoie null quand la réduction ne s'applique pas à ce panier.
 */
export function remise(p: Promotion, lignes: { produit_id: string; grammes: number; prix_kg: number }[]) {
  const jour = aujourdhui()
  if (!p.actif || (p.debut && jour < p.debut) || (p.fin && jour > p.fin) || (p.limite && p.utilisations >= p.limite)) return null
  const total = lignes.reduce((s, l) => s + montantLigne(l.grammes, l.prix_kg), 0)
  if (total < p.minimum) return null
  const base = p.produit_id
    ? lignes.filter(l => l.produit_id === p.produit_id).reduce((s, l) => s + montantLigne(l.grammes, l.prix_kg), 0)
    : total
  if (!base) return null
  return p.type === 'pourcentage' ? Math.round((base * p.valeur) / 100) : Math.min(p.valeur, base)
}
