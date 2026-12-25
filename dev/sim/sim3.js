// Runs limbs.js + medical.js together against stand-in KubeJS objects with two players.
const fs = require('fs');
const [limbsPath, medicalPath, hordesDir] = process.argv.slice(2);
const H = { hurt: [], tick: [], click: [], interact: [], respawn: [] };
global.EntityEvents = { hurt: f => H.hurt.push(f) };
global.PlayerEvents = { tick: f => H.tick.push(f), respawned: f => H.respawn.push(f) };
global.ItemEvents = { rightClicked: f => H.click.push(f), entityInteracted: f => H.interact.push(f) };
// EquipmentSlot is NOT global in KubeJS: each script must load it itself
global.Item = { of: id => ({ id: id }) };
let rnd = null; const realRandom = Math.random; Math.random = () => (rnd === null ? realRandom() : rnd);

let T = 0;
const log = [];
function tag() {
	const m = {};
	const g = (k, d) => (k in m ? m[k] : d);
	return {
		_m: m, contains: k => k in m, remove: k => { delete m[k]; },
		getString: k => g(k, ''), putString: (k, v) => { m[k] = String(v); },
		getLong: k => g(k, 0), putLong: (k, v) => { m[k] = Math.trunc(v); },
		getInt: k => g(k, 0), putInt: (k, v) => { m[k] = Math.trunc(v); },
		getDouble: k => g(k, 0), putDouble: (k, v) => { m[k] = Number(v); },
		getBoolean: k => !!m[k], putBoolean: (k, v) => { m[k] = !!v; }
	};
}
const players = {};
let nextId = 1;
function makePlayer(name) {
	const s = { name, id: nextId++, health: 20, max: 20, food: 20, shift: false, head: '', biome: 'minecraft:plains', fx: {}, limbs: { left_arm: false, right_arm: false, left_leg: false, right_leg: false }, wear: 0, given: [] };
	const p = {
		_s: s, getServer: () => server, getGameProfile: () => ({ getName: () => name }), getId: () => s.id, getStringUUID: () => 'uuid-' + name,
		persistentData: tag(), isPlayer: () => true, isAlive: () => s.health > 0, isSpectator: () => !!s.spectator, isCreative: () => !!s.creative,
		isBlocking: () => !!s.blocking, isDamageSourceBlocked: src => !!s.blocking && !(src && src.fromBehind), get invulnerableTime() { return s.invulnerableTime || 0; },
		'cripple_player$isLeftArmDisabled': () => s.limbs.left_arm, 'cripple_player$isRightArmDisabled': () => s.limbs.right_arm,
		'cripple_player$isLeftLegDisabled': () => s.limbs.left_leg, 'cripple_player$isRightLegDisabled': () => s.limbs.right_leg,
		getActiveEffects: () => {
			const l = Object.keys(s.fx).map(id => ({ getDescriptionId: () => 'effect.' + id.replace(':', '.'), getAmplifier: () => s.fx[id].amp, getDuration: () => s.fx[id].dur }));
			let i = 0; return { iterator: () => ({ hasNext: () => i < l.length, next: () => l[i++] }) };
		},
		tell: x => log.push(name + ' CHAT ' + x), setStatusMessage: x => log.push(name + ' BAR  ' + x),
		isShiftKeyDown: () => s.shift, getMainArm: () => ({ name: () => 'RIGHT' }),
		getHealth: () => s.health, setHealth: h => { s.health = h; }, getMaxHealth: () => s.max,
		getFoodData: () => ({ getFoodLevel: () => s.food }),
		damageEquipment: (slot, n) => { s.wear += n; }, give: it => s.given.push(it.id),
		get block() { return { biomeId: s.biome }; }, get headArmorItem() { return { id: s.head }; }
	};
	players[name] = p;
	return p;
}
const server = {
	overworld: () => ({ getGameTime: () => T }),
	runCommandSilent: cmd => {
		const a = cmd.split(' ');
		const p = players[a[0] == 'execute' ? a[2] : a[a[0] == 'effect' ? 2 : 1]];
		if (a[0] == 'cripple') { p._s.limbs[a[2]] = a[3] == 'true'; log.push('CMD ' + cmd); return 1; }
		if (a[0] == 'effect' && a[1] == 'give') { p._s.fx[a[3]] = { amp: Number(a[5]), dur: Number(a[4]) * 20 }; return 1; }
		if (a[0] == 'effect' && a[1] == 'clear') { delete p._s.fx[a[3]]; return 1; }
		if (a[0] == 'damage') { p._s.health -= Number(a[2]); log.push('CMD ' + cmd); return 1; }
		return 1;
	}
};
global.Java = { loadClass: n => { if (n == 'net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI') return { isKnockedOut: p => !!p._s.ko }; if (n == 'net.minecraft.world.entity.EquipmentSlot') return { MAINHAND: 'MAINHAND', OFFHAND: 'OFFHAND' }; throw new Error('no class ' + n); } };
eval(fs.readFileSync(limbsPath, 'utf8'));
eval(fs.readFileSync(medicalPath, 'utf8'));

