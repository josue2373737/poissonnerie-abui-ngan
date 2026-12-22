import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { kg } from '../../lib/format'
import Preparation from '../../components/Preparation'
import { Chargement, Erreur } from '../../components/Etats'
import type { APreparer } from '../../lib/types'

export default function Preparer() {
  const { donnees, erreur, recharger } = useChargement<APreparer[]>(() => supabase.rpc('commandes_a_preparer'))
  const [ouverte, setOuverte] = useState<APreparer | null>(null)
  useActualisation(recharger, 20, !ouverte)

  return (
    <>
      <header className="entete"><h1>{ouverte ? `Peser ${ouverte.numero}` : 'Commandes à préparer'}</h1></header>
      <main>
        {ouverte ? (
          <>
            <p>Pour {ouverte.client}{ouverte.note && `. Consigne : ${ouverte.note}`}</p>
            <Preparation id={ouverte.id} lignes={ouverte.lignes} fermer={() => setOuverte(null)} fait={() => { setOuverte(null); recharger() }} />
          </>
        ) : (
          <>
            <Erreur message={erreur} reessayer={recharger} />
            {!donnees && !erreur && <Chargement />}
            {donnees?.length === 0 && <p>Aucune commande à préparer. Elles apparaissent ici dès qu'elles sont confirmées.</p>}
            {!!donnees?.length && (
              <ul className="liste">
                {donnees.map(c => (
                  <li key={c.id}>
                    <button className="ligne" onClick={() => { setOuverte(c); scrollTo(0, 0) }}>
                      <span className="nom">
                        <b>{c.numero}, {c.client}</b>
                        <small>{c.lignes.map(l => `${l.nom} ${kg(l.poids_g)}`).join(', ')}</small>
                        {c.note && <small>Consigne : {c.note}</small>}
                      </span>
                      <span className="suite">Peser</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
    </>
  )
}
