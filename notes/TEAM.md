# Team plan: Claude, Codex and Gemini

Written 2026-12-25. Claude keeps this file up to date; the others report to Claude in their commit messages and hand-off (see "Hand-off").

## Who does what

| | Job | Folder and branch (`Deseased-Craft-testing-on-deceased-craft-…`) | Only this team member edits |
|---|---|---|---|
| **Claude** | Plans, reviews, runs the final tests, merges. Writes code only when a review finds something small, or a job failed twice. | `…-claude` | `notes/`, `CLAUDE.md`, `AGENTS.md`, `.codex/`, `.agents/`, `.gitignore`, `dev/run_tests.sh` |
| **Codex** | Game scripts, and the test on a real server | `…-codex` | `kubejs/server_scripts/`, `kubejs/startup_scripts/`, `kubejs/data/*/mob_tacz/`, `config/`, `dev/sim/sim*.js`, `dev/tools/`, `dev/servertest/` (new) |
| **Gemini** | Cities, terrain and buildings; research on other mods | `…-gemini` | `dev/realcities/`, `mods/realcities.jar`, `kubejs/data/injury_fusion/lostcities/`, `dev/sim/test_*.js` |

Need a change in somebody else's files? Describe it in the hand-off instead of making it. This is what keeps the merge free of conflicts;
`mods/realcities.jar` is a binary file and cannot be merged at all.

## Models and cheaper workers

Use the strongest model for deciding, and a cheap one for reading and typing. Models as listed by the installed tools on 2026-12-25.

| | Lead (design, debugging, review) | Builder (clear, finished instructions) | Lookup (find, list, summarize) |
|---|---|---|---|
| **Claude** (Claude Code) | Opus 5.6 | `frugal:builder`, `frugal:mechanic` (Sonnet) | `frugal:scout`, `frugal:extractor` (Haiku) |
| **Codex** (codex-cli 0.166.0) | `gpt-6.3-astra`, effort medium; high only for a bug that survived one attempt | `worker`: `gpt-6.2-sol`, effort medium | `explorer`: `gpt-6.2-sol`, effort low |
| **Gemini** (`agy` 1.6.4) | `gemini-helium-high` | `builder`: `flash` | `lookup`: `flash`, read-only |

- The workers are defined in `.codex/agents/*.toml` and `.agents/agents/*.md`. If your tool does not load them, name the model yourself when you start a worker.
- Codex reported that `gpt-6-luna` could not be started as a worker on 2026-12-25; it then did the lookups itself. Use `gpt-6.2-sol` at effort low instead.
- `agy` lists only two model families, Helium and Hydrogen, with the thinking level as part of the name. Published token prices are the same for both, so the thinking
  level decides the cost: medium for routine work, high for design. Use `agy models` to see the list and `agy usage` to see what is left.
- Gemini on this computer is `agy`. The old `gemini` command is installed too but is not what the Gemini tab uses.

When to use a worker:
1. A command that answers the question directly (`grep`, a test) needs no worker.
2. Start a lookup worker when you would otherwise read more than about three files. Ask for `file:line` and a short answer, not file contents.
3. Start a builder when you can write down the files, the change and the check. If explaining takes longer than doing it, do it yourself.
4. At most 3 workers at once, and never two that edit the same file.
5. Run the check yourself. A worker saying "done" is not a result.
6. If a worker fails twice, the lead takes over. Do not try a third time.
7. Unclear requirements, deleting things and design choices are never given to a worker.

## Rules for everybody

- Read `CLAUDE.md` for the coding rules (`let`, never `const`; the `MC()` helper; do not update TaCZ) and the part of `notes/NOTES.md` about your files.
- Work only in your own folder. Commit there in small commits, one subject each. Never push.
- `bash dev/run_tests.sh` must pass before each commit. A bug fix comes with a test that fails without it.
- Three kinds of proof, never mixed up: "offline test", "test server", "in the user's game". Only the user can do the last one.
- **One test server at a time on this computer.** It has 15 GB of memory and the pack needs about 5. Start servers only through
  `flock /tmp/deceasedcraft-testserver.lock <command>`, with at most `-Xmx5G`, listening on 127.0.0.1 only. Stop only servers you started.
