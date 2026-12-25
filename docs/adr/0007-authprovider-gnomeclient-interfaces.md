# ADR-0007: AuthProvider and GnomeClient interfaces

- Status: Accepted (kickoff brief), with review notes
- Date: 2026-12-25

## Context

The production app will sign in through the LDAP-based auth server and call Gnome. The PoC uses Google and mock data. Swapping these must not need UI changes.

## Decision

Login sits behind `AuthProvider` and data sits behind `GnomeClient`; drafts are in [ARCHITECTURE.md §3](../ARCHITECTURE.md#3-draft-interfaces). Both live in the main process. The UI sees only the preload API, which depends on neither implementation. Implementations are chosen in one place at startup. A `TestAuthProvider` may exist for automated tests and must be excluded from packaged builds (F5-R4).

## Consequences

- Replacing Google with LDAP and mocks with HTTP is a change in the main process only.
- `AuthProvider.getGnomeCredential()` gives the future Gnome client a way to get its token without knowing how it was obtained.

## Review notes

Minor. An interface designed against one implementation tends to match that implementation. The LDAP flow (for example, a username and password form, Kerberos, or a token exchange from Google) is unknown and might need a UI step that `signIn()` cannot express. Mitigation: keep the UI's sign-in screen generic (a "Sign in" action and a status), and review the interface once the LDAP auth server's flow is documented.
