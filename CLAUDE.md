# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

RSA-max is the Electron desktop member of the RSA app family (RSA on tablets, RSA-lite in the Workbench web portal, RSA-mini on phones). It shows business data from the Gnome REST APIs, and its main feature is small sticky widgets that users pin to their Mac or Windows desktop. This repository is a proof of concept (PoC) handed to another team, so specs, decisions and tests matter as much as the code.

- Product scope, measures of success, inputs still needed: [docs/PRODUCT.md](docs/PRODUCT.md)
- Architecture, trust boundaries, draft interfaces: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Decisions: [docs/adr/](docs/adr/)
- Work items: [specs/](specs/). `F0-foundation` is the shared plan and tasks; `F1` to `F5` each have `spec.md`, `plan.md` and `tasks.md`
- Spike reports: [docs/spikes/](docs/spikes/)
- Progress and test evidence: [docs/STATUS.md](docs/STATUS.md)
- The original brief is in git history (commit `47bba17`, `docs/KICKOFF.md`); everything still relevant from it is in this file, PRODUCT.md and the ADRs.

## Current state

Gates 1 to 3 (specs, plans, tasks) approved 2026-12-25. Gate 4 (build) is in progress: see the build-progress table in [docs/STATUS.md](docs/STATUS.md). Foundation code exists (window security, IPC, storage, logging, test controls); no feature (F1 to F5) is built yet. `spikes/` holds throwaway prototypes kept until task F4-T00 is done; they are not application code.

## Commands

Node 22 (`.nvmrc`; run `nvm use`). After `npm ci`:

```sh
npm run dev              # app with hot reload (test build)
npm run build            # production bundles; needs RSA_GOOGLE_* and RSA_ALLOWED_DOMAIN (.env or environment)
npm run build:test       # test bundles; no configuration needed
npm run check-env        # checks the build configuration
npm run lint             # ESLint (type-aware)
npm run format:check     # Prettier (npm run format to fix)
npm run typecheck        # tsc for main/preload/shared, renderer, and e2e
npm test                 # unit tests (Vitest)
npx vitest run test/main/ipc/router.test.ts        # one file
npx vitest run -t "rejects an unknown field"       # tests matching a name
npm run test:e2e         # builds the test build, then Playwright against the real app
npx playwright test e2e/security.spec.ts -g "CSP"  # one end-to-end test
npm run check:links      # every relative link in the Markdown files resolves
```

Test switches (test builds only, except `RSA_MOCK_SCENARIO`): `RSA_USER_DATA`, `RSA_TEST_CLOCK`, `RSA_TEST_AUTH`, `RSA_TEST_USER`, `RSA_MOCK_SCENARIO`. Formats are in [specs/F0-foundation/plan.md §8](specs/F0-foundation/plan.md#8-test-strategy).

## Code map

- `src/main/`: the backend (Electron main process). `index.ts` wires everything; `windows/` secure window factory and navigation rules; `ipc/` router (four checks per request, responses checked too); `storage/` atomic, versioned JSON files; `logging/` redacting logger; `app/` clock and launch switches.
- `src/preload/`: one sandboxed preload per window type; exposes named, frozen functions only. Each must build to a single file that loads only `electron` (`e2e/bundles.spec.ts`).
- `src/shared/`: the IPC contract (`ipc.ts`, zod schemas, the one place channels are defined) and types shared with renderers. Preloads import it for types only.
- `src/renderer/`: React pages for the main, widget and splash windows.
- `test/` mirrors `src/` (Vitest, Node environment, no DOM library). `e2e/` launches the built app; `e2e/helpers/launch.ts` gives every run its own temporary folder; `e2e/helpers/winlist.ts` reads real window positions from the OS (`tools/winlist/`).

## Workflow: spec-driven development

Each feature moves through these gates. **Stop for the user's approval at the end of gates 1, 2 and 3.**

1. **Spec** `specs/<id>-<name>/spec.md`: problem, user stories, numbered requirements (`F4-R3`), Given/When/Then acceptance criteria, edge cases, out of scope and open questions. Describe what and why, not how.
2. **Plan** `plan.md`: design, interfaces, data shapes, risks and test approach.
3. **Tasks** `tasks.md`: small ordered tasks. Each names its requirement IDs and how to verify it.
4. **Build**: one task at a time, with tests alongside. Run lint, type check and tests before you mark a task done.
5. **Verify**: check every acceptance criterion, record the evidence and update `docs/STATUS.md`.

## Rules

- If the code needs to differ from the spec, update the spec first and tell the user. Record design changes made during the build in the relevant plan.
- Do not guess. Put unknowns under open questions and mark assumptions as **Assumption**. Inputs not yet supplied are written as `[PLACEHOLDER: ...]`.
- Never report a test or check as passed unless you ran it. Say which platforms you could not test.
- Use one branch per feature, with small commits that reference requirement IDs. Do not push or merge unless asked.
- Do not change a decision recorded in `docs/adr/` without telling the user. Raise any disagreement in the ADR's review notes.
- Ask before adding a significant dependency, and explain why it is needed. Versions are exact (`.npmrc`).
- Always write the API name as "Gnome".

## Non-negotiable technical constraints

- Electron, React and TypeScript in strict mode.
- Every window comes from `createSecureWindow` and keeps `contextIsolation: true`, `sandbox: true` and `nodeIntegration: false`.
- The backend runs in the main process. The only local listener allowed is the short-lived 127.0.0.1 loopback used for the Google sign-in redirect.
- Renderers reach the backend only through the typed preload API. Every channel is defined in `src/shared/ipc.ts` with strict schemas; identify widget windows by their sender, never by an ID the renderer supplies.
- Tokens never reach a renderer or widget window, and never appear in logs: log only through the redacting logger (`no-console` is enforced). The stored session is encrypted with `safeStorage`.
- The PoC uses mock data only. Login and data stay behind the `AuthProvider` and `GnomeClient` interfaces.
- Never commit secrets. Keep `.env.example` current. Test-only code sits behind `__RSA_TEST_BUILD__` and must be absent from production bundles.
