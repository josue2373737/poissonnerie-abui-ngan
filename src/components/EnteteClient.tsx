import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { usePanier } from '../lib/panier'
import Marque from './Marque'
import { Fermer, Menu, Sac } from './Icones'

export default function EnteteClient() {
  const { panier } = usePanier()
  const [ouvert, setOuvert] = useState(false)
  const { pathname } = useLocation()

  return (
    <header className="haut">
      <button className="icone bouton-menu" aria-expanded={ouvert} aria-label={ouvert ? 'Fermer le menu' : 'Ouvrir le menu'} onClick={() => setOuvert(!ouvert)}>
        {ouvert ? <Fermer /> : <Menu />}
      </button>
      <Marque />
      <nav className="liens">
        <Link to="/">La boutique</Link>
        <Link to="/mes-commandes">Mes commandes</Link>
        <Link to="/connexion">Accès du personnel</Link>
      </nav>
      <Link className="icone" to="/panier" aria-label={`Panier, ${panier.length} produit${panier.length > 1 ? 's' : ''}`}>
        <Sac />
        {!!panier.length && <span className="pastille">{panier.length}</span>}
      </Link>
      {ouvert && (
        <nav className="tiroir" onClick={() => setOuvert(false)}>
          <Link to="/" aria-current={pathname === '/' ? 'page' : undefined}>La boutique</Link>
          <Link to="/panier">Mon panier</Link>
          <Link to="/mes-commandes">Mes commandes</Link>
          <a href="tel:+237679646907">Appeler le 6 79 64 69 07</a>
          <Link to="/connexion">Accès du personnel</Link>
        </nav>
      )}
    </header>
  )
}
