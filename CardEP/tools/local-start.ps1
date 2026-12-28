param(
    [switch]$PrepareOnly
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
$envPath = Join-Path $projectRoot '.env'
$examplePath = Join-Path $projectRoot '.env.example'

function Stop-WithMessage {
    param([string]$Message)

    Write-Host ''
    Write-Host "ERROR: $Message" -ForegroundColor Red
    Write-Host 'See LOCAL_SETUP.md for help.' -ForegroundColor Yellow
    exit 1
}

function Invoke-Npm {
    param([string[]]$Arguments)

    & $script:npmCommand @Arguments
    if ($LASTEXITCODE -ne 0) {
        Stop-WithMessage "npm command failed: npm $($Arguments -join ' ')"
    }
}

function Read-DefaultValue {
    param(
        [string]$Prompt,
        [string]$DefaultValue
    )

    $value = Read-Host "$Prompt [$DefaultValue]"
    if ([string]::IsNullOrWhiteSpace($value)) {
        return $DefaultValue
    }

    return $value.Trim()
}

function New-LocalEnvironment {
    if (-not (Test-Path -LiteralPath $examplePath)) {
        Stop-WithMessage '.env.example is missing from the project.'
    }

    Write-Host ''
    Write-Host 'First local launch: PostgreSQL connection setup' -ForegroundColor Cyan
    Write-Host 'Use the password selected during PostgreSQL installation.'

    $dbPort = Read-DefaultValue -Prompt 'PostgreSQL port' -DefaultValue '5432'
    $parsedPort = 0
    if (-not [int]::TryParse($dbPort, [ref]$parsedPort) -or $parsedPort -lt 1 -or $parsedPort -gt 65535) {
        Stop-WithMessage 'PostgreSQL port must be a number from 1 to 65535.'
    }

    $dbUser = Read-DefaultValue -Prompt 'PostgreSQL administrator user' -DefaultValue 'postgres'
    $securePassword = Read-Host 'PostgreSQL password' -AsSecureString
    $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
    try {
        $plainPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
    } finally {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
    }

    if ([string]::IsNullOrWhiteSpace($plainPassword)) {
        Stop-WithMessage 'PostgreSQL password cannot be empty.'
    }

    $randomBytes = New-Object byte[] 48
    $generator = [Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $generator.GetBytes($randomBytes)
    } finally {
        $generator.Dispose()
    }

    $jwtSecret = [Convert]::ToBase64String($randomBytes)
    $encodedUser = [Uri]::EscapeDataString($dbUser)
    $encodedPassword = [Uri]::EscapeDataString($plainPassword)
    $plainPassword = $null
    $lines = @(
        'PORT=3000',
        'NODE_ENV=development',
        "DATABASE_URL=postgres://$($encodedUser):$($encodedPassword)@127.0.0.1:$($parsedPort)/cardep",
        "JWT_SECRET=$jwtSecret",
        'CORS_ORIGIN=http://127.0.0.1:3000',
        'PGSSLMODE=disable',
        'ALLOW_IN_MEMORY_FALLBACK=0'
    )
    [IO.File]::WriteAllLines($envPath, $lines, [Text.UTF8Encoding]::new($false))
    Write-Host '.env created. Production credentials were not used.' -ForegroundColor Green
}

try {
    Set-Location -LiteralPath $projectRoot
    Write-Host 'Card EP local launcher' -ForegroundColor Cyan

    $nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
    if (-not $nodeCommand) {
        Stop-WithMessage 'Node.js is not installed or is not available in PATH.'
    }

    $npmInfo = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (-not $npmInfo) {
        Stop-WithMessage 'npm is not installed or is not available in PATH.'
    }

    $script:npmCommand = $npmInfo.Source
    $nodeVersion = (& $nodeCommand.Source --version).Trim().TrimStart('v')
    $nodeMajor = [int]($nodeVersion.Split('.')[0])
    if ($nodeMajor -lt 18) {
        Stop-WithMessage "Node.js 18 or newer is required. Installed version: $nodeVersion"
    }
    Write-Host "Node.js $nodeVersion detected."

    if (-not (Test-Path -LiteralPath $envPath)) {
        New-LocalEnvironment
    } else {
        Write-Host 'Existing .env will be used.'
    }

    if (-not (Test-Path -LiteralPath (Join-Path $projectRoot 'node_modules\pg\package.json'))) {
        Write-Host 'Installing npm packages. This is required only once...' -ForegroundColor Cyan
        Invoke-Npm -Arguments @('ci', '--no-audit', '--no-fund')
    } else {
        Write-Host 'npm packages are already installed.'
    }

    Write-Host 'Checking the separate Card EP database...'
    Invoke-Npm -Arguments @('run', 'db:create-local')

    Write-Host 'Applying database schema and demo data...'
    Invoke-Npm -Arguments @('run', 'db:bootstrap')

    if ($PrepareOnly) {
        Write-Host 'Local preparation completed successfully.' -ForegroundColor Green
        exit 0
    }

    $portLine = Get-Content -LiteralPath $envPath | Where-Object { $_ -match '^PORT=' } | Select-Object -First 1
    $appPort = if ($portLine) { ($portLine -split '=', 2)[1].Trim() } else { '3000' }
    $appUrl = "http://127.0.0.1:$appPort"
    $healthUrl = "$appUrl/api/health"
    if ($env:CARDEP_NO_BROWSER -ne '1' -and $env:CARDED_NO_BROWSER -ne '1') {
        $browserCommand = @"
`$ErrorActionPreference = 'SilentlyContinue'
for (`$attempt = 0; `$attempt -lt 30; `$attempt += 1) {
    try {
        `$health = Invoke-RestMethod -Uri '$healthUrl' -TimeoutSec 2
        if (`$health.status -eq 'ok' -and `$health.database -eq 'connected') {
            Start-Process '$appUrl'
            exit 0
        }
    } catch {}
    Start-Sleep -Seconds 1
}
"@
        $encodedCommand = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($browserCommand))
        Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile', '-EncodedCommand', $encodedCommand) -WindowStyle Hidden
    }

    Write-Host ''
    Write-Host "Starting Card EP at $appUrl" -ForegroundColor Green
    Write-Host 'Keep this window open. Press Ctrl+C to stop the local site.' -ForegroundColor Yellow
    Invoke-Npm -Arguments @('start')
} catch {
    Stop-WithMessage $_.Exception.Message
}
