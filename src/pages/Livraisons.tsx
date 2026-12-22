import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useChargement } from '../lib/useChargement'
import { useActualisation } from '../lib/useActualisation'
import { annoncer } from '../lib/annonce'
import { fcfa, kg, libelleMode } from '../lib/format'
import Marque from '../components/Marque'
import { Chargement, Erreur } from '../components/Etats'
import type { Commande, ModePaiement } from '../lib/types'

export default function Livraisons() {
  const { chargement, session, profil } = useAuth()
  if (chargement) return <p className="attente">Chargement…</p>
  if (!session) return <Navigate to="/connexion" replace />
  if (!profil?.actif || (profil.role !== 'livreur' && profil.role !== 'admin')) return <Navigate to="/admin" replace />
  return <Tournee id={profil.id} admin={profil.role === 'admin'} />
}

function Tournee({ id, admin }: { id: string; admin: boolean }) {
  const { donnees, erreur, recharger } = useChargement<Commande[]>(() => {
    const q = supabase.from('commandes').select('*, lignes_commande(*)').in('statut', ['prete', 'livraison', 'livree'])
      .or(`statut.neq.livree,livree_le.gte."${new Date(Date.now() - 86400_000).toISOString()}"`)
    return (admin ? q : q.eq('livreur_id', id)).order('cree_le').returns<Commande[]>()
  })
  useActualisation(recharger, 20)

  const enCours = donnees?.filter(c => c.statut === 'livraison') ?? []
  const aLivrer = donnees?.filter(c => c.statut === 'prete' && c.affectee_le) ?? []
  const livrees = donnees?.filter(c => c.statut === 'livree') ?? []

  return (
    <div className="ecran">
      <header className="entete">
        <Marque />
        <h1>Livraisons</h1>
      </header>
      <main>
        <Erreur message={erreur} reessayer={recharger} />
        {!donnees && !erreur && <Chargement />}
        {donnees && !enCours.length && !aLivrer.length && <p>Aucune livraison à faire pour le moment.</p>}
        {!!enCours.length && <h2>En route</h2>}
        {enCours.map(c => <Livraison key={c.id} c={c} recharger={recharger} />)}
        {!!aLivrer.length && <h2>À livrer</h2>}
        {aLivrer.map(c => <Livraison key={c.id} c={c} recharger={recharger} />)}
        {!!livrees.length && (
          <>
            <h2>Livrées depuis hier</h2>
            <ul className="liste">
              {livrees.map(c => <li key={c.id}><span className="nom"><b>{c.numero}, {c.client_nom}</b></span><span className="montant">{fcfa(c.total)}</span></li>)}
            </ul>
          </>
        )}
        {admin ? <p><Link to="/admin">Retour à la gestion</Link></p> : <button className="bouton secondaire bas" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>}
      </main>
    </div>
  )
}

function Livraison({ c, recharger }: { c: Commande; recharger: () => void }) {
  const [panneau, setPanneau] = useState<'encaisser' | 'echec' | ''>('')
  const [mode, setMode] = useState<ModePaiement>(c.mode)
  const [motif, setMotif] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [probleme, setProbleme] = useState('')
  const bloquee = c.accord === 'requis' || c.accord === 'refuse'

  async function appeler(fonction: string, args: Record<string, unknown>, succes: string) {
    setOccupe(true)
    const { error } = await supabase.rpc(fonction, args)
    setOccupe(false)
    setProbleme(error?.message ?? '')
    if (!error) { setPanneau(''); annoncer(succes); recharger() }
  }

  return (
    <article className="bloc">
      <div className="bloc-tete"><b>{c.numero}, {c.client_nom}</b><span className="montant">{fcfa(c.total)}</span></div>
      <p>{c.adresse}</p>
      <p className="note">{c.lignes_commande.map(l => `${l.nom} ${kg(l.poids_g)}`).join(', ')}{c.note && `. ${c.note}`}</p>
      <p className="note">Paiement prévu : {libelleMode[c.mode]}</p>
      {c.echec_motif && <p className="alerte">Dernier essai : {c.echec_motif}</p>}
      <a className="bouton secondaire" href={`tel:+237${c.telephone}`}>Appeler le {c.telephone}</a>
      {probleme && <p className="alerte" role="alert">{probleme}</p>}

      {c.statut === 'prete' && (bloquee
        ? <p className="alerte">En attente de l'accord du client sur le montant.</p>
        : <button className="bouton" disabled={occupe} onClick={() => appeler('demarrer_livraison', { p_commande: c.id }, 'Bonne route.')}>Je pars livrer</button>)}

      {c.statut === 'livraison' && (panneau === 'encaisser' ? (
        <div className="recapitulatif">
          <div className="segments">
            <label><input type="radio" checked={mode === 'especes'} onChange={() => setMode('especes')} />Espèces</label>
            <label><input type="radio" checked={mode === 'orange_money'} onChange={() => setMode('orange_money')} />Orange Money</label>
          </div>
          <button className="bouton" disabled={occupe} onClick={() => appeler('confirmer_livraison', { p_commande: c.id, p_encaisse: true, p_mode: mode }, 'Livraison enregistrée.')}>Remise et {fcfa(c.total)} reçus</button>
          <button className="bouton secondaire" onClick={() => setPanneau('')}>Fermer</button>
        </div>
      ) : panneau === 'echec' ? (
        <form onSubmit={e => { e.preventDefault(); appeler('signaler_echec_livraison', { p_commande: c.id, p_motif: motif }, 'Échec signalé.') }}>
          <label>Pourquoi la livraison n'a pas pu se faire<input value={motif} onChange={e => setMotif(e.target.value)} placeholder="Client absent, adresse introuvable" required /></label>
          <button className="bouton danger" disabled={occupe}>Signaler l'échec</button>
          <button type="button" className="bouton secondaire" onClick={() => setPanneau('')}>Fermer</button>
        </form>
      ) : (
        <div className="actions">
          <button className="bouton" onClick={() => setPanneau('encaisser')}>Remise et payée</button>
          <button className="bouton secondaire" disabled={occupe} onClick={() => { if (confirm('Confirmer : commande remise, mais pas encore payée ?')) appeler('confirmer_livraison', { p_commande: c.id, p_encaisse: false }, 'Livraison enregistrée, paiement en attente.') }}>Remise sans paiement</button>
          <button className="lien" onClick={() => setPanneau('echec')}>Livraison impossible</button>
        </div>
      ))}
    </article>
  )
}
