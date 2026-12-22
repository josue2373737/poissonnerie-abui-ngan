import { enGrammes, enSaisie, fcfa, montantLigne } from '../lib/format'

/** La balance : le poids en grand, la graduation et son aiguille rouge. */
export default function Balance({ nom, prixKg, saisie, pas, changer, retirer, note }: {
  nom: string; prixKg: number; saisie: string; pas: number; changer: (v: string) => void; retirer: () => void; note?: string
}) {
  const grammes = enGrammes(saisie) || 0
  const ajouter = (delta: number) => changer(enSaisie(Math.max(pas, grammes + delta)))
  return (
    <div className="balance">
      <div className="tete"><b>{nom}</b><button type="button" className="lien" onClick={retirer}>Retirer</button></div>
      <div className="reglage">
        <button type="button" onClick={() => ajouter(-pas)} aria-label={`Retirer ${pas} grammes de ${nom}`}>−</button>
        <label className="poids"><input inputMode="decimal" value={saisie} onChange={e => changer(e.target.value)} onFocus={e => e.target.select()} aria-label={`Poids de ${nom} en kilos`} />kg</label>
        <button type="button" onClick={() => ajouter(pas)} aria-label={`Ajouter ${pas} grammes de ${nom}`}>+</button>
      </div>
      <div className="graduation" aria-hidden="true" />
      <div className="pied-balance"><span>{note ?? `${fcfa(prixKg)} le kg`}</span><b className="montant">{fcfa(montantLigne(grammes, prixKg))}</b></div>
    </div>
  )
}
