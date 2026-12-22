/** Un écran qui ne se charge pas (souvent après une mise à jour) : on propose de recharger. */
export default function ErreurEcran() {
  return (
    <div className="ecran">
      <header className="entete"><h1>Cet écran n'a pas pu s'ouvrir</h1></header>
      <main>
        <p>Vérifiez la connexion, puis réessayez. Rien n'a été enregistré depuis cet écran.</p>
        <button className="bouton" onClick={() => location.reload()}>Réessayer</button>
        <a className="bouton secondaire" href="/">Retour à la boutique</a>
      </main>
    </div>
  )
}
