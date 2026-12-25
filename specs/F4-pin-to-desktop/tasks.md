# F4: Pin to desktop, tasks

- Status: **Draft (gate 3)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) · Rules for all tasks: [TASKS-FOUNDATION.md](../../docs/TASKS-FOUNDATION.md#how-tasks-work-all-task-files)
- Branch: `feat/F4-pin-to-desktop` · Depends on: F0, F1, F2, F3

### F4-T00: Close the open spike checks before building
- **Satisfies:** F4 plan risks (Windows behaviour, the two-display re-run).
- **Blocked by:** a second display reconnected to this Mac (a); the Windows reference laptop (b).
- **Do:**
  - (a) Re-run `npm run auto` in `spikes/widget-windows` with both displays connected, and update the spike report.
  - (b) Run the spike's hands-on checklist and the M4 measurement on the Windows reference laptop, and record the results.
  - Collect your team's macOS checklist results.
- **Verify:** spike reports updated with dates and platforms. Any surprise goes back to the F4 plan (and the spec, if needed) before F4-T03.

### F4-T01: Placement rules
- **Satisfies:** F4-R2, F4-R5, F4-R10, F4-R20 (drop position).
- **Do:** `widgets/placement.ts`: `ensureOnOneDisplay` (ported from the spike), the default position with a 24 px cascade, the drop position (centred on the cursor, top 20 px above it), and equal splits staying on the original display.
- **Verify:** unit tests: the spike's 10 placement cases, the default cascade, the drop position at display edges, the equal split, and applying the rule twice changes nothing (F4-AC9 and F4-AC23 rule level).

### F4-T02: Per-user widget store
- **Satisfies:** F4-R9, F4-R14, F4-R15.
- **Do:** `widgets/widgetStore.ts`: the `WidgetStoreFile` and `WidgetDefinitionV1` schemas, the per-user path (F2-T09), skipping and logging invalid or newer entries, debounced saving, and flush.
- **Verify:** unit tests: valid, invalid and newer entries mixed; an unreadable file is quarantined; the owner is checked (F4-AC13 unit).

### F4-T03: Widget window and scoped widget API
- **Satisfies:** F4-R5, F4-R7, F4-R11, F4-R12, F4-R16, F4-R19.
- **Do:**
  - `widgets/widgetWindow.ts` with the plan's options: sizes, Keep on top at `floating`, all Spaces, `skipTaskbar`, the `toolbar` type on Windows.
  - The widget preload.
  - The channels `widget:get`, `widget:refresh`, `widget:openMenu`, `widget:openMain` and `event:widget:*`, scoped by sender.
  - The widget window added to the F1-T10 security test.
- **Verify:** an integration test where a widget's calls touch only its own widget and auth or dashboard channels are refused (F4-AC15); F1-AC11 passes for widget windows.

### F4-T04: Pin by button, duplicates and the limit
- **Satisfies:** F4-R1, F4-R2, F4-R3, F4-R13.
- **Do:** `WidgetManager.pinKpi`: validation, duplicate focus and highlight, the limit of 8, creating the window hidden and showing it inactive, and `event:widgets:changed`. In the dashboard, tiles show Pinned and the Pin button is disabled at the limit, with an explanation.
- **Verify:** end-to-end tests: pin → window at the default position within 1 s, using the window-truth helper (F4-AC1); pinning twice (F4-AC2, button part); the limit (F4-AC12).

### F4-T05: Widget view and refresh
- **Satisfies:** F4-R4, F4-R6, F4-R12.
- **Do:**
  - The generic widget renderer for the `kpi` kind: content, loading, error and stale states, the sample-data marker, dark mode.
  - `WidgetRefresher`: offset 5-minute timers, Refresh all, refresh on wake, the F3 staleness rule.
- **Verify:** unit tests of the refresher with a fake clock; end-to-end tests of manual refresh, failed refresh → stale, auto-refresh (F4-AC4) and dark mode (F4-AC11).

### F4-T06: Context menu and double-click
- **Satisfies:** F4-R6, F4-R7, F4-R8, F4-R18.
- **Do:**
  - The ⋯ button and right-click open the native menu (Keep on top, Refresh, Open RSA-max, Close widget). On Windows, `system-context-menu` is handled too.
  - Double-clicking the value opens the main window.
- **Verify:**
  - end-to-end tests:
    - Keep on top on and off, with the layer and order from the OS (F4-AC5);
    - closing unpins, and the widget stays gone after a restart (F4-AC6);
    - a `dblclick` event opens the main window (F4-AC17).
  - a manual record of a real right-click and double-click on both platforms.

### F4-T07: Moving, resizing and display changes
- **Satisfies:** F4-R5, F4-R10.
- **Do:** apply `ensureOnOneDisplay` on `moved` and on `display-removed` and `display-metrics-changed`, then save; enforce the size limits.
- **Verify:** an end-to-end test of `setSize` beyond the limits (F4-AC3); a manual record of a real resize; a manual record of a 70/30 drop across two displays (F4-AC23) and of unplugging a display (F4-AC9).

### F4-T08: Restore, sign-out and quit
- **Satisfies:** F4-R9, F4-R15, F4-R17.
- **Do:** restore after sign-in or session restore; sign-out and quit save and then destroy windows without unpinning; widgets keep running while the main window is closed. This fills the F2-T08 hook.
- **Verify:** end-to-end tests:
  - 5 widgets moved, resized and with mixed Keep on top, then a restart: ±2 px, same KPI and state (F4-AC7, M2);
  - sign-out and sign-in again (F4-AC14);
  - main window closed (F4-AC16);
  - the widget parts of F1-AC9 and F2-AC11;
  - two users (F2-AC13).

### F4-T09: Drag-to-pin with pointer capture
- **Satisfies:** F4-R20.
- **Do:** `dragToPin.ts`: a 6 px threshold, `setPointerCapture`, the dragging style and hint, pinning on release outside the window, cancel on Esc and `pointercancel` (logged).
- **Verify:** unit tests of the outside-the-window test and the threshold; a manual record of real drags onto each display, inside the window and with Esc (F4-AC21), and pinning a duplicate by drag (F4-AC2, drag part).

### F4-T10: Drag preview
- **Satisfies:** F4-R20.
- **Do:** the `widgets:dragPreview` channel; one reusable preview window (transparent, 70% opaque, `focusable: false`, ignores mouse events, Keep on top), moved to the OS cursor about 60 times a second, hidden on `end`, loss of focus or the 30 s safety net.
- **Verify:** unit tests of the preview offset and the safety timeout; an end-to-end test that start and end show and hide the window and that it ignores mouse events; a manual record of real drags across displays on both platforms (F4-AC24).

### F4-T11: Hide all and Show all
- **Satisfies:** F4-R21.
- **Do:** tray items (from F1-T06) shown when widgets exist; the hidden state lives in memory only.
- **Verify:** an end-to-end test with the window-truth helper: hide, show, and restart shows them (F4-AC22).

### F4-T12: Memory and soak test
- **Satisfies:** M4 (F4-AC20); the GPU outlier risk.
- **Blocked by (partly):** the 8 GB Air and the Windows reference laptop.
- **Do:** adapt the M4 spike's measurement to the real app (private memory, 5 widgets, 60 s); a 30-minute soak logging process memory every minute.
- **Verify:** results recorded for each reference machine; under 600 MB; no growth trend in the soak.

### F4-T13: First-time user test (M1)
- **Satisfies:** M1 (F4-AC19).
- **Do:** a moderated test with 5 people who haven't seen the app, timed from the dashboard being visible to a pinned widget; note whether they use drag or the button.
- **Verify:** a record in `docs/verification/`; at least 4 of 5 in under 60 s.

### F4-T14: Verify F4
- **Satisfies:** all F4 criteria.
- **Do:** manual records for F4-AC8 (computer restart), F4-AC10 (taskbar, Dock, Alt+Tab, Cmd+Tab), F4-AC18 (Spaces and full-screen apps) and the drag and preview records on both platforms; run all F4 tests; update STATUS.md.
- **Verify:** every F4 criterion links to evidence, with platforms stated.
