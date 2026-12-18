# Deseased-Craft: injury_fusion

Custom survival scripts for the **DeceasedCraft - Urban Zombie Apocalypse** modpack (Minecraft 1.20.1, Forge 47.4.0, pack 5.10.17): per-limb injuries, amputation and prosthetics, infection, blood loss, gunshot wounds, gore, smarter zombies and a base system.

This is an add-on, not the modpack. Install DeceasedCraft from CurseForge first. The mod jars are not on `main`; the `full-backup` branch has a snapshot of the whole instance, with restore steps in its `RESTORE.md`. These five mods were added by hand on top of the pack:

- `cripple_player-1.20.1-forge-21.9.jar`
- `hardcorerevival-forge-1.20.1-12.0.14.jar`
- `mobstacz-1.0.0.jar` (not 1.1.1, which crashes with this pack's TaCZ)
- `neurolib-0.3.3-all.jar` (needed by Mobs TACZ)
- `dismemberment-0.4.8.jar`

## What is where

| Path | What it is |
|---|---|
| `kubejs/server_scripts/injury_fusion/` | the main scripts |
| `kubejs/startup_scripts/injury_fusion*.js` | items and startup hooks |
| `kubejs/data`, `kubejs/assets` | gun pools, damage types, loot, icons |
| `config`, `defaultconfigs`, `removals.js`, `gasmask_logics.js` | pack files we edited; the originals belong to the DeceasedCraft authors |
| `notes/NOTES.md` | everything learned so far |
| `dev/run_tests.sh` | offline tests (needs Node) |
| `dev/modlist.txt` | every jar in the working install |

Paths match the instance folder, so the repo can be cloned or copied straight over it.
