# RSA-max: architecture

Status: **Approved with gate 1**, 2026-12-25. Updated 2026-12-25 at gate 2: `WidgetApi` follows the [F4 plan](../specs/F4-pin-to-desktop/plan.md); channel lists and toolchain are in each plan and [F0 plan](../specs/F0-foundation/plan.md). This describes the shape of the system and its boundaries. The detailed design for each feature belongs in that feature's `plan.md` (gate 2).

Decisions referenced: [ADR-0001](adr/0001-electron-react-typescript-strict.md) to [ADR-0008](adr/0008-versioned-widget-definition.md).

## 1. Components

```mermaid
flowchart LR
  subgraph External["External (untrusted network)"]
    Google["Google accounts<br/>(OAuth 2.0 / OIDC)"]
    Gnome["Gnome REST APIs<br/>(not called in PoC)"]
    LDAPAuth["LDAP-based auth server<br/>(not called in PoC)"]
  end

  Browser["System browser"]

  subgraph App["RSA-max app"]
    subgraph Main["Main process (trusted: holds secrets)"]
      Lifecycle["App lifecycle<br/>single instance, menus, tray"]
      WindowMgr["Window manager<br/>splash, main, widget windows,<br/>saved bounds"]
      IPC["IPC router<br/>schema validation,<br/>sender checks"]
      Auth["AuthProvider<br/>(PoC: GoogleAuthProvider)"]
      Loopback["Loopback listener<br/>127.0.0.1, short-lived"]
      Session["Session store<br/>(encrypted with safeStorage)"]
      Data["GnomeClient<br/>(PoC: MockGnomeClient)"]
      WidgetMgr["Widget manager<br/>definitions, placements,<br/>refresh timers"]
      Settings["Settings and widget store<br/>(userData, no secrets)"]
    end

    subgraph RMain["Main window renderer (sandboxed)"]
      PreMain["Preload: main API"]
      UI["React UI<br/>sign-in, dashboard"]
    end

    subgraph RWidget["Widget window renderer x N (sandboxed)"]
      PreWidget["Preload: widget API<br/>(narrower)"]
      WUI["Generic widget view"]
    end

    Splash["Splash window<br/>(static, no API)"]
  end

  UI --> PreMain -->|"typed IPC"| IPC
  WUI --> PreWidget -->|"typed IPC"| IPC
  IPC --> Auth
  IPC --> Data
  IPC --> WidgetMgr
  Auth --> Session
  Auth -->|"opens auth URL"| Browser
  Browser --> Google
  Browser -->|"redirect with code"| Loopback --> Auth
  Auth -->|"code + PKCE verifier<br/>to token endpoint"| Google
  Data -.->|"future"| Gnome
  Auth -.->|"future JWT exchange"| LDAPAuth
  WidgetMgr --> Settings
  WidgetMgr --> WindowMgr
  WindowMgr --> Settings
  Lifecycle --> WindowMgr
```

## 2. Processes and trust boundaries

| Zone | Trust | Holds | May talk to |
|---|---|---|---|
| Main process | Trusted | Tokens in memory only during sign-in, encryption keys via `safeStorage`, all file and network access | Google, the loopback listener, the OS, every renderer through IPC |
| Main window renderer | Untrusted: assume its content could be compromised | User identity (name, email, picture URL), display data | Only the main API in its preload |
| Widget window renderers | Untrusted, and narrower than the main window | Data for one widget only | Only the widget API in its preload, scoped to that window's own widget |
| Splash window | Untrusted | Nothing | Nothing (static content, no preload API) |
| System browser | Outside the app | The Google session cookie | Google, and the loopback redirect |
| Loopback listener | Boundary: any local process can reach it | One pending authorization request | Accepts exactly one valid redirect, then closes |

Boundary rules:

1. **Main ↔ renderer.** Every window runs with `contextIsolation: true`, `sandbox: true` and `nodeIntegration: false`. The preload exposes a fixed set of functions through `contextBridge`, never `ipcRenderer` itself. The main process validates every payload against a schema and rejects unknown fields.
2. **Widget scoping.** The main process works out which widget a request is for from the sender's `webContents`, not from an ID in the payload. A widget window cannot read or change another widget's data, or reach auth or app-wide functions.
3. **Navigation.** Windows load only bundled local content. Navigation to other origins and `window.open` are blocked, and external links open in the system browser only after the main process checks them against an allow-list. A Content Security Policy forbids remote scripts.
4. **Tokens.** Access and ID tokens stay in the main process and are discarded once the ID token is verified; no refresh token is requested or kept ([ADR-0005](adr/0005-tokens-main-only-safestorage.md)). IPC replies carry a `UserIdentity`, never a token. Logging passes through a redactor.
5. **Loopback listener.** It binds to `127.0.0.1` (not `0.0.0.0`) on a port the OS chooses, is opened only for one sign-in attempt, checks the `state` parameter, and closes after success, error, cancel or timeout.
6. **Storage.** The session blob is encrypted with `safeStorage` before it is written. Widget definitions, placements and window bounds are plain JSON in `userData` and must never contain secrets.

