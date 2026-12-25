# RSA-max: foundation tasks (F0)

- Status: **Approved (gate 3)**, 2026-12-25
- Plan: [PLAN-FOUNDATION.md](PLAN-FOUNDATION.md) · Feature tasks: [F1](../specs/F1-app-shell/tasks.md), [F2](../specs/F2-google-sso/tasks.md), [F3](../specs/F3-welcome-dashboard/tasks.md), [F4](../specs/F4-pin-to-desktop/tasks.md), [F5](../specs/F5-packaging/tasks.md)

## How tasks work (all task files)

- **Order:** F0 → F1 → F2 → F3 → F4 → F5. Within a file, tasks run top to bottom unless "Depends on" says otherwise.
- **Branches:** one per feature: `feat/F0-foundation`, `feat/F1-app-shell` and so on. Each task is one small commit (or a few), and the commit message names the task and requirement IDs, for example `F4-T04: pin by button, duplicates, limit (F4-R1, R3, R13)`.
- **Done means:**
  - the task's checks under "Verify" pass;
  - `npm run lint`, `npm run typecheck` and `npm test` pass;
  - the platforms actually run are stated;
  - STATUS.md is updated when the task completes a requirement.
- **Blocked tasks** name what they're waiting for. Work continues on tasks that aren't blocked.
- Before F0-T02, the only commands are the spikes' own. From F0-T02 on, the commands are those in [PLAN-FOUNDATION.md §9](PLAN-FOUNDATION.md#9-planned-commands).

## Tasks

