// Prints on-screen windows front to back as JSON, as macOS's window server sees them.
// Reads owner PID, layer and bounds only, which needs no screen-recording permission.
import CoreGraphics
import Foundation

let options: CGWindowListOption = [.optionOnScreenOnly, .excludeDesktopElements]
let list = CGWindowListCopyWindowInfo(options, kCGNullWindowID) as? [[String: Any]] ?? []
var out: [[String: Any]] = []
for (z, w) in list.enumerated() {
  out.append([
    "z": z,
    "number": w[kCGWindowNumber as String] as? Int ?? 0,
    "pid": w[kCGWindowOwnerPID as String] as? Int ?? -1,
    "layer": w[kCGWindowLayer as String] as? Int ?? 0,
    "bounds": w[kCGWindowBounds as String] as? [String: Double] ?? [:],
  ])
}
let data = try JSONSerialization.data(withJSONObject: out)
print(String(data: data, encoding: .utf8)!)
