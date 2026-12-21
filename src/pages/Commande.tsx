import { useMemo, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { useEnvoi } from '../lib/useEnvoi'
import { enGrammes, fcfa, montantLigne } from '../lib/format'
import { retenirCommande, useNettoyagePanier, usePanier } from '../lib/panier'
import type { ModePaiement, Produit } from '../lib/types'

export default function Commande() {
  const aller = useNavigate()
  const { panier, brut, changer } = usePanier()
  const produits = useChargement<Produit[]>(() => supabase.from('produits').select('*').eq('actif', true))
  const reglages = useChargement<{ frais_livraison: number }>(() => supabase.from('reglages').select('frais_livraison').single())
  useNettoyagePanier(produits.donnees)
  const [mode, setMode] = useState<ModePaiement>('especes')
  // Une fois la commande partie, le panier vidé ne doit pas renvoyer vers l'écran du panier.
  const partie = useRef(false)
  const cle = useMemo(() => crypto.randomUUID(), [brut, mode])

  const sousTotal = panier.reduce((s, a) => {
    const p = produits.donnees?.find(x => x.id === a.id)
    return s + (p ? montantLigne(enGrammes(a.saisie) || 0, p.prix_kg) : 0)
  }, 0)
  const frais = reglages.donnees?.frais_livraison ?? 0

  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const { data, error } = await supabase.rpc('passer_commande', {
      p_lignes: panier.map(a => ({ produit_id: a.id, poids_g: enGrammes(a.saisie) })),
      p_nom: champs.get('nom'), p_telephone: champs.get('telephone'), p_adresse: champs.get('adresse'),
      p_note: champs.get('note'), p_mode: mode, p_cle: cle,
    })
    if (error) throw error
    const { jeton } = data as { jeton: string }
    retenirCommande(jeton)
    partie.current = true
    aller(`/suivi/${jeton}`, { replace: true })
    changer([])
  })

  if (!panier.length && !partie.current) return <Navigate to="/panier" replace />
  return (
    <div className="ecran">
      <header className="entete"><h1>Livraison et paiement</h1></header>
      <main>
        <form onSubmit={envoyer}>
          <label>Nom et prénom<input name="nom" autoComplete="name" required /></label>
          <label>Téléphone<input name="telephone" type="tel" autoComplete="tel" placeholder="6 XX XX XX XX" required /></label>
          <label>Adresse de livraison<input name="adresse" autoComplete="street-address" placeholder="Quartier, repère" required /></label>
          <label>Remarque (découpe, horaire), facultative<input name="note" /></label>
          <fieldset>
            <legend>Paiement</legend>
            <label className="choix"><input type="radio" checked={mode === 'especes'} onChange={() => setMode('especes')} />Espèces à la livraison</label>
            <label className="choix"><input type="radio" checked={mode === 'orange_money'} onChange={() => setMode('orange_money')} />Orange Money</label>
          </fieldset>
          {mode === 'orange_money' && <p className="note">Ne payez rien maintenant : la poissonnerie vous appelle avec le montant exact après la pesée.</p>}
          <div className="totaux">
            <div><span>Produits</span><b>{fcfa(sousTotal)}</b></div>
            <div><span>Livraison</span><b>{fcfa(frais)}</b></div>
            <div className="final"><span>Total provisoire</span><b className="montant">{fcfa(sousTotal + frais)}</b></div>
          </div>
          {erreur && <p className="alerte" role="alert">{erreur}</p>}
          <button className="bouton" disabled={occupe}>{occupe ? 'Envoi…' : 'Confirmer la commande'}</button>
        </form>
      </main>
    </div>
  )
}
