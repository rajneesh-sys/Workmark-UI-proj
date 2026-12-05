import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ChevronDown,
  ChevronRight,
  LoaderCircle,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  UserRound,
} from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import type { RefObject } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ApiError } from "../../services/api/ApiError";
import { roleLabels } from "../../config/navigation";
import { useAuth } from "../../features/auth/AuthProvider";
import { logout } from "../../services/api/auth-api";
import { useToast } from "../ui/Toast";

interface AppHeaderProps {
  onMenuClick: () => void;
  onCollapseClick: () => void;
  mobileMenuButtonRef: RefObject<HTMLButtonElement | null>;
  collapsed: boolean;
  mobileOpen: boolean;
}

const routeNames: Record<string, string> = {
  workspace: "Workspace",
  platform: "Platform",
  companies: "Companies",
  onboarding: "Onboarding",
  team: "People",
  new: "New employee",
  edit: "Edit employee",
  departments: "Departments",
  leave: "Leave",
  attendance: "Attendance",
  company: "Company",
  profile: "Profile",
  account: "Account settings",
};

function Breadcrumbs() {
  const location = useLocation();
  const segments = location.pathname.split("/").filter(Boolean);

  return (
    <nav aria-label="Breadcrumb" className="breadcrumbs">
      <Link to="/workspace" className="breadcrumbs__home">
        WorkMark
      </Link>
      {segments.map((segment, index) => {
        const href = `/${segments.slice(0, index + 1).join("/")}`;
        const isCurrent = index === segments.length - 1;
        const title =
          routeNames[segment] ??
          (segments[index - 1] === "team"
            ? "Employee"
            : segment.slice(0, 1).toUpperCase() + segment.slice(1));
        return (
          <span className="breadcrumbs__segment" key={href}>
            <ChevronRight size={14} aria-hidden="true" />
            {isCurrent ? (
              <span aria-current="page">{title}</span>
            ) : (
              <Link to={href}>{title}</Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}

export function AppHeader({
  onMenuClick,
  onCollapseClick,
  mobileMenuButtonRef,
  collapsed,
  mobileOpen,
}: AppHeaderProps) {
  const { user, clearSession } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const logoutMutation = useMutation({ mutationFn: logout });
  const initials = user?.email.slice(0, 1).toUpperCase() ?? "W";

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
    } catch (error) {
      if (!(error instanceof ApiError && error.status === 401)) {
        toast({
          title: "Signed out on this device",
          description:
            "We couldn’t confirm server-side sign-out. Your local session and cached data have been cleared.",
        });
      }
    } finally {
      clearSession();
      navigate("/login", { replace: true });
    }
  };

  return (
    <header className="app-header">
      <button
        ref={mobileMenuButtonRef}
        type="button"
        className="icon-button app-header__mobile-menu"
        aria-label={mobileOpen ? "Close navigation" : "Open navigation"}
        aria-expanded={mobileOpen}
        aria-controls="primary-navigation"
        onClick={onMenuClick}
      >
        <Menu size={19} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="icon-button app-header__collapse"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        onClick={onCollapseClick}
      >
        {collapsed ? (
          <PanelLeftOpen size={18} aria-hidden="true" />
        ) : (
          <PanelLeftClose size={18} aria-hidden="true" />
        )}
      </button>
      <Breadcrumbs />
      <div className="app-header__actions">
        <span className="app-header__environment">
          <span aria-hidden="true" />
          Secure workspace
        </span>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button type="button" className="profile-trigger">
              <span className="profile-trigger__avatar" aria-hidden="true">
                {initials}
              </span>
              <span className="profile-trigger__copy">
                <span>{user?.email ?? "Guest session"}</span>
                <small>
                  {user ? roleLabels[user.role] : "Sign-in not configured"}
                </small>
              </span>
              <ChevronDown size={15} aria-hidden="true" />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              className="dropdown-content"
              sideOffset={8}
              align="end"
            >
              <DropdownMenu.Label className="dropdown-label">
                Current session
              </DropdownMenu.Label>
              <DropdownMenu.Item className="dropdown-item" asChild>
                <Link to="/account">
                  <UserRound size={16} aria-hidden="true" />
                  Account settings
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="dropdown-separator" />
              <DropdownMenu.Item
                className="dropdown-item"
                disabled={logoutMutation.isPending}
                onSelect={(event) => {
                  event.preventDefault();
                  void handleLogout();
                }}
              >
                {logoutMutation.isPending ? (
                  <LoaderCircle size={16} aria-hidden="true" />
                ) : (
                  <LogOut size={16} aria-hidden="true" />
                )}
                Sign out
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
    </header>
  );
}