## 3. Draft interfaces

These are **drafts** to support the specs. They live in a shared module with no Electron or Node imports, so the main process, the preloads and the renderers can all use the types. Final shapes are set in each feature's `plan.md`. The data shapes are placeholders until sanitised Gnome samples arrive.

### 3.1 Identity and `AuthProvider` (main process only)

```ts
/** Safe to send to renderers. Contains no credentials. */
export interface UserIdentity {
  /** Stable subject ID from the identity provider (Google `sub`). */
  readonly subject: string;
  readonly email: string;
  readonly displayName: string;
  readonly givenName?: string;
  /** Domain taken from the verified token (Google `hd` claim), never from user input. */
  readonly domain: string;
  readonly pictureUrl?: string;
}

export type AuthErrorCode =
  | 'cancelled'
  | 'timeout'
  | 'domainNotAllowed'
  | 'emailNotVerified'
  | 'invalidResponse'      // state mismatch, bad token, failed verification
  | 'network'
  | 'secureStorageUnavailable'
  | 'sessionExpired'
  | 'unknown';

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode, message: string) { super(message); }
}

/** Opaque credential for calling Gnome. Never leaves the main process. */
export interface GnomeCredential {
  readonly kind: 'bearer';
  readonly token: string;
  readonly expiresAt: Date;
}

/**
 * Replaceable login mechanism.
 * PoC: GoogleAuthProvider. Tests: TestAuthProvider (excluded from packaged builds).
 * Later: an LDAP / JWT provider.
 */
export interface AuthProvider {
  readonly id: 'google' | 'test' | (string & {});

  /** Interactive sign-in. Rejects with AuthError. Honours `signal` for cancel. */
  signIn(signal?: AbortSignal): Promise<UserIdentity>;

  /** Restore a stored session without user interaction. Resolves null when there is none to restore. */
  restoreSession(): Promise<UserIdentity | null>;

  /** Clear the stored session and, where supported, revoke tokens with the provider. */
  signOut(): Promise<void>;

  /**
   * Credential for Gnome. The PoC Google provider always returns null, because
   * Gnome accepts only JWTs from the LDAP-based auth server (ADR-0006).
   */
  getGnomeCredential(): Promise<GnomeCredential | null>;
}
```

### 3.2 `GnomeClient` (main process only)

```ts
export interface DataResult<T> {
  readonly data: T;
  /** When the source produced this data (ISO 8601). Drives the stale state. */
  readonly asOf: string;
  readonly source: 'mock' | 'gnome';
}

export type GnomeErrorCode = 'unauthorised' | 'forbidden' | 'notFound' | 'network' | 'timeout' | 'server' | 'invalidResponse';

export class GnomeError extends Error {
  constructor(readonly code: GnomeErrorCode, message: string, readonly retryable: boolean) { super(message); }
}

/** [PLACEHOLDER: shape from sanitised Gnome samples] */
export interface Kpi {
  readonly id: string;               // stable, e.g. 'revenue-mtd'
  readonly label: string;
  readonly value: number;
  readonly format: 'number' | 'currency' | 'percent';
  readonly currency?: string;        // ISO 4217 when format is 'currency'
  readonly previousValue?: number;   // used to show change
  readonly direction?: 'upIsGood' | 'downIsGood';
}

export interface SeriesPoint { readonly t: string; readonly value: number; }
export interface Series { readonly id: string; readonly label: string; readonly points: readonly SeriesPoint[]; }

export interface TableColumn { readonly key: string; readonly label: string; readonly format?: Kpi['format']; }
export interface Table {
  readonly id: string;
  readonly columns: readonly TableColumn[];
  readonly rows: readonly Readonly<Record<string, string | number | null>>[];
}

/** Replaceable data source. PoC: MockGnomeClient. Later: HttpGnomeClient. */
export interface GnomeClient {
  listKpis(signal?: AbortSignal): Promise<DataResult<readonly Kpi[]>>;
  getKpi(kpiId: string, signal?: AbortSignal): Promise<DataResult<Kpi>>;
  getSeries(seriesId: string, signal?: AbortSignal): Promise<DataResult<Series>>;
  getTable(tableId: string, signal?: AbortSignal): Promise<DataResult<Table>>;
}
```

### 3.3 Widget definition (platform-neutral) and placement (RSA-max only)

The **definition** says *what* a widget shows. It is platform-neutral, so other RSA apps could read it later. The **placement** says *where* it sits on this desktop. It belongs to RSA-max and is stored separately, so screen coordinates never leak into the shared format.

