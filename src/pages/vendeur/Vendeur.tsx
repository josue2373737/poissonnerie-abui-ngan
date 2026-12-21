import { Link, Navigate, Outlet } from 'react-router'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'

export default function Vendeur() {
  const { chargement, session, profil } = useAuth()
  if (chargement) return <p className="attente">Chargement…</p>
  if (!session) return <Navigate to="/connexion" replace />
  if (!profil?.actif || (profil.role !== 'vendeur' && profil.role !== 'admin')) return <Navigate to="/admin" replace />
  return (
    <div className="ecran">
      <Outlet />
      <nav className="barre">
        <Link to="/vendeur">Au comptoir</Link>
        {profil.role === 'admin'
          ? <Link to="/admin">Administration</Link>
          : <button onClick={() => supabase.auth.signOut()}>Se déconnecter</button>}
      </nav>
    </div>
  )
}
