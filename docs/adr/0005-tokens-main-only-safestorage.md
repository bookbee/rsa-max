# ADR-0005: Tokens stay in the main process; the session is encrypted with safeStorage

- Status: Accepted (kickoff brief), with review notes
- Date: 2026-12-25

## Context

Renderers are untrusted ([ADR-0003](0003-typed-validated-ipc.md)). The session must survive restarts (F2) without being stored in plain text.

## Decision

- Access, refresh and ID tokens are held only in the main process. Renderers and widget windows receive a `UserIdentity` with no credentials.
- The stored session is encrypted with Electron `safeStorage` (Keychain on macOS, DPAPI on Windows) before it is written to disk.
- **Refined 2026-12-25:** the stored session holds only the verified identity and an app-set expiry of 7 days. No Google refresh token is requested or stored, and access and ID tokens are discarded once the ID token is verified.
- If `safeStorage` reports that encryption is unavailable, the session is **not** written. The user signs in again on each launch and is told why.
- Logs pass through a redactor that removes anything that looks like a token.

## Consequences

- A compromised renderer cannot steal tokens.
- On Windows, DPAPI protects against other OS users but not against other programs running as the same user. On macOS the Keychain item belongs to the app, which only works properly when the app is signed. Unsigned demo builds may show Keychain prompts.

## Review notes

1. **Store as little as possible.** Google tokens give no access to Gnome ([ADR-0006](0006-mock-data-only.md)), so the PoC uses them only to prove identity. We could store just the verified identity and an app-defined session expiry, instead of a long-lived Google refresh token. That would reduce what a leak exposes, and session restore would work offline (which helps M3). The trade-off: a disabled Google account would stay signed in until the session expired. **Resolved 2026-12-25:** identity plus a 7-day expiry was chosen (see Decision). The accepted trade-off is that a disabled account stays signed in on that computer for up to 7 days, which is acceptable while the app serves mock data only. Revisit this when real Gnome data arrives.
2. **macOS signing.** Without code signing, Keychain access can prompt the user or fail to persist across builds. Resolved 2026-12-25: signing credentials will be available for Mac and Windows (F5-R7).
