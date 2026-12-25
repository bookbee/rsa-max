# F1: App shell, plan

- Status: **Draft (gate 2)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Foundation: [PLAN-FOUNDATION.md](../../docs/PLAN-FOUNDATION.md)

## 1. Design

### Modules (main process)

| Module | Responsibility | Requirements |
|---|---|---|
| `app/lifecycle.ts` | Single-instance lock, startup sequence, quit handling, macOS `activate` | R1–R4, R11 |
| `app/menu.ts` | Builds the application menu from a platform-specific template; enables or disables items from the auth state | R5, R6 |
| `app/tray.ts` | Tray (Windows) or menu bar (macOS) icon and menu; rebuilt when the auth or widget state changes | R7, R14 |
| `windows/factory.ts` | Secure window factory (foundation §4) | R13 |
| `windows/splash.ts` | Delayed splash window | R1, R2 |
| `windows/mainWindow.ts` | Main window creation, saved bounds, close behaviour | R4, R9–R11 |
| `windows/windowState.ts` | Loads and saves `settings.json` → `mainWindow` bounds; a pure placement check | R9, R10 |
| `app/about.ts` | About panel | R12 |

### Startup sequence (R1, R2, R3)

1. `app.requestSingleInstanceLock()`. If the lock isn't granted, quit at once. The running instance handles `second-instance` by showing and focusing the main window (R3).
2. Start a 500 ms timer. If the first screen isn't ready when it fires, show the splash.
3. Restore the session (F2), then create the main window hidden, loading either the sign-in screen or the dashboard.
4. When the renderer signals `app:firstScreenReady` (sent after its first meaningful paint, not on `ready-to-show`), show the main window, cancel the timer, and close the splash if it opened.
5. If any startup step throws, or no ready signal arrives within 10 s, replace the splash with a native error dialog offering a Quit button, and log the cause (R2).
6. Timestamps for each step are logged. M3 is measured from process start to `firstScreenReady` on the dashboard.

**Splash:** a static, frameless, centred window with no preload. It uses the system appearance through `prefers-color-scheme`, so it follows dark mode (R8).

### Menus (R5, R6)

- **macOS:** RSA-max (About, Hide, Hide Others, Show All, Quit ⌘Q), Edit (standard roles), View (Refresh ⌘R, Actual Size and zoom roles), Window (Minimize, Zoom, Bring All to Front), Help (placeholder link to docs).
- **Windows:** an always-visible menu bar (`autoHideMenuBar: false`): File (Refresh Ctrl+R, Sign out, Exit), Edit (standard roles), View (zoom roles), Window (Minimize, Close), Help (About RSA-max).
- **No Settings item** (decision of 2026-12-25), and **no Ctrl+Q on Windows**. Exit lives only in the File menu and the tray.
- Sign out and Refresh are disabled when signed out.
- Menu actions call the same main-process services the IPC handlers use, so there is one code path for each action.

### Tray (R7, R14)

- Icon: template images for the macOS menu bar (`trayTemplate.png` and `@2x`) and a `.ico` for Windows, from `[PLACEHOLDER: RSA branding]`.
- Menu items:
  - **Open RSA-max**
  - **Refresh all**
  - **Hide all widgets / Show all widgets** (from F4, shown only when widgets exist)
  - **Sign out** (when signed in)
  - **Quit**
- Clicking the Windows tray icon opens the main window, which is the Windows convention.
- **First-close notice (R14, Windows only):** when the main window is first closed, show a `Notification` saying that RSA-max is still running in the tray and how to quit it. A `settings.json` flag (`trayNoticeShown`) stops it repeating.

### Closing and quitting (R11)

- The main window's `close` event is intercepted unless the app is quitting: the window is hidden, not destroyed, so reopening is instant and keeps its state.
- `window-all-closed` does not quit.
- On macOS, `activate` (clicking the Dock icon) shows the main window.
- Quitting (menu, tray, ⌘Q) sets an `isQuitting` flag, flushes the debounced stores, then quits.

### Window state (R9, R10)

- Saved fields: `{ x, y, width, height, isMaximized, displayId }`. They are saved, debounced, on `moved`, `resized`, `maximize` and `unmaximize`, using `getNormalBounds()` so a maximised window remembers its normal size.
- **Restore rule** (a pure function, unit-tested): if at least 50% of the saved bounds fall inside a display's work area, use them as saved. Otherwise centre the window on the primary display, at the saved size reduced to fit. The 50% threshold matches the spec's "mostly off every display" and differs from widgets, which must be fully on one display (F4-R5).
- Default size: 1200×800, centred on the primary display. Minimum size: 800×600 (`[PLACEHOLDER: 800×600]` in F3-R14).

