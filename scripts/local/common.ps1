Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Get-RepoRoot {
  return (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
}

function Get-NativeRuntimeDir {
  param([string]$RepoRoot)
  $dir = Join-Path $RepoRoot ".local\native-runtime"
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  New-Item -ItemType Directory -Force -Path (Join-Path $dir "logs") | Out-Null
  New-Item -ItemType Directory -Force -Path (Join-Path $dir "assets") | Out-Null
  return $dir
}

function Test-PortInUse {
  param(
    [int]$Port,
    [string]$HostAddress = "127.0.0.1"
  )
  $tcp = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
  if ($tcp) { return $true }
  try {
    $client = New-Object System.Net.Sockets.TcpClient
    $async = $client.BeginConnect($HostAddress, $Port, $null, $null)
    $connected = $async.AsyncWaitHandle.WaitOne(250, $false)
    if ($connected -and $client.Connected) {
      $client.EndConnect($async)
      $client.Close()
      return $true
    }
    $client.Close()
  } catch {}
  return $false
}

function New-SecureHexSecret {
  param([int]$ByteLength = 32)
  $bytes = New-Object byte[] $ByteLength
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  return -join ($bytes | ForEach-Object { $_.ToString("x2") })
}

function Read-EnvFile {
  param([string]$Path)
  $map = @{}
  if (-not (Test-Path $Path)) { return $map }
  foreach ($raw in Get-Content -Path $Path -Encoding UTF8) {
    $line = $raw.Trim()
    if (-not $line -or $line.StartsWith("#")) { continue }
    $idx = $line.IndexOf("=")
    if ($idx -lt 1) { continue }
    $k = $line.Substring(0, $idx).Trim()
    $v = $line.Substring($idx + 1).Trim()
    if (($v.StartsWith('"') -and $v.EndsWith('"')) -or ($v.StartsWith("'") -and $v.EndsWith("'"))) {
      $v = $v.Substring(1, $v.Length - 2)
    }
    $map[$k] = $v
  }
  return $map
}

function Ensure-NativeEnvFile {
  param([string]$RepoRoot)
  $envPath = Join-Path $RepoRoot ".env.local-native"
  $runtimeDir = Get-NativeRuntimeDir -RepoRoot $RepoRoot
  $assetsDir = (Join-Path $runtimeDir "assets") -replace '\\', '/'
  if (-not (Test-Path $envPath)) {
    $jwt = New-SecureHexSecret -ByteLength 32
    $internal = New-SecureHexSecret -ByteLength 24
    $sandbox = New-SecureHexSecret -ByteLength 24
    $content = @(
      "# Auto-generated local native runtime config (Git-ignored by .env.*)",
      "# Separate from Docker Shared DB (uses tvn_local_* databases).",
      "NATIVE_MYSQL_HOST=127.0.0.1",
      "NATIVE_MYSQL_PORT=3306",
      "DB_USERNAME=root",
      "DB_PASSWORD=",
      "NATIVE_DB_PREFIX=tvn_local",
      "JWT_SECRET=$jwt",
      "INTERNAL_API_TOKEN=$internal",
      "PAYMENT_SANDBOX_SECRET=$sandbox",
      "IMAGE_STORAGE_PATH=$assetsDir",
      "TVN_MATCHING_V2_ENABLED=true",
      "TVN_LOCAL_VOICE_ENABLED=false",
      "# Optional: leave empty to run non-Gemini features (CV Builder, Matching V2, Job Risk, ATS)",
      "GEMINI_API_KEY=",
      "OFFERS_MAIL_HOST=127.0.0.1",
      "OFFERS_MAIL_PORT=1025",
      "FRONTEND_PORT=3000"
    ) -join "`r`n"
    Set-Content -Path $envPath -Value $content -Encoding UTF8
  }
  return (Read-EnvFile -Path $envPath)
}

function Get-PidRegistryPath {
  param([string]$RepoRoot)
  $dir = Get-NativeRuntimeDir -RepoRoot $RepoRoot
  return (Join-Path $dir "pids.json")
}

function Read-PidRegistry {
  param([string]$RepoRoot)
  $path = Get-PidRegistryPath -RepoRoot $RepoRoot
  if (-not (Test-Path $path)) { return @() }
  $raw = Get-Content -Path $path -Raw -Encoding UTF8
  if (-not $raw -or -not $raw.Trim()) { return @() }
  $parsed = $raw | ConvertFrom-Json
  if ($parsed -is [System.Array]) { return $parsed }
  return @($parsed)
}

function Save-PidRegistry {
  param(
    [string]$RepoRoot,
    [array]$Entries
  )
  $path = Get-PidRegistryPath -RepoRoot $RepoRoot
  if (-not $Entries -or $Entries.Count -eq 0) {
    if (Test-Path $path) { Remove-Item -Force $path }
    return
  }
  $json = ConvertTo-Json -InputObject @($Entries) -Depth 4
  Set-Content -Path $path -Value $json -Encoding UTF8
}

function Find-MavenCommand {
  param([string]$RepoRoot)
  $mvnw = Join-Path $RepoRoot "backend\mvnw.cmd"
  if (Test-Path $mvnw) { return $mvnw }
  $cmd = Get-Command mvn -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  return $null
}
