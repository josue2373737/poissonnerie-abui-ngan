import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { annoncer } from '../../lib/annonce'
import { aujourdhui, enEntier, fcfa, jour, kg, moment } from '../../lib/format'
import Courbe from '../../components/Courbe'
import { Chargement, Erreur } from '../../components/Etats'
import type { Rapport } from '../../lib/types'

const decaler = (date: string, jours: number) => new Date(Date.parse(date) + jours * 86400_000).toISOString().slice(0, 10)
export const lireRapport = async (debut: string, fin: string) => {
  const { data, error } = await supabase.rpc('rapport', { p_debut: debut, p_fin: fin })
  return { data: data as Rapport | null, error }
}

export default function Rapports() {
  const auj = aujourdhui()
  const demande = useSearchParams()[0].get('jour') || auj
  const periodes = [
    { nom: "Aujourd'hui", debut: auj }, { nom: '7 jours', debut: decaler(auj, -6) }, { nom: 'Ce mois', debut: auj.slice(0, 8) + '01' },
  ]
  const [debut, setDebut] = useState(demande)
  const [fin, setFin] = useState(demande)
  const { donnees: r, erreur, recharger } = useChargement<Rapport>(() => lireRapport(debut, fin), debut + fin)
  const ligne = (nom: string, valeur: number, signe = '') => <div><span>{nom}</span><b>{signe}{fcfa(valeur)}</b></div>

  return (
    <>
      <header className="entete"><h1>Rapports</h1></header>
      <main>
        <div className="onglets sans-impression">
          {periodes.map(p => (
            <button key={p.nom} aria-pressed={debut === p.debut && fin === auj} onClick={() => { setDebut(p.debut); setFin(auj) }}>{p.nom}</button>
          ))}
        </div>
        <div className="deux sans-impression">
          <label>Du<input type="date" value={debut} max={fin} onChange={e => e.target.value && setDebut(e.target.value)} /></label>
          <label>Au<input type="date" value={fin} min={debut} max={auj} onChange={e => e.target.value && setFin(e.target.value)} /></label>
        </div>
        <p><b>Poissonnerie Abui ngan, {debut === fin ? `le ${jour(debut)}` : `du ${jour(debut)} au ${jour(fin)}`}</b></p>
        <Erreur message={erreur} reessayer={recharger} />
        {!r && !erreur && <Chargement />}
        {r && (
          <>
            <div className="colonnes">
              <section>
                <h2>Résultat</h2>
                <div className="totaux">
                  {ligne(`Produits vendus (${r.nombre} vente${r.nombre > 1 ? 's' : ''})`, r.ca_produits)}
                  {ligne('Coût des marchandises vendues', r.cout_vendu, '− ')}
                  <div className="sous-total"><span>Marge brute</span><b>{fcfa(r.marge)}</b></div>
                  {ligne('Frais de livraison facturés', r.frais_livraison, '+ ')}
                  <div><span>Pertes et prélèvements ({kg(r.pertes_g)})</span><b>− {fcfa(r.pertes_valeur)}</b></div>
                  {(r.ecarts_valeur !== 0 || r.ecarts_g !== 0) && <div><span>Écarts d'inventaire ({kg(r.ecarts_g)})</span><b>{r.ecarts_valeur > 0 ? '− ' : '+ '}{fcfa(Math.abs(r.ecarts_valeur))}</b></div>}
                  {ligne('Charges, hors achat de marchandises', r.charges, '− ')}
                  <div className="final"><span>Résultat estimé</span><b className="montant">{fcfa(r.resultat)}</b></div>
                </div>
                <div className="totaux">
                  {ligne('Chiffre d’affaires, livraison comprise', r.ca)}
                  {ligne('Au comptoir', r.comptoir)}
                  {ligne('En ligne', r.en_ligne)}
                  {ligne('Réductions accordées', r.remises)}
                  {ligne('Toutes les dépenses, achats compris', r.depenses)}
                </div>
              </section>
              <section>
                <h2>Argent</h2>
                <div className="totaux">
                  {ligne('Reçu en espèces', r.especes)}
                  {ligne('Reçu par Orange Money', r.orange)}
                  {ligne('Dont remboursements déduits', r.rembourse)}
                  {ligne('Ventes encore à encaisser', r.attente)}
                </div>
                {debut === fin && <Cloture key={fin} jourCloture={fin} r={r} fait={recharger} />}
              </section>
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
                      <span>{c.nom}</span><b>{fcfa(c.montant)}</b>
                      <i style={{ width: `${(c.montant / r.depenses) * 100}%` }} />
                    </div>
                  ))}
                </div>
              </>
            )}
            <button className="bouton secondaire sans-impression" onClick={() => print()}>Imprimer ou enregistrer en PDF</button>
          </>
        )}
      </main>
    </>
  )
}