const A = makePlayer('Alice'), B = makePlayer('Bob');
function post(list, ev) { // KubeJS: cancel() ends the handler and stops later handlers
	ev.cancelled = false;
	ev.cancel = () => { ev.cancelled = true; throw 'EXIT'; };
	for (const f of list) { try { f(ev); } catch (e) { if (e === 'EXIT') return ev; throw e; } }
	return ev;
}
function second() {
	T += 20;
	for (const p of [A, B]) {
		for (const id of Object.keys(p._s.fx)) { p._s.fx[id].dur -= 20; if (p._s.fx[id].dur <= 0) delete p._s.fx[id]; }
		H.tick.forEach(f => f({ player: p }));
	}
}
const secs = n => { for (let i = 0; i < n; i++) second(); };
function item(id) { const it = { id, used: 0, shrink: n => { it.used += n; } }; return it; }
function click(p, id, hand) { const it = item(id); const ev = post(H.click, { player: p, item: it, hand: { name: () => hand || 'MAIN_HAND' } }); return { used: it.used, cancelled: ev.cancelled }; }
function useOn(m, p, id, delay = 0) { // client sends interact, then use-item in the same tick or the next
	const it = item(id);
	const e1 = post(H.interact, { player: m, target: p, item: it, hand: { name: () => 'MAIN_HAND' } });
	const it2 = item(id);
	T += delay;
	const e2 = post(H.click, { player: m, item: it2, hand: { name: () => 'MAIN_HAND' } });
	T -= delay;
	return { used: it.used + it2.used, interactCancelled: e1.cancelled, selfUseCancelled: e2.cancelled };
}
const pdOf = p => p.persistentData;
let fail = 0;
const step = t => { console.log('\n# ' + t); log.splice(0).forEach(l => console.log('  ' + l)); };
const check = (ok, msg) => { console.log((ok ? '  PASS ' : '  FAIL ') + msg); if (!ok) fail++; };

second(); step('start');

// A. Wound infection
A._s.fx['apocalypsenow:bleeding'] = { amp: 0, dur: 600 };
second(); step('Alice starts bleeding');
check(pdOf(A).getString('if_wound') == 'dirty', 'wound marked dirty');
rnd = 0; secs(180); rnd = null; step('3 minutes pass without cleaning (infection roll forced)');
check(pdOf(A).getString('if_wound') == 'infected' && pdOf(A).getInt('if_sep_stage') == 1, 'wound infected, stage I');
rnd = 0.99; secs(300); step('5 more minutes');
check(pdOf(A).getInt('if_sep_stage') == 2, 'stage II');
secs(300); const hpBefore = A._s.health; secs(30); rnd = null; step('stage III for 30 s');
check(pdOf(A).getInt('if_sep_stage') == 3 && A._s.health < hpBefore, 'stage III hurts (' + hpBefore + ' -> ' + A._s.health + ')');
let r = click(A, 'apocalypsenow:antibiotics'); step('antibiotics at stage III');
check(r.used == 1 && r.cancelled && pdOf(A).getInt('if_sep_stage') == 1, 'one dose: back to stage I');
r = click(A, 'apocalypsenow:antibiotics'); step('second dose right away');
check(r.used == 0 && pdOf(A).getString('if_wound') == 'infected', 'cooldown: nothing used');
secs(121); r = click(A, 'apocalypsenow:antibiotics'); step('second dose after the cooldown');
check(r.used == 1 && pdOf(A).getString('if_wound') == '', 'wound infection cured');
r = click(A, 'apocalypsenow:antibiotics'); step('antibiotics with nothing to treat');
check(!r.cancelled && r.used == 0, 'left to the item\'s own behaviour');
A._s.health = 20;

// B. Cleaning with alcohol
A._s.fx['apocalypsenow:bleeding'] = { amp: 0, dur: 200 };
second(); r = click(A, 'apocalypsenow:alcohol'); step('new wound, cleaned with alcohol');
check(r.used == 1 && r.cancelled && pdOf(A).getString('if_wound') == 'clean', 'alcohol cleans and is used up');
rnd = 0; secs(185); rnd = null; step('3 minutes later');
check(pdOf(A).getString('if_wound') == '', 'clean wound heals with no infection roll');

