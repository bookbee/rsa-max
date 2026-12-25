# F2: Google SSO

- Status: **Approved (gate 1)**, 2026-12-25
- Related: ADR [0004](../../docs/adr/0004-google-sso-pkce-loopback.md), [0005](../../docs/adr/0005-tokens-main-only-safestorage.md), [0007](../../docs/adr/0007-authprovider-gnomeclient-interfaces.md); [ARCHITECTURE.md §2–3](../../docs/ARCHITECTURE.md)

## Problem

Only company employees may use RSA-max. The production identity system (the LDAP-based auth server) is out of scope for the PoC, so Google SSO stands in for it. It must be secure enough to demo on company machines and replaceable later without UI changes.

## User stories

- As an employee, I want to sign in with my company Google account in my usual browser, so I don't need a new password.
- As an employee, I want to stay signed in across restarts, so I can go straight to my dashboard.
- As an employee, I want to sign out, so the next person using this computer cannot see my data.
- As the company, we want people outside our domain to be refused, even if they have a Google account.

## Requirements

| ID | Requirement |
|---|---|
| F2-R1 | A signed-out user sees a sign-in screen with a "Sign in with Google" action and the sample-data notice. |
| F2-R2 | Sign-in opens the system's default browser on Google's sign-in page. The app shows a waiting state with a Cancel action. |
| F2-R3 | When Google returns a valid result for an allowed account, the browser shows a page telling the user to return to RSA-max, the app comes to the front, and the user's dashboard appears with their name. |
| F2-R4 | Only accounts whose **verified** identity belongs to the single allowed Google Workspace domain `[PLACEHOLDER: ALLOWED_DOMAIN]` and whose email is verified are accepted. The check uses the identity returned by Google, never anything the user types and never a hint sent to Google. |
| F2-R5 | An account outside the allowed domain (including personal Gmail accounts) is refused with a clear message naming the allowed domain. Nothing about that account is stored. |
| F2-R6 | A sign-in attempt ends after `[PLACEHOLDER: 5]` minutes without a result, or when the user presses Cancel. The app returns to the sign-in screen with a message. |
| F2-R7 | The temporary local listener used to receive Google's redirect accepts only the response to the attempt in progress, and is closed when the attempt succeeds, fails, is cancelled or times out. |
| F2-R8 | After a successful sign-in, a session holding only the user's verified identity is stored encrypted, valid for 7 days from sign-in. On the next launch within that time, the user is signed in without the browser and without needing a network connection. Expiry is checked only at launch: a running app is not signed out when the session expires. |
| F2-R9 | If the stored session cannot be restored (expired, unreadable or corrupted), the user sees the sign-in screen with a short explanation, and the unusable session is deleted. |
| F2-R10 | If the operating system's secure storage is unavailable, the session is never stored in plain text. The user is told they will need to sign in at each launch. |
| F2-R11 | Sign out is available from the app menu, the tray menu and the dashboard. It deletes the stored session, closes all widget windows, and returns to the sign-in screen. (No Google token is kept after sign-in, so there is nothing to revoke.) |
| F2-R12 | Tokens and other credentials are never sent to any window, and never written to logs or to unencrypted files. |
| F2-R13 | Each user's local data (widgets, F4) is kept separate. A different user signing in on the same computer does not see the previous user's widgets. |
| F2-R14 | The sign-in screen and the rest of the UI do not depend on which identity provider is used, so the provider can be replaced ([ADR-0007](../../docs/adr/0007-authprovider-gnomeclient-interfaces.md)). |
| F2-R15 | Automated tests can sign in through a test-only provider without Google. That provider is not present in packaged builds (F5-R4). |

## Acceptance criteria

Criteria marked *manual* need a real Google account. They are recorded as manual checks unless a safe automation route is found.

