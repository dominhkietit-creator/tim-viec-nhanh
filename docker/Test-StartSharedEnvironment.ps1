$ErrorActionPreference = "Stop"
$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$rootDir = Split-Path -Parent $scriptDir
. (Join-Path $scriptDir "Start-SharedEnvironment.ps1") -NoRun

$script:Passed = 0
$script:Failed = 0

function Assert-True {
    param([bool]$Condition, [string]$Message)
    if (-not $Condition) {
        throw "Assertion failed: $Message"
    }
}

function Run-Test {
    param([string]$Name, [scriptblock]$Body)
    try {
        & $Body
        $script:Passed++
        Write-Host "[PASS] $Name"
    }
    catch {
        $script:Failed++
        Write-Host "[FAIL] $Name :: $($_.Exception.Message)" -ForegroundColor Red
    }
}

function New-MockContext {
    param(
        [hashtable]$ImageTimes = @{},
        [hashtable]$SourceTimes = @{},
        [bool]$DockerOk = $true,
        [bool]$WslOk = $true,
        [bool]$EnvExists = $true,
        [bool]$ConfigOk = $true,
        [string]$ConfirmAnswer = "Y"
    )

    $baseTime = [DateTime]::Parse("2026-12-24T00:00:00Z").ToUniversalTime()
    $allServices = @("frontend", "auth-user-service", "cv-service", "job-recruitment-service", "ai-service", "subscription-service")
    $imgMap = @{}
    $srcMap = @{}
    foreach ($svc in $allServices) {
        $imgMap["tim-viec-nhanh/$($svc):local"] = if ($ImageTimes.ContainsKey($svc)) { $ImageTimes[$svc] } else { $baseTime }
        $srcMap[$svc] = if ($SourceTimes.ContainsKey($svc)) { $SourceTimes[$svc] } else { $baseTime.AddMinutes(-10) }
    }

    $state = [PSCustomObject]@{
        Commands = New-Object 'System.Collections.Generic.List[string]'
        Logs     = New-Object 'System.Collections.Generic.List[string]'
    }

    $hooks = @{
        RunDocker        = {
            param([string[]]$DockerArgs)
            $cmdLine = "docker " + ($DockerArgs -join " ")
            $state.Commands.Add($cmdLine)
            if ($DockerArgs[0] -eq "version") {
                if (-not $DockerOk) { return @{ ExitCode = 1; Output = "" } }
                return @{ ExitCode = 0; Output = "29.10.2" }
            }
            if ($DockerArgs[0] -eq "compose" -and $DockerArgs -contains "config") {
                if (-not $ConfigOk) { return @{ ExitCode = 1; Output = "invalid compose config" } }
                return @{ ExitCode = 0; Output = "" }
            }
            if ($DockerArgs[0] -eq "image" -and $DockerArgs[1] -eq "inspect") {
                $target = $DockerArgs[$DockerArgs.Count - 1]
                if (-not $imgMap.ContainsKey($target) -or $null -eq $imgMap[$target]) {
                    return @{ ExitCode = 1; Output = "" }
                }
                return @{ ExitCode = 0; Output = "sha256:1234567890abcdef|$($imgMap[$target].ToString('o'))" }
            }
            if ($DockerArgs[0] -eq "compose" -and $DockerArgs -contains "ps") {
                return @{ ExitCode = 0; Output = "NAME STATUS" }
            }
            return @{ ExitCode = 0; Output = "OK" }
        }.GetNewClosure()
        CheckWsl         = {
            if (-not $WslOk) { return @{ Available = $false; Output = "WSL unavailable" } }
            return @{ Available = $true; Output = "WSL2 OK" }
        }.GetNewClosure()
        GetSourceTime    = {
            param([string]$Svc)
            return $srcMap[$Svc]
        }.GetNewClosure()
        TestEnvFile      = { return $EnvExists }.GetNewClosure()
        ReadFrontendPort = { return "3000" }.GetNewClosure()
        PromptConfirm    = { param($m) return $ConfirmAnswer }.GetNewClosure()
        WriteLog         = { param($m) $state.Logs.Add($m) }.GetNewClosure()
    }

    return @{ State = $state; Hooks = $hooks; BaseTime = $baseTime }
}

# 1. All images FRESH
Run-Test "1. All images FRESH starts cleanly without calling build" {
    $ctx = New-MockContext
    $res = Invoke-SharedEnvironmentStartup -RootPath $rootDir -Hooks $ctx.Hooks
    Assert-True ($res.Mode -eq "DEFAULT") "Expected DEFAULT mode"
    Assert-True (-not ($ctx.State.Commands | Where-Object { $_ -match 'compose --env-file \.env build\b' })) "Should not run docker compose build when all FRESH"
    Assert-True ([bool]($ctx.State.Commands | Where-Object { $_ -match 'compose --env-file \.env up -d --no-build' })) "Should run compose up --no-build"
}