// C. Blood loss and transfusion
A._s.fx['apocalypsenow:severebleeding'] = { amp: 0, dur: 620 };
secs(30); step('30 s of severe bleeding');
check(Math.abs(pdOf(A).getDouble('if_blood') - 40) < 0.01, 'blood 100 -> ' + pdOf(A).getDouble('if_blood'));
check(!!A._s.fx['minecraft:slowness'] && !!A._s.fx['minecraft:weakness'], 'slowness and weakness from blood loss');
delete A._s.fx['apocalypsenow:severebleeding'];
r = click(A, 'apocalypsenow:emptybloodbag'); step('try to give blood at 40%');
check(r.cancelled && Math.abs(pdOf(A).getDouble('if_blood') - 40) < 0.01, 'refused, blood unchanged at ' + pdOf(A).getDouble('if_blood'));
r = click(A, 'apocalypsenow:bloodbag'); step('blood bag');
check(Math.abs(pdOf(A).getDouble('if_blood') - 80) < 0.01 && !r.cancelled, 'blood 80%, Apocalypse Now still handles the bag');
pdOf(A).remove('if_wound'); pdOf(A).remove('if_wound_at');

// E. Treating another player
B._s.fx['apocalypsenow:bleeding'] = { amp: 0, dur: 600 }; B._s.health = 10;
second();
r = useOn(A, B, 'apocalypsenow:bandage'); step('Alice bandages Bob');
check(!B._s.fx['apocalypsenow:bleeding'] && B._s.health == 14 && pdOf(B).getString('if_wound') == 'clean', 'Bob: bleeding stopped, +4 health, wound clean');
check(r.used == 1 && r.interactCancelled && r.selfUseCancelled, 'one bandage used; the same click did not also bandage Alice');
r = useOn(A, B, 'apocalypsenow:bandage'); step('again, Bob is not bleeding now');
check(r.used == 0, 'refused, nothing used');
r = useOn(A, B, 'apocalypsenow:emptybloodbag'); step('draw Bob\'s blood, Bob not crouching');
check(r.used == 0 && A._s.given.length == 0, 'refused without consent');
B._s.shift = true; r = useOn(A, B, 'apocalypsenow:emptybloodbag'); B._s.shift = false; step('Bob crouches');
check(r.used == 1 && A._s.given[0] == 'apocalypsenow:bloodbag' && Math.abs(pdOf(B).getDouble('if_blood') - 75) < 0.6, 'Alice gets a blood bag, Bob blood ' + pdOf(B).getDouble('if_blood').toFixed(1));
B._s.fx['apocalypsenow:brokenleg'] = { amp: 0, dur: 6000 };
r = useOn(A, B, 'apocalypsenow:splint'); step('splint on Bob\'s broken leg');
check(!B._s.fx['apocalypsenow:brokenleg'] && !!B._s.fx['apocalypsenow:splintedleg'] && r.used == 1, 'leg set');

// Medical kit stops severe bleeding on another player, including while the patient is knocked out.
B._s.fx['apocalypsenow:severebleeding'] = { amp: 0, dur: 600 };
B._s.ko = true;
r = useOn(A, B, 'apocalypsenow:medicalkit', 1); step('medical kit on Bob while knocked out and bleeding severely');
check(!B._s.fx['apocalypsenow:severebleeding'] && r.used == 1 && r.selfUseCancelled, 'severe bleeding stopped; only Bob was treated');
B._s.ko = false;

// Stand-in for the gore treatment hook, which sim_gore tests separately.
let dressingWarnings = [];
global.injuryFusionGuts = {
	isGutted: p => pdOf(p).contains('if_gutted'),
	treat(p, id, medic) {
		if (!this.isGutted(p)) return false;
		dressingWarnings.push({ p, id, medic });
		return false;
	}
};
console.log('\n# Dressings on gutted players');
let bleeding = { amp: 0, dur: 600 };
pdOf(A).putLong('if_gutted', T);
A._s.fx['apocalypsenow:severebleeding'] = bleeding;
pdOf(A).putString('if_wound', 'dirty');
let bobHealth = B._s.health;
pdOf(B).putLong('if_gutted', T);
B._s.fx['apocalypsenow:severebleeding'] = bleeding;
for (let id of ['apocalypsenow:bandage', 'apocalypsenow:cleanrags', 'apocalypsenow:rags']) {
	r = click(A, id);
	let selfWarning = dressingWarnings.pop();
	check(r.used == 0 && r.cancelled && pdOf(A).getString('if_wound') == 'dirty' && selfWarning?.p === A && selfWarning.id == id && selfWarning.medic === A, id + ' refused on self with stitching warning');
	r = useOn(A, B, id, 1);
	let medicWarning = dressingWarnings.pop();
	check(r.used == 0 && r.interactCancelled && r.selfUseCancelled && B._s.health == bobHealth && B._s.fx['apocalypsenow:severebleeding'] === bleeding && medicWarning?.p === B && medicWarning.id == id && medicWarning.medic === A, id + ' refused on teammate with stitching warning to medic');
}
delete global.injuryFusionGuts;
for (let p of [A, B]) {
	pdOf(p).remove('if_gutted');
	delete p._s.fx['apocalypsenow:severebleeding'];
}
pdOf(A).remove('if_wound');

