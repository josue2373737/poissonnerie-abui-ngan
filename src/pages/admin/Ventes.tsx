import { useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { aujourdhui, fcfa, heure, kg, libelleMode, libellePaiement } from '../../lib/format'
import type { Vente } from '../../lib/types'

export default function Ventes() {
  const [date, setDate] = useState(aujourdhui())
  const { donnees, erreur, recharger } = useChargement<Vente[]>(() =>
    supabase.from('ventes').select('*, lignes_vente(*), paiements(*)').eq('jour', date).not('facture', 'is', null)
      .order('validee_le', { ascending: false }).returns<Vente[]>(), date)
  const [annulation, setAnnulation] = useState('')
  const [probleme, setProbleme] = useState('')

  const validees = donnees?.filter(v => v.statut === 'validee') ?? []
  const total = validees.reduce((s, v) => s + v.total + v.frais, 0)
  const encaisse = validees.reduce((s, v) => s + (v.paiements?.statut === 'paye' ? v.total + v.frais : 0), 0)

  async function confirmer(v: Vente) {
    if (!confirm(`Confirmer que ${fcfa(v.total + v.frais)} ont bien été reçus ?`)) return
    const { error } = await supabase.rpc('confirmer_paiement', { p_vente: v.id })
    setProbleme(error?.message ?? '')
    recharger()
  }

  return (
    <>
      <header className="entete"><h1>Ventes</h1></header>
      <main>
        <Link className="bouton" to="/vendeur">Servir au comptoir</Link>
        <label>Journée<input type="date" value={date} max={aujourdhui()} onChange={e => e.target.value && setDate(e.target.value)} /></label>
        {(erreur || probleme) && <p className="alerte" role="alert">{erreur || probleme}</p>}
        <div className="totaux">
          <div><span>{validees.length} vente{validees.length > 1 ? 's' : ''}</span><b>{fcfa(total)}</b></div>
          <div><span>Encaissé</span><b>{fcfa(encaisse)}</b></div>
          <div><span>À recevoir ou à vérifier</span><b>{fcfa(total - encaisse)}</b></div>
        </div>
        {donnees?.map(v => (
          <div className="totaux" key={v.id}>
            <div><b>{v.facture}</b><span>{heure(v.validee_le!)}</span></div>
            <p className="note">{v.canal === 'en_ligne' && 'Commande en ligne. '}{v.lignes_vente.map(l => `${l.nom} ${kg(l.poids_g)}`).join(', ')}</p>
            <div className="final"><span>{v.statut === 'annulee' ? 'Annulée' : 'Total'}</span><b className="montant">{fcfa(v.total + v.frais)}</b></div>
            {v.paiements && (
              <div>
                <span>{libelleMode[v.paiements.mode]}{v.paiements.reference && `, ${v.paiements.reference}`}</span>
                <b className={v.paiements.statut === 'paye' ? 'ok' : 'alerte'}>{libellePaiement[v.paiements.statut]}</b>
              </div>
            )}
            {v.motif_annulation && <p className="note">Motif : {v.motif_annulation}</p>}
            <div>
              <Link to={`/facture/${v.jeton}`}>Voir la facture</Link>
              {v.statut === 'validee' && annulation !== v.id && <button className="lien" onClick={() => setAnnulation(v.id)}>Annuler la vente</button>}
            </div>
            {v.statut === 'validee' && v.paiements && ['en_attente', 'verification'].includes(v.paiements.statut) && (
              <button className="bouton secondaire" onClick={() => confirmer(v)}>Confirmer le paiement</button>
            )}
            {annulation === v.id && <Annulation vente={v.id} fermer={() => { setAnnulation(''); recharger() }} />}
          </div>
        ))}
      </main>
    </>
  )
}

function Annulation({ vente, fermer }: { vente: string; fermer: () => void }) {
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const { error } = await supabase.rpc('annuler_vente', { p_vente: vente, p_motif: champs.get('motif') })
    if (error) throw error
    fermer()
  })
  return (
    <form onSubmit={envoyer}>
      <label>Motif de l'annulation<input name="motif" required /></label>
      <p className="note">La marchandise revient en stock. Un paiement reçu passe à « Remboursé » : rendez l'argent au client.</p>
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      <button className="bouton" disabled={occupe}>Annuler cette vente</button>
      <button className="bouton secondaire" type="button" onClick={fermer}>Garder la vente</button>
    </form>
  )
}
