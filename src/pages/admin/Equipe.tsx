import { supabase } from '../../lib/supabase'
import { useChargement } from '../../lib/useChargement'
import { useEnvoi } from '../../lib/useEnvoi'
import { useAuth } from '../../lib/auth'
import type { Profil } from '../../lib/types'

export default function Equipe() {
  const { donnees, erreur, recharger } = useChargement<Profil[]>(() => supabase.from('profils').select('*').order('cree_le'))
  return (
    <>
      <header className="entete"><h1>Équipe</h1></header>
      <main>
        <p>Un compte se crée dans Supabase (Authentication, puis Add user). Il apparaît ensuite ici, sans aucun droit tant que vous ne l'activez pas.</p>
        {erreur && <p className="alerte" role="alert">{erreur}</p>}
        {donnees?.map(p => <Membre key={p.id} profil={p} recharger={recharger} />)}
      </main>
    </>
  )
}

function Membre({ profil, recharger }: { profil: Profil; recharger: () => void }) {
  const moi = useAuth().profil?.id === profil.id
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const { error } = await supabase.from('profils').update({
      nom: String(champs.get('nom')).trim(),
      ...(!moi && { role: champs.get('role') || null, actif: champs.get('actif') === 'on' }),
    }).eq('id', profil.id)
    if (error) throw error
    recharger()
  })
  return (
    <form className="totaux" onSubmit={envoyer}>
      <b>{profil.email}{moi && ' (vous)'}</b>
      <label>Nom<input name="nom" defaultValue={profil.nom} /></label>
      {!moi && (
        <>
          <label>Rôle
            <select name="role" defaultValue={profil.role ?? ''}>
              <option value="">Aucun</option>
              <option value="vendeur">Vendeur</option>
              <option value="livreur">Livreur</option>
              <option value="admin">Administratrice</option>
            </select>
          </label>
          <label className="choix"><input name="actif" type="checkbox" defaultChecked={profil.actif} />Compte activé</label>
        </>
      )}
      {erreur && <p className="alerte" role="alert">{erreur}</p>}
      <button className="bouton secondaire" disabled={occupe}>{occupe ? 'Enregistrement…' : 'Enregistrer'}</button>
    </form>
  )
}
