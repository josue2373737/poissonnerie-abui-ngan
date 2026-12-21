import { useState } from 'react'
import { fcfa, jour } from '../lib/format'

const court = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k`.replace('.', ',') : String(n))
// Plafond rond, pour que les graduations se lisent facilement.
const plafond = (n: number) => {
  const base = 10 ** Math.floor(Math.log10(Math.max(n, 4)))
  return [1, 2, 4, 5, 8, 10].map(f => f * base).find(v => v >= n)!
}

/** Ventes par jour : une seule série. Toucher un jour affiche son détail. */
export default function Courbe({ titre, jours }: { titre: string; jours: { jour: string; ca: number; marge: number }[] }) {
  const [choisi, setChoisi] = useState(jours.length - 1)
  const max = plafond(Math.max(...jours.map(j => j.ca), 4000))
  const intervalles = Math.max(1, jours.length - 1)
  const x = (i: number) => (i / intervalles) * 100
  const y = (v: number) => 100 - (v / max) * 100
  const i = Math.min(choisi, jours.length - 1)
  const d = jours[i]
  const trait = jours.map((j, n) => `${n ? 'L' : 'M'}${x(n)} ${y(j.ca)}`).join(' ')

  return (
    <div className="graphe">
      <h2>{titre}</h2>
      <p aria-live="polite">{jour(d.jour)} : <b>{fcfa(d.ca)}</b>, marge {fcfa(d.marge)}</p>
      <div className="plan">
        <div className="echelle" aria-hidden="true">{[4, 3, 2, 1, 0].map(n => <span key={n}>{court((max * n) / 4)}</span>)}</div>
        <div className="trace" style={{ '--intervalles': intervalles * 2 } as React.CSSProperties}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {[0, 25, 50, 75, 100].map(n => <line key={n} className="grille" x1="0" x2="100" y1={n} y2={n} vectorEffect="non-scaling-stroke" />)}
            <path className="aire" d={`${trait} L${x(jours.length - 1)} 100 L0 100 Z`} />
            <path className="ligne" d={trait} vectorEffect="non-scaling-stroke" />
          </svg>
          <span className="repere" style={{ left: `${x(i)}%`, top: `${y(d.ca)}%` }} />
          <div className="zones">
            {jours.map((j, n) => <button key={j.jour} aria-label={`${jour(j.jour)} : ${fcfa(j.ca)}`} onClick={() => setChoisi(n)} onMouseEnter={() => setChoisi(n)} />)}
          </div>
        </div>
      </div>
      <div className="axe"><span>{jour(jours[0].jour)}</span><span>{jour(jours[jours.length - 1].jour)}</span></div>
      <details className="sans-impression">
        <summary>Voir le tableau</summary>
        <table><thead><tr><th>Jour</th><th>Ventes</th><th>Marge</th></tr></thead>
          <tbody>{jours.map(j => <tr key={j.jour}><td>{jour(j.jour)}</td><td>{fcfa(j.ca)}</td><td>{fcfa(j.marge)}</td></tr>)}</tbody></table>
      </details>
    </div>
  )
}
