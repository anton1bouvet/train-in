import { useEffect, useState } from "react";
import ActivityForm from "./ActivityForm.tsx";
import CommentsSection from "./CommentsSection.tsx";
import ShareModal from "./ShareModal.tsx";
import { getActivityReview } from "../services/Api";
import type { Activity, ActivityReview as Review } from "../services/Api";
import { formatDateTime, getPlannedState, getVerdict, plannedStateStyle } from "../utils/activity";

interface ActivityReviewProps {
  id: number;
  onBack: () => void;
  onSessionExpired: () => void;
}

interface Row {
  label: string;
  unit: string;
  planned: number;
  done: number;
}

function Stat({ label, value }: { label: string; value: string | number | null }) {
  if (value === null || value === "") return null;
  return (
    <div className="col-6">
      <div className="text-muted small">{label}</div>
      <div className="fw-semibold">{value}</div>
    </div>
  );
}

export default function ActivityReview({ id, onBack, onSessionExpired }: ActivityReviewProps) {
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0); // +1 = recharger les données
  const [editing, setEditing] = useState<Activity | null>(null);
  const [sharing, setSharing] = useState<Activity | null>(null);

  useEffect(() => {
    getActivityReview(id)
      .then((data) => {
        setReview(data);
        setError(null);
      })
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => setIsLoading(false));
  }, [id, version, onSessionExpired]);

  if (isLoading) return <p>Loading...</p>;
  if (error) return <div className="alert alert-danger">{error}</div>;
  if (!review) return null;

  const { planned, done } = review;

  const isOwner = review.is_owner !== false;


  const rows: Row[] = [];
  if (planned && done) {
    rows.push({ label: "Duration", unit: "min", planned: planned.duration_minutes, done: done.duration_minutes });
    if (planned.distance_km !== null && done.distance_km !== null && planned.distance_km > 0) {
      rows.push({ label: "Distance", unit: "km", planned: planned.distance_km, done: done.distance_km });
    }
  }
  const averageRatio = rows.length > 0 ? rows.reduce((sum, r) => sum + r.done / r.planned, 0) / rows.length : null;
  const overall = averageRatio !== null ? getVerdict(averageRatio) : null;

  const title = done?.title || planned?.title || done?.sport_label || planned?.sport_label;

  return (
    <div style={{ maxWidth: 900 }}>
      <button type="button" className="btn btn-link px-0 mb-2" onClick={onBack}>
        <i className="bi bi-arrow-left me-1"></i>
        Back
      </button>

      <div className="d-flex align-items-center mb-3">
        <h4 className="mb-0 me-3">{title}</h4>
        {planned && done && <span className="badge bg-success"><i className="bi bi-check-circle-fill me-1"></i>Completed</span>}
        {planned && !done && (
          <span className={`badge ${plannedStateStyle[getPlannedState(planned)].badge}`}>
            {plannedStateStyle[getPlannedState(planned)].label}
          </span>
        )}
        {!planned && done && <span className="badge bg-secondary">Not planned</span>}
        {planned?.proposed_by && <span className="badge bg-info text-dark ms-2">Proposed by {planned.proposed_by}</span>}
        {(done?.shared_by ?? planned?.shared_by) && (
          <span className="badge bg-secondary ms-2">
            <i className="bi bi-share me-1"></i>
            Shared by {done?.shared_by ?? planned?.shared_by}
          </span>
        )}
      </div>
      {!isOwner && (
        <p className="text-muted">
          <i className="bi bi-person me-1"></i>
          Session of <strong>{(done ?? planned)?.owner}</strong> (read only)
        </p>
      )}

      {planned && done && planned.sport_type !== done.sport_type && (
        <div className="alert alert-warning">
          Different sport: {planned.sport_label} was planned, {done.sport_label} was done.
        </div>
      )}

      {rows.length > 0 && overall && averageRatio !== null && (
        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <div className="d-flex align-items-center justify-content-between mb-3">
              <h6 className="text-muted text-uppercase small mb-0">Planned vs done</h6>
              <span className={`badge ${overall.badge}`}>
                {overall.label} ({Math.round(averageRatio * 100)}%)
              </span>
            </div>
            {rows.map((r) => {
              const ratio = r.done / r.planned;
              const verdict = getVerdict(ratio);
              return (
                <div key={r.label} className="mb-3">
                  <div className="d-flex justify-content-between small">
                    <span className="fw-semibold">{r.label}</span>
                    <span>
                      {r.done} / {r.planned} {r.unit} ({Math.round(ratio * 100)}%)
                    </span>
                  </div>
                  <div className="progress" style={{ height: 10 }}>
                    <div
                      className={`progress-bar ${verdict.bar}`}
                      style={{ width: `${Math.min(ratio, 1) * 100}%` }}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="row g-3">

        {planned && (
          <div className="col-12 col-md-6">
            <div className="card h-100 shadow-sm border-primary">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="text-muted text-uppercase small mb-0"><i className="bi bi-clipboard-check me-2"></i>Planned</h6>
                  {isOwner && (
                    <span>
                      <button type="button" className="btn btn-sm btn-outline-secondary me-1" aria-label="Share" onClick={() => setSharing(planned)}>
                        <i className="bi bi-share"></i>
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Edit" onClick={() => setEditing(planned)}>
                        <i className="bi bi-pencil"></i>
                      </button>
                    </span>
                  )}
                </div>
                <p className="text-muted small">{planned.sport_label} · {formatDateTime(planned.started_at)}</p>
                <div className="row g-3">
                  <Stat label="Duration" value={`${planned.duration_minutes} min`} />
                  <Stat label="Distance" value={planned.distance_km !== null ? `${planned.distance_km} km` : null} />
                </div>
                {planned.notes && <p className="mt-3 mb-0">{planned.notes}</p>}
              </div>
            </div>
          </div>
        )}


        {done ? (
          <div className="col-12 col-md-6">
            <div className="card h-100 shadow-sm border-success">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center mb-3">
                  <h6 className="text-muted text-uppercase small mb-0"><i className="bi bi-lightning-charge me-2"></i>Done</h6>
                  {isOwner && (
                    <span>
                      <button type="button" className="btn btn-sm btn-outline-secondary me-1" aria-label="Share" onClick={() => setSharing(done)}>
                        <i className="bi bi-share"></i>
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Edit" onClick={() => setEditing(done)}>
                        <i className="bi bi-pencil"></i>
                      </button>
                    </span>
                  )}
                </div>
                <p className="text-muted small">{done.sport_label} · {formatDateTime(done.started_at)}</p>
                <div className="row g-3">
                  <Stat label="Duration" value={`${done.duration_minutes} min`} />
                  <Stat label="Distance" value={done.distance_km !== null ? `${done.distance_km} km` : null} />
                  <Stat label="Avg heart rate" value={done.avg_heart_rate !== null ? `${done.avg_heart_rate} bpm` : null} />
                  <Stat label="Max heart rate" value={done.max_heart_rate !== null ? `${done.max_heart_rate} bpm` : null} />
                  <Stat label="Calories" value={done.calories !== null ? `${done.calories} kcal` : null} />
                  <Stat label="Elevation" value={done.elevation_gain_m !== null ? `${done.elevation_gain_m} m` : null} />
                  <Stat label="Perceived effort" value={done.perceived_effort !== null ? `${done.perceived_effort} / 10` : null} />
                </div>
                {done.notes && <p className="mt-3 mb-0">{done.notes}</p>}
              </div>
            </div>
          </div>
        ) : (
          <div className="col-12 col-md-6">
            <div className="card h-100 border-secondary border-opacity-50">
              <div className="card-body text-muted">
                <h6 className="text-uppercase small">Done</h6>
                <p className="mb-0">
                  Nothing done yet for this session. To complete it, add or edit a completed activity and
                  select this session in "Planned session accomplished".
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {(done ?? planned) && (
        <CommentsSection
          activityIds={[planned?.id, done?.id].filter((x): x is number => x !== undefined)}
          targetId={(done ?? planned)!.id}
          isOwner={isOwner}
          onSessionExpired={onSessionExpired}
        />
      )}

      {sharing && <ShareModal activity={sharing} onClose={() => setSharing(null)} onSessionExpired={onSessionExpired} />}

      {editing && (
        <ActivityForm
          activity={editing}
          onSaved={() => { setEditing(null); setVersion((v) => v + 1); }}
          onCancel={() => setEditing(null)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
