import { useEffect, useState } from "react";
import ActivityForm from "./ActivityForm.tsx";
import { getStudentActivities, getStudents } from "../services/Api";
import type { Activity, Student } from "../services/Api";
import { formatDateTime, getPlannedState, plannedStateStyle } from "../utils/activity";
import { UI_LOCALE } from "../utils/time";

interface StudentsProps {
  onSessionExpired: () => void;
  onOpenReview: (id: number) => void;
}

// Liste des activités d'un élève (vue du coach)
function StudentDetail({ student, onBack, onSessionExpired, onOpenReview }: Readonly<StudentsProps & { student: Student; onBack: () => void }>) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0); // +1 = recharger les données
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getStudentActivities(student.id)
      .then((list) => {
        if (cancelled) return;
        setActivities(list);
        setError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => { cancelled = true; };
  }, [student.id, version, onSessionExpired]);

  return (
    <div style={{ maxWidth: 820 }}>
      <button type="button" className="btn btn-link px-0 mb-2" onClick={onBack}>
        <i className="bi bi-arrow-left me-1"></i>All students
      </button>

      <div className="d-flex justify-content-between align-items-center mb-3">
        <h4 className="mb-0">{student.username}</h4>
        <button type="button" className="btn btn-primary" onClick={() => setShowForm(true)}>
          <i className="bi bi-plus-lg me-1"></i>Propose an activity
        </button>
      </div>

      {isLoading && <p>Loading...</p>}
      {error && <div className="alert alert-danger">{error}</div>}
      {!isLoading && activities.length === 0 && <p className="text-muted">No activity yet.</p>}

      <div className="list-group">
        {activities.map((a) => {
          // Séance prévue : à venir / accomplie / manquée. Séance réalisée : "Done"
          const state = a.status === "planned" ? plannedStateStyle[getPlannedState(a)] : null;
          return (
            <button
              key={a.id}
              type="button"
              className="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
              onClick={() => onOpenReview(a.id)}
            >
              <span>
                {a.title || a.sport_label}
                {a.proposed_by && <span className="badge badge-mist ms-2">Proposed</span>}
                <small className="text-muted d-block">
                  {a.sport_label} · {formatDateTime(a.started_at, true)} · {a.duration_minutes} min
                  {a.distance_km !== null && ` · ${a.distance_km} km`}
                </small>
              </span>
              <span className={`badge ${state ? state.badge : "bg-secondary"}`}>{state ? state.label : "Done"}</span>
            </button>
          );
        })}
      </div>

      {showForm && (
        <ActivityForm
          studentId={student.id}
          onSaved={() => { setShowForm(false); setVersion((v) => v + 1); }}
          onCancel={() => setShowForm(false)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}

// Page "My students" : la liste des élèves, puis le détail de l'un d'eux
export default function Students({ onSessionExpired, onOpenReview }: Readonly<StudentsProps>) {
  const [students, setStudents] = useState<Student[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<Student | null>(null);

  useEffect(() => {
    getStudents()
      .then(setStudents)
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => setIsLoading(false));
  }, [onSessionExpired]);

  if (selected) {
    return <StudentDetail student={selected} onBack={() => setSelected(null)} onSessionExpired={onSessionExpired} onOpenReview={onOpenReview} />;
  }

  return (
    <div style={{ maxWidth: 820 }}>
      {isLoading && <p>Loading...</p>}
      {error && <div className="alert alert-danger">{error}</div>}
      {!isLoading && !error && students.length === 0 && (
        <p className="text-muted">
          No students yet. A student adds you as their coach from the Home page, by entering your username.
        </p>
      )}

      <div className="row g-3">
        {students.map((s) => (
          <div key={s.id} className="col-12 col-md-6">
            <button type="button" className="card h-100 shadow-sm w-100 text-start" onClick={() => setSelected(s)}>
              <div className="card-body">
                <h5 className="card-title">
                  <i className="bi bi-person-circle me-2"></i>
                  {s.username}
                </h5>
                <p className="mb-1 small">
                  Last activity:{" "}
                  {s.last_activity
                    ? `${s.last_activity.title} (${new Date(s.last_activity.started_at).toLocaleDateString(UI_LOCALE)})`
                    : "none"}
                </p>
                <p className="mb-0 small text-muted">{s.upcoming_planned} upcoming planned session(s)</p>
              </div>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
