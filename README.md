# RSA-max

Electron desktop app for business data, part of the RSA family. Its main feature is small sticky widgets that users pin to their Mac or Windows desktop. **This is a proof of concept: it uses sample (mock) data only.**

- Product: [docs/PRODUCT.md](docs/PRODUCT.md) · Architecture: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · Decisions: [docs/adr/](docs/adr/)
- Work items (spec, plan, tasks): [specs/](specs/) · Progress and test evidence: [docs/STATUS.md](docs/STATUS.md)

## Development

**Requirements:** Node 22 (see `.nvmrc`; with nvm, run `nvm use`); macOS 13+ on Apple Silicon or Windows 10/11 x64. On macOS, the window-position test helper also needs the Xcode command line tools (`xcode-select --install`).

```sh
npm ci              # installs dependencies, including the Electron binary
npm run dev         # starts the app with hot reload (test build)
npm test            # unit tests
npm run test:e2e    # end-to-end tests against the built app (windows open on screen)
```

Before committing, run `npm run lint`, `npm run format:check`, `npm run typecheck` and `npm test`. CI runs these plus the end-to-end tests on macOS and Windows, a production-dependency audit and a secret scan (`.github/workflows/ci.yml`).

### Configuration

Dev and test builds need no configuration. A production build (`npm run build`) needs the Google sign-in settings: copy `.env.example` to `.env` and fill it in, or set the variables in the environment. `npm run check-env` checks them without building. Never commit `.env`.

### Test switches

Read from the environment at launch. All but the first are ignored by production builds.

| Variable | Purpose | Example |
|---|---|---|
| `RSA_MOCK_SCENARIO` | Mock data behaviour, also for demos in the installed app | `normal`, `slow`, `fail:kpis`, `fail:chart`, `fail:table`, `fail-after-first`, `stale` |
| `RSA_USER_DATA` | Use this folder (absolute path) for all app data and logs | `/tmp/rsa-demo` |
| `RSA_TEST_CLOCK` | Shift the app's clock, or start it at a given time | `+7d`, `-30m`, `2026-12-25T09:00` |
| `RSA_TEST_AUTH` / `RSA_TEST_USER` | Use the test sign-in provider and pick a test user (F2) | `1` / `alice` |

An invalid value is ignored with a warning in the log; it never stops the app.

### Where things are

| Path | Contents |
|---|---|
| `src/main/` | The backend (Electron main process): windows, IPC, storage, logging |
| `src/preload/` | One sandboxed preload per window type: the only bridge to the backend |
| `src/shared/` | The IPC contract and types shared by all processes |
| `src/renderer/` | React pages for the main, widget and splash windows |
| `test/`, `e2e/` | Unit tests (mirroring `src/`) and end-to-end tests |
| `tools/winlist/` | Reads real window positions from macOS and Windows, for tests |
| `scripts/` | Build configuration check and Markdown link check |
| `spikes/` | Throwaway prototypes, kept until task F4-T00; not application code |

Logs are written to the app's log folder (`~/Library/Logs/rsa-max` on macOS, `%APPDATA%\rsa-max\logs` on Windows), with tokens, email addresses and home-folder paths redacted.

## Working on it

The project follows spec-driven development: each feature moves from spec to plan to tasks before it is built, and every acceptance criterion is checked against recorded evidence. The working rules are in [CLAUDE.md](CLAUDE.md), which also serves as instructions for Claude Code.
