# RSA-max PoC: kickoff prompt

You are helping me build the RSA-max proof of concept using spec-driven development (SDD). My team will take over this repository later, so the specs, decisions and tests matter as much as the code.

**In this first session, write the specs only. Do not write application code or install dependencies. Stop when the "First task" section is complete and wait for my review.**

## 1. Context

RSA is a family of applications that serve business data to business users. The data comes from REST APIs called Gnome.

| App | Platform |
|---|---|
| RSA | Native iPad and Android tablet, full big-screen experience |
| RSA-lite (Workbench) | React web app inside the Workbench portal, subset of RSA |
| RSA-mini | Flutter app for iOS and Android phones |
| RSA-max | Electron desktop app. This repository. Currently a concept |

RSA-max is standalone: its own repository, UI and local backend. It must feel like a native desktop application. Its distinguishing feature is letting users pin small sticky widgets to their Mac or Windows desktop.

## 2. Decisions already made

Record each as a short ADR. If you disagree with one, say so in the ADR review and do not silently change it.

1. Electron, React and TypeScript in strict mode.
2. The local backend runs inside Electron's main process. No local web server, except the short-lived loopback listener used for the Google sign-in redirect.
3. The UI talks to the backend only through a small, typed, validated IPC API exposed by the preload script.
4. PoC login is Google SSO: system browser, authorization code flow with PKCE, loopback redirect to 127.0.0.1. Only accounts from the configured company domain are allowed, enforced on the verified ID token.
5. Tokens never reach any renderer or widget window. The stored session is encrypted with Electron `safeStorage`.
6. The PoC uses mock data only. Gnome accepts JWTs issued by an LDAP-based auth server, so a Google token does not give access to Gnome.
7. Login and data sit behind two interfaces, `AuthProvider` and `GnomeClient`, so real implementations can replace the PoC ones without UI changes.
8. A widget is a versioned, platform-neutral JSON definition rendered by one generic widget window.

## 3. PoC scope

| ID | Feature | Outcome |
|---|---|---|
| F1 | App shell | Splash screen, main window, native menus, tray icon, dark mode, remembered window size and position |
| F2 | Google SSO | Sign in, restore session on restart, sign out, reject other domains |
| F3 | Welcome dashboard | Greeting, 3-4 KPI tiles, one chart and one table from mock data, with loading, error and stale states |
| F4 | Pin to desktop | Pin a tile as a sticky widget; move, resize, refresh, keep on top and close it; restore all widgets after a restart |
| F5 | Packaging | Installable Mac and Windows builds for a demo |

**Out of scope:** live Gnome calls, JWT exchange with the LDAP auth server, chat or collaboration, a free-form widget builder, auto-update, store distribution, and pinning widgets beneath all other windows using native code.

## 4. Measures of success

These are proposed targets. Challenge any that are unrealistic, and define how each will be measured.

| ID | Measure | Target |
|---|---|---|
| M1 | A first-time user pins a widget without help | Under 60 seconds |
| M2 | Widgets restored after a restart with the same position, size and content | 100% |
| M3 | Cold start to usable dashboard, already signed in | Under 5 seconds |
| M4 | Total app memory with 5 widgets open | Under 600 MB |
| M5 | Acceptance criteria covered by a passing automated test, or by a recorded manual check where automation is impractical | 100% |
| M6 | Tokens or secrets found in renderers, logs or the repository | Zero |

## 5. How we work

Each feature moves through these gates. **Stop for my approval at the end of gates 1, 2 and 3.**

1. **Spec** (`specs/<id>-<name>/spec.md`): the problem, user stories, numbered requirements (for example `F4-R3`), acceptance criteria in Given/When/Then form, edge cases, out of scope and open questions. Describe what and why, not how.
2. **Plan** (`plan.md`): design, interfaces, data shapes, risks and test approach.
3. **Tasks** (`tasks.md`): small ordered tasks, each naming the requirement IDs it satisfies and how to verify it.
4. **Build**: one task at a time, with tests alongside. Run lint, type check and tests before marking a task done.
5. **Verify**: check every acceptance criterion, record the evidence and update `docs/STATUS.md`.

Rules:

- If the code needs to differ from the spec, update the spec first and tell me.
- Do not guess. Put unknowns under open questions, and label any assumption as an assumption.
- Never report a test or check as passed unless you ran it. State which platforms you could not test.
- Work on one branch per feature, with small commits that reference requirement IDs. Do not push or merge unless I ask.
- Keep `contextIsolation` and `sandbox` on and `nodeIntegration` off in every window. Validate every IPC input.
- Never commit secrets. Provide `.env.example`. A test-only `AuthProvider` is allowed for automated tests but must be excluded from packaged builds.
- Ask before adding a significant dependency, and explain why it is needed.
- Always write the API name as "Gnome".

## 6. First task

Inspect the repository, then create only these files:

1. `CLAUDE.md`: short, durable working rules drawn from this prompt, with links to the documents below.
2. `docs/PRODUCT.md`: context, users, scope, out of scope and measures of success.
3. `docs/ARCHITECTURE.md`: a component diagram in Mermaid, the process and trust boundaries, and draft TypeScript interfaces for `AuthProvider`, `GnomeClient` and the widget definition.
4. `docs/adr/`: one short ADR for each decision in section 2.
5. `docs/STATUS.md`: a table with feature, requirement ID, spec status, build status, test evidence and owner.
6. `specs/`: a `spec.md` for each of F1 to F5. No plans or tasks yet.

Then stop and give me:

- a summary of no more than 15 lines
- your open questions, most important first
- the three biggest risks, and how to test each one early
- any decision or target you would challenge

## 7. Inputs I still need to provide

Use clearly marked placeholders until I supply these:

- Google OAuth client (Desktop app type) and the allowed company domain
- one or two sanitised sample Gnome responses to shape the mock data
- the 3-4 KPIs for the welcome dashboard
- RSA branding: logo, colours and fonts
