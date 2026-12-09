import { useEffect, useState } from "react";
import { acceptFriendRequest, getFriends, removeFriend, sendFriendRequest } from "../services/Api";
import type { FriendItem, FriendsData } from "../services/Api";

interface FriendsProps {
  onSessionExpired: () => void;
  onMessage: (userId: number) => void;
}

export default function Friends({ onSessionExpired, onMessage }: Readonly<FriendsProps>) {
  const [data, setData] = useState<FriendsData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [username, setUsername] = useState("");

  useEffect(() => {
    getFriends()
      .then(setData)
      .catch((err: Error) => {
        if (err.message === "Session expired") onSessionExpired();
        else setError(err.message);
      });
  }, [onSessionExpired]);


  const run = async (action: () => Promise<FriendsData>): Promise<FriendsData | null> => {
    setError(null);
    setNotice(null);
    try {
      const fresh = await action();
      setData(fresh);
      return fresh;
    } catch (err) {
      const message = (err as Error).message;
      if (message === "Session expired") onSessionExpired();
      else setError(message.replace(/^username: /, "")); // enlève le préfixe technique du champ
      return null;
    }
  };

  const handleAdd = async () => {
    const name = username.trim();
    if (name === "") return;
    const fresh = await run(() => sendFriendRequest(name));
    if (!fresh) return;
    setUsername("");
    // Si l'autre personne avait déjà envoyé une demande, on est directement amis
    const nowFriends = fresh.friends.some((f) => f.user.username.toLowerCase() === name.toLowerCase());
    setNotice(nowFriends ? `You are now friends with ${name}.` : `Request sent to ${name}.`);
  };

  const handleRemove = (item: FriendItem) => {
    if (window.confirm(`Remove ${item.user.username} from your friends?`)) void run(() => removeFriend(item.id));
  };

  return (
    <div style={{ maxWidth: 720 }}>
      {error && <div className="alert alert-danger">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="card shadow-sm mb-4">
        <div className="card-body">
          <h6 className="text-muted text-uppercase small mb-3">Add a friend</h6>
          <div className="input-group">
            <input
              className="form-control"
              placeholder="Username"
              aria-label="Friend's username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") void handleAdd(); }}
            />
            <button type="button" className="btn btn-primary" disabled={username.trim() === ""} onClick={() => { void handleAdd(); }}>
              <i className="bi bi-person-plus me-1"></i>Send request
            </button>
          </div>
        </div>
      </div>

      {!data && !error && <p>Loading...</p>}

      {data && data.incoming.length > 0 && (
        <div className="card shadow-sm border-primary mb-4">
          <div className="card-body">
            <h6 className="text-primary text-uppercase small mb-3">
              Friend requests ({data.incoming.length})
            </h6>
            <ul className="list-group list-group-flush">
              {data.incoming.map((r) => (
                <li key={r.id} className="list-group-item d-flex justify-content-between align-items-center px-0">
                  <span>
                    <i className="bi bi-person-circle me-2"></i>
                    {r.user.username}
                  </span>
                  <span>
                    <button type="button" className="btn btn-sm btn-success me-2" onClick={() => { void run(() => acceptFriendRequest(r.id)); }}>
                      Accept
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => { void run(() => removeFriend(r.id)); }}>
                      Decline
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {data && (
        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <h6 className="text-muted text-uppercase small mb-3">My friends ({data.friends.length})</h6>
            {data.friends.length === 0 ? (
              <p className="text-muted mb-0">No friends yet. Send a request with a username above.</p>
            ) : (
              <ul className="list-group list-group-flush">
                {data.friends.map((f) => (
                  <li key={f.id} className="list-group-item d-flex justify-content-between align-items-center px-0">
                    <span>
                      <i className="bi bi-person-circle me-2"></i>
                      {f.user.username}
                    </span>
                    <span>
                      <button type="button" className="btn btn-sm btn-outline-primary me-2" onClick={() => onMessage(f.user.id)}>
                        <i className="bi bi-chat-dots me-1"></i>Message
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => handleRemove(f)}>
                        Remove
                      </button>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {data && data.outgoing.length > 0 && (
        <div className="card shadow-sm mb-4">
          <div className="card-body">
            <h6 className="text-muted text-uppercase small mb-3">Sent requests ({data.outgoing.length})</h6>
            <ul className="list-group list-group-flush">
              {data.outgoing.map((r) => (
                <li key={r.id} className="list-group-item d-flex justify-content-between align-items-center px-0">
                  <span>
                    <i className="bi bi-person-circle me-2"></i>
                    {r.user.username}
                    <span className="badge bg-secondary ms-2">Pending</span>
                  </span>
                  <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => { void run(() => removeFriend(r.id)); }}>
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
