# F3: Welcome dashboard, plan

- Status: **Draft (gate 2)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Foundation: [PLAN-FOUNDATION.md](../../docs/PLAN-FOUNDATION.md) · ADRs: [0006](../../docs/adr/0006-mock-data-only.md), [0007](../../docs/adr/0007-authprovider-gnomeclient-interfaces.md)

## 1. Design

### Modules

| Module | Process | Responsibility | Requirements |
|---|---|---|---|
| `data/MockGnomeClient.ts` | Main | Implements `GnomeClient` from fixture files; scenario switches | R2–R4, R9 |
| `data/fixtures/*.json` | Main | Mock responses, shaped from the Gnome samples `[PLACEHOLDER: Gnome sample responses]` and validated by zod at load | R9 |
| `data/DashboardService.ts` | Main | Loads each section independently, keeps the section state, works out staleness, broadcasts updates | R5–R8 |
| `data/RefreshScheduler.ts` | Main | 5-minute auto-refresh while the dashboard is visible; refresh on wake; prevents overlapping refreshes | R8 |
| `renderer/main/dashboard/*` | Renderer | Greeting, KPI tiles, trend chart, table, section states, sample-data badge, refresh control | R1–R7, R10–R14 |
| `shared/format.ts` | Shared | Number, currency, percent, date and relative-time formatting with `Intl` | R11 |
| `shared/greeting.ts` | Shared | `greetingFor(localHour)` and the name choice (pure) | R1 |

### Data flow

```mermaid
flowchart LR
  F[fixtures/*.json] --> MC[MockGnomeClient]
  MC --> DS[DashboardService<br/>section state + staleness]
  RS[RefreshScheduler<br/>5 min, wake, manual] --> DS
  Menu[Menu / tray / shortcut] --> DS
  DS -- "event:dashboard:update" --> UI[Dashboard UI]
  UI -- "dashboard:refresh / retry" --> DS
  DS -. same client .-> WM[Widget manager F4]
```

### Section state and staleness (R5–R7)

