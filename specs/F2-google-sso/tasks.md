# F2: Google SSO, tasks

- Status: **Draft (gate 3)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Plan: [plan.md](plan.md) · Rules for all tasks: [TASKS-FOUNDATION.md](../../docs/TASKS-FOUNDATION.md#how-tasks-work-all-task-files)
- Branch: `feat/F2-google-sso` · Depends on: F0, F1

### F2-T01: Auth state, channels and the test provider
- **Satisfies:** F2-R14, F2-R15.
- **Do:**
  - `AuthState`, `AuthErrorCode` and `UserIdentity` schemas.
  - The channels `auth:getState`, `auth:signIn`, `auth:cancelSignIn`, `auth:signOut` and `event:auth:state`.
  - `AuthService` with the state machine and one attempt at a time.
  - `TestAuthProvider` with the fixtures `alice`, `bob`, `mallory` and `unverified`, compiled only when `RSA_TEST_BUILD` is set.
- **Verify:** unit tests of the state machine (transitions, a second sign-in joins the first); a production bundle contains no `TestAuthProvider` (grep).

### F2-T02: Sign-in screen
- **Satisfies:** F2-R1, F2-R2 (UI), F2-R5 (message), F2-R6 (Cancel), F2-R10 (notice).
- **Do:**
  - The renderer sign-in screen: Sign in with Google, the sample-data notice, and the `signingIn` state with Cancel and the fallback URL with Copy.
  - Error messages for each `AuthErrorCode`, naming the allowed domain for `domainNotAllowed`.
- **Verify:** end-to-end tests: no session → sign-in screen (F2-AC1); the test provider with `mallory` shows the domain message.

### F2-T03: Session store
- **Satisfies:** F2-R8, F2-R9, F2-R10.
- **Do:**
  - `auth/sessionStore.ts`: the `SessionFileV1` schema, `safeStorage` encryption, atomic write, the 7-day expiry, and deletion on unreadable or expired files.
  - No write when encryption is unavailable (test switch to simulate that).
- **Verify:**
  - unit tests: round trip, expired, corrupted, wrong version, encryption unavailable;
  - end-to-end tests:
    - relaunch within 7 days offline, and after 7 days with `RSA_TEST_CLOCK` (F2-AC7);
    - file contents contain no marker token or email address (F2-AC8);
    - corrupted and expired files (F2-AC9);
    - encryption unavailable (F2-AC10).

### F2-T04: PKCE helpers and the loopback listener
- **Satisfies:** F2-R6, F2-R7.
- **Do:**
  - `auth/pkce.ts`: verifier, S256 challenge, `state`, `nonce`.
  - `auth/loopback.ts`: binds 127.0.0.1 port 0; only `GET /oauth2/callback`; constant-time `state` check; a static reply page; closes on success, error, cancel, the 5-minute timeout or quit.
- **Verify:**
  - unit tests of the PKCE vectors (RFC 7636 example);
  - integration tests:
    - cancel and timeout close the port (F2-AC5);
    - wrong `state` → 400, the attempt continues, no token request (F2-AC6);
    - other paths → 404;
    - the listener never binds a non-loopback address.

### F2-T05: ID-token verification and domain rules
- **Satisfies:** F2-R4, F2-R5.
- **Do:** `auth/idToken.ts` with jose (a remote key set through `net.fetch`), the issuer, audience, expiry and nonce checks with 5 minutes of tolerance, then `hd` equal to the allowed domain and `email_verified`.
- **Verify:** a unit-test table with tokens signed by a local test key: other `hd`, missing `hd`, `email_verified=false`, email suffix without `hd`, wrong `aud`, wrong `nonce`, expired, valid (F2-AC4).

### F2-T06: Google provider flow
- **Satisfies:** F2-R2, F2-R3, F2-R6.
- **Do:**
  - `GoogleAuthProvider`: the authorization URL (no `access_type=offline`), `shell.openExternal` with the fallback URL on failure.
  - The token exchange through `net.fetch`.
  - Tokens dropped after verification; `getGnomeCredential()` returns `null`.
  - The app brought to the front.
- **Verify:** an integration test against a local fake Google (authorization redirect, token endpoint, key-set endpoint): a full successful sign-in, network failure, and a token endpoint error.

### F2-T07: Restore at startup
- **Satisfies:** F2-R8, F2-R9.
- **Do:** call `restoreSession()` in the F1 startup sequence; sign-in screen or dashboard accordingly, with the reason shown when a session was dropped.
- **Verify:** covered by the F2-AC7 and F2-AC9 end-to-end tests from F2-T03, now running through the real startup.

### F2-T08: Sign-out
- **Satisfies:** F2-R11.
- **Do:** `AuthService.signOut()`: delete the session, clear the identity, a hook for the widget manager (filled in by F4-T08), broadcast, rebuild the menu and tray. Sign out is available from the app menu, the tray and the dashboard.
- **Verify:** an end-to-end test of sign-out from each of the three places (F2-AC11, without widgets; the widget part is in F4-T08).

### F2-T09: Per-user data paths
- **Satisfies:** F2-R13.
- **Do:** a helper returning per-user file paths (`widgets-<first 16 hex of SHA-256(subject)>.json`); used by F4.
- **Verify:** unit tests (stable, differs per user, no email in the name). F2-AC13 is completed end to end in F4-T08.

### F2-T10: Token leak test (M6)
- **Satisfies:** F2-R12.
- **Do:** an end-to-end test where the test provider issues marked tokens and a full cycle runs (sign in, restart, refresh, sign out), recording IPC traffic in the test build.
- **Verify:** the marker appears in no log, window DOM, window storage, IPC message or the session file (F2-AC8, F2-AC12).

### F2-T11: Real Google checks
- **Satisfies:** F2-R2–R5 with real Google.
- **Blocked by:** the Google OAuth client and allowed domain (F2 open question 1).
- **Do:** dated manual records on macOS and Windows: an allowed account (F2-AC2); personal Gmail and another company's account (F2-AC3); the Windows firewall behaviour on the managed PC.
- **Verify:** records in `docs/verification/`.

### F2-T12: Verify F2
- **Satisfies:** all F2 criteria.
- **Do:** run all F2 tests; confirm the packaged-build check for the test provider is in F5-T03 (F2-AC14); update STATUS.md.
- **Verify:** every F2 criterion links to evidence, with platforms stated.
