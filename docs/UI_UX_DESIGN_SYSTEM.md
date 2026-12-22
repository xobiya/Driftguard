# DriftGuard UI/UX Design System

Enterprise monitoring dashboard design system for the Container & Environment Drift Monitor.
All tokens are CSS custom properties in `apps/web/src/app/globals.css` and mapped to Tailwind utilities in `apps/web/tailwind.config.js`. Components consume semantic tokens only, so light and dark themes share one component API.

---

## 1. Design Principles

1. **Data honesty first.** Every KPI, chart, table, and activity event is derived from `/api/snapshots`, `/api/reports`, `/api/gate/policies`, `/api/baselines`, and `/api/audit`. `dataMode` is explicitly `live`, `demo`, or `fallback`; simulated and offline seeded data are always labeled and never presented as live results.
2. **No decorative controls.** Navigation items whose backend APIs do not exist (collector registry, project CRUD, user/role management, drift lifecycle, report export) render honest unavailable states instead of fake rows or nonfunctional buttons. See `docs/PROJECT_GAP_ANALYSIS.md`.
3. **Calm, information-dense surfaces.** Deep navy canvas with blue accent, restrained semantic status colors, hairline borders, and tabular monospace numerals for technical values.
4. **Accessible by default.** WCAG AA contrast in both themes, keyboard-operable tables/dialogs/command palette, `aria-live` announcements, visible focus rings, and `prefers-reduced-motion` support.

---

## 2. Color Tokens

### Brand

| Token | Hex | Usage |
| --- | --- | --- |
| `--brand-primary` | `#2563EB` | Primary actions, active nav indicator, focus |
| `--brand-accent` | `#60A5FA` | Links, active text, chart primary in dark |
| `--brand-navy` | `#0F172A` | Dark sidebar, light primary text |
| `--brand-slate` | `#1E293B` | Dark elevated surfaces |

### Dark Theme (default)

| Token | Hex | Usage |
| --- | --- | --- |
| `--bg-canvas` | `#090E1A` | Application background |
| `--bg-sidebar` | `#0F172A` | Sidebar |
| `--bg-surface` | `#151F32` | Cards, header, tables |
| `--bg-elevated` | `#1B2940` | Tooltips, dropdowns, inset panels |
| `--border-hairline` | `#263449` | Default borders and dividers |
| `--text-primary` | `#F8FAFC` | Headings and primary values |
| `--text-secondary` | `#94A3B8` | Body and secondary values |
| `--text-muted` | `#64748B` | Metadata and hints |

### Light Theme

| Token | Hex | Usage |
| --- | --- | --- |
| `--bg-canvas` | `#F5F7FB` | Application background |
| `--bg-sidebar` | `#FFFFFF` | Sidebar |
| `--bg-surface` | `#FFFFFF` | Cards, header, tables |
| `--bg-elevated` | `#F8FAFC` | Dropdowns, inset panels |
| `--border-hairline` | `#E2E8F0` | Default borders and dividers |
| `--text-primary` | `#0F172A` | Headings and primary values |
| `--text-secondary` | `#475569` | Body and secondary values |
| `--text-muted` | `#94A3B8` | Metadata and hints |

### Semantic Status

Base hues are shared (`#22C55E` healthy, `#F59E0B` warning, `#EF4444` critical, `#3B82F6` info, `#94A3B8` unknown). Each status exposes four tokens: `--status-*` (dot/bar), `--status-*-text` (AA-compliant text), `--status-*-bg`, and `--status-*-border`. Light theme darkens status text (`#15803D`, `#B45309`, `#DC2626`, `#1D4ED8`, `#475569`) to preserve AA contrast on white/tinted chips.

---

## 3. Typography

- **Sans:** Geist Sans (`geist/font/sans`) with Inter/system-ui fallback, mapped to `--font-sans`.
- **Mono:** Geist Mono (`geist/font/mono`), mapped to `--font-mono` for IDs, versions, hashes, timestamps, counts, and badges.
- **Scale:**

