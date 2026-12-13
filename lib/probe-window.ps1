# 判定某个 CDP 端口的 Edge 是否真有一个「可见且有标题」的窗口
# 输出 visible:<port>:<title>  或  hidden:<port>  或  no-window:<port>
param([int]$Port = 9335)
$ErrorActionPreference = 'SilentlyContinue'

Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;
public class DshProbe {
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc f, IntPtr l);
  public delegate bool EnumWindowsProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
}
"@

$pids = @(Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" |
  Where-Object { $_.CommandLine -match "--remote-debugging-port=$Port\b" } |
  ForEach-Object { [uint32]$_.ProcessId })
if ($pids.Count -eq 0) { Write-Output "no-browser:$Port"; exit 0 }

$script:found = ''
$script:hidden = $false
[DshProbe]::EnumWindows({
    param($h, $l)
    $p = 0
    [void][DshProbe]::GetWindowThreadProcessId($h, [ref]$p)
    if ($pids -contains [uint32]$p) {
      $sb = New-Object System.Text.StringBuilder 512
      [void][DshProbe]::GetWindowTextW($h, $sb, 512)
      $t = $sb.ToString()
      if ($t.Length -gt 0) {
        if ([DshProbe]::IsWindowVisible($h) -and -not [DshProbe]::IsIconic($h)) { $script:found = $t; return $false }
        elseif (-not [DshProbe]::IsWindowVisible($h)) { $script:hidden = $true }
      }
    }
    return $true
  }, [IntPtr]::Zero) | Out-Null

if ($script:found) { Write-Output ("visible:{0}:{1}" -f $Port, $script:found) }
elseif ($script:hidden) { Write-Output ("hidden:{0}" -f $Port) }
else { Write-Output ("no-window:{0}" -f $Port) }
