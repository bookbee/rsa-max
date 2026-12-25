# Prints visible top-level windows front to back as JSON, as the Windows window manager sees them.
# Output: {"platform":"win32","dpiAware":true,"windows":[{"z":0,"id":"<HWND>","pid":1,"minimized":false,
#          "topmost":false,"toolWindow":false,"dpi":96,"bounds":{"X":0,"Y":0,"Width":0,"Height":0}}]}
# Bounds are physical pixels (visible frame, from DWM). The test helper converts them to Electron's
# coordinates with screen.screenToDipRect. Windows that are cloaked (other virtual desktops) are skipped.
# NOT YET RUN: written on macOS; first run is pending a Windows machine or CI runner (F0-T11).
$ErrorActionPreference = 'Stop'

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public static class RsaWinList {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left, Top, Right, Bottom; }
  public delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);

  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr lParam);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")] static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int index);
  [DllImport("user32.dll")] static extern uint GetDpiForWindow(IntPtr hWnd);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hWnd, int attribute, out RECT value, int size);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hWnd, int attribute, out int value, int size);

  const int GWL_EXSTYLE = -20;
  const long WS_EX_TOPMOST = 0x8;
  const long WS_EX_TOOLWINDOW = 0x80;
  const int DWMWA_EXTENDED_FRAME_BOUNDS = 9;
  const int DWMWA_CLOAKED = 14;

  public static string List() {
    // Per-monitor DPI awareness v2, so coordinates are real pixels rather than scaled guesses.
    bool dpiAware = SetProcessDpiAwarenessContext(new IntPtr(-4));
    var json = new StringBuilder();
    json.Append("{\"platform\":\"win32\",\"dpiAware\":").Append(dpiAware ? "true" : "false").Append(",\"windows\":[");
    int z = 0;
    EnumWindows((hWnd, lParam) => {
      if (!IsWindowVisible(hWnd)) return true;
      int cloaked;
      if (DwmGetWindowAttribute(hWnd, DWMWA_CLOAKED, out cloaked, 4) == 0 && cloaked != 0) return true;
      RECT r;
      if (DwmGetWindowAttribute(hWnd, DWMWA_EXTENDED_FRAME_BOUNDS, out r, Marshal.SizeOf(typeof(RECT))) != 0) {
        GetWindowRect(hWnd, out r);
      }
      uint pid;
      GetWindowThreadProcessId(hWnd, out pid);
      long ex = GetWindowLongPtr(hWnd, GWL_EXSTYLE).ToInt64();
      if (z > 0) json.Append(',');
      json.Append("{\"z\":").Append(z)
        .Append(",\"id\":\"").Append(hWnd.ToInt64()).Append('"')
        .Append(",\"pid\":").Append(pid)
        .Append(",\"minimized\":").Append(IsIconic(hWnd) ? "true" : "false")
        .Append(",\"topmost\":").Append((ex & WS_EX_TOPMOST) != 0 ? "true" : "false")
        .Append(",\"toolWindow\":").Append((ex & WS_EX_TOOLWINDOW) != 0 ? "true" : "false")
        .Append(",\"dpi\":").Append(GetDpiForWindow(hWnd))
        .Append(",\"bounds\":{\"X\":").Append(r.Left).Append(",\"Y\":").Append(r.Top)
        .Append(",\"Width\":").Append(r.Right - r.Left).Append(",\"Height\":").Append(r.Bottom - r.Top).Append("}}");
      z++;
      return true;
    }, IntPtr.Zero);
    return json.Append("]}").ToString();
  }
}
'@

[RsaWinList]::List()
