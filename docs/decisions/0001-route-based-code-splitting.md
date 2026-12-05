# ADR 0001: Route-based code splitting

- Status: Accepted

## Context

The pre-hardening production build statically included all feature pages in
the application entry. The entry was 620.52 kB raw and initial static
JavaScript totaled 861.48 kB raw, triggering Vite's 500 kB advisory. Most
users only visit a subset of role-specific and feature routes.

## Decision

Load route pages and role dashboards with React `lazy` imports. Keep a shared
accessible `Suspense` fallback and a route chunk error boundary with an
explicit reload action. Keep the existing Vite manual vendor chunking.

## Consequences

- Initial route code no longer needs to include every feature page.
- Each route has a visible loading state and a recovery path if a lazy chunk
  fails to download or evaluate.
- The production build must be checked for actual initial and lazy chunk
  sizes; code splitting is not a substitute for measuring page performance.
- No dependencies or backend API contracts are added.
