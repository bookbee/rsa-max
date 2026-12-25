# F2: Google SSO, plan

- Status: **Draft (gate 2)**, awaiting review, 2026-12-25
- Spec: [spec.md](spec.md) · Foundation: [PLAN-FOUNDATION.md](../../docs/PLAN-FOUNDATION.md) · ADRs: [0004](../../docs/adr/0004-google-sso-pkce-loopback.md), [0005](../../docs/adr/0005-tokens-main-only-safestorage.md), [0007](../../docs/adr/0007-authprovider-gnomeclient-interfaces.md)

## 1. Design

### Modules (main process)

| Module | Responsibility | Requirements |
|---|---|---|
| `auth/AuthService.ts` | Owns the auth state machine, allows one sign-in at a time, broadcasts state, triggers per-user loading and unloading (widgets) | R1–R3, R6, R11, R13, R14 |
| `auth/GoogleAuthProvider.ts` | Implements `AuthProvider` for Google: PKCE flow, token exchange, ID-token verification | R2–R5, R7, R12 |
| `auth/loopback.ts` | Short-lived HTTP listener on 127.0.0.1 for the redirect | R6, R7 |
| `auth/pkce.ts` | Verifier, challenge, `state` and `nonce` helpers (pure) | R7 |
| `auth/idToken.ts` | jose verification plus the domain rules (pure apart from fetching keys) | R4, R5 |
| `auth/sessionStore.ts` | Encrypt, decrypt, validate and expire the session file | R8–R10 |
| `auth/TestAuthProvider.ts` | Test builds only: fixture users, marked fake tokens | R15 |

### Sign-in sequence

```mermaid
sequenceDiagram
  autonumber
  participant UI as Main window (renderer)
  participant M as Main process (AuthService + GoogleAuthProvider)
  participant L as Loopback listener 127.0.0.1:port
  participant B as System browser
  participant G as Google

  UI->>M: auth:signIn
  M->>M: make verifier, S256 challenge, state, nonce
  M->>L: listen on 127.0.0.1, port chosen by the OS
  M->>B: shell.openExternal(Google auth URL)
  M-->>UI: event auth:state = signingIn (with Cancel)
  B->>G: user signs in, chooses an account
  G->>B: redirect to 127.0.0.1:port/oauth2/callback?code&state
  B->>L: GET /oauth2/callback
  L->>M: code (only if state matches)
  L-->>B: static "Return to RSA-max" page
  L->>L: close
  M->>G: POST token endpoint (code, verifier, client id and secret) via net.fetch
  G-->>M: id_token (+ access_token, no refresh token)
  M->>M: verify signature, iss, aud, exp, nonce; hd == allowed; email_verified
  M->>M: discard tokens; save encrypted session (identity + 7-day expiry)
  M-->>UI: event auth:state = signedIn(user)
  M->>M: bring app to front; load this user's widgets (F4)
```

### Flow details

- **Authorization request:** `https://accounts.google.com/o/oauth2/v2/auth`, with
  - `response_type=code`, `scope=openid email profile`
  - `code_challenge_method=S256`
  - `state` and `nonce` (each 128 random bits)
  - `hd=<allowed domain>` as a UI hint only
  - `prompt=select_account`
  - **No `access_type=offline`**, so no refresh token is issued (ADR-0005 refinement).
- **Loopback listener (R7):**
  - Binds `127.0.0.1` (never `0.0.0.0`), port 0 (the OS chooses).
  - Accepts only `GET /oauth2/callback`; other paths get 404.
  - Compares `state` in constant time. A mismatch gets 400 and keeps waiting (F2-AC6).
  - An `error` parameter ends the attempt as cancelled.
  - The page it returns is static and never echoes query values.
  - Closes after the first valid response, a cancel, a timeout (5 minutes) or app quit.
