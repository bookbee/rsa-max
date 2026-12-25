# F1: App shell

- Status: **Approved (gate 1)**, 2026-12-25
- Related: [PRODUCT.md](../../docs/PRODUCT.md), [ARCHITECTURE.md](../../docs/ARCHITECTURE.md), ADR [0001](../../docs/adr/0001-electron-react-typescript-strict.md), [0003](../../docs/adr/0003-typed-validated-ipc.md)

## Problem

RSA-max must feel like a native Mac and Windows application, not a web page in a frame. Users expect platform menus, keyboard shortcuts, a tray or menu bar icon, the system appearance, and windows that open where they left them. The shell also hosts sign-in (F2), the dashboard (F3) and widgets (F4).

## User stories

- As a business user, I want the app to open quickly and show progress, so I know it is starting.
- As a Mac user, I want the menus, shortcuts and window behaviour I expect from a Mac app; as a Windows user, the same for Windows.
- As a business user, I want the app to follow my light or dark setting.
- As a business user, I want the main window to open with the size and position I left it in.
- As a business user, I want to reach RSA-max from the tray or menu bar, even with the main window closed.

## Requirements

| ID | Requirement |
|---|---|
| F1-R1 | If the first screen (sign-in or dashboard) is not ready within 500 ms of launch, a splash screen with RSA branding `[PLACEHOLDER: RSA branding]` is shown until it is ready, and is then closed. When startup is faster, no splash is shown. |
| F1-R2 | If startup fails before the first screen is ready, the user sees an error message with a Quit action instead of an endless splash. |
| F1-R3 | Only one instance of the app runs. Launching it again brings the existing main window to the front. |
| F1-R4 | The app has one main window that hosts the sign-in screen and the dashboard. |
| F1-R5 | The app provides a native application menu following each platform's conventions. macOS: app menu (About, Hide, Quit), Edit, View, Window, Help. Windows: an always-visible menu bar with File (including Exit), Edit, View, Window, Help. The menus include Refresh and Sign out. There is no Settings item in the PoC. |
| F1-R6 | Standard keyboard shortcuts work with each platform's modifier (Cmd on macOS, Ctrl on Windows): at least Copy, Select All, Refresh and Close window. On macOS, Cmd+Q quits. On Windows there is no quit shortcut: users quit from File > Exit or the tray, and Alt+F4 closes the main window only (F1-R11). |
| F1-R7 | A tray icon (Windows notification area) or menu bar icon (macOS) is present while the app runs. Its menu offers: Open RSA-max, Refresh all, Sign out (when signed in) and Quit. |
| F1-R8 | All windows follow the system light or dark appearance and switch live when it changes, without a restart. |
| F1-R9 | The main window's size, position and maximised state are saved and restored on the next launch. |
| F1-R10 | If the saved position would place the main window mostly off every connected display, it opens centred on the primary display at its saved size, reduced if needed to fit. |
| F1-R11 | Closing the main window does not quit the app. The app keeps running in the tray or menu bar (and on macOS, in the Dock) so that pinned widgets stay visible. Quitting is explicit, through the menu, the tray or the platform quit shortcut. |
| F1-R12 | An About window shows the app name, version and a "Sample data" notice ([ADR-0006](../../docs/adr/0006-mock-data-only.md)). |
| F1-R13 | No window can reach operating-system or Node.js features directly; windows reach the backend only through the app's defined API. Windows cannot navigate away from the app's own content or open new windows; external links open in the system browser. |
| F1-R14 | On Windows, the first time the user closes the main window, a one-time notification explains that RSA-max is still running in the tray and how to quit. It is not shown again, and never on macOS. |

## Acceptance criteria

| ID | Covers | Given / When / Then |
|---|---|---|
| F1-AC1 | R1 | **Given** startup is slowed (simulated) past 500 ms, **when** the user launches the app, **then** a splash screen appears and closes once the sign-in screen or dashboard is visible. **Given** startup finishes within 500 ms, **then** no splash appears. |
| F1-AC2 | R2 | **Given** a startup failure is simulated, **when** the app launches, **then** an error message with a Quit button appears within `[PLACEHOLDER: 10]` s, and Quit exits the app. |
| F1-AC3 | R3 | **Given** the app is running, **when** the user launches it again, **then** no second instance starts and the existing main window comes to the front. |
| F1-AC4 | R5, R6 | **Given** macOS, **when** the user opens the menu bar, **then** the app menu, Edit, View, Window and Help exist, there is no Settings item, and Cmd+Q quits. **Given** Windows, **then** a visible menu bar shows File, Edit, View, Window and Help, File > Exit quits, and Alt+F4 closes the main window while the app keeps running in the tray. |
| F1-AC5 | R7 | **Given** the user is signed in, **when** they open the tray or menu bar icon, **then** it shows Open RSA-max, Refresh all, Sign out and Quit, and each one works. |
| F1-AC6 | R8 | **Given** the app is open in light mode, **when** the system switches to dark mode, **then** the main window, any widgets and the splash switch to dark without a restart. |
| F1-AC7 | R9 | **Given** the user moves and resizes the main window, **when** they quit and relaunch, **then** the window opens at the same position and size, ±`[PLACEHOLDER: 2]` px. **Given** it was maximised, **then** it opens maximised. |
| F1-AC8 | R10 | **Given** the main window was last on a second display that is now disconnected, **when** the app launches, **then** the window opens fully visible on the primary display. |
| F1-AC9 | R11 | **Given** the user is signed in with one pinned widget, **when** they close the main window, **then** the app is still running, the widget stays visible, and Open RSA-max in the tray reopens the window. |
| F1-AC10 | R12 | **Given** the app is running, **when** the user opens About, **then** it shows the app name, a version matching the build, and the sample-data notice. |
| F1-AC11 | R13 | **Given** any app window, **when** a test inspects its security settings and global objects, **then** Node.js and Electron internals are not reachable, an attempt to navigate to an external URL is blocked, and an external link opens in the system browser. |
| F1-AC12 | R14 | *Windows.* **Given** a fresh install, **when** the user closes the main window for the first time, **then** a notification says the app is still running in the tray; **when** they close it again later, **then** no notification appears. |

## Edge cases

- The display layout changes while the app is running (monitor unplugged, resolution or scaling change).
- Mixed DPI across two displays on Windows.
- The system appearance changes while the splash is visible.
- The app is launched again while the Google sign-in browser flow is in progress (F2).
- The settings file is missing, empty or corrupted: use defaults, log it, don't crash.
- macOS: Dock icon click with no windows open should reopen the main window.

## Out of scope

- An in-app appearance override (light, dark or system): the app follows the system only (agreed 2026-12-25).
- A Settings window (agreed 2026-12-25).
- Launch at login.
- Auto-update.
- Localisation beyond the OS locale for number and date formatting.

## Open questions

None open.

### Resolved

- 2026-12-25: **Splash.** Shown on both platforms only when startup takes longer than 500 ms (F1-R1).
- 2026-12-25: **Theme.** Follow the system only; no in-app override.
- 2026-12-25: **Windows tray notice.** Shown once, at the first close of the main window (F1-R14).
- 2026-12-25: **Menus.** No Settings item. Windows has an always-visible menu bar (F1-R5).
- 2026-12-25: **Quitting on Windows.** File > Exit and the tray's Quit; no Ctrl+Q (F1-R6).
