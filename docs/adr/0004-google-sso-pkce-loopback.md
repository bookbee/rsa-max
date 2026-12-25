# ADR-0004: Google SSO with PKCE and a loopback redirect

- Status: Accepted (kickoff brief), with review notes
- Date: 2026-12-25

## Context

The PoC needs company sign-in without an LDAP integration. Google's guidance for installed apps is to use the system browser, the authorization code flow with PKCE, and a loopback redirect. Embedded web views for Google sign-in are blocked by Google.

## Decision

- Open the Google authorization URL in the system browser.
- Use the authorization code flow with PKCE (S256), a random `state` and a `nonce`.
- Receive the redirect on `http://127.0.0.1:<port chosen by the OS>/`, then exchange the code from the main process.
- Allow only accounts from one configured Google Workspace domain `[PLACEHOLDER: ALLOWED_DOMAIN]` (single domain agreed 2026-12-25). The OAuth consent screen is set to **Internal**, so Google refuses outside accounts first. Enforce this on the **verified** ID token: the `hd` claim must equal the allowed domain and `email_verified` must be true. The `hd` request parameter is only a UI hint and is never trusted.

## Consequences

- The user signs in with their existing Google Workspace session and the browser's password manager or MFA.
- The loopback listener opens briefly; see the rules in [ARCHITECTURE.md §2](../ARCHITECTURE.md#2-processes-and-trust-boundaries).
- Sign-in needs network access to Google.

## Review notes

1. **The client secret is not secret.** Google's "Desktop app" OAuth clients come with a client secret that Google itself says cannot be kept confidential in installed apps. We keep it out of the repository (supplied through `.env` at build time), but anyone can extract it from the packaged app. M6 should not count its presence in the build as a failure. Its protection is PKCE, not secrecy.
2. **`hd` exists only for Google Workspace accounts.** Resolved 2026-12-25: the company uses a single Workspace domain, so the `hd` check stands. If more domains are ever needed, change the check to an allow-list.
3. **Verifying the ID token.** The token comes straight from Google's token endpoint over TLS, which OIDC allows as the trust basis. Checking the signature against Google's published keys as well is safer and is recommended. That likely needs a JWT library, a dependency to approve at gate 2.
4. **Windows firewall.** Binding to `127.0.0.1` (not `0.0.0.0`) should avoid a firewall prompt. This is an **assumption** to confirm on a managed company machine.
