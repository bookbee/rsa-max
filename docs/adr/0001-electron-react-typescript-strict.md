# ADR-0001: Electron, React and TypeScript in strict mode

- Status: Accepted (kickoff brief)
- Date: 2026-12-25

## Context

RSA-max must run on macOS and Windows and feel like a native desktop app. It must be able to create many small frameless windows (widgets). Another team will take the code over. RSA-lite is already a React web app.

## Decision

Build with Electron for the shell, React for the UI and TypeScript with `strict: true` across the main process, the preloads and the renderers.

## Consequences

- One codebase for both platforms. React skills and patterns carry over from RSA-lite.
- Bundling Chromium makes the app large (often 100 MB or more installed) and makes each window a separate process, which costs memory (see M4).
- Strict typing lets the IPC contract be checked at compile time on both sides. Runtime validation is still needed ([ADR-0003](0003-typed-validated-ipc.md)).
- We must keep up with Electron security releases.

## Review notes

None. Specific versions and build tooling are chosen at gate 2, and significant dependencies are approved there.
