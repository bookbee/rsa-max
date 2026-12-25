# F4: Pin to desktop, plan

- Status: **Draft (gate 2)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Foundation: [PLAN-FOUNDATION.md](../../docs/PLAN-FOUNDATION.md) · ADR: [0008](../../docs/adr/0008-versioned-widget-definition.md)
- Spikes: [M4 memory](../../docs/spikes/M4-memory.md), [widget windows](../../docs/spikes/widget-windows.md). Much of this design was proven in `spikes/widget-windows`, and the plan reuses its rules.

## 1. Design

### Modules

| Module | Process | Responsibility | Requirements |
|---|---|---|---|
| `widgets/WidgetManager.ts` | Main | Owns all widgets: pin, close, restore, hide and show, the limit, duplicates; maps `webContents.id` → widget ID for IPC scoping | R1–R3, R8, R9, R13, R15–R17, R21 |
| `widgets/widgetWindow.ts` | Main | Creates a widget window with the spike's proven options; handles move and resize | R5, R7, R11, R12, R19 |
| `widgets/placement.ts` | Main | The one-display rule `ensureOnOneDisplay` (ported from the spike's `placement.js`), the default position, and the drop position | R2, R5, R10, R20 |
| `widgets/widgetStore.ts` | Main | Per-user store: zod validation, migrations, atomic debounced saving | R9, R14, R15 |
| `widgets/WidgetRefresher.ts` | Main | Per-widget 5-minute refresh, Refresh all, refresh on wake; the shared staleness rule from F3 | R4, R6 |
| `renderer/widget/*` | Renderer | Generic widget view: KPI content, states, ⋯ button, double-click | R4, R6–R8, R12, R18 |
| `renderer/main/dashboard/dragToPin.ts` | Renderer | Pointer-capture drag-to-pin from a tile | R20 |

### Widget window options (from the spike)

- **Frame and controls:** `frame: false`, `resizable: true`, `maximizable: false`, `minimizable: false`, `fullscreenable: false`, `hasShadow: true`.
- **Size:** default 220×120, minimum 160×90, maximum 480×320 (approved 2026-12-25; spec updated).
- **Taskbar and Dock (R11):** `skipTaskbar: true`, and `excludedFromShownWindowsMenu = true` on macOS. On Windows the window type is `'toolbar'`, which also keeps widgets out of Alt+Tab; this needs checking on Windows.
- **Keep on top (R7):** `setAlwaysOnTop(on, 'floating')`. The spike confirmed macOS's floating layer (3) sits above normal windows.
- **Spaces (R19):** `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false })` on macOS. The spike confirmed the Dock icon stays visible.
- **Security:** the secure factory (foundation §4) with the widget preload.

### Pinning (R1–R3, R13, R20)

```mermaid
sequenceDiagram
  autonumber
  participant D as Dashboard (renderer)
  participant M as WidgetManager (main)
  participant W as New widget window
  D->>M: widgets:pinKpi { kpiId, at? }
  M->>M: validate (known KPI; at within the displays)
  alt already pinned
    M->>W: showInactive + moveTop + event:widget:highlight
  else 8 widgets already
    M-->>D: { ok: false, code: 'limitReached' }
  else new
    M->>M: bounds = at ? drop position : default position
    M->>M: ensureOnOneDisplay(bounds)
    M->>W: create hidden, load the generic view, showInactive when ready
    M->>M: save the store (debounced)
  end
  M-->>D: event:widgets:changed { pinnedKpiIds, count, limit }
```

- **Default position (R2):** the top-right of the work area of the display holding the main window, 20 px in from the edges, moved 24 px down and left for each widget already there, so none exactly covers another.
- **Drop position (R20):** the widget is centred horizontally on the drop point, with its top 20 px above it, then made to fit on one display.
- **Duplicates (R3):** found by KPI ID. The existing widget comes to the front and briefly shows a highlight ring.
- **Limit (R13):** enforced in the main process. `event:widgets:changed` lets the dashboard show "Pinned" on pinned tiles, and disable Pin with "Limit of 8 widgets reached" when full.

### Drag-to-pin (R20): pointer capture, as chosen by the spike, with a preview

The spike found pointer capture accurate to within 1 px; HTML5 drag and drop was off by 89 px.

1. `pointerdown` on a tile (not on its button), then `setPointerCapture`. Drag mode starts only after 6 px of movement, so clicks still work.
2. During the drag: the tile shows a dragging style, a hint reads "Release outside the window to pin", and a **preview window** follows the cursor (approved 2026-12-25):
   - The renderer sends `widgets:dragPreview { phase: 'start', kpiId }` when drag mode starts, and `{ phase: 'end' }` on drop or cancel.
   - The main process shows one reusable preview window: frameless, transparent, 70% opaque, `focusable: false`, `setIgnoreMouseEvents(true)` (so it never takes the pointer from the tile), Keep on top, created on the first drag and then kept hidden.
   - While a drag is active, the main process moves the preview to `screen.getCursorScreenPoint()` about 60 times a second, using the same offset as the drop position, so the preview shows where the widget will land. The renderer sends no position messages.
   - The preview hides at once on `end`, if the main window loses focus, or after 30 s without an `end` (safety net).
3. `pointerup` outside the window's client area → `widgets:pinKpi { kpiId, at: { x: screenX, y: screenY } }`. Released inside, nothing happens.
4. `Escape` or `pointercancel` cancels the drag. The spike logged 3 unexplained `pointercancel` events, which are treated as a cancel and logged, so the cause can be found.

### Moving, resizing and the one-display rule (R5, R10)

- Moving uses the window's drag region (`-webkit-app-region: drag`) over the widget body. The ⋯ button and the value stay clickable (`no-drag`).
- **On `moved`** (when the user drops it), the manager applies `ensureOnOneDisplay`. If the widget straddles displays, it is moved fully onto the display holding most of it (F4-R5, approved 2026-12-25), then saved. Because the rule changes nothing when applied a second time (unit-tested in the spike), restores are exact (M2).
- **On `resized`:** the size is clamped by the window's minimum and maximum, then saved.
- **Display changes** at runtime (`display-removed`, `display-metrics-changed`): the rule is re-applied to every widget (R10).

### Restore, sign-out and quit (R9, R14, R15, R17)

- **After sign-in or session restore:**
  1. Load this user's store (file name from F2).
  2. Skip and log invalid or newer entries (R14).
  3. Apply `ensureOnOneDisplay` to each.
  4. Create the windows hidden and show each one inactive when it's ready.
  5. Apply each widget's Keep on top state.
- **Unpinning vs closing:** only a user's Close unpins (R8). Sign-out and quit save the store first, then destroy the windows through an internal path that doesn't unpin.
- **Main window closed (R17):** widgets don't depend on it and keep refreshing.

### Refresh and content (R4, R6, R12)

- Each widget has a 5-minute timer, offset by a few seconds per widget so they don't all fire at once.
- Data comes from `GnomeClient.getKpi(kpiId)`. The result goes only to that widget's window as `event:widget:data` (`Section<Kpi>`), and staleness uses the F3 rule.
- **Refresh all** (tray) and waking from sleep refresh every widget.
- Widget content: label, value, change, as-of time, a small sample-data marker, and the same loading, error and stale visuals as the dashboard tiles. Dark mode comes from CSS (R12).

### Context menu, double-click, Hide all (R6–R8, R18, R21)

- **Menu:** the ⋯ button, and right-click, open a native menu built in the main process: Keep on top (checkbox), Refresh, Open RSA-max, Close widget.
  - Right-click on a drag region may not reach the page on macOS. On Windows, Electron fires `system-context-menu` for drag regions, which is handled too. The hands-on check is still open (spike), so the ⋯ button is the guaranteed route.
- **Double-click (R18):** double-clicking the value area (which is outside the drag region) opens the main window. `maximizable: false` stops the OS zooming the widget.
- **Hide all / Show all (R21):** tray items that hide and show every widget window without unpinning. The hidden state isn't saved, so a restart shows them (spike check W5).

## 2. Interfaces and data shapes

- `WidgetDefinitionV1`, `WidgetPlacement` and `WidgetStoreFile` are as in [ARCHITECTURE.md §3.3](../../docs/ARCHITECTURE.md#33-widget-definition-platform-neutral-and-placement-rsa-max-only).
- `refresh.intervalSeconds` is 300 for the PoC.
- `placement.displayId` is a hint only: placement always follows the one-display rule.

| Channel | Caller | Request | Response |
|---|---|---|---|
| `widgets:pinKpi` | Main window | `{ kpiId: string, at?: { x: number, y: number } }` | `{ ok: true, widgetId, created } \| { ok: false, code: 'limitReached' \| 'unknownKpi' }` |
| `widgets:list` | Main window | `{}` | `{ widgets: { widgetId, kpiId }[], limit: 8 }` |
| `widgets:dragPreview` | Main window | `{ phase: 'start', kpiId: string } \| { phase: 'end' }` | `{ ok: true }` |
| `event:widgets:changed` | → main window | | `{ pinnedKpiIds: string[], count: number, limit: number }` |
| `widget:get` | Widget | `{}` | `{ definition, alwaysOnTop }`, for the sender's own widget only |
| `widget:refresh` | Widget | `{}` | `{ ok: true }` |
| `widget:openMenu` | Widget | `{}` | `{ ok: true }` (native menu shown by the main process) |
| `widget:openMain` | Widget | `{}` | `{ ok: true }` |
| `event:widget:data` | → that widget | | `Section<Kpi>` |
| `event:widget:highlight` | → that widget | | `{}` |

**No widget channel takes a widget ID** (R16). Keep on top and Close go through the native menu, so they need no channels of their own.

## 3. Risks

| Risk | Mitigation |
|---|---|
| Windows behaviour is unknown: Alt+Tab, mixed-DPI `setBounds`, topmost against other apps | Port the window-list helper to Windows (`tools/winlist/winlist.ps1`, using `EnumWindows`, `GetWindowRect` and the topmost style) and run the spike checklist on the Windows reference laptop before building F4 |
| Right-click doesn't reach drag regions on macOS | The ⋯ button is always available; check during the build, and if needed make only the title row a drag region |
| The drag preview lags, flickers or blocks the drop on one platform (transparent windows and mixed DPI differ) | It ignores mouse events and can't take focus; the position comes from the OS cursor; test on both platforms early. If it misbehaves on one platform, it is switched off there and the hint alone remains |
| Drag-to-pin is still not found by first-time users (M1) | Hint text plus the preview; the Pin button stays the main route; watch the M1 usability test |
| Graphics-process memory outlier (M4 spike: 364 MB once) | A 30-minute soak test with 5 widgets, logging process memory every minute |
| Many widgets refreshing at once on wake | Offset timers, plus at most 2 requests in flight in the data service |
| Two-display automated checks not re-run after the rule change | Re-run `npm run auto` in the spike with both displays connected before F4 is built |

## 4. Test approach

| Criterion | Test | Type |
|---|---|---|
| F4-AC1 | Pin from a tile → window at the default position, correct content, within 1 s | E2E + winlist |
| F4-AC2 | Pin twice by button; by drag → no new window, highlight event | E2E (button); manual record (drag) |
| F4-AC3 | Minimum and maximum size enforced; content readable at both | E2E (`setSize` beyond the limits) + manual record (real resize) |
| F4-AC4 | Manual refresh, failed refresh → stale, auto-refresh with a fake clock | Unit (refresher) + E2E |
| F4-AC5 | Keep on top on and off: layer and stacking order from the OS | E2E + winlist (as spike W1, W2) |
| F4-AC6 | Close → gone after restart | E2E |
| F4-AC7 | 5 widgets moved, resized, mixed Keep on top → restart → ±2 px, same KPI and state | E2E + winlist (as spike R2, R3); measures M2 |
| F4-AC8 | Computer restart | Manual record (Mac, Windows) |
| F4-AC9 | Display removed | Unit (placement) + manual record (unplug) |
| F4-AC10 | Taskbar, Dock, Alt+Tab, Cmd+Tab | Manual record (both platforms) |
| F4-AC11 | Dark mode switch | E2E |
| F4-AC12 | Limit reached → Pin disabled with explanation | E2E |
| F4-AC13 | Store with valid, invalid and newer entries | Unit + E2E (as spike R1) |
| F4-AC14 | Sign out closes widgets; sign in restores them | E2E |
| F4-AC15 | A widget calls another widget's data or the auth channels → refused | Integration (IPC router) + E2E |
| F4-AC16 | Main window closed → widgets stay and refresh | E2E |
| F4-AC17 | Double-click the value → main window opens | Manual record (real double-click) + E2E (`dblclick` event) |
| F4-AC18 | Spaces and full-screen apps (macOS) | Manual record |
| F4-AC19 | M1: first-time users pin a widget | Manual usability test (5 people), recorded |
| F4-AC20 | M4: private memory with 5 widgets | Measurement script from the M4 spike, on both reference machines |
| F4-AC21 | Drag-to-pin onto each display; inside → none; Esc → none | Unit (drop position) + manual record (real drag) |
| F4-AC22 | Hide all / Show all; restart shows them | E2E + winlist (as spike W5) |
| F4-AC23 | Dropped 70/30 across displays → moves fully onto the first; restored there | Unit (placement) + manual record with two displays |
| F4-AC24 | The preview follows the cursor across displays; disappears on drop and Esc; doesn't block the drop | Unit (preview offset, safety timeout) + E2E (`dragPreview` start and end show and hide the window, which ignores mouse events) + manual record (real drag, both platforms) |

## 5. Requirement traceability

- F4-R1 → Pin button + `widgets:pinKpi`; drag-to-pin → F4-AC1, F4-AC21
- F4-R2 → default position in `placement.ts` → F4-AC1
- F4-R3 → duplicate check + highlight → F4-AC2
- F4-R4 → widget view states, F3 staleness rule → F4-AC1, F4-AC4
- F4-R5 → drag region, size limits, the one-display rule on `moved` → F4-AC3, F4-AC23
- F4-R6 → `WidgetRefresher`, menu Refresh, tray Refresh all → F4-AC4
- F4-R7 → `setAlwaysOnTop('floating')`, menu checkbox → F4-AC5
- F4-R8 → menu Close → unpin → F4-AC6
- F4-R9 → `widgetStore` debounced save + restore → F4-AC7, F4-AC8, F4-AC23
- F4-R10 → `ensureOnOneDisplay` at restore and on display changes → F4-AC9
- F4-R11 → `skipTaskbar`, Windows `toolbar` type, macOS window menu exclusion → F4-AC10
- F4-R12 → CSS `prefers-color-scheme` → F4-AC11
- F4-R13 → limit in `WidgetManager`, `event:widgets:changed` → F4-AC12
- F4-R14 → zod validation in `widgetStore` → F4-AC13
- F4-R15 → per-user store; sign-out destroys without unpinning → F4-AC14
- F4-R16 → IPC router maps the sender to its widget; no widget-ID parameters → F4-AC15
- F4-R17 → widgets independent of the main window → F4-AC16
- F4-R18 → double-click the value; menu Open RSA-max → F4-AC17
- F4-R19 → `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: false })` → F4-AC18
- F4-R20 → `dragToPin.ts` (pointer capture), drop position, drag preview window → F4-AC21, F4-AC24
- F4-R21 → tray Hide all / Show all → F4-AC22

## 6. Decisions and open items

- 2026-12-25: **Widget sizes** approved: 220×120 default, 160×90 to 480×320.
- 2026-12-25: **Drag preview** approved and added to the design (F4-R20, F4-AC24).
- Open: **equal split.** A widget dropped exactly half on each display stays on the display it was on before the drag (the spec assumption). Confirm during the build.
