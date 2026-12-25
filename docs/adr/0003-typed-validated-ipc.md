# ADR-0003: Typed, validated IPC API exposed by the preload

- Status: Accepted (kickoff brief)
- Date: 2026-12-25

## Context

Renderers display data from outside sources and must be treated as untrusted. Electron's raw IPC lets a renderer send any channel name and any payload.

## Decision

Each window's preload exposes a small, fixed, typed API through `contextBridge`. The raw `ipcRenderer` is never exposed. The main process validates every incoming payload against a runtime schema, rejects unknown fields, and checks which window sent each request. Widget windows get a narrower API than the main window. The draft APIs are in [ARCHITECTURE.md §3.4](../ARCHITECTURE.md#34-preload-apis-what-renderers-can-see).

## Consequences

- A compromised renderer can only call a few known functions with valid arguments.
- The TypeScript types and the runtime schemas must stay in step. A single source (schemas from which the types are derived) avoids drift. The library is chosen at gate 2.
- Each new feature needs an API change, which is deliberate friction.

## Review notes

None.
