// injury_fusion: a realistic base system.
//
//  1. Break-ins: a zombie that's after you and can't reach you smashes the weak block in its way.
//     Glass and panes go in seconds. Wooden doors, trapdoors, fences and planks take longer, less with a crowd.
//     Stone, brick, concrete and metal hold (tags.js). This works inside land claims too.
//     Damaged blocks show cracks and mend after a minute without hits. Right-click a damaged wooden block
//     with planks (or an iron door, iron bars or logs with an iron ingot) to patch it up.
//     Off when the mobGriefing gamerule is false.
//  2. Hordes: horde zombies hit twice as hard and can break iron doors, iron bars and log walls.
//     Hordes already spawns the horde around you, so when you're home it surrounds your base.
//  3. Noise: running machines (Create machines, diesel engines, the IE diesel generator) and gunfire draw zombies.
//     Idle zombies in earshot come to look, and Zombie Awareness gets a sound to track.
//     Gunfire is hooked in startup_scripts/injury_fusion_noise.js. A suppressor cuts the range a lot.
//  4. Secured base: in chunks you've claimed (Open Parties and Claims), zombies don't spawn naturally
//     anywhere lit or under a roof. Open, dark ground inside a claim still spawns them.
(function () {
	const CFG = {
		SCAN_RADIUS: 24,           // blocks around each player checked for zombies trying to get in
		MOVE_EPS: 0.35,            // moved less than this in a second = pressing against something
		STUCK_SECONDS: 2,          // how long a zombie has to be stuck before it starts smashing
		REACH: 2.0,                // closer than this to its target = just attacking you, not stuck
		DECAY_TICKS: 1200,         // damage on a block mends after a minute with no hits
		HORDE_POWER: 2,
		HORDE_LOOT_PREFIX: 'deceasedcraft:entity/',
		HOME_RADIUS: 64,           // within this many blocks of your bed = you're home
		GRIEF_RECHECK_TICKS: 1200,
		MACHINE_SCAN_EVERY: 100,   // ticks between machine noise checks
		MACHINE_CHUNKS: 2,         // chunk radius around each player checked for machines
		MAX_RESPONDERS: 24         // most zombies one noise sends to investigate
	};

	// hp = zombie-seconds of smashing. hordeOnly blocks can't be broken by an ordinary zombie.
	const TIERS = [
		{ tag: 'injury_fusion:zombie_bash/flimsy', hp: 4, hordeOnly: false, hit: 'minecraft:block.glass.hit', brk: '', repair: '' },
		{ tag: 'injury_fusion:zombie_bash/wood', hp: 20, hordeOnly: false, hit: 'minecraft:entity.zombie.attack_wooden_door', brk: 'minecraft:entity.zombie.break_wooden_door', repair: 'minecraft:planks' },
		{ tag: 'injury_fusion:zombie_bash/heavy', hp: 120, hordeOnly: true, hit: 'minecraft:entity.zombie.attack_iron_door', brk: 'minecraft:entity.zombie.break_wooden_door', repair: 'minecraft:iron_ingot' }
	];

	// range = how far zombies hear it; sense = strength of the Zombie Awareness sound
	const NOISE = {
		engine: { range: 64, sense: 60 },
		machine: { range: 32, sense: 30 },
		gun: { range: 80, sense: 100 },
		gunQuiet: { range: 16, sense: 15 },
		breakIn: { range: 24, sense: 20 }
	};
	const MACHINES = [
		{ re: /^createdieselgenerators:.*engine/, kind: 'engine', test: 'speed' },
		{ re: /^create:powered_shaft$/, kind: 'engine', test: 'speed' },
		{ re: /^create:(mechanical_press|mechanical_mixer|crushing_wheel|millstone|mechanical_drill|mechanical_saw|encased_fan|mechanical_crafter|deployer|mechanical_pump)$/, kind: 'machine', test: 'speed' },
		{ re: /^immersiveengineering:diesel_generator$/, kind: 'engine', test: 'active' }
	];

	const SERVER_CLAIM = '00000000-0000-0000-0000-000000000000';
	const EXPIRED_CLAIM = '00000000-0000-0000-0000-000000000001';

	function tryLoad(name) {
		try { return Java.loadClass(name); } catch (e) { console.warn('[injury_fusion] ' + name + ' not available: ' + e); return null; }
	}
	const PAC = tryLoad('xaero.pac.common.server.api.OpenPACServerAPI');
	const ZA = tryLoad('com.corosus.zombieawareness.ZAUtil');
	const SENSE = tryLoad('com.corosus.zombieawareness.EnumSenseType');
	const Vec3d = tryLoad('org.joml.Vector3d');
	const AABB = tryLoad('net.minecraft.world.phys.AABB');

	const mobs = {};        // entity id -> { x, y, z, still, checkedAt, seen }
	const damage = {};      // 'dim|x|y|z' -> { dmg, last, crack, id, level, pos }
	const chunkScan = {};   // 'dim|cx|cz' -> tick
	const homeWarned = {};  // player uuid -> tick
	const warned = {};
	let griefOk = true, griefCheckedAt = -1e9, lastPrune = -1e9;

	function warnOnce(what, e) {
		if (warned[what]) return;
		warned[what] = true;
		console.warn('[injury_fusion] ' + what + ' failed: ' + e);
	}
	// Game clock. KubeJS on this pack does not expose Level.getGameTime() by name, so try the
	// readable name, then Minecraft's internal name (m_46467_), then level data, then real time.
	let timeWay = 0;
	function gameTicks(server) {
		const lvl = server.overworld();
		const ways = [
			() => lvl.getGameTime(),
			() => lvl.m_46467_(),
			() => lvl.getLevelData().getGameTime(),
			() => Math.floor(Date.now() / 50)
		];
		for (let i = timeWay; i < ways.length; i++) {
			try {
				const v = Number(ways[i]());
				if (isFinite(v)) { if (i != timeWay) { timeWay = i; console.info("injury_fusion: game clock via method " + i); } return v; }
			} catch (e) { }
		}
		return Math.floor(Date.now() / 50);
	}
	function now(e) { return gameTicks(e.getServer()); }
	function levelOf(e) { return typeof e.level == 'function' ? e.level() : e.level; }
	// KubeJS replaces level.dimension with its own property (a ResourceLocation), so handle both.
	function dimRL(level) { const d = level.dimension; return (typeof d == "function") ? level.dimension().location() : d; }
	function dimOf(level) { return String(dimRL(level)); }
	function posKey(level, pos) { return dimOf(level) + '|' + pos.getX() + '|' + pos.getY() + '|' + pos.getZ(); }

	function isZombie(e) {
		if (e == null || typeof e.getTarget != 'function' || typeof e.isInvertedHealAndHarm != 'function') return false;
		if (e.isPlayer() || !e.isAlive() || !e.isInvertedHealAndHarm()) return false;
		return !/(skeleton|stray|wither|phantom|bogged)/.test(String(e.type));
	}
	function isHordeMob(e) {
		try {
			let lt = e.getLootTable();
			return lt != null && String(lt).indexOf(CFG.HORDE_LOOT_PREFIX) == 0;
		} catch (err) { return false; }
	}
	function griefAllowed(p, t) {
		if (t - griefCheckedAt >= CFG.GRIEF_RECHECK_TICKS) {
			griefCheckedAt = t;
			try { griefOk = Number(p.getServer().runCommandSilent('gamerule mobGriefing')) != 0; } catch (e) { griefOk = true; }
		}
		return griefOk;
	}
	function sound(level, pos, id) {
		level.getServer().runCommandSilent('execute in ' + dimOf(level) + ' run playsound ' + id + ' hostile @a '
			+ (pos.getX() + 0.5) + ' ' + (pos.getY() + 0.5) + ' ' + (pos.getZ() + 0.5) + ' 1 ' + (0.8 + Math.random() * 0.3).toFixed(2));
	}
	function crackId(key) { // a fake breaker id per block, so each block shows its own cracks
		let h = 0;
		for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
		return -1000 - (Math.abs(h) % 1000000000);
	}

	// ---------- 1 + 2. Break-ins ----------

	function tierOf(b, horde) {
		for (let i = 0; i < TIERS.length; i++) {
			if (b.hasTag(TIERS[i].tag)) return (TIERS[i].hordeOnly && !horde) ? null : TIERS[i];
		}
		return null;
	}

	// The weak block right in front of the zombie, on the way to its target
	function blockInTheWay(level, e, target, horde) {
		let dx = target.getX() - e.getX(), dz = target.getZ() - e.getZ();
		let len = Math.sqrt(dx * dx + dz * dz);
		if (len < 0.01) return null;
		dx /= len; dz /= len;
		let bx = Math.floor(e.getX()), bz = Math.floor(e.getZ()), by = Math.floor(e.getY() + 0.05);
		let ax = Math.floor(e.getX() + dx * 0.9), az = Math.floor(e.getZ() + dz * 0.9);
		let cols = [[ax, az]];
		if (ax != bx && az != bz) { cols.push([ax, bz]); cols.push([bx, az]); }
		for (let c = 0; c < cols.length; c++) {
			for (let dy = 0; dy <= 1; dy++) {
				let b = level.getBlock(cols[c][0], by + dy, cols[c][1]);
				let tier = tierOf(b, horde);
				if (!tier) continue;
				if (String(b.properties.get('half')) == 'upper') b = b.down; // a door: always damage the bottom half
				return { block: b, tier: tier };
			}
		}
		return null;
	}

	function bash(level, hit, power, t) {
		let b = hit.block, tier = hit.tier, pos = b.pos;
		let key = posKey(level, pos);
		let id = String(b.id);
		let d = damage[key];
		if (!d || d.id != id) d = damage[key] = { dmg: 0, last: t, crack: crackId(key), id: id, level: level, pos: pos, hp: tier.hp };
		d.dmg += power;
		d.last = t;
		sound(level, pos, tier.hit);
		if (d.dmg < tier.hp) {
			level.destroyBlockProgress(d.crack, pos, Math.min(9, Math.floor(d.dmg / tier.hp * 10)));
			return;
		}
		level.destroyBlockProgress(d.crack, pos, -1);
		delete damage[key];
		level.destroyBlock(pos, false);
		if (tier.brk) sound(level, pos, tier.brk);
		makeNoise(level, pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5, NOISE.breakIn);
	}

	function scanBashers(p, t) {
		if (!griefAllowed(p, t)) return;
		let level = levelOf(p);
		let list = level.getEntities(p, p.getBoundingBox().inflate(CFG.SCAN_RADIUS));
		for (let i = 0; i < list.size(); i++) {
			let e = list.get(i);
			if (!isZombie(e)) continue;
			let target = e.getTarget();
			if (target == null || !target.isPlayer()) continue;
			let id = String(e.getId());
			let m = mobs[id];
			if (!m) { mobs[id] = { x: e.getX(), y: e.getY(), z: e.getZ(), still: 0, checkedAt: t, seen: t }; continue; }
			if (t - m.checkedAt < 15) continue; // another player's scan already handled it this second
			let moved = Math.abs(e.getX() - m.x) + Math.abs(e.getY() - m.y) + Math.abs(e.getZ() - m.z);
			m.x = e.getX(); m.y = e.getY(); m.z = e.getZ(); m.checkedAt = t; m.seen = t;
			if (moved > CFG.MOVE_EPS || e.distanceToSqr(target) <= CFG.REACH * CFG.REACH) { m.still = 0; continue; }
			m.still++;
			let horde = isHordeMob(e);
			if (m.still < (horde ? 1 : CFG.STUCK_SECONDS)) continue;
			let hit = blockInTheWay(level, e, target, horde);
			if (hit) bash(level, hit, horde ? CFG.HORDE_POWER : 1, t);
		}
	}

	function prune(t) {
		if (t - lastPrune < 100) return;
		lastPrune = t;
		let keys = Object.keys(damage);
		for (let i = 0; i < keys.length; i++) {
			let d = damage[keys[i]];
			if (t - d.last <= CFG.DECAY_TICKS) continue;
			try { d.level.destroyBlockProgress(d.crack, d.pos, -1); } catch (e) { /* level unloaded */ }
			delete damage[keys[i]];
		}
		keys = Object.keys(mobs);
		for (let i = 0; i < keys.length; i++) if (t - mobs[keys[i]].seen > 400) delete mobs[keys[i]];
		keys = Object.keys(chunkScan);
		for (let i = 0; i < keys.length; i++) if (t - chunkScan[keys[i]] > 2400) delete chunkScan[keys[i]];
	}

	// Breaking or replacing a block clears its damage
	BlockEvents.broken(event => {
		let key = posKey(event.level, event.block.pos);
		let d = damage[key];
		if (!d) return;
		try { d.level.destroyBlockProgress(d.crack, d.pos, -1); } catch (e) { /* ignore */ }
		delete damage[key];
	});

	// Patch up a damaged block: planks for wood, an iron ingot for iron doors, bars and logs
	BlockEvents.rightClicked(event => {
		if (String(event.hand) != 'MAIN_HAND') return;
		let key = posKey(event.level, event.block.pos);
		let d = damage[key];
		if (!d) return;
		let tier = null;
		for (let i = 0; i < TIERS.length; i++) if (event.block.hasTag(TIERS[i].tag)) tier = TIERS[i];
		if (!tier || !tier.repair) return;
		let item = event.item;
		let ok = tier.repair.indexOf('minecraft:planks') == 0 ? item.hasTag(tier.repair) : String(item.id) == tier.repair;
		if (!ok) return;
		let p = event.player;
		d.dmg = Math.max(0, d.dmg - tier.hp / 2);
		if (!p.isCreative()) item.shrink(1);
		let t = now(p);
		d.last = t;
		if (d.dmg <= 0) {
			d.level.destroyBlockProgress(d.crack, d.pos, -1);
			delete damage[key];
			p.setStatusMessage('§aPatched up.');
		} else {
			d.level.destroyBlockProgress(d.crack, d.pos, Math.min(9, Math.floor(d.dmg / tier.hp * 10)));
			p.setStatusMessage('§ePatched some of the damage. One more should do it.');
		}
		sound(d.level, d.pos, 'minecraft:block.wood.place');
		event.cancel(); // must be last: it ends the handler. Stops the planks being placed.
	});

	// ---------- 3. Noise ----------

	function makeNoise(level, x, y, z, n) {
		if (ZA && SENSE && Vec3d) {
			try { ZA.spawnOrBuffSenseAtPos(level, new Vec3d(x, y, z), SENSE.SOUND, n.sense); } catch (e) { warnOnce('Zombie Awareness noise', e); }
		}
		if (!AABB) return 0;
		let r = n.range, sent = 0;
		let list = level.getEntities(null, new AABB(x - r, y - 24, z - r, x + r, y + 24, z + r));
		for (let i = 0; i < list.size() && sent < CFG.MAX_RESPONDERS; i++) {
			let e = list.get(i);
			if (!isZombie(e) || e.getTarget() != null) continue;
			let d2 = e.distanceToSqr(x, y, z);
			if (d2 > r * r || d2 < 64) continue;
			try { if (e.getNavigation().moveTo(x, y, z, 1.0)) sent++; } catch (err) { warnOnce('noise pathing', err); }
		}
		return sent;
	}
	// For startup_scripts/injury_fusion_noise.js (gunfire)
	global.injuryFusionNoise = function (level, x, y, z, quiet) {
		try { return makeNoise(level, x, y, z, quiet ? NOISE.gunQuiet : NOISE.gun); } catch (e) { warnOnce('gunfire noise', e); return 0; }
	};

	function machineKind(level, be) {
		let id = String(level.getBlock(be.getBlockPos()).id);
		for (let i = 0; i < MACHINES.length; i++) {
			let m = MACHINES[i];
			if (!m.re.test(id)) continue;
			if (m.test == 'speed') return (typeof be.getSpeed == 'function' && Math.abs(be.getSpeed()) > 0) ? m : null;
			return /active:1b/.test(String(be.saveWithoutMetadata())) ? m : null;
		}
		return null;
	}

	function scanMachines(p, t) {
		let level = levelOf(p);
		let dim = dimOf(level);
		let pcx = Math.floor(p.getX()) >> 4, pcz = Math.floor(p.getZ()) >> 4, R = CFG.MACHINE_CHUNKS;
		for (let cx = pcx - R; cx <= pcx + R; cx++) {
			for (let cz = pcz - R; cz <= pcz + R; cz++) {
				let key = dim + '|' + cx + '|' + cz;
				if (key in chunkScan && t - chunkScan[key] < CFG.MACHINE_SCAN_EVERY - 10) continue;
				chunkScan[key] = t;
				if (!level.hasChunk(cx, cz)) continue;
				let loudest = null, where = null;
				let it = level.getChunk(cx, cz).getBlockEntities().values().iterator();
				while (it.hasNext()) {
					let be = it.next();
					let m = null;
					try { m = machineKind(level, be); } catch (e) { warnOnce('machine check', e); }
					if (m && (!loudest || NOISE[m.kind].range > NOISE[loudest.kind].range)) { loudest = m; where = be.getBlockPos(); }
				}
				if (loudest) makeNoise(level, where.getX() + 0.5, where.getY() + 0.5, where.getZ() + 0.5, NOISE[loudest.kind]);
			}
		}
	}

	PlayerEvents.tick(event => {
		let p = event.player;
		if (p.isSpectator()) return;
		let tc = p.tickCount;
		if (tc % 20 != 10 && tc % CFG.MACHINE_SCAN_EVERY != 50) return;
		let t = now(p);
		prune(t);
		if (tc % 20 == 10) {
			try { scanBashers(p, t); } catch (e) { warnOnce('break-in check', e); }
		}
		if (tc % CFG.MACHINE_SCAN_EVERY == 50) {
			try { scanMachines(p, t); } catch (e) { warnOnce('machine noise', e); }
		}
	});

	// Horde warning when you're home
	EntityEvents.spawned(event => {
		let e = event.entity;
		if (!isZombie(e) || !isHordeMob(e)) return;
		let level = event.level;
		let p = level.getNearestPlayer(e, 160);
		if (p == null) return;
		let t = now(p);
		let uuid = String(p.getStringUUID());
		if (uuid in homeWarned && t - homeWarned[uuid] < 6000) return;
		let home = p.getRespawnPosition();
		if (home == null || String(p.getRespawnDimension().location()) != dimOf(level)) return;
		if (p.distanceToSqr(home.getX() + 0.5, home.getY(), home.getZ() + 0.5) > CFG.HOME_RADIUS * CFG.HOME_RADIUS) return;
		homeWarned[uuid] = t;
		p.tell('§4The horde is closing in on your base. §7They\'ll smash through doors and windows. Stone walls and iron doors hold longest.');
	});

	// ---------- 4. Secured base ----------

	function claimedByPlayer(level, x, z) {
		if (!PAC) return false;
		try {
			let c = PAC.get(level.getServer()).getServerClaimsManager().get(dimRL(level), x >> 4, z >> 4);
			if (c == null) return false;
			let owner = String(c.getPlayerId());
			return owner != SERVER_CLAIM && owner != EXPIRED_CLAIM;
		} catch (e) { warnOnce('claim lookup', e); return false; }
	}

	EntityEvents.checkSpawn(event => {
		if (String(event.type) != 'NATURAL') return;
		let e = event.entity;
		try { if (e.getType().getCategory().isFriendly()) return; } catch (err) { return; }
		let b = event.block;
		if (b.getBlockLight() < 1 && b.getCanSeeSky()) return; // dark and open: spawns as normal
		if (!claimedByPlayer(event.level, Math.floor(event.x), Math.floor(event.z))) return;
		event.cancel(); // must be last
	});
})();
