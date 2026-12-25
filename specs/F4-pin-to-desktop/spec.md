# F4: Pin to desktop

- Status: **Approved (gate 1)**, 2026-12-25. Changed 2026-12-25 with approval: F4-R5, F4-R9 and F4-AC23 (widgets sit on one display), after the [widget-window spike](../../docs/spikes/widget-windows.md). Changed 2026-12-25 at gate 2 with approval: widget sizes set (F4-R2, F4-R5); drag preview added (F4-R20, F4-AC24).
- Related: ADR [0008](../../docs/adr/0008-versioned-widget-definition.md), [0003](../../docs/adr/0003-typed-validated-ipc.md); [ARCHITECTURE.md §3.3–3.4](../../docs/ARCHITECTURE.md#33-widget-definition-platform-neutral-and-placement-rsa-max-only); measures M1, M2, M4

## Problem

Business users want a few key numbers in view all day without switching to an app. RSA-max's distinguishing feature is letting them pin a KPI as a small sticky widget on their Mac or Windows desktop. The widget must stay where they put it, keep itself up to date, and come back after a restart.

## User stories

- As a business user, I want to pin a KPI tile to my desktop in one step.
- As a business user, I want to move and resize a widget, and choose whether it stays on top of other windows.
- As a business user, I want widgets to refresh themselves, and to refresh one when I choose.
- As a business user, I want my widgets to be back exactly where I left them after I restart the app or the computer.
- As a business user, I want to close a widget I no longer need.

## Requirements

| ID | Requirement |
|---|---|
| F4-R1 | The user can pin a KPI tile (only KPI tiles can be pinned) from the dashboard with its "Pin to desktop" action (F3-R10), reachable by pointer and keyboard, or by dragging the tile out of the main window (F4-R20). |
| F4-R2 | A newly pinned widget appears at once, at a default size of 220×120, near the top-right of the display that holds the main window, offset so it does not exactly cover another widget. |
| F4-R3 | Pinning a KPI that is already pinned does not create a duplicate. The existing widget comes to the front and is briefly highlighted. |
| F4-R4 | A widget shows the KPI name, value, change and as-of time, with the same loading, error and stale states as the dashboard (F3-R5 to R7). |
| F4-R5 | The user can move a widget by dragging it, and resize it between a minimum of 160×90 and a maximum of 480×320 (sizes approved 2026-12-25). Its content adapts to the size. A widget always sits fully on one display: when the user drops it across two displays, it moves fully onto the display that holds most of it (approved 2026-12-25). |
| F4-R6 | Each widget refreshes automatically every 5 minutes, and is stale under the same rule as the dashboard (F3-R7). The user can refresh one widget from its context menu, and all widgets from the tray (F1-R7). |
| F4-R7 | Each widget has a "Keep on top" setting that keeps it above normal windows. It is on by default (agreed 2026-12-25). |
| F4-R8 | The user can close a widget from its context menu or a close control. Closing a widget unpins it. |
| F4-R9 | Each widget's KPI, settings, position, size and keep-on-top state are saved whenever they change, and all of the user's widgets are restored on the next launch after the session is restored. The saved position is always a position fully on one display (F4-R5). |
| F4-R10 | If a widget's saved position is not visible on any connected display, it is moved onto the nearest visible display, at its saved size reduced if needed to fit. |
| F4-R11 | Widgets do not add entries to the Windows taskbar or the macOS Dock, and do not appear as separate apps in Alt+Tab or Cmd+Tab. |
| F4-R12 | Widgets follow the system light and dark appearance (F1-R8). |
| F4-R13 | A user can have at most 8 widgets. When the limit is reached, the Pin action explains why it is unavailable. The limit protects memory (M4), and is to be reviewed after the early memory test (agreed 2026-12-25). |
| F4-R14 | Stored widgets that are unreadable, invalid or written by a newer version are skipped without crashing, and the problem is logged. Valid widgets in the same store still load. |
| F4-R15 | Widgets belong to the signed-in user. Signing out closes them all; they return when the same user signs in again, and other users never see them (F2-R13). |
| F4-R16 | A widget can show and change only its own data and settings. It cannot reach sign-in, other widgets or app-wide functions. |
| F4-R17 | Widgets remain visible and keep refreshing while the main window is closed (F1-R11). |
| F4-R18 | From a widget, the user can open the main window (by double-click and from the context menu). |
| F4-R19 | On macOS, widgets appear on every desktop Space but not over full-screen apps (agreed 2026-12-25). |
| F4-R20 | The user can drag a KPI tile from the dashboard and drop it outside the main window to pin it. The new widget appears where it was dropped, kept fully on a visible display. Dropping inside the main window, or pressing Esc during the drag, pins nothing. The duplicate rule (F4-R3) and the limit (F4-R13) still apply. While the tile is dragged, a semi-transparent preview of the widget follows the cursor; it disappears when the tile is dropped or the drag is cancelled (approved 2026-12-25). |
| F4-R21 | The tray or menu bar menu offers "Hide all widgets", which hides every widget without unpinning it, and "Show all widgets", which brings them back. Hidden widgets are shown again at the next launch. |

## Acceptance criteria

| ID | Covers | Given / When / Then |
|---|---|---|
| F4-AC1 | R1, R2, R4 | **Given** the dashboard shows KPI tiles, **when** the user chooses "Pin to desktop" on a tile, **then** within 1 s a widget appears at the default size near the top-right of the main window's display, showing that KPI's name, value, change and as-of time. |
| F4-AC2 | R3 | **Given** KPI X is already pinned, **when** the user pins KPI X again, by button or by dragging, **then** no new widget is created and the existing one comes to the front and is briefly highlighted. |
| F4-AC3 | R5 | **Given** a widget, **when** the user drags it, **then** it moves. **When** they resize it, **then** it stops at the minimum and maximum sizes and its content stays readable at both. |
| F4-AC4 | R6, R4 | **Given** a widget showing data, **when** the user chooses Refresh in its context menu, **then** it shows updated mock data and a new as-of time. **When** the mock fails the refresh, **then** it keeps the old value and shows the stale marker. **When** the auto-refresh interval passes, **then** it refreshes without user action. |
| F4-AC5 | R7 | **Given** a widget with Keep on top on, **when** the user brings another app's window over it, **then** the widget stays visible above it. **When** Keep on top is turned off, **then** the other window can cover it. |
| F4-AC6 | R8 | **Given** a widget, **when** the user closes it, **then** it disappears and does not return after a restart. |
| F4-AC7 | R9 | **Given** 5 widgets that have been moved, resized and set to different keep-on-top states, **when** the user quits and relaunches with the same displays, **then** all 5 return with the same KPI, keep-on-top state, position and size, ±`[PLACEHOLDER: 2]` px. (Measures M2.) |
| F4-AC8 | R9 | **Given** pinned widgets, **when** the computer restarts and the app launches, **then** the widgets are restored as in F4-AC7. *Manual on Mac and Windows.* |
| F4-AC9 | R10 | **Given** a widget on a second display, **when** that display is disconnected and the app relaunches, **then** the widget is fully visible on a connected display. |
| F4-AC10 | R11 | **Given** 3 widgets are open, **then** the taskbar or Dock shows only the RSA-max app, and Alt+Tab or Cmd+Tab shows no separate widget entries. |
| F4-AC11 | R12 | **Given** widgets in light mode, **when** the system switches to dark, **then** every widget switches to dark. |
| F4-AC12 | R13 | **Given** the user has the maximum number of widgets, **when** they look at a tile's Pin action, **then** it is unavailable with an explanation. |
| F4-AC13 | R14 | **Given** a widget store containing one valid entry, one invalid entry and one with a newer schema version, **when** the app restores widgets, **then** the valid widget appears, the other two are skipped and logged, and the app keeps running. (Unit and end-to-end test.) |
| F4-AC14 | R15 | **Given** a signed-in user with widgets, **when** they sign out, **then** all widgets close; **when** they sign in again, **then** the widgets return. (See F2-AC13 for a second user.) |
| F4-AC15 | R16 | **Given** a widget window, **when** a test calls the widget API with another widget's ID or tries to call sign-in or dashboard functions, **then** the call is refused and nothing changes. |
| F4-AC16 | R17 | **Given** widgets are open, **when** the user closes the main window and waits one refresh interval, **then** the widgets stay visible and refresh. |
| F4-AC17 | R18 | **Given** the main window is closed, **when** the user double-clicks a widget, **then** the main window opens and comes to the front. |
| F4-AC18 | R19 | *Manual, macOS.* **Given** a widget, **when** the user switches to another Space, **then** the widget is visible there too; **when** an app goes full screen, **then** widgets do not appear over it. |
| F4-AC19 | M1 | *Manual usability test.* **Given** a first-time participant sees the dashboard, **when** asked to "put one of these numbers on your desktop" with no further help, **then** the time to a pinned widget is recorded (target in PRODUCT.md M1). |
| F4-AC20 | M4 | **Given** a signed-in user with 5 widgets open, **when** total app memory is measured 60 s after the 5th widget opens, **then** it is under 600 MB on both reference machines. |
| F4-AC21 | R20 | **Given** the dashboard, **when** the user drags a KPI tile and drops it on the desktop outside the main window, **then** a widget for that KPI appears at the drop point. **When** the drop is inside the main window, or the user presses Esc mid-drag, **then** no widget is created. *Automated where possible; manual on both platforms, including a drop on a second display.* |
| F4-AC22 | R21 | **Given** 3 widgets are shown, **when** the user chooses Hide all widgets in the tray, **then** all 3 disappear; **when** they choose Show all widgets, **then** all 3 return in the same places. **Given** widgets are hidden, **when** the app restarts, **then** they are shown. |
| F4-AC23 | R5, R9 | **Given** two displays, **when** the user drops a widget so that 70% of it is on display 1 and 30% on display 2, **then** it moves fully onto display 1, keeping its size; **when** the app restarts, **then** it is restored at that position (±2 px). |
| F4-AC24 | R20 | **Given** the dashboard, **when** the user drags a KPI tile, **then** a preview of the widget follows the cursor, including onto another display, without stopping the drop from being detected; **when** the tile is dropped or Esc is pressed, **then** the preview disappears at once. |

## Edge cases

- The display layout changes while widgets are open (monitor unplugged, resolution or scaling change, laptop lid closed).
- Mixed DPI: moving a widget between a 100% and a 200% scaled display keeps its intended size.
- A widget dropped exactly half on each display: it moves onto the display holding the larger part, and onto the display that already held it when the parts are equal. **Assumption:** to be confirmed in the F4 plan.
- macOS with "Displays have separate Spaces" on (the default) moves straddling windows by itself; F4-R5 makes the app's behaviour the same on every platform and setting.
- A widget dragged mostly off screen during a session.
- macOS full-screen apps: widgets do not appear over them (F4-R19).
- "Show Desktop" (Win+D, or the macOS gesture) may hide or move widgets aside. This is expected platform behaviour, not a defect, but it must be documented for users.
- The computer sleeps and wakes: widgets refresh and their staleness is evaluated straight away.
- The widget store is written while the app crashes: a half-written file must not lose every widget (save atomically).
- Many quick moves or resizes: saving must not slow the app (debounced).
- The KPI behind a widget no longer exists in the data: the widget shows a "No longer available" state with a close action.
- Drag-to-pin: a drop that would place the widget partly off screen, a drop on a second display with different scaling, or a drop over another app's window. Each produces a fully visible widget at the nearest valid position.
- Dragging out of a window works differently on macOS and Windows, so drag-to-pin is the hardest part of F4 to test automatically. Expect some manual checks.

## Out of scope

- Pinning widgets beneath all other windows, as true desktop-level widgets, which needs native code.
- A free-form widget builder or editing a widget's content.
- Pinning the chart or the table.
- Sharing widgets between users or devices.

## Open questions

None open.

### Resolved

- 2026-12-25: **What can be pinned.** KPI tiles only.
- 2026-12-25: **Keep on top.** On by default.
- 2026-12-25: **macOS Spaces.** Every Space, but not over full-screen apps.
- 2026-12-25: **Widget limit.** 8, to be reviewed after the memory test.
- 2026-12-25: **Freshness.** Refresh every 5 minutes, stale after 15 minutes (as F3).
- 2026-12-25: **Drag-to-pin.** In scope (F4-R20), alongside the Pin button.
- 2026-12-25: **Duplicates.** Pinning an already pinned KPI focuses and highlights the existing widget (F4-R3).
- 2026-12-25: **Hide all.** "Hide all widgets / Show all widgets" in the tray (F4-R21).
- 2026-12-25: **After sign-out.** Widgets close, and return when the same user signs in again (F4-R15).
