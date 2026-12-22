import { Link, NavLink } from 'react-router'
import { usePanier } from '../lib/panier'
import Marque from './Marque'
import { Sac, Telephone } from './Icones'

export default function EnteteClient() {
  const { panier } = usePanier()
  return (
    <header className="haut">
      <Marque />
      <nav className="liens">
        <NavLink to="/" end>Poissons</NavLink>
        <NavLink to="/mes-commandes">Mes commandes</NavLink>
      </nav>
      <a className="icone" href="tel:+237679646907" aria-label="Appeler le 6 79 64 69 07"><Telephone /></a>
      <Link className="icone" to="/panier" aria-label={`Panier, ${panier.length} produit${panier.length > 1 ? 's' : ''}`}>
        <Sac />
        {!!panier.length && <span className="pastille">{panier.length}</span>}
      </Link>
    </header>
  )
}
