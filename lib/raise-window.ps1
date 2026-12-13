# 把指定 CDP 端口的 Edge 窗口提到最前（用于「重新登录 / 人工校验」时让用户看得见、点得到）
# 用法: powershell -NoProfile -ExecutionPolicy Bypass -File raise-window.ps1 -Port 9335
param([int]$Port = 9335)

$ErrorActionPreference = 'SilentlyContinue'

Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class DshRaise {
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc f, IntPtr l);
  public delegate bool EnumWindowsProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
}
"@

# 1) 找出带该调试端口的 msedge 主进程 PID
$pids = @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" |
  Where-Object { $_.CommandLine -match "--remote-debugging-port=$Port\b" } |
  ForEach-Object { [uint32]$_.ProcessId })

if ($pids.Count -eq 0) { Write-Output "no-browser:$Port"; exit 0 }

# 2) 找到属于这些进程的、有标题的可见窗口
$script:hwnd = [IntPtr]::Zero
$script:title = ''
[DshRaise]::EnumWindows({
    param($h, $l)
    if ([DshRaise]::IsWindowVisible($h)) {
      $p = 0
      [void][DshRaise]::GetWindowThreadProcessId($h, [ref]$p)
      if ($pids -contains [uint32]$p) {
        $sb = New-Object System.Text.StringBuilder 512
        [void][DshRaise]::GetWindowTextW($h, $sb, 512)
        $t = $sb.ToString()
        if ($t.Length -gt 0) { $script:hwnd = $h; $script:title = $t; return $false }
      }
    }
    return $true
  }, [IntPtr]::Zero) | Out-Null

if ($script:hwnd -eq [IntPtr]::Zero) { Write-Output "no-window:$Port"; exit 0 }

# 3) 还原并置顶（HWND_TOPMOST 后再撤成 NOTOPMOST，这样它浮到最上层但不长期霸占置顶）
$SW_RESTORE = 9
# SWP_NOSIZE(1)|SWP_NOMOVE(2)|SWP_NOACTIVATE(0x10)
[void][DshRaise]::ShowWindow($script:hwnd, $SW_RESTORE)
[void][DshRaise]::SetWindowPos($script:hwnd, [IntPtr](-1), 0, 0, 0, 0, 0x13)
Start-Sleep -Milliseconds 300
[void][DshRaise]::SetWindowPos($script:hwnd, [IntPtr](-2), 0, 0, 0, 0, 0x13)

Write-Output ("raised:{0}:{1}" -f $Port, $script:title)
