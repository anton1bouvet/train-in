import { useCallback, useEffect, useRef, useState } from "react";
import { getNotifications, markNotificationsRead } from "../services/Api";
import type { NotificationItem, NotificationKind, NotificationsData } from "../services/Api";
import { computePanelPosition } from "../utils/popover";
import { timeAgo } from "../utils/time";

interface NotificationBellProps {
  onNotificationClick: (notification: NotificationItem) => void;
  onSessionExpired: () => void;
}

const REFRESH_MS = 10000;

const icons: Record<NotificationKind, string> = {
  friend_request: "bi-person-plus",
  friend_accepted: "bi-person-check",
  message: "bi-chat-dots",
  shared_activity: "bi-share",
  comment: "bi-chat-left-text",
  review: "bi-star",
  proposed_activity: "bi-clipboard-check",
  coach_added: "bi-mortarboard",
  event_invite: "bi-calendar-event",
  event_accepted: "bi-calendar-check",
  event_declined: "bi-calendar-x",
  event_message: "bi-chat-square-text",
  event_review: "bi-journal-text",
  event_updated: "bi-calendar-event",
  event_cancelled: "bi-calendar-x",
};

export default function NotificationBell({ onNotificationClick, onSessionExpired }: NotificationBellProps) {
  const [data, setData] = useState<NotificationsData>({ unread: 0, items: [] });
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<ReturnType<typeof computePanelPosition> | null>(null);


  const place = useCallback(() => {
    if (!buttonRef.current) return;
    setPosition(computePanelPosition(buttonRef.current.getBoundingClientRect(), window.innerWidth, window.innerHeight));
  }, []);

  const toggle = () => {
    if (!open) place();
    setOpen((o) => !o);
  };


  useEffect(() => {
    let cancelled = false;
    const load = () => {
      getNotifications()
        .then((result) => {
          if (!cancelled) setData(result);
        })
        .catch((err: Error) => {
          if (!cancelled && err.message === "Session expired") onSessionExpired();
        });
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [onSessionExpired]);


  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", close);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", close);
    };
  }, [open, place]);


  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  const handleClickItem = async (item: NotificationItem) => {
    setOpen(false);
    if (!item.read) {

      setData((d) => ({
        unread: Math.max(0, d.unread - 1),
        items: d.items.map((n) => (n.id === item.id ? { ...n, read: true } : n)),
      }));
      markNotificationsRead([item.id]).catch(() => {});
    }
    onNotificationClick(item);
  };

  const handleMarkAllRead = async () => {
    setData((d) => ({ unread: 0, items: d.items.map((n) => ({ ...n, read: true })) }));
    markNotificationsRead().catch(() => {});
  };

  return (
    <div ref={containerRef} className="position-relative d-inline-block me-2">
      <button
        ref={buttonRef}
        type="button"
        className="btn btn-outline-secondary btn-sm position-relative"
        aria-label="Notifications"
        onClick={toggle}
      >
        <i className={`bi ${data.unread > 0 ? "bi-bell-fill" : "bi-bell"}`}></i>
        {data.unread > 0 && (
          <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger">
            {data.unread > 99 ? "99+" : data.unread}
          </span>
        )}
      </button>

      {open && position && (
        <div
          className="dropdown-menu show p-0 shadow"
          style={{
            position: "fixed",
            top: position.top,
            left: position.left,
            width: position.width,
            maxHeight: position.maxHeight,
            overflowY: "auto",
            zIndex: 1050,
          }}
        >
          <div className="d-flex justify-content-between align-items-center px-3 py-2 border-bottom">
            <strong>Notifications</strong>
            {data.unread > 0 && (
              <button type="button" className="btn btn-link btn-sm p-0" onClick={handleMarkAllRead}>
                Mark all as read
              </button>
            )}
          </div>

          {data.items.length === 0 ? (
            <p className="text-muted text-center my-4">No notification yet.</p>
          ) : (
            <div className="list-group list-group-flush">
              {data.items.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  className={`list-group-item list-group-item-action d-flex gap-3 ${n.read ? "" : "bg-primary-subtle"}`}
                  onClick={() => handleClickItem(n)}
                >
                  <i className={`bi ${icons[n.kind]} fs-5 text-primary`}></i>
                  <span className="flex-grow-1">
                    <span className={`d-block ${n.read ? "" : "fw-semibold"}`}>{n.text}</span>
                    <small className="text-muted">{timeAgo(n.created_at)}</small>
                  </span>
                  {!n.read && <span className="badge bg-primary rounded-circle align-self-center">&nbsp;</span>}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
