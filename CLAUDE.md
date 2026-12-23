# Working on this repo

KubeJS 6 scripts and config edits for the DeceasedCraft modpack (Minecraft 1.20.1 Forge). Read `notes/NOTES.md` before changing a script. It is a running log, so later entries override earlier ones.

## Rules
- Use `let`, never `const`, in `injury_fusion` scripts: this pack's Rhino throws "redeclaration" when a `const` in a loop body runs twice.
- Call Minecraft methods through the `MC(obj, 'name', args...)` helper in each script. Copy it into new scripts with `dev/tools/inject_mc.js`.
- Each script has its own scope. Load every Java class in the file that uses it.
- Before building a feature, check whether a mod in `dev/modlist.txt`, or one on CurseForge or Modrinth, already does it. Report that first, then build only the gap.
- Do not update TaCZ: five add-ons depend on 1.1.6.
- `.gitignore` ignores everything by default. When you edit another pack file, add it there.
- Keep saves, logs and mod jars off `main`, so it stays small. They live on the `full-backup` branch, a snapshot of the whole instance. The one exception is `mods/realcities.jar`, our own small add-on, so that `git pull` delivers it: rebuild it with `dev/realcities/build.sh` and commit it after every change in `dev/realcities/src` or `resources`.

## Testing
- `bash dev/run_tests.sh` runs every offline test. Run it before each commit.
- The tests use a fake game. Only the user can run the real one, so say "not tested in-game" until they have.
- The mod jars, world and logs are on the `full-backup` branch (about 900 MB). To look inside one mod, fetch just that file: `git fetch --depth 1 --filter=blob:none origin full-backup`, then `git show FETCH_HEAD:mods/<name>.jar > /tmp/mod.jar`. The snapshot can be older than what is on the user's PC.
- The `watch_*` scripts only work on the user's PC while the game runs.

## Getting changes into the game
The user's CurseForge instance folder is a clone of this repo. After a change reaches `main`, run `git pull` there with the game closed. Server scripts load when the world is reopened; startup scripts and most configs need a full game restart.

## Status (2026-12-23)
Confirmed in-game: body figure, per-part damage, injuries clearing on respawn.

Open:
1. Gore has never been tested in-game. `gore.js` logs each check to `logs/kubejs/server.log`.
2. `restoreLimbsOnDeath` was turned on after a spawn with a missing leg; not tested yet.
3. Apocalypse Now soldiers and looters should shoot (Mobs TACZ) but only fight hand to hand. Not investigated.
4. City edges: land beside cities now meets street level (Lost Cities profile, see notes). Needs a new world or unexplored land; not tested in-game.
5. `nests.js` replaces spawner blocks with a fixed number of zombies per room (see notes). Logs `nests:` lines to `logs/kubejs/server.log`; not tested in-game.
6. More biomes (Regions Unexplored, smaller biome size, city districts in `city_biomes.js`). The user has to add the mod jar first, and it needs a new world; not tested in-game.
7. Realistic cities by region with farmland (`dev/realcities`, a small add-on mod; see notes). Runs on a test server with the pack; not tested in the user's game. Needs `mods/realcities.jar` (in this repo) and a new world. Open: no American shopping street found in the test city, and pack houses with curved roofs left in Nordic suburbs.
8. Cities that follow the land (ramps, terraces, soft edges) reached `main` in PR #1. The follow-up for adjacent crossings passes the offline tests. It still needs a new world for visual checks and generation timings. See `notes/WHATS_LEFT.md` for the seed and coordinates.
