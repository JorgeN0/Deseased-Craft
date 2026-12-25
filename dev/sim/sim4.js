// Simulates base.js (+ tags.js and the gunfire startup hook) against stand-in KubeJS/Minecraft objects.
const fs = require('fs');
const [basePath, tagsPath, gunPath] = process.argv.slice(2);
const BASE = fs.readFileSync(basePath, 'utf8');
let fail = 0;
const check = (ok, msg) => { console.log((ok ? '  PASS ' : '  FAIL ') + msg); if (!ok) fail++; };
const head = t => console.log('\n# ' + t);

const TAG = { flimsy: 'injury_fusion:zombie_bash/flimsy', wood: 'injury_fusion:zombie_bash/wood', heavy: 'injury_fusion:zombie_bash/heavy' };
const P = (x, y, z) => ({ x, y, z, getX: () => x, getY: () => y, getZ: () => z });

function world(opts) {
	opts = opts || {};
	const W = { T: 0, blocks: {}, ents: [], players: [], cracks: {}, destroyed: [], sounds: [], za: [], claims: opts.claims || {}, griefing: opts.griefing !== false, bes: {}, warns: [], cmds: [] };
	W.set = (x, y, z, id, tags, props) => { W.blocks[x + '|' + y + '|' + z] = { id, tags: tags || [], props: props || {} }; };
	W.blockAt = (x, y, z) => {
		const b = W.blocks[x + '|' + y + '|' + z] || { id: 'minecraft:air', tags: [], props: {} };
		return { id: b.id, pos: P(x, y, z), hasTag: t => b.tags.includes(t), properties: { get: n => (n in b.props ? b.props[n] : null) },
			get down() { return W.blockAt(x, y - 1, z); }, getBlockLight: () => b.light || 0, getCanSeeSky: () => b.sky !== false };
	};
	const inBox = (e, b) => e.getX() >= b.minX && e.getX() <= b.maxX && e.getY() >= b.minY && e.getY() <= b.maxY && e.getZ() >= b.minZ && e.getZ() <= b.maxZ;
	const server = {
		overworld: () => ({ getGameTime: () => W.T }),
		runCommandSilent: cmd => {
			W.cmds.push(cmd);
			if (cmd == 'gamerule mobGriefing') return W.griefing ? 1 : 0;
			const m = cmd.match(/playsound (\S+)/); if (m) W.sounds.push(m[1]);
			return 1;
		}
	};
	W.server = server;
	W.level = {
		dimension: () => ({ location: () => 'minecraft:overworld' }), getServer: () => server,
		getBlock: (x, y, z) => (typeof x == 'object' ? W.blockAt(x.x, x.y, x.z) : W.blockAt(x, y, z)),
		getEntities: (except, box) => { const l = W.ents.concat(W.players).filter(e => e !== except && e.alive && inBox(e, box)); return { size: () => l.length, get: i => l[i] }; },
		destroyBlock: (pos) => {
			const k = pos.x + '|' + pos.y + '|' + pos.z, b = W.blocks[k];
			if (!b) return false;
			delete W.blocks[k]; W.destroyed.push(b.id + '@' + k);
			if (/_door$/.test(b.id) && b.props.half == 'lower') delete W.blocks[pos.x + '|' + (pos.y + 1) + '|' + pos.z];
			return true;
		},
		destroyBlockProgress: (id, pos, stage) => { W.cracks[id] = stage; },
		hasChunk: (cx, cz) => true,
		getChunk: (cx, cz) => ({ getBlockEntities: () => { const l = W.bes[cx + '|' + cz] || []; return { values: () => ({ iterator: () => { let i = 0; return { hasNext: () => i < l.length, next: () => l[i++] }; } }) }; } }),
		getNearestPlayer: (e, r) => { let best = null, bd = r * r; for (const p of W.players) { const d = p.distanceToSqr(e); if (d <= bd) { best = p; bd = d; } } return best; }
	};
	function ent(x, y, z) {
		const e = { x, y, z, alive: true, id: 100 + W.ents.length + W.players.length,
			getX: () => e.x, getY: () => e.y, getZ: () => e.z, getId: () => e.id, isAlive: () => e.alive, getServer: () => server,
			distanceToSqr: (a, b, c) => { if (typeof a == 'object') { c = a.getZ(); b = a.getY(); a = a.getX(); } return (e.x - a) ** 2 + (e.y - b) ** 2 + (e.z - c) ** 2; } };
		return e;
	}
	W.zombie = (x, y, z, o) => {
		o = o || {};
		const e = ent(x, y, z);
		Object.assign(e, { type: o.type || 'minecraft:zombie', target: o.target || null, moves: [],
			getTarget: () => e.target, isInvertedHealAndHarm: () => true, isPlayer: () => false,
			getLootTable: () => o.horde ? 'deceasedcraft:entity/t2_ammunitions' : 'minecraft:entities/zombie',
			getNavigation: () => ({ moveTo: (a, b, c, s) => { e.moves.push([a, b, c]); return true; } }),
			getType: () => ({ getCategory: () => ({ isFriendly: () => false }) }) });
		W.ents.push(e); return e;
	};
	W.player = (name, x, y, z, o) => {
		o = o || {};
		const p = ent(x, y, z);
		Object.assign(p, { name, tickCount: 0, chat: [], bar: [], level: () => W.level, isPlayer: () => true, isSpectator: () => false, isCreative: () => false,
			getStringUUID: () => 'uuid-' + name, tell: m => p.chat.push(m), setStatusMessage: m => p.bar.push(m),
			getBoundingBox: () => ({ inflate: r => ({ minX: p.x - r, minY: p.y - r, minZ: p.z - r, maxX: p.x + r, maxY: p.y + r, maxZ: p.z + r }) }),
			getRespawnPosition: () => (o.home ? P(o.home[0], o.home[1], o.home[2]) : null),
			getRespawnDimension: () => ({ location: () => 'minecraft:overworld' }) });
		W.players.push(p); return p;
	};
	// load a fresh copy of the script
	const H = { tick: [], broken: [], right: [], spawned: [], check: [] };
	global.PlayerEvents = { tick: f => H.tick.push(f) };
	global.BlockEvents = { broken: f => H.broken.push(f), rightClicked: f => H.right.push(f) };
	global.EntityEvents = { spawned: f => H.spawned.push(f), checkSpawn: f => H.check.push(f) };
	class AABB { constructor(a, b, c, d, e, f) { Object.assign(this, { minX: a, minY: b, minZ: c, maxX: d, maxY: e, maxZ: f }); } }
	class Vector3d { constructor(x, y, z) { Object.assign(this, { x, y, z }); } }
	const classes = {
		'xaero.pac.common.server.api.OpenPACServerAPI': { get: s => ({ getServerClaimsManager: () => ({ get: (dim, cx, cz) => (W.claims[cx + '|' + cz] ? { getPlayerId: () => W.claims[cx + '|' + cz] } : null) }) }) },
		'com.corosus.zombieawareness.ZAUtil': { spawnOrBuffSenseAtPos: (lvl, v, type, s) => { W.za.push({ x: v.x, z: v.z, type, s }); return {}; } },
		'com.corosus.zombieawareness.EnumSenseType': { SOUND: 'SOUND' },
		'org.joml.Vector3d': Vector3d,
		'net.minecraft.world.phys.AABB': AABB
	};
	global.Java = { loadClass: n => { if (!(n in classes)) throw new Error('no class ' + n); return classes[n]; } };
	const realWarn = console.warn; console.warn = m => W.warns.push(String(m));
	eval(BASE);
	console.warn = realWarn;
	W.H = H;
	W.post = (list, ev) => { ev.cancelled = false; ev.cancel = () => { ev.cancelled = true; throw 'EXIT'; }; const rw = console.warn; console.warn = m => W.warns.push(String(m));
		try { for (const f of list) { try { f(ev); } catch (x) { if (x === 'EXIT') return ev; throw x; } } } finally { console.warn = rw; } return ev; };
	W.run = secs => { for (let i = 0; i < secs * 20; i++) { W.T++; for (const p of W.players) { p.tickCount = W.T; W.post(H.tick, { player: p }); } } };
	return W;
}
const door = (W, x, y, z, id, tag) => { W.set(x, y, z, id, [tag], { half: 'lower' }); W.set(x, y + 1, z, id, [tag], { half: 'upper' }); };
const broke = (W, id) => W.destroyed.some(d => d.indexOf(id) == 0);
const noWarnings = W => check(W.warns.length == 0, 'no script errors' + (W.warns.length ? ': ' + W.warns.join(' | ') : ''));

