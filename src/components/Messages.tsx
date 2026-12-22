import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { useAnnonce } from '../lib/annonce'

/** Messages communs à tous les écrans : confirmation d'action, réseau coupé, nouvelle version. */
export default function Messages() {
  const annonce = useAnnonce()
  const [enLigne, setEnLigne] = useState(navigator.onLine)
  // La nouvelle version attend l'accord : jamais de rechargement au milieu d'une vente.
  const { needRefresh: [nouvelle, setNouvelle], updateServiceWorker } = useRegisterSW()

  useEffect(() => {
    const maj = () => setEnLigne(navigator.onLine)
    addEventListener('online', maj)
    addEventListener('offline', maj)
    return () => { removeEventListener('online', maj); removeEventListener('offline', maj) }
  }, [])

  return (
    <div className="messages sans-impression">
      {annonce && <p className="message reussi" role="status">{annonce}</p>}
      {!enLigne && <p className="message coupure" role="status">Pas de connexion. Rien ne sera enregistré tant qu'elle n'est pas revenue.</p>}
      {nouvelle && (
        <p className="message">
          <span>Une nouvelle version est prête.</span>
          <button onClick={() => updateServiceWorker()}>Actualiser</button>
          <button onClick={() => setNouvelle(false)}>Plus tard</button>
        </p>
      )}
    </div>
  )
}
