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
bus.addListener('NORMAL', false, null, ev => { if (CASING_GUNS.has(ev.stack.tag.getString('GunId'))) { if (!ev.shooter.player) throw new Error('ClassCastException: ' + ev.shooter.name + ' cannot be cast to Player'); ev.casings++; } });
const tag = (id) => { const m = { GunId: id }; return { contains: k => k in m, getString: k => m[k], putString: (k, v) => { m[k] = v; } }; };
const fire = (shooter, id) => { const ev = { shooter: Object.assign({ isPlayer: () => !!shooter.player }, shooter), stack: { tag: tag(id), getNbt() { return this.tag; } }, casings: 0, getShooter() { return this.shooter; }, getGunItemStack() { return this.stack; }, getLogicalSide: () => ({ isServer: () => true }) }; const canceled = bus.post(ev); return { ev, bulletFired: !canceled, idAfter: ev.stack.tag.getString('GunId') }; };
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL ' + m); } };
let r;
try { r = fire({ name: 'Husk' }, 'tacz:glock_17'); ok(true); } catch (e) { ok(false, 'mob shot crashed: ' + e.message); }
ok(r && r.bulletFired, 'mob bullet still fires'); ok(r && r.idAfter === 'tacz:glock_17', 'mob gun id restored'); ok(r && r.ev.casings === 0, 'no casing for mob');
r = fire({ name: 'Steve', player: true }, 'tacz:m4a1'); ok(r.ev.casings === 1 && r.idAfter === 'tacz:m4a1' && r.bulletFired, 'player keeps casings');
r = fire({ name: 'Husk' }, 'tacz:unknown_gun'); ok(r.bulletFired && r.idAfter === 'tacz:unknown_gun', 'non-casing gun untouched');
ok(logs.some(l => /fix active/.test(l)) && !logs.some(l => /^[WE]/.test(l)), 'no warnings: ' + logs.join(' | '));
console.log(bad ? bad + ' checks FAILED' : 'Shots Fired fix: all checks passed');
