import { useEffect, useState } from "react";
import ActivityForm from "./ActivityForm.tsx";
import ShareModal from "./ShareModal.tsx";
import { deleteActivity, getActivities, getPlannedActivities } from "../services/Api";
import type { Activity } from "../services/Api";
import { formatDateTime, getPlannedState, plannedStateStyle } from "../utils/activity";

interface TrainingPlanningProps {
  onSessionExpired: () => void;
  onOpenReview: (id: number) => void;
}

export default function TrainingPlanning({ onSessionExpired, onOpenReview }: Readonly<TrainingPlanningProps>) {
  const [planned, setPlanned] = useState<Activity[]>([]);
  const [done, setDone] = useState<Activity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [formTarget, setFormTarget] = useState<Activity | "new" | null>(null);
  const [sharing, setSharing] = useState<Activity | null>(null);

  useEffect(() => {
    Promise.all([getPlannedActivities(), getActivities()])
      .then(([plannedList, doneList]) => {
        setPlanned(plannedList);
        setDone(doneList);
        setError(null);
      })
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => setIsLoading(false));
  }, [version, onSessionExpired]);

  const reload = () => setVersion((v) => v + 1);

  const handleDelete = async (activity: Activity) => {
    if (!window.confirm(`Delete "${activity.title || activity.sport_label}"?`)) return;
    try {
      await deleteActivity(activity.id);
      reload();
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
    }
  };

  const upcoming = planned.filter((p) => getPlannedState(p) === "upcoming");
  const completed = planned.filter((p) => getPlannedState(p) === "completed").reverse();
  const missed = planned.filter((p) => getPlannedState(p) === "missed").reverse();

  const renderItem = (a: Activity) => {
    const state = getPlannedState(a);
    const style = plannedStateStyle[state];
    const doneActivity = done.find((d) => d.id === a.completed_by);

    return (
      <li
        key={a.id}
        className={`list-group-item list-group-item-action d-flex align-items-center ${state === "completed" ? "bg-success-subtle" : ""}`}
      >
        {/* Vrai bouton (accessibilité) : la ligne elle-même embarque les actions
            Share/Edit/Delete, qui restent des boutons frères et non imbriqués */}
        <button
          type="button"
          className="btn p-0 border-0 d-flex align-items-center flex-grow-1 text-start"
          onClick={() => onOpenReview(a.id)}
        >
          <i className={`bi ${style.icon} me-3 ms-1 fs-5`}></i>
          <span className="flex-grow-1" style={{ minWidth: 0 }}>
            <span className="fw-semibold d-block">
              {a.title || a.sport_label}
              {a.shared_by && <span className="text-muted fw-normal"> · shared by {a.shared_by}</span>}
            </span>
            <small className="text-muted">
              {a.sport_label} · {formatDateTime(a.started_at)} · Planned: {a.duration_minutes} min
              {a.distance_km !== null && ` · ${a.distance_km} km`}
              {doneActivity && ` · Done: ${doneActivity.duration_minutes} min`}
            </small>
          </span>
        </button>
        <div className="d-flex align-items-center text-nowrap ms-2">
          <span className={`badge ${style.badge} me-2`}>{style.label}</span>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary me-1"
            aria-label="Share"
            onClick={(e) => { e.stopPropagation(); setSharing(a); }}
          >
            <i className="bi bi-share"></i>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary me-1"
            aria-label="Edit"
            onClick={(e) => { e.stopPropagation(); setFormTarget(a); }}
          >
            <i className="bi bi-pencil"></i>
          </button>
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            aria-label="Delete"
            onClick={(e) => { e.stopPropagation(); void handleDelete(a); }}
          >
            <i className="bi bi-trash"></i>
          </button>
        </div>
      </li>
    );
  };

  const renderSection = (title: string, items: Activity[]) =>
    items.length > 0 && (
      <div className="card shadow-sm mb-3">
        <div className="card-header d-flex justify-content-between align-items-center">
          <span className="fw-semibold">{title}</span>
          <span className="text-muted small">{items.length}</span>
        </div>
        <ul className="list-group list-group-flush">
          {items.map(renderItem)}
        </ul>
      </div>
    );

  return (
    <div style={{ maxWidth: 760 }}>
      <div className="d-flex justify-content-end mb-3">
        <button type="button" className="btn btn-primary" onClick={() => setFormTarget("new")}>
          <i className="bi bi-plus-lg me-1"></i>Add activity
        </button>
      </div>

      {isLoading && <p>Loading...</p>}
      {error && <div className="alert alert-danger">{error}</div>}
      {!isLoading && planned.length === 0 && <p className="text-muted">No planned activity.</p>}

      {renderSection("Upcoming", upcoming)}
      {renderSection("Completed", completed)}
      {renderSection("Missed", missed)}

      {sharing && <ShareModal activity={sharing} onClose={() => { setSharing(null); reload(); }} onSessionExpired={onSessionExpired} />}

      {formTarget !== null && (
        <ActivityForm
          activity={formTarget === "new" ? undefined : formTarget}
          defaultStatus="planned"
          onSaved={() => { setFormTarget(null); reload(); }}
          onCancel={() => setFormTarget(null)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
