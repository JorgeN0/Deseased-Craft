// Runs bullets.js + limbs.js + medical.js together (handler order: bullets, limbs, medical).
const fs = require('fs');
const D = require('path').join(__dirname, '../../kubejs/server_scripts/injury_fusion') + '/';
const H = { hurt: [], tick: [], click: [], interact: [], respawn: [], recipes: [] };
global.EntityEvents = { hurt: f => H.hurt.push(f) };
global.PlayerEvents = { tick: f => H.tick.push(f), respawned: f => H.respawn.push(f) };
global.ItemEvents = { rightClicked: f => H.click.push(f), entityInteracted: f => H.interact.push(f) };
global.ServerEvents = { recipes: f => H.recipes.push(f) };
global.Item = { of: (id, nbt) => ({ id: id, nbt }) };
let rnd = null; const realRandom = Math.random;
Math.random = () => (rnd === null ? realRandom() : (typeof rnd === 'function' ? rnd() : rnd));
let T = 0; const log = [];
function tag() {
	const m = {}; const g = (k, d) => (k in m ? m[k] : d);
	return { _m: m, contains: k => k in m, remove: k => { delete m[k]; },
		getString: k => g(k, ''), putString: (k, v) => { m[k] = String(v); },
		getLong: k => g(k, 0), putLong: (k, v) => { m[k] = Math.trunc(v); },
		getInt: k => g(k, 0), putInt: (k, v) => { m[k] = Math.trunc(v); },
		getDouble: k => g(k, 0), putDouble: (k, v) => { m[k] = Number(v); },
		getBoolean: k => !!m[k], putBoolean: (k, v) => { m[k] = !!v; } };
}
const players = {}; let nextId = 1;
function makePlayer(name) {
	const s = { name, id: nextId++, health: 20, max: 20, food: 20, shift: false, head: '', biome: 'minecraft:plains', fx: {},
		limbs: { left_arm: false, right_arm: false, left_leg: false, right_leg: false }, wear: 0, given: [],
		x: 0, y: 64, z: 0, yaw: 0, armor: {}, main: '', off: '', mainArm: 'RIGHT', creative: false, blocking: false, inv: 0 };
	const p = {
		_s: s, type: 'minecraft:player', getEncodeId: () => 'minecraft:player',
		getServer: () => server, getGameProfile: () => ({ getName: () => name }), getId: () => s.id, getStringUUID: () => 'uuid-' + name,
		persistentData: tag(), isPlayer: () => true, isAlive: () => s.health > 0, isSpectator: () => false, isCreative: () => s.creative,
		'cripple_player$isLeftArmDisabled': () => s.limbs.left_arm, 'cripple_player$isRightArmDisabled': () => s.limbs.right_arm,
		'cripple_player$isLeftLegDisabled': () => s.limbs.left_leg, 'cripple_player$isRightLegDisabled': () => s.limbs.right_leg,
		getActiveEffects: () => {
			const l = Object.keys(s.fx).map(id => ({ getDescriptionId: () => 'effect.' + id.replace(':', '.'), getAmplifier: () => s.fx[id].amp, getDuration: () => s.fx[id].dur }));
			let i = 0; return { iterator: () => ({ hasNext: () => i < l.length, next: () => l[i++] }) };
		},
		tell: x => log.push(name + ' CHAT ' + x), setStatusMessage: x => log.push(name + ' BAR  ' + x),
		isShiftKeyDown: () => s.shift, getMainArm: () => ({ name: () => s.mainArm }),
		isBlocking: () => s.blocking, isDamageSourceBlocked: src => s.blocking && !(src && src.fromBehind), get invulnerableTime() { return s.inv; },
		getX: () => s.x, getY: () => s.y, getZ: () => s.z, getBbHeight: () => 1.8, get yBodyRot() { return s.yaw; }, getYRot: () => s.yaw,
		getItemBySlot: slot => ({ id: s.armor[slot] || '' }),
		getMainHandItem: () => ({ id: s.main }), getOffhandItem: () => ({ id: s.off }),
		getHealth: () => s.health, setHealth: h => { s.health = h; }, getMaxHealth: () => s.max,
		getFoodData: () => ({ getFoodLevel: () => s.food }),
		damageEquipment: (slot, n) => { s.wear += n; }, give: it => s.given.push(it.id),
		get block() { return { biomeId: s.biome }; }, get headArmorItem() { return { id: s.head }; }
	};
	players[name] = p; return p;
}
const server = {
	overworld: () => ({ getGameTime: () => T }),
	runCommandSilent: cmd => {
		const a = cmd.split(' ');
		const p = players[a[0] == 'execute' ? a[2] : a[a[0] == 'effect' ? 2 : 1]];
		if (a[0] == 'cripple') { p._s.limbs[a[2]] = a[3] == 'true'; return 1; }
		if (a[0] == 'effect' && a[1] == 'give') { p._s.fx[a[3]] = { amp: Number(a[5]), dur: Number(a[4]) * 20 }; return 1; }
		if (a[0] == 'effect' && a[1] == 'clear') { delete p._s.fx[a[3]]; return 1; }
		if (a[0] == 'damage') { p._s.health -= Number(a[2]); return 1; }
		return 1;
	}
};
global.Java = { loadClass: n => {
	if (n == 'net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI') return { isKnockedOut: p => !!p._s.ko };
	if (n == 'net.minecraft.world.entity.EquipmentSlot') return { HEAD: 'HEAD', CHEST: 'CHEST' };
	throw new Error('no class ' + n); } };
