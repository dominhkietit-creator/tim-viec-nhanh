param(
  [int]$Port = 3000,
  [string]$BackendUrl = "",
  [ValidateSet("dev", "start")]
  [string]$Mode = "dev",
  [switch]$DryRun
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "common.ps1")

$repoRoot = Get-RepoRoot
$feDir = Join-Path $repoRoot "frontend"

Write-Host "=== TIM VIEC NHANH - FRONTEND ONLY MODE (NO DOCKER) ===" -ForegroundColor Cyan

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Error "Node.js 20+ is required. Run check-environment.cmd first."
}
if (-not (Test-Path (Join-Path $feDir "node_modules"))) {
  Write-Error "frontend\node_modules is missing. Run: npm --prefix frontend ci"
}

$base = if ($BackendUrl) { $BackendUrl.TrimEnd("/") } elseif ($env:TVN_BACKEND_BASE_URL) { $env:TVN_BACKEND_BASE_URL.TrimEnd("/") } else { "" }

$authUrl = if ($base) { $base } elseif ($env:AUTH_USER_SERVICE_URL) { $env:AUTH_USER_SERVICE_URL } else { "http://127.0.0.1:8081" }
$cvUrl   = if ($base) { $base } elseif ($env:CV_SERVICE_URL)        { $env:CV_SERVICE_URL }        else { "http://127.0.0.1:8082" }
$jobUrl  = if ($base) { $base } elseif ($env:JOB_SERVICE_URL)       { $env:JOB_SERVICE_URL }       else { "http://127.0.0.1:8083" }
$aiUrl   = if ($base) { $base } elseif ($env:AI_SERVICE_URL)        { $env:AI_SERVICE_URL }        else { "http://127.0.0.1:8084" }
$subUrl  = if ($base) { $base } elseif ($env:SUBSCRIPTION_SERVICE_URL) { $env:SUBSCRIPTION_SERVICE_URL } else { "http://127.0.0.1:8085" }

$portBusy = Test-PortInUse -Port $Port
Write-Host "  Bind address : http://127.0.0.1:$Port (localhost only; internal APIs not exposed)"
Write-Host "  Next.js mode : $Mode"
Write-Host "  Backend URLs :"
Write-Host "    AUTH_USER_SERVICE_URL    = $authUrl"
Write-Host "    CV_SERVICE_URL           = $cvUrl"
Write-Host "    JOB_SERVICE_URL          = $jobUrl"
Write-Host "    AI_SERVICE_URL           = $aiUrl"
Write-Host "    SUBSCRIPTION_SERVICE_URL = $subUrl"

if ($DryRun) {
  Write-Host "[DRY-RUN] Port $Port status: $(if ($portBusy) { 'BUSY' } else { 'FREE' }). No server started." -ForegroundColor Yellow
  exit 0
}

if ($portBusy) {
  Write-Error "Port $Port is already in use. Retry with a free port, e.g.: start-frontend.cmd -Port 3001 -BackendUrl http://localhost:3000"
}

$env:AUTH_USER_SERVICE_URL = $authUrl
$env:CV_SERVICE_URL = $cvUrl
$env:JOB_SERVICE_URL = $jobUrl
$env:AI_SERVICE_URL = $aiUrl
$env:SUBSCRIPTION_SERVICE_URL = $subUrl

Push-Location $feDir
try {
  if ($Mode -eq "start") {
    & npx next start -H 127.0.0.1 -p $Port
  } else {
    & npx next dev -H 127.0.0.1 -p $Port
  }
} finally {
  Pop-Location
}
