#!/usr/bin/env bash
# Reproducible Stealth Mode resource benchmark for macOS.
# Usage:
#   1. Launch Idle Music Box, start playing a track, then enter Stealth Mode (destroy WebView).
#   2. Run: ./scripts/bench-stealth.sh [duration_secs] [process_name]

set -euo pipefail

DURATION="${1:-60}"
PROC_NAME="${2:-Idle Music Box}"

PID="$(pgrep -x "$PROC_NAME" | head -n 1 || true)"
if [[ -z "$PID" ]]; then
  echo "Process '$PROC_NAME' not found. Launch the app and enter Stealth Mode first." >&2
  exit 1
fi

echo "Benchmarking '$PROC_NAME' (PID $PID) for ${DURATION}s (1s interval)..."
echo "OS: $(sw_vers -productName) $(sw_vers -productVersion) ($(uname -m))"

RSS_SUM=0
RSS_MIN=999999999
RSS_MAX=0
CPU_SUM=0
SAMPLES=0

for ((i = 1; i <= DURATION; i++)); do
  LINE="$(ps -o rss=,%cpu= -p "$PID" 2>/dev/null || true)"
  if [[ -z "$LINE" ]]; then
    echo "Process exited early at sample $i." >&2
    exit 1
  fi
  RSS_KB="$(echo "$LINE" | awk '{print $1}')"
  CPU_PCT="$(echo "$LINE" | awk '{print $2}')"

  RSS_SUM=$((RSS_SUM + RSS_KB))
  (( RSS_KB < RSS_MIN )) && RSS_MIN=$RSS_KB
  (( RSS_KB > RSS_MAX )) && RSS_MAX=$RSS_KB
  CPU_SUM="$(awk -v a="$CPU_SUM" -v b="$CPU_PCT" 'BEGIN { printf "%.4f", a + b }')"
  SAMPLES=$((SAMPLES + 1))
  sleep 1
done

awk -v sum="$RSS_SUM" -v min="$RSS_MIN" -v max="$RSS_MAX" -v cpu="$CPU_SUM" -v n="$SAMPLES" '
BEGIN {
  printf "Samples: %d\n", n
  printf "RSS (MB): avg=%.2f  min=%.2f  max=%.2f\n", (sum / n) / 1024.0, min / 1024.0, max / 1024.0
  printf "CPU (%%):  avg=%.2f%%\n", cpu / n
}'
