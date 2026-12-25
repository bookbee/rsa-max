# RSA-max: status

Last updated: 2026-12-26. Gate reached: **1 (Spec), approved 2026-12-25. Gate 2 (Plan) approved 2026-12-25. Gate 3 (Tasks) approved 2026-12-25. Gate 4 (Build) in progress:** foundation F0-T01 to F0-T11 and F0-T13 done; F0-T12 (CI) runs but is not green yet (Windows end-to-end tests, macOS runner capacity). Pre-migration review done 2026-12-26 (see below). Next: get CI green, then F1.

## Plans, tasks and spikes

| Item | Status | Link |
|---|---|---|
| Plan foundation (toolchain, IPC, security, storage, tests) | Approved | [F0 plan](../specs/F0-foundation/plan.md) |
| F1 plan | Approved | [plan.md](../specs/F1-app-shell/plan.md) |
| F2 plan | Approved | [plan.md](../specs/F2-google-sso/plan.md) |
| F3 plan | Approved | [plan.md](../specs/F3-welcome-dashboard/plan.md) |
| F4 plan | Approved | [plan.md](../specs/F4-pin-to-desktop/plan.md) |
| F5 plan | Approved | [plan.md](../specs/F5-packaging/plan.md) |
| M4 memory spike | Done (macOS only) | [report](spikes/M4-memory.md) |
| Widget-window spike | Done (macOS only; team checklist and two-display re-run open) | [report](spikes/widget-windows.md) |
| Foundation tasks (F0-T01 to T13) | Approved; build in progress (T01 to T11 and T13 done; T12 in progress) | [F0 tasks](../specs/F0-foundation/tasks.md) |
| F1 tasks (11) | Approved | [tasks.md](../specs/F1-app-shell/tasks.md) |
| F2 tasks (12) | Approved | [tasks.md](../specs/F2-google-sso/tasks.md) |
| F3 tasks (10) | Approved | [tasks.md](../specs/F3-welcome-dashboard/tasks.md) |
| F4 tasks (15, incl. F4-T00) | Approved | [tasks.md](../specs/F4-pin-to-desktop/tasks.md) |
| F5 tasks (10) | Approved | [tasks.md](../specs/F5-packaging/tasks.md) |

Legend. Spec: Draft, Approved, Changed (re-review needed). Build: Not started, In progress, Done. Test evidence: a link to an automated test or to a dated manual-check record, with the platform (macOS or Windows). Leave it as "None" until a check has actually been run.

## Build progress

Foundation tasks build shared groundwork; none completes a requirement by itself, so the requirement rows below stay "Not started" until a feature task finishes them. Every check here was run on macOS (Apple Silicon, Node 22.24.0) only.

| Task | Commit | Status | Evidence (macOS) |
|---|---|---|---|
| F0-T01 Node 22 and repository basics | `3589e5c` | Done | Node 22.24.0 meets `>=22.12`; `.env` ignored, `.env.example` tracked |
| F0-T02 Scaffold (electron-vite, React, strict TypeScript) | `77b321d` | Done | `npm run build` and `npm run typecheck` pass; a planted type error fails; dev and preview open the window |
| F0-T03 Linting and formatting | `e6b8e64` | Done | `npm run lint` passes; a planted floating promise fails |
| F0-T04 Test setup | `415e5ce` | Done | Unit and e2e suites pass; planted failures fail both |
| F0-T05 Build constants and configuration | `d8a528b` | Done | Production build stops naming missing variables; values appear only in the main bundle (`test/scripts/check-env.test.ts`) |
| F0-T06 Secure window factory | `34c6439` | Done | `e2e/security.spec.ts` (main window part of F1-AC11); breaking the navigation guard, CSP or sandbox each fails a test. DevTools-off in a packaged build untested (F5-T02) |
| F0-T07 IPC contract and router | `a7059b9` | Done | `test/main/ipc/router.test.ts`, `test/shared/ipc-contract.test.ts`, `e2e/ipc.spec.ts`; removing the window-type, size or response check each fails a test |
| F0-T08 Storage utilities | `82c4ab8` | Done | `test/main/storage/*`, including a simulated crash and overlapping writes; Windows rename retry untested |
| F0-T09 Redacting logger | `b5867fd` | Done | `test/main/logging/*`, `e2e/logging.spec.ts` (token, JWT and email redacted in the real log), `e2e/bundles.spec.ts` |
| F0-T10 Test controls | `1765168` | Done | `test/main/app/testControls.test.ts`, `e2e/test-controls.spec.ts` (a run with `RSA_USER_DATA` leaves the normal folders untouched); production bundle keeps only `RSA_MOCK_SCENARIO` |
| F0-T11 Window-truth helpers | `09a32e8` | Done (macOS) | `test/tools/winlist.test.ts`, `e2e/window-truth.spec.ts`; Windows script `tools/winlist/winlist.ps1` not yet run |
| F0-T12 CI workflow | `8ba85a7`, `84064ac` | In progress | Run 51836392693 on Windows: install, lint, format check, type check and all unit tests pass; end-to-end tests fail (cause not visible without logs; fixes and failure annotations pushed in the next run). macOS job not started: GitHub runner capacity. Secret scan passes |
| F0-T13 Developer documentation | `4dd81d8` | Done | README and CLAUDE.md; a fresh clone following the README passes setup, lint, format, type check, link check, unit and e2e tests (macOS) |
| Pre-migration review | (several) | Done | Security hardening (navigation guard, CSP, sandbox default, redaction limits, no-console), repository tidy-up (F0 docs moved to `specs/F0-foundation/`, brief folded in, `.gitignore`, spike raw data), link checker, audit and Dependabot |

