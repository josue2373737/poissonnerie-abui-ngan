import type { TypeMouvement } from './types'

const nombre = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 })

export const fcfa = (montant: number) => `${nombre.format(Math.round(montant))} FCFA`
export const kg = (grammes: number) => `${nombre.format(grammes / 1000)} kg`
export const jour = (date: string) => new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
export const aujourdhui = () => new Date().toLocaleDateString('fr-CA', { timeZone: 'Africa/Douala' })

/** « 2,5 » kilos saisis au clavier deviennent 2500 grammes. */
export const enGrammes = (saisie: string) => Math.round(Number(saisie.replace(/\s/g, '').replace(',', '.')) * 1000)
export const enEntier = (saisie: string) => Math.round(Number(saisie.replace(/\s/g, '').replace(',', '.')))

export const libelleMouvement: Record<TypeMouvement, string> = {
  arrivage: 'Arrivage', perte: 'Perte', deterioration: 'Produit détérioré', prelevement: 'Prélèvement interne',
  correction: 'Correction', vente: 'Vente', annulation: 'Annulation',
}