### F0-T01: Node 22 and repository basics
- **Satisfies:** foundation §1 (Node 22 LTS).
- **Blocked by:** you upgrading this Mac to Node 22.12 or later.
- **Do:** add `.nvmrc` (22) and `engines.node: ">=22.12"`; add a root `.gitignore` covering build output, `.env` and test artefacts (keeping the spikes' own ignores).
- **Verify:** `node -v` shows 22.12 or later; `git status` is clean after a build.

### F0-T02: Scaffold electron-vite with React and strict TypeScript
- **Satisfies:** ADR-0001; foundation §2.
- **Do:**
  - Add the approved packages at the exact versions in foundation §1.
  - Create the `src/main`, `src/preload`, `src/renderer`, `src/shared` layout, with TypeScript project references and `strict: true` everywhere (plus `noUncheckedIndexedAccess` and `exactOptionalPropertyTypes`).
  - Add the scripts `dev`, `build`, `typecheck`.
  - A main window shows a placeholder page.
- **Verify:** `npm run dev` opens the window; `npm run build` succeeds; `npm run typecheck` passes; a deliberate type error in `src/shared` fails the type check.

### F0-T03: Linting and formatting
- **Satisfies:** foundation §1.
- **Do:** ESLint 10 flat config with typescript-eslint's type-aware rules; Prettier; scripts `lint` and `format`. **Not adding** React lint plugins, which aren't approved; ask first if they're wanted.
- **Verify:** `npm run lint` passes on the scaffold and fails on a deliberate floating promise.

### F0-T04: Test setup (unit and end-to-end)
- **Satisfies:** foundation §8.
- **Do:**
  - Vitest config (Node environment) with `npm test`.
  - Playwright config launching the built test build through `_electron`, with `npm run test:e2e`.
  - One smoke test at each level.
  - **Note:** React component tests would need a DOM library (happy-dom or jsdom), which isn't approved. Renderer behaviour is covered by end-to-end tests and by unit tests of pure functions. Ask before adding one.
- **Verify:** `npm test` and `npm run test:e2e` pass on macOS; a deliberately failing test fails both.

### F0-T05: Build constants, configuration and `.env.example`
- **Satisfies:** foundation §7; F5-R5 (groundwork).
- **Do:**
  - `RSA_TEST_BUILD` constant (true for `dev` and test builds, false for production).
  - Main-only constants for `RSA_GOOGLE_CLIENT_ID`, `RSA_GOOGLE_CLIENT_SECRET`, `RSA_ALLOWED_DOMAIN`.
  - `.env.example` with placeholders.
  - `scripts/check-env.mjs`: production builds fail, naming the missing variable.
- **Verify:**
  - unit tests of `check-env.mjs` (one missing, all present);
  - a production build without `.env` fails with the variable's name;
  - `grep` shows the constants are absent from the renderer bundles.

### F0-T06: Secure window factory
- **Satisfies:** F1-R13; foundation §4.
- **Do:** `createSecureWindow(kind, options)`, covering:
  - fixed `webPreferences`;
  - navigation block, `window.open` denied, external-link allow-list;
  - permission requests denied;
  - CSP on every page;
  - `devTools` off when packaged.
- **Verify:** unit tests of the link allow-list; an end-to-end test that the main window has the required settings and no `require` or `process` globals.

### F0-T07: IPC contract and router
- **Satisfies:** ADR-0003; foundation §3; groundwork for F4-R16.
- **Do:**
  - `src/shared/ipc.ts` contract (zod schemas, allowed window types).
  - `registerHandler` with the four checks, in order.
  - The sender-to-window-type map.
  - Typed preload helpers for `invoke` and event subscription.
  - Errors as `{ code, message }`.
- **Verify:** unit tests per foundation §3 (valid, unknown field, wrong type, disallowed sender, over 64 KB) using a test channel.

### F0-T08: Storage utilities
- **Satisfies:** foundation §5; groundwork for F1-R9, F2-R8, F4-R9, F4-R14.
- **Do:** atomic JSON write, debounced saver with `flush`, versioned load with migrations, and quarantine of unreadable or newer files. Port and extend the widget spike's `store.js` and its tests.
- **Verify:** unit tests: atomic save, debounce (100 changes → 1 write), migration, corrupt file quarantined, newer version quarantined.

### F0-T09: Redacting logger
- **Satisfies:** foundation §6; F2-R12 (groundwork); M6.
- **Do:** main-process logger with rotation (5 × 1 MB), redaction of sensitive keys and JWT-shaped strings, and a validated renderer log channel with a length limit.
- **Verify:** unit tests: each redaction pattern; a nested object; long values are cut; rotation at the size limit.

### F0-T10: Test controls
- **Satisfies:** foundation §8.
- **Do:**
  - An injectable clock (`RSA_TEST_CLOCK` offset).
  - `RSA_USER_DATA` override.
  - Parsing of `RSA_MOCK_SCENARIO`, which is kept in production builds for demos; the other switches are test builds only.
- **Verify:** unit tests of parsing; an end-to-end test that a run with `RSA_USER_DATA` writes only to the temporary folder.

### F0-T11: Window-truth helpers for tests
- **Satisfies:** foundation §8; F4 plan risk (Windows behaviour).
- **Do:** `tools/winlist/winlist.swift` (from the spike) and `tools/winlist/winlist.ps1` (Windows: `EnumWindows`, `GetWindowRect`, z-order, the topmost style), with one test helper that picks the right tool.
- **Verify:** on macOS, the helper reports a test window's bounds and layer. On Windows it can't be verified until a Windows machine or CI runner is available, so mark it untested.

### F0-T12: CI workflow
- **Satisfies:** F5-R6 (CI part); F5-AC5 (gitleaks).
- **Blocked by:** the company GitHub repository (yours, before gate 4).
- **Do:** `.github/workflows/ci.yml`:
  - a matrix of `macos-latest` and `windows-latest` (*changed in F0-T12:* `macos-14` was retired by GitHub) running `npm ci`, lint, type check, unit tests, test build and end-to-end tests;
  - a separate gitleaks job over the full history;
  - actions pinned to commit SHAs.
- **Verify:** the workflow passes on both runners on the first push, which you trigger; gitleaks reports nothing on the existing history.

### F0-T13: Developer documentation
- **Satisfies:** CLAUDE.md rule (commands added once they work).
- **Do:** copy the commands that now work into CLAUDE.md; a README "Development" section (Node version, `.env`, `npm run dev`, tests, test switches).
- **Verify:** a fresh clone, following the README only, reaches `npm run dev` and `npm test` passing.
