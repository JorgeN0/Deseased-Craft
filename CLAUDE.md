# Working on this repo

KubeJS 6 scripts and config edits for the DeceasedCraft modpack (Minecraft 1.20.1 Forge). Read `notes/NOTES.md` before changing a script. It is a running log, so later entries override earlier ones.

## Rules
- Use `let`, never `const`, in `injury_fusion` scripts: this pack's Rhino throws "redeclaration" when a `const` in a loop body runs twice.
- Call Minecraft methods through the `MC(obj, 'name', args...)` helper in each script. Copy it into new scripts with `dev/tools/inject_mc.js`.
- Each script has its own scope. Load every Java class in the file that uses it.
- Before building a feature, check whether a mod in `dev/modlist.txt`, or one on CurseForge or Modrinth, already does it. Report that first, then build only the gap.
- Do not update TaCZ: five add-ons depend on 1.1.6.
- `.gitignore` ignores everything by default. When you edit another pack file, add it there.
- This repo is public. Keep personal details, saves, logs and mod jars out of it.

## Testing
- `bash dev/run_tests.sh` runs every offline test. Run it before each commit.
- The tests use a fake game. Only the user can run the real one, so say "not tested in-game" until they have.
- The jars, saves and logs are only on the user's PC. Tools that need them (`check_ids`, `check_refs`, `risky_calls`, `wrap_mc`, `player_state`, the `watch_*` scripts) do not work in a cloud session.

## Getting changes into the game
The user's CurseForge instance folder is a clone of this repo. After a change reaches `main`, run `git pull` there with the game closed. Server scripts load when the world is reopened; startup scripts and most configs need a full game restart.

## Status (paused 2026-12-13)
Confirmed in-game: body figure, per-part damage, injuries clearing on respawn.

Open:
1. Gore has never been tested in-game. `gore.js` logs each check to `logs/kubejs/server.log`.
2. `restoreLimbsOnDeath` was turned on after a spawn with a missing leg; not tested yet.
3. Apocalypse Now soldiers and looters should shoot (Mobs TACZ) but only fight hand to hand. Not investigated.
