import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { aujourdhui, enEntier, fcfa, jour, kg, libelleCategorie } from '../../lib/format'
import Courbe from '../../components/Courbe'
import type { Rapport } from '../../lib/types'

const decaler = (date: string, jours: number) => new Date(Date.parse(date) + jours * 86400_000).toISOString().slice(0, 10)
export const lireRapport = async (debut: string, fin: string) => {
  const { data, error } = await supabase.rpc('rapport', { p_debut: debut, p_fin: fin })
  return { data: data as Rapport | null, error }
}

export default function Rapports() {
  const auj = aujourdhui()
  const periodes = [
    { nom: "Aujourd'hui", debut: auj }, { nom: '7 jours', debut: decaler(auj, -6) }, { nom: 'Ce mois', debut: auj.slice(0, 8) + '01' },
  ]
  const [debut, setDebut] = useState(auj)
  const [fin, setFin] = useState(auj)
  const { donnees: r, erreur, recharger } = useChargement<Rapport>(() => lireRapport(debut, fin), debut + fin)
  const ligne = (nom: string, valeur: number) => <div><span>{nom}</span><b>{fcfa(valeur)}</b></div>

  return (
    <>
      <header className="entete"><h1>Rapports</h1></header>
      <main>
        <div className="filtres sans-impression">
          {periodes.map(p => (
            <button key={p.nom} className={debut === p.debut && fin === auj ? 'actif' : ''} onClick={() => { setDebut(p.debut); setFin(auj) }}>{p.nom}</button>
          ))}
        </div>
        <div className="deux sans-impression">
          <label>Du<input type="date" value={debut} max={fin} onChange={e => e.target.value && setDebut(e.target.value)} /></label>
          <label>Au<input type="date" value={fin} min={debut} max={auj} onChange={e => e.target.value && setFin(e.target.value)} /></label>
        </div>
        <p><b>Poissonnerie Abui ngan, {debut === fin ? `le ${jour(debut)}` : `du ${jour(debut)} au ${jour(fin)}`}</b></p>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {r && (
          <>
            <div className="chiffre">Résultat estimé<span className="montant">{fcfa(r.resultat)}</span>Marge brute moins les pertes et les charges</div>
            <div className="totaux">
              {ligne(`Chiffre d'affaires (${r.nombre} vente${r.nombre > 1 ? 's' : ''})`, r.ca)}
              {ligne('Dont comptoir', r.comptoir)}
              {ligne('Dont en ligne, livraison comprise', r.en_ligne)}
              {ligne('Coût des marchandises vendues', r.cout_vendu)}
              {ligne('Marge brute', r.marge)}
              <div><span>Pertes et prélèvements ({kg(r.pertes_g)})</span><b>{fcfa(r.pertes_valeur)}</b></div>
              {ligne('Charges (hors achat de marchandises)', r.charges)}
              {ligne('Toutes les dépenses', r.depenses)}
            </div>
            <div className="totaux">
              {ligne('Encaissé en espèces', r.especes)}
              {ligne('Encaissé par Orange Money', r.orange)}
              {ligne('En attente de paiement', r.attente)}
            </div>
            {r.par_jour.length > 1 && <Courbe key={debut + fin} titre="Ventes par jour" jours={r.par_jour} />}
            {!!r.produits.length && (
              <>
                <h2>Produits les plus vendus</h2>
                <div className="totaux">
                  {r.produits.map(p => <div key={p.nom}><span>{p.nom}, {kg(p.poids_g)}</span><b>{fcfa(p.montant)}</b></div>)}
                </div>
              </>
            )}
            {!!r.par_categorie.length && (
              <>
                <h2>Répartition des dépenses</h2>
                <div className="totaux">
                  {r.par_categorie.map(c => (
                    <div key={c.categorie} className="part">
                      <span>{libelleCategorie[c.categorie]}</span><b>{fcfa(c.montant)}</b>
                      <i style={{ width: `${(c.montant / r.depenses) * 100}%` }} />
                    </div>
                  ))}
                </div>
              </>
            )}
            {debut === fin && <Cloture key={fin} jourCloture={fin} r={r} fait={recharger} />}
            <button className="bouton secondaire sans-impression" onClick={() => print()}>Exporter en PDF</button>
          </>
        )}
      </main>
    </>
  )
}

function Cloture({ jourCloture, r, fait }: { jourCloture: string; r: Rapport; fait: () => void }) {
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const comptees = enEntier(String(champs.get('comptees')))
    if (!(comptees >= 0)) throw new Error('Indiquez la somme comptée.')
    const { error } = await supabase.rpc('cloturer_journee', { p_jour: jourCloture, p_comptees: comptees })
    if (error) throw error
    fait()
  })
  return (
    <>
      <h2>Clôture de la journée</h2>
      {r.cloture && (
        <p className={r.cloture.ecart === 0 ? 'ok' : 'alerte'}>
          Clôturée : {fcfa(r.cloture.especes_comptees)} comptés, {r.cloture.ecart === 0 ? 'caisse juste' : `écart de ${fcfa(r.cloture.ecart)}`}.
        </p>
      )}
      <form onSubmit={envoyer} className="sans-impression">
        <p>Espèces attendues (ventes encaissées moins dépenses en espèces) : <b>{fcfa(r.especes_attendues_fin)}</b></p>
        <label>Espèces comptées dans la caisse<input name="comptees" inputMode="numeric" required /></label>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        <button className="bouton" disabled={occupe}>{r.cloture ? 'Corriger la clôture' : 'Clôturer la journée'}</button>
      </form>
    </>
  )
}
