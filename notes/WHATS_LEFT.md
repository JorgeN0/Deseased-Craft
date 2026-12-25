# What's left (2026-12-25)

`main` has everything: the terrain changes (PR #1), the crossing fix (PR #2), and railings and walls of regional stone (see "Checked in
a generated world"). All of it runs on a test server; **none of it is tested in the user's own game**.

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

### Checked in a generated world (test server, 2026-12-23, seed 20261223)

A script walked through the blocks of five cities and four farm areas and compared them with the plan that the game itself made
(`-Drealcities.dump=X,Z,16` writes it; the offline plan picks other building sizes, so it does not match the world).

- All 54 ramps in the cities and all 7 in the farm areas can be climbed. On 6 of them one strip of grass crosses the road, a step of one block.
  Fixed on 2026-12-25 and measured again in three places with `dev/servertest/city.sh`: 19 ramps, none bad.
- Every small house beside a ramp that has a door at street height can be entered. The first version of this check, against the offline plan, was wrong.
- City streets meet the wild land within one block on 97 to 99% of the edge.
- At the top of ramps 307 of 324 places have a railing (23 before the railings were added). Walls under a higher neighbourhood are made of the
  region's stone; before, they were a mix of foundation, rock, soil and sand. The American and East Asian cities were not generated again with the new walls.
- Subway stations end at the street on every level (read in the code). A highway keeps one height, as a tunnel or bridge where the city is higher or lower; not looked at in a world.
- `heightSampleSize` 1 makes generating land slower: 55 seconds against 40 with 6, for the same 729 chunks, one run each. Try 2 or 3 if exploring stutters.

| Region | Block X | Block Z |
|---|---:|---:|
| American | -2368 | 7616 |
| Middle Eastern | 6560 | -6400 |
| Nordic | 1376 | -3232 |
| East Asian | -5632 | 4928 |
| Mediterranean | 2528 | -2272 |

Farmland on slopes: 6432 -7008 (Middle Eastern) and 2240 -1696 (Mediterranean).

Other structures: 28 of the 41 surface structures already blend into the ground. The 13 of the Spore mod do not, but most have
deep foundations, so they were left alone. No mod was found that does this for Lost Cities; Structurify and "Structure
Generation Improver (SGI)" do it for ordinary structures and have Forge 1.20.1 versions. Neither has been tried.

## 2. To test in the real game (nothing here has been)

The scripts all ran on a test server on 2026-12-25 (`dev/servertest`), but not with a real client. `main` first: pull, add Regions Unexplored 0.5.6 by hand, make a new world. Then in this order: the world opens, city layout and
regions, open city edges, zombies in buildings after day one (`nests:` lines in `logs/kubejs/server.log`), soldiers that shoot, gore, and
`restoreLimbsOnDeath`. Also feel out the fights: since 2026-12-25 hits really land on the arms, legs and heads of mobs (before, arm shots and every melee hit counted as the torso),
so they may be easier or harder than you are used to. A mob whose arm is crippled now drops what it holds, so guns may turn up more often.
And distant zombies and soldiers react now where some stood frozen before (`notes/NOTES.md`, "distant mobs froze"), so expect more of them to come.

## 3. Smaller open points

- About 2% of fence and wall sides connect to nothing (only looks).

## 4. Not started

Decay over time (moss, vines, wild trees in cities). Researched on 2026-12-25, see `notes/NOTES.md`: try Immersive Weathering in a test world
first. Best after the new world has been confirmed to load.
