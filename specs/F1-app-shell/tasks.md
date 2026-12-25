# F1: App shell, tasks

- Status: **Draft (gate 3)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) · Rules for all tasks: [TASKS-FOUNDATION.md](../../docs/TASKS-FOUNDATION.md#how-tasks-work-all-task-files)
- Branch: `feat/F1-app-shell` · Depends on: F0

### F1-T01: Main window and saved window state
- **Satisfies:** F1-R4, F1-R9, F1-R10.
- **Do:** `windows/mainWindow.ts` using the secure factory; `windows/windowState.ts` with the settings schema, debounced saving with `getNormalBounds()`, and the pure restore rule (keep if at least 50% is on a display, otherwise centre on the primary display).
- **Verify:**
  - unit tests of the restore rule (on screen, 50% boundary, missing display, larger than the display);
  - an end-to-end test of move and resize, then relaunch, ±2 px, using the window-truth helper, including the maximised case (F1-AC7);
  - unit test for F1-AC8.

### F1-T02: Single instance and startup sequence
- **Satisfies:** F1-R3.
- **Do:** `app/lifecycle.ts` with the single-instance lock, `second-instance` focusing the window, and the startup steps from the plan with step timestamps logged (for M3).
- **Verify:** an end-to-end test where a second launch exits and the first window is focused (F1-AC3).

### F1-T03: Delayed splash and startup failure
- **Satisfies:** F1-R1, F1-R2.
- **Do:**
  - `windows/splash.ts`: shown only if the first screen isn't ready within 500 ms, then kept at least 300 ms.
  - The `app:firstScreenReady` channel.
  - A 10 s guard, and an error dialog with Quit.
  - The test switches `RSA_TEST_STARTUP_DELAY` and `RSA_TEST_STARTUP_FAIL`.
- **Verify:** end-to-end tests of slow and fast startup (F1-AC1) and forced failure (F1-AC2).

### F1-T04: Closing and quitting
- **Satisfies:** F1-R11.
- **Do:** hide on close unless quitting; `window-all-closed` doesn't quit; macOS `activate` shows the window; quitting flushes the stores.
- **Verify:** an end-to-end test that the app is alive after closing and the tray reopens it. The widget part of F1-AC9 completes in F4-T08.

### F1-T05: Menus
- **Satisfies:** F1-R5, F1-R6.
- **Do:** `app/menu.ts` with macOS and Windows templates (no Settings, no Ctrl+Q on Windows), items enabled or disabled from the auth state, and actions calling the shared services.
- **Verify:** unit tests of both templates (items, roles, accelerators); a manual record of the real menus on both platforms (F1-AC4).

### F1-T06: Tray
- **Satisfies:** F1-R7.
- **Do:** `app/tray.ts` with placeholder icons (`[PLACEHOLDER: RSA branding]`), the menu from the plan, Windows click-to-open, and a rebuild on auth changes. The widget items are added in F4-T11.
- **Verify:** unit tests of the menu against fake services; a manual record of the real tray on both platforms (F1-AC5).

### F1-T07: Windows first-close notice
- **Satisfies:** F1-R14.
- **Do:** a one-time `Notification` on the first close, on Windows only, with the `trayNoticeShown` flag; best effort if notifications are off.
- **Verify:** an end-to-end test with the notification stubbed: shown once, not on the second close, never on macOS (F1-AC12); a manual record on Windows.

### F1-T08: Dark mode
- **Satisfies:** F1-R8.
- **Do:** `nativeTheme.themeSource = 'system'`, CSS custom properties for both themes, and window background colours updated on change.
- **Verify:** an end-to-end test that switching `themeSource` changes the computed colours in the main and splash windows (F1-AC6).

### F1-T09: About
- **Satisfies:** F1-R12.
- **Do:** the About panel (macOS) or message box (Windows) with the name, the injected version and the sample-data notice.
- **Verify:** a unit test of the content; a manual record on both platforms (F1-AC10).

### F1-T10: Security checks for every window type
- **Satisfies:** F1-R13.
- **Do:** extend the F0-T06 end-to-end test to the splash, main and (later) widget windows: settings, no Node globals, navigation blocked, `window.open` denied, external link opened through the shell.
- **Verify:** F1-AC11 passes for the splash and main windows now. The widget window is added in F4-T03.

### F1-T11: Verify F1
- **Satisfies:** all F1 criteria.
- **Do:** run every F1 end-to-end test on macOS (and Windows when available); write dated manual records in `docs/verification/` for F1-AC4, AC5, AC8 (unplugging a monitor), AC10 and AC12; update STATUS.md with evidence links.
- **Verify:** every F1 criterion links to a passing test or a record, with platforms stated.
