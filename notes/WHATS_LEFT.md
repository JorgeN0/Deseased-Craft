# What's left (2026-12-23)

`main` has everything up to the regional cities and farmland. The branch `claude/vibrant-hypatia-g2fdqg` also has the
unfinished work below. **Do not merge it into `main` yet**: it generates land without errors on the test server, but nobody has
looked at the result, and the last full run of `dev/run_tests.sh` was stopped before it finished.

## 1. Cities that follow the land (unfinished, on the branch)

Why: every neighbourhood (up to 256 blocks wide) had one street height, and up to 15 blocks of ground were cut or filled.

Written and compiled:
- `Planner.java`: a street height per chunk that follows the ground, no building on hillsides or in rivers, buildings as high as
  the street in front of them, fields in terraces, `climb()` for the places where a street goes up.
- `Slopes.java`: ramps in streets (6 blocks up over 16), and banks beside the city that blend into the land over 16 blocks.
- `mixin/`: hooks into Lost Cities (streets go on over a ramp, its own stairs and its terrain correction are off).
- Settings that belong to it: `groundLevel` 65 and the `cityLevelNHeight` values in the city profile, and
  `heightSampleSize` 1 (was 6) in `config/lostcities/common.toml`. With 6, Lost Cities measured the ground once per 96 blocks.
- `mods/realcities.jar` on the branch is built from this. Jar and settings only work together.

Measured offline on the real ground heights of five test cities (`dev/realcities/test/Terrain.java`):

| | before | now |
|---|---|---|
| ground moved, average | 7.5 to 9.3 blocks | 1.9 to 2.1 blocks |
| step from the city to wild land of 10 blocks or more | 80 to 90% of the edge | about 5% |
| possible city land that is used | 45 to 73% | 39 to 60% |

So cities get smaller in hilly land. Known gap: in the offline hills test 1 of about 4,300 height changes has no ramp (two crossings too close together).

Still to do:
1. Run `bash dev/run_tests.sh` to the end.
   The five test cities were generated on the test server on 2026-12-23 (208 blocks around each, 42 to 57 seconds per city) with
   no errors from the add-on or Lost Cities. That world is gone with the cloud machine. Seed 20261223, block positions: american -2368 7616, middle_east 6560 -6400, nordic 1376 -3232, east_asia -5632 4928,
   mediterranean 2528 -2272.
2. Look at it: ramps, front doors beside ramps, the edge of a street above a ramp, banks beside the city, terraced fields and
   their fences, highways and subway stations at the new heights.
3. Compare how long generating land takes with `heightSampleSize` 1 and 6.
4. Before and after pictures, then decide about merging. It needs a new world.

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
