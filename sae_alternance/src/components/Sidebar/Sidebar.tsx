import { useState } from "react";
import NavItem from "./NavItem.tsx";
import { mainMenu, activityMenu, socialMenu } from "../../data/menuData.ts";
import type { MenuItem } from "../../data/menuData.ts";

//Props from App.tsx
interface SidebarProps {
    active: string;
    onSelect: (label: string) => void;
    isCoach: boolean;
}

//sidebar dimensions
const WIDTH_OPEN = 230;
const WIDTH_CLOSED = 70;
//main functions=> defines sidebar component
export default function Sidebar({ active, onSelect, isCoach }: Readonly<SidebarProps>) {

    const [isCollapsed, setIsCollapsed] = useState(false);
    //charging sidebar items ref:menuData.ts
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
                <div className="d-flex align-items-center justify-content-between mb-4">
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

                {/* mobile  (collapsed = false) */}
                <div className="offcanvas-body p-3">{renderAllMenus(false)}</div>
            </div>
        </>
    );
}