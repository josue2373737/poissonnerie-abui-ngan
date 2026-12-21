import { Link } from 'react-router'
import { supabase, urlPhoto } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { fcfa } from '../../lib/format'
import type { Produit } from '../../lib/types'

export default function Produits() {
  const { donnees, erreur } = useChargement<Produit[]>(() => supabase.from('produits').select('*').order('nom'))
  return (
    <>
      <header className="entete"><h1>Produits</h1></header>
      <main>
        <Link className="bouton" to="/admin/produits/nouveau">Ajouter un produit</Link>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {donnees?.length === 0 && <p>Aucun produit pour le moment.</p>}
        {!!donnees?.length && (
          <ul className="liste">
            {donnees.map(p => (
              <li key={p.id}>
                <Link to={`/admin/produits/${p.id}`}>
                  {p.photo ? <img src={urlPhoto(p.photo)} alt="" loading="lazy" /> : <span className="vignette" />}
                  <span className="nom"><b>{p.nom}</b>{!p.actif && <small className="alerte">Désactivé</small>}</span>
                  <span className="montant">{fcfa(p.prix_kg)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
