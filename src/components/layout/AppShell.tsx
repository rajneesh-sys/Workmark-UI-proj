import { useState } from "react";
import { Outlet } from "react-router-dom";
import { cn } from "../../lib/cn";
import { AppHeader } from "./AppHeader";
import { Sidebar } from "./Sidebar";

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className={cn("app-shell", collapsed && "app-shell--collapsed")}>
      <Sidebar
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
          collapsed={collapsed}
          mobileOpen={mobileOpen}
        />
        <main className="app-shell__content" id="main-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
