# What's left (2026-12-23)

PR #1 merged the terrain changes into `main` at `8184705`. The full offline suite passed on that commit.
The crossing fix below is a follow-up. It is **not tested in-game**.

## 1. Cities that follow the land

Why: every neighbourhood (up to 256 blocks wide) had one street height, and up to 15 blocks of ground were cut or filled.

Written and compiled:
- `Planner.java`: a street height per chunk that follows the ground, no building on hillsides or in rivers, buildings as high as
  the street in front of them, fields in terraces, `climb()` for the places where a street goes up.
- `Slopes.java`: ramps in streets (6 blocks up over 16), and banks beside the city that blend into the land over 16 blocks.
- `mixin/`: hooks into Lost Cities (streets go on over a ramp, its own stairs and its terrain correction are off).
- Settings that belong to it: `groundLevel` 65 and the `cityLevelNHeight` values in the city profile, and
  `heightSampleSize` 1 (was 6) in `config/lostcities/common.toml`. With 6, Lost Cities measured the ground once per 96 blocks.
- Keep `mods/realcities.jar` and the settings together.

These measurements used the ground heights of five test cities before the crossing fix (`dev/realcities/test/Terrain.java`).

| | before PR #1 | PR #1 |
|---|---|---|
| ground moved, average | 7.5 to 9.3 blocks | 1.9 to 2.1 blocks |
| step from the city to wild land of 10 blocks or more | 80 to 90% of the edge | about 5% |
| possible city land that is used | 45 to 73% | 39 to 60% |

### Crossing fix

The old hills test allowed a missing ramp. On its synthetic seed 12, the road jumped from Y 71 to 77 between
chunks (-7, -32) and (-6, -32). Both crossings now stay at Y 71. The eastbound ramp starts in (-5, -32).
The planner counts how many straight chunks can carry a ramp in either direction and balances cutting and filling.

![Planned street heights before and after the fix on the offline hills test](ramp-profile.svg)

The tests now require every uphill connection to have a ramp. They also check shuffled chunk order and compare
single-lot entrance levels with the pavement beside a ramp. They cannot check the blocks Minecraft places there.

| Offline terrain | Seeds | Ramps | Missing or misplaced | Lots facing ramps | Largest street cut or fill |
|---|---:|---:|---:|---:|---:|
| Original hills | 12 | 4,263 | 0 | 2,821 | 5 blocks |
| Steeper hills across five regions | 25 | 34,986 | 0 | 23,032 | 11 blocks |

For changes confined to the internals of `Planner.java`, `bash dev/realcities/build.sh --planner-only mods/realcities.jar`
recompiles the planner and reuses the Forge classes in the tracked jar. Use the full build in `notes/NOTES.md`
if its API, constants used elsewhere, or other classes change.

### Next in-game checks

The previous test server generated 208 blocks around each city in 42 to 57 seconds with no errors from the add-on
or Lost Cities. That world is gone. Use a fresh world with seed **20261223** for each run.

| Region | Block X | Block Z |
|---|---:|---:|
| American | -2368 | 7616 |
| Middle Eastern | 6560 | -6400 |
| Nordic | 1376 | -3232 |
| East Asian | -5632 | 4928 |
| Mediterranean | 2528 | -2272 |

1. Walk up and down ramps and through front doors beside them. Check the upper curb, banks, field terraces and fences, highways and subway stations.
2. Take matching screenshots on `8184705` and the new build, using the same seed, settings and camera positions.
3. Compare generation times on the new build with `heightSampleSize` set to 1 and 6. Restart between runs, generate the same area in fresh worlds and restore 1 afterwards.

Other structures: 28 of the 41 surface structures already blend into the ground. The 13 of the Spore mod do not, but most have
deep foundations, so they were left alone. No mod was found that does this for Lost Cities; Structurify and "Structure
Generation Improver (SGI)" do it for ordinary structures and have Forge 1.20.1 versions. Neither has been tried.

## 2. To test in the real game (nothing here has been)

`main` first: pull, add Regions Unexplored 0.5.6 by hand, make a new world. Then in this order: the world opens, city layout and
regions, open city edges, zombies in buildings after day one (`nests:` lines in `logs/kubejs/server.log`), gore, and
`restoreLimbsOnDeath`.

## 3. Smaller open points

- No American shopping street was found in the test city, although the plan has shops on main roads.
- Some pack houses with curved roofs are left in Nordic suburbs.
- About 2% of fence and wall sides connect to nothing (only looks).
- Apocalypse Now soldiers and looters fight hand to hand instead of shooting. Not investigated.

## 4. Not started

Decay over time (moss, vines, wild trees in cities). Look at Nature Reclaims, Nature Is Alive and Immersive Weathering first and
build only what they lack. Best after the new world has been confirmed to load.