| Role | Size | Tailwind token |
| --- | --- | --- |
| Page title | 24px (1.5rem) | `text-page` |
| Section heading | 18px (1.125rem) | `text-section` |
| Card heading | 14px (0.875rem) | `text-card` |
| Body | 13px (0.8125rem) | `text-body` |
| Metadata | 11px (0.6875rem) | `text-meta` |

- Numeric values use `tabular-nums` to prevent layout shift during refresh.

---

## 4. Layout, Spacing & Breakpoints

- **Sidebar:** `15.5rem` expanded, `4rem` collapsed (`w-sidebar`, `w-sidebar-collapsed`), persisted in `localStorage` under `driftguard-sidebar-collapsed`.
- **Header:** sticky 56px height (`h-14`) with breadcrumbs, service/environment context selectors, command search (`⌘K`), refresh, notifications, account menu, and Evaluate Gate action.
- **Content:** `max-w-[1600px]`, `px-4 sm:px-6 lg:px-8`, `py-6`; vertical rhythm `space-y-6` between sections, `gap-4` within grids.
- **Radius:** `rounded-md` (6px) for controls, `rounded-lg` (8px) for panels.
- **Responsive:** single column on mobile (<640px), 2 columns on `sm`, 3 on `lg`, 6 KPI columns on `xl`; sidebar becomes a Motion drawer below `md`; data tables scroll horizontally with `min-w-[640px]`.

---

## 5. Component Library

All primitives live in `apps/web/src/components/ui/`:

| Component | Purpose |
| --- | --- |
| `cn.ts` | `clsx`-based class combiner |
| `PageHeader.tsx` | Page title, subtitle, badge, and action slot; `SectionHeading` for subsections |
| `MetricCard.tsx` | KPI tile with icon tone (`brand`, `healthy`, `warning`, `critical`, `neutral`) and context line |
| `ChartCard.tsx` | Recharts panel with title, description, action, and honest empty state |
| `DataTable.tsx` | Generic table with text search, sortable headers (`aria-sort`), column visibility, pagination, optional row click |
| `FilterToolbar.tsx` | `SearchInput`, `SelectFilter`, `DateRangeSelector` (`24h`, `7d`, `30d`, `all`), `ColumnVisibility`, `ActiveFilterChip` |
| `StatusPrimitives.tsx` | `StatusBadge`, `GateBadge`, `SeverityBadge`, `EnvironmentStatus`, `CollectorStatus`, `ComparisonStatusBadge`, `InvestigationStatusBadge`, `EnvironmentTypeBadge` |
| `StateViews.tsx` | `EmptyState`, `ErrorState` (with retry), `SkeletonBlock`, `MetricSkeletonGrid`, `TableSkeleton`, `ChartSkeleton` |
| `ConfirmationDialog.tsx` | Accessible Motion modal with focus management, Escape handling, and reduced-motion support |
| `NotificationDropdown.tsx` | Real recent-activity feed derived from reports and audit logs, with unread count and "mark all read" |
| `ThemeToggle.tsx` | Persisted dark/light switch |
| `Tooltip.tsx` | CSS tooltip for collapsed nav and compact icon buttons |
| `ActivityTimeline.tsx` | Derivation-driven event feed with severity dots and relative timestamps |
| `DriftComparisonPanel.tsx` | Cross-environment configuration comparison table with category/status filters |
| `InventoryView.tsx` | Shared container/dependency inventory across observed environments |
| `UnavailablePanel.tsx` | Honest state for capabilities requiring APIs not yet implemented |
| `charts.tsx` | Shared Recharts axis tick, grid, cursor, tooltip, and status color helpers |

Utility classes in `globals.css`: `dg-panel`, `dg-elevated`, `dg-hero-card`, `dg-modal`, `dg-code`, `dg-table-head`, `dg-row-hover`, `dg-input`, `focus-ring`, `skeleton`.

---

## 6. Theme Architecture