# 2. AI source STALE with existing image
Run-Test "2. AI source STALE blocks default startup and points to --start-existing" {
    $base = [DateTime]::Parse("2026-12-24T00:00:00Z").ToUniversalTime()
    $ctx = New-MockContext -SourceTimes @{ "ai-service" = $base.AddHours(2) }
    $threw = $false
    try {
        Invoke-SharedEnvironmentStartup -RootPath $rootDir -Hooks $ctx.Hooks | Out-Null
    }
    catch {
        $threw = $_.Exception.Message -match "AI source is newer than its image" -and $_.Exception.Message -match "--start-existing"
    }
    Assert-True $threw "Expected default startup to block when AI source is STALE"
    Assert-True (-not ($ctx.State.Commands | Where-Object { $_ -match 'compose.*(build|up)\b' })) "Should not call build or up when blocked"
}

# 3. AI image missing
Run-Test "3. AI image missing blocks both default and --start-existing" {
    $ctx = New-MockContext -ImageTimes @{ "ai-service" = $null }
    $blockedDefault = $false
    try { Invoke-SharedEnvironmentStartup -RootPath $rootDir -Hooks $ctx.Hooks | Out-Null } catch { $blockedDefault = $_.Exception.Message -match "AI image is missing" }
    Assert-True $blockedDefault "Default mode must block when AI image is missing"

    $ctx2 = New-MockContext -ImageTimes @{ "ai-service" = $null }
    $blockedExisting = $false
    try { Invoke-SharedEnvironmentStartup -RootPath $rootDir -StartExisting -Hooks $ctx2.Hooks | Out-Null } catch { $blockedExisting = $_.Exception.Message -match "ai-service" }
    Assert-True $blockedExisting "--start-existing must block when AI image is missing"
}

# 4. Job Service STALE
Run-Test "4. Job Service STALE prompts and builds only job-recruitment-service" {
    $base = [DateTime]::Parse("2026-12-24T00:00:00Z").ToUniversalTime()
    $ctx = New-MockContext -SourceTimes @{ "job-recruitment-service" = $base.AddHours(1) } -ConfirmAnswer "Y"
    $res = Invoke-SharedEnvironmentStartup -RootPath $rootDir -Hooks $ctx.Hooks
    Assert-True ($res.StaleNonAi -contains "job-recruitment-service") "job-recruitment-service should be STALE"
    $buildCmds = @($ctx.State.Commands | Where-Object { $_ -match 'compose --env-file \.env build\b' })
    Assert-True ($buildCmds.Count -eq 1 -and $buildCmds[0] -match 'build job-recruitment-service$' -and $buildCmds[0] -notmatch 'ai-service') "Should build only job-recruitment-service"
}

# 5. START EXISTING does not call build
Run-Test "5. --start-existing starts with existing images, never builds or pulls, and warns on STALE" {
    $base = [DateTime]::Parse("2026-12-24T00:00:00Z").ToUniversalTime()
    $ctx = New-MockContext -SourceTimes @{ "ai-service" = $base.AddHours(2); "job-recruitment-service" = $base.AddHours(1) }
    $res = Invoke-SharedEnvironmentStartup -RootPath $rootDir -StartExisting -Hooks $ctx.Hooks
    Assert-True ($res.Mode -eq "START_EXISTING") "Expected START_EXISTING mode"
    Assert-True (-not ($ctx.State.Commands | Where-Object { $_ -match 'compose --env-file \.env build\b' })) "Must NEVER invoke compose build"
    Assert-True ([bool]($ctx.State.Commands | Where-Object { $_ -match 'up -d --no-build --pull never' })) "Must pass --no-build --pull never"
    Assert-True ([bool]($ctx.State.Logs | Where-Object { $_ -match 'NOT running the newer local source' })) "Must warn that STALE services are not running latest source"
}

