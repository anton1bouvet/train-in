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

export default function TrainingPlanning({ onSessionExpired, onOpenReview }: TrainingPlanningProps) {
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
      <div
        key={a.id}
        role="button"
        className={`list-group-item list-group-item-action border-start border-4 ${style.border} ${style.bg}`}
        onClick={() => onOpenReview(a.id)}
      >
        <div className="d-flex justify-content-between align-items-start">
          <div>
            <h6 className="mb-1">
              <i className={`bi ${style.icon} me-2`}></i>
              {a.title || a.sport_label}
              <span className={`badge ${style.badge} ms-2`}>{style.label}</span>
              {a.shared_by && <span className="badge bg-secondary ms-2"><i className="bi bi-share me-1"></i>Shared by {a.shared_by}</span>}
            </h6>
            <p className="text-muted small mb-1">
              {a.sport_label} · {formatDateTime(a.started_at)}
            </p>
            <p className="small mb-0">
              Planned: {a.duration_minutes} min{a.distance_km !== null && ` · ${a.distance_km} km`}
            </p>
            {doneActivity && (
              <p className="small mb-0 text-success fw-semibold">
                Done: {doneActivity.duration_minutes} min
                {doneActivity.distance_km !== null && ` · ${doneActivity.distance_km} km`}
              </p>
            )}
          </div>
          <div className="text-nowrap">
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
              onClick={(e) => { e.stopPropagation(); handleDelete(a); }}
            >
              <i className="bi bi-trash"></i>
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderSection = (title: string, items: Activity[]) =>
    items.length > 0 && (
      <section className="mb-4">
        <h6 className="text-muted text-uppercase small">{title} ({items.length})</h6>
        <div className="list-group">{items.map(renderItem)}</div>
      </section>
    );

  return (
    <div style={{ maxWidth: 760 }}>
      <div className="d-flex justify-content-end mb-3">
        <button type="button" className="btn btn-primary" onClick={() => setFormTarget("new")}>
          <i className="bi bi-plus-lg me-1"></i>
          Add activity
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
