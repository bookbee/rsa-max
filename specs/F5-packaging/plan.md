# F5: Packaging, plan

- Status: **Approved (gate 2)**, 2026-12-25
- Spec: [spec.md](spec.md) · Foundation: [PLAN-FOUNDATION.md](../../docs/PLAN-FOUNDATION.md) (§1 toolchain, §4 fuses, §7 configuration)

## 1. Design

### Build tool

electron-vite builds the bundles, and electron-builder packages them (foundation §1, approval pending). Configuration lives in `electron-builder.yml`.

| Setting | Value | Requirement |
|---|---|---|
| `appId` | `[PLACEHOLDER: reverse-domain app ID, for example com.company.rsamax]` | R3 |
| `productName` | RSA-max | R3 |
| macOS target | `dmg`, `arm64` only, `minimumSystemVersion: 13.0`, hardened runtime, category Business | R1 |
| Windows target | `nsis`, `x64`, `perMachine: false` (per-user install, no administrator rights), Start menu shortcut, uninstaller | R2, R8 |
| Icons | `build/icon.icns`, `build/icon.ico` from `[PLACEHOLDER: RSA branding]` | R3 |
| Version | `package.json` `version`, also injected into the About panel at build time | R3 |
| `asar` | on, with integrity validation | R4 |
| `files` | Only the built `out/` bundles and production dependencies; excludes `**/*.map`, `test/`, `e2e/`, `tools/`, `.env*` | R4, R5 |
| Electron fuses | RunAsNode off; NODE_OPTIONS variable off; inspect arguments off; asar integrity validation on; load app only from asar on; cookie encryption on | R4 |

### Production vs test builds (R4)

- `npm run build` sets `RSA_TEST_BUILD=false`. The bundler then removes the `TestAuthProvider`, the test-only switches (`RSA_MOCK_SCENARIO` is kept for demos, approved 2026-12-25) and the test clock (foundation §7).
- `devTools` is off in packaged builds, and there is no menu item or shortcut to open them.
- **Source maps** are generated as hidden maps (no `sourceMappingURL` comment), kept out of the package, and uploaded as a private CI artefact for each build. This was decided on 2026-12-25.

### Configuration (R5)

- `RSA_GOOGLE_CLIENT_ID`, `RSA_GOOGLE_CLIENT_SECRET` and `RSA_ALLOWED_DOMAIN` come from the environment at build time: a local `.env`, or GitHub Actions secrets.
- `scripts/check-env.mjs` runs first in `build` and fails, naming the missing variable (F5-AC6).

### Signing (R7)

- **macOS:**
  - Developer ID Application certificate: `CSC_LINK` (base64 `.p12`) and `CSC_KEY_PASSWORD`.
  - Notarisation through an App Store Connect API key: `APPLE_API_KEY` (`.p8` contents), `APPLE_API_KEY_ID` and `APPLE_API_ISSUER`.
  - electron-builder signs, notarises and staples.
- **Windows (pluggable, since how the certificate is held is still open):**
  - `WIN_SIGNING_METHOD=azure`: electron-builder's built-in Azure Trusted Signing (`azureSignOptions`), with the Azure tenant, client and account secrets.
  - `WIN_SIGNING_METHOD=custom`: a `sign` hook script calling the certificate authority's cloud tool (for example DigiCert KeyLocker or SSL.com eSigner).
  - `WIN_SIGNING_METHOD=pfx`: `CSC_LINK` and `CSC_KEY_PASSWORD` with a legacy `.pfx`, only if one turns out to exist.
  - **A USB hardware token** can't be used from hosted runners. It would need a self-hosted Windows runner with the token plugged in. That is noted, not planned.
- **Local packaging** without signing variables produces unsigned builds, for development only.

### CI: GitHub Actions (R6, R10)

| Workflow | Trigger | Jobs |
|---|---|---|
| `ci.yml` | Pushes to `main` and `develop`, pull requests, manual runs | Matrix of `macos-latest` (Apple Silicon; `macos-14` was retired, changed in F0-T12) and `windows-latest`: `npm ci`, lint, type check, unit tests, test build, Playwright end-to-end tests. A separate job runs gitleaks over the full history |
| `release.yml` | Manual (`workflow_dispatch`) or a version tag | Matrix of macOS and Windows: production build → package → sign → notarise (macOS) → package checks → upload installers, size report and source maps as artefacts |

- `release.yml` runs in a GitHub **environment** called `release`, with required reviewers, so signing secrets are only available to approved runs.
- Third-party actions are pinned to commit SHAs.
- No secret is printed. electron-builder's debug logging stays off in CI. F5-AC7 includes searching the job logs for the secret values.

### Package checks (R4, R10): `scripts/check-package.mjs`, run in `release.yml`

1. List the contents of the asar archive (with `@electron/asar`, which electron-builder already includes) and fail on any of:
   - `TestAuthProvider`;
   - the `RSA-TEST-SECRET-` marker;
   - `.map` files;
   - test fixtures;
   - `.env`.
