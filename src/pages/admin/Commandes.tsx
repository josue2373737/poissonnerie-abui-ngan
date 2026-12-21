import { useState } from 'react'
import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useActualisation } from '../../lib/useActualisation'
import { useEnvoi } from '../../lib/useEnvoi'
import { enGrammes, enSaisie, fcfa, jour, heure, kg, libelleMode, libellePaiement, libelleStatut } from '../../lib/format'
import Pesee from '../../components/Pesee'
import type { Commande, Profil, StatutCommande } from '../../lib/types'

const vues: { nom: string; statuts: StatutCommande[] }[] = [
  { nom: 'À traiter', statuts: ['nouvelle', 'attente', 'confirmee', 'preparation', 'prete'] },
  { nom: 'En livraison', statuts: ['livraison'] },
  { nom: 'Terminées', statuts: ['livree', 'annulee'] },
]

export default function Commandes() {
  const [vue, setVue] = useState(0)
  const { donnees, erreur, recharger } = useChargement<Commande[]>(() =>
    supabase.from('commandes').select('*, lignes_commande(*), ventes(jeton, paiements(*))')
      .in('statut', vues[vue].statuts).order('cree_le', { ascending: false }).limit(50).returns<Commande[]>(), String(vue))
  const livreurs = useChargement<Profil[]>(() => supabase.from('profils').select('*').eq('role', 'livreur').eq('actif', true))
  useActualisation(recharger, 20)

  return (
    <>
      <header className="entete"><h1>Commandes</h1></header>
      <main>
        <div className="filtres">
          {vues.map((v, i) => <button key={v.nom} className={i === vue ? 'actif' : ''} onClick={() => setVue(i)}>{v.nom}</button>)}
        </div>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {donnees?.length === 0 && <p>Aucune commande ici.</p>}
        <div className="grille">
          {donnees?.map(c => <Carte key={c.id} c={c} livreurs={livreurs.donnees ?? []} recharger={recharger} />)}
        </div>
      </main>
    </>
  )
}

