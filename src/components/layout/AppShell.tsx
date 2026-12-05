import { useEffect, useRef, useState } from "react";
import { Outlet } from "react-router-dom";
import { cn } from "../../lib/cn";
import { AppHeader } from "./AppHeader";
import { Sidebar } from "./Sidebar";

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const sidebarRef = useRef<HTMLElement | null>(null);
  const mobileMenuButtonRef = useRef<HTMLButtonElement | null>(null);
  const wasMobileOpen = useRef(false);

  useEffect(() => {
    if (!mobileOpen) {
      if (wasMobileOpen.current) {
        mobileMenuButtonRef.current?.focus();
      }
      wasMobileOpen.current = false;
      return;
    }

    wasMobileOpen.current = true;
    const sidebar = sidebarRef.current;
    const focusableElements = sidebar?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    const firstFocusable = focusableElements?.item(0);
    const lastFocusable = focusableElements?.item(
      (focusableElements.length ?? 1) - 1,
    );
    firstFocusable?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileOpen(false);
        return;
      }

      if (event.key !== "Tab" || !sidebar) return;
      if (!sidebar.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? lastFocusable : firstFocusable)?.focus();
      } else if (event.shiftKey && document.activeElement === firstFocusable) {
        event.preventDefault();
        lastFocusable?.focus();
      } else if (!event.shiftKey && document.activeElement === lastFocusable) {
        event.preventDefault();
        firstFocusable?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileOpen]);

  return (
    <div className={cn("app-shell", collapsed && "app-shell--collapsed")}>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Sidebar
        sidebarRef={sidebarRef}
        mobileOpen={mobileOpen}
        onNavigate={() => setMobileOpen(false)}
      />
      {mobileOpen ? (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Dismiss navigation overlay"
          onClick={() => setMobileOpen(false)}
        />
      ) : null}
      <div className="app-shell__main">
        <AppHeader
          onMenuClick={() => setMobileOpen((open) => !open)}
          onCollapseClick={() => setCollapsed((value) => !value)}
          mobileMenuButtonRef={mobileMenuButtonRef}
          collapsed={collapsed}
          mobileOpen={mobileOpen}
        />
        <main className="app-shell__content" id="main-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
