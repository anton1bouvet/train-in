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


export default function Card({ title, icon, children, onClick, isLoading = false, error = null, size = "normal" }: CardProps) {
  const clickable = onClick !== undefined;

  const renderBody = () => {
    if (isLoading) return <p className="text-muted mb-0">Loading...</p>;
    if (error) return <p className="text-danger mb-0">{error}</p>;
    return children;
  };

  return (
    <div className={columnClass[size]}>
      <div
        className="card h-100 shadow-sm"
        style={clickable ? { cursor: "pointer" } : undefined}
        onClick={onClick}
        // accessibilité clavier pour les cards cliquables
        role={clickable ? "button" : undefined}
        tabIndex={clickable ? 0 : undefined}
        onKeyDown={clickable ? (e) => { if (e.key === "Enter") onClick(); } : undefined}
      >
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
