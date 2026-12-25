param(
    [ValidateSet("", "frontend", "auth-user-service", "cv-service", "job-recruitment-service", "ai-service", "subscription-service", "all")]
    [string]$RebuildService = "",
    [switch]$AllowAiChange,
    [switch]$StartExisting,
    [switch]$Status,
    [switch]$NoRun
)

$ErrorActionPreference = "Stop"
$script:DefaultRoot = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)

$script:LocalImages = [ordered]@{
    frontend                  = "tim-viec-nhanh/frontend:local"
    "auth-user-service"       = "tim-viec-nhanh/auth-user-service:local"
    "cv-service"              = "tim-viec-nhanh/cv-service:local"
    "job-recruitment-service" = "tim-viec-nhanh/job-recruitment-service:local"
    "ai-service"              = "tim-viec-nhanh/ai-service:local"
    "subscription-service"    = "tim-viec-nhanh/subscription-service:local"
}
$script:ExcludedDirectories = @(".git", "target", "node_modules", ".next", "out", "build", "docs", "storage", "uploads", "tests")

function Get-ServiceSourcePaths {
    param([string]$Service)
    if ($Service -eq "frontend") {
        return @("frontend")
    }
    $paths = @("backend\$Service\pom.xml", "backend\$Service\src\main")
    if ($Service -in @("auth-user-service", "cv-service")) {
        $paths += @("backend\pom.xml", "backend\Dockerfile")
    }
    return $paths
}

