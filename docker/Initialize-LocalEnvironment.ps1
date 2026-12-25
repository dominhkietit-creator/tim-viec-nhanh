param(
    [Parameter(Mandatory = $true)]
    [string]$ProjectRoot
)

$ErrorActionPreference = "Stop"
$root = [IO.Path]::GetFullPath($ProjectRoot)
$envPath = Join-Path $root ".env"
$mysqlVolume = "tim-viec-nhanh_mysql-data"

function New-RandomSecret {
    param([int]$ByteCount = 32)

    $bytes = New-Object byte[] $ByteCount
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $rng.GetBytes($bytes)
        return [BitConverter]::ToString($bytes).Replace("-", "").ToLowerInvariant()
    }
    finally {
        $rng.Dispose()
    }
}

function Get-ContainerEnvironment {
    param([string]$ContainerId)

    $lines = & docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' $ContainerId 2>$null
    if ($LASTEXITCODE -ne 0) {
        return @{}
    }

    $result = @{}
    foreach ($line in $lines) {
        if ($line -match '^([A-Za-z_][A-Za-z0-9_]*)=(.*)$') {
            $result[$matches[1]] = $matches[2]
        }
    }
    return $result
}

if (-not (Test-Path -LiteralPath $envPath)) {
    [IO.File]::WriteAllText($envPath, "", (New-Object Text.UTF8Encoding($false)))
}

$originalText = [IO.File]::ReadAllText($envPath)
$lines = New-Object 'System.Collections.Generic.List[string]'
foreach ($line in ($originalText -split "\r?\n")) {
    [void]$lines.Add($line)
}
if ($lines.Count -gt 0 -and $lines[$lines.Count - 1] -eq "" -and $originalText.EndsWith("`n")) {
    [void]$lines.RemoveAt($lines.Count - 1)
}

$values = @{}
$lineIndexes = @{}
for ($index = 0; $index -lt $lines.Count; $index++) {
    if ($lines[$index] -match '^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') {
        $name = $matches[1]
        $value = $matches[2].Trim()
        if ($value.Length -ge 2 -and (($value.StartsWith('"') -and $value.EndsWith('"')) -or ($value.StartsWith("'") -and $value.EndsWith("'")))) {
            $value = $value.Substring(1, $value.Length - 2)
        }
        $values[$name] = $value
        $lineIndexes[$name] = $index
    }
}

$volumeExists = $false
$volumeNames = @(& docker volume ls --format '{{.Name}}')
$volumeExists = $volumeNames -contains $mysqlVolume

$databaseSecrets = @("MYSQL_ROOT_PASSWORD", "MYSQL_PASSWORD")
$missingDatabaseSecrets = @($databaseSecrets | Where-Object {
    -not $values.ContainsKey($_) -or [string]::IsNullOrWhiteSpace($values[$_]) -or $values[$_] -match '(?i)^(replace-with|change-this|your[-_])'
})

$recoveredDatabaseSecrets = @{}
if ($volumeExists -and $missingDatabaseSecrets.Count -gt 0) {
    $containerIds = @(& docker ps -aq --filter "label=com.docker.compose.project=tim-viec-nhanh" --filter "label=com.docker.compose.service=mysql")
    foreach ($containerId in $containerIds) {
        if ([string]::IsNullOrWhiteSpace($containerId)) {
            continue
        }
        $containerEnv = Get-ContainerEnvironment -ContainerId $containerId
        foreach ($name in $databaseSecrets) {
            if ([string]::IsNullOrWhiteSpace($containerEnv[$name])) {
                continue
            }
            if ($values.ContainsKey($name) -and -not [string]::IsNullOrWhiteSpace($values[$name]) -and $values[$name] -cne $containerEnv[$name]) {
                throw "The local .env $name does not match the existing MySQL container configuration. No database credential was changed."
            }
            if (-not $values.ContainsKey($name) -or [string]::IsNullOrWhiteSpace($values[$name]) -or $values[$name] -match '(?i)^(replace-with|change-this|your[-_])') {
                $values[$name] = $containerEnv[$name]
                $recoveredDatabaseSecrets[$name] = $containerEnv[$name]
            }
        }
    }

    $stillMissing = @($databaseSecrets | Where-Object {
        -not $values.ContainsKey($_) -or [string]::IsNullOrWhiteSpace($values[$_])
    })
    if ($stillMissing.Count -gt 0) {
        throw "MySQL volume '$mysqlVolume' already exists, but its local database credential(s) are missing. No replacement password was generated. Restore the existing credential(s) in .env before starting."
    }
    foreach ($name in $recoveredDatabaseSecrets.Keys) {
        if ($lineIndexes.ContainsKey($name)) {
            $lines[$lineIndexes[$name]] = "$name=$($recoveredDatabaseSecrets[$name])"
        }
        else {
            $lineIndexes[$name] = $lines.Count
            $lines.Add("$name=$($recoveredDatabaseSecrets[$name])")
        }
    }
    if ($recoveredDatabaseSecrets.Count -gt 0) {
        Write-Host "Existing MySQL credentials were recovered from the current local MySQL container configuration without displaying them."
    }
}

