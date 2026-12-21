import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { enEntier, fcfa, jour } from '../../lib/format'
import type { Produit, Promotion } from '../../lib/types'

export default function Promotions() {
  const promos = useChargement<Promotion[]>(() => supabase.from('promotions').select('*').order('cree_le', { ascending: false }))
  const produits = useChargement<Produit[]>(() => supabase.from('produits').select('*').order('nom'))
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const type = String(champs.get('type'))
    const valeur = enEntier(String(champs.get('valeur')))
    if (!(valeur > 0) || (type === 'pourcentage' && valeur > 100)) throw new Error('La valeur de la réduction est incorrecte.')
    const { error } = await supabase.from('promotions').insert({
      nom: String(champs.get('nom')).trim(), type, valeur,
      minimum: enEntier(String(champs.get('minimum') || '0')),
      produit_id: champs.get('produit') || null,
      debut: champs.get('debut') || null,
      fin: champs.get('fin') || null,
      limite: champs.get('limite') ? enEntier(String(champs.get('limite'))) : null,
    })
    if (error) throw new Error('Enregistrement impossible. Vérifiez les dates et les montants.')
    ;(document.getElementById('promo') as HTMLFormElement).reset()
    promos.recharger()
  })

  async function basculer(p: Promotion) {
    await supabase.from('promotions').update({ actif: !p.actif }).eq('id', p.id)
    promos.recharger()
  }

  return (
    <>
      <header className="entete"><h1>Réductions</h1></header>
      <main>
        {promos.erreur && <p className="alerte" role="alert">{promos.erreur}</p>}
        {promos.donnees?.length === 0 && <p>Aucune réduction. Les vendeurs ne peuvent appliquer que celles créées ici.</p>}
        {!!promos.donnees?.length && (
          <ul className="liste">
            {promos.donnees.map(p => (
              <li key={p.id}>
                <span className="nom">
                  <b>{p.nom}</b>
                  <small>{p.type === 'pourcentage' ? `${p.valeur} %` : fcfa(p.valeur)}{p.minimum > 0 && ` à partir de ${fcfa(p.minimum)}`}</small>
                  <small>{p.fin ? `Jusqu'au ${jour(p.fin)}` : 'Sans date de fin'}, utilisée {p.utilisations}{p.limite ? ` fois sur ${p.limite}` : ' fois'}</small>
                  {!p.actif && <small className="alerte">Désactivée</small>}
                </span>
                <button className="lien" onClick={() => basculer(p)}>{p.actif ? 'Désactiver' : 'Activer'}</button>
              </li>
            ))}
          </ul>
        )}
        <h2>Nouvelle réduction</h2>
        <form id="promo" onSubmit={envoyer}>
          <label>Nom ou code<input name="nom" required /></label>
          <label>Type
            <select name="type"><option value="montant">Montant en FCFA</option><option value="pourcentage">Pourcentage</option></select>
          </label>
          <label>Valeur<input name="valeur" inputMode="numeric" required /></label>
          <label>À partir de combien d'achat, en FCFA<input name="minimum" inputMode="numeric" /></label>
          <label>Sur quel produit
            <select name="produit"><option value="">Toute la vente</option>{produits.donnees?.map(p => <option key={p.id} value={p.id}>{p.nom}</option>)}</select>
          </label>
          <label>Début<input name="debut" type="date" /></label>
          <label>Fin<input name="fin" type="date" /></label>
          <label>Nombre maximal d'utilisations<input name="limite" inputMode="numeric" /></label>
          {erreur && <p className="alerte" role="alert">{erreur}</p>}
          <button className="bouton" disabled={occupe}>Créer la réduction</button>
        </form>
      </main>
    </>
  )
}
