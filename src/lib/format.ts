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

export const libelleMode = { especes: 'Espèces', orange_money: 'Orange Money' } as const
export const libellePaiement = {
  en_attente: 'Pas encore payé', verification: 'En cours de vérification', paye: 'Payé', echoue: 'Échoué', rembourse: 'Remboursé',
} as const
export const heure = (date: string) => new Date(date).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Douala' })
/** 2500 grammes deviennent « 2,5 » dans un champ de saisie. */
export const enSaisie = (grammes: number) => String(grammes / 1000).replace('.', ',')
export const montantLigne = (grammes: number, prixKg: number) => Math.round((grammes * prixKg) / 1000)

export const libelleStatut = {
  nouvelle: 'Nouvelle commande', attente: 'En attente de confirmation', confirmee: 'Confirmée', preparation: 'En préparation',
  prete: 'Prête pour livraison', livraison: 'En cours de livraison', livree: 'Livrée', annulee: 'Annulée',
} as const
export const libelleCategorie: Record<string, string> = {
  marchandises: 'Achat de marchandises', transport: 'Transport', glace: 'Glace et conservation', electricite: 'Électricité',
  emballages: 'Emballages', entretien: 'Entretien', livraison: 'Livraison', salaires: 'Salaires', autres: 'Autres charges',
}
