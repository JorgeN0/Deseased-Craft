#!/usr/bin/env bash
# Watch a DeceasedCraft session: crashes, mod load failures, script errors, lag, memory setting, game exit.
I="$(cd "$(dirname "$0")/../.." && pwd)"
L="$I/logs"
running=$(powershell -NoProfile -Command "@(Get-CimInstance Win32_Process -Filter \"Name='javaw.exe' or Name='java.exe'\" | Where-Object { \$_.CommandLine -match 'DeceasedCraft' }).Count" 2>/dev/null | tr -d '\r')
start=0; [ "${running:-0}" -gt 0 ] && start=+1   # game already running: read its log from the top
[ -n "$FROM_NOW" ] && start=0                     # or only what happens from now on
(
  tail -n "$start" -F "$L/latest.log" 2>/dev/null | grep --line-buffered -a -E \
    "Crash report saved|Minecraft Crash Report|Exception in server tick loop|has failed to load|Failed to create mod instance|MixinApplyError|Mixin apply failed|Mixin .* failed|OutOfMemoryError|Can't keep up|Stopping server|Preparing spawn area: 100|Loaded [0-9]+/[0-9]+ KubeJS|\[(ERROR|FATAL)\]|Preparing spawn area: [0-9]+%|Saving and pausing|Exception caught" \
    | sed -u 's/^/[game] /' &
  tail -n "$start" -F "$L/kubejs/startup.log" "$L/kubejs/server.log" 2>/dev/null | grep --line-buffered -a -E \
    "\[(ERROR|WARN)\].*(injury_fusion|Error in)|\[injury_fusion\]|Loaded [0-9]+/[0-9]+ KubeJS (server|startup)" \
    | grep --line-buffered -v -E "Failed to parse recipe|getType\(\) via getEntityType" | sed -u 's/^/[kubejs] /' &
  # Game process: report the memory it got, and when it closes
  seen=0
  while true; do
    cl=$(powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \"Name='javaw.exe' or Name='java.exe'\" | Where-Object { \$_.CommandLine -match 'DeceasedCraft' } | Select-Object -First 1).CommandLine" 2>/dev/null | tr -d '\r')
    if [ -n "$cl" ] && [ "$seen" = 0 ]; then seen=1; echo "[process] game running with $(echo "$cl" | grep -o -E '\-Xmx[0-9]+[mMgG]' | head -1)"; fi
    if [ -z "$cl" ] && [ "$seen" = 1 ]; then echo "[process] game closed"; seen=2; fi
    sleep 15
  done &
  wait
) | awk '{k=$0; gsub(/[0-9]+/,"N",k); if(!(k in s) && n<150){s[k]=1; n++; print substr($0,1,300); fflush()}}'
