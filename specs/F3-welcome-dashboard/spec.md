# F3: Welcome dashboard

- Status: **Approved (gate 1)**, 2026-12-25
- Related: ADR [0006](../../docs/adr/0006-mock-data-only.md), [0007](../../docs/adr/0007-authprovider-gnomeclient-interfaces.md); [ARCHITECTURE.md §3.2](../../docs/ARCHITECTURE.md#32-gnomeclient-main-process-only)

## Problem

After signing in, users need to see their key business numbers at a glance and trust how current they are. The dashboard is also where users find the widgets to pin (F4). The PoC uses mock data, so the dashboard must show what it would look like with real Gnome data, including the slow, failing and stale cases.

## User stories

- As a business user, I want a personal greeting, so I know I am signed in as myself.
- As a business user, I want to see 3-4 key KPIs, one trend chart and one table at a glance.
- As a business user, I want to know when data is loading, has failed or is out of date, so I don't act on wrong numbers.
- As a business user, I want to refresh data when I choose.
- As a business user, I want to pin a KPI to my desktop from its tile.

## Requirements

| ID | Requirement |
|---|---|
| F3-R1 | The dashboard greets the user by first name, using the computer's local time: "Good morning" from 05:00 to 11:59, "Good afternoon" from 12:00 to 17:59 and "Good evening" from 18:00 to 04:59 (for example "Good morning, Alex"). If no first name is known, it uses the display name. English only. |
| F3-R2 | The dashboard shows `[PLACEHOLDER: 3-4]` KPI tiles: `[PLACEHOLDER: KPI list]`. Each tile shows the KPI name, value, change against the previous period (with good or bad shown by colour **and** by icon or text), and the data's "as of" time. |
| F3-R3 | The dashboard shows one chart: `[PLACEHOLDER: which series, for example a trend of one KPI over the last 12 periods]`. |
| F3-R4 | The dashboard shows one table: `[PLACEHOLDER: which data, for example the top 10 items for one KPI]`. |
| F3-R5 | Each section (KPI tiles, chart, table) loads independently and shows its own loading placeholder until its data arrives. |
| F3-R6 | If a section fails to load, that section alone shows an error message with a Retry action. The other sections are unaffected. If older data exists, it stays visible and is marked stale. |
| F3-R7 | A section is stale when its data is older than 15 minutes or its last refresh failed. Stale data stays visible with a clear stale marker and the time it was last updated. |
| F3-R8 | The user can refresh all sections from a dashboard control, the app menu, the tray (F1-R7) and the Refresh shortcut (F1-R6). Data also refreshes automatically every 5 minutes while the dashboard is visible. The same values apply to every KPI. |
| F3-R9 | All data comes from the mock data source, shaped from the sanitised Gnome samples `[PLACEHOLDER: Gnome sample responses]`. The mock can be set to delay, fail or return stale data for tests and demos. |
| F3-R10 | Each KPI tile offers a "Pin to desktop" action (behaviour in F4). |
| F3-R11 | Numbers, currencies, percentages and dates are formatted for the operating system's locale. |
| F3-R12 | A "Sample data" badge is always visible on the dashboard and in About, and each widget shows a subtle sample-data marker, so figures are never mistaken for real ones ([ADR-0006](../../docs/adr/0006-mock-data-only.md)). |
| F3-R13 | The dashboard can be used with the keyboard alone, has accessible names for tiles, chart and table, and meets WCAG 2.1 AA in both light and dark mode (agreed 2026-12-25). |
| F3-R14 | The layout adapts to window sizes from `[PLACEHOLDER: 800×600]` up to full screen without horizontal scrolling of the page. |

## Acceptance criteria

| ID | Covers | Given / When / Then |
|---|---|---|
| F3-AC1 | R1 | **Given** a signed-in user with given name "Alex", **when** the dashboard opens at local times 04:59, 05:00, 11:59, 12:00, 17:59 and 18:00, **then** it shows "Good evening, Alex", "Good morning, Alex", "Good morning, Alex", "Good afternoon, Alex", "Good afternoon, Alex" and "Good evening, Alex" respectively. |
| F3-AC2 | R2, R3, R4, R9 | **Given** the mock returns normal data, **when** the dashboard loads, **then** it shows `[PLACEHOLDER: N]` KPI tiles with name, value, change and as-of time, one chart and one table with the mock values. |
| F3-AC3 | R5 | **Given** the mock delays each section by 2 s, **when** the dashboard opens, **then** each section shows a loading placeholder until its own data arrives. |
| F3-AC4 | R6 | **Given** the mock fails the chart only, **when** the dashboard loads, **then** the chart shows an error with Retry while tiles and table show data; **when** the mock recovers and the user presses Retry, **then** the chart shows data. |
| F3-AC5 | R6, R7 | **Given** the dashboard shows data, **when** a later refresh fails, **then** the previous data stays visible with a stale marker and the last-updated time. |
| F3-AC6 | R7 | **Given** the mock returns data with an as-of time older than the stale threshold, **when** it is shown, **then** it is marked stale. |
| F3-AC7 | R8 | **Given** the dashboard is visible, **when** the user triggers Refresh from the dashboard control, the menu, the tray or the shortcut, **then** every section reloads. **Given** the auto-refresh interval passes, **then** every section reloads without user action. |
| F3-AC8 | R10 | **Given** the dashboard shows KPI tiles, **when** the user looks at a tile, **then** a "Pin to desktop" action is available by pointer and by keyboard. |
| F3-AC9 | R11 | **Given** the OS locale is set to `[PLACEHOLDER: two locales, for example en-US and de-DE]`, **when** the dashboard shows values, **then** numbers, currencies and dates use that locale's format. |
| F3-AC10 | R12 | **Given** the dashboard, About and a pinned widget, **then** the dashboard and About show the "Sample data" badge and the widget shows the sample-data marker. |
| F3-AC11 | R13 | **Given** the dashboard in light and in dark mode, **when** an automated accessibility check runs and a manual keyboard-only pass is made, **then** there are no contrast or naming violations, and every tile action can be reached and used by keyboard. |
| F3-AC12 | R14 | **Given** the window is resized from the minimum size to full screen, **then** no section overlaps and the page never scrolls horizontally. |

## Edge cases

- A KPI with no previous value: show no change rather than 0%.
- Very large, negative or zero values, and long KPI names.
- An empty table or a chart with no points: a "No data" message, not an error.
- A refresh triggered while a refresh is already running: no duplicate requests.
- The computer wakes from sleep: data refreshes and its staleness is evaluated straight away.
- Sign-out during a refresh: in-flight results are discarded.

## Out of scope

- Live Gnome calls.
- Filtering, drill-down, choosing date ranges, or configuring which KPIs appear.
- Exporting data.
- Pinning the chart or the table (F4 pins KPI tiles only; see F4 open questions).

## Open questions

1. Which 3-4 KPIs, which chart and which table? Please supply sanitised Gnome samples for each.

### Resolved

- 2026-12-25: **Freshness.** Auto-refresh every 5 minutes; data is stale when over 15 minutes old or after a failed refresh. The same for every KPI.
- 2026-12-25: **Accessibility.** WCAG 2.1 AA.
- 2026-12-25: **Greeting.** Morning, afternoon and evening, with boundaries at 05:00, 12:00 and 18:00 local time; English only (F3-R1).
- 2026-12-25: **Sample-data badge.** Always visible on the dashboard and in About, with a subtle marker on widgets (F3-R12).
