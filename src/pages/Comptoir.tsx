import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { supabase, urlPhoto } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { enGrammes, fcfa, montantLigne } from '../lib/format'
import Pesee from '../components/Pesee'
import type { Produit } from '../lib/types'

export default function Comptoir() {
  const aller = useNavigate()
  const { donnees: produits, erreur } = useChargement<Produit[]>(() => supabase.from('produits').select('*').eq('actif', true).order('nom'))
  const [panier, setPanier] = useState<{ id: string; saisie: string }[]>([])
  const [occupe, setOccupe] = useState(false)
  const [probleme, setProbleme] = useState('')
  // Un nouvel identifiant à chaque changement du panier : renvoyer la même demande ne crée pas de doublon.
  const cle = useMemo(() => crypto.randomUUID(), [panier])
  const precedente = localStorage.getItem('demande')

  const lignes = panier.map(l => ({ ...l, produit: produits!.find(p => p.id === l.id)! }))
  const total = lignes.reduce((s, l) => s + montantLigne(enGrammes(l.saisie) || 0, l.produit.prix_kg), 0)

  async function envoyer() {
    if (lignes.some(l => !(enGrammes(l.saisie) > 0))) return setProbleme('Indiquez le poids de chaque produit.')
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
      <header className="entete"><h1>Qu'avez-vous choisi ?</h1></header>
      <main>
        {precedente && <p><Link to={`/facture/${precedente}`}>Revoir ma dernière demande</Link></p>}
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {!produits && !erreur && <p>Chargement des produits…</p>}
        {produits?.length === 0 && <p>Aucun produit à déclarer pour le moment. Adressez-vous au vendeur.</p>}

        {lignes.map(l => (
          <Pesee key={l.id} nom={l.produit.nom} prixKg={l.produit.prix_kg} saisie={l.saisie} pas={500}
            changer={saisie => setPanier(panier.map(x => (x.id === l.id ? { ...x, saisie } : x)))}
            retirer={() => setPanier(panier.filter(x => x.id !== l.id))} />
        ))}

        {!!produits?.some(p => !panier.some(l => l.id === p.id)) && (
          <>
            <h2>{panier.length ? 'Ajouter un autre produit' : 'Touchez vos produits'}</h2>
            <ul className="liste">
              {produits.filter(p => !panier.some(l => l.id === p.id)).map(p => (
                <li key={p.id}>
                  {p.photo ? <img src={urlPhoto(p.photo)} alt="" loading="lazy" /> : <span className="vignette" />}
                  <span className="nom"><b>{p.nom}</b><span className="montant">{fcfa(p.prix_kg)}</span> le kg</span>
                  <button className="plus" aria-label={`Ajouter ${p.nom}`} onClick={() => setPanier([...panier, { id: p.id, saisie: '1' }])}>+</button>
                </li>
              ))}
            </ul>
          </>
        )}

        {!!lignes.length && (
          <div className="bas">
            <div className="totaux"><div><span>Montant provisoire</span><b className="montant">{fcfa(total)}</b></div></div>
            <p className="note">Le vendeur pèse vos produits avant de confirmer le prix.</p>
            {probleme && <p className="alerte" role="alert">{probleme}</p>}
            <button className="bouton" onClick={envoyer} disabled={occupe}>{occupe ? 'Envoi…' : 'Envoyer au vendeur'}</button>
          </div>
        )}
      </main>
    </div>
  )
}