$secretNames = @(
    "MYSQL_ROOT_PASSWORD",
    "MYSQL_PASSWORD",
    "INTERNAL_API_TOKEN",
    "JWT_SECRET",
    "PAYMENT_SANDBOX_SECRET",
    "ADMIN_PASSWORD",
    "DEMO_SEED_PASSWORD"
)
$added = New-Object 'System.Collections.Generic.List[string]'
foreach ($name in $secretNames) {
    $hasValue = $values.ContainsKey($name) -and -not [string]::IsNullOrWhiteSpace($values[$name])
    $isPlaceholder = $hasValue -and $values[$name] -match '(?i)^(replace-with|change-this|your[-_])'
    if ($hasValue -and -not $isPlaceholder) {
        continue
    }

    if ($name -in $databaseSecrets -and $volumeExists) {
        throw "Refusing to generate a new $name because the existing MySQL volume must keep its original credential."
    }

    $newValue = New-RandomSecret
    if ($lineIndexes.ContainsKey($name)) {
        $lines[$lineIndexes[$name]] = "$name=$newValue"
    }
    else {
        $lineIndexes[$name] = $lines.Count
        [void]$lines.Add("$name=$newValue")
    }
    $values[$name] = $newValue
    $added.Add($name)
}

$defaults = [ordered]@{
    ADMIN_EMAIL = "admin@tvn.vn"
    SUBSCRIPTION_PROFILES = "sandbox"
    FRONTEND_PORT = "3000"
    SITE_URL = "http://localhost:3000"
    AI_MODE = "RULES"
    AI_DAILY_REQUEST_LIMIT = "100"
    BACKEND_MEMORY_LIMIT = "768m"
    MYSQL_MEMORY_LIMIT = "1g"
    FRONTEND_MEMORY_LIMIT = "768m"
    GEMINI_MODEL = "gemini-4-hydrogen"
}
foreach ($entry in $defaults.GetEnumerator()) {
    if (-not $values.ContainsKey($entry.Key) -or [string]::IsNullOrWhiteSpace($values[$entry.Key])) {
        if ($lineIndexes.ContainsKey($entry.Key)) {
            $lines[$lineIndexes[$entry.Key]] = "$($entry.Key)=$($entry.Value)"
        }
        else {
            $lineIndexes[$entry.Key] = $lines.Count
            [void]$lines.Add("$($entry.Key)=$($entry.Value)")
        }
        $values[$entry.Key] = $entry.Value
    }
}

if (-not $lines.Contains("GEMINI_API_KEY=") -and -not $values.ContainsKey("GEMINI_API_KEY")) {
    [void]$lines.Add("GEMINI_API_KEY=")
}

if ($lines.Count -gt 0 -and $lines[$lines.Count - 1] -ne "") {
    [void]$lines.Add("")
}
[IO.File]::WriteAllLines($envPath, $lines, (New-Object Text.UTF8Encoding($false)))

if ($added.Count -gt 0) {
    Write-Host ("Added or repaired missing local environment variables: " + ($added -join ", "))
}
else {
    Write-Host "Local environment secrets are present; existing values were preserved."
}
Write-Host "Local configuration is stored in the Git-ignored .env file. PAYMENT_SANDBOX_SECRET is for the local sandbox profile only."
