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

function Stat({ label, value }: Readonly<{ label: string; value: string | number | null }>) {
  if (value === null || value === "") return null;
  return (
    <div className="col-6">
      <div className="text-muted small">{label}</div>
      <div className="fw-semibold">{value}</div>
    </div>
  );
}

// Lignes comparables entre séance prévue et réalisée (unités identiques)
function buildRows(planned: Activity | null, done: Activity | null): Row[] {
  const rows: Row[] = [];
  if (planned !== null && done !== null) {
    rows.push({ label: "Duration", unit: "min", planned: planned.duration_minutes, done: done.duration_minutes });
    if (planned.distance_km !== null && done.distance_km !== null && planned.distance_km > 0) {
      rows.push({ label: "Distance", unit: "km", planned: planned.distance_km, done: done.distance_km });
    }
  }
  return rows;
}

// Titre affiché : celui de la séance réalisée, sinon de la prévue
function sessionTitle(planned: Activity | null, done: Activity | null): string | undefined {
  return done?.title || planned?.title || done?.sport_label || planned?.sport_label;
}

const numStat = (value: number | null, format: (n: number) => string): string | null =>
  value !== null ? format(value) : null;

// Carte séance "Planned" ou "Done" : même structure, bordure et stats selon le type
function SessionCard({ kind, activity, isOwner, onShare, onEdit }: Readonly<{
  kind: "planned" | "done";
  activity: Activity;
  isOwner: boolean;
  onShare: () => void;
  onEdit: () => void;
}>) {
  const heading = kind === "done" ? "Done" : "Planned";
  const icon = kind === "done" ? "bi-lightning-charge" : "bi-clipboard-check";
  const borderClass = kind === "done" ? "border-success" : "border-primary";
  const stats: { label: string; value: string | null }[] = [
    { label: "Duration", value: `${activity.duration_minutes} min` },
    { label: "Distance", value: numStat(activity.distance_km, (n) => `${n} km`) },
  ];
  if (kind === "done") {
    stats.push(
      { label: "Avg heart rate", value: numStat(activity.avg_heart_rate, (n) => `${n} bpm`) },
      { label: "Max heart rate", value: numStat(activity.max_heart_rate, (n) => `${n} bpm`) },
      { label: "Calories", value: numStat(activity.calories, (n) => `${n} kcal`) },
      { label: "Elevation", value: numStat(activity.elevation_gain_m, (n) => `${n} m`) },
      { label: "Perceived effort", value: numStat(activity.perceived_effort, (n) => `${n} / 10`) },
    );
  }

  return (
    <div className="col-12 col-md-6">
      <div className={`card h-100 shadow-sm ${borderClass}`}>
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="text-muted text-uppercase small mb-0">
              <i className={`bi ${icon} me-2`}></i>{heading}
            </h6>
            {isOwner && (
              <span>
                <button type="button" className="btn btn-sm btn-outline-secondary me-1" aria-label="Share" onClick={onShare}>
                  <i className="bi bi-share"></i>
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary" aria-label="Edit" onClick={onEdit}>
                  <i className="bi bi-pencil"></i>
                </button>
              </span>
            )}
          </div>
          <p className="text-muted small">{activity.sport_label} · {formatDateTime(activity.started_at)}</p>
          <div className="row g-3">
            {stats.map((s) => (
              <Stat key={s.label} label={s.label} value={s.value} />
            ))}
          </div>
          {activity.notes && <p className="mt-3 mb-0">{activity.notes}</p>}
        </div>
      </div>
    </div>
  );
}

function EmptyDoneCard() {
  return (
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
  );
}

// Badges d'état au-dessus de la fiche (terminée, prévue, partagée, proposée…)
function ReviewHeader({ planned, done }: Readonly<{ planned: Activity | null; done: Activity | null }>) {
  return (
    <div className="d-flex align-items-center mb-3">
      <h4 className="mb-0 me-3">{sessionTitle(planned, done)}</h4>
      {planned !== null && done !== null && (
        <span className="badge bg-success"><i className="bi bi-check-circle-fill me-1"></i>Completed</span>
      )}
      {planned !== null && done === null && (
        <span className={`badge ${plannedStateStyle[getPlannedState(planned)].badge}`}>
          {plannedStateStyle[getPlannedState(planned)].label}
        </span>
      )}
      {planned === null && done !== null && <span className="badge bg-secondary">Not planned</span>}
      {planned?.proposed_by && <span className="badge badge-mist ms-2">Proposed by {planned.proposed_by}</span>}
      {(done?.shared_by ?? planned?.shared_by) && (
        <span className="badge bg-secondary ms-2">
          <i className="bi bi-share me-1"></i>Shared by {done?.shared_by ?? planned?.shared_by}
        </span>
      )}
    </div>
  );
}

// Comparaison prévu / réalisé : verdict global + barre par unité comparable
function VerdictCard({ rows }: Readonly<{ rows: Row[] }>) {
  if (rows.length === 0) return null;

  const averageRatio = rows.reduce((sum, r) => sum + r.done / r.planned, 0) / rows.length;
  const overall = getVerdict(averageRatio);

  return (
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
  );
}

export default function ActivityReview({ id, onBack, onSessionExpired }: Readonly<ActivityReviewProps>) {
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
  const rows = buildRows(planned, done);

  return (
    <div style={{ maxWidth: 900 }}>
      <button type="button" className="btn btn-link px-0 mb-2" onClick={onBack}>
        <i className="bi bi-arrow-left me-1"></i>Back
      </button>

      <ReviewHeader planned={planned} done={done} />
      {!isOwner && (
        <p className="text-muted">
          <i className="bi bi-person me-1"></i>Session of <strong>{(done ?? planned)?.owner}</strong> (read only)
        </p>
      )}

      {planned !== null && done !== null && planned.sport_type !== done.sport_type && (
        <div className="alert alert-warning">
          Different sport: {planned.sport_label} was planned, {done.sport_label} was done.
        </div>
      )}

      <VerdictCard rows={rows} />

      <div className="row g-3">
        {planned && (
          <SessionCard
            kind="planned"
            activity={planned}
            isOwner={isOwner}
            onShare={() => setSharing(planned)}
            onEdit={() => setEditing(planned)}
          />
        )}

        {done ? (
          <SessionCard
            kind="done"
            activity={done}
            isOwner={isOwner}
            onShare={() => setSharing(done)}
            onEdit={() => setEditing(done)}
          />
        ) : (
          <EmptyDoneCard />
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
