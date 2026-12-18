#!/usr/bin/env bash
# Watch injuries as they happen: injury chat messages, deaths, world reloads, and the player's saved injury
# state each time the game saves (pressing Esc in singleplayer saves).
I="$(cd "$(dirname "$0")/../.." && pwd)"
T="$I/dev/tools"
(
  tail -n 0 -F "$I/logs/latest.log" 2>/dev/null | grep --line-buffered -a -E "\[CHAT\]|Saving and pausing" \
    | grep --line-buffered -a -v -E "BeforeConstant|LdcInsn|has made the advancement|horde building|Press .*F7|Voice Chat" &
  tail -n 0 -F "$I/logs/kubejs/server.log" 2>/dev/null | grep --line-buffered -a -E "Loaded [0-9]+/[0-9]+ KubeJS server|\[(ERROR|WARN)\].*injury_fusion|\[injury_fusion\] gore" &
  wait
) | while IFS= read -r line; do
  echo "$line" | cut -c1-240
  case "$line" in
    *"Saving and pausing"*)
      sleep 2
      node "$T/player_state.js" "$I/saves" 2>&1 | grep -v -E "if_in_waste|if_prev_limbs|if_blood_band" | sed 's/^/   /'
      ;;
  esac
done
