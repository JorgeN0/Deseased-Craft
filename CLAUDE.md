# Working on this repo

KubeJS 6 scripts and config edits for the DeceasedCraft modpack (Minecraft 1.20.1 Forge). Read `notes/NOTES.md` before changing a script. It is a running log, so later entries override earlier ones.

## Rules
- Use `let`, never `const`, in `injury_fusion` scripts: this pack's Rhino throws "redeclaration" when a `const` in a loop body runs twice.
- Call Minecraft methods through the `MC(obj, 'name', args...)` helper in each script. Copy it into new scripts with `dev/tools/inject_mc.js`.
- Each script has its own scope. Load every Java class in the file that uses it.
- Before building a feature, check whether a mod in `dev/modlist.txt`, or one on CurseForge or Modrinth, already does it. Report that first, then build only the gap.
- Do not update TaCZ: five add-ons depend on 1.1.6.
- `.gitignore` ignores everything by default. When you edit another pack file, add it there.
- Keep saves, logs and mod jars off `main`, so it stays small. They live on the `full-backup` branch, a snapshot of the whole instance. The one exception is `mods/realcities.jar`, our own small add-on (cities, and a fix for distant mobs that froze), so that `git pull` delivers it: rebuild it with `dev/realcities/build.sh` and commit it after every change in `dev/realcities/src` or `resources`.

## Testing
- `bash dev/run_tests.sh` runs every offline test. Run it before each commit.
- The offline tests use a fake game. `bash dev/servertest/run.sh` runs the scripts on a real Forge server with the pack (about 2 minutes); run it after every change to a script. Only the user can run the real game, so say "not tested in-game" until they have.
- The mod jars, world and logs are on the `full-backup` branch (about 900 MB). To look inside one mod, fetch just that file: `git fetch --depth 1 --filter=blob:none origin full-backup`, then `git show FETCH_HEAD:mods/<name>.jar > /tmp/mod.jar`. The snapshot can be older than what is on the user's PC.
- The `watch_*` scripts only work on the user's PC while the game runs.

## Getting changes into the game
The user's CurseForge instance folder is a clone of this repo. After a change reaches `main`, run `git pull` there with the game closed. Server scripts load when the world is reopened; startup scripts and most configs need a full game restart.

## Status (2026-12-25)
Confirmed in-game: body figure, per-part damage, injuries clearing on respawn.

Confirmed on the test server only, so still to be tried in the user's game:
1. Gore, bullet wounds, bleeding, `restoreLimbsOnDeath`.
2. `nests.js` puts a fixed number of zombies in rooms instead of spawner blocks. Before 2026-12-25 it placed none.
3. Apocalypse Now soldiers and looters get guns and shoot (`injury_fusion_spawn_guns.js`).
4. Realistic cities by region with farmland that follow the land (`dev/realcities`). Needs `mods/realcities.jar` (in this repo) and a new world. See `notes/WHATS_LEFT.md`.
5. Hits on mobs land on the arm, leg or head that was aimed at, and a crippled arm drops its weapon. Before 2026-12-25 arm shots and all melee hits counted as the torso.
6. Mobs at a distance react again (`MobMixin` in `dev/realcities`).

Not tested anywhere yet:
7. More biomes (Regions Unexplored). The user has to add the mod jar first, and it needs a new world.

Work is shared between Claude, Codex and Gemini: see `notes/TEAM.md`.