eval(fs.readFileSync(D + 'bullets.js', 'utf8'));
const HB = {}; for (const k in H) HB[k] = H[k].slice();   // bullets-only handlers
eval(fs.readFileSync(D + 'limbs.js', 'utf8'));
eval(fs.readFileSync(D + 'medical.js', 'utf8'));

const A = makePlayer('Alice'), B = makePlayer('Bob');
function post(list, ev) {
	ev.cancelled = false; ev.cancel = () => { ev.cancelled = true; throw 'EXIT'; };
	for (const f of list) { try { f(ev); } catch (e) { if (e === 'EXIT') return ev; throw e; } }
	return ev;
}
function second(only) {
	T += 20;
	for (const p of [A, B]) {
		for (const id of Object.keys(p._s.fx)) { p._s.fx[id].dur -= 20; if (p._s.fx[id].dur <= 0) delete p._s.fx[id]; }
		(only || H).tick.forEach(f => f({ player: p }));
	}
}
const secs = (n, only) => { for (let i = 0; i < n; i++) second(only); };
function stack(id, o) { o = o || {}; const it = { id, used: 0, dmg: 0, shrink: n => { it.used += n; },
	isDamageableItem: () => !!o.dmg, getDamageValue: () => it.dmg, setDamageValue: v => { it.dmg = v; }, getMaxDamage: () => 100 }; return it; }
