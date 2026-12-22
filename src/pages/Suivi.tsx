import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { useActualisation } from '../lib/useActualisation'
import { annoncer } from '../lib/annonce'
import { enSaisie, fcfa, jour, kg, libelleMode, libellePaiement, libelleStatut } from '../lib/format'
import { retenirCommande, usePanier } from '../lib/panier'
import EnteteClient from '../components/EnteteClient'
import { Chargement, Erreur } from '../components/Etats'
import type { StatutCommande, SuiviCommande } from '../lib/types'

const etapes = ['Commande reçue', 'Confirmée', 'Pesée et prête', 'En livraison', 'Livrée']
const avancement: Record<StatutCommande, number> = { nouvelle: 0, attente: 0, confirmee: 1, preparation: 1, prete: 2, livraison: 3, livree: 4, annulee: -1 }

export default function Suivi() {
  const { jeton = '' } = useParams()
  const aller = useNavigate()
  const { changer } = usePanier()
  const { donnees, erreur, recharger } = useChargement<SuiviCommande | Record<string, never>>(async () => {
    const { data, error } = await supabase.rpc('consulter_commande', { p_jeton: jeton })
    return { data: error ? null : ((data ?? {}) as SuiviCommande), error }
  }, jeton)
  const c = donnees && 'statut' in donnees ? (donnees as SuiviCommande) : null
  useActualisation(recharger, 15, !!c && c.statut !== 'livree' && c.statut !== 'annulee')
  const [occupe, setOccupe] = useState(false)
  const [probleme, setProbleme] = useState('')

  async function repondre(p_accepte: boolean) {
    setOccupe(true)
    const { error } = await supabase.rpc('repondre_ecart', { p_jeton: jeton, p_accepte })
    setOccupe(false)
    setProbleme(error?.message ?? '')
    if (!error) annoncer(p_accepte ? 'Merci, nouveau montant accepté.' : 'Réponse envoyée.')
    recharger()
  }

  function recommander() {
    retenirCommande(jeton)
    changer(c!.lignes.map(l => ({ id: l.produit_id, saisie: enSaisie(l.poids_g) })))
    aller('/panier')
  }

  return (
    <div className="ecran">
      <EnteteClient />
      <main>
        <h1>{c ? `Commande ${c.numero}` : 'Commande'}</h1>
        <Erreur message={erreur} reessayer={recharger} />
        {!donnees && !erreur && <Chargement />}
        {donnees && !c && <p>Cette commande est introuvable. Vérifiez le lien.</p>}
        {c && (
          <>
            <p className="etat-commande"><b>{libelleStatut[c.statut]}</b> <span>Passée le {jour(c.date)}</span></p>

            {c.accord === 'requis' && (
              <section className="accord" aria-live="polite">
                <h2>Le montant a changé à la pesée</h2>
                <dl>
                  <div><dt>Commandé</dt><dd>{fcfa(c.total_initial)}</dd></div>
                  <div><dt>Après la pesée</dt><dd className="montant">{fcfa(c.total)}</dd></div>
                </dl>
                <p>Vérifiez les poids ci-dessous. La livraison partira après votre réponse.</p>
                {probleme && <p className="alerte" role="alert">{probleme}</p>}
                <button className="bouton" disabled={occupe} onClick={() => repondre(true)}>J'accepte {fcfa(c.total)}</button>
                <button className="bouton secondaire" disabled={occupe} onClick={() => repondre(false)}>Je refuse ce montant</button>
              </section>
            )}
            {c.accord === 'refuse' && <p className="alerte">Vous avez refusé le nouveau montant. La poissonnerie vous appelle pour convenir de la suite.</p>}
            {c.echec && <p className="alerte">La livraison n'a pas pu aboutir. La poissonnerie vous rappelle pour la reprogrammer.</p>}

            {c.statut !== 'annulee' && (
              <ol className="suivi">
                {etapes.map((nom, i) => (
                  <li key={nom} className={i < avancement[c.statut] ? 'fait' : i === avancement[c.statut] ? 'courant' : ''} aria-current={i === avancement[c.statut] ? 'step' : undefined}>{nom}</li>
                ))}
              </ol>
            )}

            <div className="totaux">
              {c.lignes.map(l => <div key={l.produit_id}><span>{l.nom}, {kg(l.poids_g)}</span><b>{fcfa(l.montant)}</b></div>)}
              <div><span>Livraison</span><b>{fcfa(c.frais)}</b></div>
              <div className="final"><span>{c.pesee ? 'Total' : 'Total provisoire'}</span><b className="montant">{fcfa(c.total)}</b></div>
              <div><span>{libelleMode[c.mode]}</span><b className={c.paiement === 'paye' ? 'ok' : ''}>{libellePaiement[c.paiement ?? 'en_attente']}</b></div>
            </div>
            <p className="note">Gardez cette page : son lien permet de suivre la commande.</p>
            <button className="bouton secondaire" onClick={recommander}>Commander à nouveau</button>
          </>
        )}
      </main>
    </div>
  )
}
