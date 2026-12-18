# Full backup of the DeceasedCraft instance (snapshot, 2026-12-18)

The whole instance folder: mods, gun packs, world, settings, resource packs, shaders, logs, crash reports and the injury_fusion scripts. Day-to-day work happens on the `main` branch, not here.

## Restore on a PC
1. In CurseForge, create a custom Minecraft **1.20.1** profile with **Forge 47.4.0**. Do not launch it.
2. Download this branch: `git clone --single-branch -b full-backup https://github.com/JorgeN0/Deseased-Craft.git`
3. Copy everything in it except the `.git` folder and `minecraftinstance.json` (it holds the old PC's paths) into the profile's folder (three dots, Open Folder).
4. Give the profile about 10 GB of memory in its Profile Options, then launch.

If the `main` branch is newer, copy its files over the top afterwards.
