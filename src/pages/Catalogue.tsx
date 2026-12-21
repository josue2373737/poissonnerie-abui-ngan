import { useState } from 'react'
import { Link } from 'react-router'
import { supabase, urlPhoto } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { fcfa } from '../lib/format'
import { usePanier } from '../lib/panier'
import BarreClient from '../components/BarreClient'
import type { Categorie, Produit } from '../lib/types'

export default function Catalogue() {
  const { donnees, erreur } = useChargement<Produit[]>(() => supabase.from('produits').select('*').eq('actif', true).order('nom'))
  const categories = useChargement<Categorie[]>(() => supabase.from('categories').select('*').order('ordre'))
  const [categorie, setCategorie] = useState('')
  const { panier, changer } = usePanier()
  const utiles = categories.donnees?.filter(c => donnees?.some(p => p.categorie_id === c.id)) ?? []
  const visibles = donnees?.filter(p => !categorie || p.categorie_id === categorie)

  return (
    <div className="ecran">
      <header><img className="logo" src="/logo.jpg" alt="Poissonnerie Abui ngan" width={726} height={234} /></header>
      <main>
        <p>La qualité d'abord, le sourire après.</p>
        {utiles.length > 1 && (
          <div className="filtres">
            <button className={categorie ? '' : 'actif'} onClick={() => setCategorie('')}>Tout</button>
            {utiles.map(c => <button key={c.id} className={categorie === c.id ? 'actif' : ''} onClick={() => setCategorie(c.id)}>{c.nom}</button>)}
          </div>
        )}
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {!donnees && !erreur && <p>Chargement des produits…</p>}
        {donnees?.length === 0 && <p>Le catalogue arrive bientôt. Appelez-nous pour connaître les poissons du jour.</p>}
        {!!visibles?.length && (
          <ul className="liste">
            {visibles.map(p => {
              const dedans = panier.some(a => a.id === p.id)
              return (
                <li key={p.id} className={p.stock_g === 0 ? 'epuise' : ''}>
                  {p.photo ? <img src={urlPhoto(p.photo)} alt="" loading="lazy" /> : <span className="vignette" />}
                  <span className="nom">
                    <b>{p.nom}</b>
                    <span className="montant">{fcfa(p.prix_kg)}</span> le kg
                    {p.description && <small>{p.description}</small>}
                    {p.stock_g === 0 && <small>Épuisé pour le moment</small>}
                  </span>
                  {p.stock_g > 0 && (
                    <button className="plus" disabled={dedans} aria-label={dedans ? `${p.nom} est dans le panier` : `Ajouter ${p.nom} au panier`}
                      onClick={() => changer([...panier, { id: p.id, saisie: '1' }])}>{dedans ? '✓' : '+'}</button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
        <p>Commandes par téléphone : <a href="tel:+237679646907">6 79 64 69 07</a> ou <a href="tel:+237658815101">6 58 81 51 01</a></p>
        <p className="bas"><Link to="/connexion">Accès du personnel</Link></p>
      </main>
      <BarreClient />
    </div>
  )
}