```ts
export type WidgetSchemaVersion = 1;

export interface WidgetDefinitionV1 {
  readonly schemaVersion: 1;
  /** UUID, created when the widget is pinned. */
  readonly id: string;
  /** PoC supports 'kpi' only. 'chart' and 'table' are reserved for later. */
  readonly kind: 'kpi';
  readonly title: string;
  readonly source: { readonly type: 'gnome.kpi'; readonly kpiId: string };
  readonly refresh:
    | { readonly mode: 'interval'; readonly intervalSeconds: number }   // minimum [PLACEHOLDER: 60]
    | { readonly mode: 'manual' };
  readonly createdAt: string; // ISO 8601
}

export type WidgetDefinition = WidgetDefinitionV1;

export interface Bounds { readonly x: number; readonly y: number; readonly width: number; readonly height: number; }

export interface WidgetPlacement {
  readonly widgetId: string;
  readonly bounds: Bounds;               // DIP (device-independent pixels)
  readonly displayId?: string;           // hint only; displays can change
  readonly alwaysOnTop: boolean;
}

/** One file per user in userData. Contains no secrets. */
export interface WidgetStoreFile {
  readonly storeVersion: 1;
  readonly ownerSubject: string;          // widgets belong to one user (F4-R15)
  readonly widgets: readonly { definition: WidgetDefinition; placement: WidgetPlacement }[];
}
```

Loading rule: a stored entry with an unknown `schemaVersion`, or one that fails validation, is skipped and logged without crashing the app. Older versions are migrated forward by pure, tested functions.

### 3.4 Preload APIs (what renderers can see)

```ts
export type Unsubscribe = () => void;

export type AuthState =
  | { readonly status: 'signedOut'; readonly reason?: AuthErrorCode }
  | { readonly status: 'signingIn' }
  | { readonly status: 'signedIn'; readonly user: UserIdentity };

export type Section<T> =
  | { readonly state: 'loading' }
  | { readonly state: 'ready'; readonly result: DataResult<T>; readonly stale: boolean }
  | { readonly state: 'error'; readonly code: GnomeErrorCode; readonly lastGood?: DataResult<T> };

/** window.rsa in the main window. */
export interface MainApi {
  auth: {
    getState(): Promise<AuthState>;
    signIn(): Promise<void>;
    cancelSignIn(): Promise<void>;
    signOut(): Promise<void>;
    onStateChange(cb: (s: AuthState) => void): Unsubscribe;
  };
  dashboard: {
    load(): Promise<void>;
    refresh(): Promise<void>;
    onUpdate(cb: (d: {
      kpis: Section<readonly Kpi[]>;
      chart: Section<Series>;
      table: Section<Table>;
    }) => void): Unsubscribe;
  };
  widgets: {
    /** `at` is the screen point where a dragged tile was dropped (F4-R20); omitted for the Pin button. */
    pinKpi(kpiId: string, at?: { x: number; y: number }): Promise<{ widgetId: string; created: boolean }>;
    list(): Promise<readonly WidgetDefinition[]>;
  };
  app: {
    getInfo(): Promise<{ version: string; platform: 'darwin' | 'win32' }>;
  };
}

/** window.rsa in a widget window. Scoped by the main process to that window's own widget. */
export interface WidgetApi {
  get(): Promise<{ definition: WidgetDefinition; alwaysOnTop: boolean }>;
  refresh(): Promise<void>;
  onData(cb: (s: Section<Kpi>) => void): Unsubscribe;
  /** Native menu built by the main process: Keep on top, Refresh, Open RSA-max, Close (F4 plan). */
  openMenu(): Promise<void>;
  openMainWindow(): Promise<void>;
  onHighlight(cb: () => void): Unsubscribe;
}
```

Theme changes reach renderers through CSS `prefers-color-scheme`, so no IPC is needed for them.

## 4. Startup sequence (signed in)

1. Acquire the single-instance lock and show the splash window.
2. `AuthProvider.restoreSession()`.
3. If that returns a user: create the main window (hidden), load the dashboard, and show it when its first render is ready, then close the splash. Restore that user's widgets in parallel.
4. If it returns null: show the main window on the sign-in screen and close the splash.

M3 is measured from process start to the dashboard's first render with data (step 3).

## 5. Storage locations

| Data | Location | Protection |
|---|---|---|
| Session (verified identity and expiry; no Google tokens) | `userData/session.bin` | `safeStorage` encryption; never written if encryption is unavailable (F2-R10) |
| Window bounds, settings | `userData/settings.json` | None needed: no secrets |
| Widgets | `userData/widgets-<hash of subject>.json` | None needed: no secrets |
| Logs | `logs` path, rotated | Redacted |

## 6. Open architecture questions

Tracked in each spec, collected here for convenience:

- Persistence and schema-validation libraries: these are dependencies to approve at gate 2.
- Whether one shared renderer bundle for all widget windows meets the memory target (M4). If not, consider a lighter widget bundle.
- Whether the main process needs a `utilityProcess` later for heavy data work ([ADR-0002](adr/0002-backend-in-main-process.md) review notes).