// ---------- break-ins ----------
head('one zombie at a wooden door');
let W = world(); let A = W.player('Alice', 0.5, 64, 0.5); door(W, 3, 64, 0, 'minecraft:oak_door', TAG.wood); W.zombie(4.5, 64, 0.5, { target: A });
W.run(15); check(!broke(W, 'minecraft:oak_door') && Object.values(W.cracks).some(s => s >= 0), 'after 15 s: still standing, cracks showing');
check(W.sounds.includes('minecraft:entity.zombie.attack_wooden_door'), 'banging sound');
W.run(10); check(broke(W, 'minecraft:oak_door') && !W.blocks['3|65|0'], 'after 25 s: door smashed (both halves)');
check(Object.values(W.cracks).every(s => s == -1), 'cracks cleared');
check(W.sounds.includes('minecraft:entity.zombie.break_wooden_door') && W.za.length > 0, 'break sound, and the noise is sent to Zombie Awareness');
noWarnings(W);

head('three zombies at the same door');
W = world(); A = W.player('Alice', 0.5, 64, 0.5); door(W, 3, 64, 0, 'minecraft:oak_door', TAG.wood);
W.zombie(4.5, 64, 0.5, { target: A }); W.zombie(4.6, 64, 0.3, { target: A }); W.zombie(4.4, 64, 0.7, { target: A });
let t0 = W.T; while (!broke(W, 'minecraft:oak_door') && W.T - t0 < 600) W.run(1);
check(broke(W, 'minecraft:oak_door') && (W.T - t0) / 20 <= 10, 'smashed in ' + (W.T - t0) / 20 + ' s');

