import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { annoncer } from '../../lib/annonce'
import { fcfa, kg, libelleMode, libellePaiement, libelleStatut, moment } from '../../lib/format'
import Preparation from '../../components/Preparation'
import { ActionsPaiement, Annulation, Historique } from '../../components/Paiement'
import { Chargement, Erreur } from '../../components/Etats'
import type { Commande, Profil, StatutCommande } from '../../lib/types'

const vues: { nom: string; statuts: StatutCommande[] }[] = [
  { nom: 'À traiter', statuts: ['nouvelle', 'attente', 'confirmee', 'preparation'] },
  { nom: 'Prêtes', statuts: ['prete'] },
  { nom: 'En route', statuts: ['livraison'] },
  { nom: 'Terminées', statuts: ['livree', 'annulee'] },
]

export default function Commandes() {
  const [params, setParams] = useSearchParams()
  const vue = Math.min(Number(params.get('vue')) || 0, vues.length - 1)
  const { donnees, erreur, recharger } = useChargement<Commande[]>(() =>
    supabase.from('commandes').select('*, lignes_commande(*), ventes(jeton, paiements(*))')
      .in('statut', vues[vue].statuts).order('cree_le', { ascending: vue < 3 }).limit(50).returns<Commande[]>(), String(vue))
  const livreurs = useChargement<Profil[]>(() => supabase.from('profils').select('*').eq('role', 'livreur').eq('actif', true))
  useActualisation(recharger, 20)

  return (
    <>
      <header className="entete"><h1>Commandes</h1></header>
      <main>
        <div className="onglets">
          {vues.map((v, i) => <button key={v.nom} aria-pressed={i === vue} onClick={() => setParams(i ? { vue: String(i) } : {}, { replace: true })}>{v.nom}</button>)}
        </div>
        <Erreur message={erreur} reessayer={recharger} />
        {!donnees && !erreur && <Chargement />}
        {donnees?.length === 0 && <p>Aucune commande ici.</p>}
        <div className="grille">
          {donnees?.map(c => <Carte key={c.id} c={c} livreurs={livreurs.donnees ?? []} recharger={recharger} />)}
        </div>
      </main>
    </>
  )
}

