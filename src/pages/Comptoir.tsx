import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase, urlPhoto } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { enGrammes, fcfa, montantLigne } from '../lib/format'
import Balance from '../components/Balance'
import Marque from '../components/Marque'
import { Chargement, Erreur } from '../components/Etats'
import { Poisson } from '../components/Icones'
import type { Produit } from '../lib/types'

export default function Comptoir() {
  const aller = useNavigate()
  const { donnees, erreur, recharger } = useChargement<Produit[]>(() => supabase.from('produits').select('*, disponible_g').eq('actif', true).order('nom'))
  const [panier, setPanier] = useState<{ id: string; saisie: string }[]>([])
  const [occupe, setOccupe] = useState(false)
  const [probleme, setProbleme] = useState('')
  // Un nouvel identifiant à chaque changement du panier : renvoyer la même demande ne crée pas de doublon.
  const cle = useMemo(() => crypto.randomUUID(), [panier])
  const precedente = localStorage.getItem('demande')

  const produits = donnees?.filter(p => p.disponible_g > 0)
  const lignes = panier.map(l => ({ ...l, produit: donnees!.find(p => p.id === l.id)! }))
  const total = lignes.reduce((s, l) => s + montantLigne(enGrammes(l.saisie) || 0, l.produit.prix_kg), 0)
  const autres = produits?.filter(p => !panier.some(l => l.id === p.id))

  async function envoyer() {
    if (lignes.some(l => !(enGrammes(l.saisie) >= 50))) return setProbleme('Indiquez le poids de chaque produit.')
    setOccupe(true)
    setProbleme('')
    const { data, error } = await supabase.rpc('declarer_achat', {
      p_lignes: lignes.map(l => ({ produit_id: l.id, poids_g: enGrammes(l.saisie) })), p_cle: cle,
    })
    setOccupe(false)
    if (error) return setProbleme(error.message || "L'envoi a échoué. Réessayez.")
    const { jeton } = data as { jeton: string }
    localStorage.setItem('demande', jeton)
    aller(`/facture/${jeton}`)
  }

  return (
    <div className="ecran">
      <header className="entete"><Marque /><h1>Qu'avez-vous choisi ?</h1></header>
      <main>
        {precedente && <p><Link to={`/facture/${precedente}`}>Revoir ma dernière demande</Link></p>}
        <Erreur message={erreur} reessayer={recharger} />
        {!donnees && !erreur && <Chargement />}
        {produits?.length === 0 && <p>Aucun produit à déclarer pour le moment. Adressez-vous au vendeur.</p>}

        {lignes.map(l => (
          <Balance key={l.id} nom={l.produit.nom} prixKg={l.produit.prix_kg} saisie={l.saisie} pas={500}
            changer={saisie => setPanier(panier.map(x => (x.id === l.id ? { ...x, saisie } : x)))}
            retirer={() => setPanier(panier.filter(x => x.id !== l.id))} />
        ))}

        {!!autres?.length && (
          <>
            <h2>{panier.length ? 'Ajouter un autre produit' : 'Touchez vos produits'}</h2>
            <div className="tuiles">
              {autres.map(p => (
                <button key={p.id} onClick={() => setPanier([...panier, { id: p.id, saisie: '1' }])}>
                  {p.photo ? <img src={urlPhoto(p.photo)} alt="" loading="lazy" /> : <Poisson />}
                  <b>{p.nom}</b>
                  <span>{fcfa(p.prix_kg)} le kg</span>
                </button>
              ))}
            </div>
          </>
        )}

        {!!lignes.length && (
          <div className="collant">
            <div className="totaux"><div className="final"><span>Montant provisoire</span><b className="montant">{fcfa(total)}</b></div></div>
            {probleme && <p className="alerte" role="alert">{probleme}</p>}
            <button className="bouton" onClick={envoyer} disabled={occupe}>{occupe ? 'Envoi…' : 'Envoyer au vendeur'}</button>
            <p className="note">Le vendeur pèse vos produits avant de confirmer le prix.</p>
          </div>
        )}
      </main>
    </div>
  )
}
