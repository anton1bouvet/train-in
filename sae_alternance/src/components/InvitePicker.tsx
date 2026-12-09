import { useEffect, useState } from "react";
import { getFriends, getTeams } from "../services/Api";
import type { FriendUser, Team } from "../services/Api";

export interface InviteSelection {
  teamIds: number[];
  friendIds: number[];
}

interface InvitePickerProps {
  value: InviteSelection;
  onChange: (value: InviteSelection) => void;
  lockedFriendIds?: number[];
}

const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

// Choix des invités : des teams entières et/ou des amis un par un (charge ses propres listes)
export default function InvitePicker({ value, onChange, lockedFriendIds = [] }: Readonly<InvitePickerProps>) {
  const [friends, setFriends] = useState<FriendUser[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    Promise.all([getFriends(), getTeams()])
      .then(([data, teamList]) => {
        setFriends(data.friends.map((f) => f.user));
        setTeams(teamList);
      })
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  if (isLoading) return <p className="text-muted small mb-0">Loading friends...</p>;
  if (friends.length === 0) return <p className="text-muted small mb-0">Add friends first to invite them.</p>;

  return (
    <div className="border rounded p-2">
      {teams.length > 0 && (
        <>
          <div className="text-muted text-uppercase small mb-1">Teams</div>
          {teams.map((t) => (
            <div key={t.id} className="form-check">
              <input
                type="checkbox"
                className="form-check-input"
                id={`invite-team-${t.id}`}
                checked={value.teamIds.includes(t.id)}
                onChange={() => onChange({ ...value, teamIds: toggle(value.teamIds, t.id) })}
              />
              <label className="form-check-label" htmlFor={`invite-team-${t.id}`}>
                <i className="bi bi-people-fill me-1"></i>
                {t.name} <span className="text-muted">({t.members.length})</span>
              </label>
            </div>
          ))}
          <hr className="my-2" />
        </>
      )}

      <div className="text-muted text-uppercase small mb-1">Friends</div>
      {friends.map((f) => {
        const locked = lockedFriendIds.includes(f.id);
        return (
          <div key={f.id} className="form-check">
            <input
              type="checkbox"
              className="form-check-input"
              id={`invite-friend-${f.id}`}
              disabled={locked}
              checked={locked || value.friendIds.includes(f.id)}
              onChange={() => onChange({ ...value, friendIds: toggle(value.friendIds, f.id) })}
            />
            <label className="form-check-label" htmlFor={`invite-friend-${f.id}`}>
              {f.username}
              {locked && <span className="badge bg-secondary ms-2">Invited</span>}
            </label>
          </div>
        );
      })}
    </div>
  );
}
