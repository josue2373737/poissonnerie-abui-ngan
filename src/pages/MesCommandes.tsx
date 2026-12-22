import { Link } from 'react-router'
import { supabase } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { fcfa, jour, libelleStatut } from '../lib/format'
import { commandesEnregistrees, oublierCommandes } from '../lib/panier'
import EnteteClient from '../components/EnteteClient'
import { Chargement, Erreur } from '../components/Etats'
import type { SuiviCommande } from '../lib/types'

type Connue = SuiviCommande & { jeton: string }

export default function MesCommandes() {
  const { donnees, erreur, recharger } = useChargement<Connue[]>(async () => {
    const reponses = await Promise.all(commandesEnregistrees().map(async jeton => {
      const { data, error } = await supabase.rpc('consulter_commande', { p_jeton: jeton })
      return { data: data ? ({ ...(data as SuiviCommande), jeton } as Connue) : null, error }
    }))
    return { data: reponses.flatMap(r => (r.data ? [r.data] : [])), error: reponses.find(r => r.error)?.error ?? null }
  })

  return (
    <div className="ecran">
      <EnteteClient />
      <main>
        <h1>Mes commandes</h1>
        <p className="note">Les commandes passées depuis ce téléphone. Rien n'est enregistré sur un compte.</p>
        <Erreur message={erreur} reessayer={recharger} />
        {!donnees && !erreur && <Chargement />}
        {donnees?.length === 0 && <p>Aucune commande pour le moment. <Link to="/">Voir les poissons</Link>.</p>}
        {!!donnees?.length && (
          <>
            <ul className="liste">
              {donnees.map(c => (
                <li key={c.jeton}>
                  <Link to={`/suivi/${c.jeton}`}>
                    <span className="nom">
                      <b>{c.lignes.map(l => l.nom).join(', ')}</b>
                      <small>{jour(c.date)}, {libelleStatut[c.statut]}</small>
                      {c.accord === 'requis' && <small className="alerte">Votre accord est attendu</small>}
                    </span>
                    <span className="montant">{fcfa(c.total)}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <button className="lien" onClick={() => { oublierCommandes(); recharger() }}>Effacer l'historique de ce téléphone</button>
          </>
        )}
      </main>
    </div>
  )
}