function Get-LatestSourceTime {
    param(
        [string]$RootPath,
        [string[]]$Paths
    )
    $latest = [DateTime]::MinValue
    $pending = New-Object 'System.Collections.Generic.Stack[string]'
    foreach ($relativePath in $Paths) {
        $path = Join-Path $RootPath $relativePath
        if (-not (Test-Path -LiteralPath $path)) {
            continue
        }
        if ((Get-Item -LiteralPath $path).PSIsContainer) {
            $pending.Push($path)
        }
        else {
            $time = (Get-Item -LiteralPath $path).LastWriteTimeUtc
            if ($time -gt $latest) { $latest = $time }
        }
    }
    while ($pending.Count -gt 0) {
        $directory = $pending.Pop()
        foreach ($item in Get-ChildItem -LiteralPath $directory -Force -ErrorAction Stop) {
            if (($item.Attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) {
                continue
            }
            if ($item.PSIsContainer) {
                if ($script:ExcludedDirectories -notcontains $item.Name) {
                    $pending.Push($item.FullName)
                }
                continue
            }
            if ($item.Name -match '^(?i)\.env(?:\.|$)|\.md$|\.log$|\.zip$') {
                continue
            }
            if ($item.LastWriteTimeUtc -gt $latest) { $latest = $item.LastWriteTimeUtc }
        }
    }
    return $latest
}

function Invoke-SharedEnvironmentStartup {
    param(
        [string]$RootPath = $script:DefaultRoot,
        [string]$RebuildService = "",
        [switch]$AllowAiChange,
        [switch]$StartExisting,
        [switch]$Status,
        [hashtable]$Hooks = @{}
    )

    $modeCount = @($StartExisting.IsPresent, $Status.IsPresent, (-not [string]::IsNullOrWhiteSpace($RebuildService))) | Where-Object { $_ } | Measure-Object | Select-Object -ExpandProperty Count
    if ($modeCount -gt 1) {
        throw "Conflicting options: choose only one of --start-existing, --status, or --rebuild."
    }

    $runDocker = if ($Hooks.ContainsKey("RunDocker")) {
        $Hooks["RunDocker"]
    }
    else {
        {
            param([string[]]$DockerArgs)
            $prevEap = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            try {
                $out = & docker @DockerArgs 2>&1
                $code = $LASTEXITCODE
            }
            finally {
                $ErrorActionPreference = $prevEap
            }
            return @{ ExitCode = $code; Output = ($out -join "`n") }
        }
    }

    $checkWsl = if ($Hooks.ContainsKey("CheckWsl")) {
        $Hooks["CheckWsl"]
    }
    else {
        {
            $wslCmd = Get-Command wsl -ErrorAction SilentlyContinue
            if (-not $wslCmd) {
                return @{ Available = $false; Output = "WSL CLI not found." }
            }
            $prevEap = $ErrorActionPreference
            $ErrorActionPreference = "Continue"
            try {
                $out = & wsl --status 2>&1
                $code = $LASTEXITCODE
            }
            finally {
                $ErrorActionPreference = $prevEap
            }
            return @{ Available = ($code -eq 0); Output = ($out -join "`n") }
        }
    }

    $getSourceTime = if ($Hooks.ContainsKey("GetSourceTime")) {
        $Hooks["GetSourceTime"]
    }
    else {
        {
            param([string]$Svc)
            return Get-LatestSourceTime -RootPath $RootPath -Paths (Get-ServiceSourcePaths $Svc)
        }
    }

    $testEnvFile = if ($Hooks.ContainsKey("TestEnvFile")) {
        $Hooks["TestEnvFile"]
    }
    else {
        {
            return Test-Path -LiteralPath (Join-Path $RootPath ".env")
        }
    }

    $readFrontendPort = if ($Hooks.ContainsKey("ReadFrontendPort")) {
        $Hooks["ReadFrontendPort"]
    }
    else {
        {
            $port = "3000"
            $envPath = Join-Path $RootPath ".env"
            if (Test-Path -LiteralPath $envPath) {
                foreach ($line in Get-Content -LiteralPath $envPath) {
                    if ($line -match '^FRONTEND_PORT\s*=\s*["'']?([0-9]+)') {
                        $port = $matches[1]
                        break
                    }
                }
            }
            return $port
        }
    }

    $promptConfirm = if ($Hooks.ContainsKey("PromptConfirm")) {
        $Hooks["PromptConfirm"]
    }
    else {
        {
            param([string]$Message)
            return Read-Host $Message
        }
    }

    $writeLog = if ($Hooks.ContainsKey("WriteLog")) {
        $Hooks["WriteLog"]
    }
    else {
        {
            param([string]$Message)
            Write-Host $Message
        }
    }

    $invokeCompose = {
        param([string[]]$ComposeArgs)
        $res = & $runDocker (@("compose", "--env-file", ".env") + $ComposeArgs)
        if ($res.ExitCode -ne 0) {
            throw "Docker Compose failed (exit $($res.ExitCode)). Verify Docker Engine, images, and compose configuration."
        }
        return $res
    }

    $getImageInfo = {
        param([string]$Image)
        $res = & $runDocker @("image", "inspect", "--format", "{{.Id}}|{{.Created}}", $Image)
        if ($res.ExitCode -ne 0 -or [string]::IsNullOrWhiteSpace($res.Output)) {
            return $null
        }
        $parts = $res.Output.Trim().Split("|", 2)
        if ($parts.Count -lt 2) {
            return $null
        }
        return @{
            Id      = $parts[0].Trim()
            Created = [DateTimeOffset]::Parse($parts[1].Trim()).UtcDateTime
        }
    }

    # 1. Verify WSL and Docker Engine before touching any container
    $wslResult = & $checkWsl
    $dockerVer = & $runDocker @("version", "--format", "{{.Server.Version}}")
    if ($dockerVer.ExitCode -ne 0 -or [string]::IsNullOrWhiteSpace($dockerVer.Output)) {
        if (-not $wslResult.Available) {
            throw "WSL is unavailable and Docker Engine is not reachable. Start WSL / Docker Desktop before running startup."
        }
        throw "Docker Engine is unavailable. Start Docker Desktop and retry."
    }
    if (-not $wslResult.Available) {
        throw "WSL backend is unavailable. Verify WSL2 / Docker Desktop integration before starting containers."
    }

    if (-not (& $testEnvFile)) {
        throw "Local .env is missing. Run start-docker.cmd to initialize it."
    }

    # Validate Compose configuration (fails cleanly on invalid/incompatible config without printing secrets)
    $cfgRes = & $runDocker @("compose", "--env-file", ".env", "config", "--quiet")
    if ($cfgRes.ExitCode -ne 0) {
        throw "Docker Compose configuration is invalid or incompatible with local .env. No containers were started."
    }

    # Inspect freshness of all local services
    $serviceNames = @($script:LocalImages.Keys)
    $report = @()
    $missing = @()
    $aiStale = $false
    $staleNonAi = @()

    foreach ($service in $serviceNames) {
        $imageName = $script:LocalImages[$service]
        $imgInfo = & $getImageInfo $imageName
        $sourceTime = & $getSourceTime $service
        if ($null -eq $imgInfo) {
            $missing += $service
            $report += [PSCustomObject]@{
                Service       = $service
                Image         = $imageName
                ImageId       = "MISSING"
                ImageCreated  = "MISSING"
                LatestSource  = $sourceTime.ToString("yyyy-MM-ddTHH:mm:ssZ")
                State         = "MISSING"
            }
            continue
        }
        $isStale = $sourceTime -gt $imgInfo.Created.AddSeconds(2)
        if ($isStale) {
            if ($service -eq "ai-service") {
                $aiStale = $true
            }
            else {
                $staleNonAi += $service
            }
        }
        $shortId = if ($imgInfo.Id.Length -gt 19) { $imgInfo.Id.Substring(0, 19) } else { $imgInfo.Id }
        $report += [PSCustomObject]@{
            Service       = $service
            Image         = $imageName
            ImageId       = $shortId
            ImageCreated  = $imgInfo.Created.ToString("yyyy-MM-ddTHH:mm:ssZ")
            LatestSource  = $sourceTime.ToString("yyyy-MM-ddTHH:mm:ssZ")
            State         = if ($isStale) { "STALE" } else { "FRESH" }
        }
    }

    # MODE: --status (read-only)
    if ($Status) {
        & $writeLog "Docker Engine: $($dockerVer.Output.Trim()) | WSL: OK | Compose config: OK"
        foreach ($row in $report) {
            & $writeLog ("{0,-24} | {1,-7} | img={2} | src={3} | id={4}" -f $row.Service, $row.State, $row.ImageCreated, $row.LatestSource, $row.ImageId)
        }
        $psRes = & $invokeCompose @("ps", "-a")
        if (-not [string]::IsNullOrWhiteSpace($psRes.Output)) {
            & $writeLog ""
            & $writeLog $psRes.Output
        }
        return @{ Mode = "STATUS"; Report = $report; Missing = $missing; AiStale = $aiStale; StaleNonAi = $staleNonAi }
    }

    # MODE A: --start-existing (no build, no pull, no AI update)
    if ($StartExisting) {
        if ($missing.Count -gt 0) {
            throw ("Cannot start existing environment: required local image(s) missing: " + ($missing -join ", ") + ". Build missing non-AI services explicitly or obtain approval for ai-service.")
        }
        $allStale = @($report | Where-Object { $_.State -eq "STALE" } | ForEach-Object { $_.Service })
        if ($allStale.Count -gt 0) {
            & $writeLog ("WARNING: Source is newer than existing image for: " + ($allStale -join ", "))
            & $writeLog "Starting existing images only (--no-build --pull never). Runtime is NOT running the newer local source for STALE services."
        }
        else {
            & $writeLog "All local service images are FRESH. Starting existing images (--no-build --pull never)."
        }
        & $invokeCompose @("up", "-d", "--no-build", "--pull", "never", "--wait", "--wait-timeout", "600") | Out-Null
    }
    # MODE B & C: --rebuild <service|all> [--allow-ai-change]
    elseif ($RebuildService) {
        $requested = if ($RebuildService -eq "all") { $serviceNames } else { @($RebuildService) }
        if ($requested -contains "ai-service" -and -not $AllowAiChange) {
            throw "Rebuilding AI requires the owner's approval. After approval, pass --allow-ai-change explicitly."
        }
        & $writeLog ("Affected service(s) to rebuild: " + ($requested -join ", "))
        if ($requested -notcontains "ai-service") {
            & $writeLog "AI Service is excluded and will NOT be rebuilt or recreated. Volumes will NOT be deleted."
        }
        & $invokeCompose (@("build") + $requested) | Out-Null
        if ($RebuildService -eq "all") {
            & $invokeCompose @("up", "-d", "--wait", "--wait-timeout", "600") | Out-Null
        }
        else {
            & $invokeCompose @("up", "-d", "--no-deps", "--no-build", "--wait", "--wait-timeout", "600", $RebuildService) | Out-Null
        }
    }
    # DEFAULT SAFE MODE (preserves strict AI freshness guard)
    else {
        if ($aiStale) {
            throw "AI source is newer than its image. No containers were started; use --start-existing to run existing images without rebuilding AI, --status to inspect, or obtain approval before running --rebuild ai-service --allow-ai-change."
        }
        if ($missing -contains "ai-service") {
            throw "AI image is missing. Obtain owner approval before running --rebuild ai-service --allow-ai-change."
        }
        if ($missing.Count -gt 0) {
            & $writeLog ("Building missing non-AI images only: " + ($missing -join ", "))
            & $invokeCompose (@("build") + $missing) | Out-Null
        }
        if ($staleNonAi.Count -gt 0) {
            & $writeLog ("Source is newer than these non-AI images: " + ($staleNonAi -join ", "))
            $answer = & $promptConfirm "Rebuild only these services before starting? [Y/n]"
            if ($answer -and $answer -notmatch '^(?i)(y|yes)$') {
                throw "Startup cancelled; no containers were started."
            }
            & $invokeCompose (@("build") + $staleNonAi) | Out-Null
        }
        & $invokeCompose @("up", "-d", "--no-build", "--wait", "--wait-timeout", "600") | Out-Null
    }

    & $writeLog ""
    & $writeLog "Shared Compose status:"
    $psFinal = & $invokeCompose @("ps", "-a")
    if (-not [string]::IsNullOrWhiteSpace($psFinal.Output)) {
        & $writeLog $psFinal.Output
    }
    $frontendPort = & $readFrontendPort
    & $writeLog ""
    & $writeLog "Frontend: http://localhost:$frontendPort"
    & $writeLog "Mailpit: http://localhost:8025"

    return @{
        Mode       = if ($StartExisting) { "START_EXISTING" } elseif ($RebuildService) { "REBUILD" } else { "DEFAULT" }
        Report     = $report
        Missing    = $missing
        AiStale    = $aiStale
        StaleNonAi = $staleNonAi
    }
}

if (-not $NoRun) {
    Set-Location $script:DefaultRoot
    Invoke-SharedEnvironmentStartup `
        -RootPath $script:DefaultRoot `
        -RebuildService $RebuildService `
        -AllowAiChange:$AllowAiChange `
        -StartExisting:$StartExisting `
        -Status:$Status | Out-Null
}
