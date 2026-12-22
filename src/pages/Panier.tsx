import { Link } from 'react-router'
import { supabase } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { enGrammes, fcfa, kg, montantLigne } from '../lib/format'
import { useNettoyagePanier, usePanier } from '../lib/panier'
import Balance from '../components/Balance'
import EnteteClient from '../components/EnteteClient'
import { Chargement, Erreur } from '../components/Etats'
import type { Produit } from '../lib/types'

export default function Panier() {
  const { donnees, erreur, recharger } = useChargement<Produit[]>(() => supabase.from('produits').select('*, disponible_g').eq('actif', true))
  const { panier, changer } = usePanier()
  useNettoyagePanier(donnees)
  const lignes = donnees ? panier.map(a => ({ ...a, produit: donnees.find(p => p.id === a.id)!, grammes: enGrammes(a.saisie) || 0 })).filter(l => l.produit) : []
  const total = lignes.reduce((s, l) => s + montantLigne(l.grammes, l.produit.prix_kg), 0)
  const bloque = lignes.some(l => l.grammes < 50 || l.grammes > l.produit.disponible_g)

  return (
    <div className="ecran">
      <EnteteClient />
      <main>
        <h1>Votre panier</h1>
        <Erreur message={erreur} reessayer={recharger} />
        {!panier.length && <p>Votre panier est vide. <Link to="/">Choisissez vos poissons</Link>.</p>}
        {!!panier.length && !donnees && !erreur && <Chargement />}
        {lignes.map(l => (
          <Balance key={l.id} nom={l.produit.nom} prixKg={l.produit.prix_kg} saisie={l.saisie} pas={500}
            note={l.grammes > l.produit.disponible_g ? (l.produit.disponible_g > 0 ? `Il ne reste que ${kg(l.produit.disponible_g)}` : 'Épuisé : retirez-le') : undefined}
            changer={saisie => changer(panier.map(a => (a.id === l.id ? { ...a, saisie } : a)))}
            retirer={() => changer(panier.filter(a => a.id !== l.id))} />
        ))}
        {!!lignes.length && (
          <div className="bas">
            <div className="totaux"><div className="final"><span>Total provisoire</span><b className="montant">{fcfa(total)}</b></div></div>
            <p className="note">Le prix définitif est calculé après la pesée. Les frais de livraison s'ajoutent à l'étape suivante.</p>
            {bloque ? <p className="alerte">Ajustez les quantités pour continuer.</p> : <Link className="bouton" to="/commande">Passer la commande</Link>}
          </div>
        )}
      </main>
    </div>
  )
}