Totals after the review: 188 unit tests and 15 e2e tests pass on macOS; lint, type check and format check pass. Plan changes made during the build are recorded in [F0 plan](../specs/F0-foundation/plan.md) §3–§6 and §9.

## Requirements

| Feature | Requirement | Spec status | Build status | Test evidence | Owner |
|---|---|---|---|---|---|
| F1: App shell | F1-R1 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R2 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R3 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R4 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R5 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R6 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R7 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R8 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R9 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R10 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R11 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R12 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R13 | Approved | Not started | None | RSA team |
| F1: App shell | F1-R14 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R1 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R2 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R3 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R4 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R5 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R6 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R7 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R8 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R9 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R10 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R11 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R12 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R13 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R14 | Approved | Not started | None | RSA team |
| F2: Google SSO | F2-R15 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R1 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R2 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R3 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R4 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R5 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R6 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R7 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R8 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R9 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R10 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R11 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R12 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R13 | Approved | Not started | None | RSA team |
| F3: Welcome dashboard | F3-R14 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R1 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R2 | Approved (changed 2026-12-25) | Not started | None | RSA team |
| F4: Pin to desktop | F4-R3 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R4 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R5 | Approved (changed 2026-12-25) | Not started | None | RSA team |
| F4: Pin to desktop | F4-R6 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R7 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R8 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R9 | Approved (changed 2026-12-25) | Not started | None | RSA team |
| F4: Pin to desktop | F4-R10 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R11 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R12 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R13 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R14 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R15 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R16 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R17 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R18 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R19 | Approved | Not started | None | RSA team |
| F4: Pin to desktop | F4-R20 | Approved (changed 2026-12-25) | Not started | None | RSA team |
| F4: Pin to desktop | F4-R21 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R1 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R2 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R3 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R4 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R5 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R6 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R7 | Approved (changed 2026-12-25) | Not started | None | RSA team |
| F5: Packaging | F5-R8 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R9 | Approved | Not started | None | RSA team |
| F5: Packaging | F5-R10 | Approved | Not started | None | RSA team |

## Measures of success

| Measure | Target | Status | Evidence | Owner |
|---|---|---|---|---|
| M1 First-time user pins a widget | At least 4 of 5 participants under 60 s | Not measured | None | RSA team |
| M2 Widgets restored after restart | 100% with unchanged displays | Not measured | None | RSA team |
| M3 Cold start to dashboard, signed in | Under 5 s on reference hardware (PRODUCT.md §5.1) | Not measured | None | RSA team |
| M4 Memory with 5 widgets | Under 600 MB total private memory | Spike only: 257 MB on macOS (M1 Pro 16 GB, unpackaged, indicative). Windows and the 8 GB Air are not measured | [M4 spike report](spikes/M4-memory.md) | RSA team |
| M5 Acceptance criteria covered | 100% | 0 of 73 acceptance criteria covered | This file | RSA team |
| M6 Tokens or secrets found | Zero | Not measured | None | RSA team |

## Installer size (F5-R10)

No builds yet.

## Platforms tested

- **macOS** (Apple Silicon, this Mac): foundation tasks F0-T01 to F0-T13, unit and e2e tests, 2026-12-25/26.
- **Windows** (GitHub Actions `windows-latest`, run 51836392693, 2026-12-26): install, lint, format check, type check and all unit tests pass. End-to-end tests fail; being fixed. No manual Windows testing yet.