const hand = h => ({ name: () => h || 'MAIN_HAND' });
function click(p, id, h, only) { const it = stack(id, { dmg: true }); const ev = post((only || H).click, { player: p, item: it, hand: hand(h) }); return { cancelled: ev.cancelled, it }; }
function interact(m, p, id, only) { const it = stack(id, { dmg: true }); const ev = post((only || H).interact, { player: m, target: p, item: it, hand: hand('MAIN_HAND') }); return { cancelled: ev.cancelled, it }; }
const pd = p => p.persistentData;
const bullet = (x, y, z) => ({ type: 'tacz:bullet', getX: () => x, getY: () => y, getZ: () => z, getDeltaMovement: () => ({ x: () => 0, y: () => 0, z: () => -3 }) });
const shot = (e, extra) => Object.assign({ getDirectEntity: () => e, getEntity: () => null, getMsgId: () => 'bullet' }, extra);
function hit(p, src) { return post(H.hurt, { entity: p, source: src }); }
function reset() {
	for (const p of [A, B]) { const s = p._s; Object.keys(pd(p)._m).forEach(k => pd(p).remove(k)); s.fx = {}; s.given = []; s.health = 20; s.ko = false;
		s.shift = false; s.creative = false; s.armor = {}; s.main = ''; s.off = ''; s.mainArm = 'RIGHT'; s.blocking = false; s.inv = 0;
		s.limbs = { left_arm: false, right_arm: false, left_leg: false, right_leg: false }; s.x = 0; s.y = 64; s.z = 0; s.yaw = 0; }
	T += 2000; T -= T % 20; rnd = null; log.length = 0;
}
const msgs = (n, re) => log.filter(l => l.startsWith(n + ' CHAT') && (!re || re.test(l)));
let pass = 0, fails = [], excs = [];
function test(name, fn) {
	reset();
	const rec = [];
	const c = (ok, what, detail) => { rec.push(ok); if (!ok) fails.push(name + ' :: ' + what + (detail !== undefined ? ' | ' + detail : '')); };
	try { fn(c); } catch (e) { excs.push(name + ': ' + (e && e.stack || e)); rec.push(false); }
	const ok = rec.every(x => x) && rec.length > 0;
	if (ok) pass++;
	console.log((ok ? 'PASS ' : 'FAIL ') + name);
}
const bs = p => pd(p).getString('if_bullets');
const has = (p, id) => !!p._s.fx[id];

test('1a right_arm lodged', c => { rnd = 0.1; hit(A, shot(bullet(-0.25, 65.1, 2))); c(bs(A) == '00100', 'digits', bs(A)); c(has(A, 'apocalypsenow:bleeding'), 'bleeding'); });
test('1b chest lodged', c => { rnd = 0.1; hit(A, shot(bullet(0, 65.1, 2))); c(bs(A) == '10000', 'digits', bs(A)); c(has(A, 'apocalypsenow:bleeding'), 'bleeding'); });
test('1c left_leg lodged', c => { rnd = 0.1; hit(A, shot(bullet(0.1, 64.3, 2))); c(bs(A) == '00010', 'digits', bs(A)); c(has(A, 'apocalypsenow:bleeding'), 'bleeding'); });
test('1d head graze', c => { rnd = 0.1; hit(A, shot(bullet(0, 65.6, 2))); c(bs(A) == '', 'no bullet', bs(A)); c(has(A, 'apocalypsenow:bleeding') && has(A, 'minecraft:nausea'), 'bleeding+nausea'); });
test('2a helmet stops head hit', c => { rnd = 0.1; A._s.armor.HEAD = 'apocalypsenow:life_jacket_bullet_helmet_helmet'; hit(A, shot(bullet(0, 65.6, 2)));
	c(!has(A, 'apocalypsenow:bleeding'), 'no bleeding'); c(bs(A) == '', 'no bullet'); });
test('2b vest stops chest hit', c => { rnd = 0.1; A._s.armor.CHEST = 'apocalypsenow:bulletproof_vest_chestplate'; hit(A, shot(bullet(0, 65.1, 2)));
	c(bs(A) == '', 'no bullet', bs(A)); c(!has(A, 'apocalypsenow:bleeding'), 'no bleeding'); });
test('3 through-and-through (random>=0.7)', c => { rnd = 0.8; hit(A, shot(bullet(-0.25, 65.1, 2)));
	c(pd(A).getInt('if_bullet_open') == 1, 'open==1', pd(A).getInt('if_bullet_open')); c(has(A, 'apocalypsenow:bleeding'), 'bleeding'); c(bs(A) == '', 'no bullet', bs(A)); });
test('4a same-tick double hit = one wound', c => { rnd = 0.1; hit(A, shot(bullet(0, 65.1, 2))); hit(A, shot(bullet(0, 65.1, 2)));
	c(bs(A) == '10000', 'digits', bs(A)); });
