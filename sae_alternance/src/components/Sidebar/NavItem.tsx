//Children sidebar element

//defines our component shape
interface NavItemProps {
    icon: string;
    label: string;
    isActive: boolean;
    isCollapsed?: boolean;
    onClick: () => void;
}

//creates component from sidebar info
export default function NavItem({
                                    icon,
                                    label,
                                    isActive,
                                    isCollapsed = false,
                                    onClick,
                                }: NavItemProps) {
    return (
        <li className="nav-item">
            <button
                type="button"
                onClick={onClick}

                title={isCollapsed ? label : undefined}

                className={`nav-link d-flex align-items-center gap-2 text-start w-100 ${
                    isActive ? "active" : "text-secondary"
                }`}
            >
                <i className={`bi ${icon} fs-5`}></i>

                {!isCollapsed && <span>{label}</span>}
            </button>
        </li>
    );
}
