import { useEffect, useRef, useState } from "react";
import { getConversations, getThread, sendMessage } from "../services/Api";
import type { ChatMessage, Conversation } from "../services/Api";
import { UI_LOCALE } from "../utils/time";

interface MessagesProps {
  onSessionExpired: () => void;
  initialUserId?: number | null;
}

const REFRESH_MS = 5000;


function formatTime(iso: string): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(UI_LOCALE, { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(UI_LOCALE)} ${time}`;
}

function conversationPreview(lastMessage: { from_me: boolean; text: string } | null): string {
  if (lastMessage === null) return "No message yet";
  return lastMessage.from_me ? `You: ${lastMessage.text}` : lastMessage.text;
}

export default function Messages({ onSessionExpired, initialUserId = null }: Readonly<MessagesProps>) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(initialUserId);
  const [thread, setThread] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [version, setVersion] = useState(0); // +1 = recharger tout de suite
  const scrollRef = useRef<HTMLDivElement>(null);


  useEffect(() => {
    let cancelled = false;
    const handleError = (err: Error) => {
      if (cancelled) return;
      if (err.message === "Session expired") onSessionExpired();
      else setError(err.message);
    };
    const load = () => {
      getConversations()
        .then((list) => {
          if (cancelled) return;
          setConversations(list);
          setError(null);
        })
        .catch(handleError)
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
      if (selectedId !== null) {
        getThread(selectedId)
          .then((messages) => {
            if (!cancelled) setThread(messages);
          })
          .catch(handleError);
      }
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [selectedId, version, onSessionExpired]);


  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [thread.length, selectedId]);

  const selectConversation = (id: number | null) => {
    setSelectedId(id);
    setThread([]);
    setText("");
  };

  const handleSend = async () => {
    const message = text.trim();
    if (message === "" || selectedId === null) return;
    setError(null);
    try {
      const sent = await sendMessage(selectedId, message);
      setThread((t) => [...t, sent]);
      setText("");
      setVersion((v) => v + 1); // met à jour l'aperçu dans la liste
    } catch (err) {
      const errorMessage = (err as Error).message;
      if (errorMessage === "Session expired") onSessionExpired();
      else setError(errorMessage.replace(/^text: /, ""));
    }
  };

  const selected = conversations.find((c) => c.user.id === selectedId);

  return (
    <div className="row g-3" style={{ maxWidth: 1000 }}>
      {/* Liste des conversations (cachée sur mobile quand une conversation est ouverte) */}
      <div className={`col-12 col-md-4 ${selectedId !== null ? "d-none d-md-block" : ""}`}>
        {isLoading && <p>Loading...</p>}
        {!isLoading && conversations.length === 0 && (
          <p className="text-muted">No friends yet. Add some in the Friends page to start chatting.</p>
        )}
        <div className="list-group">
          {conversations.map((c) => (
            <button
              key={c.user.id}
              type="button"
              className={`list-group-item list-group-item-action ${c.user.id === selectedId ? "active" : ""}`}
              onClick={() => selectConversation(c.user.id)}
            >
              <div className="d-flex justify-content-between align-items-center">
                <span className={c.unread > 0 ? "fw-bold" : ""}>
                  <i className="bi bi-person-circle me-2"></i>
                  {c.user.username}
                </span>
                {c.unread > 0 && <span className="badge bg-danger rounded-pill">{c.unread}</span>}
              </div>
              <small className={`d-block text-truncate ${c.user.id === selectedId ? "" : "text-muted"}`}>
                {conversationPreview(c.last_message)}
              </small>
            </button>
          ))}
        </div>
      </div>


      <div className={`col-12 col-md-8 ${selectedId === null ? "d-none d-md-block" : ""}`}>
        {selectedId === null ? (
          <p className="text-muted">Select a conversation.</p>
        ) : (
          <div className="card shadow-sm">
            <div className="card-header d-flex align-items-center">
              <button type="button" className="btn btn-sm btn-link d-md-none me-2 p-0" aria-label="Back" onClick={() => selectConversation(null)}>
                <i className="bi bi-arrow-left"></i>
              </button>
              <strong>{selected?.user.username ?? "Conversation"}</strong>
            </div>

            <div ref={scrollRef} className="card-body" style={{ height: "55vh", overflowY: "auto" }}>
              {error && <div className="alert alert-danger">{error}</div>}
              {thread.length === 0 && <p className="text-muted">No message yet. Say hello!</p>}
              {thread.map((m) => (
                <div key={m.id} className={`d-flex mb-2 ${m.from_me ? "justify-content-end" : ""}`}>
                  <div style={{ maxWidth: "75%" }}>
                    <div
                      className={`rounded px-3 py-2 ${m.from_me ? "bg-primary text-white" : "bg-body-secondary"}`}
                      style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                    >
                      {m.text}
                    </div>
                    <small className={`text-muted d-block ${m.from_me ? "text-end" : ""}`} style={{ fontSize: 11 }}>
                      {formatTime(m.created_at)}
                    </small>
                  </div>
                </div>
              ))}
            </div>

            <div className="card-footer d-flex gap-2">
              <textarea
                className="form-control"
                rows={1}
                maxLength={1000}
                placeholder="Write a message..."
                value={text}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => {
                  // Entrée envoie, Maj+Entrée fait un retour à la ligne
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void handleSend();
                  }
                }}
              />
              <button type="button" className="btn btn-primary" disabled={text.trim() === ""} onClick={() => { void handleSend(); }}>
                <i className="bi bi-send"></i>
                <span className="visually-hidden">Send</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