| ID | Covers | Given / When / Then |
|---|---|---|
| F2-AC1 | R1 | **Given** no stored session, **when** the app starts, **then** the sign-in screen with "Sign in with Google" is shown. |
| F2-AC2 | R2, R3, R4 | *Manual.* **Given** the sign-in screen, **when** the user signs in with an account in the allowed domain, **then** the browser shows a "return to RSA-max" page, the app comes to the front, and the dashboard greets the user by name. |
| F2-AC3 | R5 | *Manual.* **Given** the sign-in screen, **when** the user signs in with a personal Gmail account or another company's account, **then** the app shows "Only `[PLACEHOLDER: ALLOWED_DOMAIN]` accounts can sign in", stays on the sign-in screen, and no session file exists. |
| F2-AC4 | R4, R5 | **Given** the domain check is fed tokens that are valid except for (a) another `hd`, (b) a missing `hd`, (c) `email_verified=false`, or (d) a matching email domain without `hd`, **when** each is checked, **then** each is refused. (Unit test.) |
| F2-AC5 | R6, R7 | **Given** sign-in is waiting, **when** the user presses Cancel, or the timeout passes, **then** the app returns to the sign-in screen with a message and the local listener is no longer accepting connections. |
| F2-AC6 | R7 | **Given** sign-in is waiting, **when** a request arrives at the listener with the wrong `state`, **then** it is rejected, sign-in keeps waiting for the real response, and no token exchange is attempted. |
| F2-AC7 | R8 | **Given** the user signed in and quit, **when** they relaunch within 7 days with the network disconnected, **then** the dashboard appears without opening the browser. **When** they relaunch after 7 days (clock simulated), **then** the sign-in screen appears saying the session has expired. |
| F2-AC8 | R8, R10, R12 | **Given** a stored session, **when** the session file is read directly from disk, **then** it contains no readable token or email address. |
| F2-AC9 | R9 | **Given** the stored session is corrupted or expired, **when** the app launches, **then** the sign-in screen shows an explanation and the bad session file is gone. |
| F2-AC10 | R10 | **Given** secure storage is reported unavailable (simulated), **when** the user signs in, **then** they reach the dashboard, no session file is written, and a notice explains that sign-in is needed at each launch. |
| F2-AC11 | R11 | **Given** a signed-in user with pinned widgets, **when** they choose Sign out from the app menu, the tray or the dashboard, **then** all widget windows close, the session file is deleted, and the sign-in screen appears. |
| F2-AC12 | R12 | **Given** a full sign-in, restart, refresh and sign-out cycle with the test provider issuing marked fake tokens, **when** a test searches every window's state, storage and IPC traffic, and the log files, **then** the marked tokens are not found. |
| F2-AC13 | R13 | **Given** user A pinned widgets and signed out, **when** user B signs in on the same computer, **then** B sees none of A's widgets; **when** A signs in again, **then** A's widgets return. |
| F2-AC14 | R15 | **Given** a packaged build, **when** its contents are inspected, **then** the test-only provider code is absent. (Shared with F5-AC4.) |

## Edge cases

- The user closes the browser tab without finishing: covered by Cancel and the timeout.
- The user presses Sign in twice, or launches the app again during sign-in: only one attempt is active.
- The browser is already signed in to a different Google account: the user can choose an account, and the domain check still applies.
- No network at sign-in: a clear "can't reach Google" message.
- No network at restart: the session restores locally (F2-R8), and only data refresh is affected.
- An account disabled in Google Workspace stays signed in on that computer until its session expires (up to 7 days). This trade-off is accepted ([ADR-0005](../../docs/adr/0005-tokens-main-only-safestorage.md)).
- The computer's clock is wrong: token expiry checks allow `[PLACEHOLDER: 5]` minutes of clock skew.
- The default browser is not set or fails to open: show the sign-in URL so the user can copy it.
- The app is quit during sign-in: the listener closes with the process.

## Out of scope

- The LDAP-based auth server and Gnome JWT exchange.
- Multiple signed-in accounts at once.
- Roles or authorisation beyond the domain check.
- Remembering the last account or showing an account picker inside the app.

## Open questions

1. What is the allowed domain name, and who creates the Desktop-type OAuth client (consent screen set to Internal)? Not yet decided as of 2026-12-25. Recommendation: a Workspace or Cloud admin creates it in a company-owned Google Cloud project, so access survives the handover. Until then, sign-in is built and tested with the test-only provider (F2-R15), and the manual Google checks (F2-AC2, F2-AC3) wait for the client.

### Resolved

- 2026-12-25: **Domain type.** A single Google Workspace domain, enforced on the verified `hd` claim, with an Internal consent screen.
- 2026-12-25: **Session.** Store only the verified identity with a 7-day expiry. No refresh token, and no check with Google at startup. This also removes the question of revoking the Google grant at sign-out.
- 2026-12-25: **Signing.** The Mac build will be signed and notarised (F5-R7), so Keychain behaviour is not a concern.
- 2026-12-25: **Expiry while running.** Checked only at launch; a running app stays signed in (F2-R8).
