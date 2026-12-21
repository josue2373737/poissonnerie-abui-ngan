import { useState, type FormEvent } from 'react'

/** Envoi d'un formulaire : bloque le double appui et affiche le message d'erreur. */
export function useEnvoi(action: (champs: FormData) => Promise<void>) {
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState('')

  async function envoyer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (occupe) return
    setOccupe(true)
    setErreur('')
    try {
      await action(new FormData(e.currentTarget))
    } catch (ex) {
      setErreur((ex as { message?: string }).message || "L'enregistrement a échoué.")
    } finally {
      setOccupe(false)
    }
  }
  return { envoyer, occupe, erreur }
}