- **Network:** the token exchange and Google's key fetch use Electron's `net.fetch`, which follows the system proxy and corporate certificates. Node's `fetch` doesn't, and would fail behind a company proxy. jose's remote key set is given `net.fetch` as its custom fetch.
- **ID-token checks (R4):**
  - signature against Google's keys;
  - `iss` is `https://accounts.google.com` or `accounts.google.com`;
  - `aud` is our client ID;
  - `exp` and `iat` with 5 minutes of clock tolerance;
  - `nonce` matches;
  - `hd` equals the allowed domain (exact, case-insensitive);
  - `email_verified === true`.

  A missing `hd` is refused, even if the email ends in the domain (F2-AC4 d).
- **After verification:** the access and ID tokens are dropped from memory, and `getGnomeCredential()` returns `null` (ADR-0006).
- **One attempt at a time:** a second `signIn` while one is in progress returns the existing attempt.
- **Bringing the app to the front:** `mainWindow.show()` and `app.focus({ steal: true })` on macOS.
- **Browser fails to open (edge case):** the `signingIn` state carries `fallbackUrl`, and the UI shows it with a Copy button. The URL holds no secret: the PKCE challenge, `state` and `nonce` are safe to show.

### Session (R8–R10)

```ts
interface SessionFileV1 {
  sessionVersion: 1;
  provider: 'google' | 'test';
  identity: UserIdentity;        // ARCHITECTURE.md §3.1
  issuedAt: string;              // ISO 8601
  expiresAt: string;             // issuedAt + 7 days
}
```

- Saved as `safeStorage.encryptString(JSON.stringify(session))` to `userData/session.bin`, atomically.
- If `safeStorage.isEncryptionAvailable()` is false, nothing is written and `AuthState` carries a notice (R10).
- **Restore at launch:** decrypt, validate with zod, check `expiresAt > now`.
  - Expired → delete the file, signed out with reason `sessionExpired`.
  - Unreadable or invalid → delete the file, reason `invalidSession`.
  - No network is used.
- **Expiry while the app runs** is not checked (F2-R8, decision of 2026-12-25).

### Sign-out (R11)

`AuthService.signOut()`:
1. deletes `session.bin`;
2. clears the identity;
3. tells the widget manager to save and close all widget windows (F4-R15);
4. broadcasts `signedOut`;
5. rebuilds the menu and tray.

There is no Google revocation, because no token is kept.

### Per-user data (R13)

The widget store file is `widgets-<first 16 hex characters of SHA-256(subject)>.json`. The app loads only the signed-in user's file. Hashing keeps email addresses out of file names.

### Test provider (R15)

- `TestAuthProvider` is compiled only when `RSA_TEST_BUILD` is set (foundation §7).
- `RSA_TEST_USER` chooses a fixture: `alice` (allowed domain), `bob` (allowed, used for the second-user test), `mallory` (other domain, so refused), or `unverified`.
- It issues fake tokens containing the marker `RSA-TEST-SECRET-` for the M6 leak test, and runs them through the same session and logging code as Google.

## 2. Interfaces and data shapes

