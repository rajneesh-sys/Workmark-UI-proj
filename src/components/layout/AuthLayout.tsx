import { Outlet } from "react-router-dom";

export function AuthLayout() {
  return (
    <div className="auth-layout">
      <Outlet />
      <aside className="auth-layout__aside" aria-label="WorkMark introduction">
        <div className="auth-layout__orb auth-layout__orb--one" />
        <div className="auth-layout__orb auth-layout__orb--two" />
        <div className="auth-layout__aside-content">
          <span className="eyebrow eyebrow--light">Work, thoughtfully</span>
          <blockquote>
            “The best work happens when people have the space to do their best.”
          </blockquote>
          <span className="auth-layout__caption">
            A calmer way to manage the everyday.
          </span>
        </div>
        <span className="auth-layout__aside-footer">
          People-first workforce management
        </span>
      </aside>
    </div>
  );
}
