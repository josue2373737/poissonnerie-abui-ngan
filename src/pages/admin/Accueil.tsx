import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { aujourdhui, fcfa, jour, kg, pluriel } from '../../lib/format'
import Courbe from '../../components/Courbe'
import { Chargement, Erreur } from '../../components/Etats'
import { lireRapport } from './Rapports'
import type { Commande, Produit, Rapport } from '../../lib/types'

type Derniere = { id: string; jeton: string; facture: string; total: number; frais: number; validee_le: string }

export default function Accueil() {
  const auj = aujourdhui()
  const hier = new Date(Date.parse(auj) - 86400_000).toISOString().slice(0, 10)
  const semaine = new Date(Date.parse(auj) - 6 * 86400_000).toISOString().slice(0, 10)
  const jourJ = useChargement<Rapport>(() => lireRapport(auj, auj))
  const sept = useChargement<Rapport>(() => lireRapport(semaine, auj))
  const produits = useChargement<Produit[]>(() => supabase.from('produits').select('*, disponible_g').eq('actif', true).order('nom'))
  const lots = useChargement<{ restant_g: number; cout_kg: number }[]>(() => supabase.from('lots').select('restant_g, cout_kg').gt('restant_g', 0))
  const commandes = useChargement<Pick<Commande, 'statut' | 'accord'>[]>(() =>
    supabase.from('commandes').select('statut, accord').in('statut', ['nouvelle', 'attente', 'confirmee', 'preparation', 'prete']))
  const aVerifier = useChargement<{ id: string }[]>(() => supabase.from('paiements').select('id').eq('statut', 'verification'))
  const clotureHier = useChargement<{ jour: string }[]>(() => supabase.from('clotures').select('jour').eq('jour', hier))
  const dernieres = useChargement<Derniere[]>(() =>
    supabase.from('ventes').select('id, jeton, facture, total, frais, validee_le').eq('statut', 'validee').order('validee_le', { ascending: false }).limit(4))
  const actualiser = () => [jourJ, commandes, aVerifier, produits].forEach(x => x.recharger())
  useActualisation(actualiser, 30)

  const r = jourJ.donnees
  const valeur = lots.donnees?.reduce((s, l) => s + (l.restant_g * l.cout_kg) / 1000, 0)
  const poids = lots.donnees?.reduce((s, l) => s + l.restant_g, 0)
  const faibles = produits.donnees?.filter(p => p.disponible_g <= p.seuil_g)
  const compter = (f: (c: Pick<Commande, 'statut' | 'accord'>) => boolean) => commandes.donnees?.filter(f).length ?? 0
  const venduHier = (sept.donnees?.par_jour.find(j => j.jour === hier)?.ca ?? 0) > 0

  const aFaire = [
    { n: compter(c => c.statut === 'nouvelle' || c.statut === 'attente'), texte: (n: number) => `${pluriel(n, 'commande')} à confirmer`, vers: '/admin/commandes' },
    { n: compter(c => c.statut === 'confirmee' || c.statut === 'preparation'), texte: (n: number) => `${pluriel(n, 'commande')} à peser`, vers: '/admin/commandes' },
    { n: compter(c => c.accord === 'requis' || c.accord === 'refuse'), texte: (n: number) => `${pluriel(n, 'accord')} client à obtenir`, vers: '/admin/commandes?vue=1' },
    { n: compter(c => c.statut === 'prete'), texte: (n: number) => `${pluriel(n, 'commande')} à faire livrer`, vers: '/admin/commandes?vue=1' },
    { n: aVerifier.donnees?.length ?? 0, texte: (n: number) => `${pluriel(n, 'paiement')} à vérifier`, vers: '/admin/ventes' },
    { n: faibles?.length ?? 0, texte: (n: number) => `${pluriel(n, 'produit')} en stock faible`, vers: '/admin/stocks' },
    { n: venduHier && clotureHier.donnees?.length === 0 ? 1 : 0, texte: () => 'La caisse d’hier n’est pas clôturée', vers: `/admin/rapports?jour=${hier}` },
  ].filter(a => a.n > 0)

  const chiffre = (nom: string, v: number | undefined, vers: string) => (
    <Link to={vers}><span>{nom}</span><b className="montant">{v === undefined ? '…' : fcfa(v)}</b></Link>
  )

  return (
    <>
      <header className="entete">
        <h1>Aujourd'hui</h1>
        <p className="note">{new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Douala' })}</p>
      </header>
      <main>
        <Erreur message={jourJ.erreur || produits.erreur || commandes.erreur} reessayer={actualiser} />
        <div className="chiffres">
          {chiffre('Ventes', r?.ca, '/admin/ventes')}
          {chiffre('Encaissé', r ? r.especes + r.orange : undefined, '/admin/ventes')}
          {chiffre('Dépenses', r?.depenses, '/admin/depenses')}
          {chiffre('Résultat estimé', r?.resultat, '/admin/rapports')}
        </div>
        <div className="cote-a-cote egaux">
          <Link className="bouton" to="/vendeur/vente/nouvelle">Nouvelle vente</Link>
          <Link className="bouton secondaire" to="/admin/stocks">Arrivage</Link>
        </div>

        <div className="colonnes">
          <section>
            <h2>À faire</h2>
            {!commandes.donnees && !commandes.erreur ? <Chargement lignes={2} />
              : aFaire.length === 0 ? <p className="ok">Rien en attente.</p>
              : (
                <ul className="liste">
                  {aFaire.map(a => <li key={a.texte(a.n)}><Link to={a.vers}><span className="nom"><b>{a.texte(a.n)}</b></span><span className="suite">Voir</span></Link></li>)}
                </ul>
              )}
            {sept.donnees && <Courbe titre="Ventes sur sept jours" jours={sept.donnees.par_jour} />}
          </section>
          <section>
            <h2>Stocks faibles</h2>
            {!!poids && <p className="note">{kg(poids)} en stock, soit {fcfa(valeur!)} au prix d'achat.</p>}
            {produits.donnees?.length === 0 ? (
              <p><Link to="/admin/produits/nouveau">Ajoutez votre premier produit</Link> pour commencer.</p>
            ) : faibles?.length === 0 ? (
              <p>Tous les produits sont au-dessus de leur seuil.</p>
            ) : (
              <ul className="liste">
                {faibles?.map(p => (
                  <li key={p.id}>
                    <Link to={`/admin/stocks/${p.id}`}>
                      <span className="nom"><b>{p.nom}</b><small className="alerte">{p.stock_g === 0 ? 'Épuisé' : 'Sous le seuil'}</small></span>
                      <span className="montant">{kg(p.disponible_g)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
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
