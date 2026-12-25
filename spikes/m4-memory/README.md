# Spike: M4 memory with widget windows

Throwaway prototype for gate 2. **Not application code**: nothing here is imported by the app, and it can be deleted once its findings are recorded in [docs/spikes/M4-memory.md](../../docs/spikes/M4-memory.md).

## Question

Can RSA-max stay under 600 MB total memory with 5 widget windows open (measure M4), given that every widget is its own window and so its own renderer process ([ADR-0008](../../docs/adr/0008-versioned-widget-definition.md))?

## What it does

`main.js` opens a dashboard-like main window and N frameless, always-on-top widget windows (220×120), each loading a small production React bundle that re-renders every 5 s. Every window uses the security settings the real app requires (`contextIsolation`, `sandbox`, no `nodeIntegration`, a preload). After the last window opens it waits 60 s (per M4), then records:

- the sum of `workingSetSize` over `app.getAppMetrics()`: the agreed M4 measure;
- the sum of `ps` RSS for the same processes: a cross-check;
- on macOS, `footprint` for the same processes: what Activity Monitor shows as "Memory".

`run.mjs` runs each scenario 3 times and writes `results/summary.md`, `results/results.json` and the raw runs in `results/raw/` (not committed; the raw runs of the recorded measurement are in git history at commit `4403803`).

| Scenario | Purpose |
|---|---|
| S0 | Main window only: baseline |
| S1 | Main window + 5 React widgets: the M4 case |
| S2 | Main window + 8 React widgets: the F4-R13 limit |
| S3 | Main window closed + 5 React widgets (F1-R11) |
| S4 | Main window + 5 plain-JS widgets: does a lighter bundle help? |

## Run it

```sh
cd spikes/m4-memory
npm install            # if the Electron binary is missing: node node_modules/electron/install.js
npm run measure        # about 17 minutes; windows open and close on screen
npm start              # opens the scenario once and prints totals, for poking around
```

Environment variables: `REPEATS` (default 3) and `SETTLE_MS` (default 60000) for `run.mjs`; `SPIKE_WIDGETS`, `SPIKE_BUNDLE` (`react` or `plain`), `SPIKE_CLOSE_MAIN` (`1`) and `SPIKE_SETTLE_MS` for a single run.

## Limits

- Runs unpackaged (`electron .`). A packaged build has the same process model; memory should be close but was not measured.
- The `footprint` cross-check is macOS only. On Windows, compare against Task Manager's "Memory (private working set)".
- Dependencies (spike only, approved 2026-12-25): electron 45.8.2, react and react-dom 19.3.1, esbuild 0.28.2.
