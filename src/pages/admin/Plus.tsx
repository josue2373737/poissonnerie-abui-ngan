import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { enEntier } from '../../lib/format'
import type { Categorie, Fournisseur } from '../../lib/types'

export default function Plus() {
  return (
    <>
      <header className="entete"><h1>Plus</h1></header>
      <main>
        <Link className="bouton" to="/admin/produits">Produits</Link>
        <Link className="bouton" to="/admin/depenses">Dépenses</Link>
        <Link className="bouton" to="/admin/rapports">Rapports et clôture</Link>
        <Link className="bouton" to="/livraisons">Livraisons en cours</Link>
        <Link className="bouton" to="/admin/qr">QR code de la caisse</Link>
        <Link className="bouton" to="/admin/reductions">Réductions</Link>
        <Link className="bouton" to="/admin/equipe">Gérer l'équipe</Link>
        <FraisLivraison />
        <Ajouts titre="Fournisseurs" table="fournisseurs" avecTelephone />
        <Ajouts titre="Catégories" table="categories" />
        <Link to="/">Voir le catalogue public</Link>
        <button className="bouton secondaire" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
      </main>
    </>
  )
}

function FraisLivraison() {
  const { donnees, recharger } = useChargement<{ frais_livraison: number }>(() => supabase.from('reglages').select('frais_livraison').single())
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const frais = enEntier(String(champs.get('frais')))
    if (!(frais >= 0)) throw new Error('Montant incorrect.')
    const { error } = await supabase.from('reglages').update({ frais_livraison: frais }).eq('unique_ligne', true)
    if (error) throw error
    recharger()
  })
  if (!donnees) return null
  return (
    <form onSubmit={envoyer} key={donnees.frais_livraison}>
      <label>Frais de livraison, en FCFA<input name="frais" inputMode="numeric" defaultValue={donnees.frais_livraison} required /></label>
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      <button className="bouton secondaire" disabled={occupe}>Enregistrer les frais</button>
    </form>
  )
}

function Ajouts({ titre, table, avecTelephone = false }: { titre: string; table: 'categories' | 'fournisseurs'; avecTelephone?: boolean }) {
  const { donnees, erreur, recharger } = useChargement<(Categorie | Fournisseur)[]>(() => supabase.from(table).select('*').order('nom'))
  const ajout = useEnvoi(async champs => {
    const { error } = await supabase.from(table).insert({
      nom: String(champs.get('nom')).trim(),
      ...(avecTelephone && { telephone: String(champs.get('telephone')).trim() || null }),
    })
    if (error) throw new Error(error.code === '23505' ? 'Ce nom existe déjà.' : error.message)
    ;(document.getElementById(table) as HTMLFormElement).reset()
    recharger()
  })
  return (
    <section>
      <h2>{titre}</h2>
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      {!!donnees?.length && (
        <ul className="liste">
          {donnees.map(x => <li key={x.id}><span className="nom"><b>{x.nom}</b>{'telephone' in x && x.telephone && <small>{x.telephone}</small>}</span></li>)}
        </ul>
      )}
      <form id={table} onSubmit={ajout.envoyer}>
        <label>Nom<input name="nom" required /></label>
        {avecTelephone && <label>Téléphone<input name="telephone" type="tel" /></label>}
        {ajout.erreur && <p className="alerte" role="alert">{ajout.erreur}</p>}
        <button className="bouton secondaire" disabled={ajout.occupe}>Ajouter</button>
      </form>
    </section>
  )
}
