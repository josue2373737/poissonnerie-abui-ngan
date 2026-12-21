import { NavLink } from 'react-router'
import { usePanier } from '../lib/panier'

export default function BarreClient() {
  const { panier } = usePanier()
  return (
    <nav className="barre">
      <NavLink to="/" end>Produits</NavLink>
      <NavLink to="/panier">Panier{panier.length ? ` (${panier.length})` : ''}</NavLink>
      <NavLink to="/mes-commandes">Mes commandes</NavLink>
    </nav>
  )
}
