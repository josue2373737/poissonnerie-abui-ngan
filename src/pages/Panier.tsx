import { Link } from 'react-router'
import { supabase } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { enGrammes, fcfa, kg, montantLigne } from '../lib/format'
import { useNettoyagePanier, usePanier } from '../lib/panier'
import Pesee from '../components/Pesee'
import BarreClient from '../components/BarreClient'
import type { Produit } from '../lib/types'

export default function Panier() {
  const { donnees, erreur } = useChargement<Produit[]>(() => supabase.from('produits').select('*').eq('actif', true))
  const { panier, changer } = usePanier()
  useNettoyagePanier(donnees)
  const lignes = donnees ? panier.map(a => ({ ...a, produit: donnees.find(p => p.id === a.id)!, grammes: enGrammes(a.saisie) || 0 })).filter(l => l.produit) : []
  const total = lignes.reduce((s, l) => s + montantLigne(l.grammes, l.produit.prix_kg), 0)
  const bloque = lignes.some(l => l.grammes <= 0 || l.grammes > l.produit.stock_g)

  return (
    <div className="ecran">
      <header className="entete"><h1>Votre panier</h1></header>
      <main>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {!panier.length && <p>Votre panier est vide. <Link to="/">Choisissez vos produits</Link>.</p>}
        {lignes.map(l => (
          <Pesee key={l.id} nom={l.produit.nom} prixKg={l.produit.prix_kg} saisie={l.saisie} pas={500}
            note={l.grammes > l.produit.stock_g ? `Seulement ${kg(l.produit.stock_g)} disponibles` : undefined}
            changer={saisie => changer(panier.map(a => (a.id === l.id ? { ...a, saisie } : a)))}
            retirer={() => changer(panier.filter(a => a.id !== l.id))} />
        ))}
        {!!lignes.length && (
          <div className="bas">
            <div className="totaux"><div><span>Total provisoire</span><b className="montant">{fcfa(total)}</b></div></div>
            <p className="note">Le prix final est calculé après la pesée de votre commande.</p>
            {bloque ? <p className="alerte">Ajustez les quantités pour continuer.</p> : <Link className="bouton" to="/commande">Passer la commande</Link>}
          </div>
        )}
      </main>
      <BarreClient />
    </div>
  )
}
