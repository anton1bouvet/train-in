import { useEffect, useState } from "react";
import type { SyntheticEvent } from "react";
import { createTeam, getFriends, updateTeam } from "../services/Api";
import type { FriendUser, Team } from "../services/Api";

interface TeamFormProps {
  team?: Team;
  onSaved: () => void;
  onCancel: () => void;
  onSessionExpired: () => void;
}

export default function TeamForm({ team, onSaved, onCancel, onSessionExpired }: Readonly<TeamFormProps>) {
  const [name, setName] = useState(team?.name ?? "");
  const [memberIds, setMemberIds] = useState<number[]>(team?.members.map((m) => m.id) ?? []);
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    getFriends()
      .then((data) => setFriends(data.friends.map((f) => f.user)))
      .catch(() => setFriends([]));
  }, []);

  const toggle = (id: number) =>
    setMemberIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      if (team) await updateTeam(team.id, { name: name.trim(), member_ids: memberIds });
      else await createTeam({ name: name.trim(), member_ids: memberIds });
      onSaved();
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message.replace(/^(name|member_ids): /, ""));
      setIsSaving(false);
    }
  };

  return (
    <div className="modal d-block" tabIndex={-1} style={{ backgroundColor: "rgba(0, 0, 0, 0.5)" }}>
      <div className="modal-dialog modal-dialog-scrollable">
        <form className="modal-content" onSubmit={handleSubmit}>
          <div className="modal-header">
            <h5 className="modal-title">{team ? "Edit team" : "New team"}</h5>
            <button type="button" className="btn-close" aria-label="Close" onClick={onCancel}></button>
          </div>

          <div className="modal-body">
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="mb-3">
              <label htmlFor="team-name" className="form-label">Name</label>
              <input id="team-name" className="form-control" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
            </div>

            <div className="form-label">Members</div>
            {friends.length === 0 ? (
              <p className="text-muted small">You have no friends yet. Add some in the Friends page first.</p>
            ) : (
              <div className="border rounded p-2">
                {friends.map((f) => (
                  <div key={f.id} className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id={`member-${f.id}`}
                      checked={memberIds.includes(f.id)}
                      onChange={() => toggle(f.id)}
                    />
                    <label className="form-check-label" htmlFor={`member-${f.id}`}>{f.username}</label>
                  </div>
                ))}
              </div>
            )}
            <div className="form-text">A team is a private list of your friends, to invite them all at once to an event.</div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-outline-secondary" onClick={onCancel} disabled={isSaving}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>{isSaving ? "Saving..." : "Save"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