// K. Antibiotics on someone with the zombie infection
B._s.fx['hordes:infected'] = { amp: 2, dur: 8000 };
r = useOn(A, B, 'apocalypsenow:antibiotics'); step('antibiotics for Bob at zombie-infection stage III');
check(B._s.fx['hordes:infected'].amp == 1 && r.used == 1, 'Bob pushed back to stage II');

// G. Vaccine
r = useOn(A, B, 'injury_fusion:vaccine'); step('vaccinate Bob while infected');
check(r.used == 0, 'refused: already infected');
delete B._s.fx['hordes:infected']; second();
r = click(A, 'injury_fusion:vaccine'); step('Alice vaccinates herself');
check(r.used == 1 && !!A._s.fx['hordes:immunity'], 'immunity given');
delete A._s.fx['hordes:immunity']; second(); step('milk clears it');
check(!!A._s.fx['hordes:immunity'], 'immunity put back');

// I. Horde zombies
const horde = { getId: () => 900, isPlayer: () => false, type: 'minecraft:zombie', isInvertedHealAndHarm: () => true, getLootTable: () => 'deceasedcraft:entity/t1_ammunitions' };
const plain = { getId: () => 901, isPlayer: () => false, type: 'minecraft:zombie', isInvertedHealAndHarm: () => true, getLootTable: () => 'minecraft:entities/zombie' };
const hit = (p, z, srcExtra) => post(H.hurt, { entity: p, source: Object.assign({ getEntity: () => z, getDirectEntity: () => z }, srcExtra) });
rnd = 0; hit(B, plain); step('ordinary zombie hits Bob (roll forced)');
check(!B._s.fx['hordes:infected'], 'no extra infection');
hit(A, horde); step('horde zombie hits vaccinated Alice');
check(!A._s.fx['hordes:infected'], 'vaccine protects');
for (let [state, value] of Object.entries({ ko: true, creative: true, spectator: true, blocking: true, invulnerableTime: 11 })) {
	B._s[state] = value;
	hit(B, horde);
	check(!B._s.fx['hordes:infected'], 'horde bite skipped with ' + state);
	delete B._s[state];
	delete B._s.fx['hordes:infected'];
}
B._s.blocking = true;
hit(B, horde, { fromBehind: true });
check(!!B._s.fx['hordes:infected'] && B._s.fx['hordes:infected'].amp == 0, 'horde bite from behind shield lands');
delete B._s.blocking;
delete B._s.fx['hordes:infected'];
B._s.invulnerableTime = 10;
hit(B, horde); rnd = null; step('horde zombie hits Bob');
check(!!B._s.fx['hordes:infected'] && B._s.fx['hordes:infected'].amp == 0, 'Bob infected, stage I');
B._s.invulnerableTime = 0;
delete B._s.fx['hordes:infected']; second(); log.splice(0);

// H. Radiation
B._s.biome = 'biomesoplenty:wasteland'; secs(60); step('Bob in the wasteland without a mask for 60 s');
const dose1 = pdOf(B).getDouble('if_rad');
check(Math.abs(dose1 - 30) < 0.01, 'dose ' + dose1);
B._s.head = 'apocalypsenow:gasmask_helmet'; secs(10); step('puts on a gas mask');
check(pdOf(B).getDouble('if_rad') < dose1, 'no more uptake, dose falling');
B._s.head = ''; click(B, 'injury_fusion:iodine_pills'); const d2 = pdOf(B).getDouble('if_rad'); secs(20); step('mask off, iodine pills, 20 s');
check(Math.abs(pdOf(B).getDouble('if_rad') - (d2 + 20 * 0.125)) < 0.01, 'uptake cut to a quarter');
B._s.biome = 'minecraft:plains'; pdOf(B).putDouble('if_rad', 0); second(); log.splice(0);

