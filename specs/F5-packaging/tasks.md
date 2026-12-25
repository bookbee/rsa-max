# F5: Packaging, tasks

- Status: **Draft (gate 3)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) · Rules for all tasks: [TASKS-FOUNDATION.md](../../docs/TASKS-FOUNDATION.md#how-tasks-work-all-task-files)
- Branch: `feat/F5-packaging` · Depends on: F0 (CI from F0-T12); the installers need F1–F4 for the smoke check

### F5-T01: electron-builder configuration
- **Satisfies:** F5-R1, F5-R2, F5-R3.
- **Do:** `electron-builder.yml`:
  - `[PLACEHOLDER: appId]`, product name RSA-max;
  - macOS `dmg`, arm64, macOS 13+, hardened runtime;
  - Windows NSIS x64, per-user, Start menu shortcut, uninstaller;
  - placeholder icons, and the version injected into About.
  - Scripts `package:mac` and `package:win`.
- **Verify:** an unsigned local `npm run package:mac` produces a `.dmg` that installs and launches with the right name and version on this Mac.

### F5-T02: Production build hardening
- **Satisfies:** F5-R4.
- **Do:** `RSA_TEST_BUILD=false`, the `files` exclusions, hidden source maps kept out of the package, `devTools` off, and Electron fuses as in the plan.
- **Verify:** a Playwright test against the packaged build that the DevTools shortcut and menu do nothing (F5-AC4); `@electron/fuses read` shows the planned values.

### F5-T03: Package checks
- **Satisfies:** F5-R4, F5-R10.
- **Do:** `scripts/check-package.mjs` lists the asar contents and fails on the test provider, the `RSA-TEST-SECRET-` marker, `.map` files, fixtures or `.env`; it also checks fuses and signatures, and reports sizes (flagging anything over 150 MB).
- **Verify:** it passes on a clean build and fails on a build with a planted `.map` file and a test-build bundle (F5-AC3, F5-AC11, F2-AC14).

### F5-T04: Configuration check in the build
- **Satisfies:** F5-R5.
- **Do:** run `scripts/check-env.mjs` (from F0-T05) first in `build` and in `release.yml`; keep `.env.example` complete.
- **Verify:** a build with one variable missing fails, naming it (F5-AC6); gitleaks in `ci.yml` (F0-T12) reports nothing (F5-AC5).

### F5-T05: macOS signing and notarisation
- **Satisfies:** F5-R7 (macOS).
- **Blocked by:** the Apple Developer ID certificate and an App Store Connect API key in the CI secrets.
- **Do:** electron-builder signing, notarisation and stapling, driven by environment variables.
- **Verify:** `codesign --verify --deep --strict` and `spctl --assess` pass; a fresh Mac opens the app without a Gatekeeper warning (F5-AC8, macOS).

### F5-T06: Pluggable Windows signing
- **Satisfies:** F5-R7 (Windows).
- **Blocked by:** how the Windows certificate is held (F5 open question 1).
- **Do:** `WIN_SIGNING_METHOD=azure | custom | pfx`, as in the plan.
- **Verify:** `Get-AuthenticodeSignature` shows a valid signature with the company as publisher; any SmartScreen prompt is documented in the README (F5-AC8, Windows).

### F5-T07: Release workflow
- **Satisfies:** F5-R6.
- **Blocked by:** the company GitHub repository; the signing secrets for full signing.
- **Do:** `.github/workflows/release.yml` (manual or tag trigger, the `release` environment with reviewers, a macOS and Windows matrix, package checks, artefacts: installers, size report, source maps); actions pinned to SHAs.
- **Verify:** a run from a clean checkout produces signed installers; the job logs contain no secret values (F5-AC7).

### F5-T08: README for installing and demos
- **Satisfies:** F5-R7 (documentation), F5-R8.
- **Do:** README sections:
  - installing on macOS and Windows, including what to do at a SmartScreen prompt;
  - uninstalling, and the user-data and log folders;
  - starting a demo in a chosen data state with `RSA_MOCK_SCENARIO` (F3 decision).
- **Verify:** review against F5-AC9 and the F3 decision; a colleague follows it on a clean machine (recorded in F5-T09).

### F5-T09: Smoke checks on clean machines
- **Satisfies:** F5-R9 (and F5-R1, F5-R2, F5-R8 in practice).
- **Blocked by:** signed builds (F5-T05 to F5-T07); clean Mac and Windows machines.
- **Do:**
  - `docs/verification/F5-smoke-template.md`.
  - Run it on both platforms: install (F5-AC1, F5-AC2), launch, sign in, dashboard, pin, quit, relaunch, sign out, uninstall (F5-AC9).
  - Record installer sizes in STATUS.md.
- **Verify:** dated records for both platforms (F5-AC10).

### F5-T10: Verify F5
- **Satisfies:** all F5 criteria.
- **Do:** check every F5 criterion against its evidence; update STATUS.md.
- **Verify:** every F5 criterion links to evidence, with platforms stated.
