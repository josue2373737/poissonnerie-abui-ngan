import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { annoncer } from '../../lib/annonce'
import { enGrammes, enSaisie, fcfa, kg, libelleMode, montantLigne } from '../../lib/format'
import { remise } from '../../lib/reductions'
import Balance from '../../components/Balance'
import { Erreur } from '../../components/Etats'
import type { ModePaiement, Produit, Promotion, Vente as V } from '../../lib/types'

type Ligne = { id: string; saisie: string; declare: number | null }

export default function Vente() {
  const { id = 'nouvelle' } = useParams()
  const nouvelle = id === 'nouvelle'
  const aller = useNavigate()
  const produits = useChargement<Produit[]>(() => supabase.from('produits').select('*, disponible_g').order('nom'))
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
  // Deux gestes pour encaisser : un récapitulatif, puis la confirmation.
  const [verification, setVerification] = useState(false)

  useEffect(() => {
    if (demande.donnees) {
      setLignes(demande.donnees.lignes_vente.map(l => ({ id: l.produit_id, saisie: enSaisie(l.poids_g), declare: l.poids_declare_g })))
    }
  }, [demande.donnees])

  // Même identifiant tant que rien ne change : un renvoi après coupure n'enregistre pas la vente deux fois.
  const cle = useMemo(() => crypto.randomUUID(), [lignes, mode, recu, reference, promo])
  useEffect(() => setVerification(false), [cle])

  const liste = produits.donnees
  const detail = liste ? lignes.map(l => ({ ...l, produit: liste.find(p => p.id === l.id)!, grammes: enGrammes(l.saisie) || 0 })).filter(l => l.produit) : []
  const panier = detail.map(l => ({ produit_id: l.id, grammes: l.grammes, prix_kg: l.produit.prix_kg }))
  const brut = panier.reduce((s, l) => s + montantLigne(l.grammes, l.prix_kg), 0)
  const applicables = (promotions.donnees ?? []).filter(p => remise(p, panier) !== null)
  const choisie = applicables.find(p => p.id === promo)
  const reduction = choisie ? remise(choisie, panier)! : 0
  const traitee = demande.donnees && demande.donnees.statut !== 'a_valider'

  function verifier() {
    if (!detail.length || detail.some(l => l.grammes < 50)) return setProbleme('Indiquez le poids de chaque produit.')
    setProbleme('')
    setVerification(true)
  }

  async function valider() {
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
    if (error) {
      setVerification(false)
      return setProbleme(error.message || 'La validation a échoué. Réessayez.')
    }
    annoncer('Vente enregistrée.')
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
        <Erreur message={erreur} reessayer={() => { produits.recharger(); demande.recharger(); promotions.recharger() }} />
        {traitee ? <p>Cette demande a déjà été traitée.</p> : verification ? (
          <div className="recapitulatif">
            <div className="totaux">
              {detail.map(l => <div key={l.id}><span>{l.produit.nom}, {kg(l.grammes)}</span><b>{fcfa(montantLigne(l.grammes, l.produit.prix_kg))}</b></div>)}
              {reduction > 0 && <div><span>Réduction</span><b>− {fcfa(reduction)}</b></div>}
              <div className="final"><span>{recu ? 'Reçu' : 'À recevoir'}, {libelleMode[mode]}</span><b className="montant">{fcfa(brut - reduction)}</b></div>
            </div>
            <button className="bouton" onClick={valider} disabled={occupe}>{occupe ? 'Validation…' : 'Confirmer la vente'}</button>
            <button className="bouton secondaire" onClick={() => setVerification(false)} disabled={occupe}>Modifier</button>
          </div>
        ) : (
          <>
            {detail.map(l => (
              <Balance key={l.id} nom={l.produit.nom} prixKg={l.produit.prix_kg} saisie={l.saisie} pas={100}
                note={l.declare ? `Déclaré par le client : ${kg(l.declare)}` : undefined}
                changer={saisie => setLignes(lignes.map(x => (x.id === l.id ? { ...x, saisie } : x)))}
                retirer={() => setLignes(lignes.filter(x => x.id !== l.id))} />
            ))}
            {!!liste?.some(p => p.actif && !lignes.some(l => l.id === p.id)) && (
              <>
                <h2>{detail.length ? 'Ajouter un produit' : 'Choisir un produit'}</h2>
                <div className="tuiles serrees">
                  {liste.filter(p => p.actif && !lignes.some(l => l.id === p.id)).map(p => (
                    <button key={p.id} disabled={p.disponible_g <= 0} onClick={() => setLignes([...lignes, { id: p.id, saisie: '1', declare: null }])}>
                      <b>{p.nom}</b>
                      <span>{fcfa(p.prix_kg)} le kg</span>
                      <small>{p.disponible_g > 0 ? `${kg(p.disponible_g)} disponibles` : 'Rien de disponible'}</small>
                    </button>
                  ))}
                </div>
              </>
            )}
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
                  <div className="segments">
                    <label><input type="radio" checked={mode === 'especes'} onChange={() => setMode('especes')} />Espèces</label>
                    <label><input type="radio" checked={mode === 'orange_money'} onChange={() => setMode('orange_money')} />Orange Money</label>
                  </div>
                  <label className="choix"><input type="checkbox" checked={recu} onChange={e => setRecu(e.target.checked)} />L'argent est reçu</label>
                </fieldset>
                {mode === 'orange_money' && (
                  <label>Numéro de la transaction Orange Money<input value={reference} onChange={e => setReference(e.target.value)} /></label>
                )}
              </>
            )}
            {probleme && <p className="alerte" role="alert">{probleme}</p>}
            {!!detail.length && (
              <div className="collant">
                <div className="totaux"><div className="final"><span>À encaisser</span><b className="montant">{fcfa(brut - reduction)}</b></div></div>
                <button className="bouton" onClick={verifier}>Vérifier la vente</button>
              </div>
            )}
            {!nouvelle && demande.donnees && <button className="lien" onClick={rejeter}>Rejeter la demande</button>}
          </>
        )}
      </main>
    </>
  )
}