head('glass window');
W = world(); A = W.player('Alice', 0.5, 64, 0.5); W.set(3, 65, 0, 'minecraft:glass_pane', [TAG.flimsy]); W.zombie(4.5, 64, 0.5, { target: A });
W.run(8); check(broke(W, 'minecraft:glass_pane'), 'pane gone within 8 s (head height)');

head('stone brick wall');
W = world(); A = W.player('Alice', 0.5, 64, 0.5); W.set(3, 64, 0, 'minecraft:stone_bricks', []); W.set(3, 65, 0, 'minecraft:stone_bricks', []); W.zombie(4.5, 64, 0.5, { target: A });
W.run(60); check(W.destroyed.length == 0 && Object.keys(W.cracks).length == 0, 'holds for a minute, untouched');

head('iron door');
W = world(); A = W.player('Alice', 0.5, 64, 0.5); door(W, 3, 64, 0, 'minecraft:iron_door', TAG.heavy); W.zombie(4.5, 64, 0.5, { target: A });
W.run(90); check(!broke(W, 'minecraft:iron_door'), 'an ordinary zombie can\'t break it');
W.ents[0].alive = false; W.zombie(4.5, 64, 0.5, { target: A, horde: true });
t0 = W.T; while (!broke(W, 'minecraft:iron_door') && W.T - t0 < 2400) W.run(1);
check(broke(W, 'minecraft:iron_door'), 'one horde zombie breaks it in ' + (W.T - t0) / 20 + ' s');

