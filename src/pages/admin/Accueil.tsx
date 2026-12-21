import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { aujourdhui, fcfa, kg } from '../../lib/format'
import Barres from '../../components/Barres'
import { lireRapport } from './Rapports'
import type { Produit, Rapport } from '../../lib/types'

export default function Accueil() {
  const auj = aujourdhui()
  const semaine = new Date(Date.parse(auj) - 6 * 86400_000).toISOString().slice(0, 10)
  const jourJ = useChargement<Rapport>(() => lireRapport(auj, auj))
  const sept = useChargement<Rapport>(() => lireRapport(semaine, auj))
  const produits = useChargement<Produit[]>(() => supabase.from('produits').select('*').eq('actif', true).order('nom'))
  const lots = useChargement<{ restant_g: number; cout_kg: number }[]>(() => supabase.from('lots').select('restant_g, cout_kg').gt('restant_g', 0))
  useActualisation(jourJ.recharger, 30)

  const r = jourJ.donnees
  const valeur = lots.donnees?.reduce((s, l) => s + (l.restant_g * l.cout_kg) / 1000, 0)
  const poids = lots.donnees?.reduce((s, l) => s + l.restant_g, 0)
  const faibles = produits.donnees?.filter(p => p.stock_g <= p.seuil_g)
  const erreur = jourJ.erreur || produits.erreur || lots.erreur
  const ligne = (nom: string, v: number | undefined) => <div><span>{nom}</span><b>{v === undefined ? '…' : fcfa(v)}</b></div>

  return (
    <>
      <header className="entete"><h1>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h1></header>
      <main>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        <div className="chiffre">
          Ventes du jour
          <span className="montant">{r ? fcfa(r.ca) : '…'}</span>
          {r ? `${r.nombre} vente${r.nombre > 1 ? 's' : ''}` : ''}
        </div>
        <div className="totaux">
          {ligne('Commandes en ligne', r?.en_ligne)}
          {ligne('Encaissé', r ? r.especes + r.orange : undefined)}
          {ligne('À recevoir ou à vérifier', r?.attente)}
          {ligne('Dépenses', r?.depenses)}
          {ligne('Marge brute', r?.marge)}
          {ligne('Résultat estimé', r?.resultat)}
        </div>
        <Link className="bouton secondaire" to="/admin/rapports">Rapports et clôture</Link>
        {sept.donnees && <Barres jours={sept.donnees.par_jour} />}
        <h2>Stock à surveiller</h2>
        <p>{valeur === undefined ? '' : `${kg(poids!)} en stock, soit ${fcfa(valeur)} au prix d'achat.`}</p>
        {produits.donnees?.length === 0 ? (
          <p><Link to="/admin/produits/nouveau">Ajoutez votre premier produit</Link> pour commencer.</p>
        ) : faibles?.length === 0 ? (
          <p className="ok">Tous les produits sont au-dessus de leur seuil.</p>
        ) : (
          <ul className="liste">
            {faibles?.map(p => (
              <li key={p.id}>
                <Link to={`/admin/stocks/${p.id}`}>
                  <span className="nom"><b>{p.nom}</b><small className="alerte">{p.stock_g === 0 ? 'Épuisé' : `Seuil de ${kg(p.seuil_g)} atteint`}</small></span>
                  <span className="montant">{kg(p.stock_g)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
