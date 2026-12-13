# 以「正常显示」的方式启动一个可见的 Edge 窗口。
# 为什么不用 node 的 spawn：DSH host 进程自身可能带着 SW_HIDE 的 STARTUPINFO，
# 子进程会继承它，导致 Chromium 建出来的第一个窗口是隐藏的（IsWindowVisible=false），
# 用户看不到也点不到。Start-Process -WindowStyle Normal 会强制 SW_SHOWNORMAL。
param(
  [int]$Port,
  [string]$Profile,
  [string]$Url = 'https://www.doubao.com/chat/',
  [string]$Pos = '120,80'
)

$ErrorActionPreference = 'Stop'

$exe = $null
foreach ($p in @(
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe')) {
  if (Test-Path $p) { $exe = $p; break }
}
if (-not $exe) { Write-Output 'no-edge'; exit 1 }

$argList = @(
  "--remote-debugging-port=$Port"
  "--user-data-dir=$Profile"
  '--no-first-run'
  '--no-default-browser-check'
  '--window-size=1280,900'
  "--window-position=$Pos"
  '--hide-crash-restore-bubble'
  '--disable-session-crashed-bubble'
  $Url
)

$proc = Start-Process -FilePath $exe -ArgumentList $argList -WindowStyle Normal -PassThru
Write-Output ("launched:{0}" -f $proc.Id)