1. `layout.tsx` injects an inline script before paint that reads `localStorage.getItem('driftguard-theme')` and sets `data-theme`, plus `dark`/`light` class on `<html>` to avoid flash of wrong theme.
2. `DriftProvider` hydrates `theme` from the same key and exposes `toggleTheme()`, which updates the DOM and `localStorage`.
3. `:root, html[data-theme='dark'], html.dark` define dark tokens; `html[data-theme='light'], html.light` override with light tokens.
4. Recharts reads token variables directly (`var(--chart-grid)`, `var(--status-critical)`, etc.), so charts recolor immediately with the theme without a JS theme branch.

---

## 7. Interaction Patterns

- **Motion:** `motion/react` is used selectively for route transitions, drawer/dialog entrances, mobile sidebar, collapsible nav groups, and timeline items. Every animation respects `useReducedMotion()` and the global `prefers-reduced-motion` CSS rule.
- **Keyboard:** `⌘K` / `Ctrl+K` opens the command palette with arrow-key navigation, Enter selection, and Escape close. Dialogs focus their cancel/close button on open and restore focus to the triggering element on close. Drift diff rows are `role="button"` with Enter/Space expansion. Sortable table headers expose `aria-sort`.
- **Feedback:** A screen-reader-only `aria-live="polite"` region announces gate evaluations. Success and error banners appear inline with retry actions; destructive or irreversible actions (baseline promotion) require `ConfirmationDialog`.
- **Optimistic updates:** Policy edits and baseline promotion update context state immediately and roll back if the API rejects the request (see `apps/web/src/app/baselines/page.tsx`).

---

## 8. Navigation & Routes

Grouped sidebar sections (all collapsible, with tooltips when collapsed):

- **Overview:** Infrastructure Overview (`/`), Environments (`/environments`, `/environments/[key]`)
- **Monitoring:** Drift Inspector (`/inspector`), Snapshots (`/snapshots`), Comparison Matrix (`/compare`, `/module/[slug]`), Containers (`/containers`), Dependencies (`/dependencies`)
- **Configuration:** Baselines & Policies (`/baselines`), Collectors (`/collectors`)
- **Management:** Projects (`/projects`), Reports (`/reports`)
- **Administration:** Audit Log (`/audit`), UI Preview (`/ui-preview`)

All pre-existing routes (`/`, `/inspector`, `/baselines`, `/audit`, `/demo`, `/ui-preview`) are preserved with their original API interactions.

---

## 9. Data Derivation Layer

`apps/web/src/lib/derived.ts` derives every displayed metric from real records:

- `deriveEnvironments` — one row per `service/environment` from the latest snapshot plus latest matching drift report; collector status is always `UNKNOWN` because no registry exists.
- `deriveDashboardKpis` — services, environments, healthy/drift environment counts, latest-per-environment critical findings, total snapshots.
- `deriveHealthDistribution`, `deriveSeverityDistribution`, `deriveDriftTimeline`, `deriveCategoryActivity`, `deriveExecutionHistory` — chart series (no fabricated trends or percentages).
- `deriveRecentActivity` — merged audit log and critical drift events, shared by the dashboard timeline and notification center.
- `deriveComparisonMatrix` — side-by-side latest `dev`/`staging`/`prod` comparison across runtime, container, dependency, config (presence + SHA-256 prefix only), and integrity digests.
- `deriveInventory`, `deriveProjects` — container/dependency inventory and service summaries.

`apps/web/src/lib/format.ts` provides consistent date/time, relative time, ID truncation, and value formatting.

---

## 10. Verification

- `npx tsc --noEmit -p apps/web/tsconfig.json`
- `npm run build:web` — all 17 app routes compile with zero type errors.
- `npm test` — contract and API suites remain unchanged and passing.
- Manual verification: toggle light/dark and reload; collapse sidebar and reload; use `⌘K`; switch LIVE/demo fixtures and confirm the DEMO/FALLBACK banner; check `/ui-preview` for PASS/WARN/BLOCK/LOADING/EMPTY/ERROR states and keyboard dialog behavior.