function Carte({ c, livreurs, recharger }: { c: Commande; livreurs: Profil[]; recharger: () => void }) {
  const [panneau, setPanneau] = useState<'pesee' | 'annulation' | ''>('')
  const [livreur, setLivreur] = useState(c.livreur_id ?? '')
  const [occupe, setOccupe] = useState(false)
  const [probleme, setProbleme] = useState('')

  async function appeler(fonction: string, args: Record<string, unknown>) {
    setOccupe(true)
    const { error } = await supabase.rpc(fonction, args)
    setOccupe(false)
    setProbleme(error?.message ?? '')
    if (!error) { setPanneau(''); recharger() }
  }
  const etape = (p_statut: StatutCommande) => appeler('avancer_commande', { p_commande: c.id, p_statut })
  const paiement = c.ventes?.paiements
  const total = c.total
  const bouton = (libelle: string, action: () => void, secondaire = false) => (
    <button className={secondaire ? 'bouton secondaire' : 'bouton'} disabled={occupe} onClick={action}>{libelle}</button>
  )

  return (
    <div className="totaux">
      <div><b>{c.numero}, {libelleStatut[c.statut]}</b></div>
      <p className="note">{jour(c.cree_le)} à {heure(c.cree_le)}</p>
      <p><b>{c.client_nom}</b>, <a href={`tel:+237${c.telephone}`}>{c.telephone}</a><br />{c.adresse}</p>
      {c.note && <p className="note">Remarque : {c.note}</p>}
      <p>{c.lignes_commande.map(l => `${l.nom} ${kg(l.poids_g)}`).join(', ')}</p>
      <div className="final"><span>{c.ventes ? 'Total pesé' : 'Total provisoire'}</span><b className="montant">{fcfa(total)}</b></div>
      <div><span>{libelleMode[c.mode]}</span><b>{libellePaiement[paiement?.statut ?? 'en_attente']}</b></div>
      {c.motif_annulation && <p className="note">Motif : {c.motif_annulation}</p>}
      {probleme && <p className="alerte" role="alert">{probleme}</p>}

      {panneau === 'pesee' ? <Preparation c={c} fermer={() => { setPanneau(''); recharger() }} />
        : panneau === 'annulation' ? <Annulation id={c.id} fermer={() => { setPanneau(''); recharger() }} />
        : (
          <div className="actions">
            {c.statut === 'nouvelle' && bouton('Mettre en attente', () => etape('attente'), true)}
            {(c.statut === 'nouvelle' || c.statut === 'attente') && bouton('Confirmer la commande', () => etape('confirmee'))}
            {c.statut === 'confirmee' && bouton('Commencer la préparation', () => etape('preparation'), true)}
            {(c.statut === 'confirmee' || c.statut === 'preparation') && bouton('Peser et préparer', () => setPanneau('pesee'))}
            {(c.statut === 'prete' || c.statut === 'livraison') && (
              <>
                <label>Livreur
                  <select value={livreur} onChange={e => setLivreur(e.target.value)}>
                    <option value="">Moi-même</option>
                    {livreurs.map(l => <option key={l.id} value={l.id}>{l.nom || l.email}</option>)}
                  </select>
                </label>
                {bouton(c.statut === 'prete' ? 'Envoyer en livraison' : 'Changer de livreur', () => appeler('envoyer_en_livraison', { p_commande: c.id, p_livreur: livreur || null }), c.statut === 'livraison')}
              </>
            )}
            {c.statut === 'livraison' && (
              <>
                {bouton('Livrée et payée', () => appeler('confirmer_livraison', { p_commande: c.id, p_encaisse: true }))}
                {bouton('Livrée, pas encore payée', () => appeler('confirmer_livraison', { p_commande: c.id, p_encaisse: false }), true)}
              </>
            )}
            {paiement && ['en_attente', 'verification'].includes(paiement.statut) && c.statut !== 'annulee' &&
              bouton('Confirmer le paiement reçu', () => { if (confirm(`Confirmer que ${fcfa(total)} ont bien été reçus ?`)) appeler('confirmer_paiement', { p_vente: c.vente_id }) }, true)}
            {c.ventes && <Link to={`/facture/${c.ventes.jeton}`}>Voir la facture</Link>}
            {c.statut !== 'annulee' && <button className="lien" onClick={() => setPanneau('annulation')}>Annuler la commande</button>}
          </div>
        )}
    </div>
  )
}

function Preparation({ c, fermer }: { c: Commande; fermer: () => void }) {
  const [saisies, setSaisies] = useState(c.lignes_commande.map(l => ({ ...l, saisie: enSaisie(l.poids_g) })))
  const { envoyer, occupe, erreur } = useEnvoi(async () => {
    if (!saisies.length || saisies.some(l => !(enGrammes(l.saisie) > 0))) throw new Error('Indiquez le poids pesé de chaque produit.')
    const { error } = await supabase.rpc('preparer_commande', {
      p_commande: c.id, p_lignes: saisies.map(l => ({ produit_id: l.produit_id, poids_g: enGrammes(l.saisie) })),
    })
    if (error) throw error
    fermer()
  })
  return (
    <form onSubmit={envoyer}>
      {saisies.map(l => (
        <Pesee key={l.produit_id} nom={l.nom} prixKg={l.prix_kg} saisie={l.saisie} pas={100} note={`Commandé : ${kg(l.poids_g)}`}
          changer={saisie => setSaisies(saisies.map(x => (x.produit_id === l.produit_id ? { ...x, saisie } : x)))}
          retirer={() => setSaisies(saisies.filter(x => x.produit_id !== l.produit_id))} />
      ))}
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      <button className="bouton" disabled={occupe}>Valider le poids</button>
      <button className="bouton secondaire" type="button" onClick={fermer}>Fermer</button>
    </form>
  )
}

function Annulation({ id, fermer }: { id: string; fermer: () => void }) {
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const { error } = await supabase.rpc('annuler_commande', { p_commande: id, p_motif: champs.get('motif') })
    if (error) throw error
    fermer()
  })
  return (
    <form onSubmit={envoyer}>
      <label>Motif de l'annulation<input name="motif" required /></label>
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      <button className="bouton" disabled={occupe}>Annuler cette commande</button>
      <button className="bouton secondaire" type="button" onClick={fermer}>Garder la commande</button>
    </form>
  )
}
