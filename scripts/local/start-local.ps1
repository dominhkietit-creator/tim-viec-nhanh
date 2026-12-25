param(
  [switch]$DryRun,
  [switch]$SkipBuild,
  [switch]$NoFrontend,
  [int]$MySqlPort = 0
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

. (Join-Path $PSScriptRoot "common.ps1")

$repoRoot = Get-RepoRoot
$runtimeDir = Get-NativeRuntimeDir -RepoRoot $repoRoot
$logsDir = Join-Path $runtimeDir "logs"

Write-Host "=== TIM VIEC NHANH - NATIVE LOCAL STARTUP (NO DOCKER) ===" -ForegroundColor Cyan

# 1. Check required tools
$javaCmd = Get-Command java -ErrorAction SilentlyContinue
if (-not $javaCmd) { Write-Error "JDK 21+ (java) is required. Run check-environment.cmd first." }
$mvnCmd = Find-MavenCommand -RepoRoot $repoRoot
if (-not $mvnCmd) { Write-Error "Maven (mvn or backend\mvnw.cmd) is required. Run check-environment.cmd first." }
if (-not $NoFrontend) {
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Write-Error "Node.js is required for frontend." }
  if (-not (Test-Path (Join-Path $repoRoot "frontend\node_modules"))) {
    Write-Error "frontend\node_modules missing. Run: npm --prefix frontend ci"
  }
}

# 2. Load or bootstrap isolated native env (.env.local-native, Git-ignored)
$envMap = Ensure-NativeEnvFile -RepoRoot $repoRoot
$dbHost = if ($envMap["NATIVE_MYSQL_HOST"]) { $envMap["NATIVE_MYSQL_HOST"] } else { "127.0.0.1" }
$dbPort = if ($MySqlPort -gt 0) { $MySqlPort } elseif ($envMap["NATIVE_MYSQL_PORT"]) { [int]$envMap["NATIVE_MYSQL_PORT"] } else { 3306 }
$dbUser = if ($envMap["DB_USERNAME"]) { $envMap["DB_USERNAME"] } else { "root" }
$dbPass = if ($null -ne $envMap["DB_PASSWORD"]) { $envMap["DB_PASSWORD"] } else { "" }
$dbPrefix = if ($envMap["NATIVE_DB_PREFIX"]) { $envMap["NATIVE_DB_PREFIX"] } else { "tvn_local" }
$fePort = if ($envMap["FRONTEND_PORT"]) { [int]$envMap["FRONTEND_PORT"] } else { 3000 }

if ($dbPrefix -eq "tvn") {
  Write-Error "Refusing to use NATIVE_DB_PREFIX=tvn to protect Docker Shared DB naming. Use tvn_local."
}

$jwtSecret = $envMap["JWT_SECRET"]
$internalToken = $envMap["INTERNAL_API_TOKEN"]
if (-not $jwtSecret -or $jwtSecret.Length -lt 32) {
  Write-Error "JWT_SECRET in .env.local-native must be at least 32 characters (never bypass JWT validation)."
}

# 3. Check MySQL reachability
$mysqlUp = Test-PortInUse -Port $dbPort -HostAddress $dbHost
if (-not $mysqlUp -and -not $DryRun) {
  Write-Error "Local MySQL is not listening on ${dbHost}:${dbPort}. Start your local MySQL server (e.g. Laragon/MySQL service) and retry."
}

# 4. Dependency-ordered service definitions
$services = @(
  @{ Name = "auth-user-service";       Port = 8081; Db = "${dbPrefix}_user_db"; Module = "auth-user-service" },
  @{ Name = "subscription-service";    Port = 8085; Db = "${dbPrefix}_sub_db";  Module = "subscription-service" },
  @{ Name = "cv-service";              Port = 8082; Db = "${dbPrefix}_cv_db";   Module = "cv-service" },
  @{ Name = "job-recruitment-service"; Port = 8083; Db = "${dbPrefix}_job_db";  Module = "job-recruitment-service" },
  @{ Name = "ai-service";              Port = 8084; Db = "${dbPrefix}_ai_db";   Module = "ai-service" }
)