test('4b creative ignored', c => { rnd = 0.1; A._s.creative = true; hit(A, shot(bullet(0, 65.1, 2))); c(bs(A) == '' && !has(A, 'apocalypsenow:bleeding'), 'nothing', bs(A)); });
test('4c zombie melee ignored', c => { rnd = 0.1; const z = { getId: () => 900, isPlayer: () => false, isInvertedHealAndHarm: () => true, getLootTable: () => 'minecraft:entities/zombie', type: 'minecraft:zombie', getX: () => 0, getY: () => 64, getZ: () => 1, getDeltaMovement: () => ({ x: () => 0, y: () => 0, z: () => 0 }) };
	hit(A, { getDirectEntity: () => z, getEntity: () => z, getMsgId: () => 'mob' }); c(bs(A) == '' && pd(A).getInt('if_bullet_open') == 0, 'nothing', bs(A)); });
test('4d tacz.bullet msg, no entities', c => { rnd = 0.1; hit(A, { getDirectEntity: () => null, getEntity: () => null, getMsgId: () => 'tacz.bullet' });
	c(/[1-9]/.test(bs(A)), 'lodged somewhere', JSON.stringify(bs(A))); });
test('4e blocked shot ignored, behind shield lands', c => { rnd = 0.1; A._s.blocking = true;
	hit(A, shot(bullet(0, 65.1, 2))); c(bs(A) == '' && !has(A, 'apocalypsenow:bleeding'), 'blocked shot ignored', bs(A));
	hit(A, shot(bullet(0, 65.1, 2), { fromBehind: true })); c(bs(A) == '10000' && has(A, 'apocalypsenow:bleeding'), 'behind shield lands', bs(A)); });
test('5a leg bullet keeps slowness', c => { pd(A).putString('if_bullets', '00010'); pd(A).putLong('if_bullet_reopen_at', T); secs(1); c(has(A, 'minecraft:slowness'), 'slowness'); secs(3); c(has(A, 'minecraft:slowness'), 'slowness after 4s'); });
test('5b reopen after 1800 ticks', c => { rnd = 0.99; pd(A).putString('if_bullets', '00010'); pd(A).putLong('if_bullet_reopen_at', T);
	secs(89); c(!has(A, 'apocalypsenow:bleeding'), 'no bleeding at 89s'); log.length = 0; secs(1);
	c(has(A, 'apocalypsenow:bleeding'), 'bleeding at 90s'); c(msgs('Alice', /tears open/).length == 1, 'message'); });
test('5c infection after 600 s', c => { rnd = 0.99; pd(A).putString('if_bullets', '00010'); pd(A).putLong('if_bullet_reopen_at', T); pd(A).putInt('if_bullet_rot', 0);
	secs(599); c(pd(A).getString('if_wound') != 'infected', 'not infected at 599', pd(A).getString('if_wound')); secs(1);
	c(pd(A).getString('if_wound') == 'infected', 'infected', pd(A).getString('if_wound')); c(pd(A).getInt('if_sep_stage') == 1, 'stage 1', pd(A).getInt('if_sep_stage')); });
