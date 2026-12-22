import { useState } from 'react'
import { Link } from 'react-router'
import { estIllustration, supabase, urlPhoto } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { useActualisation } from '../lib/useActualisation'
import { useInstallation } from '../lib/installation'
import { enGrammes, enSaisie, fcfa, kg, montantLigne } from '../lib/format'
import { useFavoris, usePanier } from '../lib/panier'
import EnteteClient from '../components/EnteteClient'
import { Chargement, Erreur } from '../components/Etats'
import { Coeur, Poisson } from '../components/Icones'
import type { Categorie, Produit } from '../lib/types'

const simplifier = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export default function Catalogue() {
  const { donnees, erreur, recharger } = useChargement<Produit[]>(() => supabase.from('produits').select('*, disponible_g').eq('actif', true).order('nom'))
  const categories = useChargement<Categorie[]>(() => supabase.from('categories').select('*').order('ordre'))
  const [filtre, setFiltre] = useState('')
  const [recherche, setRecherche] = useState('')
  const { panier, changer } = usePanier()
  const { favoris, basculer } = useFavoris()
  const installer = useInstallation()
  useActualisation(recharger, 60)

  const utiles = categories.donnees?.filter(c => donnees?.some(p => p.categorie_id === c.id)) ?? []
  // Ce qui est disponible d'abord, puis les produits mis en avant par la poissonnerie.
  const rang = (p: Produit) => (p.disponible_g > 0 ? 0 : 2) + (p.etiquette ? 0 : 1)
  const visibles = donnees?.filter(p =>
    (!filtre || (filtre === 'favoris' ? favoris.includes(p.id) : p.categorie_id === filtre)) &&
    simplifier(p.nom).includes(simplifier(recherche.trim())))
    .sort((a, b) => rang(a) - rang(b))
  const total = panier.reduce((s, a) => s + montantLigne(enGrammes(a.saisie) || 0, donnees?.find(p => p.id === a.id)?.prix_kg ?? 0), 0)

  const regler = (id: string, grammes: number) =>
    changer(grammes < 500 ? panier.filter(a => a.id !== id) : panier.map(a => (a.id === id ? { ...a, saisie: enSaisie(grammes) } : a)))
  const onglet = (valeur: string, nom: string) => (
    <button key={valeur} aria-pressed={filtre === valeur} onClick={() => setFiltre(valeur)}>{nom}</button>
  )

  return (
    <div className="ecran boutique">
      <EnteteClient />
      <main>
        <section className="vitrine">
          <img src="/photos/etal.jpg" alt="Poissons frais sur la glace" width={1000} height={700} />
          <div className="vitrine-texte">
            <h1>Poisson frais à Mbalmayo, vendu au kilo</h1>
            <p className="devise">La qualité d'abord, le sourire après.</p>
            <p>Commandez, nous pesons et nous livrons. Vous payez à la livraison, en espèces ou par Orange Money.</p>
            <div className="vitrine-actions">
              <a className="bouton clair" href="#etal">Voir les poissons</a>
              <a className="bouton contour" href="tel:+237679646907">6 79 64 69 07</a>
            </div>
          </div>
        </section>

        <section className="rayon" id="etal">
          <h2>À l'étal aujourd'hui</h2>
          <input type="search" value={recherche} onChange={e => setRecherche(e.target.value)} placeholder="Chercher un poisson" aria-label="Chercher un produit" />
          {(utiles.length > 1 || favoris.length > 0) && (
            <div className="onglets">
              {onglet('', 'Tout')}
              {utiles.map(c => onglet(c.id, c.nom))}
              {favoris.length > 0 && onglet('favoris', 'Mes favoris')}
            </div>
          )}
          <Erreur message={erreur} reessayer={recharger} />
          {!donnees && !erreur && <Chargement lignes={4} />}
          {donnees?.length === 0 && <p>Le catalogue arrive bientôt. Appelez-nous pour connaître les poissons du jour.</p>}
          {!!donnees?.length && visibles?.length === 0 && <p>Aucun produit ne correspond à votre recherche.</p>}
          {!!visibles?.length && (
            <ul className="etal">
              {visibles.map(p => {
                const article = panier.find(a => a.id === p.id)
                const grammes = article ? enGrammes(article.saisie) || 0 : 0
                const favori = favoris.includes(p.id)
                const epuise = p.disponible_g <= 0
                return (
                  <li key={p.id} className={epuise ? 'poisson epuise' : 'poisson'}>
                    <div className="photo">
                      {p.photo ? <img src={urlPhoto(p.photo)} alt={p.nom} loading="lazy" width={700} height={700} /> : <Poisson />}
                      {p.photo && estIllustration(p.photo) && <small>Photo d'illustration</small>}
                    </div>
                    <div className="infos">
                      <div className="titre">
                        <h3>{p.nom}</h3>
                        <button className="coeur" aria-pressed={favori} aria-label={`${favori ? 'Retirer' : 'Ajouter'} ${p.nom} ${favori ? 'des' : 'aux'} favoris`} onClick={() => basculer(p.id)}><Coeur /></button>
                      </div>
                      <p className="detail">{[p.etiquette, categories.donnees?.find(c => c.id === p.categorie_id)?.nom].filter(Boolean).join(', ')}</p>
                      {p.description && <p className="description">{p.description}</p>}
                      <p className="prix"><b className="montant">{fcfa(p.prix_kg)}</b> le kg</p>
                      <div className="commande">
                        {epuise ? <span className="indisponible">Épuisé pour le moment</span>
                          : article ? (
                            <div className="quantite">
                              <button onClick={() => regler(p.id, grammes - 500)} aria-label={`Retirer 500 grammes de ${p.nom}`}>−</button>
                              <b aria-live="polite">{kg(grammes)}</b>
                              <button onClick={() => regler(p.id, grammes + 500)} disabled={grammes + 500 > p.disponible_g} aria-label={`Ajouter 500 grammes de ${p.nom}`}>+</button>
                            </div>
                          ) : <button className="ajouter" onClick={() => changer([...panier, { id: p.id, saisie: enSaisie(Math.min(1000, p.disponible_g)) }])}>Ajouter au panier</button>}
                      </div>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="etapes">
          <h2>Comment ça se passe</h2>
          <ol>
            <li><b>Vous commandez</b><span>Choisissez vos poissons et indiquez où vous livrer.</span></li>
            <li><b>Nous pesons</b><span>Le montant exact est calculé sur la balance. S'il s'écarte de plus de 10 %, nous vous demandons votre accord.</span></li>
            <li><b>Vous recevez</b><span>Livraison à domicile, à Mbalmayo seulement. Paiement en espèces ou par Orange Money.</span></li>
          </ol>
          <p>Un repas de famille ou un événement ? <a href="tel:+237658815101">Appelez le 6 58 81 51 01</a>, nous vous aidons à choisir la quantité.</p>
        </section>
      </main>
      <footer className="pied">
        <img src="/affiche.jpg" alt="Poissonnerie Abui ngan : la qualité d'abord, le sourire après" width={1200} height={300} loading="lazy" />
        <p>Marché Boucherie, Mbalmayo. <a href="tel:+237679646907">6 79 64 69 07</a> ou <a href="tel:+237658815101">6 58 81 51 01</a></p>
        <p>
          <Link to="/connexion">Accès du personnel</Link>
          {installer && <button className="lien" onClick={installer}>Installer l'application</button>}
        </p>
        <small>Photos d'illustration : Pexels. Crevettes : <a href="https://commons.wikimedia.org/wiki/File:Prawns_at_Sydney_Fish_Market_-_1.jpg">Maksym Kozlenko</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">CC BY-SA 4.0</a>, recadrée.</small>
      </footer>
      {!!panier.length && (
        <div className="barre-panier">
          <Link className="bouton" to="/panier"><span>Voir le panier ({panier.length})</span>{total > 0 && <b>{fcfa(total)}</b>}</Link>
        </div>
      )}
    </div>
  )
}
