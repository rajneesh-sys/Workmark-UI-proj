# WorkMark design system

## Visual language

WorkMark uses a quiet, high-clarity enterprise interface: deep navy navigation, soft neutral workspace surfaces, restrained blue actions, precise type hierarchy, subtle dividers, rounded cards, and focused state treatments.

## Tokens

Global theme values live in `src/styles/globals.css` and Tailwind v4 `@theme`:

- **Navigation:** navy 950/900/800
- **Primary:** restrained WorkMark blue 700/600/500
- **Text:** ink 950/700/500 with accessible secondary contrast
- **Surfaces:** white and cool neutral 100
- **Status:** green, amber, red, and blue badge variants
- **Geometry:** 9px controls, 14px cards; restrained shadows
- **Typography:** Inter with system fallbacks and compact SaaS-sized labels

## Component conventions

Components in `src/components/ui` follow shadcn/ui's source-owned composition model: Tailwind styling, Radix accessibility primitives where useful, Lucide icons, and local variants/helpers. `components.json` configures the shadcn CLI conventions. These are project-owned source components, not a runtime dependency on a monolithic widget package.

Use semantic elements and native form labeling. Dialogs, select, tooltip, and dropdown behavior use Radix primitives. Tables have captions and scoped headings. Route errors and async errors use status/alert semantics. Focus rings and reduced-motion preferences are included.

## Responsive behavior

- Desktop: fixed 256px sidebar, 68px top bar, content capped at 1500px.
- Tablet: compact header/content padding; sidebar is mobile-drawer navigation under 800px.
- Mobile: drawer/backdrop, compact profile menu, single-column page spacing, and no horizontal page overflow.
- Sidebar collapse is available on desktop; its item text stays available to assistive technology.
- The shell provides a skip-to-main link. On mobile, a closed navigation drawer is not focusable; Escape closes it and focus returns to its trigger.
- Route loading and chunk-recovery states are announced with status/alert semantics.

The route-loading/error copy uses `ink-700` for normal-text contrast. A full
token-by-token WCAG audit has not been performed; see
[accessibility verification](./FRONTEND_ACCESSIBILITY.md).

## Component inventory

Button, Input, Select, Textarea, Dialog, Dropdown, Tooltip, Badge, Card, DataTable, Pagination, Skeleton, EmptyState, ErrorState, ConfirmationDialog, FormField, Toast, and Logomark.

Use status badges only for actual backend states. Do not add dashboard charts or ornamental sample statistics.

Feature-level dashboard components provide a consistent page header, responsive grid, API-backed statistic cards, quick actions, and loading/error/empty states. Dashboard values must come from verified API responses; unavailable analytics are represented as unavailable rather than replaced with sample values.
