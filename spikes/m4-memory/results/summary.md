# M4 memory spike: results

Measured 2026-12-25T12:25:04.884Z on Apple M1 Pro, 16 GB, darwin 25.6.0 (arm64), Electron 45.8.2 (Chrome 156.0.8078.159).
Each scenario ran 3 times; memory was read 60 s after the last window opened. Figures are medians in MB. Working set is the agreed M4 measure; footprint is what macOS Activity Monitor reports as Memory.

| Scenario | Processes | Working set (median) | Range | Footprint (median) | Range | Working set under 600 MB? | Footprint under 600 MB? |
|---|---|---|---|---|---|---|---|
| S0 Main window only (baseline) | 4 | 404 | 399–413 | 138 | 103–153 | Yes | Yes |
| S1 Main window + 5 React widgets (the M4 case) | 9 | 846 | 843–878 | 257 | 257–260 | No | Yes |
| S2 Main window + 8 React widgets (F4-R13 limit) | 12 | 1138 | 1129–1142 | 320 | 319–320 | No | Yes |
| S3 Main window closed + 5 React widgets | 8 | 739 | 735–749 | 193 | 192–193 | No | Yes |
| S4 Main window + 5 plain-JS widgets (lighter bundle) | 9 | 829 | 825–830 | 249 | 248–249 | No | Yes |

## By process type (median MB)

| Scenario | Browser | GPU | Tab | Utility |
|---|---|---|---|---|
| S0 | 160 (1) | 83 (1) | 112 (1) | 47 (1) |
| S1 | 152 (1) | 79 (1) | 578 (6) | 43 (1) |
| S2 | 156 (1) | 80 (1) | 860 (9) | 42 (1) |
| S3 | 151 (1) | 76 (1) | 471 (5) | 42 (1) |
| S4 | 152 (1) | 79 (1) | 556 (6) | 42 (1) |
