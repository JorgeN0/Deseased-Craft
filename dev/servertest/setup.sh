#!/usr/bin/env bash
# Prepares testserver/ (ignored by git) for run.sh: Java 17, Forge 47.4.0 and the pack from the full-backup branch. About 1.5 GB.
# Needs git, curl and Linux x64. Starting the server accepts the Minecraft EULA (https://aka.ms/MinecraftEULA).
set -euo pipefail
cd "$(dirname "$0")/../.."
if [[ -e testserver/srv/libraries ]]; then echo "testserver/ is ready"; exit 0; fi
mkdir -p testserver/dl testserver/srv testserver/jdk17
curl -sSfL -o testserver/dl/jdk17.tgz https://api.adoptium.net/v3/binary/latest/17/ga/linux/x64/jdk/hotspot/normal/eclipse
tar xzf testserver/dl/jdk17.tgz -C testserver/jdk17 --strip-components=1
curl -sSfL -o testserver/dl/forge.jar https://maven.minecraftforge.net/net/minecraftforge/forge/1.20.1-47.4.0/forge-1.20.1-47.4.0-installer.jar
git rev-parse -q --verify origin/full-backup > /dev/null || git fetch --depth 1 origin full-backup:refs/remotes/origin/full-backup
git archive origin/full-backup mods config defaultconfigs kubejs tacz data generated_datapacks local customnpcs | tar x -C testserver/srv
(cd testserver/srv && ../jdk17/bin/java -jar ../dl/forge.jar --installServer > ../dl/install.log 2>&1)
echo "testserver/ is ready"
