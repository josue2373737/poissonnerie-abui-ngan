import { useState } from 'react'
import { Link } from 'react-router'
import { estIllustration, supabase, urlPhoto } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { fcfa } from '../lib/format'
import { useFavoris, usePanier } from '../lib/panier'
import EnteteClient from '../components/EnteteClient'
import Marque from '../components/Marque'
import { Coeur, Echoppe, Fleche, Poisson } from '../components/Icones'
import type { Categorie, Produit } from '../lib/types'

const simplifier = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()

export default function Catalogue() {
  const { donnees, erreur } = useChargement<Produit[]>(() => supabase.from('produits').select('*').eq('actif', true).order('nom'))
  const categories = useChargement<Categorie[]>(() => supabase.from('categories').select('*').order('ordre'))
  const [filtre, setFiltre] = useState('')
  const [recherche, setRecherche] = useState('')
  const { panier, changer } = usePanier()
  const { favoris, basculer } = useFavoris()

  const utiles = categories.donnees?.filter(c => donnees?.some(p => p.categorie_id === c.id)) ?? []
  const visibles = donnees?.filter(p =>
    (!filtre || (filtre === 'favoris' ? favoris.includes(p.id) : p.categorie_id === filtre)) &&
    simplifier(p.nom).includes(simplifier(recherche.trim())))
  const puce = (valeur: string, nom: string) => (
    <button key={valeur} className={filtre === valeur ? 'actif' : ''} aria-pressed={filtre === valeur} onClick={() => setFiltre(valeur)}>{nom}</button>
  )

  return (
    <div className="ecran">
      <a className="annonce" href="#boutique"><span className="point" />Arrivages frais chaque matin à Yaoundé</a>
      <EnteteClient />
      <main className="boutique">
        <section className="hero">
          <p className="surtitre">Depuis Yaoundé, avec soin</p>
          <h1>Le meilleur de la mer, <em>chez vous.</em></h1>
          <p>Des poissons frais, choisis avec exigence et préparés comme vous les aimez. Commandez en quelques secondes.</p>
          <a className="bouton" href="#boutique">Découvrir les arrivages <Fleche /></a>
          <Link className="lien" to="/connexion"><Echoppe /> Je suis professionnel</Link>
          <div className="visuels">
            <img className="etal" src="/photos/etal.jpg" alt="" width={1000} height={700} />
            <div className="affiche">
              <img src="/affiche.jpg" alt="Poissonnerie Abui ngan : la qualité d'abord, le sourire après" width={1200} height={300} />
              <span>Fraîcheur garantie</span>
            </div>
          </div>
        </section>

        <ul className="promesses">
          <li><b>Frais du jour</b><span>Arrivages sélectionnés</span></li>
          <li><b>Livraison rapide</b><span>Dans Yaoundé et alentours</span></li>
          <li><b>Préparé pour vous</b><span>Nettoyé à la demande</span></li>
        </ul>

        <section className="rayon" id="boutique">
          <p className="surtitre">La sélection du moment</p>
          <h2>Choisissez votre <em>poisson.</em></h2>
          <p className="prix-kg"><span className="point" />Prix affichés au kilogramme</p>
          <input type="search" value={recherche} onChange={e => setRecherche(e.target.value)} placeholder="Rechercher un produit" aria-label="Rechercher un produit" />
          {(utiles.length > 0 || favoris.length > 0) && (
            <div className="filtres">
              {puce('', 'Tout')}
              {utiles.map(c => puce(c.id, c.nom))}
              {favoris.length > 0 && puce('favoris', 'Mes favoris')}
            </div>
          )}
          {erreur && <p className="alerte" role="alert">{erreur}</p>}
          {!donnees && !erreur && <p>Chargement des produits…</p>}
          {donnees?.length === 0 && <p>Le catalogue arrive bientôt. Appelez-nous pour connaître les poissons du jour.</p>}
          {!!donnees?.length && visibles?.length === 0 && <p>Aucun produit ne correspond.</p>}
          {!!visibles?.length && (
            <ul className="cartes">
              {visibles.map(p => {
                const dedans = panier.some(a => a.id === p.id)
                const favori = favoris.includes(p.id)
                return (
                  <li key={p.id} className={p.stock_g === 0 ? 'carte epuise' : 'carte'}>
                    <div className="visuel">
                      {p.photo ? <img src={urlPhoto(p.photo)} alt="" loading="lazy" /> : <Poisson />}
                      {p.photo && estIllustration(p.photo) && <small className="illustration">Photo d'illustration</small>}
                      {p.etiquette && <span className="etiquette">{p.etiquette}</span>}
                      <button className="coeur" aria-pressed={favori} aria-label={`${favori ? 'Retirer' : 'Ajouter'} ${p.nom} ${favori ? 'des' : 'aux'} favoris`} onClick={() => basculer(p.id)}><Coeur /></button>
                    </div>
                    <div className="corps">
                      <div className="etat">
                        <span>{categories.donnees?.find(c => c.id === p.categorie_id)?.nom}</span>
                        {p.stock_g > 0 && <b>● Disponible</b>}
                      </div>
                      <h3>{p.nom}</h3>
                      {p.description && <p>{p.description}</p>}
                      <div className="prix"><span className="montant">{fcfa(p.prix_kg)}</span> / kg</div>
                      <button className={dedans ? 'ajouter mis' : 'ajouter'} disabled={dedans || p.stock_g === 0}
                        onClick={() => changer([...panier, { id: p.id, saisie: '1' }])}>
                        {p.stock_g === 0 ? 'Bientôt disponible' : dedans ? '✓ Ajouté' : '+ Ajouter'}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="conseil">
          <div>
            <p className="surtitre">Besoin d'un conseil ?</p>
            <h2>Un panier pensé pour <em>votre table.</em></h2>
            <p>Pour un repas de famille, un événement ou simplement l'envie de bien manger, notre équipe vous aide à composer la bonne quantité.</p>
            <a className="bouton" href="tel:+237679646907">Parler à notre équipe <Fleche /></a>
          </div>
          <div className="encart"><b>Panier personnalisé</b><br />Selon vos envies, votre budget et le nombre de convives.</div>
        </section>

        <section className="maison">
          <p className="surtitre">La maison Abui ngan</p>
          <h2>La qualité d'abord, <em>le sourire après.</em></h2>
          <p className="intro">Nous sélectionnons chaque arrivage avec la même attention que si nous le choisissions pour notre propre famille. Du marché à votre cuisine, la fraîcheur reste notre priorité.</p>
          <p className="devise">Notre promesse, chaque jour</p>
        </section>
      </main>
      <footer className="pied">
        <Marque />
        <em>La fraîcheur qui rassemble.</em>
        <p>Yaoundé, Cameroun</p>
        <p><a href="tel:+237679646907">6 79 64 69 07</a> ou <a href="tel:+237658815101">6 58 81 51 01</a></p>
        <small>Photos d'illustration : Pexels. Crevettes : <a href="https://commons.wikimedia.org/wiki/File:Prawns_at_Sydney_Fish_Market_-_1.jpg">Maksym Kozlenko</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr">CC BY-SA 4.0</a>, recadrée.</small>
      </footer>
      {!!panier.length && (
        <div className="voir-panier">
          <Link className="bouton" to="/panier">Voir mon panier ({panier.length})</Link>
        </div>
      )}
    </div>
  )
}
