# F5: Packaging

- Status: **Approved (gate 1)**, 2026-12-25. Changed 2026-12-25 at gate 2 with approval: F5-AC8 for Windows (SmartScreen reputation).
- Related: ADR [0001](../../docs/adr/0001-electron-react-typescript-strict.md), [0004](../../docs/adr/0004-google-sso-pkce-loopback.md), [0005](../../docs/adr/0005-tokens-main-only-safestorage.md)

## Problem

The PoC will be demonstrated to stakeholders on real Mac and Windows computers. It must install like a normal desktop app, contain nothing that is only meant for development or testing, and be rebuildable by the team that takes it over.

## User stories

- As a demo presenter, I want an installer for Mac and for Windows, so I can install the app on a demo machine in minutes.
- As a security reviewer, I want the packaged app to contain no test-only sign-in, development tools or committed secrets.
- As a future maintainer, I want to produce the same builds from a clean checkout using documented commands.

## Requirements

| ID | Requirement |
|---|---|
| F5-R1 | A macOS build is produced as a disk image (`.dmg`) for Apple Silicon, running on macOS 13 and later (agreed 2026-12-25). |
| F5-R2 | A Windows build is produced as an installer for x64 that installs per user without administrator rights, running on Windows 10 and 11 (agreed 2026-12-25). **Assumption:** per-user install. |
| F5-R3 | Both builds use the app name "RSA-max", the RSA icon `[PLACEHOLDER: RSA branding]`, and a version number that matches the one shown in About (F1-R12). |
| F5-R4 | Packaged builds do not contain the test-only `AuthProvider`, test fixtures, development tools or a way to open them, or source maps. Source maps are kept as private CI artefacts for each build, so crash stack traces can be decoded (agreed 2026-12-25). |
| F5-R5 | Configuration (Google client ID, client secret, allowed domain) is supplied at build time from environment variables documented in `.env.example`. No such values are committed to the repository. |
| F5-R6 | Installers are built and signed in GitHub Actions with a macOS runner and a Windows runner (agreed 2026-12-25), from a clean checkout, using documented steps. Signing credentials are stored as GitHub Actions secrets, never on developer machines or in the repository. The same steps can be run locally for unsigned development builds. |
| F5-R7 | The macOS build is signed with an Apple Developer ID and notarised, and the Windows build is signed with a code-signing certificate (credentials available, agreed 2026-12-25). The Windows signing step is pluggable, because how the certificate is held is not yet known (open question 1). Signing credentials are never committed. |
| F5-R8 | The app uninstalls cleanly using each platform's normal method. Where user data is stored, and how to remove it, is documented. |
| F5-R9 | Each packaged build passes a smoke check on its platform: install, launch, sign in, dashboard, pin a widget, quit, relaunch with the widget restored, sign out, uninstall. |
| F5-R10 | Each build's installer size is recorded in STATUS.md. The soft target is 150 MB per installer: a larger build does not fail, but is flagged for review. |

## Acceptance criteria

| ID | Covers | Given / When / Then |
|---|---|---|
| F5-AC1 | R1, R3 | *Manual, macOS.* **Given** the `.dmg`, **when** it is opened and RSA-max is dragged to Applications, **then** the app launches with the RSA icon and name, and About shows the build's version. |
| F5-AC2 | R2, R3 | *Manual, Windows.* **Given** the installer, **when** a standard (non-admin) user runs it, **then** the app installs, a Start menu entry exists, and the app launches with the RSA icon, name and version. |
| F5-AC3 | R4 | **Given** a packaged build, **when** its app archive is listed and searched, **then** no test provider, test fixtures or source map files are present, and the CI run for that build has the source maps stored as an artefact. |
| F5-AC4 | R4 | **Given** a packaged build, **when** the user tries the developer-tools shortcut or menu, **then** nothing opens. |
| F5-AC5 | R5 | **Given** the repository and its full git history, **when** a secret scan runs, **then** no OAuth client secret, token or private key is found, and `.env.example` lists every required variable with placeholder values. |
| F5-AC6 | R5 | **Given** a required build variable is missing, **when** the build runs, **then** it fails with a message naming the missing variable. |
| F5-AC7 | R6 | **Given** a clean checkout and the CI secrets set, **when** the CI workflow runs, **then** it produces a signed macOS `.dmg` and a signed Windows installer without manual steps, and no signing secret appears in the CI logs. |
| F5-AC8 | R7 | **Given** the signed builds, **when** each is installed on a fresh demo machine, **then** on macOS it opens without a Gatekeeper warning and `codesign`/`spctl` show a valid signature and notarisation; on Windows the installer and app have a valid signature showing the company as publisher, and any SmartScreen prompt (shown until a new certificate builds reputation) is documented in the README with how to proceed (changed 2026-12-25). |
| F5-AC9 | R8 | *Manual, both platforms.* **Given** an installed app, **when** it is uninstalled, **then** the app is gone, and the documented user-data folder can be removed by following the README. |
| F5-AC10 | R9 | *Manual, both platforms.* **Given** a fresh machine, **when** the smoke check is run on the packaged build, **then** every step passes, and the result is recorded in STATUS.md with the date, platform and OS version. |
| F5-AC11 | R10 | **Given** a CI build, **then** each installer's size is reported, recorded in STATUS.md, and flagged if it is over 150 MB. |

## Edge cases

- macOS Gatekeeper and Windows SmartScreen block or warn about unsigned builds.
- Company device-management policies may block unsigned apps or apps installed outside managed channels.
- A previous version is installed: installing over it keeps the user's widgets and session.
- The demo machine has no internet: sign-in fails (F2), so the demo needs a network or an already signed-in session.

## Out of scope

- Auto-update.
- App store distribution (Mac App Store, Microsoft Store).
- Linux builds.
- Windows on ARM and Intel Macs (agreed 2026-12-25).

## Open questions

1. How will the Windows code-signing certificate be held: a cloud signing service (recommended; works on hosted runners), a USB hardware token (needs a self-hosted Windows runner or a manual signing step), or an existing `.pfx` file? Since 2023, new Windows signing keys must be stored on hardware. Until this is answered, the Windows signing step stays pluggable (F5-R7).

### Actions

- **Request one managed Mac and one managed Windows PC from IT** for early sign-in and install tests. Owner: product owner (Vikas Roy), agreed 2026-12-25. These are needed before the early sign-in test.

### Resolved

- 2026-12-25: **Signing.** An Apple Developer ID (signing and notarisation) and a Windows code-signing certificate will be available.
- 2026-12-25: **Platforms.** macOS 13+ on Apple Silicon, and Windows 10/11 on x64.
- 2026-12-25: **Build location.** GitHub Actions with macOS and Windows runners; signing credentials kept as secrets (F5-R6).
- 2026-12-25: **Installer size.** No hard limit; a soft target of 150 MB, tracked for each build (F5-R10).
- 2026-12-25: **Demo machines.** The first demo runs on unmanaged machines; managed machines requested from IT in parallel (see Actions).
- 2026-12-25: **Source maps.** Not shipped; kept as private CI artefacts (F5-R4).