# 6. REBUILD Job does not build AI
Run-Test "6. --rebuild job-recruitment-service builds and recreates only job-recruitment-service, never AI" {
    $base = [DateTime]::Parse("2026-12-24T00:00:00Z").ToUniversalTime()
    $ctx = New-MockContext -SourceTimes @{ "ai-service" = $base.AddHours(2); "job-recruitment-service" = $base.AddHours(1) }
    $res = Invoke-SharedEnvironmentStartup -RootPath $rootDir -RebuildService "job-recruitment-service" -Hooks $ctx.Hooks
    Assert-True ($res.Mode -eq "REBUILD") "Expected REBUILD mode"
    $buildCmds = @($ctx.State.Commands | Where-Object { $_ -match 'compose --env-file \.env build\b' })
    Assert-True ($buildCmds.Count -eq 1 -and $buildCmds[0] -match 'build job-recruitment-service$' -and $buildCmds[0] -notmatch 'ai-service') "Must only build job-recruitment-service"
    Assert-True ([bool]($ctx.State.Commands | Where-Object { $_ -match 'up -d --no-deps --no-build --wait --wait-timeout 600 job-recruitment-service$' })) "Must recreate only job-recruitment-service with --no-deps"
}

# 7. REBUILD AI without approval blocked
Run-Test "7. --rebuild ai-service and --rebuild all without --allow-ai-change are blocked" {
    $ctx = New-MockContext
    $blockedAi = $false
    try { Invoke-SharedEnvironmentStartup -RootPath $rootDir -RebuildService "ai-service" -Hooks $ctx.Hooks | Out-Null } catch { $blockedAi = $_.Exception.Message -match "--allow-ai-change" }
    Assert-True $blockedAi "--rebuild ai-service without flag must fail"

    $ctxAll = New-MockContext
    $blockedAll = $false
    try { Invoke-SharedEnvironmentStartup -RootPath $rootDir -RebuildService "all" -Hooks $ctxAll.Hooks | Out-Null } catch { $blockedAll = $_.Exception.Message -match "--allow-ai-change" }
    Assert-True $blockedAll "--rebuild all without flag must fail"
}

# 8. Docker Engine unavailable
Run-Test "8. Docker Engine unavailable fails cleanly before starting containers" {
    $ctx = New-MockContext -DockerOk $false -WslOk $true
    $threw = $false
    try { Invoke-SharedEnvironmentStartup -RootPath $rootDir -StartExisting -Hooks $ctx.Hooks | Out-Null } catch { $threw = $_.Exception.Message -match "Docker Engine is unavailable" }
    Assert-True $threw "Expected clean Docker Engine unavailable error"
}

# 9. WSL unavailable
Run-Test "9. WSL unavailable fails cleanly before starting containers" {
    $ctx = New-MockContext -DockerOk $true -WslOk $false
    $threw = $false
    try { Invoke-SharedEnvironmentStartup -RootPath $rootDir -StartExisting -Hooks $ctx.Hooks | Out-Null } catch { $threw = $_.Exception.Message -match "WSL" }
    Assert-True $threw "Expected clean WSL unavailable error"
}

# 10. Incompatible image/config
Run-Test "10. Invalid or incompatible compose config stops and explains" {
    $ctx = New-MockContext -ConfigOk $false
    $threw = $false
    try { Invoke-SharedEnvironmentStartup -RootPath $rootDir -StartExisting -Hooks $ctx.Hooks | Out-Null } catch { $threw = $_.Exception.Message -match "configuration is invalid or incompatible" }
    Assert-True $threw "Expected compose config incompatibility error"
    Assert-True (-not ($ctx.State.Commands | Where-Object { $_ -match 'compose.*up\b' })) "Must not start containers on invalid config"
}

# 11. No volume delete or prune commands in script
Run-Test "11. Startup scripts contain zero destructive volume/prune/reset commands" {
    $psText = Get-Content -LiteralPath (Join-Path $scriptDir "Start-SharedEnvironment.ps1") -Raw
    $cmdText = Get-Content -LiteralPath (Join-Path $rootDir "start-docker.cmd") -Raw
    $combined = $psText + "`n" + $cmdText
    Assert-True ($combined -notmatch 'volume\s+(rm|prune)|system\s+prune|down\s+-v|image\s+prune') "Found forbidden destructive Docker command"
}

# 12. No secret leakage in output
Run-Test "12. Status and startup logs never leak secrets from .env" {
    $ctx = New-MockContext
    $res = Invoke-SharedEnvironmentStartup -RootPath $rootDir -Status -Hooks $ctx.Hooks
    $allLogs = ($ctx.State.Logs -join "`n")
    Assert-True ($allLogs -notmatch 'MYSQL_PASSWORD=|JWT_SECRET=|INTERNAL_API_TOKEN=|GEMINI_API_KEY=|ADMIN_PASSWORD=') "Logs must not contain secret keys/values"
    Assert-True ($res.Mode -eq "STATUS") "Expected STATUS mode"
}

Write-Host ""
Write-Host "Startup Regression Tests Summary: PASSED=$($script:Passed), FAILED=$($script:Failed)"
if ($script:Failed -gt 0) {
    exit 1
}
