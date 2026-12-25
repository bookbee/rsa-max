# ADR-0002: Local backend in Electron's main process

- Status: Accepted (kickoff brief)
- Date: 2026-12-25

## Context

The app needs a local backend for auth, data access, caching, widget management and persistence. A local HTTP server would be reachable by any process on the machine and would need its own authentication.

## Decision

The backend runs inside Electron's main process. There is no local web server. The only exception is a short-lived listener on 127.0.0.1, opened for one Google sign-in attempt to receive the OAuth redirect ([ADR-0004](0004-google-sso-pkce-loopback.md)).

## Consequences

- No open local ports in normal use, so there is a smaller attack surface.
- Secrets and network access stay in one trusted process.
- Long synchronous work in the main process freezes every window, including all widgets. Backend code must be asynchronous and light.

## Review notes

Minor. Mock data is light, so this is fine for the PoC. When real Gnome data arrives, large responses or heavy transforms could block the main process. Electron's `utilityProcess` can move such work out without adding a web server. Record that as a follow-up, not a change now.
