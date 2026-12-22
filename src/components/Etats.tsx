/** Les trois états d'une lecture : en cours, impossible, vide. */
export function Erreur({ message, reessayer }: { message: string; reessayer?: () => void }) {
  if (!message) return null
  return (
    <div className="erreur" role="alert">
      <p>{message}</p>
      {reessayer && <button type="button" className="lien" onClick={reessayer}>Réessayer</button>}
    </div>
  )
}

export function Chargement({ lignes = 3 }: { lignes?: number }) {
  return (
    <div className="squelette" role="status" aria-label="Chargement">
      {Array.from({ length: lignes }, (_, i) => <i key={i} />)}
    </div>
  )
}
