#!/usr/bin/env bash
# Runs every offline test, several at a time (JOBS=1 for one by one), and prints the results in a fixed order. Needs Node, and a JDK (17 or newer) for the city plan; the game is not involved.
cd "$(dirname "$0")/.." || exit 1
F=kubejs/server_scripts/injury_fusion; U=kubejs/startup_scripts; fail=0; n=0; D=$(mktemp -d); trap 'rm -rf "$D"' EXIT; JOBS=${JOBS:-$(nproc 2>/dev/null || echo 2)}
slot() { while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do wait -n; done; }
check() { local name="$1" out; shift; if out=$(node "$@" 2>&1) && ! grep -qE "FAIL|Error:" <<<"$out"; then echo "ok    $name  ($(tail -n 1 <<<"$out" | cut -c1-110))"; else echo "FAIL  $name"; sed 's/^/      /' <<<"$out" | tail -n 25; fi; }
run() { slot; n=$((n + 1)); check "$@" > "$D/$(printf %03d $n)" & }
for f in "$F"/*.js "$U"/injury_fusion*.js; do node --check "$f" || fail=1; done
run limbs+medical dev/sim/sim3.js "$F/limbs.js" "$F/medical.js" "$F"
run base         dev/sim/sim4.js "$F/base.js" "$F/tags.js" "$U/injury_fusion_noise.js"
run bullets      dev/sim/sim5.js
run gore         dev/sim/sim_gore.js "$F/mob_body.js" "$F/gore.js"
run hud          dev/sim/sim_hud.js "$F/hud.js" "$F/mob_body.js"
run hunt         dev/sim/sim_hunt.js "$U/injury_fusion_zombie_targets.js" "$F/hunt.js"
run shotsfired   dev/sim/sim_shotsfired.js "$U/injury_fusion_shotsfired_fix.js"
run nests        dev/sim/sim_nests.js "$F/nests.js"
run spawn-guns   dev/sim/sim_spawn_guns.js
run engine       dev/sim/test_engine.js "$F" "$U"/injury_fusion*.js
run city-palette dev/sim/test_city_palette.js kubejs/data/deceasedcraft/lostcities/palettes/common.json
run city-biomes  dev/sim/test_city_biomes.js "$F/city_biomes.js" config/regions_unexplored/ru-common.toml config/biomespawnpoint/spawnbiomes.txt config/biomesize.json
run plants       dev/sim/test_plants.js kubejs/data/injury_fusion
run city-styles  dev/sim/test_city_styles.js kubejs/data/injury_fusion/lostcities/citystyles config/lostcities/profiles/deceasedcraft_onlycities.json dev/realcities
slot; n=$((n + 1)); { out=$(python3 dev/servertest/test_report.py 2>&1) && echo "ok    server-report" || { echo "FAIL  server-report"; tail -n 25 <<<"$out" | sed 's/^/      /'; }; } > "$D/$(printf %03d $n)" &
n=$((n + 1)); plan="$D/$(printf %03d $n)"
if command -v javac >/dev/null; then
  mkdir "$D/plan"
  if out=$(javac -proc:none -d "$D/plan" dev/realcities/src/realcities/Planner.java dev/realcities/test/PlannerTest.java 2>&1); then
    parts=$(java -cp "$D/plan" PlannerTest parts 2>/dev/null)
    for ((i = 0; i < parts; i++)); do slot; { java -cp "$D/plan" PlannerTest $i > "$D/plan/$i.out" 2>&1 && touch "$D/plan/$i.ok"; } & done
  else echo "$out" > "$D/plan/0.out"; parts=1; fi
fi
for f in base bullets gore hud hunt limbs medical mob_body nests; do run "mc-helper $f" dev/tools/test_mc.js "$F/$f.js"; done
wait
if [ ! -d "$D/plan" ]; then echo "skip  city-plan (no JDK)" > "$plan"
elif [ "${parts:-0}" -gt 0 ] && [ "$(ls "$D"/plan/*.ok 2>/dev/null | wc -l)" = "$parts" ]; then echo "ok    city-plan  ($parts parts)" > "$plan"
else { echo "FAIL  city-plan"; for ((i = 0; i < ${parts:-0}; i++)); do [ -e "$D/plan/$i.ok" ] || tail -n 25 "$D/plan/$i.out" | sed 's/^/      /'; done; } > "$plan"; fi
cat "$D"/[0-9][0-9][0-9]
[ "$(cat "$D"/[0-9][0-9][0-9] | grep -cE '^(ok|skip|FAIL) ')" = "$n" ] || { echo "FAIL  a test gave no result"; fail=1; }
grep -q '^FAIL' "$D"/[0-9][0-9][0-9] && fail=1
exit $fail
