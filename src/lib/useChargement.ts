import { useCallback, useEffect, useState } from 'react'

type Reponse<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>

/** Lit des données et permet de les relire après une modification. */
export function useChargement<T>(requete: () => Reponse<T>, cle = '') {
  const [donnees, setDonnees] = useState<T | null>(null)
  const [erreur, setErreur] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let annule = false
    requete().then(({ data, error }) => {
      if (annule) return
      setErreur(error ? 'Chargement impossible. Vérifiez votre connexion.' : '')
      if (!error) setDonnees(data)
    })
    return () => { annule = true }
    // La requête est reconstruite à chaque rendu : seules la clé et la version la relancent.
  }, [cle, version])

  const recharger = useCallback(() => setVersion(v => v + 1), [])
  return { donnees, erreur, recharger }
}
