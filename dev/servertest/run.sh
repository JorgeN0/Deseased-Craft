#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
root=$PWD
src=${DC_PACK:-"$root/../Deseased-Craft-testing-on-deceased-craft-claude/testserver"}
if [[ ! -d testserver/srv ]]; then
  if [[ -d $src/srv ]]; then mkdir -p testserver; cp -a --reflink=auto "$src"/{srv,jdk17} testserver/; else bash dev/servertest/setup.sh; fi
fi
export PATH="$root/testserver/jdk17/bin:$PATH"
here=$root/dev/servertest
run=$(mktemp -d "$root/testserver/run.XXXXXXXX")
ln -sfn "$run" testserver/latest
cp -a --reflink=auto testserver/srv/. "$run/"
# Never let a deleted checkout script fall back to its old backup version.
mkdir "$run/backup-scripts"
for old in "$run"/kubejs/server_scripts/injury_fusion "$run"/kubejs/startup_scripts/injury_fusion*.js; do
  if [[ -e "$old" ]]; then mv "$old" "$run/backup-scripts/"; fi
done
cp -a kubejs config defaultconfigs mods "$run/"
cd "$run"
mkdir disabled
for file in mods/*.jar; do
  if grep -Eiqf "$here/client.txt" <<< "${file##*/}"; then mv "$file" disabled/; fi
done
sed -i "s/^bind_address=.*/bind_address=127.0.0.1/" config/voicechat/voicechat-server.properties
echo eula=true > eula.txt
cat > server.properties <<'PROPS'
server-ip=127.0.0.1
server-port=25593
online-mode=false
enable-query=false
enable-rcon=false
view-distance=3
simulation-distance=3
level-seed=9876
generate-structures=false
spawn-protection=0
PROPS
cp "$here/tick.js" kubejs/server_scripts/dc_tick.js
node "$root/dev/tools/inject_mc.js" kubejs/server_scripts/injury_fusion/limbs.js kubejs/server_scripts/dc_tick.js >/dev/null
mkdir -p classes/META-INF
cp "$here/mods.toml" classes/META-INF/
cp=$(find libraries -name '*.jar' ! -name '*-slim*' ! -name '*-extra*' ! -name '*unpacked*' | paste -sd:)
cp="$cp:$(echo mods/tacz-1*.jar)"
javac -proc:none --release 17 -cp "$cp" -d classes "$here"/*.java
jar cf mods/dcprobe.jar -C classes .
if [[ ${1:-} == --broken ]]; then echo 'let x = ;' > kubejs/server_scripts/dc_broken.js; fi
status=0
flock /tmp/deceasedcraft-testserver.lock timeout -k 20s 300s java -Xmx5G -XX:ActiveProcessorCount=4 @libraries/net/minecraftforge/forge/1.20.1-47.4.0/unix_args.txt nogui </dev/null >console.log 2>&1 || status=$?
python3 "$here/report.py" .
exit "$status"
