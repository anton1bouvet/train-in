import { useEffect, useRef, useState } from "react";
import { getEventMessages, sendEventMessage } from "../services/Api";
import type { EventChatMessage } from "../services/Api";
import { UI_LOCALE } from "../utils/time";

interface EventChannelProps {
  eventId: number;
  onSessionExpired: () => void;
}

const REFRESH_MS = 5000;


function formatTime(iso: string): string {
  const d = new Date(iso);
  const time = d.toLocaleTimeString(UI_LOCALE, { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString(UI_LOCALE)} ${time}`;
}


export default function EventChannel({ eventId, onSessionExpired }: Readonly<EventChannelProps>) {
  const [messages, setMessages] = useState<EventChatMessage[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      getEventMessages(eventId)
        .then((list) => {
          if (cancelled) return;
          setMessages(list);
          setError(null);
        })
        .catch((err: Error) => {
          if (cancelled) return;
          if (err.message === "Session expired") onSessionExpired();
          else setError(err.message);
        });
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [eventId, onSessionExpired]);


  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages.length]);

  const handleSend = async () => {
    const message = text.trim();
    if (message === "") return;
    setError(null);
    try {
      const sent = await sendEventMessage(eventId, message);
      setMessages((list) => [...list, sent]);
      setText("");
    } catch (err) {
      const errorMessage = (err as Error).message;
      if (errorMessage === "Session expired") onSessionExpired();
      else setError(errorMessage.replace(/^text: /, ""));
    }
  };

  return (
    <div className="card shadow-sm mb-4">
      <div className="card-header">
        <i className="bi bi-chat-square-text me-2"></i>Discussion
      </div>

      <div ref={scrollRef} className="card-body" style={{ height: 320, overflowY: "auto" }}>
        {error && <div className="alert alert-danger">{error}</div>}
        {messages.length === 0 && <p className="text-muted">No message yet. Start the discussion!</p>}
        {messages.map((m) => (
          <div key={m.id} className={`d-flex mb-2 ${m.from_me ? "justify-content-end" : ""}`}>
            <div style={{ maxWidth: "75%" }}>
              {!m.from_me && <small className="fw-semibold d-block">{m.author.username}</small>}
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
  );
}