head('zombie walking around, and zombie right next to you');
W = world(); A = W.player('Alice', 0.5, 64, 0.5); door(W, 3, 64, 0, 'minecraft:oak_door', TAG.wood);
let walker = W.zombie(4.5, 64, 0.5, { target: A });
for (let s = 0; s < 30; s++) { walker.z = 0.5 + (s % 2); W.run(1); }
check(Object.keys(W.cracks).length == 0, 'a moving zombie doesn\'t smash anything');
W = world(); A = W.player('Alice', 2.0, 64, 0.5); door(W, 3, 64, 0, 'minecraft:oak_door', TAG.wood); W.zombie(3.5, 64, 0.5, { target: A });
W.run(30); check(Object.keys(W.cracks).length == 0, 'a zombie already in reach attacks you, not the door');

head('mobGriefing off');
W = world({ griefing: false }); A = W.player('Alice', 0.5, 64, 0.5); door(W, 3, 64, 0, 'minecraft:oak_door', TAG.wood); W.zombie(4.5, 64, 0.5, { target: A });
W.run(40); check(!broke(W, 'minecraft:oak_door') && Object.keys(W.cracks).length == 0, 'no smashing');

head('two players near the same zombie');
W = world(); A = W.player('Alice', 0.5, 64, 0.5); W.player('Bob', 0.5, 64, 2.5); door(W, 3, 64, 0, 'minecraft:oak_door', TAG.wood); W.zombie(4.5, 64, 0.5, { target: A });
W.run(15); check(!broke(W, 'minecraft:oak_door'), 'not counted twice: still standing at 15 s');

head('damage mends, and repairs');
W = world(); A = W.player('Alice', 0.5, 64, 0.5); door(W, 3, 64, 0, 'minecraft:oak_door', TAG.wood); let z = W.zombie(4.5, 64, 0.5, { target: A });
W.run(14); z.alive = false;
const crack = () => Object.values(W.cracks)[0];
check(crack() >= 5, 'cracked to stage ' + crack());
const item = (id, tags) => { const it = { id, used: 0, hasTag: t => (tags || []).includes(t), shrink: n => { it.used += n; } }; return it; };
let planks = item('minecraft:oak_planks', ['minecraft:planks']);
let ev = W.post(W.H.right, { hand: 'MAIN_HAND', level: W.level, block: W.blockAt(3, 65, 0), item: planks, player: A });
check(ev.cancelled && planks.used == 1 && crack() < 5, 'upper door: one plank patches half the damage (stage now ' + crack() + ')');
ev = W.post(W.H.right, { hand: 'MAIN_HAND', level: W.level, block: W.blockAt(3, 64, 0), item: planks, player: A });
check(planks.used == 2 && crack() == -1, 'second plank: fully repaired');
ev = W.post(W.H.right, { hand: 'MAIN_HAND', level: W.level, block: W.blockAt(3, 64, 0), item: planks, player: A });
check(!ev.cancelled && planks.used == 2, 'undamaged door: plank not used');
z = W.zombie(4.5, 64, 0.5, { target: A }); W.run(10); z.alive = false;
const dirt = item('minecraft:dirt');
ev = W.post(W.H.right, { hand: 'MAIN_HAND', level: W.level, block: W.blockAt(3, 64, 0), item: dirt, player: A });
check(!ev.cancelled && dirt.used == 0, 'wrong item does nothing');
z = W.zombie(4.5, 64, 0.5, { target: A }); W.run(2);
W.post(W.H.broken, { level: W.level, block: W.blockAt(3, 65, 0) });
check(crack() == -1, 'breaking upper door clears lower cracks');
W.run(4); z.alive = false;
check(crack() >= 0, 'replacement door takes fresh damage');
W.run(70); check(crack() == -1, 'left alone for a minute, the damage mends');
noWarnings(W);

