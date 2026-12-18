# Full backup of the DeceasedCraft instance (snapshot, 2026-12-18)

Mods, gun packs, world, settings, resource packs, shaders and the injury_fusion scripts. Day-to-day work happens on the `main` branch, not here.

## Restore on a PC
1. In CurseForge, create a custom Minecraft **1.20.1** profile with **Forge 47.4.0**. Do not launch it.
2. Download this branch: `git clone --single-branch -b full-backup https://github.com/JorgeN0/Deseased-Craft.git`
3. Copy everything in it except the `.git` folder into the profile's folder (three dots, Open Folder).
4. Give the profile about 10 GB of memory in its Profile Options, then launch.

If the `main` branch is newer, copy its files over the top afterwards.

Left out on purpose: logs, crash reports, screenshots, the server list, player name caches and CurseForge's own profile file.