# 5. Port conflict preflight
$conflicts = @()
foreach ($svc in $services) {
  if (Test-PortInUse -Port $svc.Port) { $conflicts += "$($svc.Name):$($svc.Port)" }
}
if (-not $NoFrontend -and (Test-PortInUse -Port $fePort)) {
  $conflicts += "frontend:$fePort"
}

if ($DryRun) {
  Write-Host "[DRY-RUN] No processes will be started and no databases will be modified." -ForegroundColor Yellow
  Write-Host "  MySQL target : ${dbHost}:${dbPort} (listening=$mysqlUp, prefix=${dbPrefix}_*_db)"
  Write-Host "  JWT_SECRET   : configured (len=$($jwtSecret.Length))"
  Write-Host "  GEMINI_API_KEY: $(if ($envMap['GEMINI_API_KEY']) { 'configured' } else { 'empty (optional; non-Gemini features work normally)' })"
  Write-Host "  Startup order: auth-user-service(8081) -> subscription-service(8085) -> cv-service(8082) -> job-recruitment-service(8083) -> ai-service(8084)$(if (-not $NoFrontend) { " -> frontend($fePort)" })"
  if ($conflicts.Count -gt 0) {
    Write-Host "  Port conflicts detected: $($conflicts -join ', ')" -ForegroundColor Yellow
  } else {
    Write-Host "  Port conflicts: none" -ForegroundColor Green
  }
  exit 0
}

if ($conflicts.Count -gt 0) {
  Write-Error "Port conflict(s) detected: $($conflicts -join ', '). Stop conflicting services (or Docker Shared) before running start-local.cmd."
}

# 6. Build backend JARs if needed
$needBuild = $false
if (-not $SkipBuild) {
  foreach ($svc in $services) {
    $targetDir = Join-Path $repoRoot "backend\$($svc.Module)\target"
    $jar = Get-ChildItem -Path $targetDir -Filter "*.jar" -ErrorAction SilentlyContinue |
      Where-Object { $_.Name -notlike "*original*" -and $_.Name -notlike "*sources*" } |
      Select-Object -First 1
    if (-not $jar) { $needBuild = $true; break }
  }
}
if ($needBuild) {
  Write-Host "Building backend JARs via Maven (-DskipTests package)..." -ForegroundColor Cyan
  Push-Location (Join-Path $repoRoot "backend")
  try {
    & $mvnCmd -DskipTests package
    if ($LASTEXITCODE -ne 0) { throw "Maven build failed with exit code $LASTEXITCODE" }
  } finally {
    Pop-Location
  }
}

# 7. Launch Spring Boot services in dependency order
$pids = New-Object System.Collections.Generic.List[object]
$commonEnv = @{
  "DB_USERNAME"              = $dbUser
  "DB_PASSWORD"              = $dbPass
  "JWT_SECRET"               = $jwtSecret
  "INTERNAL_API_TOKEN"       = $internalToken
  "PAYMENT_SANDBOX_SECRET"   = $envMap["PAYMENT_SANDBOX_SECRET"]
  "IMAGE_STORAGE_PATH"       = $envMap["IMAGE_STORAGE_PATH"]
  "AUTH_USER_SERVICE_URL"    = "http://127.0.0.1:8081"
  "CV_SERVICE_URL"           = "http://127.0.0.1:8082"
  "JOB_SERVICE_URL"          = "http://127.0.0.1:8083"
  "AI_SERVICE_URL"           = "http://127.0.0.1:8084"
  "SUBSCRIPTION_SERVICE_URL" = "http://127.0.0.1:8085"
  "TVN_MATCHING_V2_ENABLED"  = $(if ($envMap["TVN_MATCHING_V2_ENABLED"]) { $envMap["TVN_MATCHING_V2_ENABLED"] } else { "true" })
  "GEMINI_API_KEY"           = $(if ($envMap["GEMINI_API_KEY"]) { $envMap["GEMINI_API_KEY"] } else { "" })
  "OFFERS_MAIL_HOST"         = $(if ($envMap["OFFERS_MAIL_HOST"]) { $envMap["OFFERS_MAIL_HOST"] } else { "127.0.0.1" })
  "OFFERS_MAIL_PORT"         = $(if ($envMap["OFFERS_MAIL_PORT"]) { $envMap["OFFERS_MAIL_PORT"] } else { "1025" })
  "PAYMENT_RETURN_BASE_URL"  = "http://localhost:${fePort}/pricing/result"
}

