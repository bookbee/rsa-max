# Spike: widget window behaviour (F4)

Throwaway prototype for gate 2. **Not application code.** Findings are in [docs/spikes/widget-windows.md](../../docs/spikes/widget-windows.md).

It has no dependencies of its own: it runs the Electron 45.8.2 binary installed by [../m4-memory](../m4-memory) (run `npm install` there first). The automated checks also need Swift (Xcode command line tools) for `tools/winlist.swift`, which reads window positions and stacking order from macOS's window server.

## Run it

```sh
cd spikes/widget-windows
npm test           # unit tests: placement and widget store rules (no Electron needed)
npm run auto       # automated checks on real windows; writes results/auto.md and auto.json (macOS)
npm run manual     # instrumented app for the hands-on checklist below; logs to results/manual-log.jsonl
SPIKE_MODE=probe-straddle ../m4-memory/node_modules/.bin/electron .   # writes results/straddle-probe.json
```

`npm run auto` opens and closes windows on screen for about 30 seconds. Don't click them while it runs.

## Hands-on checklist (for the team)

Run `npm run manual`. Every action is logged to `results/manual-log.jsonl`; note what you **see** for the items marked 👀. Record the date, macOS version, display setup and the result of each item.

| # | Check | Expected | Spec |
|---|---|---|---|
| 1 | Drag a tile (method A) out of the window onto the built-in screen | Widget appears at the drop point | F4-R20 |
| 2 | Same, onto an external display | Widget appears at the drop point | F4-R20 |
| 3 | Start a drag, press Esc while holding, release outside | Nothing pinned (`pointer-cancelled-esc` in the log) | F4-R20 |
| 4 | Method B: drag a tile onto the desktop | Compare the drop point with the cursor; check Finder creates no clipping file | F4-R20 |
| 5 | Pin an already pinned KPI | No duplicate; the existing widget flashes | F4-R3 |
| 6 | Drag a widget between displays; resize it to its limits | Stays 220×120 when moved; stops at 160×90 and 480×320 | F4-R5 |
| 7 👀 | Right-click the widget body; click ⋯ | Context menu appears in both cases (log shows `contextmenu`) | F4-R6–R8 |
| 8 👀 | Double-click the widget body; double-click the number | Main window opens; the widget does not zoom or resize | F4-R18 |
| 9 👀 | Untick Keep on top, click a Finder window over the widget; tick it again | Finder covers it when off; widget stays above when on | F4-R7 |
| 10 👀 | Switch Space; make an app full screen; Show Desktop; Mission Control | Visible on every Space; not over full-screen apps; note Show Desktop and Mission Control behaviour | F4-R19 |
| 11 👀 | Dock and Cmd+Tab | One app entry only | F4-R11 |
| 12 | Tray RSA → Hide all widgets, then Show all widgets | All disappear, then return in place | F4-R21 |
| 13 | Tray RSA → Quit, then `npm run manual` again | Widgets return in the same places (`restore` events in the log) | F4-R9 |
| 14 👀 | Switch the system between light and dark | Widgets and dashboard follow | F4-R12 |
| 15 👀 | Windows: repeat 1–13 on a Windows 11 PC with two displays at different scaling | Same results; note any differences | All |

To start fresh, delete `results/manual-store.json` and `results/manual-log.jsonl`.
