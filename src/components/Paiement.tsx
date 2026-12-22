import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { annoncer } from '../lib/annonce'
import { useChargement } from '../lib/useChargement'
import { useEnvoi } from '../lib/useEnvoi'
import { fcfa, libelleMode, libelleTransaction, moment } from '../lib/format'
import type { ModePaiement, Paiement, Transaction } from '../lib/types'

/** Confirmer ou rejeter un paiement, avec le moyen réellement reçu. */
export function ActionsPaiement({ vente, montant, paiement, fait }: { vente: string; montant: number; paiement: Paiement; fait: () => void }) {
  const [ouvert, setOuvert] = useState<'recu' | 'rejet' | ''>('')
  const [mode, setMode] = useState<ModePaiement>(paiement.mode)
  const fermer = () => { setOuvert(''); fait() }
  const recu = useEnvoi(async champs => {
    const { error } = await supabase.rpc('confirmer_paiement', {
      p_vente: vente, p_mode: mode, p_reference: mode === 'orange_money' ? String(champs.get('reference') ?? '').trim() || null : null,
    })
    if (error) throw error
    annoncer(`Paiement de ${fcfa(montant)} confirmé.`)
    fermer()
  })
  const rejet = useEnvoi(async champs => {
    const { error } = await supabase.rpc('rejeter_paiement', { p_vente: vente, p_motif: champs.get('motif') })
    if (error) throw error
    annoncer('Paiement rejeté.')
    fermer()
  })
  if (!['en_attente', 'verification', 'echoue'].includes(paiement.statut)) return null

  if (ouvert === 'recu') {
    return (
      <form onSubmit={recu.envoyer}>
        <div className="segments">
          <label><input type="radio" checked={mode === 'especes'} onChange={() => setMode('especes')} />Espèces</label>
          <label><input type="radio" checked={mode === 'orange_money'} onChange={() => setMode('orange_money')} />Orange Money</label>
        </div>
        {mode === 'orange_money' && <label>Numéro de la transaction<input name="reference" defaultValue={paiement.reference ?? ''} /></label>}
        {recu.erreur && <p className="alerte" role="alert">{recu.erreur}</p>}
        <button className="bouton" disabled={recu.occupe}>J'ai bien reçu {fcfa(montant)}</button>
        <button type="button" className="bouton secondaire" onClick={() => setOuvert('')}>Fermer</button>
      </form>
    )
  }
  if (ouvert === 'rejet') {
    return (
      <form onSubmit={rejet.envoyer}>
        <label>Pourquoi rejeter ce paiement<input name="motif" placeholder="Argent non reçu" required /></label>
        {rejet.erreur && <p className="alerte" role="alert">{rejet.erreur}</p>}
        <button className="bouton danger" disabled={rejet.occupe}>Rejeter le paiement</button>
        <button type="button" className="bouton secondaire" onClick={() => setOuvert('')}>Fermer</button>
      </form>
    )
  }
  return (
    <div className="cote-a-cote">
      <button className="bouton secondaire" onClick={() => setOuvert('recu')}>Encaisser</button>
      {(paiement.statut === 'verification' || (paiement.statut === 'en_attente' && paiement.mode === 'orange_money')) && <button className="lien" onClick={() => setOuvert('rejet')}>Rejeter</button>}
    </div>
  )
}

export function LigneTransaction({ t }: { t: Transaction }) {
  return (
    <li>
      <span className="nom">
        <b>{libelleTransaction[t.type]}{t.ventes?.facture && `, ${t.ventes.facture}`}</b>
        <small>{moment(t.cree_le)}, {libelleMode[t.mode]}{t.reference && `, réf. ${t.reference}`}</small>
        {t.motif && <small>Motif : {t.motif}</small>}
      </span>
      <span className="montant">{fcfa(t.montant !== 0 ? t.montant : t.montant_vente)}</span>
    </li>
  )
}

export function Historique({ vente }: { vente: string }) {
  const { donnees, erreur } = useChargement<Transaction[]>(() =>
    supabase.from('transactions').select('*, ventes(facture)').eq('vente_id', vente).order('id').returns<Transaction[]>(), vente)
  if (erreur) return <p className="alerte">{erreur}</p>
  return <ul className="liste serree">{donnees?.map(t => <LigneTransaction key={t.id} t={t} />)}</ul>
}

/** Annulation d'une vente ou d'une commande, toujours motivée. */
export function Annulation({ type, id, avecMarchandise, fermer, fait }: {
  type: 'vente' | 'commande'; id: string; avecMarchandise: boolean; fermer: () => void; fait: () => void
}) {
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const p_retour = !avecMarchandise || champs.get('retour') === 'on'
    const p_motif = champs.get('motif')
    const { error } = type === 'vente'
      ? await supabase.rpc('annuler_vente', { p_vente: id, p_motif, p_retour })
      : await supabase.rpc('annuler_commande', { p_commande: id, p_motif, p_retour })
    if (error) throw error
    annoncer(type === 'vente' ? 'Vente annulée.' : 'Commande annulée.')
    fait()
  })
  return (
    <form onSubmit={envoyer}>
      <label>Motif de l'annulation<input name="motif" required /></label>
      {avecMarchandise && (
        <>
          <label className="choix"><input name="retour" type="checkbox" defaultChecked />La marchandise revient en stock</label>
          <p className="note">Décochez si elle n'est pas récupérée : elle sera comptée en perte. Un paiement déjà reçu passe à « Remboursé », rendez l'argent au client.</p>
        </>
      )}
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      <button className="bouton danger" disabled={occupe}>Annuler {type === 'vente' ? 'la vente' : 'la commande'}</button>
      <button type="button" className="bouton secondaire" onClick={fermer}>Ne rien annuler</button>
    </form>
  )
}
