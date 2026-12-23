#!/usr/bin/env bash
# Reproducible Stealth Mode resource benchmark for macOS.
# Methodology (aligned with scripts/bench-stealth.ps1 on Windows):
#   - CPU (%): exact cumulative process CPU time delta (`ps -o cputime=`) divided by
#     elapsed wall-clock seconds, reported both normalized by logical cores (total
#     machine %, matching Windows Task Manager & bench-stealth.ps1) and per-core %
#     (matching macOS Activity Monitor). Avoids `ps %cpu`'s 1-minute decaying lag.
#   - Memory: Resident Set Size (`ps -o rss=`, in MB) sampled every 1 second.
#
# Usage:
#   1. Launch Idle Music Box, start playing a track, then enter Stealth Mode (destroy WKWebView).
#   2. Run: ./scripts/bench-stealth.sh [duration_secs] [process_name]

set -euo pipefail

DURATION="${1:-60}"
PROC_NAME="${2:-Idle Music Box}"

parse_cputime_secs() {
  # Parse macOS `ps -o cputime=` formats: M:SS.cc, H:MM:SS.cc, or D-HH:MM:SS.cc
  awk -v raw="$1" '
  BEGIN {
    gsub(/^[ \t]+|[ \t]+$/, "", raw)
    days = 0
    if (index(raw, "-") > 0) {
      split(raw, dparts, "-")
      days = dparts[1] + 0
      raw = dparts[2]
    }
    n = split(raw, t, ":")
    if (n == 3) {
      secs = days * 86400 + t[1] * 3600 + t[2] * 60 + t[3]
    } else if (n == 2) {
      secs = days * 86400 + t[1] * 60 + t[2]
    } else {
      secs = raw + 0
    }
    printf "%.6f\n", secs
  }'
}

now_secs() {
  /usr/bin/perl -MTime::HiRes=time -e 'printf "%.6f\n", time'
}

PID="$(pgrep -x "$PROC_NAME" | head -n 1 || true)"
if [[ -z "$PID" ]]; then
  echo "Process '$PROC_NAME' not found. Launch the app and enter Stealth Mode first." >&2
  exit 1
fi

CORES="$(sysctl -n hw.logicalcpu)"
OS_INFO="$(sw_vers -productName) $(sw_vers -productVersion) ($(uname -m))"
echo "Benchmarking '$PROC_NAME' (PID $PID) for ${DURATION}s on ${OS_INFO} (${CORES} logical cores)..."

START_CPU_RAW="$(ps -o cputime= -p "$PID" 2>/dev/null || true)"
if [[ -z "$START_CPU_RAW" ]]; then
  echo "Failed to read initial CPU time for PID $PID." >&2
  exit 1
fi
START_CPU="$(parse_cputime_secs "$START_CPU_RAW")"
START_WALL="$(now_secs)"

RSS_SUM=0
RSS_MIN=999999999
RSS_MAX=0
SAMPLES=0

for ((i = 1; i <= DURATION; i++)); do
  RSS_KB="$(ps -o rss= -p "$PID" 2>/dev/null | awk '{print $1}' || true)"
  if [[ -z "$RSS_KB" ]]; then
    echo "Process exited early at sample $i." >&2
    exit 1
  fi

  RSS_SUM=$((RSS_SUM + RSS_KB))
  (( RSS_KB < RSS_MIN )) && RSS_MIN=$RSS_KB
  (( RSS_KB > RSS_MAX )) && RSS_MAX=$RSS_KB
  SAMPLES=$((SAMPLES + 1))
  sleep 1
done

END_WALL="$(now_secs)"
END_CPU_RAW="$(ps -o cputime= -p "$PID" 2>/dev/null || true)"
if [[ -z "$END_CPU_RAW" ]]; then
  echo "Process exited before final CPU sample." >&2
  exit 1
fi
END_CPU="$(parse_cputime_secs "$END_CPU_RAW")"

awk \
  -v sum="$RSS_SUM" \
  -v min="$RSS_MIN" \
  -v max="$RSS_MAX" \
  -v n="$SAMPLES" \
  -v start_cpu="$START_CPU" \
  -v end_cpu="$END_CPU" \
  -v start_wall="$START_WALL" \
  -v end_wall="$END_WALL" \
  -v cores="$CORES" '
BEGIN {
  elapsed = end_wall - start_wall
  if (elapsed <= 0) elapsed = 1
  cpu_delta = end_cpu - start_cpu
  if (cpu_delta < 0) cpu_delta = 0
  total_cpu_pct = (cpu_delta / (elapsed * cores)) * 100.0
  core_cpu_pct = (cpu_delta / elapsed) * 100.0
  printf "Samples: %d (elapsed=%.2fs, logical_cores=%d)\n", n, elapsed, cores
  printf "Memory (RSS MB):       avg=%.2f  min=%.2f  max=%.2f\n", (sum / n) / 1024.0, min / 1024.0, max / 1024.0
  printf "CPU (total machine %%): avg=%.2f%%\n", total_cpu_pct
  printf "CPU (single-core %%):   avg=%.2f%%\n", core_cpu_pct
}'
