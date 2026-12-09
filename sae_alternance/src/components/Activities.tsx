import { useEffect, useState } from "react";
import ActivityForm from "./ActivityForm.tsx";
import ShareModal from "./ShareModal.tsx";
import { deleteActivity, getActivities } from "../services/Api";
import type { Activity } from "../services/Api";
import { UI_LOCALE } from "../utils/time";

interface ActivitiesProps {
  onSessionExpired: () => void;
  onOpenReview: (id: number) => void;
}

export default function Activities({ onSessionExpired, onOpenReview }: Readonly<ActivitiesProps>) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0); // +1 = recharger les données
  const [formTarget, setFormTarget] = useState<Activity | "new" | null>(null);
  const [sharing, setSharing] = useState<Activity | null>(null);

  useEffect(() => {
    getActivities()
      .then((list) => {
        setActivities(list);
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

  return (
    <div>
      <div className="d-flex justify-content-end mb-3">
        <button type="button" className="btn btn-primary" onClick={() => setFormTarget("new")}>
          <i className="bi bi-plus-lg me-1"></i>Add activity
        </button>
      </div>

      {isLoading && <p>Loading...</p>}
      {error && <div className="alert alert-danger">{error}</div>}
      {!isLoading && activities.length === 0 && <p className="text-muted">No activity yet.</p>}

      {activities.length > 0 && (
        <div className="table-responsive">
          <table className="table table-hover align-middle">
            <thead>
              <tr>
                <th>Date</th>
                <th>Title</th>
                <th>Sport</th>
                <th className="text-end">Duration</th>
                <th className="text-end">Distance</th>
                <th className="text-end">Avg HR</th>
                <th className="text-end">Calories</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {activities.map((a) => (
                <tr key={a.id}>
                  <td>{new Date(a.started_at).toLocaleDateString(UI_LOCALE)}</td>
                  <td>
                    <button
                      type="button"
                      className="btn p-0 border-0"
                      onClick={() => onOpenReview(a.id)}
                    >
                      {a.title || "-"}
                    </button>
                    {a.shared_by && (
                      <span className="badge bg-secondary ms-2">
                        <i className="bi bi-share me-1"></i>
                        Shared by {a.shared_by}
                      </span>
                    )}
                    {a.planned_activity !== null && (
                      <span className="badge bg-success ms-2">
                        <i className="bi bi-check-circle-fill me-1"></i>Planned
                      </span>
                    )}
                  </td>
                  <td>{a.sport_label}</td>
                  <td className="text-end">{a.duration_minutes} min</td>
                  <td className="text-end">{a.distance_km !== null ? `${a.distance_km} km` : "-"}</td>
                  <td className="text-end">{a.avg_heart_rate !== null ? `${a.avg_heart_rate} bpm` : "-"}</td>
                  <td className="text-end">{a.calories !== null ? `${a.calories} kcal` : "-"}</td>
                  <td className="text-end text-nowrap">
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
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sharing && <ShareModal activity={sharing} onClose={() => setSharing(null)} onSessionExpired={onSessionExpired} />}

      {formTarget !== null && (
        <ActivityForm
          activity={formTarget === "new" ? undefined : formTarget}
          defaultStatus="done"
          onSaved={() => { setFormTarget(null); reload(); }}
          onCancel={() => setFormTarget(null)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
