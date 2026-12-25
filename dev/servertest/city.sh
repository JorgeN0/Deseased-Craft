#!/usr/bin/env bash
# Generates a city on a real server and measures its street ramps (city.py).
#   bash dev/servertest/city.sh CHUNKX CHUNKZ [realcities jar]
set -euo pipefail
[[ $# -ge 2 ]] || { echo "usage: $0 CHUNKX CHUNKZ [realcities jar]" >&2; exit 2; }
cx=$1 cz=$2
jar=$(realpath -e "${3:-$(dirname "$0")/../../mods/realcities.jar}")
cd "$(dirname "$0")/../.."
root=$PWD
here=$root/dev/servertest
[[ -d testserver/srv ]] || { echo "no testserver/srv; see dev/servertest/README.md" >&2; exit 1; }
export PATH="$root/testserver/jdk17/bin:$PATH"
run=$(mktemp -d "$root/testserver/run.XXXXXXXX")
echo "run folder: $run"
cp -a --reflink=auto testserver/srv/. "$run/"
mkdir "$run/backup-scripts"
for old in "$run"/kubejs/server_scripts/injury_fusion "$run"/kubejs/startup_scripts/injury_fusion*.js; do
  if [[ -e "$old" ]]; then mv "$old" "$run/backup-scripts/"; fi
done
cp -a kubejs config defaultconfigs mods "$run/"
cp "$jar" "$run/mods/realcities.jar"
cd "$run"
mkdir disabled
for file in mods/*.jar; do
  if grep -Eiqf "$here/client.txt" <<< "${file##*/}"; then mv "$file" disabled/; fi
done
sed -i "s/^bind_address=.*/bind_address=127.0.0.1/" config/voicechat/voicechat-server.properties
echo eula=true > eula.txt
# max-tick-time: generating many forced chunks can stall a tick for longer than the watchdog allows
cat > server.properties <<'PROPS'
server-ip=127.0.0.1
server-port=25593
online-mode=false
enable-query=false
enable-rcon=false
view-distance=3
simulation-distance=3
level-seed=20261223
generate-structures=false
spawn-protection=0
max-tick-time=-1
PROPS

pid=
fail() {
  echo "city.sh: $1" >&2
  grep -E 'ERROR|FATAL|Exception|Caused by' console.log 2>/dev/null | tail -20 >&2 || true
  exit 1
}
# Only the server started here: flock's child is timeout, which passes the signal on to java
cleanup() {
  if [[ -n $pid ]] && kill -0 "$pid" 2>/dev/null; then pkill -TERM -P "$pid" || kill "$pid" || true; wait "$pid" || true; fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM
mkfifo stdin
exec 3<>stdin
flock /tmp/deceasedcraft-testserver.lock timeout -k 20s 900s java -Xmx5G -XX:ActiveProcessorCount=4 \
  "-Drealcities.dump=$cx,$cz,16" @libraries/net/minecraftforge/forge/1.20.1-47.4.0/unix_args.txt nogui <stdin >console.log 2>&1 3>&- &
pid=$!
send() { kill -0 "$pid" 2>/dev/null || fail "the server exited early"; echo "$1" >&3; }
until grep -q 'Done (' console.log; do
  kill -0 "$pid" 2>/dev/null || fail "the server exited before it was ready"
  sleep 5
done
x1=$(((cx - 8) * 16)) x2=$(((cx + 8) * 16 + 15))
for z in $(seq $((cz - 8)) 6 $((cz + 8))); do
  last=$((z + 5 < cz + 8 ? z + 5 : cz + 8))
  send "forceload add $x1 $((z * 16)) $x2 $((last * 16 + 15))"
done
count=0 end=$((SECONDS + 600))
while ((count < 289 && SECONDS < end)); do
  sleep 10
  send "save-all flush"
  sleep 2
  count=$(python3 "$here/city.py" --count world/region "$cx" "$cz")
  echo "full chunks: $count/289"
done
send stop
status=0
wait "$pid" || status=$?
pid=
((status == 0)) || fail "the server ended with status $status"
((count == 289)) || fail "only $count of 289 chunks after 10 minutes"
[[ -f dump_${cx}_$cz.csv ]] || fail "no dump_${cx}_$cz.csv (is the Lost Cities profile deceasedcraft_onlycities?)"
python3 "$here/city.py" world/region "dump_${cx}_$cz.csv"