`AuthProvider`, `UserIdentity`, `AuthErrorCode` and `AuthState` are as drafted in [ARCHITECTURE.md §3](../../docs/ARCHITECTURE.md#31-identity-and-authprovider-main-process-only), with these changes:
- `AuthState.signedOut` gains `notice?: 'secureStorageUnavailable'`.
- `AuthState.signingIn` gains `fallbackUrl?: string`.

IPC channels (main window only):

| Channel | Request | Response |
|---|---|---|
| `auth:getState` | `{}` | `AuthState` |
| `auth:signIn` | `{}` | `{ ok: true } \| { ok: false, code: AuthErrorCode }` |
| `auth:cancelSignIn` | `{}` | `{ ok: true }` |
| `auth:signOut` | `{}` | `{ ok: true }` |
| `event:auth:state` | main → renderer | `AuthState` |

## 3. Risks

| Risk | Mitigation |
|---|---|
| A company proxy or TLS inspection breaks Node networking | `net.fetch` everywhere in the main process (above) |
| The Windows firewall prompts for the loopback listener | Bind 127.0.0.1 only; check on the managed Windows PC as soon as IT provides it |
| The OAuth client isn't created yet | Build and test everything with the test provider; the two real-Google checks wait (F2 open question 1) |
| Google's keys can't be fetched (offline at sign-in) | Sign-in needs the network anyway: show the `network` error and keep the sign-in screen |
| A wrong clock blocks token validation | 5 minutes of tolerance; a clear message for `invalidResponse` |
| macOS Keychain prompts in unsigned development builds | Expected in development only; the Mac build is signed (F5-R7) |

## 4. Test approach

| Criterion | Test | Type |
|---|---|---|
| F2-AC1 | No session file → sign-in screen | E2E (test build) |
| F2-AC2 | Real sign-in with an allowed account | **Manual record** (needs the OAuth client) |
| F2-AC3 | Real sign-in with Gmail and with another company's account | **Manual record** |
| F2-AC4 | ID-token rule table: other `hd`, missing `hd`, `email_verified=false`, email suffix without `hd`, wrong `aud`, wrong `nonce`, expired | Unit (tokens signed with a local test key) |
| F2-AC5 | Cancel and timeout close the listener (the port refuses connections) | Integration (fake browser that never calls back; fake clock) |
| F2-AC6 | Wrong `state` → 400, attempt continues, no token request | Integration (fake token endpoint counts calls) |
| F2-AC7 | Relaunch within 7 days offline → dashboard; after 7 days (`RSA_TEST_CLOCK`) → sign-in with "expired" | E2E |
| F2-AC8 | `session.bin` contains neither the marker token nor the email address | E2E |
| F2-AC9 | Corrupted and expired files → sign-in screen, file deleted | Unit + E2E |
| F2-AC10 | `safeStorage` unavailable (test switch) → no file, notice shown | E2E |
| F2-AC11 | Sign out from the menu, tray and dashboard → widgets closed, file deleted | E2E |
| F2-AC12 | The marker token is absent from logs, DOM, storage and IPC traffic | E2E (M6) |
| F2-AC13 | alice's widgets are not visible to bob; they return for alice | E2E |
| F2-AC14 | The packaged build contains no test provider | F5 packaging check (F5-AC3) |

The full Google flow (authorization URL, listener, token exchange) is also covered end to end by an integration test using a local fake Google server: an authorization endpoint that redirects at once, a token endpoint, and a key-set endpoint signing with a test key. Only the real Google login page remains manual.

## 5. Requirement traceability

- F2-R1 → sign-in screen (renderer), `auth:getState` → F2-AC1
- F2-R2 → `GoogleAuthProvider` + `shell.openExternal`; `signingIn` state with Cancel → F2-AC2, F2-AC5
- F2-R3 → bring to front, `signedIn` → dashboard → F2-AC2
- F2-R4 → `auth/idToken.ts` rules → F2-AC2, F2-AC4
- F2-R5 → refusal path, nothing stored → F2-AC3, F2-AC4
- F2-R6 → 5-minute timeout, Cancel → F2-AC5
- F2-R7 → `auth/loopback.ts` → F2-AC5, F2-AC6
- F2-R8 → `sessionStore` save and restore, 7-day expiry → F2-AC7, F2-AC8
- F2-R9 → restore failures delete the file → F2-AC9
- F2-R10 → `isEncryptionAvailable` check → F2-AC8, F2-AC10
- F2-R11 → `AuthService.signOut` → F2-AC11
- F2-R12 → tokens dropped after verification, redaction (foundation §6) → F2-AC8, F2-AC12
- F2-R13 → per-user widget file names → F2-AC13
- F2-R14 → `AuthProvider` interface; the UI uses only `AuthState` → all E2E tests run against the test provider unchanged
- F2-R15 → `TestAuthProvider`, `RSA_TEST_BUILD` → F2-AC14
