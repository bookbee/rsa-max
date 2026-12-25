# Spike report: M4 memory with widget windows

- Date: 2026-12-25
- Gate: 2 (Plan), input to F4 planning
- Code and raw data: [spikes/m4-memory/](../../spikes/m4-memory/) ([summary](../../spikes/m4-memory/results/summary.md), [medians, min and max](../../spikes/m4-memory/results/results.json); the 15 raw runs are in git history at commit `4403803`)
- Related: [PRODUCT.md M4](../PRODUCT.md#5-measures-of-success), [ADR-0008](../adr/0008-versioned-widget-definition.md) review note 1, F4-R13

## Question

Can RSA-max stay under 600 MB with the main window and 5 widget windows open, given that each widget is its own window and so its own renderer process?

## Method

A throwaway Electron app opens a dashboard-like main window and N frameless, always-on-top widget windows. Each window loads a production React 19 bundle that re-renders every 5 s, and uses the security settings the real app requires. 60 s after the last window opens, it records three totals over all app processes:

- **Working set:** the sum of `workingSetSize` from `app.getAppMetrics()`. This is the M4 definition agreed on 2026-12-25.
- **Footprint:** the sum of macOS `phys_footprint` from the `footprint` tool. This is what Activity Monitor shows as "Memory".
- `ps` RSS, as a cross-check on the working set. It matched within 1%.

Each scenario ran 3 times. A run is rejected if any window is lost during it.

**Environment:** Apple M1 Pro with 16 GB, macOS 26.6 (Darwin 25.6.0), Electron 45.8.2 (Chrome 156), unpackaged.

**Not tested:** Windows; the 8 GB M1/M2 MacBook Air reference machine; a packaged build. These results are therefore **indicative, macOS only**.

## Results (medians, MB)

| Scenario | Windows | Processes | Working set | Footprint |
|---|---|---|---|---|
| S0 Main window only | 1 | 4 | 404 | 138 |
| **S1 Main window + 5 widgets (M4 case)** | 6 | 9 | **846** | **257** |
| S2 Main window + 8 widgets (F4-R13 limit) | 9 | 12 | 1138 | 320 |
| S3 Main window closed + 5 widgets | 5 | 8 | 739 | 193 |
| S4 Main window + 5 plain-JS widgets | 6 | 9 | 829 | 249 |

Each extra widget costs about **97 MB of working set but only about 21 MB of footprint**: (S2 − S1) / 3.

## Findings

1. **Under the agreed definition (working set), M4 fails:** 846 MB against a 600 MB target. Even 2 widgets reach about 585 MB.
2. **Working set overstates the real cost by about 3 times.** Every Chromium process maps the same shared Electron framework pages, and the working set counts them once per process. Summing across 9 processes counts them 9 times. The main window alone shows 404 MB of working set against 138 MB of footprint.
3. **Under footprint, M4 passes with a wide margin:** 257 MB with 5 widgets, and 320 MB at the 8-widget limit. Footprint counts each process's private memory once, which is what the user actually pays and what Activity Monitor shows.
4. **React is not the cost.** Plain-JS widgets save only about 2 MB of footprint each (S4 compared with S1). The cost is the process per window, which is inherent to ADR-0008. Keep React in widgets, so there is one renderer codebase.
5. **Closing the main window saves about 64 MB of footprint** (S3 compared with S1). This supports F1-R11: widgets running with the main window closed is the lightest state.
6. **One GPU outlier was seen.** In a first batch of S1 runs, which was discarded because a different run in that batch lost a window, one valid run showed the GPU process at 364 MB footprint (547 MB total). It did not recur in the other 17 runs. It may be a temporary compositor allocation. F4's tests should include a longer soak run that watches the GPU process.

## Recommendation

- **Change how M4 is measured, not the target or the design.** *(Approved 2026-12-25; PRODUCT.md M4 updated.)* M4 should be the total *private* memory of all app processes: `phys_footprint` on macOS (Activity Monitor "Memory") and the private working set on Windows (Task Manager "Memory"; `privateBytes` in `app.getAppMetrics()`). Keep the 600 MB target.
- **Keep the 8-widget limit (F4-R13).** It measured 320 MB on this machine, leaving about 280 MB of headroom. Revisit it after the Windows measurement.
- **Keep ADR-0008 as written**: one generic widget window type, one window per widget, React renderer.
- **Still to do before M4 can be marked met:** repeat the spike on the Windows reference laptop and on an 8 GB M1/M2 Air, and add a 30-minute soak run (GPU outlier, leaks).
