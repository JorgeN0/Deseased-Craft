#!/usr/bin/env bash
# Builds realcities.jar. Usage: build.sh <Forge 1.20.1 server folder with libraries/> <lostcities jar> <output jar>
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); out=$(mktemp -d); trap 'rm -rf "$out"' EXIT
cp=$(find "$1/libraries" -name '*.jar' ! -name '*-slim*' ! -name '*-extra*' ! -name '*unpacked*' | tr '\n' ':')$2
javac -nowarn -proc:none --release 17 -cp "$cp" -d "$out" "$here"/src/realcities/*.java "$here"/src/realcities/mixin/*.java
cp -r "$here"/resources/. "$out"
printf 'Implementation-Version: 1.1.0\nMixinConfigs: realcities.mixins.json\n' > "$out.mf"
jar --create --file "$3" --manifest "$out.mf" --date 2026-12-23T00:00:00Z -C "$out" . && rm "$out.mf"