// J. Saw on someone else
const sawOn = (shift) => { A._s.shift = shift; const x = useOn(A, B, 'apocalypsenow:saw'); A._s.shift = false; return x; };
r = sawOn(false); step('Alice right-clicks Bob with the saw');
check(pdOf(A).getString('if_saw_patient_target') == 'left_arm' && pdOf(A).getString('if_saw_target') == '', 'picked Bob\'s left arm, Alice\'s own target untouched');
r = sawOn(true); step('sneak + right-click, Bob not crouching');
check(!B._s.limbs.left_arm, 'nothing cut without consent');
B._s.shift = true; sawOn(true); step('Bob crouches: first click');
check(!B._s.limbs.left_arm, 'asks to confirm');
sawOn(true); B._s.shift = false; step('second click');
check(B._s.limbs.left_arm && A._s.wear == 25 && !A._s.limbs.left_arm, 'Bob\'s arm off, Alice\'s saw worn, Alice intact');

// L. Own saw still works
A._s.shift = false; click(A, 'apocalypsenow:saw'); A._s.shift = true; click(A, 'apocalypsenow:saw'); click(A, 'apocalypsenow:saw'); A._s.shift = false; step('Alice saws off her own left arm');
check(A._s.limbs.left_arm, 'self-cut still works');

// M. Hardcore Revival: knocked down
log.splice(0);
pdOf(A).putDouble('if_blood', 5); A._s.fx['apocalypsenow:severebleeding'] = { amp: 0, dur: 2000 };
A._s.ko = true; secs(10); step('Alice knocked down, still marked as bleeding, for 10 s');
check(Math.abs(pdOf(A).getDouble('if_blood') - 5) < 0.01, 'blood paused while down (' + pdOf(A).getDouble('if_blood') + ')');
A._s.ko = false; second(); step('Alice is picked up');
check(pdOf(A).getDouble('if_blood') >= 27 && log.length >= 0, 'blood back up to ' + pdOf(A).getDouble('if_blood').toFixed(1) + ' after rescue');
delete A._s.fx['apocalypsenow:severebleeding']; pdOf(A).putDouble('if_blood', 100); A._s.health = 20; log.splice(0);

// N. Knocked down by a zombie: Cripple Player's limb roll
const zom = { getId: () => 902, isPlayer: () => false, type: 'minecraft:zombie', isInvertedHealAndHarm: () => true, getLootTable: () => 'minecraft:entities/zombie' };
B._s.limbs.right_arm = false; B._s.limbs.left_arm = false;
rnd = 0; post(H.hurt, { entity: B, source: { getEntity: () => zom, getDirectEntity: () => zom } });
B._s.ko = true; second(); second(); rnd = null; step('zombie grabs Bob\'s arm and knocks him down (roll forced to hit)');
check(B._s.limbs.left_arm && !!B._s.fx['apocalypsenow:severebleeding'], 'Bob loses that arm and bleeds');
B._s.ko = false; second(); B._s.limbs.left_arm = false; second(); log.splice(0);
rnd = 0.5; post(H.hurt, { entity: B, source: { getEntity: () => zom, getDirectEntity: () => zom } });
B._s.ko = true; second(); second(); rnd = null; step('knocked down again, roll misses');
check(!B._s.limbs.left_arm && !B._s.limbs.right_arm && !B._s.limbs.left_leg && !B._s.limbs.right_leg, 'no limb lost');
B._s.ko = false; second(); log.splice(0);

// Respawn
H.respawn.forEach(f => f({ player: B })); step('Bob respawns');
check(!pdOf(B).contains('if_blood') && !pdOf(B).contains('if_wound'), 'blood and wound reset');

// Horde loot tables: does every wave give horde mobs a deceasedcraft:entity/ loot table?
if (hordesDir) {
	const files = fs.readdirSync(hordesDir).filter(f => /loot_script\.json$/.test(f));
	const tables = files.map(f => (fs.readFileSync(hordesDir + '/' + f, 'utf8').match(/"value"\s*:\s*"([^"]+)"/) || [])[1]);
	console.log('\n# horde wave loot tables: ' + files.length + ' files');
	check(tables.every(x => x && x.indexOf('deceasedcraft:entity/') == 0), 'all waves use deceasedcraft:entity/...: ' + [...new Set(tables)].join(', '));
}

console.log('\n' + (fail ? fail + ' check(s) FAILED' : 'all checks passed'));
