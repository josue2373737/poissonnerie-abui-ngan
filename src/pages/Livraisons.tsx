import { useState } from 'react'
import { Link, Navigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useChargement } from '../lib/useChargement'
import { useActualisation } from '../lib/useActualisation'
import { fcfa, kg, libelleMode } from '../lib/format'
import type { Commande } from '../lib/types'

export default function Livraisons() {
  const { chargement, session, profil } = useAuth()
  if (chargement) return <p className="attente">Chargement…</p>
  if (!session) return <Navigate to="/connexion" replace />
  if (!profil?.actif || (profil.role !== 'livreur' && profil.role !== 'admin')) return <Navigate to="/admin" replace />
  return <Liste id={profil.id} admin={profil.role === 'admin'} />
}

function Liste({ id, admin }: { id: string; admin: boolean }) {
  const { donnees, erreur, recharger } = useChargement<Commande[]>(() => {
    const q = supabase.from('commandes').select('*, lignes_commande(*)').eq('statut', 'livraison')
    return (admin ? q : q.eq('livreur_id', id)).order('cree_le').returns<Commande[]>()
  })
  const [probleme, setProbleme] = useState('')
  useActualisation(recharger, 20)

  async function livrer(c: Commande, p_encaisse: boolean) {
    if (!confirm(p_encaisse ? `Commande remise et ${fcfa(c.total)} encaissés ?` : 'Commande remise sans paiement ?')) return
    const { error } = await supabase.rpc('confirmer_livraison', { p_commande: c.id, p_encaisse })
    setProbleme(error?.message ?? '')
    recharger()
  }

  return (
    <div className="ecran">
      <header className="entete"><h1>Livraisons</h1></header>
      <main>
        {(erreur || probleme) && <p className="alerte" role="alert">{erreur || probleme}</p>}
        {donnees?.length === 0 && <p>Aucune livraison à faire pour le moment.</p>}
        {donnees?.map(c => (
          <div className="totaux" key={c.id}>
            <div><b>{c.numero}, {c.client_nom}</b></div>
            <p><a href={`tel:+237${c.telephone}`}>Appeler le {c.telephone}</a><br />{c.adresse}</p>
            <p className="note">{c.lignes_commande.map(l => `${l.nom} ${kg(l.poids_g)}`).join(', ')}{c.note && `. ${c.note}`}</p>
            <div className="final"><span>À encaisser</span><b className="montant">{fcfa(c.total)}</b></div>
            <p className="note">Paiement prévu : {libelleMode[c.mode]}</p>
            <div className="actions">
              <button className="bouton" onClick={() => livrer(c, true)}>Remise et encaissée</button>
              <button className="bouton secondaire" onClick={() => livrer(c, false)}>Remise sans paiement</button>
            </div>
          </div>
        ))}
        {admin ? <p><Link to="/admin">Administration</Link></p> : <button className="bouton secondaire bas" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>}
      </main>
    </div>
  )
}
