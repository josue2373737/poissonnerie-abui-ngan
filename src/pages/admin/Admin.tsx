import { Navigate, NavLink, Outlet } from 'react-router'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { Balance, Colis, Menu, Tableau, Ticket } from '../../components/Icones'

export default function Admin() {
  const { chargement, session, profil, horsLigne } = useAuth()

  if (chargement) return <p className="attente">Chargement…</p>
  if (!session) return <Navigate to="/connexion" replace />
  if (profil?.actif && profil.role === 'vendeur') return <Navigate to="/vendeur" replace />
  if (profil?.actif && profil.role === 'livreur') return <Navigate to="/livraisons" replace />
  // Le contrôle réel des droits est fait par la base : ceci ne sert qu'à l'affichage.
  if (!profil?.actif || profil.role !== 'admin') {
    return (
      <div className="ecran">
        <header className="entete"><h1>{horsLigne ? 'Connexion impossible' : 'Accès en attente'}</h1></header>
        <main>
          <p>{horsLigne ? 'Vos droits n’ont pas pu être vérifiés. Vérifiez le réseau, puis réessayez.' : "Votre compte n'est pas encore activé. Demandez à l'administratrice de l'activer."}</p>
          {horsLigne && <button className="bouton" onClick={() => location.reload()}>Réessayer</button>}
          <button className="bouton secondaire" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
        </main>
      </div>
    )
  }
  return (
    <div className="ecran gestion">
      <Outlet />
      <nav className="barre">
        <NavLink to="/admin" end><Tableau />Accueil</NavLink>
        <NavLink to="/admin/ventes"><Ticket />Ventes</NavLink>
        <NavLink to="/admin/commandes"><Colis />Commandes<NouvellesCommandes /></NavLink>
        <NavLink to="/admin/stocks"><Balance />Stocks</NavLink>
        <NavLink to="/admin/plus"><Menu />Plus</NavLink>
      </nav>
    </div>
  )
}

/** Pastille signalant les commandes en attente d'une réponse. */
function NouvellesCommandes() {
  const { donnees, recharger } = useChargement<{ id: string }[]>(() => supabase.from('commandes').select('id').eq('statut', 'nouvelle'))
  useActualisation(recharger, 30)
  return donnees?.length ? <span className="pastille">{donnees.length}</span> : null
}
