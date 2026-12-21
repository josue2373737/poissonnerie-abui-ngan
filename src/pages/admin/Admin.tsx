import { Navigate, NavLink, Outlet } from 'react-router'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'

export default function Admin() {
  const { chargement, session, profil } = useAuth()

  if (chargement) return <p className="attente">Chargement…</p>
  if (!session) return <Navigate to="/connexion" replace />
  if (profil?.actif && profil.role === 'vendeur') return <Navigate to="/vendeur" replace />
  // Le contrôle réel des droits est fait par la base : ceci ne sert qu'à l'affichage.
  if (!profil?.actif || profil.role !== 'admin') {
    return (
      <div className="ecran">
        <header className="entete"><h1>Accès en attente</h1></header>
        <main>
          <p>{profil?.actif ? "Les écrans de votre rôle ne sont pas encore disponibles." : "Votre compte n'est pas encore activé. Demandez à l'administratrice de l'activer."}</p>
          <button className="bouton" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
        </main>
      </div>
    )
  }
  return (
    <div className="ecran">
      <Outlet />
      <nav className="barre">
        <NavLink to="/admin" end>Accueil</NavLink>
        <NavLink to="/admin/ventes">Ventes</NavLink>
        <NavLink to="/admin/produits">Produits</NavLink>
        <NavLink to="/admin/stocks">Stocks</NavLink>
        <NavLink to="/admin/plus">Plus</NavLink>
      </nav>
    </div>
  )
}
