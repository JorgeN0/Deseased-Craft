# Dedicated server checks

Run `bash dev/servertest/run.sh` from the checkout on Linux with Bash, GNU
coreutils, flock, Python 3 and Node. It needs a prepared `testserver/` folder with
Java 17, Forge 47.4.0 and the pack. `bash dev/servertest/setup.sh` makes one from
the `full-backup` branch (about 1.5 GB); run.sh calls it when there is nothing to copy.
A sibling Claude checkout, or the folder named in `DC_PACK`, is copied instead if it
has one. The folder is ignored by git. The server only starts after accepting the
Minecraft EULA, which run.sh does inside its disposable copy.

Each run uses a fresh copy under ignored `testserver/run.*`, overlays this
checkout, sets aside the client and incompatible jars in client.txt, compiles
the SRG-named probe against the installed libraries and injects the pack's MC
helper into the test script. Only the copy gets the probe, test scripts and
eula.txt. The server runs offline on 127.0.0.1:25593 with a five-minute
timeout after acquiring the shared lock. Pack world generation runs with a fixed seed. The embedded
connection exercises server login and player ticks without a rendering client.
Inspect `testserver/latest/console.log` and `logs/kubejs/` under the same run.
Old run directories can be removed once their servers have exited.

`bash dev/servertest/run.sh --broken` adds a syntax error to the disposable
copy. Expect a nonzero exit and dc_broken.js line 1.
`python3 dev/servertest/test_report.py` tests the reporter without Forge.

## What the checks exercise

The reporter checks KubeJS load records for every Injury Fusion script plus
removals and gas-mask logic. It also catches logged exceptions, including
those downgraded to warnings by the scripts. Scenarios builds a raised test
area, advances In Control beyond its first-day exclusion, places a spawner
behind a wall, and checks the resulting tagged zombies. It inspects recipes,
tags and a modified medical loot pool. A real player goes through damage,
limb loss, death and respawn. Injury checks read KubeJS persistent data, which
is distinct from Forge's raw entity data.

The controlled shotgun test passes real TaCZ projectile objects through
Minecraft's hurt path at torso height. It posts gun events separately to
check noise and the Shots Fired workaround. This isolates the script behavior
from aiming and spread. It does not establish that a mob can fire on its own
or that a client renders HUD or gore correctly.

## Every gun, and mobs at a distance

GunPool.java gives each gun in `kubejs/data/apocalypsenow/mob_tacz/{soldiers,looter_1}.json`
to the mob that can roll it, and adds one plain zombie. Each mob stands in a
closed room and waits three seconds before its target appears. It then has
17 seconds to hit it.

The rooms are stacked, so the upper mobs are further from the player and get
only every 2nd, 3rd or 4th tick from Immersive Optimization, as mobs outside
the player's view do in single player. The second round shifts that mod's tick
counter by one. Without MobMixin (in `mods/realcities.jar`), the mobs on every
2nd and 4th tick fail in one of the two rounds. Each `Mob pool,` line in
console.log shows the state of one mob.

## Soldier and looter diagnosis

In Apocalypse Now 3.0.4NS, the constructors of SoldiersEntity,
Soldiers02Entity and Looter1Entity through Looter5Entity call
`m_8061_(MAINHAND, stack)` at bytecode offset 43. The default items in
order are a taser, electric baton, fire axe, hawkbill machete, hand axe,
cleaver and red crowbar. Mobs TACZ 1.0.0's MobSpawnEvent.onFinalizeSpawn
returns at offset 26 if the main hand is occupied. It looks up the mob's
pool at offset 46. The test server logged 32 loaded pools.

Reproduce from testserver/srv with the supplied JDK.

```sh
../jdk17/bin/javap -c -p -cp "$(echo mods/apocalypsenow-*.jar)" net.mcreator.apocalypsenow.entity.SoldiersEntity
../jdk17/bin/javap -c -p -cp mods/mobstacz-1.0.0.jar com.vomiter.mobstacz.common.event.MobSpawnEvent
```

The startup listener lets Mobs TACZ make the normal roll and restores the
melee fallback if the hand remains empty. This applies to new finalized
spawns. Existing mobs and summons that bypass spawn finalization are outside
this fix. Run `node dev/sim/sim_spawn_guns.js` for the listener checks.
The Forge probe uses COMMAND finalization, samples the unchanged pools and
checks the death event for both the soldier and a TaCZ projectile. It gives
the soldier a stationary one-health cow target at eleven blocks.

## City ramps

`bash dev/servertest/city.sh CHUNKX CHUNKZ [realcities jar]` generates the 17x17
chunks around a chunk position (seed 20261223) on the same server setup, without
the probe, then measures every street ramp with city.py. It prints the ramps
where at least 6 of the 8 middle lanes have a full-block step or a soil surface,
and a summary for city streets and country roads. This is a measurement, not a
pass/fail. Needs `testserver/srv`.
