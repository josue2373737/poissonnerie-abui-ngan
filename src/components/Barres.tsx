import { useState } from 'react'
import { fcfa, jour } from '../lib/format'

/** Ventes par jour : une seule série, une seule teinte. Toucher une barre affiche son détail. */
export default function Barres({ jours }: { jours: { jour: string; ca: number; marge: number }[] }) {
  const [choisi, setChoisi] = useState(jours.length - 1)
  const max = Math.max(1, ...jours.map(j => j.ca))
  const d = jours[Math.min(choisi, jours.length - 1)]
  return (
    <div className="graphe">
      <h2>Ventes par jour</h2>
      <p aria-live="polite">{jour(d.jour)} : <b>{fcfa(d.ca)}</b>, marge {fcfa(d.marge)}</p>
      <div className="barres" style={{ gap: jours.length > 31 ? 0 : 2 }}>
        {jours.map((j, i) => (
          <button key={j.jour} className={i === choisi ? 'actif' : ''} aria-label={`${jour(j.jour)} : ${fcfa(j.ca)}`}
            onClick={() => setChoisi(i)} onMouseEnter={() => setChoisi(i)}>
            <i style={{ height: `${(j.ca / max) * 100}%` }} />
          </button>
        ))}
      </div>
      <div className="axe"><span>{jour(jours[0].jour)}</span><span>Maximum {fcfa(max)}</span><span>{jour(jours[jours.length - 1].jour)}</span></div>
      <details className="sans-impression">
        <summary>Voir le tableau</summary>
        <table><thead><tr><th>Jour</th><th>Ventes</th><th>Marge</th></tr></thead>
          <tbody>{jours.map(j => <tr key={j.jour}><td>{jour(j.jour)}</td><td>{fcfa(j.ca)}</td><td>{fcfa(j.marge)}</td></tr>)}</tbody></table>
      </details>
    </div>
  )
}
