import { Link, Navigate } from 'react-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useEnvoi } from '../lib/useEnvoi'
import Marque from '../components/Marque'

export default function Connexion() {
  const { session } = useAuth()
  const { envoyer, occupe, erreur } = useEnvoi(async champs => {
    const { error } = await supabase.auth.signInWithPassword({
      email: String(champs.get('email')), password: String(champs.get('motdepasse')),
    })
    if (error) throw new Error(error.status === 400 ? 'E-mail ou mot de passe incorrect.' : 'Connexion impossible. Vérifiez votre réseau.')
  })

  if (session) return <Navigate to="/admin" replace />
  return (
    <div className="ecran">
      <header className="entete"><Marque /><h1>Accès du personnel</h1></header>
      <main>
        <form onSubmit={envoyer}>
          <label>E-mail<input name="email" type="email" autoComplete="username" required /></label>
          <label>Mot de passe<input name="motdepasse" type="password" autoComplete="current-password" required /></label>
          {erreur && <p className="alerte" role="alert">{erreur}</p>}
          <button className="bouton" disabled={occupe}>{occupe ? 'Connexion…' : 'Se connecter'}</button>
        </form>
        <p><Link to="/">Retour à la boutique</Link></p>
      </main>
    </div>
  )
}
