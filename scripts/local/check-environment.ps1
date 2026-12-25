param(
  [int]$MySqlPort = 3306,
  [int]$FrontendPort = 3000
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "common.ps1")

$repoRoot = Get-RepoRoot
$results = New-Object System.Collections.Generic.List[object]

function Add-Check {
  param([string]$Category, [string]$Item, [string]$Status, [string]$Detail)
  $results.Add([PSCustomObject]@{
    Category = $Category
    Item     = $Item
    Status   = $Status
    Detail   = $Detail
  })
}

Write-Host "=== TIM VIEC NHANH - NATIVE ENVIRONMENT CHECK ===" -ForegroundColor Cyan
Write-Host "Repo: $repoRoot"
Write-Host ""

# 1. Java / JDK
$javaCmd = Get-Command java -ErrorAction SilentlyContinue
if ($javaCmd) {
  $javaVerLine = (& cmd /c "java -version 2>&1" | Select-Object -First 1) -as [string]
  if ($javaVerLine -match '"(\d+)') {
    $major = [int]$Matches[1]
    if ($major -ge 21) {
      Add-Check "Backend" "JDK 21+" "PASS" "$javaVerLine"
    } else {
      Add-Check "Backend" "JDK 21+" "FAIL" "Found Java $major ($javaVerLine); JDK 21+ required"
    }
  } else {
    Add-Check "Backend" "JDK 21+" "WARN" "$javaVerLine"
  }
} else {
  Add-Check "Backend" "JDK 21+" "FAIL" "java not found in PATH"
}

# 2. Maven
$mvnCmd = Find-MavenCommand -RepoRoot $repoRoot
if ($mvnCmd) {
  $mvnVer = (& cmd /c "`"$mvnCmd`" -v 2>&1" | Select-Object -First 1) -as [string]
  Add-Check "Backend" "Maven" "PASS" "$mvnVer"
} else {
  Add-Check "Backend" "Maven" "FAIL" "Neither backend\mvnw.cmd nor mvn in PATH"
}

# 3. Node.js & npm
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($nodeCmd) {
  $nodeVer = (& node -v 2>&1) -as [string]
  if ($nodeVer -match '^v(\d+)') {
    $nMajor = [int]$Matches[1]
    $st = if ($nMajor -ge 20) { "PASS" } else { "WARN" }
    Add-Check "Frontend" "Node.js 20+" $st "$nodeVer"
  } else {
    Add-Check "Frontend" "Node.js 20+" "WARN" "$nodeVer"
  }
} else {
  Add-Check "Frontend" "Node.js 20+" "FAIL" "node not found in PATH"
}

$npmCmd = Get-Command npm -ErrorAction SilentlyContinue
if ($npmCmd) {
  $npmVer = (& cmd /c "npm -v 2>&1" | Select-Object -First 1) -as [string]
  Add-Check "Frontend" "npm" "PASS" "v$npmVer"
} else {
  Add-Check "Frontend" "npm" "FAIL" "npm not found in PATH"
}

$feModules = Test-Path (Join-Path $repoRoot "frontend\node_modules")
Add-Check "Frontend" "frontend/node_modules" $(if ($feModules) { "PASS" } else { "WARN" }) $(if ($feModules) { "Installed" } else { "Run 'npm --prefix frontend ci' before starting" })

# 4. MySQL (client + port reachability)
$mysqlCmd = Get-Command mysql -ErrorAction SilentlyContinue
Add-Check "Database" "MySQL CLI" $(if ($mysqlCmd) { "PASS" } else { "WARN" }) $(if ($mysqlCmd) { $mysqlCmd.Source } else { "mysql CLI not in PATH (optional if MySQL server already running)" })

$mysqlReachable = Test-PortInUse -Port $MySqlPort
Add-Check "Database" "MySQL 127.0.0.1:$MySqlPort" $(if ($mysqlReachable) { "PASS" } else { "WARN" }) $(if ($mysqlReachable) { "Listening on port $MySqlPort" } else { "No local MySQL listening on port $MySqlPort (start local MySQL before start-local.cmd)" })

# 5. Python (optional for Local Voice Whisper/Piper)
$pyCmd = Get-Command python -ErrorAction SilentlyContinue
if ($pyCmd) {
  $pyVer = (& python --version 2>&1) -as [string]
  Add-Check "Optional AI" "Python 3" "PASS" "$pyVer (optional for Local Voice)"
} else {
  Add-Check "Optional AI" "Python 3" "INFO" "Not installed (only needed if TVN_LOCAL_VOICE_ENABLED=true)"
}

# 6. Service Port Conflicts
$servicePorts = @(
  @{ Name = "frontend"; Port = $FrontendPort },
  @{ Name = "auth-user-service"; Port = 8081 },
  @{ Name = "cv-service"; Port = 8082 },
  @{ Name = "job-recruitment-service"; Port = 8083 },
  @{ Name = "ai-service"; Port = 8084 },
  @{ Name = "subscription-service"; Port = 8085 }
)
foreach ($sp in $servicePorts) {
  $busy = Test-PortInUse -Port $sp.Port
  Add-Check "Ports" "$($sp.Name) (:$($sp.Port))" $(if ($busy) { "BUSY" } else { "FREE" }) $(if ($busy) { "Port $($sp.Port) is already in use (e.g. Docker Shared or another app)" } else { "Available" })
}

# 7. Host RAM & Disk
$os = Get-CimInstance Win32_OperatingSystem
$freeRamGb = [math]::Round($os.FreePhysicalMemory / 1MB, 2)
$totalRamGb = [math]::Round($os.TotalVisibleMemorySize / 1MB, 2)
$ramStatus = if ($freeRamGb -ge 4.0) { "PASS" } elseif ($freeRamGb -ge 2.0) { "WARN" } else { "LOW" }
Add-Check "Resources" "Host Free RAM" $ramStatus "$freeRamGb GB free / $totalRamGb GB total (Full native stack recommends >= 4 GB free; Frontend-only >= 1 GB)"

$driveLetter = (Split-Path -Qualifier $repoRoot).TrimEnd(":")
$drive = Get-PSDrive -Name $driveLetter -ErrorAction SilentlyContinue
if ($drive) {
  $freeDiskGb = [math]::Round($drive.Free / 1GB, 2)
  Add-Check "Resources" "Disk ${driveLetter}:" $(if ($freeDiskGb -ge 5) { "PASS" } else { "WARN" }) "$freeDiskGb GB free"
}

$results | Format-Table -AutoSize

$failCount = @($results | Where-Object { $_.Status -eq "FAIL" }).Count
$busyCount = @($results | Where-Object { $_.Status -eq "BUSY" }).Count

Write-Host ""
if ($failCount -gt 0) {
  Write-Host "RESULT: MISSING REQUIRED PREREQUISITES ($failCount FAIL)." -ForegroundColor Red
  exit 1
}
if ($busyCount -gt 0) {
  Write-Host "RESULT: PREREQUISITES OK, BUT $busyCount PORT(S) ARE BUSY." -ForegroundColor Yellow
  Write-Host "Tip: Stop Docker Shared before start-local.cmd, or run 'start-frontend.cmd -Port 3001 -BackendUrl http://localhost:3000' for Frontend-only mode."
  exit 0
}
Write-Host "RESULT: ENVIRONMENT READY FOR NATIVE DEVELOPMENT." -ForegroundColor Green
exit 0