test('6 self surgery', c => {
	pd(A).putString('if_bullets', '00020'); A._s.main = 'apocalypsenow:scalpel';
	let r = click(A, 'apocalypsenow:scalpel'); c(r.cancelled, 'select cancelled'); c(pd(A).getString('if_bullet_sel') == 'left_leg', 'sel', pd(A).getString('if_bullet_sel')); c(msgs('Alice', /Picked/).length == 1, 'select msg');
	A._s.shift = true; A._s.off = 'apocalypsenow:surgicalclamps'; rnd = 0; A._s.health = 20;
	r = click(A, 'apocalypsenow:scalpel'); c(bs(A) == '00010', 'count dropped', bs(A)); c(pd(A).getInt('if_bullet_open') == 1, 'open==1', pd(A).getInt('if_bullet_open'));
	c(has(A, 'apocalypsenow:severebleeding') && has(A, 'apocalypsenow:bleeding'), 'sev+bleeding'); c(A._s.given.length == 1, 'item given', A._s.given.length); c(A._s.health == 17, 'health 17', A._s.health);
	r = click(A, 'apocalypsenow:scalpel'); c(bs(A) == '00010', 'cooldown: unchanged', bs(A)); c(A._s.health == 17, 'cooldown: health', A._s.health); c(r.cancelled, 'cooldown cancelled');
	// health floor
	T += 20; A._s.health = 2; click(A, 'apocalypsenow:scalpel'); c(A._s.health == 1, 'health floor 1', A._s.health); });
