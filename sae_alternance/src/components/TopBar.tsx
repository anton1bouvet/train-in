import NotificationBell from "./NotificationBell.tsx";
import type { NotificationItem } from "../services/Api";

interface TopBarProps {
  title: string;
  onLogout: () => void;
  onNotificationClick: (notification: NotificationItem) => void;
  onSessionExpired: () => void;
  onProfileClick: () => void;
}

export default function TopBar({ title, onLogout, onNotificationClick, onSessionExpired, onProfileClick }: Readonly<TopBarProps>) {
  return (
    <div className="d-flex align-items-center justify-content-between border-bottom px-4 py-3">
      <button
        type="button"
        className="btn btn-outline-secondary d-md-none me-2"
        data-bs-toggle="offcanvas"
        data-bs-target="#mobileSidebar"
      >
        <i className="bi bi-list"></i>
      </button>

      <h5 className="m-0 fw-bold">{title}</h5>

      <div className="d-flex align-items-center">
        <NotificationBell onNotificationClick={onNotificationClick} onSessionExpired={onSessionExpired} />
        <button
          type="button"
          className="btn btn-outline-secondary btn-sm me-2"
          aria-label="My profile"
          onClick={onProfileClick}
        >
          <i className="bi bi-person-circle"></i>
        </button>
        {/* Icon-only on small screens so the bar never overflows the viewport */}
        <button
          type="button"
          className="btn btn-outline-danger btn-sm"
          onClick={onLogout}
          aria-label="Log out"
        >
          <i className="bi bi-box-arrow-right me-md-1"></i>
          <span className="d-none d-md-inline">Log out</span>
        </button>
      </div>
    </div>
  );
}