// ---------- noise ----------
head('machine noise');
W = world(); A = W.player('Alice', 8, 64, 8);
const be = (x, y, z, id, extra) => { W.set(x, y, z, id, []); const b = Object.assign({ getBlockPos: () => P(x, y, z) }, extra); const k = (x >> 4) + '|' + (z >> 4); (W.bes[k] = W.bes[k] || []).push(b); return b; };
let press = be(5, 64, 5, 'create:mechanical_press', { getSpeed: () => 64 });
be(6, 64, 5, 'create:shaft', { getSpeed: () => 64 });
let near = W.zombie(20, 64, 5), far = W.zombie(45, 64, 5), busy = W.zombie(15, 64, 5, { target: A }), close = W.zombie(9, 64, 5);
W.run(6);
check(W.za.length == 1 && W.za[0].s == 30, 'one Zombie Awareness sound for the press chunk (shafts ignored)');
check(near.moves.length == 1 && far.moves.length == 0 && busy.moves.length == 0 && close.moves.length == 0, 'idle zombie 15 blocks away comes to look; too far, already busy and already there stay put');
press.getSpeed = () => 0; W.za = []; W.run(6);
check(W.za.length == 0, 'machine switched off: quiet');
W = world(); A = W.player('Alice', 8, 64, 8);
be(5, 64, 5, 'createdieselgenerators:diesel_engine', { getSpeed: () => 96 }); let farish = W.zombie(55, 64, 5);
be(20, 64, 5, 'immersiveengineering:diesel_generator', { saveWithoutMetadata: () => ({ toString: () => '{state:{active:1b,tank:{}}}' }) });
W.run(6);
check(farish.moves.length >= 1 && W.za.length == 2 && W.za.every(z => z.s == 60), 'diesel engine and IE generator are loud (64 blocks)');
noWarnings(W);

head('gunfire cooldown');
let advance;
global.ServerEvents = { tick: f => { advance = f; } };
W = world(); advance();
let listener = W.zombie(12, 64, 0);
global.injuryFusionNoise(W.level, 0, 64, 0, false);
global.injuryFusionNoise(W.level, 0, 64, 0, false);
check(listener.moves.length == 1, 'automatic fire throttled in the same dimension');
W.level.dimension = 'minecraft:the_nether';
global.injuryFusionNoise(W.level, 0, 64, 0, false);
check(listener.moves.length == 2, 'same coordinates in another dimension still heard');
delete global.ServerEvents;

head('gunfire');
W = world(); A = W.player('Alice', 0, 64, 0); let g1 = W.zombie(50, 64, 0), g2 = W.zombie(12, 64, 0);
global.injuryFusionNoise(W.level, 0, 64, 0, false);
check(g1.moves.length == 1 && g2.moves.length == 1, 'a gunshot draws zombies 50 blocks away');
g1.moves = []; g2.moves = [];
global.injuryFusionNoise(W.level, 0, 64, 0, true);
check(g1.moves.length == 0 && g2.moves.length == 1, 'suppressed: only zombies close by hear it');
let gunHandlers = [];
global.ForgeEvents = { onEvent: (cls, f) => gunHandlers.push([cls, f]) };
eval(fs.readFileSync(gunPath, 'utf8'));
check(gunHandlers.length == 1 && gunHandlers[0][0] == 'com.tacz.guns.api.event.common.GunShootEvent', 'startup hook registers on TaCZ\'s shoot event');
const shot = (server, tag) => ({ getLogicalSide: () => ({ isServer: () => server }), getShooter: () => A, getGunItemStack: () => ({ getTag: () => (tag ? { toString: () => tag } : null) }) });
g1.moves = []; g2.moves = []; gunHandlers[0][1](shot(true, '{AttachmentMUZZLE:{id:"tacz:muzzle_silencer_vulture"}}'));
check(g1.moves.length == 0 && g2.moves.length == 1, 'gun with a silencer: quiet');
g1.moves = []; gunHandlers[0][1](shot(true, null)); check(g1.moves.length == 1, 'plain gun: loud');
g1.moves = []; gunHandlers[0][1](shot(false, null)); check(g1.moves.length == 0, 'client-side copy of the event ignored');
noWarnings(W);

