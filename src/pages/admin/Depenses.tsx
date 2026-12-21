import { useState } from 'react'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { reduirePhoto } from '../../lib/photo'
import { aujourdhui, enEntier, fcfa, jour, libelleCategorie } from '../../lib/format'
import type { Depense } from '../../lib/types'

const moyens: Record<string, string> = { especes: 'Espèces', orange_money: 'Orange Money', autre: 'Autre' }

export default function Depenses() {
  const { donnees, erreur, recharger } = useChargement<Depense[]>(() =>
    supabase.from('depenses').select('*').order('jour', { ascending: false }).order('cree_le', { ascending: false }).limit(50))
  const [probleme, setProbleme] = useState('')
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
      montant, justificatif, categorie: champs.get('categorie'), jour: champs.get('jour'), moyen: champs.get('moyen'),
      description: String(champs.get('description')).trim() || null,
    })
    if (error) throw new Error('La dépense n’a pas été enregistrée.')
    ;(document.getElementById('depense') as HTMLFormElement).reset()
    recharger()
  })

  async function voir(chemin: string) {
    const fenetre = window.open('', '_blank')
    const { data } = await supabase.storage.from('justificatifs').createSignedUrl(chemin, 300)
    if (data && fenetre) fenetre.location.href = data.signedUrl
    else { fenetre?.close(); setProbleme('Pièce introuvable.') }
  }

  async function supprimer(d: Depense) {
    if (!confirm(`Supprimer la dépense de ${fcfa(d.montant)} ?`)) return
    const { error } = await supabase.from('depenses').delete().eq('id', d.id)
    setProbleme(error ? 'Suppression impossible.' : '')
    if (!error && d.justificatif) await supabase.storage.from('justificatifs').remove([d.justificatif])
    recharger()
  }

  return (
    <>
      <header className="entete"><h1>Dépenses</h1></header>
      <main>
        <form id="depense" onSubmit={envoyer}>
          <label>Montant, en FCFA<input name="montant" inputMode="numeric" required /></label>
          <label>Catégorie
            <select name="categorie">{Object.entries(libelleCategorie).map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select>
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
        <h2>Dernières dépenses</h2>
        {(erreur || probleme) && <p className="alerte" role="alert">{erreur || probleme}</p>}
        {donnees?.length === 0 && <p>Aucune dépense enregistrée.</p>}
        {!!donnees?.length && (
          <ul className="liste">
            {donnees.map(d => (
              <li key={d.id}>
                <span className="nom">
                  <b>{fcfa(d.montant)}</b>
                  <small>{libelleCategorie[d.categorie]}, {jour(d.jour)}, {moyens[d.moyen]}</small>
                  {d.description && <small>{d.description}</small>}
                  {d.justificatif && <button className="lien" onClick={() => voir(d.justificatif!)}>Voir le reçu</button>}
                </span>
                <button className="lien" onClick={() => supprimer(d)}>Supprimer</button>
              </li>
            ))}
          </ul>
        )}
      </main>
    </>
  )
}
