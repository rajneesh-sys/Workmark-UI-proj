import { Component, Suspense, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Skeleton } from "../components/ui/Skeleton";

export function LazyPage({ children }: { children: ReactNode }) {
  return (
    <RouteChunkBoundary>
      <Suspense fallback={<RouteLoadingFallback />}>{children}</Suspense>
    </RouteChunkBoundary>
  );
}

class RouteChunkBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="route-load-error" role="alert">
          <h2>We couldn’t load this page</h2>
          <p>
            The page may be temporarily unavailable. Reload it or return to
            sign-in.
          </p>
          <div className="status-page__actions">
            <button
              className="button button--secondary"
              type="button"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
            <Link className="button button--primary" to="/login">
              Return to sign in
            </Link>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export function RouteLoadingFallback() {
  return (
    <div className="route-loading" role="status" aria-live="polite">
      <span>Loading page…</span>
      <Skeleton className="route-loading__heading" />
      <Skeleton className="route-loading__line" />
      <Skeleton className="route-loading__line route-loading__line--short" />
    </div>
  );
}
