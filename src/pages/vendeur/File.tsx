import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { aujourdhui, fcfa, heure, kg } from '../../lib/format'
import type { Vente } from '../../lib/types'

export default function File() {
  const moi = useAuth().profil!.id
  const attente = useChargement<Vente[]>(() =>
    supabase.from('ventes').select('*, lignes_vente(*)').eq('statut', 'a_valider')
      .gte('cree_le', new Date(Date.now() - 12 * 3600_000).toISOString()).order('cree_le').returns<Vente[]>())
  const miennes = useChargement<Vente[]>(() =>
    supabase.from('ventes').select('*').eq('vendeur_id', moi).eq('statut', 'validee').eq('jour', aujourdhui())
      .order('validee_le', { ascending: false }).returns<Vente[]>())
  useActualisation(attente.recharger, 8)

  return (
    <>
      <header className="entete"><h1>Ventes au comptoir</h1></header>
      <main>
        <Link className="bouton" to="/vendeur/vente/nouvelle">Nouvelle vente</Link>
        <h2>Demandes à valider</h2>
        {attente.erreur && <p className="alerte" role="alert">{attente.erreur}</p>}
        {attente.donnees?.length === 0 && <p>Aucune demande. Elles apparaissent ici quand un client scanne le QR code.</p>}
        {!!attente.donnees?.length && (
          <ul className="liste">
            {attente.donnees.map(v => (
              <li key={v.id}>
                <Link to={`/vendeur/vente/${v.id}`}>
                  <span className="nom">
                    <b>N° {v.numero_attente}, à {heure(v.cree_le)}</b>
                    <small>{v.lignes_vente.map(l => `${l.nom} ${kg(l.poids_g)}`).join(', ')}</small>
                  </span>
                  <span className="montant">{fcfa(v.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <h2>Mes ventes du jour</h2>
        {miennes.donnees?.length === 0 && <p>Aucune vente validée aujourd'hui.</p>}
        {!!miennes.donnees?.length && (
          <ul className="liste">
            {miennes.donnees.map(v => (
              <li key={v.id}>
                <Link to={`/facture/${v.jeton}`}>
                  <span className="nom"><b>{v.facture}</b><small>{heure(v.validee_le!)}</small></span>
                  <span className="montant">{fcfa(v.total)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
