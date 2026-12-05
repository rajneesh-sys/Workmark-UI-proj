import { Navigate, useRouteError } from "react-router-dom";
import { useAuth } from "../features/auth/AuthProvider";
import { getRoleLandingPath } from "../features/auth/permissions";

export function RootRedirect() {
  const { user } = useAuth();
  return (
    <Navigate to={user ? getRoleLandingPath(user.role) : "/login"} replace />
  );
}

export function AppErrorBoundary() {
  const error = useRouteError();
  return (
    <main className="status-page">
      <div className="status-page__content">
        <span className="eyebrow">Something went wrong</span>
        <h1>We couldn&apos;t open this page</h1>
        <p>
          The page could not be displayed. Try again, or return to the sign-in
          screen.
        </p>
        <div className="status-page__actions">
          <button
            className="button button--secondary"
            type="button"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
          <a className="button button--primary" href="/login">
            Return to sign in
          </a>
        </div>
        {import.meta.env.DEV && error instanceof Error ? (
          <pre className="status-page__dev-error">{error.message}</pre>
        ) : null}
      </div>
    </main>
  );
}
