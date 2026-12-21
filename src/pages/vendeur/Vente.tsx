import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { enGrammes, enSaisie, fcfa, kg, montantLigne } from '../../lib/format'
import { remise } from '../../lib/reductions'
import Pesee from '../../components/Pesee'
import type { ModePaiement, Produit, Promotion, Vente as V } from '../../lib/types'

type Ligne = { id: string; saisie: string; declare: number | null }

export default function Vente() {
  const { id = 'nouvelle' } = useParams()
  const nouvelle = id === 'nouvelle'
  const aller = useNavigate()
  const produits = useChargement<Produit[]>(() => supabase.from('produits').select('*').order('nom'))
  const promotions = useChargement<Promotion[]>(() => supabase.from('promotions').select('*').eq('actif', true).order('nom'))
  const demande = useChargement<V | null>(
    () => nouvelle ? Promise.resolve({ data: null, error: null })
      : supabase.from('ventes').select('*, lignes_vente(*)').eq('id', id).single<V>(), id)

  const [lignes, setLignes] = useState<Ligne[]>([])
  const [mode, setMode] = useState<ModePaiement>('especes')
  const [recu, setRecu] = useState(true)
  const [reference, setReference] = useState('')
  const [promo, setPromo] = useState('')
  const [occupe, setOccupe] = useState(false)
  const [probleme, setProbleme] = useState('')

  useEffect(() => {
    if (demande.donnees) {
      setLignes(demande.donnees.lignes_vente.map(l => ({ id: l.produit_id, saisie: enSaisie(l.poids_g), declare: l.poids_declare_g })))
    }
  }, [demande.donnees])

  // Même identifiant tant que rien ne change : un renvoi après coupure n'enregistre pas la vente deux fois.
  const cle = useMemo(() => crypto.randomUUID(), [lignes, mode, recu, reference, promo])

  const liste = produits.donnees
  const detail = liste ? lignes.map(l => ({ ...l, produit: liste.find(p => p.id === l.id)!, grammes: enGrammes(l.saisie) || 0 })).filter(l => l.produit) : []
  const panier = detail.map(l => ({ produit_id: l.id, grammes: l.grammes, prix_kg: l.produit.prix_kg }))
  const brut = panier.reduce((s, l) => s + montantLigne(l.grammes, l.prix_kg), 0)
  const applicables = (promotions.donnees ?? []).filter(p => remise(p, panier) !== null)
  const choisie = applicables.find(p => p.id === promo)
  const reduction = choisie ? remise(choisie, panier)! : 0
  const traitee = demande.donnees && demande.donnees.statut !== 'a_valider'

  async function valider() {
    if (!detail.length || detail.some(l => l.grammes <= 0)) return setProbleme('Indiquez le poids de chaque produit.')
    setOccupe(true)
    setProbleme('')
    const { data, error } = await supabase.rpc('valider_vente', {
      p_vente: nouvelle ? null : id,
      p_lignes: detail.map(l => ({ produit_id: l.id, poids_g: l.grammes })),
      p_mode: mode, p_paye: recu, p_cle: cle,
      p_promotion: choisie?.id ?? null,
      p_reference: mode === 'orange_money' ? reference.trim() || null : null,
    })
    setOccupe(false)
    if (error) return setProbleme(error.message || 'La validation a échoué. Réessayez.')
    aller(`/facture/${(data as { jeton: string }).jeton}`, { replace: true })
  }

  async function rejeter() {
    if (!confirm('Rejeter cette demande ?')) return
    const { error } = await supabase.rpc('rejeter_demande', { p_vente: id })
    if (error) return setProbleme(error.message)
    aller('/vendeur', { replace: true })
  }

  const erreur = produits.erreur || demande.erreur || promotions.erreur
  return (
    <>
      <header className="entete"><h1>{nouvelle ? 'Nouvelle vente' : `Demande n° ${demande.donnees?.numero_attente ?? ''}`}</h1></header>
      <main>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {traitee ? <p>Cette demande a déjà été traitée.</p> : (
          <>
            {detail.map(l => (
              <Pesee key={l.id} nom={l.produit.nom} prixKg={l.produit.prix_kg} saisie={l.saisie} pas={100}
                note={l.declare ? `Déclaré par le client : ${kg(l.declare)}` : undefined}
                changer={saisie => setLignes(lignes.map(x => (x.id === l.id ? { ...x, saisie } : x)))}
                retirer={() => setLignes(lignes.filter(x => x.id !== l.id))} />
            ))}
            <label>Ajouter un produit
              <select value="" onChange={e => setLignes([...lignes, { id: e.target.value, saisie: '1', declare: null }])}>
                <option value="" disabled>Choisir</option>
                {liste?.filter(p => p.actif && !lignes.some(l => l.id === p.id)).map(p => (
                  <option key={p.id} value={p.id}>{p.nom}, {fcfa(p.prix_kg)} le kg ({kg(p.stock_g)} en stock)</option>
                ))}
              </select>
            </label>
            {!!detail.length && (
              <>
                {!!applicables.length && (
                  <label>Réduction
                    <select value={choisie?.id ?? ''} onChange={e => setPromo(e.target.value)}>
                      <option value="">Aucune</option>
                      {applicables.map(p => <option key={p.id} value={p.id}>{p.nom} : {fcfa(remise(p, panier)!)}</option>)}
                    </select>
                  </label>
                )}
                <fieldset>
                  <legend>Paiement</legend>
                  <label className="choix"><input type="radio" checked={mode === 'especes'} onChange={() => setMode('especes')} />Espèces</label>
                  <label className="choix"><input type="radio" checked={mode === 'orange_money'} onChange={() => setMode('orange_money')} />Orange Money</label>
                  <label className="choix"><input type="checkbox" checked={recu} onChange={e => setRecu(e.target.checked)} />L'argent est reçu</label>
                </fieldset>
                {mode === 'orange_money' && (
                  <label>Numéro de la transaction Orange Money<input value={reference} onChange={e => setReference(e.target.value)} /></label>
                )}
                <div className="totaux">
                  {reduction > 0 && <div><span>Réduction</span><b>− {fcfa(reduction)}</b></div>}
                  <div className="final"><span>À encaisser</span><b className="montant">{fcfa(brut - reduction)}</b></div>
                </div>
                {probleme && <p className="alerte" role="alert">{probleme}</p>}
                <button className="bouton" onClick={valider} disabled={occupe}>{occupe ? 'Validation…' : 'Valider la vente'}</button>
              </>
            )}
            {!nouvelle && demande.donnees && <button className="bouton secondaire" onClick={rejeter}>Rejeter la demande</button>}
            {probleme && !detail.length && <p className="alerte" role="alert">{probleme}</p>}
          </>
        )}
      </main>
    </>
  )
}
