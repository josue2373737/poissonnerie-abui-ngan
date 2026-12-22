import { Navigate, NavLink, Outlet } from 'react-router'
import { useAuth } from '../../lib/auth'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { Colis, Sortie, Tableau, Ticket } from '../../components/Icones'
import type { APreparer } from '../../lib/types'

export default function Vendeur() {
  const { chargement, session, profil } = useAuth()
  if (chargement) return <p className="attente">Chargement…</p>
  if (!session) return <Navigate to="/connexion" replace />
  if (!profil?.actif || (profil.role !== 'vendeur' && profil.role !== 'admin')) return <Navigate to="/admin" replace />
  return (
    <div className="ecran">
      <Outlet />
      <nav className="barre">
        <NavLink to="/vendeur" end><Ticket />Comptoir</NavLink>
        <NavLink to="/vendeur/preparer"><Colis />Préparer<APeser /></NavLink>
        {profil.role === 'admin'
          ? <NavLink to="/admin"><Tableau />Gestion</NavLink>
          : <button onClick={() => supabase.auth.signOut()}><Sortie />Quitter</button>}
      </nav>
    </div>
  )
}

function APeser() {
  const { donnees, recharger } = useChargement<APreparer[]>(() => supabase.rpc('commandes_a_preparer'))
  useActualisation(recharger, 30)
  return donnees?.length ? <span className="pastille">{donnees.length}</span> : null
}
