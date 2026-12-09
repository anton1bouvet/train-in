import type { ReactNode } from "react";

interface CardProps {
  title: string;
  icon: string;
  children?: ReactNode;
  onClick?: () => void;
  isLoading?: boolean;
  error?: string | null;
  size?: "normal" | "wide";
}


const columnClass = {
  normal: "col-12 col-md-6 col-xl-4",
  wide: "col-12",
};


export default function Card({ title, icon, children, onClick, isLoading = false, error = null, size = "normal" }: Readonly<CardProps>) {
  const clickable = onClick !== undefined;

  const renderBody = () => {
    if (isLoading) return <p className="text-muted mb-0">Loading...</p>;
    if (error) return <p className="text-danger mb-0">{error}</p>;
    return children;
  };

  return (
    <div className={columnClass[size]}>
      <div className="card h-100 shadow-sm position-relative">
        {clickable && (
          // Real button stretched over the whole card (Bootstrap "stretched-link"):
          // keyboard-activatable like any button, and real controls inside the card
          // (chips, period selector, action buttons) stay clickable above the
          // overlay thanks to the .card .btn z-index rule in index.css.
          <button type="button" className="stretched-link btn p-0 border-0" onClick={onClick}>
            <span className="visually-hidden">Open {title}</span>
          </button>
        )}
        <div className="card-body">
          <div className="d-flex align-items-center justify-content-between mb-3">
            <h6 className="text-muted text-uppercase small mb-0">
              <i className={`bi ${icon} me-2`}></i>
              {title}
            </h6>
            {clickable && <i className="bi bi-chevron-right text-muted"></i>}
          </div>
          {renderBody()}
        </div>
      </div>
    </div>
  );
}
