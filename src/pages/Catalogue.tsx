import { Link } from 'react-router'
import { supabase, urlPhoto } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { fcfa } from '../lib/format'
import type { Produit } from '../lib/types'

export default function Catalogue() {
  const { donnees, erreur } = useChargement<Produit[]>(() =>
    supabase.from('produits').select('*').eq('actif', true).order('nom'))

  return (
    <div className="ecran">
      <header><img className="logo" src="/logo.jpg" alt="Poissonnerie Abui ngan" width={726} height={234} /></header>
      <main>
        <p>La qualité d'abord, le sourire après.</p>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {!donnees && !erreur && <p>Chargement des produits…</p>}
        {donnees?.length === 0 && <p>Le catalogue arrive bientôt. Appelez-nous pour connaître les poissons du jour.</p>}
        {!!donnees?.length && (
          <ul className="liste">
            {donnees.map(p => (
              <li key={p.id} className={p.stock_g === 0 ? 'epuise' : ''}>
                {p.photo ? <img src={urlPhoto(p.photo)} alt="" loading="lazy" /> : <span className="vignette" />}
                <span className="nom">
                  <b>{p.nom}</b>
                  <span className="montant">{fcfa(p.prix_kg)}</span> le kg
                  {p.stock_g === 0 && <small>Épuisé pour le moment</small>}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p>Commandes par téléphone : <a href="tel:+237679646907">6 79 64 69 07</a> ou <a href="tel:+237658815101">6 58 81 51 01</a></p>
        <p className="bas"><Link to="/connexion">Accès du personnel</Link></p>
      </main>
    </div>
  )
}
