import { enGrammes, enSaisie, fcfa, montantLigne } from '../lib/format'

/** Élément signature de la charte : le poids en grand, la graduation de balance et son repère rouge. */
export default function Pesee({ nom, prixKg, saisie, pas, changer, retirer, note }: {
  nom: string; prixKg: number; saisie: string; pas: number; changer: (v: string) => void; retirer: () => void; note?: string
}) {
  const grammes = enGrammes(saisie) || 0
  const ajouter = (delta: number) => changer(enSaisie(Math.max(pas, grammes + delta)))
  return (
    <div className="pesee">
      <div className="tete"><b>{nom}</b><span className="montant">{fcfa(montantLigne(grammes, prixKg))}</span></div>
      <div className="reglage">
        <button type="button" onClick={() => ajouter(-pas)} aria-label={`Retirer ${pas} grammes de ${nom}`}>−</button>
        <label className="kg"><input inputMode="decimal" value={saisie} onChange={e => changer(e.target.value)} aria-label={`Poids de ${nom} en kilos`} />kg</label>
        <button type="button" onClick={() => ajouter(pas)} aria-label={`Ajouter ${pas} grammes de ${nom}`}>+</button>
      </div>
      <div className="graduation" />
      <div className="tete note"><span>{note ?? `${fcfa(prixKg)} le kg`}</span><button type="button" className="lien" onClick={retirer}>Retirer</button></div>
    </div>
  )
}
