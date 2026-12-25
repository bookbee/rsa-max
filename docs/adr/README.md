# Architecture decision records

Each record is short: context, decision, consequences, then review notes. The decisions came from the kickoff brief, so they are marked **Accepted**. Review notes hold concerns raised during drafting; the decisions have not been changed.

| ADR | Decision | Review notes |
|---|---|---|
| [0001](0001-electron-react-typescript-strict.md) | Electron, React, TypeScript strict | None |
| [0002](0002-backend-in-main-process.md) | Backend in the main process, no local server except the sign-in loopback | Minor |
| [0003](0003-typed-validated-ipc.md) | UI talks to the backend only through a typed, validated preload API | None |
| [0004](0004-google-sso-pkce-loopback.md) | Google SSO with PKCE and a loopback redirect, domain enforced on the verified ID token | **Yes** (note 2 resolved) |
| [0005](0005-tokens-main-only-safestorage.md) | Tokens stay in the main process; the session is encrypted with `safeStorage` (refined 2026-12-25: identity and 7-day expiry only) | Resolved |
| [0006](0006-mock-data-only.md) | Mock data only in the PoC | None |
| [0007](0007-authprovider-gnomeclient-interfaces.md) | `AuthProvider` and `GnomeClient` interfaces | Minor |
| [0008](0008-versioned-widget-definition.md) | Versioned, platform-neutral widget JSON rendered by one generic widget window | **Yes** |

Template for new records: copy any file, number it with the next free number, and set Status to Proposed until it is approved.
