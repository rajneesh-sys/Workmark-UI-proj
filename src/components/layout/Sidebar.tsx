import { NavLink } from "react-router-dom";
import { Logomark } from "../ui/Logomark";
import { useAuth } from "../../features/auth/AuthProvider";
import { getNavigationForRole, roleLabels } from "../../config/navigation";
import { cn } from "../../lib/cn";
import type { RefObject } from "react";

interface SidebarProps {
  sidebarRef: RefObject<HTMLElement | null>;
  mobileOpen: boolean;
  onNavigate: () => void;
}

export function Sidebar({ sidebarRef, mobileOpen, onNavigate }: SidebarProps) {
  const { user } = useAuth();
  const navigation = getNavigationForRole(user?.role);

  return (
    <aside
      ref={sidebarRef}
      className={cn("sidebar", mobileOpen && "sidebar--open")}
      role={mobileOpen ? "dialog" : undefined}
      aria-modal={mobileOpen ? true : undefined}
      aria-label="Main navigation"
    >
      <NavLink
        className="sidebar__brand"
        to="/workspace"
        aria-label="WorkMark workspace"
        onClick={onNavigate}
      >
        <Logomark />
        <span className="sidebar__wordmark">workmark</span>
        <span className="sidebar__brand-dot" aria-hidden="true" />
      </NavLink>

      <div className="sidebar__workspace">
        <div className="sidebar__workspace-icon" aria-hidden="true">
          {user?.role === "SUPER_ADMIN" ? "W" : "O"}
        </div>
        <div className="sidebar__workspace-copy">
          <span className="sidebar__workspace-name">
            {user?.role === "SUPER_ADMIN" ? "WorkMark platform" : "Workspace"}
          </span>
          <span className="sidebar__workspace-role">
            {user ? roleLabels[user.role] : "Not signed in"}
          </span>
        </div>
        <span className="sidebar__workspace-indicator" aria-hidden="true" />
      </div>

      <nav
        className="sidebar__nav"
        id="primary-navigation"
        aria-label="Workspace pages"
      >
        <span className="sidebar__section-label">Workspace</span>
        {navigation.map(({ href, label, icon: Icon }) => (
          <NavLink
            className={({ isActive }) =>
              cn("sidebar__link", isActive && "sidebar__link--active")
            }
            to={href}
            key={href}
            onClick={onNavigate}
          >
            <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__help-icon" aria-hidden="true">
          ?
        </div>
        <div>
          <span className="sidebar__help-title">Need a hand?</span>
          <span className="sidebar__help-copy">WorkMark foundation</span>
        </div>
        <span className="sidebar__version">v0.1</span>
      </div>
    </aside>
  );
}
