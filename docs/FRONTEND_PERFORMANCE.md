# Frontend performance

## Route-level code splitting

Routes and role dashboards use `React.lazy` and `Suspense` so users download
the code for the active page instead of every feature at startup. The shared
route fallback exposes loading status accessibly. Failed lazy imports render
a recovery state with a user-triggered reload rather than an unhandled blank
route.

Vendor chunks continue to use the existing Vite manual-chunk configuration.
No dependencies or backend contracts were changed for this work.

## Bundle measurements

| Measurement                     |                       Baseline |                    Post-change |
| ------------------------------- | -----------------------------: | -----------------------------: |
| Application entry               | 620.52 kB raw / 184.44 kB gzip | 415.43 kB raw / 131.33 kB gzip |
| Initial static JavaScript total | 861.48 kB raw / 265.88 kB gzip | 656.39 kB raw / 212.76 kB gzip |
| Vite 500 kB chunk advisory      |                        Emitted |                    Not emitted |

The post-change initial total includes the application entry and the existing
router, UI, and query vendor chunks. Feature pages and role dashboards are
separate lazy chunks. The production build still prints existing Zod
annotation warnings. Measurements describe generated assets, not real-user
performance. No Lighthouse, field performance, or production CDN result is
claimed.

### Role-dashboard chunk sizes

The shared `RoleDashboardPage` dispatcher is 2.22 kB raw / 0.86 kB gzip.
The selected role dashboard component chunks measured in the same production
build are:

| Role          | Dashboard chunk       |     Raw |    Gzip |
| ------------- | --------------------- | ------: | ------: |
| Super Admin   | `SuperAdminDashboard` | 1.61 kB | 0.73 kB |
| Company Admin | `OperationsDashboard` | 6.59 kB | 2.15 kB |
| HR            | `OperationsDashboard` | 6.59 kB | 2.15 kB |
| Manager       | `ManagerDashboard`    | 5.00 kB | 1.81 kB |
| Employee      | `EmployeeDashboard`   | 5.48 kB | 1.98 kB |

These are role-dashboard module asset sizes, not complete per-role transfer
totals. Additional shared lazy chunks and API-loaded UI depend on the route
and data rendered. Per-role production network waterfalls were not measured.

## Follow-up

Review generated chunks when adding new top-level features. Avoid extracting
tiny shared modules solely to lower a bundle warning; prefer lazy feature
boundaries and measure their effect in a production build.