- The real-server test is `bash dev/servertest/run.sh` (about 2 minutes, takes the lock itself). `dev/servertest/setup.sh` prepares `testserver/`, which git ignores.

## When somebody runs out

- **When Codex runs out of usage, Claude picks up where it left off** (the user's rule, 2026-12-25). Same for Gemini.
- How: the job is over but the report file is missing, and the end of the log says "usage limit" with the time it comes back. Read the uncommitted
  changes in its folder and the results in its log, and merge what is finished and tested.
- The rest goes, in this order, to: **Gemini**, when the job needs no commands (code, reviews, research); Claude's cheaper workers, when it needs
  builds, servers or tests; the lead itself, for design, checks and whatever failed.
- When a job comes back wrong: say exactly what failed (command, output, file and line) and give it back once. Fails again: Claude does it.
- New jobs go back to Codex once its limit has reset. Check first that its folder holds nothing that is not merged yet.
- **When Claude runs out, Gemini finishes the test** (the user's rule, 2026-12-25), see below.

### Gemini finishes for Claude

Gemini can only run commands in its own tab, where the user approves them, so the user starts it: open Gemini (`agy`) **in Claude's folder** (`…-claude`, which has
the server and the newest commits; nobody else works there once Claude has stopped) and paste:

> Read `notes/TEAM.md`, section "Gemini finishes for Claude", and do it.

Steps for Gemini, model `gemini-helium-high`:

1. `git status --short` and `git log --oneline -5`. Changes that are not committed are Claude's last work: test them, do not throw them away.
2. `bash dev/run_tests.sh`. It must end with exit 0 and an `ok` for every suite.
3. `bash dev/servertest/run.sh`, twice, one after the other (about 3 minutes each, it waits for the lock by itself). Expected: only PASS lines, 65 on 2026-12-25, and exit 0.
4. If the server stops before the first PASS line, look at the end of `testserver/latest/console.log`. A crash in Animal Pen or Create (`create:super_glue`) is not ours: start it again.
5. If a line says FAIL, it also says what the mob saw, wanted and did. Fix the cause in the script or in `dev/realcities`, never the check, and run step 2 and 3 again.
   After a change in `dev/realcities`, rebuild the jar: `bash dev/realcities/build.sh testserver/srv testserver/srv/mods/lostcities-1.20-7.4.11.jar mods/realcities.jar`.
   If the second attempt fails as well, stop and write down what you saw.
6. Add the result to "Status" below, commit in this folder, never push. End with the hand-off lines from "Hand-off".

## Work packages

### Codex

| | Job | Done when |
|---|---|---|
| C1 | `dev/servertest/`: one command that starts the real pack on a Forge server without a player's PC, loads our scripts and checks them with a server-side test player and real mobs. Output: one line per check, non-zero exit on failure. | It runs from a fresh checkout, and breaking a script on purpose makes it fail |
| C2 | Use it on every script: script errors in the logs, wounds and bleeding, bullets, gore (never confirmed), nests, hunt, respawn with `restoreLimbsOnDeath`. Fix what is broken. | Every script has at least one check on the server; each fix has a test |
| C3 | Apocalypse Now soldiers and looters fight hand to hand instead of shooting (`mobstacz-1.0.0.jar`). Find the cause first, with proof from the jar or the server. | A soldier kills a target with a bullet on the server, or the cause is written down with what a fix would cost |

Order: C1, C2, C3. If C1 takes too long because of one mod, hand off what works and say which mod.

### Gemini

| | Job | Done when |
|---|---|---|
| G1 | Finish what is in progress: Nordic suburb houses without curved roofs, and the change in `Planner.java`. Commit. Put the edits in `gore.js`, `hud.js`, `hunt.js` and `mob_body.js` in **one separate commit** and then leave those files to Codex. | Tests pass, two or more commits, clean `git status` |
| G2 | Shops form a continuous shopping street instead of standing between other buildings. | `PlannerTest` measures the longest row of shops per city, before and after |
| G3 | On 6 of the 54 city ramps a strip of grass crosses the road (`Slopes.java`). | Cause explained; a test covers it |
| G4 | Research only: mods for decay over time (Nature Reclaims, Nature Is Alive, Immersive Weathering and others) that have a Forge 1.20.1 version and fit this pack. Install nothing. | One table in the hand-off: mod, version, what it does, conflicts, recommendation, sources |

### Claude

1. Review each hand-off: read the diff, run the tests, try to break it.
2. Merge the best of the three into `claude/testing-on-deceased-craft-claude`, run the offline tests and the server test on the result.
3. Update `notes/NOTES.md`, `notes/WHATS_LEFT.md` and `CLAUDE.md`.

## Hand-off

End your last commit message, and your last reply, with these lines (30 lines at most):

```
DONE: package numbers
CHANGED: files, one line on why
PROOF: command and its last lines; offline, or on the test server
NOT SURE: what could be wrong, what was not tested
FOR OTHERS: changes needed in files you do not own
```

## Status

| Package | State (2026-12-25) |
|---|---|
| Codex C1, C2, C3 | Done and merged. `bash dev/servertest/run.sh`: 32 of 32 checks on a real Forge server, run again by Claude. With the old scripts put back, the right checks fail |
| Codex C4 | Done and merged: 12 bugs found by Gemini, confirmed by Claude (3 more turned down). 24 offline suites and 35 server checks pass |
| Codex C5 | Codex ran out of usage (back at 15:44 on 2026-12-25), so Claude finished it: the gun script is safe on the generation threads (24,000 events, 6 threads, 0 errors), and `dev/servertest/city.sh` finds no bad ramp in three generated places |
| Gemini G1, G2, G3 | Done and merged. Built and tested by Claude, offline only |
| Gemini G4 | Done. Immersive Weathering 2.0.5 looks best for decay; needs a trial for lag and for city blocks |
| Gemini G5 | Done: read-only bug hunt through all scripts |
| Gemini, second round | Two reviews of the merged work, one per model: 9 findings, 7 accepted. The fixes and their tests are Gemini's, checked and corrected by Claude |
| Claude | Found that the pack's script engine has no `Math.PI`, so hits never matched arms or heads of mobs. Fixed, with a test that refuses such names. Then: a crippled arm never dropped its weapon, and distant mobs could freeze (Immersive Optimization); both fixed and tested on the server |
| Gemini (finishing for Claude) | Verified Claude's uncommitted `dev/servertest/Shooting.java` change: `bash dev/run_tests.sh` (all 25 suites ok) and two back-to-back `bash dev/servertest/run.sh` runs (65/65 PASS both times, exit 0) |

## Starting a team member from a script

Tried on 2026-12-25. Claude starts them; the permission limits below are kept on purpose, only the user may widen them.

| | Command, started in its own folder | Limits, and how we work with them |
|---|---|---|
| Codex | `codex exec --approve-for-me -C <folder> -m gpt-6.3-astra -c model_reasoning_effort=medium -o report.md - < prompt.txt` | Its sandbox cannot write git data, because that lies in the main repo folder. It leaves its changes uncommitted; Claude reads the diff, tests it and commits it. With the prompt as an argument, add `< /dev/null` or it waits for input forever. |
| Gemini | `agy --print "<prompt>" --model gemini-helium-high --mode accept-edits < /dev/null` | Cannot run any command: the first attempt ends the run without a result, also with `--sandbox`. Give it code and research jobs that need only file and web tools, and say so in the prompt. Claude builds and tests. In its own tab, where the user can approve commands, it can do everything. |

Better for Gemini: `bash dev/tools/gemini_job.sh <name> <model> <read|edit> <prompt file>`. It works on a fresh copy of the last commit under `testserver/gemini/`
and leaves a report and a patch, so its folder does not have to be up to date and nothing can collide. Use `gemini-helium-high` for code and hard reviews;
`gemini-4-hydrogen-high` as a second, independent reviewer, since another model finds other mistakes; the `medium` versions for research.

Only start one in its own folder when its tab is idle and `git status` in its folder is clean, so that two sessions never edit the same files.
