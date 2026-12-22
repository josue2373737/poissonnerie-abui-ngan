import { useRef, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { reduirePhoto } from '../../lib/photo'
import { annoncer } from '../../lib/annonce'
import { aujourdhui, enEntier, fcfa, jour } from '../../lib/format'
import { Chargement, Erreur } from '../../components/Etats'
import type { CategorieDepense, Depense } from '../../lib/types'

const moyens: Record<string, string> = { especes: 'Espèces', orange_money: 'Orange Money', autre: 'Autre' }

export default function Depenses() {
  const { donnees, erreur, recharger } = useChargement<Depense[]>(() =>
    supabase.from('depenses').select('*').order('jour', { ascending: false }).order('cree_le', { ascending: false }).limit(50))
  const categories = useChargement<CategorieDepense[]>(() => supabase.from('categories_depense').select('*').order('ordre').order('nom'))
  const [probleme, setProbleme] = useState('')
  const [annulee, setAnnulee] = useState('')
  // Même identifiant tant que la dépense n'est pas enregistrée : un renvoi après coupure ne la compte pas deux fois.
  const cle = useRef(crypto.randomUUID())
  const nomCategorie = (id: string) => categories.donnees?.find(c => c.id === id)?.nom ?? id
  const { envoyer, occupe, erreur: erreurEnvoi } = useEnvoi(async champs => {
    const montant = enEntier(String(champs.get('montant')))
    if (!(montant > 0)) throw new Error('Indiquez le montant.')
    let justificatif: string | null = null
    const fichier = champs.get('justificatif') as File
    if (fichier.size) {
      const photo = fichier.type.startsWith('image/')
      justificatif = `${crypto.randomUUID()}.${photo ? 'jpg' : 'pdf'}`
      const { error } = await supabase.storage.from('justificatifs')
        .upload(justificatif, photo ? await reduirePhoto(fichier, 1200) : fichier, { contentType: photo ? 'image/jpeg' : 'application/pdf' })
      if (error) throw new Error("La pièce justificative n'a pas pu être envoyée (1 Mo au maximum).")
    }
    const { error } = await supabase.from('depenses').insert({
      cle: cle.current, montant, justificatif, categorie: champs.get('categorie'), jour: champs.get('jour'), moyen: champs.get('moyen'),
      description: String(champs.get('description')).trim() || null,
    })
    // 23505 : cette dépense est déjà enregistrée (renvoi après une coupure).
    if (error && error.code !== '23505') throw new Error(error.message || 'La dépense n’a pas été enregistrée.')
    cle.current = crypto.randomUUID()
    annoncer('Dépense enregistrée.')
    ;(document.getElementById('depense') as HTMLFormElement).reset()
    recharger()
  })

  async function voir(chemin: string) {
    const fenetre = window.open('', '_blank')
    const { data } = await supabase.storage.from('justificatifs').createSignedUrl(chemin, 300)
    if (data && fenetre) fenetre.location.href = data.signedUrl
    else { fenetre?.close(); setProbleme('Pièce introuvable.') }
  }

  async function annuler(e: React.FormEvent<HTMLFormElement>, d: Depense) {
    e.preventDefault()
    const { error } = await supabase.rpc('annuler_depense', { p_depense: d.id, p_motif: new FormData(e.currentTarget).get('motif') })
    setProbleme(error?.message ?? '')
    if (!error) { setAnnulee(''); annoncer('Dépense annulée.'); recharger() }
  }

  return (
    <>
      <header className="entete"><h1>Dépenses</h1></header>
      <main>
        <div className="colonnes">
          <section>
            <form id="depense" onSubmit={envoyer}>
              <label>Montant, en FCFA<input name="montant" inputMode="numeric" required /></label>
              <label>Catégorie
                <select name="categorie" required>{categories.donnees?.filter(c => c.actif).map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}</select>
              </label>
              <label>Date<input name="jour" type="date" defaultValue={aujourdhui()} max={aujourdhui()} required /></label>
              <label>Payée en
                <select name="moyen">{Object.entries(moyens).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
              </label>
              <label>Description, facultative<input name="description" /></label>
              <label>Reçu ou facture, facultatif<input name="justificatif" type="file" accept="image/*,application/pdf" /></label>
              {erreurEnvoi && <p className="alerte" role="alert">{erreurEnvoi}</p>}
              <button className="bouton" disabled={occupe}>{occupe ? 'Enregistrement…' : 'Enregistrer la dépense'}</button>
            </form>
          </section>
          <section>
            <h2>Dernières dépenses</h2>
            <Erreur message={erreur || categories.erreur || probleme} reessayer={recharger} />
            {!donnees && !erreur && <Chargement />}
            {donnees?.length === 0 && <p>Aucune dépense enregistrée.</p>}
            {!!donnees?.length && (
              <ul className="liste">
                {donnees.map(d => (
                  <li key={d.id} className={d.annulee_le ? 'annulee' : ''}>
                    <div className="nom">
                      <b>{fcfa(d.montant)}</b>
                      <small>{nomCategorie(d.categorie)}, {jour(d.jour)}, {moyens[d.moyen]}</small>
                      {d.description && <small>{d.description}</small>}
                      {d.annulee_le && <small className="alerte">Annulée : {d.motif_annulation}</small>}
                      {d.justificatif && <button className="lien" onClick={() => voir(d.justificatif!)}>Voir le reçu</button>}
                      {annulee === d.id && (
                        <form onSubmit={e => annuler(e, d)}>
                          <label>Motif<input name="motif" required /></label>
                          <button className="bouton danger">Annuler cette dépense</button>
                          <button type="button" className="bouton secondaire" onClick={() => setAnnulee('')}>Ne rien annuler</button>
                        </form>
                      )}
                    </div>
                    {!d.annulee_le && annulee !== d.id && <button className="lien" onClick={() => setAnnulee(d.id)}>Annuler</button>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </>
  )
}
