import { useRef, useState } from 'react'
import { useParams } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { annoncer } from '../../lib/annonce'
import { aujourdhui, enEntier, enGrammes, fcfa, jour, kg, libelleMouvement } from '../../lib/format'
import type { Fournisseur, Lot, Mouvement, Produit } from '../../lib/types'

type Panneau = 'arrivage' | 'sortie' | { lot: Lot } | null

export default function StockProduit() {
  const { id = '' } = useParams()
  const produit = useChargement<Produit>(() => supabase.from('produits').select('*, disponible_g').eq('id', id).single(), id)
  const lots = useChargement<Lot[]>(() =>
    supabase.from('lots').select('*, fournisseurs(nom)').eq('produit_id', id).gt('restant_g', 0)
      .order('date_arrivee').order('cree_le'), id)
  const mouvements = useChargement<Mouvement[]>(() =>
    supabase.from('mouvements_stock').select('*').eq('produit_id', id).order('cree_le', { ascending: false }).limit(20), id)
  const [panneau, setPanneau] = useState<Panneau>(null)

  function termine() {
    setPanneau(null)
    produit.recharger()
    lots.recharger()
    mouvements.recharger()
  }
  const erreur = produit.erreur || lots.erreur || mouvements.erreur

  return (
    <>
      <header className="entete"><h1>{produit.donnees?.nom ?? 'Stock'}</h1></header>
      <main>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        <div className="chiffre">En stock<span className="montant">{produit.donnees ? kg(produit.donnees.stock_g) : '…'}</span>
          {produit.donnees && produit.donnees.stock_g > produit.donnees.disponible_g && <small>Dont {kg(produit.donnees.stock_g - produit.donnees.disponible_g)} réservés par des commandes confirmées</small>}
        </div>

        {panneau === 'arrivage' ? <Arrivage produit={id} termine={termine} annuler={() => setPanneau(null)} />
          : panneau === 'sortie' ? <Sortie produit={id} termine={termine} annuler={() => setPanneau(null)} />
          : panneau ? <Correction key={panneau.lot.id} lot={panneau.lot} termine={termine} annuler={() => setPanneau(null)} />
          : (
            <>
              <button className="bouton" onClick={() => setPanneau('arrivage')}>Ajouter un arrivage</button>
              <button className="bouton secondaire" onClick={() => setPanneau('sortie')}>Sortir du stock</button>
            </>
          )}

        <h2>Lots, le plus ancien d'abord</h2>
        {lots.donnees?.length === 0 && <p>Aucun lot en stock.</p>}
        {!!lots.donnees?.length && (
          <ul className="liste">
            {lots.donnees.map(l => (
              <li key={l.id}>
                <span className="nom">
                  <b>Arrivé le {jour(l.date_arrivee)}</b>
                  <small>Reste {kg(l.restant_g)} sur {kg(l.initial_g)}</small>
                  <small>Acheté {fcfa(l.cout_kg)} le kg{l.fournisseurs && ` chez ${l.fournisseurs.nom}`}</small>
                  {l.observation && <small>{l.observation}</small>}
                </span>
                <button className="lien" onClick={() => { setPanneau({ lot: l }); scrollTo(0, 0) }}>Corriger</button>
              </li>
            ))}
          </ul>
        )}

        {!!mouvements.donnees?.length && (
          <>
            <h2>Derniers mouvements</h2>
            <ul className="liste">
              {mouvements.donnees.map(m => (
                <li key={m.id}>
                  <span className="nom">
                    <b>{libelleMouvement[m.type]}</b>
                    <small>{jour(m.cree_le)}{m.motif && `, ${m.motif}`}</small>
                  </span>
                  <span className="montant">{m.quantite_g > 0 ? '+' : '−'} {kg(Math.abs(m.quantite_g))}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>
    </>
  )
}

type Actions = { termine: () => void; annuler: () => void }

function Pied({ occupe, erreur, libelle, annuler }: { occupe: boolean; erreur: string; libelle: string; annuler: () => void }) {
  return (
    <>
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      <button className="bouton" disabled={occupe}>{occupe ? 'Enregistrement…' : libelle}</button>
      <button className="bouton secondaire" type="button" onClick={annuler}>Annuler</button>
    </>
  )
}

function Arrivage({ produit, termine, annuler }: Actions & { produit: string }) {
  const fournisseurs = useChargement<Fournisseur[]>(() => supabase.from('fournisseurs').select('*').order('nom'))
  // Même identifiant tant que le formulaire est ouvert : un renvoi après coupure n'ajoute pas un second lot.
  const cle = useRef(crypto.randomUUID())
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const poids = enGrammes(String(champs.get('poids')))
    const cout = enEntier(String(champs.get('cout')))
    if (!(poids > 0)) throw new Error('Indiquez le poids reçu.')
    if (!(cout >= 0)) throw new Error("Indiquez le prix d'achat total.")
    const { error } = await supabase.rpc('enregistrer_arrivage', {
      p_produit: produit, p_poids_g: poids, p_cout_total: cout, p_cle: cle.current,
      p_fournisseur: champs.get('fournisseur') || null,
      p_date: champs.get('date'),
      p_observation: String(champs.get('observation')).trim() || null,
    })
    if (error) throw error
    annoncer('Arrivage enregistré.')
    termine()
  })
  return (
    <form onSubmit={envoyer}>
      <label>Poids reçu, en kg<input name="poids" inputMode="decimal" required /></label>
      <label>Prix d'achat total, en FCFA<input name="cout" inputMode="numeric" required /></label>
      <label>Date d'arrivée<input name="date" type="date" defaultValue={aujourdhui()} max={aujourdhui()} required /></label>
      <label>Fournisseur
        <select name="fournisseur"><option value="">Non précisé</option>
          {fournisseurs.donnees?.map(f => <option key={f.id} value={f.id}>{f.nom}</option>)}
        </select>
      </label>
      <label>État ou remarque<input name="observation" /></label>
      <Pied occupe={occupe} erreur={erreur} libelle="Enregistrer l'arrivage" annuler={annuler} />
    </form>
  )
}

function Sortie({ produit, termine, annuler }: Actions & { produit: string }) {
  const cle = useRef(crypto.randomUUID())
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const poids = enGrammes(String(champs.get('poids')))
    if (!(poids > 0)) throw new Error('Indiquez le poids à sortir.')
    const { error } = await supabase.rpc('sortir_stock', {
      p_produit: produit, p_poids_g: poids, p_type: champs.get('type'), p_motif: champs.get('motif'), p_cle: cle.current,
    })
    if (error) throw error
    termine()
  })
  return (
    <form onSubmit={envoyer}>
      <label>Raison
        <select name="type">
          <option value="perte">Perte</option>
          <option value="deterioration">Produit détérioré</option>
          <option value="prelevement">Prélèvement interne</option>
        </select>
      </label>
      <label>Poids, en kg<input name="poids" inputMode="decimal" required /></label>
      <label>Explication<input name="motif" required /></label>
      <Pied occupe={occupe} erreur={erreur} libelle="Sortir du stock" annuler={annuler} />
    </form>
  )
}

function Correction({ lot, termine, annuler }: Actions & { lot: Lot }) {
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const reste = enGrammes(String(champs.get('reste')))
    if (!(reste >= 0)) throw new Error('Indiquez le poids réellement présent.')
    const { error } = await supabase.rpc('corriger_lot', { p_lot: lot.id, p_restant_g: reste, p_motif: champs.get('motif') })
    if (error) throw error
    termine()
  })
  return (
    <form onSubmit={envoyer}>
      <p>Lot arrivé le {jour(lot.date_arrivee)}, {kg(lot.restant_g)} enregistrés.</p>
      <label>Poids réellement présent, en kg<input name="reste" inputMode="decimal" required /></label>
      <label>Pourquoi cette correction<input name="motif" required /></label>
      <Pied occupe={occupe} erreur={erreur} libelle="Corriger le lot" annuler={annuler} />
    </form>
  )
}
