# IssueFlow - Full End-to-End Test Suite Runner
# Usage:  npm run test:full:log
# Output: logs/full-test-<timestamp>.log  +  logs/full-test-latest.log
#
# Prerequisites:
#   docker compose up -d   (postgres + redis + minio)
#   Copy .env.example to .env and fill in values

$ErrorActionPreference = 'Continue'

# Force UTF-8 throughout so Jest's Unicode symbols (checkmarks, arrows, dashes)
# are captured and written correctly instead of appearing as garbled Windows-1252 sequences
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Console]::InputEncoding  = [System.Text.Encoding]::UTF8
$OutputEncoding           = [System.Text.Encoding]::UTF8

# --- Paths ------------------------------------------------------------------
$Root      = Split-Path $PSScriptRoot -Parent
$LogsDir   = Join-Path $Root 'logs'
$Stamp     = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$LogFile   = Join-Path $LogsDir "full-test-$Stamp.txt"
$LatestLog = Join-Path $LogsDir 'full-test-latest.txt'

# --- Ensure logs/ directory exists ------------------------------------------
if (-not (Test-Path $LogsDir)) {
    New-Item -ItemType Directory -Path $LogsDir | Out-Null
}

# --- Banner -----------------------------------------------------------------
$StartedAt = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
$Sep = '=' * 62

$Banner = @"
$Sep
  IssueFlow - Full End-to-End Test Suite (A to Z)
  Phases 01-18 | 100+ tests | All features and edge cases
$Sep
  Log file : $LogFile
  Started  : $StartedAt
$Sep
"@

Write-Host $Banner -ForegroundColor Cyan
$Banner | Out-File -FilePath $LogFile -Encoding UTF8

# --- Check Docker containers ------------------------------------------------
Write-Host "[CHECK] Verifying Docker containers..." -ForegroundColor Yellow

$services = @('postgres', 'redis')
foreach ($svc in $services) {
    $running = docker ps --filter "name=$svc" --format "{{.Names}}" 2>$null
    if ($running) {
        Write-Host "  OK  $svc container: $running" -ForegroundColor Green
    } else {
        Write-Host "  WARN  '$svc' container may not be running. Run: docker compose up -d" -ForegroundColor Yellow
    }
}

# --- Run Jest ---------------------------------------------------------------
Write-Host ""
Write-Host "[RUN] Starting Jest full test suite..." -ForegroundColor Yellow
Write-Host "  Config : test/jest-full.json"
Write-Host "  Flags  : --runInBand --verbose --forceExit"
Write-Host "  Log    : $LogFile"
Write-Host ""

Push-Location $Root
$StartTime = Get-Date

$JestArgs = @(
    '--no-deprecation',
    'node_modules\jest\bin\jest.js',
    '--config', '.\test\jest-full.json',
    '--runInBand',
    '--verbose',
    '--forceExit'
)

$ExitCode = 0

# Collect all output lines (stdout + stderr merged via 2>&1)
$lines = & node @JestArgs 2>&1
$ExitCode = $LASTEXITCODE

# Print to terminal and write to log file (UTF-8, no BOM)
$utf8NoBom = New-Object System.Text.UTF8Encoding $false
$writer = New-Object System.IO.StreamWriter($LogFile, $true, $utf8NoBom)
try {
    foreach ($line in $lines) {
        $text = "$line"   # coerce ErrorRecord objects to plain string
        Write-Host $text
        $writer.WriteLine($text)
    }
} finally {
    $writer.Close()
}

$EndTime  = Get-Date
$Duration = [int]($EndTime - $StartTime).TotalSeconds

Pop-Location

# --- Copy to latest ---------------------------------------------------------
Copy-Item -Path $LogFile -Destination $LatestLog -Force

# --- Summary ----------------------------------------------------------------
$FinishedAt = Get-Date -Format 'yyyy-MM-dd HH:mm:ss'
$Status = if ($ExitCode -eq 0) { 'PASSED' } else { 'FAILED' }

$Summary = @"

$Sep
  TEST RUN $Status
  Duration  : ${Duration}s
  Exit Code : $ExitCode
  Finished  : $FinishedAt
  Log file  : $LogFile
  Latest    : $LatestLog
$Sep
"@

$Color = if ($ExitCode -eq 0) { 'Green' } else { 'Red' }
Write-Host $Summary -ForegroundColor $Color
$Summary | Out-File -FilePath $LogFile -Encoding UTF8 -Append

if ($ExitCode -eq 0) {
    Write-Host "ALL TESTS PASSED" -ForegroundColor Green
} else {
    Write-Host "SOME TESTS FAILED - see log file for details:" -ForegroundColor Red
    Write-Host "  $LogFile" -ForegroundColor Yellow
}

exit $ExitCode
