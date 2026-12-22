import { useSyncExternalStore } from 'react'

/** Retour visuel après une action : un court message en bas de l'écran. */
let message = ''
let minuteur: ReturnType<typeof setTimeout> | undefined
const abonnes = new Set<() => void>()
const prevenir = () => abonnes.forEach(f => f())

export function annoncer(texte: string) {
  message = texte
  clearTimeout(minuteur)
  minuteur = setTimeout(() => { message = ''; prevenir() }, 3500)
  prevenir()
}
export const useAnnonce = () => useSyncExternalStore(f => { abonnes.add(f); return () => { abonnes.delete(f) } }, () => message)
