# Spike report: widget window behaviour

- Date: 2026-12-25
- Gate: 2 (Plan), input to F4 planning
- Code and evidence: [spikes/widget-windows/](../../spikes/widget-windows/) ([automated results](../../spikes/widget-windows/results/auto.md), [hands-on log](../../spikes/widget-windows/results/manual-log.jsonl), [straddle probe](../../spikes/widget-windows/results/straddle-probe.json))
- Related: F4-R3, R5, R7, R9, R10, R11, R14, R19, R20, R21; M2

## Questions

1. Do frameless, always-on-top widget windows behave correctly on a real multi-display desktop: keep on top, mixed scaling, restore after restart, a missing display, hide and show all?
2. Can drag-to-pin (F4-R20) report an accurate drop point, and which method should we use?

## Environment

- MacBook Pro M1 Pro with 16 GB, macOS 26.6, Electron 45.8.2, unpackaged.
- Two displays: built-in Retina (1800×1169 points at 2×, primary) and an external Dell E2422HN (1920×1080 at 1×) to its right.
- macOS "Displays have separate Spaces" was at its default (on).
- **Not tested:** Windows; a packaged build; the 8 GB reference Air (not relevant to window behaviour).

## Method

- **Unit tests (12):** the restore placement rule and the widget store (validation, atomic save, debounced saving), run with `node --test`.
- **Automated checks (13):** a script drives real widget windows in two launches. The first creates and saves them; the second, a fresh launch, restores them. Positions, layers and stacking order are read from macOS's window server (`CGWindowList`) as well as from Electron, so a pass reflects what macOS actually shows.
- **Hands-on session:** the product owner used an instrumented app for about 2 minutes, with every action logged. For each drag-to-pin, the log compares the drop point the page reported with the real cursor position from macOS.

## Results

### Automated (all on macOS)

| ID | Check | Result |
|---|---|---|
| W1 | Keep on top: the widget stays above a focused, overlapping normal window (macOS floating layer 3 against normal layer 0) | Pass |
| W2 | Keep on top off: a focused normal window covers the widget | Pass |
| W3 | Mixed scaling: a widget is 220×120 points on both the 2× and the 1× display | Pass |
| W4 | Mixed scaling: moving a widget between displays keeps it 220×120 | Pass |
| W5 | Hide all removes every widget from screen; Show all restores them in place | Pass |
| W6 | The Dock icon stays visible with widgets set to appear on all Spaces | Pass |
| W7 | Observation: a window created far off-screen is pulled on screen by macOS itself | Observed |
| W8 | Observation: a widget created straddling the two displays is moved fully onto one by macOS | Observed |
| R1 | Restart skips an invalid entry and a newer-schema entry; valid ones load | Pass |
| R2 | Restart restores 4 widgets on both displays and at a display edge, same position and size (0 px difference) | Pass |
| R3 | Restart restores each widget's keep-on-top state | Pass |
| R4 | A widget saved on a now-disconnected display is restored fully on a connected display at its saved size | Pass |
| R5 | A widget saved hanging mostly off-screen is restored fully on screen | Pass |

All 12 unit tests pass.

### Hands-on session (macOS, product owner)

| Check | Evidence from the log | Result |
|---|---|---|
| Drag-to-pin, method A (pointer capture), onto the external display | 3 drops; reported drop point within **1 px** of the real cursor every time | Pass |
| Drop inside the dashboard window | Nothing pinned | Pass |
| Drag-to-pin, method B (HTML5 drag and drop) | 2 drops; reported point off by **89 px vertically** both times | **Fail** |
| Pin an already pinned KPI | No duplicate created | Pass |
| Move widgets | 10 moves logged; saving kept up | Pass |
| Product owner's overall view | "All looks good for now" | Recorded |

**Not covered in the session** (no log entries, so not tested):
- Esc to cancel a drag
- resizing
- right-click and double-click on a widget
- Keep on top against another app's window (W1 covers it against the app's own window)
- Spaces, full-screen apps, Show Desktop and Mission Control
- Hide all and Show all from the tray (W5 covers the window behaviour)
- quit and relaunch from the tray (R2 covers restore)
- dark mode

These are handed to the team with a checklist in the [spike README](../../spikes/widget-windows/README.md#hands-on-checklist-for-the-team). The log also shows 3 unexplained `pointercancel` events, which the team should watch for.

## Findings

1. **The window behaviour F4 needs works on macOS.** Keep on top, mixed scaling, hide and show, restore after restart, and recovery from a missing display all behave as specified. The restore rule (`lib/placement.js`) is correct for the cases tested.
2. **Use pointer capture (method A) for drag-to-pin.** It reports the drop point to within 1 px, it can be cancelled with Esc in our own code, and it never hands data to Finder. HTML5 drag and drop reported the wrong position by 89 px in both drops, and could make Finder create a clipping file if the data type were ever changed.
3. **macOS will not reliably keep a widget straddling two displays.** With the default "Displays have separate Spaces" setting, macOS moves a straddling window onto one display when it is shown (see W8 and the straddle probe), but not always when it is moved. A widget a user leaves straddling would therefore come back somewhere else after a restart, which breaks M2. See the proposal below.
4. **macOS already pulls off-screen windows back on screen** (W7). Windows does not do this, so the app must keep its own restore rule (F4-R10) on both platforms.
5. **Widget windows are created with `maximizable: false` and `fullscreenable: false`.** **Assumption (not verified):** without these, a double-click on a frameless window's drag area may zoom it on macOS, depending on the user's "double-click a window's title bar" setting. The double-click hands-on check is still open.

## Decision (approved 2026-12-25)

**A widget always sits fully on one display.** When a user drops a widget across two displays, the app moves it fully onto the display holding most of it, and saves that position. This matches what macOS does anyway and makes restores exact (M2). On Windows it is a small, consistent rule rather than a platform difference. F4-R5 and F4-R9 were changed and F4-AC23 added. The spike's placement rule (`lib/placement.js`) and unit tests were updated to match, and the instrumented app now applies the rule when a widget is dropped. After the change, all 14 unit tests pass, including new cases for straddling widgets and for applying the rule twice. The automated checks were re-run, but the external display had been disconnected by then, so that run covered one display only (11 checks: all pass except W3, not tested). The committed two-display results are from before the change. The change does not affect them, because every widget in that run sat fully on one display, but **re-run `npm run auto` with two displays connected** to confirm.

## Still to do

- The team's hands-on checklist on macOS (the items not covered above).
- The whole checklist on a Windows 11 PC with two displays at different scaling.
- Repeat the automated checks on Windows. That needs a Windows version of the `winlist` helper, a gate 2 planning item for F4's test approach.
