interface NavItemProps {
    icon: string;
    label: string;
    isActive: boolean;
    isCollapsed?: boolean;
    onClick: () => void;
}

export default function NavItem({
                                    icon,
                                    label,
                                    isActive,
                                    isCollapsed = false,
                                    onClick,
                                }: Readonly<NavItemProps>) {
    return (
        <li className="nav-item">
            <button
                type="button"
                onClick={onClick}

                title={isCollapsed ? label : undefined}

                className={`nav-link d-flex align-items-center text-start w-100 ${
                    isCollapsed ? "justify-content-center px-0" : "gap-2"
                } ${isActive ? "active" : ""}`}
            >
                <i className={`bi ${icon} fs-5`}></i>

                {!isCollapsed && <span>{label}</span>}
            </button>
        </li>
    );
}