test('7a main-hand blade on right arm (right-handed) refused', c => { pd(A).putString('if_bullets', '00100'); A._s.shift = true; rnd = 0;
	const r = click(A, 'apocalypsenow:scalpel', 'MAIN_HAND'); c(r.cancelled, 'cancelled'); c(bs(A) == '00100', 'still there', bs(A)); c(msgs('Alice', /can't cut into/).length == 1, 'refusal msg'); });
test('7b off-hand blade on right arm allowed', c => { pd(A).putString('if_bullets', '00100'); A._s.shift = true; rnd = 0;
	click(A, 'apocalypsenow:scalpel', 'OFF_HAND'); c(bs(A) == '', 'removed', bs(A)); });
test('8 painkillers', c => { pd(A).putString('if_bullets', '00010'); A._s.shift = true; rnd = 0; A._s.fx['apocalypsenow:painkillerseffect'] = { amp: 0, dur: 2000 };
	click(A, 'apocalypsenow:scalpel'); c(A._s.health == 19, 'health 19', A._s.health); c(!has(A, 'apocalypsenow:pain'), 'no pain'); c(bs(A) == '', 'extracted', bs(A)); });
test('9a clean wound + scalpel stays clean', c => { pd(A).putString('if_bullets', '00010'); pd(A).putString('if_wound', 'clean'); A._s.shift = true; rnd = 0;
	click(A, 'apocalypsenow:scalpel'); c(bs(A) == '', 'extracted'); c(pd(A).getString('if_wound') == 'clean', 'wound clean', pd(A).getString('if_wound')); c(pd(A).getBoolean('if_was_bleeding') === true, 'was_bleeding'); });
test('9b dirty wound + scalpel', c => { pd(A).putString('if_bullets', '00010'); pd(A).putString('if_wound', 'dirty'); pd(A).putLong('if_wound_at', 5); A._s.shift = true; rnd = 0;
	click(A, 'apocalypsenow:scalpel'); c(pd(A).getString('if_wound') == 'dirty', 'dirty'); c(pd(A).getLong('if_wound_at') == T, 'wound_at==T', pd(A).getLong('if_wound_at') + ' vs ' + T); });
test('9c knife on clean wound -> dirty', c => { pd(A).putString('if_bullets', '00010'); pd(A).putString('if_wound', 'clean'); pd(A).putLong('if_wound_at', 5); A._s.shift = true; rnd = 0;
	click(A, 'apocalypsenow:knife'); c(bs(A) == '', 'extracted', bs(A)); c(pd(A).getString('if_wound') == 'dirty', 'dirty', pd(A).getString('if_wound')); c(pd(A).getLong('if_wound_at') == T, 'wound_at==T'); });
for (const id of ['apocalypsenow:knife_spear', 'apocalypsenow:knife_utensils']) test('9d ' + id + ' not a tool', c => { pd(A).putString('if_bullets', '00010'); A._s.shift = true; rnd = 0;
	const r = click(A, id, 'MAIN_HAND', HB); c(!r.cancelled, 'not cancelled'); c(bs(A) == '00010', 'bullet remains'); c(!pd(A).contains('if_surgery_at') && A._s.health == 20, 'nothing happened'); });
test('10 patched after extraction + medical tick no throw', c => { pd(A).putString('if_bullets', '00010'); A._s.shift = true; rnd = 0; click(A, 'apocalypsenow:scalpel');
	c(pd(A).getInt('if_bullet_open') == 1, 'open set'); delete A._s.fx['apocalypsenow:bleeding']; delete A._s.fx['apocalypsenow:severebleeding']; log.length = 0;
	second(); c(!pd(A).contains('if_bullet_open'), 'open removed'); c(msgs('Alice', /patched/).length == 1, 'patched msg'); });
test('11 medic flow', c => {
	pd(B).putString('if_bullets', '00010'); pd(A).putString('if_bullets', '00010'); A._s.off = 'apocalypsenow:surgicalclamps';
	let r = interact(A, B, 'apocalypsenow:scalpel'); c(r.cancelled, 'select cancelled'); c(msgs('Alice', /Picked/).length == 1, 'select msg to medic'); c(pd(A).getLong('if_interact_at') == T, 'interact_at');
	A._s.shift = true; r = interact(A, B, 'apocalypsenow:scalpel'); c(r.cancelled, 'refusal cancelled'); c(msgs('Alice', /has to crouch/).length == 1, 'refusal msg'); c(msgs('Bob', /Crouch if you agree/).length == 1, 'patient asked'); c(bs(B) == '00010', 'untouched');
	B._s.shift = true; rnd = 0; r = interact(A, B, 'apocalypsenow:scalpel'); c(bs(B) == '', 'patient count dropped', bs(B)); c(B._s.given.length == 1 && A._s.given.length == 0, 'item to patient');
	const hp = A._s.health; const r2 = click(A, 'apocalypsenow:scalpel', 'MAIN_HAND', HB); c(bs(A) == '00010' && A._s.health == hp && A._s.given.length == 0 && !r2.cancelled, 'same-tick rightClicked ignored', bs(A) + ' hp ' + A._s.health); });
test('12 no bullets: scalpel not cancelled by bullets.js', c => { const r = click(A, 'apocalypsenow:scalpel', 'MAIN_HAND', HB); c(!r.cancelled, 'not cancelled'); });
test('13 limb missing clears digit', c => { pd(A).putString('if_bullets', '00010'); A._s.limbs.left_leg = true; second(); c(bs(A) == '', 'digit cleared', JSON.stringify(bs(A))); });
test('14 knocked out: hurt ignored, tick skipped', c => { A._s.ko = true; rnd = 0.1; hit(A, shot(bullet(0, 65.1, 2))); c(bs(A) == '', 'hurt ignored', bs(A));
	pd(A).putString('if_bullets', '00010'); pd(A).putInt('if_bullet_rot', 5); second(); c(pd(A).getInt('if_bullet_rot') == 5, 'tick skipped', pd(A).getInt('if_bullet_rot')); });
test('15 respawn clears', c => { const k = ['if_bullets', 'if_bullet_open', 'if_bullet_rot']; pd(A).putString('if_bullets', '10000'); pd(A).putInt('if_bullet_open', 1); pd(A).putInt('if_bullet_rot', 3);
	H.respawn.forEach(f => f({ player: A })); c(k.every(x => !pd(A).contains(x)), 'cleared'); });
test('16 recipe', c => { const rec = []; const ev = { shaped: (o, pat, m) => ({ id: i => rec.push({ o, i }) }) }; H.recipes.forEach(f => f(ev));
	c(rec.some(r => r.o == 'apocalypsenow:surgicalclamps' && r.i == 'injury_fusion:surgical_clamps'), 'recipe', JSON.stringify(rec)); });

console.log('\n' + pass + ' passed, ' + fails.length + ' failed checks');
fails.forEach(f => console.log('FAIL: ' + f));
excs.forEach(e => console.log('EXC: ' + e));
