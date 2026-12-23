<#
.SYNOPSIS
Reproducible Stealth Mode resource benchmark for Windows.
.DESCRIPTION
Methodology (aligned with scripts/bench-stealth.sh on macOS):
  - CPU (%): exact cumulative process TotalProcessorTime delta divided by elapsed
    wall-clock seconds, reported both normalized by logical cores (total machine %,
    matching Windows Task Manager & bench-stealth.sh) and per-core % (1 core = 100%).
  - Memory: WorkingSet64 (resident set) and PrivateMemorySize64 sampled every 1 second.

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
$privSamples = @()
$startCpu = $proc.TotalProcessorTime.TotalSeconds
$sw = [System.Diagnostics.Stopwatch]::StartNew()

for ($i = 1; $i -le $DurationSeconds; $i++) {
  $proc.Refresh()
  if ($proc.HasExited) {
    Write-Error "Process exited early at sample $i."
    exit 1
  }
  $wsSamples += ($proc.WorkingSet64 / 1MB)
  $privSamples += ($proc.PrivateMemorySize64 / 1MB)
  Start-Sleep -Seconds 1
}

$sw.Stop()
$proc.Refresh()
$elapsed = [Math]::Max($sw.Elapsed.TotalSeconds, 0.001)
$cpuDelta = [Math]::Max($proc.TotalProcessorTime.TotalSeconds - $startCpu, 0.0)
$totalCpuPct = ($cpuDelta / ($elapsed * $cores)) * 100.0
$coreCpuPct = ($cpuDelta / $elapsed) * 100.0

$wsStats = $wsSamples | Measure-Object -Average -Minimum -Maximum
$privStats = $privSamples | Measure-Object -Average -Minimum -Maximum
Write-Host ("Samples: {0} (elapsed={1:N2}s, logical_cores={2})" -f $wsStats.Count, $elapsed, $cores)
Write-Host ("Memory (WorkingSet MB): avg={0:N2}  min={1:N2}  max={2:N2}" -f $wsStats.Average, $wsStats.Minimum, $wsStats.Maximum)
Write-Host ("Memory (Private MB):    avg={0:N2}  min={1:N2}  max={2:N2}" -f $privStats.Average, $privStats.Minimum, $privStats.Maximum)
Write-Host ("CPU (total machine %):  avg={0:N2}%" -f $totalCpuPct)
Write-Host ("CPU (single-core %):    avg={0:N2}%" -f $coreCpuPct)