// ---------- horde warning ----------
head('horde at your base');
W = world(); A = W.player('Alice', 10, 64, 0, { home: [0, 64, 0] });
let hz = W.zombie(80, 64, 0, { horde: true });
W.post(W.H.spawned, { entity: hz, level: W.level });
check(A.chat.length == 1 && /closing in on your base/.test(A.chat[0]), 'warned once');
W.post(W.H.spawned, { entity: W.zombie(70, 64, 0, { horde: true }), level: W.level });
check(A.chat.length == 1, 'not spammed for every horde zombie');
W.post(W.H.spawned, { entity: W.zombie(70, 64, 0), level: W.level });
check(A.chat.length == 1, 'ordinary zombie: no warning');
W = world(); A = W.player('Alice', 300, 64, 0, { home: [0, 64, 0] });
W.post(W.H.spawned, { entity: W.zombie(380, 64, 0, { horde: true }), level: W.level });
check(A.chat.length == 0, 'away from home: no base warning');

// ---------- secured base ----------
head('spawns in a claimed base');
W = world({ claims: { '0|0': 'uuid-player', '1|0': '00000000-0000-0000-0000-000000000000' } });
const spawn = (x, z, o) => { o = o || {}; return W.post(W.H.check, { type: o.type || 'NATURAL', x, y: 64, z, level: W.level,
	entity: { getType: () => ({ getCategory: () => ({ isFriendly: () => !!o.friendly }) }) },
	block: { getBlockLight: () => o.light || 0, getCanSeeSky: () => o.sky !== false } }).cancelled; };
check(spawn(5, 5, { light: 4 }) === true, 'claimed + lit: blocked');
check(spawn(5, 5, { sky: false }) === true, 'claimed + under a roof: blocked');
check(spawn(5, 5) === false, 'claimed but dark and open: spawns');
check(spawn(40, 5, { light: 4 }) === false, 'unclaimed + lit: left to the pack\'s own light rules');
check(spawn(20, 5, { light: 4 }) === false, 'server claim (towns): not a player base, left alone');
check(spawn(5, 5, { light: 4, type: 'SPAWNER' }) === false, 'spawners still work');
check(spawn(5, 5, { light: 4, friendly: true }) === false, 'animals unaffected');
noWarnings(W);

// ---------- tags ----------
head('tags.js');
const tagCalls = [];
global.ServerEvents = { tags: (type, f) => f({ add: (t, v) => tagCalls.push(['add', type, t, v]), remove: (t, v) => tagCalls.push(['remove', type, t, v]) }) };
eval(fs.readFileSync(tagsPath, 'utf8'));
const adds = tagCalls.filter(c => c[0] == 'add').map(c => c[2]);
check(['injury_fusion:zombie_bash/flimsy', 'injury_fusion:zombie_bash/wood', 'injury_fusion:zombie_bash/heavy', 'enhancedai:miner_block_blacklist'].every(t => adds.includes(t)) && tagCalls.every(c => c[1] == 'block'), 'adds all four block tags');
const black = tagCalls.find(c => c[2] == 'enhancedai:miner_block_blacklist')[3];
const blocked = id => black.some(v => (v instanceof RegExp ? v.test(id) : v == id));
check(['minecraft:stone_bricks', 'minecraft:bricks', 'minecraft:white_concrete', 'minecraft:polished_andesite', 'minecraft:iron_door', 'securitycraft:reinforced_glass', 'create:andesite_casing'].every(blocked), 'built walls are off-limits to digging zombies');
check(!['minecraft:white_concrete_powder', 'minecraft:stone', 'minecraft:dirt', 'minecraft:oak_door', 'minecraft:glass'].some(blocked), 'natural stone, dirt, wooden doors and glass are not');

console.log('\n' + (fail ? fail + ' check(s) FAILED' : 'all checks passed'));
