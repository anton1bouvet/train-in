import { useEffect, useState } from "react";
import TeamForm from "./TeamForm.tsx";
import { deleteTeam, getTeams } from "../services/Api";
import type { Team } from "../services/Api";

interface TeamsProps {
  onSessionExpired: () => void;
}

export default function Teams({ onSessionExpired }: TeamsProps) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0);
  const [formTarget, setFormTarget] = useState<Team | "new" | null>(null);

  useEffect(() => {
    getTeams()
      .then((list) => {
        setTeams(list);
        setError(null);
      })
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      })
      .finally(() => setIsLoading(false));
  }, [version, onSessionExpired]);

  const handleDelete = async (team: Team) => {
    if (!window.confirm(`Delete the team "${team.name}"? Your friends are not affected.`)) return;
    try {
      await deleteTeam(team.id);
      setVersion((v) => v + 1);
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message);
    }
  };

  return (
    <div style={{ maxWidth: 820 }}>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <p className="text-muted mb-0">Private lists of friends, to invite everyone at once to an event.</p>
        <button type="button" className="btn btn-primary text-nowrap ms-3" onClick={() => setFormTarget("new")}>
          <i className="bi bi-plus-lg me-1"></i>
          New team
        </button>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {isLoading && <p>Loading...</p>}
      {!isLoading && teams.length === 0 && <p className="text-muted">No team yet. Create one with your friends.</p>}

      <div className="row g-3">
        {teams.map((t) => (
          <div key={t.id} className="col-12 col-md-6">
            <div className="card h-100 shadow-sm">
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-start mb-2">
                  <h5 className="card-title mb-0">
                    <i className="bi bi-people-fill me-2"></i>
                    {t.name}
                  </h5>
                  <span className="text-nowrap ms-2">
                    <button type="button" className="btn btn-sm btn-outline-secondary me-1" aria-label="Edit" onClick={() => setFormTarget(t)}>
                      <i className="bi bi-pencil"></i>
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-danger" aria-label="Delete" onClick={() => handleDelete(t)}>
                      <i className="bi bi-trash"></i>
                    </button>
                  </span>
                </div>
                {t.members.length === 0 ? (
                  <p className="text-muted small mb-0">No member yet.</p>
                ) : (
                  <div className="d-flex flex-wrap gap-1">
                    {t.members.map((m) => (
                      <span key={m.id} className="badge bg-secondary">{m.username}</span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {formTarget !== null && (
        <TeamForm
          team={formTarget === "new" ? undefined : formTarget}
          onSaved={() => { setFormTarget(null); setVersion((v) => v + 1); }}
          onCancel={() => setFormTarget(null)}
          onSessionExpired={onSessionExpired}
        />
      )}
    </div>
  );
}
