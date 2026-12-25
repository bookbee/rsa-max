# Widget-window spike: automated results

Run 2026-12-25T12:57:42.637Z with Electron 45.8.2 on darwin arm64. Window positions and stacking were read from macOS's window server (CGWindowList), not only from Electron.

## Displays

| Display | Primary | Internal | Bounds (points) | Work area | Scale |
|---|---|---|---|---|---|
| 1 | Yes | Yes | 1800×1169 at 0,0 | 1800×1130 at 0,39 | 2× |
| 3 | No | No | 1920×1080 at 1800,43 | 1920×1050 at 1800,73 | 1× |

## Checks

| ID | Requirement | Check | Result |
|---|---|---|---|
| W1 | F4-R7 | Keep on top: widget stays above a focused, overlapping normal window | Pass |
| W2 | F4-R7 | Keep on top off: the focused normal window can cover the widget | Pass |
| W3 | F4-R5 | Mixed scaling: a widget is 220x120 points on both the 2x and the 1x display | Pass |
| W4 | F4-R5 | Mixed scaling: moving a widget between displays keeps it 220x120 points | Pass |
| W8 | F4-R9 | Observation: a widget created straddling the two displays stays where it was put | Observed (see details) |
| W5 | F4-R21 | Hide all removes every widget from screen; Show all brings them back in place | Pass |
| W6 | F1-R11 | Dock icon stays visible with widgets on all Spaces | Pass |
| W7 | F4-R10 | Observation: a window created off-screen without correction | Observed (see details) |
| R1 | F4-R14 | Invalid and newer-schema entries are skipped, valid ones load | Pass |
| R2 | F4-R9 / M2 | Restart restores every widget at the same position and size (±2 px), on both displays and at a display edge | Pass |
| R3 | F4-R9 | Restart restores each widget's keep-on-top state | Pass |
| R4 | F4-R10 | A widget saved on a now-disconnected display is restored fully on a connected display at its saved size | Pass |
| R5 | F4-R10 | A widget saved hanging mostly off-screen is restored fully on screen | Pass |

Details for each check are in `auto.json`.
