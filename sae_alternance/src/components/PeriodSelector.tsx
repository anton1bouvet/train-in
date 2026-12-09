import type { Period } from "../services/Api";
import { periodLabels } from "../utils/stats";

interface PeriodSelectorProps {
  value: Period;
  onChange: (period: Period) => void;
}

export default function PeriodSelector({ value, onChange }: Readonly<PeriodSelectorProps>) {
  return (

    <div className="btn-group btn-group-sm">
      {(Object.keys(periodLabels) as Period[]).map((p) => (
        <button
          key={p}
          type="button"
          className={`btn btn-outline-primary ${value === p ? "active" : ""}`}
          // stopPropagation : utilisé dans une Card cliquable, la sélection
          // d'une période ne doit pas déclencher la navigation de la Card
          onClick={(e) => { e.stopPropagation(); onChange(p); }}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {periodLabels[p]}
        </button>
      ))}
    </div>
  );
}
