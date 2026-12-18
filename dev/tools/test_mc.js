// Pull the MC() helper out of a rewritten file and check it against fake Java-like objects.
// Usage: node test_mc.js <script.js>
const fs = require('fs');
const s = fs.readFileSync(process.argv[2], 'utf8');
const a = s.indexOf('let MC_ALT'), b = s.indexOf("throw new TypeError('injury_fusion: no method");
if (a < 0 || b < 0) { console.log('helper not found'); process.exit(1); }
const end = s.indexOf('\n\t}\n', b) + 3;
const logs = []; const con = { info: (m) => logs.push(m) };
const TABLE = "let MC_SRG = { getEntity: ['m_6815_', 'm_7639_'], dimension: ['m_46472_'], getX: ['m_20165_', 'm_20185_'], putLong: ['m_128356_'], getHealth: ['m_21223_'], distanceToSqr: ['m_20238_', 'm_20280_', 'm_20275_'] };\n";
const MC = new Function('console', TABLE + s.slice(a, end) + '\nreturn MC;')(con);
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m); } };
const cls = (x) => ({ getName: () => x });
const noMethod = (name) => { throw new Error("Can't find method " + name + '(java.lang.Double).'); };

ok(MC({ getEntity: () => 'E', getClass: () => cls('A') }, 'getEntity') === 'E', 'readable name');
// KubeJS's own name for a renamed method (DamageSource.getEntity -> getActual)
const ds = { getActual: () => 'attacker', getClass: () => cls('net.minecraft.world.damagesource.DamageSource') };
ok(MC(ds, 'getEntity') === 'attacker', 'KubeJS rename used');
ok(MC(ds, 'getEntity') === 'attacker' && logs.length === 1, 'remembered, logged once');
// internal name when nothing else exists
ok(MC({ m_7639_: () => 'srg', getClass: () => cls('B') }, 'getEntity') === 'srg', 'internal name fallback');
// property hides the method; KubeJS rename for dimension
ok(MC({ dimension: { x: 1 }, getDimensionKey: () => 'key', getClass: () => cls('ServerLevel') }, 'dimension') === 'key', 'property-shadowed method');
// prefer KubeJS's name for the real Minecraft method over a same-named KubeJS method
ok(MC({ getType: () => 'minecraft:zombie', getEntityType: () => 'TYPE', getClass: () => cls('Zombie') }, 'getType') === 'TYPE', 'prefers getEntityType');
ok(MC({ getType: () => 'fall', getClass: () => cls('DamageSource2') }, 'getType') === 'fall', 'getType still works without getEntityType');
// readable name exists but only for other arguments (distanceToSqr(Vec3)); falls through to getDistanceSq(x,y,z)
const z = { distanceToSqr: (v) => (typeof v === 'number' ? noMethod('distanceToSqr') : 'vec'), getDistanceSq: (x, y, q) => x + y + q, distanceToEntitySqr: (e) => (typeof e === 'number' ? noMethod('distanceToEntitySqr') : 'ent'), getClass: () => cls('Zombie') };
ok(MC(z, 'distanceToSqr', 1, 2, 3) === 6, 'split overloads: xyz');
ok(MC(z, 'distanceToSqr', { e: 1 }) === 'vec', 'split overloads: same name');
// remembered choice for one argument type does not break another of the same count
const z2 = { distanceToSqr: (v) => (v.vec ? 'vec' : noMethod('distanceToSqr')), distanceToEntitySqr: (e) => (e.ent ? 'ent' : noMethod('distanceToEntitySqr')), getClass: () => cls('Skeleton') };
ok(MC(z2, 'distanceToSqr', { ent: 1 }) === 'ent', 'entity version');
ok(MC(z2, 'distanceToSqr', { vec: 1 }) === 'vec', 'recovers from remembered entity version');
// wrong overload skipped; arguments passed through
ok(MC({ m_20165_: () => noMethod('m_20165_'), m_20185_: () => 5, getClass: () => cls('Zombie3') }, 'getX') === 5, 'skips wrong overload');
ok(MC({ m_128356_: (k, v) => k + '=' + v, getClass: () => cls('CompoundTag') }, 'putLong', 'a', 7) === 'a=7', 'passes arguments');
// real errors are not swallowed (and not retried); missing method gives a clear error
let calls = 0;
try { MC({ getActual: () => { calls++; throw new Error('boom'); }, getClass: () => cls('X') }, 'getEntity'); ok(false, 'real error swallowed'); } catch (x) { ok(String(x).includes('boom') && calls === 1, 'real error rethrown once'); }
try { MC({ getClass: () => cls('Y') }, 'getEntity'); ok(false, 'missing not reported'); } catch (x) { ok(/no method getEntity\(\) on Y/.test(String(x)), 'clear missing-method error'); }
// this is kept; objects without getClass work
ok(MC({ v: 3, getHealth() { return this.v; } }, 'getHealth') === 3, 'keeps this, no getClass');
console.log(bad ? `${bad} of ${n} checks FAILED` : `MC helper: ${n} checks passed`);
process.exit(bad ? 1 : 0);
