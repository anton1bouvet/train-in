import { useState } from "react";
import NavItem from "./NavItem.tsx";
import { mainMenu, activityMenu, socialMenu } from "../../data/menuData.ts";
import type { MenuItem } from "../../data/menuData.ts";

interface SidebarProps {
    active: string;
    onSelect: (label: string) => void;
    isCoach: boolean;
}

const WIDTH_OPEN = 230; // sidebar width, expanded
const WIDTH_CLOSED = 70; // sidebar width, collapsed
export default function Sidebar({ active, onSelect, isCoach }: Readonly<SidebarProps>) {

    const [isCollapsed, setIsCollapsed] = useState(false);
    const renderMenu = (items: MenuItem[], collapsed: boolean) => (
        <ul className="nav nav-pills flex-column mb-3">
            {items.filter((item) => !item.coachOnly || isCoach).map((item) => (
                <NavItem
                    key={item.label}
                    icon={item.icon}
                    label={item.label}
                    isActive={active === item.label}
                    isCollapsed={collapsed}
                    onClick={() => onSelect(item.label)}
                />
            ))}
        </ul>
    );

    const renderAllMenus = (collapsed: boolean) => (
        <>
            {renderMenu(mainMenu, collapsed)}
            <hr />
            {renderMenu(activityMenu, collapsed)}
            <hr />
            {renderMenu(socialMenu, collapsed)}
        </>
    );

    return (
        <>
            {}
            <div
                className="d-none d-md-flex flex-column side-shell border-end position-sticky top-0 vh-100 p-3"
                style={{
                    width: isCollapsed ? WIDTH_CLOSED : WIDTH_OPEN,
                    transition: "width 0.2s ease",
                    overflowX: "hidden",
                }}
            >
                <div
                    className={`d-flex align-items-center mb-4 ${
                        isCollapsed ? "justify-content-center" : "justify-content-between"
                    }`}
                >
                    {!isCollapsed && (
                        <h5 className="brand m-0">
                            TRAIN<span className="brand-dash">-</span>IN
                        </h5>
                    )}
                    <button
                        type="button"
                        className="btn btn-sm btn-outline-light"
                        onClick={() => setIsCollapsed(!isCollapsed)}

                    >
                        <i
                            className={`bi ${
                                isCollapsed ? "bi-chevron-right" : "bi-chevron-left"
                            }`}
                        ></i>
                    </button>
                </div>

                {renderAllMenus(isCollapsed)}
            </div>

            <div
                className="offcanvas offcanvas-start side-shell"
                tabIndex={-1}
                id="mobileSidebar"
                style={{ width: WIDTH_OPEN }}
            >
                <div className="offcanvas-header">
                    <h5 className="brand m-0">
                        TRAIN<span className="brand-dash">-</span>IN
                    </h5>
                    <button
                        type="button"
                        className="btn-close btn-close-white"
                        data-bs-dismiss="offcanvas"
                    ></button>
                </div>

                {/* mobile (collapsed = false) */}
                <div className="offcanvas-body p-3">{renderAllMenus(false)}</div>
            </div>
        </>
    );
}