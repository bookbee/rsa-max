# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

RSA-max is the Electron desktop member of the RSA app family. It shows business data from the Gnome REST APIs, and its main feature is small sticky widgets that users pin to their Mac or Windows desktop. This repository is a proof of concept (PoC) that another team will take over later. That makes specs, decisions and tests as important as the code.

- Product scope and measures of success: [docs/PRODUCT.md](docs/PRODUCT.md)
- Architecture, trust boundaries, draft interfaces: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Decisions: [docs/adr/](docs/adr/)
- Feature specs: [specs/](specs/) (F1 to F5)
- Plans: [docs/PLAN-FOUNDATION.md](docs/PLAN-FOUNDATION.md) and `specs/<id>/plan.md`
- Spike reports: [docs/spikes/](docs/spikes/)
- Progress and test evidence: [docs/STATUS.md](docs/STATUS.md)
- Original brief: [docs/KICKOFF.md](docs/KICKOFF.md)

## Current state

Gate 1 (specs) approved 2026-12-25; gate 2 (plans) and gate 3 (tasks, [docs/TASKS-FOUNDATION.md](docs/TASKS-FOUNDATION.md) and `specs/<id>/tasks.md`) approved 2026-12-25; build starts at F0-T01. There is no application code and no root `package.json` yet. The planned toolchain and commands are in [docs/PLAN-FOUNDATION.md](docs/PLAN-FOUNDATION.md) (§1, §9): copy the commands here once the project is scaffolded and they actually work. `spikes/` holds throwaway prototypes with their own `package.json` and README; they are not application code.

## Workflow: spec-driven development

Each feature moves through these gates. **Stop for the user's approval at the end of gates 1, 2 and 3.**

1. **Spec** `specs/<id>-<name>/spec.md`: problem, user stories, numbered requirements (`F4-R3`), Given/When/Then acceptance criteria, edge cases, out of scope and open questions. Describe what and why, not how.
2. **Plan** `plan.md`: design, interfaces, data shapes, risks and test approach.
3. **Tasks** `tasks.md`: small ordered tasks. Each names its requirement IDs and how to verify it.
4. **Build**: one task at a time, with tests alongside. Run lint, type check and tests before you mark a task done.
5. **Verify**: check every acceptance criterion, record the evidence and update `docs/STATUS.md`.

## Rules

- If the code needs to differ from the spec, update the spec first and tell the user.
- Do not guess. Put unknowns under open questions and mark assumptions as **Assumption**. Inputs not yet supplied are written as `[PLACEHOLDER: ...]`.
- Never report a test or check as passed unless you ran it. Say which platforms you could not test.
- Use one branch per feature, with small commits that reference requirement IDs. Do not push or merge unless asked.
- Do not change a decision recorded in `docs/adr/` without telling the user. Raise any disagreement in the ADR's review notes.
- Ask before adding a significant dependency, and explain why it is needed.
- Always write the API name as "Gnome".

## Non-negotiable technical constraints

- Electron, React and TypeScript in strict mode.
- Every window keeps `contextIsolation: true`, `sandbox: true` and `nodeIntegration: false`.
- The backend runs in the main process. The only local listener allowed is the short-lived 127.0.0.1 loopback used for the Google sign-in redirect.
- Renderers reach the backend only through the typed preload API. Validate every IPC input in the main process, and identify widget windows by their sender, never by an ID the renderer supplies.
- Tokens never reach a renderer or widget window, and never appear in logs. The stored session is encrypted with `safeStorage`.
- The PoC uses mock data only. Login and data stay behind the `AuthProvider` and `GnomeClient` interfaces.
- Never commit secrets. Keep `.env.example` current. The test-only `AuthProvider` must be excluded from packaged builds.