- There are three independent sections: `kpis`, `chart` and `table`. Each is a `Section<T>` ([ARCHITECTURE.md §3.4](../../docs/ARCHITECTURE.md#34-preload-apis-what-renderers-can-see)): `loading`, `ready` (result plus a `stale` flag) or `error` (code plus the last good result, if any).
- **Staleness** is worked out in the main process, so the dashboard and widgets agree. A section is stale when `now − asOf > 15 minutes`, or when its last refresh failed while older data is shown. It is re-checked every 30 s and straight after waking from sleep.
- A failed refresh with earlier data keeps that data visible, marked stale, with "Last updated <time>" and a Retry action. A failure with no earlier data shows the error state with Retry.
- Sections load in parallel, each with its own `AbortController`. A slow table never delays the tiles.
- Sign-out aborts any loads in flight and discards their results (edge case).

### Refresh (R8)

- **Manual triggers:** the dashboard's Refresh button, View/File → Refresh, the tray's Refresh all, and ⌘R / Ctrl+R. They all call `DashboardService.refreshAll()`.
- **Auto-refresh** every 5 minutes, only while the main window is visible and not minimised. Widgets have their own timer (F4).
- **No overlapping refreshes:** a refresh requested while one is running joins it.
- **Wake:** `powerMonitor` `resume` triggers a refresh and a staleness check.

### Mock data (R9)

- Fixture files are validated with the same zod schemas a real Gnome client would use, so a bad fixture fails a unit test, not the demo.
- Values drift slightly on each refresh, so updates are visible in a demo. The drift comes from the refresh count, so tests are repeatable.
- **Normal latency:** 200–400 ms (seeded), so loading states are visible but brief.
- **Scenarios** (`RSA_MOCK_SCENARIO`):
  - `normal`;
  - `slow` (2 s per section);
  - `fail:kpis`, `fail:chart` or `fail:table`;
  - `fail-after-first` (the first load succeeds and later refreshes fail, for the stale-after-failure state);
  - `stale` (`asOf` 20 minutes old).

  Every build reads this from the environment at launch, including the packaged app, so presenters can start a demo in a chosen state (approved 2026-12-25). The README documents it. In production builds it is the only switch kept; the test clock and test provider are removed.

### UI (R1–R4, R10–R14)

- **Greeting (R1):**
  - 05:00–11:59 "Good morning"
  - 12:00–17:59 "Good afternoon"
  - 18:00–04:59 "Good evening"

  It uses the given name, or the display name if there isn't one, and is re-computed every minute.
- **KPI tile (R2, R10):** label, formatted value, change against the previous value (arrow plus signed percentage plus colour; "No change data" when there is no previous value), and the as-of time.
  - A **Pin to desktop** `<button>`, focusable and labelled "Pin <KPI> to desktop".
  - The tile is also the drag source for drag-to-pin (F4-R20).
- **Trend chart (R3):** hand-written responsive SVG line chart, with:
  - `role="img"` and an `aria-label` summarising the trend;
  - a visually hidden table of the plotted values for screen readers;
  - "No data" when there are no points.
- **Table (R4):** a semantic `<table>` with `<th scope>`, numeric columns right-aligned and formatted, and "No data" when there are no rows.
- **Sample-data badge (R12):** in the header and in About. Widgets show a small marker (F4).
- **Locale (R11):** `Intl` with the default locale. The renderer's default is the OS locale, which Chromium takes from the system. Tests set it with Electron's `--lang` switch.
- **Accessibility (R13):**
  - landmarks (`header`, `main`, labelled `section`s);
  - one `h1`;
  - visible focus styles;
  - an `aria-live="polite"` status line announcing refreshes and errors;
  - colour tokens chosen for 4.5:1 contrast in both themes;
  - change direction never shown by colour alone.
- **Layout (R14):**
  - tiles in a CSS grid (`repeat(auto-fit, minmax(200px, 1fr))`), so 4 tiles fit on one row above about 900 px and wrap below it;
  - chart and table full width;
  - main window minimum 800×600 (F1).

## 2. Interfaces and data shapes

`GnomeClient`, `Kpi`, `Series`, `Table` and `DataResult` are as drafted in [ARCHITECTURE.md §3.2](../../docs/ARCHITECTURE.md#32-gnomeclient-main-process-only), until the Gnome samples arrive.

```ts
interface DashboardState {
  kpis: Section<readonly Kpi[]>;
  chart: Section<Series>;
  table: Section<Table>;
  lastRefreshAt?: string;
}
```

| Channel | Request | Response |
|---|---|---|
| `dashboard:load` | `{}` | `DashboardState` |
| `dashboard:refresh` | `{}` | `{ ok: true }` |
| `dashboard:retry` | `{ section: 'kpis' \| 'chart' \| 'table' }` | `{ ok: true }` |
| `event:dashboard:update` | main → renderer | `DashboardState` |

## 3. Risks

| Risk | Mitigation |
|---|---|
| The sanitised Gnome samples arrive late or differ from the placeholder shapes | Shapes live only in `shared/` schemas and fixtures; the UI uses `Kpi`, `Series` and `Table`. Update the schemas when the samples arrive and note the change in the spec |
| A hand-written chart becomes hard to maintain if more charts are wanted | One chart in scope. Revisit a chart library after the PoC |
| Timers keep firing while the dashboard is hidden | The scheduler pauses when the window is hidden or minimised (tested) |

## 4. Test approach

| Criterion | Test | Type |
|---|---|---|
| F3-AC1 | `greetingFor` at 04:59, 05:00, 11:59, 12:00, 17:59, 18:00 and the name fallback; E2E with `RSA_TEST_CLOCK` at 09:00 | Unit + E2E |
| F3-AC2 | `normal` scenario: N tiles, chart path, table rows match the fixtures | E2E |
| F3-AC3 | `slow` scenario: each section shows its skeleton until its own data arrives | E2E |
| F3-AC4 | `fail:chart`: chart error with Retry, tiles and table fine; recover, then Retry → data | E2E |
| F3-AC5 | `fail-after-first`: data stays, stale marker and last-updated time | E2E + unit (`DashboardService`) |
| F3-AC6 | `stale`: stale marker shown | E2E + unit (staleness rule) |
| F3-AC7 | Every refresh trigger reloads all sections; the auto-refresh interval with a fake clock | Unit (scheduler) + E2E (button, menu, shortcut) |
| F3-AC8 | The Pin button is reachable by Tab and Enter; has an accessible name | E2E |
| F3-AC9 | `--lang=en-US` and `--lang=de-DE`: formats match `Intl` expectations | E2E |
| F3-AC10 | The badge is present on the dashboard and in About; the marker on a widget | E2E |
| F3-AC11 | axe scan in light and dark mode: no violations; a keyboard-only manual pass | E2E + manual record |
| F3-AC12 | At window widths 800, 1024 and 1600: no horizontal scroll, no overlap | E2E (bounding-box checks) |

## 5. Requirement traceability

- F3-R1 → `shared/greeting.ts`, header → F3-AC1
- F3-R2 → KPI tile, fixtures → F3-AC2
- F3-R3 → SVG trend chart → F3-AC2
- F3-R4 → data table → F3-AC2
- F3-R5 → independent section loading → F3-AC3
- F3-R6 → per-section error with Retry → F3-AC4, F3-AC5
- F3-R7 → staleness rule in `DashboardService` → F3-AC5, F3-AC6
- F3-R8 → `RefreshScheduler`, menu, tray, shortcut → F3-AC7
- F3-R9 → `MockGnomeClient`, fixtures, scenarios → F3-AC2 to F3-AC6
- F3-R10 → Pin button on each tile → F3-AC8
- F3-R11 → `shared/format.ts` → F3-AC9
- F3-R12 → sample-data badge and marker → F3-AC10
- F3-R13 → accessibility measures → F3-AC11
- F3-R14 → responsive grid → F3-AC12

## 6. Decisions

1. **Demo scenarios in the packaged build (approved 2026-12-25).** F3-R9 says the mock can simulate delay, errors and stale data "for tests and demos". I propose the packaged app also reads `RSA_MOCK_SCENARIO` from the environment, so a presenter can launch the app in a chosen state from the command line. This affects only mock data, not security, and adds no menu item.