### Dark mode (R8)

- `nativeTheme.themeSource = 'system'`.
- Renderers style themselves with CSS custom properties under `prefers-color-scheme`, so there is no IPC.
- Window background colours are set from `nativeTheme.shouldUseDarkColors` to avoid a white flash, and updated on `nativeTheme`'s `updated` event.

### About (R12)

- **macOS:** `app.setAboutPanelOptions` with the name, the version (from `package.json`, injected at build time) and "Sample data: figures are not real".
- **Windows:** a small native message box with the same text.

## 2. Interfaces and data shapes

```ts
// src/shared/settings.ts (zod schema; the type is inferred)
interface SettingsFileV1 {
  settingsVersion: 1;
  mainWindow?: { x: number; y: number; width: number; height: number; isMaximized: boolean; displayId?: string };
  trayNoticeShown: boolean;   // R14
}

// IPC (added to the foundation contract)
// 'app:firstScreenReady'   main window → main   request: {}   (R1, M3 timing)
// 'app:getInfo'            main window → main   response: { version: string; platform: 'darwin' | 'win32' }
```

## 3. Risks

| Risk | Mitigation |
|---|---|
| The splash flashes for a few frames when startup is close to 500 ms | Once shown, the splash stays at least 300 ms. Tune after measuring M3 |
| The Windows notification can't be shown (notifications disabled) | It is best effort: if it fails, set the flag anyway and log. Behaviour is also documented in the README |
| Hiding instead of destroying the main window keeps a renderer alive (about 64 MB, from the M4 spike) | Accepted for instant reopening. Revisit if M4 is tight on Windows |
| Mixed-DPI rounding when restoring bounds on Windows | Unit-test the restore rule; an end-to-end check with the Windows winlist helper |

## 4. Test approach

| Criterion | Test | Type |
|---|---|---|
| F1-AC1 | Slow and fast startup through `RSA_TEST_STARTUP_DELAY`: the splash appears only when startup is slow | E2E |
| F1-AC2 | A forced startup failure (test switch) shows the error dialog with Quit | E2E (dialog stubbed with Playwright `electronApp.evaluate`) |
| F1-AC3 | A second launch exits, and the first instance's window gets focus | E2E |
| F1-AC4 | Menu templates per platform (unit); real menu bar on each OS, Windows Alt+F4 behaviour | Unit + manual record |
| F1-AC5 | Tray menu items and actions call the right services | Unit (menu built against a fake) + manual record for the real tray |
| F1-AC6 | Toggling `nativeTheme.themeSource` changes computed colours in every window | E2E |
| F1-AC7 | Move and resize, relaunch, bounds equal ±2 px; maximised restores maximised | E2E + winlist |
| F1-AC8 | Restore rule with a saved display that no longer exists | Unit; manual record with a monitor unplugged |
| F1-AC9 | Close the main window with a widget pinned: the app is alive, the widget is visible, the tray reopens the window | E2E |
| F1-AC10 | The About content contains the version and the sample-data notice | Unit + manual record |
| F1-AC11 | Every window type: webPreferences values, `typeof require === 'undefined'`, navigation blocked, `window.open` denied | E2E |
| F1-AC12 | The first close shows the notice and the second doesn't (notification stubbed) | E2E on Windows + manual record |

## 5. Requirement traceability

- F1-R1 → startup sequence, `windows/splash.ts` → F1-AC1
- F1-R2 → startup sequence step 5 → F1-AC2
- F1-R3 → `app/lifecycle.ts` single-instance lock → F1-AC3
- F1-R4 → `windows/mainWindow.ts` → F1-AC1, F1-AC7
- F1-R5 → `app/menu.ts` → F1-AC4
- F1-R6 → menu accelerators → F1-AC4
- F1-R7 → `app/tray.ts` → F1-AC5
- F1-R8 → `nativeTheme` and CSS variables → F1-AC6
- F1-R9 → `windows/windowState.ts` → F1-AC7
- F1-R10 → restore rule → F1-AC8
- F1-R11 → closing and quitting → F1-AC9
- F1-R12 → `app/about.ts` → F1-AC10
- F1-R13 → `windows/factory.ts` (foundation §4) → F1-AC11
- F1-R14 → tray first-close notice → F1-AC12
