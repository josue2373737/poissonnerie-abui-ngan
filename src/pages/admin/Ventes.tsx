import { useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { aujourdhui, fcfa, heure, kg, libelleMode, libellePaiement } from '../../lib/format'
import { ActionsPaiement, Annulation, Historique, LigneTransaction } from '../../components/Paiement'
import { Chargement, Erreur } from '../../components/Etats'
import type { Transaction, Vente } from '../../lib/types'

export default function Ventes() {
  const [date, setDate] = useState(aujourdhui())
  const [vue, setVue] = useState<'ventes' | 'paiements'>('ventes')
  const ventes = useChargement<Vente[]>(() =>
    supabase.from('ventes').select('*, lignes_vente(*), paiements(*)').eq('jour', date).not('facture', 'is', null)
      .order('validee_le', { ascending: false }).returns<Vente[]>(), date)
  // Une journée au Cameroun (UTC+1, sans heure d'été).
  const lendemain = new Date(Date.parse(date) + 86400_000).toISOString().slice(0, 10)
  const journal = useChargement<Transaction[]>(() =>
    supabase.from('transactions').select('*, ventes(facture)').gte('cree_le', `${date}T00:00:00+01:00`).lt('cree_le', `${lendemain}T00:00:00+01:00`)
      .order('id', { ascending: false }).returns<Transaction[]>(), date)
  const recharger = () => { ventes.recharger(); journal.recharger() }

  const validees = ventes.donnees?.filter(v => v.statut === 'validee') ?? []
  const total = validees.reduce((s, v) => s + v.total + v.frais, 0)
  const attente = validees.reduce((s, v) => s + (v.paiements?.statut === 'paye' ? 0 : v.total + v.frais), 0)

  return (
    <>
      <header className="entete"><h1>Ventes</h1></header>
      <main>
        <Link className="bouton" to="/vendeur/vente/nouvelle">Nouvelle vente</Link>
        <label>Journée<input type="date" value={date} max={aujourdhui()} onChange={e => e.target.value && setDate(e.target.value)} /></label>
        <div className="onglets">
          <button aria-pressed={vue === 'ventes'} onClick={() => setVue('ventes')}>Ventes</button>
          <button aria-pressed={vue === 'paiements'} onClick={() => setVue('paiements')}>Historique des paiements</button>
        </div>
        <Erreur message={ventes.erreur || journal.erreur} reessayer={recharger} />
        {vue === 'paiements' ? (
          <>
            {journal.donnees?.length === 0 && <p>Aucun mouvement d'argent ce jour-là.</p>}
            {!!journal.donnees?.length && <ul className="liste">{journal.donnees.map(t => <LigneTransaction key={t.id} t={t} />)}</ul>}
          </>
        ) : (
          <>
            <div className="totaux">
              <div><span>{validees.length} vente{validees.length > 1 ? 's' : ''}</span><b>{fcfa(total)}</b></div>
              <div><span>Encaissé</span><b>{fcfa(total - attente)}</b></div>
              <div><span>À recevoir ou à vérifier</span><b>{fcfa(attente)}</b></div>
            </div>
            {!ventes.donnees && !ventes.erreur && <Chargement />}
            {ventes.donnees?.length === 0 && <p>Aucune vente ce jour-là.</p>}
            <div className="grille">
              {ventes.donnees?.map(v => <Carte key={v.id} v={v} recharger={recharger} />)}
            </div>
          </>
        )}
      </main>
    </>
  )
}

function Carte({ v, recharger }: { v: Vente; recharger: () => void }) {
  const [annulation, setAnnulation] = useState(false)
  const [historique, setHistorique] = useState(false)
  const montant = v.total + v.frais
  return (
    <article className="bloc">
      <div className="bloc-tete"><b>{v.facture}</b><span className="montant">{fcfa(montant)}</span></div>
      <p className="note">{heure(v.validee_le!)}{v.canal === 'en_ligne' && ', commande en ligne'}</p>
      <p>{v.lignes_vente.map(l => `${l.nom} ${kg(l.poids_g)}`).join(', ')}</p>
      {v.statut === 'annulee' ? <p className="alerte">Annulée{v.motif_annulation && ` : ${v.motif_annulation}`}</p> : v.paiements && (
        <p className={v.paiements.statut === 'paye' ? 'ok' : 'alerte'}>
          {libelleMode[v.paiements.mode]}{v.paiements.reference && `, ${v.paiements.reference}`} : {libellePaiement[v.paiements.statut]}
        </p>
      )}
      {v.statut === 'validee' && v.paiements && <ActionsPaiement vente={v.id} montant={montant} paiement={v.paiements} fait={recharger} />}
      {annulation && <Annulation type="vente" id={v.id} avecMarchandise fermer={() => setAnnulation(false)} fait={() => { setAnnulation(false); recharger() }} />}
      <div className="cote-a-cote">
        <Link to={`/facture/${v.jeton}`}>Facture</Link>
        <button className="lien" onClick={() => setHistorique(!historique)}>{historique ? 'Masquer' : 'Historique'}</button>
        {v.statut === 'validee' && !annulation && <button className="lien" onClick={() => setAnnulation(true)}>Annuler la vente</button>}
      </div>
      {historique && <Historique vente={v.id} />}
    </article>
  )
}
