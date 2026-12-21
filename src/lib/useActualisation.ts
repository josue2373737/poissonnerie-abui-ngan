import { useEffect, useRef } from 'react'

/** Relit les données à intervalle régulier, seulement quand l'écran est visible. */
export function useActualisation(relire: () => void, secondes: number, actif = true) {
  const fonction = useRef(relire)
  fonction.current = relire
  useEffect(() => {
    if (!actif) return
    const id = setInterval(() => { if (!document.hidden) fonction.current() }, secondes * 1000)
    return () => clearInterval(id)
  }, [secondes, actif])
}
