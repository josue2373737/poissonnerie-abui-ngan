import { Link, useParams } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useChargement } from '../lib/useChargement'
import { useActualisation } from '../lib/useActualisation'
import { fcfa, heure, jour, kg, libelleMode, libellePaiement } from '../lib/format'
import { annoncer } from '../lib/annonce'
import Marque from '../components/Marque'
import { Chargement, Erreur } from '../components/Etats'
import type { Facture as F } from '../lib/types'

export default function Facture() {
  const { jeton = '' } = useParams()
  const { session } = useAuth()
  const { donnees, erreur, recharger } = useChargement<F | Record<string, never>>(async () => {
    const { data, error } = await supabase.rpc('consulter_vente', { p_jeton: jeton })
    return { data: error ? null : ((data ?? {}) as F), error }
  }, jeton)
  const f = donnees && 'statut' in donnees ? (donnees as F) : null
  useActualisation(recharger, 6, f?.statut === 'a_valider' || f?.paiement === 'verification')

  async function partager() {
    const texte = `Facture ${f!.facture}, ${fcfa(f!.total)} - Poissonnerie Abui ngan`
    if (navigator.share) await navigator.share({ title: texte, text: texte, url: location.href }).catch(() => {})
    else {
      await navigator.clipboard.writeText(location.href)
      annoncer('Lien de la facture copié.')
    }
  }

  const titre = !f ? 'Facture' : f.statut === 'a_valider' ? `Demande n° ${f.numero}` : f.facture ? `Facture ${f.facture}` : f.statut === 'expiree' ? 'Demande expirée' : 'Demande annulée'
  return (
    <div className="ecran">
      <header className="entete"><Marque /><h1>{titre}</h1></header>
      <main>
        <Erreur message={erreur} reessayer={recharger} />
        {!donnees && !erreur && <Chargement />}
        {donnees && !f && <p>Cette facture est introuvable. Vérifiez le lien.</p>}
        {f && (
          <>
            {f.statut === 'a_valider' && <p><b>Présentez vos produits au vendeur.</b> Cette page se met à jour dès qu'il valide.</p>}
            {f.statut === 'expiree' && <p className="alerte">Cette demande est trop ancienne. Faites-en une nouvelle auprès du vendeur.</p>}
            {f.statut === 'annulee' && <p className="alerte">{f.facture ? 'Cette vente a été annulée.' : 'Cette demande a été annulée. Parlez au vendeur.'}</p>}
            {f.facture && <p>Poissonnerie Abui ngan<br />6 79 64 69 07 / 6 58 81 51 01<br />{jour(f.date)} à {heure(f.date)}</p>}
            <div className="totaux">
              {f.lignes.map(l => (
                <div key={l.nom}><span>{l.nom}, {kg(l.poids_g)} à {fcfa(l.prix_kg)}</span><b>{fcfa(l.montant)}</b></div>
              ))}
              {f.remise > 0 && <div><span>Réduction</span><b>− {fcfa(f.remise)}</b></div>}
              {f.frais > 0 && <div><span>Livraison</span><b>{fcfa(f.frais)}</b></div>}
              <div className="final"><span>{f.statut === 'a_valider' || f.statut === 'expiree' ? 'Montant provisoire' : 'Total'}</span><b className="montant">{fcfa(f.total)}</b></div>
              {f.mode && f.paiement && <div><span>{libelleMode[f.mode]}</span><b className={f.paiement === 'paye' ? 'ok' : 'alerte'}>{libellePaiement[f.paiement]}</b></div>}
            </div>
            {f.statut === 'validee' && (
              <>
                <p>Merci et à bientôt.</p>
                <button className="bouton sans-impression" onClick={partager}>Partager la facture</button>
                <button className="bouton secondaire sans-impression" onClick={() => print()}>Imprimer ou enregistrer en PDF</button>
              </>
            )}
          </>
        )}
        {session
          ? <p className="sans-impression"><Link to="/vendeur">Retour aux ventes</Link></p>
          : f && f.statut !== 'a_valider' && <p className="sans-impression"><Link to="/comptoir">Déclarer un nouvel achat</Link></p>}
      </main>
    </div>
  )
}
