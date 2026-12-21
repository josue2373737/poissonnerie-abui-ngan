import { useEffect, useSyncExternalStore } from 'react'

export type Article = { id: string; saisie: string }

// Le panier et l'historique restent sur le téléphone du client : aucun compte, aucune donnée exposée.
const abonnes = new Set<() => void>()
const lire = (cle: string) => localStorage.getItem(cle) ?? '[]'
function ecrire(cle: string, valeur: unknown) {
  localStorage.setItem(cle, JSON.stringify(valeur))
  abonnes.forEach(f => f())
}
const abonner = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f) } }

export function usePanier() {
  const brut = useSyncExternalStore(abonner, () => lire('panier'))
  const panier = JSON.parse(brut) as Article[]
  return { panier, brut, changer: (p: Article[]) => ecrire('panier', p) }
}

export const commandesEnregistrees = () => JSON.parse(lire('commandes')) as string[]
export const retenirCommande = (jeton: string) =>
  ecrire('commandes', [jeton, ...commandesEnregistrees().filter(j => j !== jeton)].slice(0, 20))
export const oublierCommandes = () => ecrire('commandes', [])

/** Retire du panier les produits qui ne sont plus vendus, pour qu'ils ne bloquent pas la commande. */
export function useNettoyagePanier(produits: { id: string }[] | null) {
  const { panier, changer } = usePanier()
  useEffect(() => {
    if (!produits) return
    const restants = panier.filter(a => produits.some(p => p.id === a.id))
    if (restants.length !== panier.length) changer(restants)
  })
}

export function useFavoris() {
  const favoris = JSON.parse(useSyncExternalStore(abonner, () => lire('favoris'))) as string[]
  const basculer = (id: string) => ecrire('favoris', favoris.includes(id) ? favoris.filter(f => f !== id) : [...favoris, id])
  return { favoris, basculer }
}