2. Read the fuses (with `@electron/fuses`, also already included) and fail if any differs from the table above.
3. Verify signatures: `codesign --verify --deep --strict` and `spctl --assess` on macOS; `Get-AuthenticodeSignature` on Windows.
4. Report each installer's size in the job summary. Flag sizes over 150 MB (R10) without failing. Sizes are copied into STATUS.md at verification.

### Uninstalling and user data (R8)

- **Windows:** the NSIS uninstaller (Settings → Apps), asking whether to delete user data.
- **macOS:** move the app to the Bin.
- The README documents the user-data folders: `~/Library/Application Support/RSA-max` and `~/Library/Logs/RSA-max` on macOS; `%APPDATA%\RSA-max` and its logs folder on Windows.

### Smoke check (R9)

`docs/verification/F5-smoke-template.md` lists the steps from F5-R9. Each run is copied to `docs/verification/F5-smoke-<platform>-<date>.md`, with the build version, the OS version and a pass or fail for each step, and linked from STATUS.md.

## 2. Interfaces and data shapes

There are no new IPC channels. The build and CI pieces are:

| Artefact | Content |
|---|---|
| `electron-builder.yml` | Packaging configuration (table above) |
| `.env.example` | `RSA_GOOGLE_CLIENT_ID=`, `RSA_GOOGLE_CLIENT_SECRET=`, `RSA_ALLOWED_DOMAIN=`, with comments; signing variables listed as comments only |
| `scripts/check-env.mjs` | Fails the build when a required variable is missing |
| `scripts/check-package.mjs` | Package contents, fuses, signatures and size checks |
| `.github/workflows/ci.yml`, `release.yml` | As above |

## 3. Risks

| Risk | Mitigation |
|---|---|
| **Windows SmartScreen may warn even for a signed build.** Since 2024, a new certificate (including EV) earns SmartScreen reputation only through downloads over time | F5-AC8 changed for Windows (2026-12-25): valid signature and publisher, with any prompt documented in the README |
| The form of the Windows certificate is unknown | Signing is pluggable; decide before the first release build |
| Notarisation can take minutes to hours | Run it only in `release.yml`; `ci.yml` makes unsigned builds |
| GitHub Actions can't run until the repository exists on GitHub | The product owner creates a private repository in the company organisation before gate 4 |
| Managed company machines block installs | IT request already made by you (F5 actions); test on unmanaged machines first |
| Keychain prompts with unsigned development builds | Development only; release builds are signed |

## 4. Test approach

| Criterion | Test | Type |
|---|---|---|
| F5-AC1 | Install the `.dmg` on a clean Mac; launch; About version | Manual record (smoke template) |
| F5-AC2 | Install as a standard user on a clean Windows PC; Start menu entry; launch | Manual record |
| F5-AC3 | `check-package.mjs`: no test provider, marker, `.map` files or fixtures; source maps present as an artefact | Automated in `release.yml` |
| F5-AC4 | DevTools shortcut and menu do nothing in the packaged build | Playwright against the packaged build + manual record |
| F5-AC5 | Secret scan of the repository and its full history with gitleaks (approved 2026-12-25); `.env.example` complete | Automated in `ci.yml` |
| F5-AC6 | Build with one variable missing fails, naming it | Unit test of `check-env.mjs` + CI step |
| F5-AC7 | `release.yml` from a clean checkout produces signed installers; job logs free of secrets | CI run, recorded |
| F5-AC8 | macOS: signature and notarisation valid, no Gatekeeper warning. Windows: valid signature with the company as publisher; any SmartScreen prompt documented | `check-package.mjs` + manual record |
| F5-AC9 | Uninstall on both platforms; user-data folders as documented | Manual record |
| F5-AC10 | The full smoke check on both platforms | Manual record |
| F5-AC11 | Size reported and flagged over 150 MB | Automated in `release.yml` |

## 5. Requirement traceability

- F5-R1 → macOS `dmg` target, arm64, macOS 13+ → F5-AC1
- F5-R2 → NSIS per-user x64 target → F5-AC2
- F5-R3 → name, icons, version injection → F5-AC1, F5-AC2
- F5-R4 → `RSA_TEST_BUILD=false`, `files` exclusions, hidden source maps, fuses, `devTools` off → F5-AC3, F5-AC4
- F5-R5 → environment variables, `check-env.mjs`, `.env.example` → F5-AC5, F5-AC6
- F5-R6 → `ci.yml`, `release.yml` on hosted runners → F5-AC7
- F5-R7 → macOS signing and notarisation; pluggable Windows signing → F5-AC8
- F5-R8 → NSIS uninstaller, documented user-data folders → F5-AC9
- F5-R9 → smoke-check template and records → F5-AC10
- F5-R10 → size report in `check-package.mjs` → F5-AC11

## 6. Decisions (2026-12-25)

1. **SmartScreen:** F5-AC8 changed for Windows to a valid signature with the company as publisher, with any SmartScreen prompt documented in the README. macOS unchanged.
2. **Repository:** a private repository in the company GitHub organisation, created by the product owner before gate 4. Nothing is pushed unless asked.
3. **Secret scanning:** gitleaks in `ci.yml` (CI-only tool).
4. Still open from gate 1: how the Windows signing certificate is held (F5 spec, open question 1).
