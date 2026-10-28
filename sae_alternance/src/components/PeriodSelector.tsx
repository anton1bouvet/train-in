import type { Period } from "../services/Api";
import { periodLabels } from "../utils/stats";

interface PeriodSelectorProps {
  value: Period;
  onChange: (period: Period) => void;
}

export default function PeriodSelector({ value, onChange }: PeriodSelectorProps) {
  return (

    <div
      className="btn-group btn-group-sm"
      role="group"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {(Object.keys(periodLabels) as Period[]).map((p) => (
        <button
          key={p}
          type="button"
          className={`btn btn-outline-primary ${value === p ? "active" : ""}`}
          onClick={() => onChange(p)}
        >
          {periodLabels[p]}
        </button>
      ))}
    </div>
  );
}
