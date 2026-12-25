# F3: Welcome dashboard, tasks

- Status: **Draft (gate 3)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) · Rules for all tasks: [TASKS-FOUNDATION.md](../../docs/TASKS-FOUNDATION.md#how-tasks-work-all-task-files)
- Branch: `feat/F3-welcome-dashboard` · Depends on: F0, F1, F2 (signed-in state)

### F3-T01: Data schemas, fixtures and the mock client
- **Satisfies:** F3-R2, F3-R3, F3-R4, F3-R9.
- **Waiting for (not blocking):** the KPI list and Gnome samples. Use the placeholder KPIs until they arrive, then update the fixtures and schemas.
- **Do:**
  - zod schemas for `Kpi`, `Series`, `Table` and `DataResult`.
  - Fixtures for 4 placeholder KPIs, one series and one table.
  - `MockGnomeClient`: seeded latency of 200–400 ms, drift by refresh count, and the scenarios `normal`, `slow`, `fail:<section>`, `fail-after-first`, `stale`.
- **Verify:** unit tests: fixtures validate; each scenario behaves as specified; same inputs give the same outputs.

### F3-T02: Dashboard service and staleness
- **Satisfies:** F3-R5, F3-R6, F3-R7.
- **Do:**
  - `DashboardService`: sections loaded independently in parallel with `AbortController`.
  - `Section` states, and the staleness rule (over 15 minutes or a failed refresh), re-checked every 30 s.
  - Last good data kept on failure; loads in flight discarded on sign-out.
- **Verify:** unit tests with a fake clock and fake client: independent loading, error with and without earlier data, stale by age, stale after failure, results discarded after sign-out.

### F3-T03: Refresh scheduler and triggers
- **Satisfies:** F3-R8.
- **Do:**
  - `RefreshScheduler`: 5 minutes while the main window is visible and not minimised; a refresh on `powerMonitor` `resume`; a refresh during a refresh joins it.
  - Wire the dashboard button, the menu's Refresh, the tray's Refresh all and ⌘R / Ctrl+R.
- **Verify:** unit tests (interval, pause when hidden, join, wake); an end-to-end test of each trigger (F3-AC7).

### F3-T04: Dashboard channels and preload API
- **Satisfies:** F3-R5–R8 (transport).
- **Do:** the channels `dashboard:load`, `dashboard:refresh`, `dashboard:retry` and `event:dashboard:update`, exposed in the main window preload.
- **Verify:** IPC router unit tests for each channel (foundation §3 pattern).

### F3-T05: Greeting and formatting
- **Satisfies:** F3-R1, F3-R11.
- **Do:** `shared/greeting.ts` (boundaries at 05:00, 12:00 and 18:00, the name fallback, recomputed every minute); `shared/format.ts` with `Intl` number, currency, percent, date and relative time.
- **Verify:**
  - unit tests at 04:59, 05:00, 11:59, 12:00, 17:59 and 18:00 (F3-AC1);
  - formatting unit tests for en-US and de-DE;
  - an end-to-end test with `--lang` (F3-AC9).

### F3-T06: Dashboard layout and KPI tiles
- **Satisfies:** F3-R1, F3-R2, F3-R10, F3-R12, F3-R14.
- **Do:**
  - Header with the greeting and the sample-data badge.
  - Responsive grid of KPI tiles (label, value, change with arrow and sign, as-of time).
  - A Pin to desktop button on each tile, calling `widgets:pinKpi`, which shows "coming soon" until F4-T04.
- **Verify:** end-to-end tests: tiles match the fixtures (F3-AC2); the Pin button is reachable by keyboard and named (F3-AC8); the badge is present (F3-AC10); widths 800, 1024 and 1600 with no horizontal scroll (F3-AC12).

### F3-T07: Trend chart and table
- **Satisfies:** F3-R3, F3-R4.
- **Do:** a responsive SVG line chart with `role="img"`, an `aria-label` summary, a visually hidden data table and "No data"; a semantic table with formatted numeric columns and "No data".
- **Verify:** an end-to-end test that the chart path and table rows match the fixtures (F3-AC2); unit tests of the chart scaling function.

### F3-T08: Section states in the UI
- **Satisfies:** F3-R5, F3-R6, F3-R7.
- **Do:** skeletons, the error state with Retry, the stale marker with "Last updated", and an `aria-live` status line.
- **Verify:** end-to-end tests with `slow` (F3-AC3), `fail:chart` and recovery (F3-AC4), `fail-after-first` (F3-AC5) and `stale` (F3-AC6).

### F3-T09: Accessibility
- **Satisfies:** F3-R13.
- **Do:** landmarks, one `h1`, focus styles, colour tokens at 4.5:1 in both themes, direction never by colour alone.
- **Verify:** axe end-to-end scans in light and dark mode with no violations; a dated manual keyboard-only record (F3-AC11).

### F3-T10: Verify F3
- **Satisfies:** all F3 criteria.
- **Do:** run all F3 tests; update the fixtures and schemas if the KPIs and Gnome samples have arrived (spec first, if a change is needed); update STATUS.md.
- **Verify:** every F3 criterion links to evidence, with platforms stated.