function Cloture({ jourCloture, r, fait }: { jourCloture: string; r: Rapport; fait: () => void }) {
  const [fond, setFond] = useState('')
  const [regulariser, setRegulariser] = useState(false)
  const fondSaisi = enEntier(fond || '0') || 0
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const comptees = enEntier(String(champs.get('comptees')))
    if (!(comptees >= 0)) throw new Error('Indiquez la somme comptée.')
    const { error } = r.cloture
      ? await supabase.rpc('regulariser_cloture', { p_jour: jourCloture, p_comptees: comptees, p_motif: champs.get('motif') })
      : await supabase.rpc('cloturer_journee', { p_jour: jourCloture, p_comptees: comptees, p_fond: fondSaisi })
    if (error) throw error
    annoncer(r.cloture ? 'Régularisation enregistrée.' : 'Journée clôturée.')
    setRegulariser(false)
    fait()
  })
  const k = r.cloture
  return (
    <>
      <h2>Clôture de la caisse</h2>
      {k && (
        <div className="totaux">
          {k.fond > 0 && <div><span>Fond de caisse</span><b>{fcfa(k.fond)}</b></div>}
          <div><span>Attendu</span><b>{fcfa(k.especes_attendues)}</b></div>
          <div><span>Compté</span><b>{fcfa(k.especes_comptees)}</b></div>
          <div className="final"><span>Écart</span><b className={k.ecart === 0 ? 'ok' : 'alerte'}>{k.ecart === 0 ? 'Caisse juste' : fcfa(k.ecart)}</b></div>
        </div>
      )}
      {!!k?.regularisations.length && (
        <ul className="liste serree">
          {k.regularisations.map(g => (
            <li key={g.id}><span className="nom"><b>{g.motif}</b><small>{moment(g.cree_le)} : {fcfa(g.comptees_avant)} remplacés par {fcfa(g.comptees_apres)}</small></span></li>
          ))}
        </ul>
      )}
      {k && !regulariser ? (
        <>
          <p className="note">Une clôture est définitive. Pour corriger une erreur, faites une régularisation : elle reste dans l'historique.</p>
          <button className="bouton secondaire sans-impression" onClick={() => setRegulariser(true)}>Régulariser</button>
        </>
      ) : (
        <form onSubmit={envoyer} className="sans-impression">
          {!k && (
            <>
              <label>Fond de caisse au début de la journée<input inputMode="numeric" value={fond} onChange={e => setFond(e.target.value)} placeholder="0" /></label>
              <p>Espèces attendues : <b>{fcfa(fondSaisi + r.especes_attendues_fin)}</b></p>
            </>
          )}
          <label>Espèces comptées dans la caisse<input name="comptees" inputMode="numeric" required /></label>
          {k && <label>Motif de la régularisation<input name="motif" required /></label>}
          {erreur && <p className="alerte" role="alert">{erreur}</p>}
          <button className="bouton" disabled={occupe}>{k ? 'Enregistrer la régularisation' : 'Clôturer définitivement'}</button>
          {k && <button type="button" className="bouton secondaire" onClick={() => setRegulariser(false)}>Fermer</button>}
        </form>
      )}
    </>
  )
}
