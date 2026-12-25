# RSA-max: plan foundation (shared by F1 to F5)

- Status: **Approved (gate 2)**, 2026-12-25
- Inputs: [PRODUCT.md](PRODUCT.md), [ARCHITECTURE.md](ARCHITECTURE.md), [ADRs](adr/), [M4 memory spike](spikes/M4-memory.md), [widget-window spike](spikes/widget-windows.md)
- Feature plans: [F1](../specs/F1-app-shell/plan.md), [F2](../specs/F2-google-sso/plan.md), [F3](../specs/F3-welcome-dashboard/plan.md), [F4](../specs/F4-pin-to-desktop/plan.md), [F5](../specs/F5-packaging/plan.md)

This document holds the design every feature depends on: the toolchain, the repository layout, the IPC layer, window security, storage, logging, configuration and the test strategy. The feature plans refer to it instead of repeating it.

## 1. Toolchain and dependencies (approved 2026-12-25)

Nothing is installed yet. Versions are the latest that work together as of 2026-12-25. All packages below, the build tool and Node 22 LTS were approved on 2026-12-25.

### Runtime dependencies (shipped in the app)

| Package | Version | Why it is needed | Alternatives considered |
|---|---|---|---|
| react, react-dom | 19.3.1 | The UI framework chosen in ADR-0001 | None |
| zod | 4.6.7 | Runtime validation of every IPC message, stored file and mock response, with TypeScript types derived from the same schemas so the two cannot drift (ADR-0003) | Hand-written validators (more code, they drift from the types); valibot (smaller, less widely known) |
| jose | 6.3.1 | Verifies the Google ID token's signature against Google's published keys (ADR-0004 note 3). Small and dependency-free | google-auth-library 11.4.1 (much heavier, pulls in an HTTP stack we don't need) |

### Development dependencies

| Package | Version | Why it is needed |
|---|---|---|
| electron | 45.8.2 | Runtime. The same version both spikes measured |
| typescript | **6.0.3** | Strict mode (ADR-0001). **Not 7.x:** typescript-eslint supports TypeScript only below 6.1 |
| electron-vite + vite + @vitejs/plugin-react | 6.0.0, 8.4.6, 6.4.0 | Builds main, preload and renderer bundles with one config and fast reload in development |
| electron-builder | 26.18.0 | Makes the `.dmg` and the per-user Windows installer, with signing, notarisation and Electron fuses built in (F5) |
| vitest | 5.1.2 | Unit and integration tests |
| @playwright/test + @axe-core/playwright | 1.66.1, 4.14.1 | End-to-end tests that launch the real app (Playwright's Electron support), and WCAG 2.1 AA checks (F3-R13) |
| eslint + typescript-eslint | 10.17.0, 8.77.0 | Linting with type-aware rules |
| prettier | 3.10.3 | Formatting |

**Build tool: electron-vite with electron-builder (approved 2026-12-25),** not Electron Forge with its Vite plugin. electron-builder gives us, without extra plugins: a per-user NSIS installer (F5-R2), DMG with notarisation (F5-R7), Azure Trusted Signing or a custom signing hook (keeping Windows signing pluggable, F5 open question 1), and Electron fuses. Forge would also work, but its Vite plugin is younger and Windows cloud signing needs more custom work.

**Not adding** (no dependency needed):
- The chart in F3 is one line chart, so it is hand-written SVG.
- Storage is the small atomic JSON store proven in the widget spike, not electron-store.
- Logging is a small redacting file logger, not a logging library.
- The OAuth flow uses `fetch`, Node's `http` and `crypto`, with no OAuth library.

**Node.js 22 LTS (22.12 or later) is required (approved 2026-12-25)** (Vitest 5 and ESLint 10 need it; Electron's downloader warns on Node 20). This Mac has Node 20.20.2, so it needs upgrading. The repository will pin Node 22 in `.nvmrc` and `package.json` `engines`.

## 2. Repository layout

```
src/
  main/            main process: the trusted backend (ADR-0002)
    index.ts       composition root: picks AuthProvider and GnomeClient implementations
    app/           lifecycle, single instance, menus, tray (F1)
    windows/       secure window factory; splash, main and widget windows (F1, F4)
    ipc/           channel registry, validation, sender checks (§3)
    auth/          AuthProvider, GoogleAuthProvider, TestAuthProvider, session store (F2)
    data/          GnomeClient, MockGnomeClient, refresh scheduler (F3)
    widgets/       widget manager, placement rule, widget store (F4)
    storage/       atomic JSON files, debounced saver, migrations (§5)
    logging/       redacting logger (§6)
  preload/
    main.ts        API for the main window (MainApi)
    widget.ts      narrower API for widget windows (WidgetApi)
  renderer/
    main/          React app: sign-in screen, dashboard
    widget/        React app: generic widget view
    splash/        static splash page (no preload)
  shared/          types, zod schemas, the IPC contract; no Electron or Node imports
test/              unit and integration tests (Vitest), mirroring src/
e2e/               Playwright end-to-end tests against the built app
tools/winlist/     test helpers that read real window positions from the OS (macOS, Windows)
docs/verification/ dated records of manual checks (M5)
```

## 3. IPC layer (ADR-0003)

**Contract.** `src/shared/ipc.ts` defines every channel in one place:
- the request schema and response schema (zod, `.strict()` so unknown fields are rejected);
- which window types may call it (`main`, `widget`, or both).

The preloads and the main process both import this contract, so a channel cannot exist on one side only.

**Main process.**
- Handlers are registered through `registerHandler(channel, handler)`.
- Before a handler runs, the router checks, in order:
  1. that the channel is known;
  2. that the sender's window type is allowed to call it;
  3. that the payload is at most 64 KB (and is a single, JSON-representable argument);
  4. that the request matches its schema.
  Any failure returns `{ ok: false, code: 'invalidRequest' }` and is logged without the payload.
- *Changed in F0-T07:* the size check runs before the schema check, so oversized input is rejected without being parsed; the outcome is the same.
- *Added in F0-T07:* responses are checked against their schema too, so a handler can't leak a field (such as a token) by accident: a mismatch returns `internal` and is logged. Requests from subframes are rejected; only a window's top-level page may call the backend.
- The preloads import the contract for types only, so zod is not bundled into them.
- Each handler receives a context with the sender's window type and, for widget windows, its widget ID. The ID comes from a map keyed by the sender's `webContents.id`, which the main process fills in when it creates the window. A widget can never name another widget (F4-R16).
- Errors crossing IPC carry `{ code, message }` only, never stack traces.

**Main to renderer events** use a typed `event:` channel list in the same contract. The preload exposes `onX(callback)` functions that return an unsubscribe function, never `ipcRenderer` itself.

**Tests:** for every channel, unit tests send a valid request, a request with an unknown field, a wrongly typed field, and a call from a disallowed window type.

## 4. Window security baseline (F1-R13)

Every window comes from one factory, `createSecureWindow(kind, options)`, which fixes:
- `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`;
- `devTools` off in packaged builds;
- the preload for that window type (none for the splash).

The factory also:
- blocks `will-navigate` to anything but the app's own pages;
- denies `setWindowOpenHandler`; external links go through `shell.openExternal` after an allow-list check (`https:` only, listed hosts);
  - **Assumption (F0-T06):** the list is empty in production until the app has external links (`[PLACEHOLDER: hosts for in-app links]`). Test builds allow `example.com` only, a domain reserved for testing, so F1-AC11 can be tested end to end. The list is in `src/main/windows/linkPolicy.ts`.
- denies all permission requests (camera, notifications and so on) by default;
- sets a Content Security Policy on every page: `default-src 'self'`, no remote scripts, no `unsafe-eval`.
  - Built pages (test and production) get the strict policy as a `<meta>` tag added at build time. Only the dev server adds `'unsafe-inline'` and a localhost websocket, which hot reload needs.

Packaged builds also set Electron fuses (see the F5 plan):
- RunAsNode off;
- the NODE_OPTIONS variable and the inspect command-line arguments off;
- asar integrity validation on;
- app code loads only from the asar archive.

**Test:** an end-to-end test checks every window type's settings and that Node globals are absent (F1-AC11).

## 5. Storage

- **Location:** `app.getPath('userData')`, with the files listed in [ARCHITECTURE.md §5](ARCHITECTURE.md#5-storage-locations).
- **Atomic writes:** write to `<file>.tmp`, then rename, so a crash never leaves a half-written file. This was proven in the widget spike.
- **Debounced saving:** bursts of changes (dragging, resizing) are written once after 500 ms of quiet, and flushed on quit.
- **Versioning:** every file has a version field. Pure, unit-tested migration functions upgrade old versions. A newer or unreadable file is renamed to `<file>.corrupt-<timestamp>`, logged, and replaced with defaults. The app never crashes on a bad file.
- **Session file:** encrypted with `safeStorage`, and never written if encryption is unavailable (F2-R10).
- *Details from F0-T08* (`src/main/storage/`):
  - the temporary file is flushed to disk before the rename and created readable by the user only (0600 on macOS);
  - on Windows the rename is retried briefly if another program (antivirus, indexer) holds the file;
  - a synchronous variant exists for the last save on quit;
  - set-aside files are named `<file>.corrupt-20261225T103000123Z` (no colons, which Windows forbids), with `-1`, `-2` added rather than overwriting an earlier copy;
  - logs carry file names only, never folders (they contain the user name) or contents;
  - widget-specific checks from the spike's `store.js` (skipping single bad entries) move to F4-T02, built on these utilities.

## 6. Logging and redaction (F2-R12, M6)

- One logger in the main process writes to `app.getPath('logs')`, keeping 5 files of 1 MB each.
- Renderers send log events through a validated IPC channel with a length limit. They never write files.
- **Redaction** runs before anything is written, and removes:
  - values of keys matching `token`, `secret`, `code`, `verifier`, `authorization`, `password` or `cookie`;
  - any string shaped like a JWT (`xxx.yyy.zzz` in base64url) or a Google OAuth token prefix.
- *Details from F0-T09* (`src/main/logging/`):
  - key names are split into words (`accessToken` → access, token), so `code` catches `authCode` but not `reason` or `errorName`; any key containing a sensitive word is removed, erring on the safe side; `credential(s)`, `apikey` and `passphrase` were added to the list;
  - also removed: `Bearer`/`Basic` header values, secrets in URL query strings (`code`, `state`, `nonce`, token names), Google refresh tokens (`1//`) and authorization codes (`4/`);
  - for privacy: the home folder is shown as `~`, and email addresses are masked to `a***@domain` (the domain is kept, which helps diagnose domain rejections);
  - long strings are cut at 2,000 characters; arrays, depth and key counts are capped; circular values never break logging;
  - the window log channel `log:write` takes `info`, `warn` or `error` with a message of up to 1,000 characters and up to 20 flat fields; each window may send at most 100 lines a minute;
  - a log write that fails never throws, and is reported once on the console.
- Sandboxed preloads must each be one self-contained file: the preload build uses electron-vite's `isolatedEntries`, and `e2e/bundles.spec.ts` fails if a preload loads anything except `electron`.
- **Test (M6):** the test provider issues tokens containing a marker string. After a full sign-in, restart, refresh and sign-out cycle, a test searches the logs, every window's DOM and storage, and the recorded IPC traffic for the marker.

## 7. Configuration and secrets

- `.env` is gitignored, with `.env.example` committed listing `RSA_GOOGLE_CLIENT_ID`, `RSA_GOOGLE_CLIENT_SECRET` and `RSA_ALLOWED_DOMAIN` as placeholders.
- Values are injected at build time as constants in the main bundle only, never the renderer bundles.
- A production build fails if any is missing (F5-AC6).
- **The Google client secret is not confidential** (ADR-0004 note 1). It is kept out of the repository, but anyone can extract it from the build.
- **Test-only code** (`TestAuthProvider`, mock-scenario switches, the test clock) is included only when the build constant `RSA_TEST_BUILD` is true. Production builds set it to false, so the bundler removes that code, and an F5 check confirms it is absent from the packaged app (F2-R15, F5-R4).

## 8. Test strategy

| Level | Tool | What it covers | Runs on |
|---|---|---|---|
| Unit | Vitest | Pure logic: schemas, placement, store, migrations, redaction, greeting, staleness, the PKCE helpers. Time, file system and timers are injected, so tests are fast and deterministic | Every commit, macOS and Windows CI |
| Integration | Vitest | Main-process modules wired together with fakes: the IPC router with real handlers, the auth flow against a fake token endpoint, the widget manager with a fake window factory | Every commit |
| End-to-end | Playwright (`_electron`) | The built app (test build): startup, sign-in with the test provider, dashboard states, pinning, restart restore, security settings, accessibility (axe) | Every pull request, macOS and Windows runners |
| Window truth | `tools/winlist` | Real positions and stacking from the OS window server, as in the spike: Swift on macOS, a small PowerShell/Win32 script on Windows (to be written) | End-to-end tests for F1 and F4 |
| Manual | Dated records in `docs/verification/` | What automation can't do: real Google sign-in, drag-to-pin across displays, Spaces, Show Desktop, usability (M1), installs on clean machines | Before verifying each feature |

**Window truth, details from F0-T11** (`tools/winlist/`, `e2e/helpers/winlist.ts`):
- one output shape on both platforms: front-to-back order, OS window id, process, bounds, kept-on-top, and on macOS the layer (0 normal, 3 floating), on Windows the tool-window style and DPI;
- macOS: `winlist.swift`, compiled into `tools/winlist/.bin` (gitignored) on first use; needs the Xcode command line tools, as GitHub's macOS CI image has;
- Windows: `winlist.ps1` calls the Win32 window APIs from PowerShell with per-monitor DPI awareness, skips windows on other virtual desktops, and reports physical pixels; the helper converts them with Electron's `screen.screenToDipRect`, which handles displays with different scaling; **not yet run** (no Windows machine or CI runner);
- `settledWindowTruth` waits until two readings agree, because macOS reports in-between sizes for about a quarter of a second while a window opens.

**Test controls (test builds only):**
- `RSA_TEST_AUTH=1` selects the TestAuthProvider.
- `RSA_MOCK_SCENARIO` sets the mock data's behaviour: `normal`, `slow`, `fail:<section>` or `stale`.
- `RSA_TEST_CLOCK` shifts the app's clock (session expiry, greetings, staleness).
- `RSA_USER_DATA` points `userData` at a temporary folder, so every test starts clean.
- *Details from F0-T10* (`src/main/app/testControls.ts`, `src/main/app/clock.ts`):
  - `RSA_TEST_CLOCK` takes a shift (`+7d`, `-30m`, `+7d2h30m`; units d, h, m, s) or a date and time to start from (`2026-12-25T09:00`, local unless a zone is given); either way the clock keeps running;
  - `RSA_USER_DATA` must be an absolute path; it also moves the session data, logs and crash dumps into that folder;
  - `RSA_MOCK_SCENARIO` also accepts `fail-after-first` (from the F3 plan);
  - an invalid value never stops the app: it is ignored with a warning in the log (a bad scenario falls back to `normal`, so a demo still starts);
  - the startup log records the settings in use, but never the folder path;
  - production bundles contain only the `RSA_MOCK_SCENARIO` reader; the other switches and the shifted clock are removed (checked by searching the production bundle; F5-T03 makes this an automatic package check);
  - every end-to-end test launches through `e2e/helpers/launch.ts`, which gives each run its own empty folder and deletes it afterwards.

Every acceptance criterion maps to at least one test or manual record (M5). Each feature plan lists the mapping.

## 9. Planned commands

These go into CLAUDE.md once the project is scaffolded.

```sh
npm run dev                 # app with hot reload (test build, so the test provider is available)
npm run build               # production bundles (stops if a Google variable is missing)
npm run build:test          # test bundles (no Google variables needed; added in F0-T05)
npm run check-env           # checks .env or the environment (added in F0-T05)
npm run lint                # ESLint
npm run typecheck           # tsc --noEmit for main, preload, renderer
npm test                    # all unit and integration tests
npx vitest run test/main/widgets/placement.test.ts   # one test file
npx vitest run -t "restores keep-on-top"             # tests matching a name
npm run test:e2e            # Playwright end-to-end tests against a test build
npx playwright test e2e/f4-pin.spec.ts -g "duplicate" # one end-to-end test
npm run package:mac         # signed .dmg (needs signing environment variables)
npm run package:win         # Windows installer
```

## 10. Build order and dependencies between features

1. **Foundation:** scaffolding, IPC layer, secure window factory, storage, logging, configuration, CI with lint, type check and unit tests.
2. **F1:** the app shell (it needs the foundation).
3. **F2:** sign-in (it needs F1's window and menu hooks).
4. **F3:** the dashboard (it needs F2's signed-in state).
5. **F4:** pinning (it needs F3's tiles and F2's per-user data).
6. **F5:** packaging. The CI build job starts in step 1; signing and installers come last.

## 11. Cross-cutting risks

| Risk | Impact | Mitigation |
|---|---|---|
| Windows not yet tested (memory, widgets, loopback firewall prompt) | A late surprise on half the target platforms | Windows CI from the first commit; run both spikes on the Windows reference laptop before F4 is built |
| Electron security releases during the PoC | Rework | Pin an exact version; review releases monthly |
| Mock data shape differs from real Gnome | UI rework when Gnome arrives | Shape mocks from the sanitised samples once supplied; all data passes through zod schemas in one place |
| Manual-only checks are skipped under time pressure | M5 not met | Each manual check has a dated template in `docs/verification/`; STATUS.md links each one |

## 12. Gate 2 decisions (all approved 2026-12-25)

1. Runtime dependencies: React, zod, jose.
2. Build tool: electron-vite with electron-builder.
3. Development tools: Electron 45.8.2, TypeScript 6.0.3, Vitest, Playwright with axe, ESLint with typescript-eslint, Prettier.
4. Node 22 LTS for development and CI.
5. Widget sizes: 220×120 default, 160×90 to 480×320 (F4 spec updated).
6. A drag preview while pinning by drag (F4 spec updated: F4-R20, F4-AC24).
7. The packaged app reads `RSA_MOCK_SCENARIO` at launch for demos (F3).
8. F5-AC8 for Windows: a valid signature and documented SmartScreen prompt (F5 spec updated).
9. gitleaks in CI for secret scanning (F5-AC5). CI-only tool.
10. The repository will be private in the company GitHub organisation, created before gate 4 (build). Owner: product owner. Nothing is pushed unless asked.