foreach ($svc in $services) {
  $targetDir = Join-Path $repoRoot "backend\$($svc.Module)\target"
  $jar = Get-ChildItem -Path $targetDir -Filter "*.jar" -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notlike "*original*" -and $_.Name -notlike "*sources*" } |
    Select-Object -First 1
  if (-not $jar) {
    Write-Error "Missing JAR for $($svc.Name) in $targetDir. Run without -SkipBuild."
  }

  $dbUrl = "jdbc:mysql://${dbHost}:${dbPort}/$($svc.Db)?createDatabaseIfNotExist=true&useUnicode=true&characterEncoding=UTF-8&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
  $outLog = Join-Path $logsDir "$($svc.Name).out.log"
  $errLog = Join-Path $logsDir "$($svc.Name).err.log"

  foreach ($k in $commonEnv.Keys) {
    Set-Item -Path "Env:$k" -Value $commonEnv[$k]
  }
  $env:SERVER_PORT = "$($svc.Port)"
  $env:DB_URL = $dbUrl

  Write-Host "Starting $($svc.Name) on 127.0.0.1:$($svc.Port) (DB=$($svc.Db))..."
  $proc = Start-Process -FilePath $javaCmd.Source `
    -ArgumentList "-Xms128m", "-Xmx384m", "-jar", $jar.FullName, "--server.address=127.0.0.1", "--server.port=$($svc.Port)" `
    -WorkingDirectory $repoRoot `
    -RedirectStandardOutput $outLog `
    -RedirectStandardError $errLog `
    -WindowStyle Hidden `
    -PassThru

  $pids.Add([PSCustomObject]@{
    Service      = $svc.Name
    Port         = $svc.Port
    Pid          = $proc.Id
    ProcessName  = $proc.ProcessName
    StartTimeUtc = $proc.StartTime.ToUniversalTime().ToString("o")
    LogOut       = $outLog
    LogErr       = $errLog
  })
  Save-PidRegistry -RepoRoot $repoRoot -Entries $pids.ToArray()

  # Wait for /actuator/health (up to 60s)
  $healthy = $false
  for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Seconds 2
    if ($proc.HasExited) {
      Write-Warning "$($svc.Name) exited prematurely (code=$($proc.ExitCode)). Check $errLog"
      break
    }
    try {
      $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$($svc.Port)/actuator/health" -TimeoutSec 2 -UseBasicParsing -ErrorAction Stop
      if ($resp.StatusCode -eq 200) { $healthy = $true; break }
    } catch {}
  }
  if ($healthy) {
    Write-Host "  [HEALTHY] $($svc.Name) (PID $($proc.Id))" -ForegroundColor Green
  } else {
    Write-Warning "  [TIMEOUT/UNHEALTHY] $($svc.Name) (PID $($proc.Id)). Inspect $outLog and $errLog"
  }
}

# 8. Optional Frontend startup
if (-not $NoFrontend) {
  $feOut = Join-Path $logsDir "frontend.out.log"
  $feErr = Join-Path $logsDir "frontend.err.log"
  Write-Host "Starting frontend on http://127.0.0.1:$fePort..."
  $feProc = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c", "npx next dev -H 127.0.0.1 -p $fePort" `
    -WorkingDirectory (Join-Path $repoRoot "frontend") `
    -RedirectStandardOutput $feOut `
    -RedirectStandardError $feErr `
    -WindowStyle Hidden `
    -PassThru

  $pids.Add([PSCustomObject]@{
    Service      = "frontend"
    Port         = $fePort
    Pid          = $feProc.Id
    ProcessName  = $feProc.ProcessName
    StartTimeUtc = $feProc.StartTime.ToUniversalTime().ToString("o")
    LogOut       = $feOut
    LogErr       = $feErr
  })
  Save-PidRegistry -RepoRoot $repoRoot -Entries $pids.ToArray()
}

Write-Host ""
Write-Host "Native startup sequence finished. Logs: $logsDir" -ForegroundColor Green
Write-Host "Stop safely anytime using: stop-local.cmd"
