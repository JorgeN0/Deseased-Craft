// Fake Forge event bus with priorities, Shots Fired's listener and TaCZ's fire sequence.
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
const ORDER = ['HIGHEST', 'HIGH', 'NORMAL', 'LOW', 'LOWEST'];
const listeners = [];
const bus = { addListener: (prio, recvCanceled, cls, fn) => listeners.push({ p: ORDER.indexOf(String(prio)), fn, recvCanceled }), post(ev) { [...listeners].sort((a, b) => a.p - b.p).forEach(l => { if (!ev.canceled || l.recvCanceled) l.fn(ev); }); return !!ev.canceled; } };
const classes = { 'net.minecraftforge.common.MinecraftForge': { EVENT_BUS: bus }, 'net.minecraftforge.eventbus.api.EventPriority': { HIGHEST: 'HIGHEST', LOWEST: 'LOWEST', NORMAL: 'NORMAL' }, 'com.tacz.guns.api.event.common.GunFireEvent': {} };
const logs = [];
const Java = { loadClass: (n) => { if (!classes[n]) throw new Error('no class ' + n); return classes[n]; } };
const console2 = { info: m => logs.push('I ' + m), warn: m => logs.push('W ' + m), error: m => logs.push('E ' + m) };
new Function('Java', 'console', src)(Java, console2);
const CASING_GUNS = new Set(['tacz:glock_17', 'tacz:m4a1']);
// Shots Fired: reads GunId at NORMAL priority, then casts the shooter to Player (throws for mobs).
bus.addListener('NORMAL', false, null, ev => { if (ev.getLogicalSide().isServer() && CASING_GUNS.has(ev.stack.tag?.getString('GunId'))) { if (!ev.shooter.player) throw new Error('ClassCastException: ' + ev.shooter.name + ' cannot be cast to Player'); ev.casings++; } });
const tag = (id) => { const m = { GunId: id }; return { contains: k => k in m, getString: k => m[k], putString: (k, v) => { m[k] = v; } }; };
let stack = (id) => ({ tag: id == null ? null : tag(id), getNbt() { return this.tag; } });
let fire = (shooter, gun, { server = true, during, canceled = false } = {}) => {
	let ev = { shooter: Object.assign({ isPlayer: () => !!shooter.player }, shooter), stack: gun, casings: 0, during, canceled,
		getShooter() { return this.shooter; }, getGunItemStack() { return this.stack; }, getLogicalSide: () => ({ isServer: () => server }) };
	return { ev, bulletFired: !bus.post(ev), idAfter: gun.tag?.getString('GunId') };
};
bus.addListener('HIGH', true, null, ev => { if (ev.during) ev.during(); });
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
let r;
try { r = fire({ name: 'Husk' }, stack('tacz:glock_17')); } catch (e) { ok(false, 'mob shot crashed: ' + e.message); }
ok(r && r.bulletFired, 'mob bullet still fires'); ok(r && r.idAfter === 'tacz:glock_17', 'mob gun id restored'); ok(r && r.ev.casings === 0, 'no casing for mob');
r = fire({ name: 'Steve', player: true }, stack('tacz:m4a1')); ok(r.ev.casings === 1 && r.idAfter === 'tacz:m4a1' && r.bulletFired, 'player keeps casings');
r = fire({ name: 'Husk' }, stack('tacz:unknown_gun')); ok(r.bulletFired && r.idAfter === 'tacz:unknown_gun', 'non-casing gun untouched');

let husk = { name: 'Husk' };
let steve = { name: 'Steve', player: true };
let hiddenId = 'injury_fusion:no_casing';
for (let [name, nested] of [
	['client event', () => ok(fire(husk, stack('tacz:m4a1'), { server: false }).idAfter === 'tacz:m4a1', 'client gun unchanged')],
	['nested player event', () => ok(fire(steve, stack('tacz:m4a1')).ev.casings === 1, 'nested player keeps casing')],
	['nested event without a tag', () => ok(fire(husk, stack()).bulletFired, 'untagged gun still fires')],
	['nested mob event', () => {
		let shot = fire(husk, stack('tacz:m4a1'), { canceled: true });
		ok(!shot.bulletFired && shot.idAfter === 'tacz:m4a1', 'canceled nested mob gun id restored');
	}],
	['nested event on the same stack', gun => {
		let shot = fire(husk, gun);
		ok(shot.bulletFired && shot.ev.casings === 0 && shot.idAfter === hiddenId, 'same-stack shot keeps the outer id hidden');
	}]
]) {
	let gun = stack('tacz:glock_17');
	try {
		r = fire(husk, gun, { during: () => {
			ok(gun.tag.getString('GunId') === hiddenId, 'outer id hidden before ' + name);
			nested(gun);
			ok(gun.tag.getString('GunId') === hiddenId, 'outer id hidden after ' + name);
		} });
		ok(r.bulletFired && r.ev.casings === 0 && r.idAfter === 'tacz:glock_17', 'outer shot fires and restores id after ' + name);
	} catch (e) {
		ok(false, name + ' crashed: ' + e.message);
	}
}
ok(logs.some(l => /fix active/.test(l)) && !logs.some(l => /^[WE]/.test(l)), 'no warnings: ' + logs.join(' | '));
console.log(bad ? bad + ' checks FAILED' : 'Shots Fired fix: all checks passed');
process.exitCode = bad ? 1 : 0;
