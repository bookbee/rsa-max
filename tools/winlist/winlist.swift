// Prints on-screen windows front to back as JSON, as macOS's window server sees them.
// Reads window number, owner PID, layer and bounds only, which needs no screen-recording permission.
// Output: {"platform":"darwin","windows":[{"z":0,"id":123,"pid":456,"layer":0,"bounds":{"X":..,"Y":..,"Width":..,"Height":..}}]}
// Bounds are in points with the origin at the top-left of the primary display, as Electron's are.
import CoreGraphics
import Foundation

let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
let list = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] ?? []
var windows: [[String: Any]] = []
for (z, w) in list.enumerated() {
  windows.append([
    "z": z,
    "id": w[kCGWindowNumber as String] as? Int ?? 0,
    "pid": w[kCGWindowOwnerPID as String] as? Int ?? -1,
    "layer": w[kCGWindowLayer as String] as? Int ?? 0,
    "bounds": w[kCGWindowBounds as String] as? [String: Double] ?? [:],
  ])
}
let data = try JSONSerialization.data(withJSONObject: ["platform": "darwin", "windows": windows])
print(String(data: data, encoding: .utf8)!)
