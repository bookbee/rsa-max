# RSA-max: product

Status: **Approved with gate 1**, 2026-12-25.

## 1. Context

RSA is a family of applications that serve business data to business users. The data comes from REST APIs called Gnome.

| App | Platform | Relationship to RSA-max |
|---|---|---|
| RSA | Native iPad and Android tablet | Full big-screen experience; the reference for content |
| RSA-lite (Workbench) | React web app inside the Workbench portal | A subset of RSA |
| RSA-mini | Flutter app for iOS and Android phones | Phone form factor |
| **RSA-max** | Electron desktop app for macOS and Windows | This repository; currently a concept |

RSA-max is standalone: it has its own repository, UI and local backend. It must feel like a native desktop application. What sets it apart is that users can pin small sticky widgets to their desktop, so key numbers stay in view while they work in other apps.

The PoC exists to show that:

1. a desktop RSA app can sign users in securely with company SSO;
2. pinned desktop widgets are usable and reliable on Mac and Windows;
3. the design can later switch to real Gnome data and the LDAP-based auth server without UI changes.

## 2. Users

| User | Need | Source |
|---|---|---|
| Business user | Keep a few key business numbers visible all day without opening an app or a portal | Kickoff brief |
| Demo audience (stakeholders) | See the concept running on a real Mac and Windows machine and judge whether to fund it | Kickoff brief, F5 |
| Future maintainer team | Take over a repository with clear specs, decisions and tests | Kickoff brief |

**Assumption:** business users already use another RSA app, so they know the KPIs. Onboarding therefore covers the desktop features, not what the KPIs mean.

## 3. Scope

| ID | Feature | Outcome | Spec |
|---|---|---|---|
| F1 | App shell | Splash screen, main window, native menus, tray icon, dark mode, remembered window size and position | [spec](../specs/F1-app-shell/spec.md) |
| F2 | Google SSO | Sign in, restore session on restart, sign out, reject other domains | [spec](../specs/F2-google-sso/spec.md) |
| F3 | Welcome dashboard | Greeting, 3-4 KPI tiles, one chart and one table from mock data, with loading, error and stale states | [spec](../specs/F3-welcome-dashboard/spec.md) |
| F4 | Pin to desktop | Pin a tile as a sticky widget; move, resize, refresh, keep on top and close it; restore all widgets after a restart | [spec](../specs/F4-pin-to-desktop/spec.md) |
| F5 | Packaging | Installable Mac and Windows builds for a demo | [spec](../specs/F5-packaging/spec.md) |

## 4. Out of scope

- Live Gnome calls.
- JWT exchange with the LDAP-based auth server.
- Chat or collaboration.
- A free-form widget builder.
- Auto-update.
- App store distribution.
- Pinning widgets beneath all other windows (true desktop-level widgets) using native code.
- Linux builds. **Assumption:** the brief names only Mac and Windows.
- Intel Macs and Windows on ARM (agreed 2026-12-25).

## 5. Measures of success

The targets below started as the ones proposed in the brief. The refinements in the last column were reviewed and accepted on 2026-12-25; the targets shown include them.

| ID | Measure | Target | How measured | Refinement |
|---|---|---|---|---|
| M1 | A first-time user pins a widget without help | At least 4 of 5 first-time participants in under 60 s | Moderated test with 5 people who have not seen the app. The timer starts when the dashboard is visible and stops when a widget is on the desktop. No hints are given. | Accepted 2026-12-25. |
| M2 | Widgets restored after a restart with the same KPI, settings, position and size | 100% when the display setup is unchanged | Automated end-to-end test: pin N widgets, move and resize them, quit, relaunch, then compare each widget's KPI, keep-on-top state and bounds (±2 px) with what was saved. Repeated manually on Mac and Windows with 2 monitors. Display changes are tested separately against F4-R10. | Accepted 2026-12-25. "Same content" means the same KPI and settings, not the same value. |
| M3 | Cold start to usable dashboard, already signed in | Under 5 s | From process launch to the first render of the dashboard with mock data, measured with timestamps logged by the main process, as the median of 10 cold starts on each reference machine (§5.1). No network is needed: session restore is local (F2-R8). | Resolved 2026-12-25: reference hardware agreed. |
| M4 | Total app memory with 5 widgets open | Under 600 MB | Total **private** memory of all app processes, measured 60 s after the 5th widget opens on each reference machine (§5.1): macOS `phys_footprint` (Activity Monitor "Memory", `footprint` tool) and Windows private working set (Task Manager "Memory", `privateBytes` in Electron's process metrics). | Accepted 2026-12-25; definition changed the same day after the [memory spike](spikes/M4-memory.md) showed that summing the working set counts shared Chromium pages once per process (846 MB working set against 257 MB private memory on macOS). Spike result: 257 MB on macOS (indicative, M1 Pro 16 GB); Windows and the 8 GB Air are still to be measured. |
| M5 | Acceptance criteria covered by a passing automated test, or by a recorded manual check where automation is impractical | 100% | `docs/STATUS.md` links each acceptance criterion to a test or a dated manual-check record, with the platform. | None. |
| M6 | Tokens or secrets found in renderers, logs or the repository | Zero | (a) a secret scan of the repository and git history; (b) an automated test that dumps renderer state, storage and IPC payloads after sign-in and searches them for token patterns; (c) a search of log files after a full sign-in, restore and sign-out cycle. | Note that a Google "Desktop app" OAuth client secret is not confidential by Google's own design, because it ships inside the app. It is kept out of the repository but can be extracted from the build. See [ADR-0004](adr/0004-google-sso-pkce-loopback.md). |

### 5.1 Reference hardware (agreed 2026-12-25)

| Platform | Machine |
|---|---|
| macOS | Base MacBook Air M1 or M2, 8 GB memory, macOS 13 or later |
| Windows | Mid-range Windows 11 laptop, Intel Core i5 or AMD Ryzen 5, 16 GB memory |

### 5.2 Supported platforms (agreed 2026-12-25)

macOS 13 or later on Apple Silicon, and Windows 10 or 11 on x64. Intel Macs and Windows on ARM are out of scope (F5).

## 6. Inputs still needed

| Input | Used by | Placeholder |
|---|---|---|
| Google OAuth client (Desktop app type) | F2 | `RSA_GOOGLE_CLIENT_ID`, `RSA_GOOGLE_CLIENT_SECRET` (see `.env.example`) |
| Allowed company domain: a single Google Workspace domain (agreed 2026-12-25); the name is still needed | F2 | `RSA_ALLOWED_DOMAIN` `[PLACEHOLDER: ALLOWED_DOMAIN]` |
| Apple Developer ID and Windows code-signing certificate (agreed 2026-12-25 that both will be available) | F5 | Supplied through build environment variables, never committed |
| One or two sanitised sample Gnome responses | F3, mock data | `[PLACEHOLDER: Gnome sample responses]` |
| The 3-4 KPIs for the welcome dashboard | F3, F4 | `[PLACEHOLDER: KPI list]` |
| RSA branding: logo, colours, fonts | F1, F3, F5 | `[PLACEHOLDER: RSA branding]` |
