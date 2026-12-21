import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { aujourdhui, fcfa, jour, kg } from '../../lib/format'
import Courbe from '../../components/Courbe'
import { lireRapport } from './Rapports'
import type { Produit, Rapport } from '../../lib/types'

type Derniere = { id: string; jeton: string; facture: string; total: number; frais: number; validee_le: string }

export default function Accueil() {
  const auj = aujourdhui()
  const semaine = new Date(Date.parse(auj) - 6 * 86400_000).toISOString().slice(0, 10)
  const jourJ = useChargement<Rapport>(() => lireRapport(auj, auj))
  const sept = useChargement<Rapport>(() => lireRapport(semaine, auj))
  const produits = useChargement<Produit[]>(() => supabase.from('produits').select('*').eq('actif', true).order('nom'))
  const lots = useChargement<{ restant_g: number; cout_kg: number }[]>(() => supabase.from('lots').select('restant_g, cout_kg').gt('restant_g', 0))
  const aPreparer = useChargement<{ id: string }[]>(() => supabase.from('commandes').select('id').in('statut', ['nouvelle', 'attente', 'confirmee', 'preparation']))
  const dernieres = useChargement<Derniere[]>(() =>
    supabase.from('ventes').select('id, jeton, facture, total, frais, validee_le').eq('statut', 'validee').order('validee_le', { ascending: false }).limit(3))
  useActualisation(jourJ.recharger, 30)

  const r = jourJ.donnees
  const hier = sept.donnees?.par_jour.at(-2)?.ca
  const evolution = r && hier ? Math.round(((r.ca - hier) / hier) * 100) : null
  const valeur = lots.donnees?.reduce((s, l) => s + (l.restant_g * l.cout_kg) / 1000, 0)
  const poids = lots.donnees?.reduce((s, l) => s + l.restant_g, 0)
  const faibles = produits.donnees?.filter(p => p.stock_g <= p.seuil_g)
  const erreur = jourJ.erreur || produits.erreur || lots.erreur
  const ligne = (nom: string, v: number | undefined) => <div><span>{nom}</span><b>{v === undefined ? '…' : fcfa(v)}</b></div>

  return (
    <>
      <header className="entete">
        <p className="date">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1>Bonjour, <em>Abui ngan.</em></h1>
        <p>Voici ce qu'il se passe dans votre poissonnerie aujourd'hui.</p>
      </header>
      <main>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        <Link className="bouton" to="/vendeur">+ Nouvelle vente</Link>
        <div className="indicateurs">
          <Link to="/admin/rapports">
            <span>Chiffre d'affaires, FCFA</span><b className="montant">{r ? fcfa(r.ca).replace(/\s*FCFA$/, '') : '…'}</b>
            <small>{evolution === null ? "Aujourd'hui" : `${evolution > 0 ? '+' : ''}${evolution} % par rapport à hier`}</small>
          </Link>
          <Link to="/admin/ventes">
            <span>Ventes du jour</span><b className="montant">{r ? r.nombre : '…'}</b>
            <small>{r?.nombre === 1 ? 'vente' : 'ventes'}</small>
          </Link>
          <Link to="/admin/commandes">
            <span>Commandes en ligne</span><b className="montant">{aPreparer.donnees?.length ?? '…'}</b>
            <small>à traiter</small>
          </Link>
          <Link to="/admin/stocks">
            <span>Stock à surveiller</span><b className="montant">{faibles?.length ?? '…'}</b>
            <small>{faibles?.length === 1 ? 'produit' : 'produits'}</small>
          </Link>
        </div>

        <div className="colonnes">
        <section>
        {sept.donnees && <Courbe titre="Ventes de la semaine" jours={sept.donnees.par_jour} />}

        <h2>Argent du jour</h2>
        <div className="totaux">
          {ligne('Encaissé', r ? r.especes + r.orange : undefined)}
          {ligne('À recevoir ou à vérifier', r?.attente)}
          {ligne('Dépenses', r?.depenses)}
          {ligne('Marge brute', r?.marge)}
          {ligne('Résultat estimé', r?.resultat)}
        </div>
        <Link className="bouton secondaire" to="/admin/rapports">Rapports et clôture</Link>

        </section>
        <section>
        <h2>Stocks faibles</h2>
        {!!poids && <p>{kg(poids)} en stock, soit {fcfa(valeur!)} au prix d'achat.</p>}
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
        <Link className="bouton secondaire" to="/admin/stocks">Enregistrer un arrivage</Link>

        <h2>Dernières ventes</h2>
        {dernieres.donnees?.length === 0 && <p>Aucune vente pour le moment.</p>}
        {!!dernieres.donnees?.length && (
          <ul className="liste">
            {dernieres.donnees.map(v => (
              <li key={v.id}>
                <Link to={`/facture/${v.jeton}`}>
                  <span className="nom"><b>{v.facture}</b><small>{jour(v.validee_le)}</small></span>
                  <span className="montant">{fcfa(v.total + v.frais)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        </section>
        </div>
      </main>
    </>
  )
}
