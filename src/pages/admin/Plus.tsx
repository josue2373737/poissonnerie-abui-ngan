import { Link } from 'react-router'
import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { useInstallation } from '../../lib/installation'
import { annoncer } from '../../lib/annonce'
import { enEntier } from '../../lib/format'
import { Chargement, Erreur } from '../../components/Etats'
import type { Categorie, CategorieDepense, Fournisseur, Reglages } from '../../lib/types'

const pages = [
  ['/admin/produits', 'Produits et prix'], ['/admin/depenses', 'Dépenses'], ['/admin/rapports', 'Rapports et clôture'],
  ['/livraisons', 'Livraisons'], ['/admin/reductions', 'Réductions'], ['/admin/qr', 'QR code de la caisse'], ['/admin/equipe', 'Équipe'],
  ['/', 'Voir la boutique'],
]

export default function Plus() {
  const installer = useInstallation()
  return (
    <>
      <header className="entete"><h1>Plus</h1></header>
      <main>
        <div className="colonnes">
          <section>
            <ul className="liste">
              {pages.map(([vers, nom]) => <li key={vers}><Link to={vers}><span className="nom"><b>{nom}</b></span><span className="suite">Ouvrir</span></Link></li>)}
            </ul>
            {installer && <button className="bouton secondaire" onClick={installer}>Installer l'application sur ce téléphone</button>}
            <button className="bouton secondaire" onClick={() => supabase.auth.signOut()}>Se déconnecter</button>
          </section>
          <section>
            <Parametres />
            <Ajouts titre="Catégories de produits" table="categories" />
            <Ajouts titre="Catégories de dépenses" table="categories_depense" />
            <Ajouts titre="Fournisseurs" table="fournisseurs" avecTelephone />
          </section>
        </div>
      </main>
    </>
  )
}

function Parametres() {
  const { donnees, erreur: lecture, recharger } = useChargement<Reglages>(() => supabase.from('reglages').select('*').single())
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const nombre = (nom: string) => enEntier(String(champs.get(nom)))
    const valeurs = {
      frais_livraison: nombre('frais'), seuil_ecart_pct: nombre('seuil'), reservation_heures: nombre('reservation'),
      declaration_heures: nombre('declaration'), reference_om_obligatoire: champs.get('reference') === 'on',
    }
    if (!(valeurs.frais_livraison >= 0)) throw new Error('Frais de livraison incorrects.')
    const { error } = await supabase.from('reglages').update(valeurs).eq('unique_ligne', true)
    if (error) throw new Error('Vérifiez les valeurs saisies.')
    annoncer('Réglages enregistrés.')
    recharger()
  })
  if (lecture) return <Erreur message={lecture} reessayer={recharger} />
  if (!donnees) return <Chargement lignes={2} />
  return (
    <form onSubmit={envoyer} key={JSON.stringify(donnees)}>
      <h2>Règles de la boutique</h2>
      <label>Frais de livraison, en FCFA<input name="frais" inputMode="numeric" defaultValue={donnees.frais_livraison} required /></label>
      <label>Accord du client demandé au-delà de cet écart de pesée, en %<input name="seuil" inputMode="numeric" defaultValue={donnees.seuil_ecart_pct} required /></label>
      <label>Une commande confirmée réserve le stock pendant, en heures<input name="reservation" inputMode="numeric" defaultValue={donnees.reservation_heures} required /></label>
      <label>Une déclaration au comptoir reste valable, en heures<input name="declaration" inputMode="numeric" defaultValue={donnees.declaration_heures} required /></label>
      <label className="choix"><input name="reference" type="checkbox" defaultChecked={donnees.reference_om_obligatoire} />Numéro de transaction obligatoire pour Orange Money</label>
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      <button className="bouton secondaire" disabled={occupe}>Enregistrer les règles</button>
    </form>
  )
}

type Element = (Categorie | Fournisseur | CategorieDepense) & { actif?: boolean }

function Ajouts({ titre, table, avecTelephone = false }: { titre: string; table: 'categories' | 'categories_depense' | 'fournisseurs'; avecTelephone?: boolean }) {
  const { donnees, erreur, recharger } = useChargement<Element[]>(() => supabase.from(table).select('*').order('nom'))
  const ajout = useEnvoi(async champs => {
    const { error } = await supabase.from(table).insert({
      nom: String(champs.get('nom')).trim(),
      ...(avecTelephone && { telephone: String(champs.get('telephone')).trim() || null }),
    })
    if (error) throw new Error(error.code === '23505' ? 'Ce nom existe déjà.' : error.message)
    ;(document.getElementById(table) as HTMLFormElement).reset()
    annoncer('Ajouté.')
    recharger()
  })
  async function basculer(x: Element) {
    await supabase.from(table).update({ actif: !x.actif }).eq('id', x.id)
    recharger()
  }
  return (
    <details>
      <summary>{titre}</summary>
      <Erreur message={erreur} reessayer={recharger} />
      {!!donnees?.length && (
        <ul className="liste serree">
          {donnees.map(x => (
            <li key={x.id} className={x.actif === false ? 'annulee' : ''}>
              <span className="nom"><b>{x.nom}</b>{'telephone' in x && x.telephone && <small>{x.telephone}</small>}</span>
              {table === 'categories_depense' && <button className="lien" onClick={() => basculer(x)}>{x.actif ? 'Masquer' : 'Réactiver'}</button>}
            </li>
          ))}
        </ul>
      )}
      <form id={table} onSubmit={ajout.envoyer}>
        <label>Nom<input name="nom" required /></label>
        {avecTelephone && <label>Téléphone<input name="telephone" type="tel" /></label>}
        {ajout.erreur && <p className="alerte" role="alert">{ajout.erreur}</p>}
        <button className="bouton secondaire" disabled={ajout.occupe}>Ajouter</button>
      </form>
    </details>
  )
}
