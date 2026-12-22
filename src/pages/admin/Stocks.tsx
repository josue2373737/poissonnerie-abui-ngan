import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { kg } from '../../lib/format'
import type { Produit } from '../../lib/types'

export default function Stocks() {
  const { donnees, erreur } = useChargement<Produit[]>(() => supabase.from('produits').select('*, disponible_g').order('nom'))
  return (
    <>
      <header className="entete"><h1>Stocks</h1></header>
      <main>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {donnees?.length === 0 && <p><Link to="/admin/produits/nouveau">Créez un produit</Link> avant d'enregistrer un arrivage.</p>}
        {!!donnees?.length && (
          <>
            <p>Touchez un produit pour ajouter un arrivage ou sortir du stock.</p>
            <ul className="liste">
              {donnees.map(p => (
                <li key={p.id}>
                  <Link to={`/admin/stocks/${p.id}`}>
                    <span className="nom">
                      <b>{p.nom}</b>
                      {p.stock_g === 0 ? <small className="alerte">Épuisé</small>
                        : p.stock_g <= p.seuil_g ? <small className="alerte">Sous le seuil de {kg(p.seuil_g)}</small>
                        : <small className="ok">Suffisant</small>}
                      {p.stock_g > p.disponible_g && <small>{kg(p.stock_g - p.disponible_g)} réservés par des commandes</small>}
                    </span>
                    <span className="montant">{kg(p.stock_g)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  )
}
