import { useNavigate, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { useChargement } from '../lib/useChargement'
import { useActualisation } from '../lib/useActualisation'
import { enSaisie, fcfa, jour, kg, libelleMode, libellePaiement, libelleStatut } from '../lib/format'
import { retenirCommande, usePanier } from '../lib/panier'
import BarreClient from '../components/BarreClient'
import type { SuiviCommande } from '../lib/types'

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

  function recommander() {
    changer(c!.lignes.map(l => ({ id: l.produit_id, saisie: enSaisie(l.poids_g) })))
    aller('/panier')
  }

  return (
    <div className="ecran">
      <header className="entete"><h1>{c ? `Commande ${c.numero}` : 'Commande'}</h1></header>
      <main>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {donnees && !c && <p>Cette commande est introuvable.</p>}
        {c && (
          <>
            <div className="chiffre">{jour(c.date)}<span className="montant">{libelleStatut[c.statut]}</span></div>
            <div className="totaux">
              {c.lignes.map(l => <div key={l.produit_id}><span>{l.nom}, {kg(l.poids_g)}</span><b>{fcfa(l.montant)}</b></div>)}
              <div><span>Livraison</span><b>{fcfa(c.frais)}</b></div>
              <div className="final"><span>{c.pesee ? 'Total' : 'Total provisoire'}</span><b className="montant">{fcfa(c.total)}</b></div>
              <div><span>{libelleMode[c.mode]}</span><b className={c.paiement === 'paye' ? 'ok' : ''}>{libellePaiement[c.paiement ?? 'en_attente']}</b></div>
            </div>
            <p className="note">Gardez cette page : son lien permet de suivre la commande.</p>
            <button className="bouton secondaire" onClick={() => { retenirCommande(jeton); recommander() }}>Commander à nouveau</button>
          </>
        )}
      </main>
      <BarreClient />
    </div>
  )
}
