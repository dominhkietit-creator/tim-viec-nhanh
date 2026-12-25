Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "common.ps1")

$repoRoot = Get-RepoRoot
$entries = Read-PidRegistry -RepoRoot $repoRoot

if (-not $entries -or $entries.Count -eq 0) {
  Write-Host "No native local services are currently recorded in .local\native-runtime\pids.json." -ForegroundColor Yellow
  exit 0
}

Write-Host "=== STOPPING NATIVE LOCAL SERVICES (SAFE PID VERIFICATION) ===" -ForegroundColor Cyan

# Stop in reverse startup order
[array]::Reverse($entries)
$remaining = New-Object System.Collections.Generic.List[object]

foreach ($entry in $entries) {
  $proc = Get-Process -Id $entry.Pid -ErrorAction SilentlyContinue
  if (-not $proc) {
    Write-Host "  [ALREADY STOPPED] $($entry.Service) (PID $($entry.Pid))" -ForegroundColor DarkGray
    continue
  }

  # Safety check: verify process name AND start time so we NEVER kill an unrelated recycled PID
  $nameMatches = ($proc.ProcessName -eq $entry.ProcessName)
  $timeMatches = $false
  try {
    $expectedTime = [DateTime]::Parse($entry.StartTimeUtc).ToUniversalTime()
    $actualTime = $proc.StartTime.ToUniversalTime()
    $timeMatches = ([math]::Abs(($actualTime - $expectedTime).TotalSeconds) -le 3)
  } catch {
    $timeMatches = $false
  }

  if (-not ($nameMatches -and $timeMatches)) {
    Write-Warning "  [SKIPPED - SAFETY] PID $($entry.Pid) no longer matches $($entry.Service) ($($entry.ProcessName)). Not killing unrelated process."
    continue
  }

  try {
    & taskkill /PID $entry.Pid /T /F | Out-Null
    Write-Host "  [STOPPED] $($entry.Service) (PID $($entry.Pid))" -ForegroundColor Green
  } catch {
    Write-Warning "  [FAILED] Could not stop $($entry.Service) (PID $($entry.Pid)): $_"
    $remaining.Add($entry)
  }
}

Save-PidRegistry -RepoRoot $repoRoot -Entries $remaining.ToArray()
Write-Host "Done. Unrelated processes and Docker containers were NOT touched." -ForegroundColor Green
