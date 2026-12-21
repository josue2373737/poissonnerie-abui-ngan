import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { aujourdhui, fcfa, kg } from '../../lib/format'
import type { Produit, Vente } from '../../lib/types'

type LotEnStock = { restant_g: number; cout_kg: number }
type Sortie = { quantite_g: number; lots: { cout_kg: number } | null }
type Perte = { quantite_g: number; lots: { cout_kg: number } | null }

export default function Accueil() {
  const debutMois = aujourdhui().slice(0, 8) + '01T00:00:00+01:00'
  const produits = useChargement<Produit[]>(() => supabase.from('produits').select('*').eq('actif', true).order('nom'))
  const lots = useChargement<LotEnStock[]>(() => supabase.from('lots').select('restant_g, cout_kg').gt('restant_g', 0))
  const pertes = useChargement<Perte[]>(() =>
    supabase.from('mouvements_stock').select('quantite_g, lots(cout_kg)')
      .in('type', ['perte', 'deterioration']).gte('cree_le', debutMois)
      .returns<Perte[]>())

  const ventes = useChargement<Vente[]>(() =>
    supabase.from('ventes').select('*, paiements(*)').eq('statut', 'validee').eq('jour', aujourdhui()).returns<Vente[]>())
  const sorties = useChargement<Sortie[]>(() =>
    supabase.from('mouvements_stock').select('quantite_g, lots(cout_kg), ventes!inner(statut, jour)')
      .eq('type', 'vente').eq('ventes.statut', 'validee').eq('ventes.jour', aujourdhui()).returns<Sortie[]>())

  const chiffre = ventes.donnees?.reduce((s, v) => s + v.total, 0)
  const encaisse = ventes.donnees?.reduce((s, v) => s + (v.paiements?.statut === 'paye' ? v.total : 0), 0)
  const coutVendu = sorties.donnees?.reduce((s, m) => s - (m.quantite_g * (m.lots?.cout_kg ?? 0)) / 1000, 0)
  const montant = (n: number | undefined) => (n === undefined ? '…' : fcfa(n))

  const valeur = lots.donnees?.reduce((s, l) => s + (l.restant_g * l.cout_kg) / 1000, 0)
  const poids = lots.donnees?.reduce((s, l) => s + l.restant_g, 0)
  const poidsPerdu = pertes.donnees?.reduce((s, m) => s - m.quantite_g, 0)
  const valeurPerdue = pertes.donnees?.reduce((s, m) => s - (m.quantite_g * (m.lots?.cout_kg ?? 0)) / 1000, 0)
  const faibles = produits.donnees?.filter(p => p.stock_g <= p.seuil_g)
  const erreur = produits.erreur || lots.erreur || pertes.erreur || ventes.erreur || sorties.erreur

  return (
    <>
      <header className="entete"><h1>{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</h1></header>
      <main>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        <div className="chiffre">
          Ventes du jour
          <span className="montant">{montant(chiffre)}</span>
          {ventes.donnees ? `${ventes.donnees.length} vente${ventes.donnees.length > 1 ? 's' : ''}` : ''}
        </div>
        <div className="totaux">
          <div><span>Encaissé</span><b>{montant(encaisse)}</b></div>
          <div><span>À recevoir ou à vérifier</span><b>{montant(chiffre === undefined || encaisse === undefined ? undefined : chiffre - encaisse)}</b></div>
          <div><span>Coût des marchandises vendues</span><b>{montant(coutVendu)}</b></div>
          <div><span>Marge brute</span><b>{montant(chiffre === undefined || coutVendu === undefined ? undefined : chiffre - coutVendu)}</b></div>
        </div>
        <div className="chiffre">
          Valeur du stock au prix d'achat
          <span className="montant">{valeur === undefined ? '…' : fcfa(valeur)}</span>
          {poids === undefined ? '' : `${kg(poids)} en chambre froide`}
        </div>
        <div className="totaux">
          <div><span>Pertes depuis le début du mois</span><b>{poidsPerdu === undefined ? '…' : kg(poidsPerdu)}</b></div>
          <div><span>Coût de ces pertes</span><b>{valeurPerdue === undefined ? '…' : fcfa(valeurPerdue)}</b></div>
        </div>
        <h2>Stock à surveiller</h2>
        {produits.donnees?.length === 0 ? (
          <p><Link to="/admin/produits/nouveau">Ajoutez votre premier produit</Link> pour suivre son stock.</p>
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
        <p className="note">Les dépenses et le résultat estimé arriveront en phase 5.</p>
      </main>
    </>
  )
}