function Carte({ c, livreurs, recharger }: { c: Commande; livreurs: Profil[]; recharger: () => void }) {
  const [panneau, setPanneau] = useState<'pesee' | 'annulation' | 'echec' | ''>('')
  const [livreur, setLivreur] = useState(c.livreur_id ?? '')
  const [motif, setMotif] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [probleme, setProbleme] = useState('')

  async function appeler(fonction: string, args: Record<string, unknown>, succes: string) {
    setOccupe(true)
    const { error } = await supabase.rpc(fonction, { p_commande: c.id, ...args })
    setOccupe(false)
    setProbleme(error?.message ?? '')
    if (!error) { setPanneau(''); annoncer(succes); recharger() }
  }
  const etape = (p_statut: StatutCommande, succes: string) => appeler('avancer_commande', { p_statut }, succes)
  const fermer = () => { setPanneau(''); recharger() }
  const paiement = c.ventes?.paiements
  const bloquee = c.accord === 'requis' || c.accord === 'refuse'
  const bouton = (libelle: string, action: () => void, secondaire = false) => (
    <button className={secondaire ? 'bouton secondaire' : 'bouton'} disabled={occupe} onClick={action}>{libelle}</button>
  )

  return (
    <article className="bloc">
      <div className="bloc-tete"><b>{c.numero}, {c.client_nom}</b><span className="montant">{fcfa(c.total)}</span></div>
      <p className="note">{libelleStatut[c.statut]}, {moment(c.cree_le)}</p>
      <p>{c.lignes_commande.map(l => `${l.nom} ${kg(l.poids_g)}`).join(', ')}</p>
      {c.note && <p className="note">Consigne : {c.note}</p>}
      {paiement && <p className={paiement.statut === 'paye' ? 'ok' : 'note'}>{libelleMode[paiement.mode]} : {libellePaiement[paiement.statut]}</p>}
      {c.accord === 'accepte' && <p className="note">Nouveau montant accepté ({c.accord_par === 'client' ? 'par le client' : 'noté par vous'}).</p>}
      {c.echec_motif && <p className="alerte">Livraison impossible : {c.echec_motif}</p>}
      {c.motif_annulation && <p className="note">Motif : {c.motif_annulation}</p>}
      {probleme && <p className="alerte" role="alert">{probleme}</p>}

      {panneau === 'pesee' ? <Preparation id={c.id} lignes={c.lignes_commande} fermer={() => setPanneau('')} fait={fermer} />
        : panneau === 'annulation' ? <Annulation type="commande" id={c.id} avecMarchandise={!!c.vente_id} fermer={() => setPanneau('')} fait={fermer} />
        : panneau === 'echec' ? (
          <form onSubmit={e => { e.preventDefault(); appeler('signaler_echec_livraison', { p_motif: motif }, 'Échec noté.') }}>
            <label>Pourquoi la livraison n'a pas pu se faire<input value={motif} onChange={e => setMotif(e.target.value)} required /></label>
            <button className="bouton danger" disabled={occupe}>Noter l'échec</button>
            <button type="button" className="bouton secondaire" onClick={() => setPanneau('')}>Fermer</button>
          </form>
        ) : (
          <div className="actions">
            {(c.statut === 'nouvelle' || c.statut === 'attente') && bouton('Confirmer la commande', () => etape('confirmee', 'Commande confirmée, stock réservé.'))}
            {c.statut === 'nouvelle' && bouton('Mettre en attente', () => etape('attente', 'Commande mise en attente.'), true)}
            {(c.statut === 'confirmee' || c.statut === 'preparation') && bouton('Peser', () => setPanneau('pesee'))}
            {c.statut === 'confirmee' && bouton('Commencer la préparation', () => etape('preparation', 'Préparation commencée.'), true)}

            {c.statut === 'prete' && bloquee && (
              <div className="bloc attention">
                <p><b>{c.accord === 'refuse' ? 'Le client a refusé' : 'Accord du client attendu'}</b> : {fcfa(c.total_initial + c.frais)} commandés, {fcfa(c.total)} après pesée. Appelez-le.</p>
                {bouton('Il accepte au téléphone', () => appeler('enregistrer_accord', { p_accepte: true }, 'Accord noté.'))}
                {c.accord === 'requis' && bouton('Il refuse', () => appeler('enregistrer_accord', { p_accepte: false }, 'Refus noté.'), true)}
                {paiement?.statut !== 'paye' && bouton('Peser à nouveau', () => appeler('refaire_pesee', {}, 'La commande est à peser à nouveau.'), true)}
              </div>
            )}
            {(c.statut === 'prete' || c.statut === 'livraison') && !bloquee && (
              <>
                <label>Livreur
                  <select value={livreur} onChange={e => setLivreur(e.target.value)}>
                    <option value="">Moi-même</option>
                    {livreurs.map(l => <option key={l.id} value={l.id}>{l.nom || l.email}</option>)}
                  </select>
                </label>
                {c.statut === 'prete' && c.affectee_le && livreur === (c.livreur_id ?? '')
                  ? <p className="ok">Affectée, en attente du départ.</p>
                  : c.statut === 'prete' && livreur && bouton('Affecter au livreur', () => appeler('affecter_livreur', { p_livreur: livreur }, 'Livraison affectée.'))}
                {c.statut === 'prete' && bouton('Parti en livraison', () => appeler('envoyer_en_livraison', { p_livreur: livreur || null }, 'Commande en route.'), !!livreur)}
                {c.statut === 'livraison' && bouton('Changer de livreur', () => appeler('envoyer_en_livraison', { p_livreur: livreur || null }, 'Livreur changé.'), true)}
              </>
            )}
            {c.statut === 'livraison' && (
              <>
                {(['especes', 'orange_money'] as const).map(m => (
                  <button key={m} className={m === c.mode ? 'bouton' : 'bouton secondaire'} disabled={occupe}
                    onClick={() => { if (confirm(`Confirmer : livrée, et ${fcfa(c.total)} reçus en ${libelleMode[m]} ?`)) appeler('confirmer_livraison', { p_encaisse: true, p_mode: m }, 'Livraison et paiement enregistrés.') }}>
                    Livrée, payée en {libelleMode[m]}
                  </button>
                ))}
                {bouton('Livrée, pas encore payée', () => appeler('confirmer_livraison', { p_encaisse: false }, 'Livraison enregistrée.'), true)}
                <button className="lien" onClick={() => setPanneau('echec')}>Livraison impossible</button>
              </>
            )}
            {paiement && c.vente_id && c.statut !== 'annulee' && !bloquee && <ActionsPaiement vente={c.vente_id} montant={c.total} paiement={paiement} fait={recharger} />}
          </div>
        )}

      <details>
        <summary>Client et détails</summary>
        <p><a href={`tel:+237${c.telephone}`}>{c.telephone}</a><br />{c.adresse}</p>
        {c.vente_id && <Historique vente={c.vente_id} />}
        {c.ventes && <p><Link to={`/facture/${c.ventes.jeton}`}>Voir la facture</Link></p>}
        {c.statut !== 'annulee' && <button className="lien" onClick={() => setPanneau('annulation')}>Annuler la commande</button>}
      </details>
    </article>
  )
}
