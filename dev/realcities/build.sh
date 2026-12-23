#!/usr/bin/env bash
# Builds realcities.jar. Usage: build.sh <Forge 1.20.1 server folder with libraries/> <lostcities jar> <output jar>
# For changes internal to Planner.java only: build.sh --planner-only <output jar>
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); out=$(mktemp -d); trap 'rm -rf "$out" "$out.mf"' EXIT
if [[ "$1" == --planner-only ]]; then
  # Reuse the Forge classes from the shipped jar. Changes to the Planner API need a full build.
  target=$2
  (cd "$out" && jar xf "$here/../../mods/realcities.jar" realcities)
  rm "$out"/realcities/Planner.class "$out"/realcities/Planner\$*.class
  javac -nowarn -proc:none --release 17 -d "$out" "$here"/src/realcities/Planner.java
else
  target=$3
  cp=$(find "$1/libraries" -name '*.jar' ! -name '*-slim*' ! -name '*-extra*' ! -name '*unpacked*' | tr '\n' ':')$2
  javac -nowarn -proc:none --release 17 -cp "$cp" -d "$out" "$here"/src/realcities/*.java "$here"/src/realcities/mixin/*.java
fi
cp -r "$here"/resources/. "$out"
printf 'Implementation-Version: 1.1.0\nMixinConfigs: realcities.mixins.json\n' > "$out.mf"
jar --create --file "$target" --manifest "$out.mf" --date 2026-12-23T00:00:00Z -C "$out" .
