import { useSyncExternalStore } from 'react'

type Invite = Event & { prompt: () => Promise<void> }
let invite: Invite | null = null
const abonnes = new Set<() => void>()
const prevenir = () => abonnes.forEach(f => f())

// Le navigateur propose l'installation une seule fois, souvent avant l'affichage du bouton : on la garde.
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e as Invite; prevenir() })
window.addEventListener('appinstalled', () => { invite = null; prevenir() })

export function useInstallation() {
  const possible = useSyncExternalStore(f => { abonnes.add(f); return () => { abonnes.delete(f) } }, () => !!invite)
  const installer = async () => { const e = invite; invite = null; prevenir(); await e?.prompt() }
  return possible ? installer : null
}
