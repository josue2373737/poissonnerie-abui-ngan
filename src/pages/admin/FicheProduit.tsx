import { useNavigate, useParams } from 'react-router'
import { supabase, urlPhoto } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { enEntier, enGrammes } from '../../lib/format'
import { reduirePhoto } from '../../lib/photo'
import type { Categorie, Produit } from '../../lib/types'

export default function FicheProduit() {
  const { id = 'nouveau' } = useParams()
  const nouveau = id === 'nouveau'
  const aller = useNavigate()
  const categories = useChargement<Categorie[]>(() => supabase.from('categories').select('*').order('ordre'))
  const fiche = useChargement<Produit | Record<string, never>>(
    () => nouveau ? Promise.resolve({ data: {}, error: null }) : supabase.from('produits').select('*').eq('id', id).single(), id)
  const produit = fiche.donnees as Partial<Produit> | null

  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const prix_kg = enEntier(String(champs.get('prix')))
    const seuil_g = enGrammes(String(champs.get('seuil') || '0'))
    if (!(prix_kg > 0)) throw new Error('Indiquez un prix au kilo supérieur à zéro.')
    if (!(seuil_g >= 0)) throw new Error("Le seuil d'alerte n'est pas un poids valide.")
    const valeurs: Record<string, unknown> = {
      nom: String(champs.get('nom')).trim(),
      description: String(champs.get('description')).trim() || null,
      categorie_id: champs.get('categorie') || null,
      prix_kg, seuil_g,
      etiquette: String(champs.get('etiquette')).trim() || null,
      actif: champs.get('actif') === 'on',
    }
    const fichier = champs.get('photo') as File
    if (fichier.size) {
      const chemin = `${crypto.randomUUID()}.jpg`
      const { error } = await supabase.storage.from('produits').upload(chemin, await reduirePhoto(fichier), { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (error) throw new Error("La photo n'a pas pu être envoyée.")
      valeurs.photo = chemin
    }
    const table = supabase.from('produits')
    const { error } = nouveau ? await table.insert(valeurs) : await table.update(valeurs).eq('id', id)
    if (error) throw error
    if (valeurs.photo && produit?.photo) await supabase.storage.from('produits').remove([produit.photo])
    aller('/admin/produits')
  })

  async function supprimer() {
    if (!confirm(`Supprimer définitivement « ${produit?.nom} » ?`)) return
    const { error } = await supabase.from('produits').delete().eq('id', id)
    if (error) return alert(error.code === '23503' ? 'Ce produit a un historique de stock : désactivez-le au lieu de le supprimer.' : 'Suppression impossible.')
    if (produit?.photo) await supabase.storage.from('produits').remove([produit.photo])
    aller('/admin/produits')
  }

  return (
    <>
      <header className="entete"><h1>{nouveau ? 'Nouveau produit' : produit?.nom ?? 'Produit'}</h1></header>
      <main>
        {fiche.erreur && <p className="alerte" role="alert">{fiche.erreur}</p>}
        {produit && categories.donnees && (
          <form onSubmit={envoyer} key={id}>
            <label>Nom<input name="nom" defaultValue={produit.nom} required /></label>
            <label>Prix au kilo, en FCFA<input name="prix" inputMode="numeric" defaultValue={produit.prix_kg} required /></label>
            <label>Catégorie
              <select name="categorie" defaultValue={produit.categorie_id ?? ''}>
                <option value="">Sans catégorie</option>
                {categories.donnees.map(c => <option key={c.id} value={c.id}>{c.nom}</option>)}
              </select>
            </label>
            <label>Alerte quand le stock descend à, en kg<input name="seuil" inputMode="decimal" defaultValue={produit.seuil_g ? produit.seuil_g / 1000 : ''} /></label>
            <label>Description, facultative<input name="description" defaultValue={produit.description ?? ''} /></label>
            <label>Étiquette sur la photo, facultative
              <input name="etiquette" list="etiquettes" maxLength={30} defaultValue={produit.etiquette ?? ''} />
            </label>
            <datalist id="etiquettes">{['Arrivage du jour', 'Très demandé', 'Sélection locale', 'Prêt à cuisiner', 'Bon plan'].map(e => <option key={e} value={e} />)}</datalist>
            {produit.photo && <img className="apercu" src={urlPhoto(produit.photo)} alt={`Photo actuelle de ${produit.nom}`} />}
            <label>Photo<input name="photo" type="file" accept="image/*" /></label>
            <label className="choix"><input name="actif" type="checkbox" defaultChecked={produit.actif ?? true} />Visible dans le catalogue</label>
            {erreur && <p className="alerte" role="alert">{erreur}</p>}
            <button className="bouton" disabled={occupe}>{occupe ? 'Enregistrement…' : 'Enregistrer le produit'}</button>
          </form>
        )}
        {!nouveau && produit && <button className="bouton secondaire" onClick={supprimer}>Supprimer le produit</button>}
      </main>
    </>
  )
}
