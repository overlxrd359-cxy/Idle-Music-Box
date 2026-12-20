<#
.SYNOPSIS
Reproducible Stealth Mode resource benchmark for Windows.
.DESCRIPTION
Launch Idle Music Box, start playing a track, enter Stealth Mode (destroy WebView2),
then run: pwsh -File scripts/bench-stealth.ps1 -DurationSeconds 60
#>
param(
  [int]$DurationSeconds = 60,
  [string]$ProcessName = "Idle Music Box"
)

$proc = Get-Process -Name $ProcessName -ErrorAction SilentlyContinue | Select-Object -First 1
if (-not $proc) {
  Write-Error "Process '$ProcessName' not found. Launch the app and enter Stealth Mode first."
  exit 1
}

$os = [System.Environment]::OSVersion.VersionString
$cores = [Environment]::ProcessorCount
Write-Host "Benchmarking '$ProcessName' (PID $($proc.Id)) for ${DurationSeconds}s on $os ($cores logical cores)..."

$wsSamples = @()
$startCpu = $proc.TotalProcessorTime.TotalSeconds
$sw = [System.Diagnostics.Stopwatch]::StartNew()

for ($i = 1; $i -le $DurationSeconds; $i++) {
  $proc.Refresh()
  if ($proc.HasExited) {
    Write-Error "Process exited early at sample $i."
    exit 1
  }
  $wsSamples += ($proc.WorkingSet64 / 1MB)
  Start-Sleep -Seconds 1
}

$sw.Stop()
$proc.Refresh()
$cpuDelta = $proc.TotalProcessorTime.TotalSeconds - $startCpu
$avgCpuPct = ($cpuDelta / ($sw.Elapsed.TotalSeconds * $cores)) * 100.0

$stats = $wsSamples | Measure-Object -Average -Minimum -Maximum
Write-Host ("Samples: {0}" -f $stats.Count)
Write-Host ("WorkingSet (MB): avg={0:N2}  min={1:N2}  max={2:N2}" -f $stats.Average, $stats.Minimum, $stats.Maximum)
Write-Host ("CPU (%):         avg={0:N2}%" -f $avgCpuPct)
