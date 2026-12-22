import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { annoncer } from '../lib/annonce'
import { enGrammes, enSaisie, fcfa, kg, montantLigne } from '../lib/format'
import Balance from './Balance'
import type { APreparer } from '../lib/types'

/** Pesée d'une commande : on pèse, on vérifie, puis on confirme. */
export default function Preparation({ id, lignes, fermer, fait }: { id: string; lignes: APreparer['lignes']; fermer: () => void; fait: () => void }) {
  const [saisies, setSaisies] = useState(lignes.map(l => ({ ...l, saisie: enSaisie(l.poids_g) })))
  const [verification, setVerification] = useState(false)
  const [occupe, setOccupe] = useState(false)
  const [probleme, setProbleme] = useState('')
  const total = saisies.reduce((s, l) => s + montantLigne(enGrammes(l.saisie) || 0, l.prix_kg), 0)
  const commande = lignes.reduce((s, l) => s + montantLigne(l.poids_g, l.prix_kg), 0)

  function verifier() {
    if (!saisies.length || saisies.some(l => !(enGrammes(l.saisie) >= 50))) return setProbleme('Indiquez le poids pesé de chaque produit.')
    setProbleme('')
    setVerification(true)
  }
  async function confirmer() {
    setOccupe(true)
    const { error } = await supabase.rpc('preparer_commande', {
      p_commande: id, p_lignes: saisies.map(l => ({ produit_id: l.produit_id, poids_g: enGrammes(l.saisie) })),
    })
    setOccupe(false)
    if (error) { setVerification(false); return setProbleme(error.message) }
    annoncer('Pesée enregistrée.')
    fait()
  }

  if (verification) {
    return (
      <div className="recapitulatif">
        <div className="totaux">
          {saisies.map(l => <div key={l.produit_id}><span>{l.nom}, {kg(enGrammes(l.saisie))}</span><b>{fcfa(montantLigne(enGrammes(l.saisie), l.prix_kg))}</b></div>)}
          <div><span>Commandé pour</span><b>{fcfa(commande)}</b></div>
          <div className="final"><span>Après pesée, hors livraison</span><b className="montant">{fcfa(total)}</b></div>
        </div>
        <button className="bouton" disabled={occupe} onClick={confirmer}>{occupe ? 'Enregistrement…' : 'Confirmer la pesée'}</button>
        <button className="bouton secondaire" disabled={occupe} onClick={() => setVerification(false)}>Modifier les poids</button>
      </div>
    )
  }
  return (
    <div className="recapitulatif">
      {saisies.map(l => (
        <Balance key={l.produit_id} nom={l.nom} prixKg={l.prix_kg} saisie={l.saisie} pas={100} note={`Commandé : ${kg(l.poids_g)}`}
          changer={saisie => setSaisies(saisies.map(x => (x.produit_id === l.produit_id ? { ...x, saisie } : x)))}
          retirer={() => setSaisies(saisies.filter(x => x.produit_id !== l.produit_id))} />
      ))}
      {probleme && <p className="alerte" role="alert">{probleme}</p>}
      <button className="bouton" onClick={verifier}>Vérifier la pesée</button>
      <button className="bouton secondaire" onClick={fermer}>Fermer sans enregistrer</button>
    </div>
  )
}
