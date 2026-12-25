// Simulates nests.js in a stand-in world with real walls, floors, windows and sight lines.
// Usage: node sim_nests.js <nests.js> [seed]
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8');
let seed = Number(process.argv[3] || 1); // same dice every run; pass another number to try others
Math.random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
let fails = 0, passes = 0;
function check(name, ok, extra) { if (ok) passes++; else { fails++; console.log('FAIL ' + name + (extra !== undefined ? '  -> ' + extra : '')); } }

class Tag { constructor() { this.m = new Map(); } contains(k) { return this.m.has(k); } getString(k) { return this.m.get(k) || ''; } putString(k, v) { this.m.set(k, String(v)); } remove(k) { this.m.delete(k); }
  put(k, v) { if (!(v instanceof Tag)) throw new Error('not a tag'); this.m.set(k, v); } getCompound(k) { return this.m.get(k) || new Tag(); }
  putInt(k, v) { this.m.set(k, v); }
  isEmpty() { return this.m.size === 0; }
  copy() {
    let tag = new Tag();
    for (let [k, v] of this.m) tag.m.set(k, v instanceof Tag ? v.copy() : v);
    return tag;
  }
  toString() {
    let fields = [...this.m.keys()].sort().map(k => {
      let value = this.m.get(k);
      return JSON.stringify(k) + ':' + (value instanceof Tag ? String(value) : JSON.stringify(value));
    });
    return '{' + fields.join(',') + '}';
  }
}
class Vec3 { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } }
class Clip { constructor(a, b, see) { Object.assign(this, { a, b, see }); } }
class Pos { constructor(x, y, z) { this.p = [x, y, z]; } getX() { return this.p[0]; } getY() { return this.p[1]; } getZ() { return this.p[2]; } }
const iter = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };

function newWorld(saved) {
  const w = { blocks: new Map(), ents: [], loaded: () => true, difficulty: 'NORMAL', refuse: false, joins: [], saw: 0, calls: 0 };
  const key = (x, y, z) => Math.floor(x) + ',' + Math.floor(y) + ',' + Math.floor(z);
  const get = (x, y, z) => y < 64 ? 'stone' : w.blocks.get(key(x, y, z));
  const solid = b => b && b !== 'spawner';
  w.set = (x, y, z, b) => b ? w.blocks.set(key(x, y, z), b) : w.blocks.delete(key(x, y, z));
  w.persistentData = saved || new Tag();
  w.open = (a, b, see) => { // straight line; glass does not block sight
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 10);
    for (let i = 0; i <= n; i++) { const t = i / n, c = get(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t); if (solid(c) && !(see === 'VISUAL' && c === 'glass')) return false; }
    return true;
  };
  const level = w.level = {
    dimension: 'minecraft:overworld', getDifficulty: () => w.difficulty, hasChunk: (x, z) => w.loaded(x, z),
    getChunkSource: () => ({ getChunkNow: (cx, cz) => !w.loaded(cx, cz) ? null : ({ getBlockEntitiesPos: () => { w.calls++; return { iterator: () => iter([...w.blocks].filter(([k, b]) => b === 'spawner' || b === 'chest').map(([k]) => k.split(',').map(Number)).filter(p => p[0] >> 4 === cx && p[2] >> 4 === cz).map(p => new Pos(...p))) }; } }) }),
    getBlock: pos => ({ get id() { return 'minecraft:' + (get(...pos.p) || 'air'); }, get entityData() { return w.nbt || '{Delay:20s,SpawnData:{entity:{id:"' + (w.mob || 'minecraft:zombie') + '"}},id:"minecraft:mob_spawner"}'; }, set: id => { if (w.breakSet) throw new Error('set failed'); w.set(...pos.p, null); } }),
    clip: c => ({ getType: () => w.open(c.a, c.b, c.see) ? 'MISS' : 'BLOCK' }),
    noCollision: (e, box) => { if (!box || box !== e.box) throw new Error("ambiguous single-argument collision query"); for (const dx of [-.3, .3]) for (const dz of [-.3, .3]) for (const dy of [0, 1, 1.9]) if (solid(get(e.x + dx, e.y + dy, e.z + dz))) return false; return true; },
    getCurrentDifficultyAt: () => ({}), createEntity: id => new Mob(id, w),
    addFreshEntity: e => { if (w.refuse) { e.removed = false; w.on.spawned.forEach(f => f({ entity: e })); return false; } w.join(e); /* In Control refuses only after KubeJS has been told */ w.joins.push(e); if (w.players.some(p => w.open(p.getEyePosition(), new Vec3(e.x, e.y + 1, e.z), 'VISUAL') || Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z) < 6)) w.saw++; return true; }
  };
  w.players = [];
  w.join = e => { e.removed = false; w.ents.push(e); w.on.spawned.forEach(f => f({ entity: e })); };
  w.on = { spawned: [], tick: [], ptick: [] };
  w.logs = [];
  w.start = text => {
    w.on = { spawned: [], tick: [], ptick: [] };
    const con = { info: m => w.logs.push('I ' + m), warn: m => w.logs.push('W ' + m) };
    const classes = {
      'net.minecraft.nbt.CompoundTag': Tag, 'net.minecraft.world.phys.Vec3': Vec3, 'net.minecraft.world.level.ClipContext': Clip,
      'net.minecraft.world.level.ClipContext$Block': { valueOf: s => s }, 'net.minecraft.world.level.ClipContext$Fluid': { valueOf: s => s },
      'net.minecraft.world.entity.MobSpawnType': { valueOf: s => s },
      'net.minecraftforge.event.ForgeEventFactory': { onFinalizeSpawn: (m, l, d, type) => { m.spawnType = type; if (w.cancelSpawn) m.cancelled = true; } }
    };
    new Function('Java', 'EntityEvents', 'ServerEvents', 'PlayerEvents', 'console', text || src)(
      { loadClass: n => { if (!classes[n]) throw new Error('no class ' + n); return classes[n]; } },
      { spawned: f => w.on.spawned.push(f) }, { tick: f => w.on.tick.push(f) }, { tick: f => w.on.ptick.push(f) }, con);
  };
  w.ticks = n => { for (let i = 0; i < n; i++) { w.on.tick.forEach(f => f({ server: w })); w.players.forEach(p => w.on.ptick.forEach(f => f({ player: p }))); } };
  w.seconds = n => w.ticks(n * 20);
  w.waiting = () => [...(w.persistentData.m.get('if_nests') || new Tag()).m.values()].join(';').split(';').filter(Boolean).reduce((a, s) => a + Number(s.split(',')[3]), 0);
  w.zombies = () => w.ents.filter(e => !e.removed && e.alive).length;
  w.player = (x, y, z) => { const p = { x, y, z, getX() { return this.x; }, getY() { return this.y; }, getZ() { return this.z; }, isSpectator: () => !!p.spec, getEyePosition: () => new Vec3(p.x, p.y + 1.6, p.z), getServer: () => w, level: level, stringUuid: 'p' + w.players.length }; w.players.push(p); return p; };
  w.start();
  return w;
}
let ids = 0;
class Mob {
  constructor(type, w) { this.type = type; this.w = w; this.persistentData = new Tag(); this.stringUuid = 'z' + (++ids); this.alive = true; this.removed = true; this.target = null; }
  getBoundingBox() { return this.box = { x: this.x, y: this.y, z: this.z }; }
  get level() { return this.w.level; } moveTo(x, y, z) { this.x = x; this.y = y; this.z = z; } getX() { return this.x; } getY() { return this.y; } getZ() { return this.z; }
  isAlive() { return this.alive; } isRemoved() { return this.removed; } getTarget() { return this.target; } discard() { this.removed = true; }
  blockPosition() { return new Pos(this.x, this.y, this.z); } setPersistenceRequired() { this.persistent = true; } isSpawnCancelled() { return !!this.cancelled; }
  getAllSlots() { return { iterator: () => iter([{ id: this.hand || 'minecraft:air', getNbt: () => this.handTag || null }, { id: 'minecraft:air' }]) }; } hasCustomName() { return !!this.named; }
}
// A closed room of 11x11 around x,z, three high, with a ceiling. wall: block on the west side
function room(w, x, z, wall) {
  for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) for (let y = 64; y <= 67; y++)
    if (y === 67 || Math.abs(a) === 6 || Math.abs(b) === 6) w.set(x + a, y, z + b, a === -6 && y < 67 ? wall || 'stone' : 'stone');
}

function waitingWorld(count) {
  let w = newWorld(), spots = new Tag();
  spots.putString('minecraft:overworld|6|0', '100,64,0,' + count + ',minecraft:zombie');
  w.persistentData.put('if_nests', spots);
  return w;
}

// ---- taking spawners out ----
let w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); w.set(105, 64, 5, 'chest');
let p = w.player(20.5, 64, 0.5); w.seconds(20);
check('a spawner is taken out while you are far away', ![...w.blocks.values()].includes('spawner'));
check('other blocks with contents are left alone', [...w.blocks.values()].includes('chest'));
let total = w.waiting();
check('the spot holds 2 to 5 zombies', total >= 2 && total <= 5, total);
check('nothing is placed from far away', w.zombies() === 0);
const calls = w.calls; w.seconds(20); check('chunks are only searched once', w.calls - calls < 169, w.calls - calls);

// ---- placing ----
p.x = 80.5; w.seconds(20);
check('all of them are there when you reach the building', w.zombies() === total && w.waiting() === 0, w.zombies() + '/' + total);
check('nobody saw one appear', w.saw === 0);
check('they stand on the floor inside the room', w.ents.every(e => e.y === 64 && Math.abs(e.x - 100) < 6 && Math.abs(e.z) < 6));
check('they count as spawner zombies for In Control and do not despawn', w.ents.every(e => e.spawnType === 'SPAWNER' && e.persistent));
w.seconds(60); check('no more ever come', w.joins.length === total);

// ---- killing ----
w.ents[0].alive = false; w.seconds(10); p.x = -200; w.seconds(10);
check('survivors go back to waiting when you leave', w.zombies() === 0 && w.waiting() === total - 1, w.waiting());
p.x = 80.5; w.seconds(20); check('and are there again when you return, minus the dead one', w.zombies() === total - 1);
w.ents.forEach(e => e.alive = false); w.seconds(10); p.x = -200; w.seconds(10); p.x = 80.5; w.seconds(60);
check('a cleared building stays empty', w.zombies() === 0 && w.waiting() === 0);

// ---- sight ----
w = newWorld(); room(w, 100, 0, 'glass'); w.set(100, 64, 0, 'spawner'); p = w.player(85.5, 64, 0.5); w.seconds(20);
check('nothing appears in view behind a window', w.saw === 0, w.saw);
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(101.5, 64, 2.5); w.seconds(20);
check('nothing appears in the room you are standing in', w.zombies() === 0 && w.waiting() > 0);
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(80.5, 64, 0.5); w.player(98.5, 64, 0.5); w.seconds(20);
check('a second player\'s view counts too', w.zombies() === 0 && w.saw === 0);
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(80.5, 90, 0.5); w.seconds(10);
check('spots far above or below stay asleep', w.zombies() === 0);

// The player is in plain sight of the nest at phase 16 but was absent from its phase-6 snapshot.
w = waitingWorld(2); w.ticks(6); w.player(80.5, 64, 0.5); w.ticks(10);
check('a player joining after phase 6 waits for the next cycle', w.zombies() === 0 && w.waiting() === 2);
room(w, 100, 0); w.ticks(20);
check('a newly noted player can wake a hidden nest', w.zombies() === 2 && w.saw === 0);
w = waitingWorld(2); room(w, 100, 0); w.player(80.5, 64, 0.5); w.ticks(6);
w.players.pop(); w.player(80.5, 64, 0.5); w.ticks(10);
check('a player rejoining with the same UUID waits for the next cycle', w.zombies() === 0 && w.waiting() === 2);
w = waitingWorld(2); room(w, 100, 0); p = w.player(-200, 64, 0.5); w.ticks(20);
p.spec = true; w.ticks(6); p.spec = false; p.x = 80.5; w.ticks(10);
check('a player leaving spectator after phase 6 cannot wake the nest', w.zombies() === 0 && w.waiting() === 2);
w = waitingWorld(2); p = w.player(80.5, 64, 0.5);
p.level = { dimension: 'minecraft:the_nether' }; w.ticks(6); p.level = w.level; w.ticks(10);
check('a player switching dimension after phase 6 cannot wake the nest', w.zombies() === 0 && w.waiting() === 2);

// ---- limits ----
w = newWorld(); for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) { room(w, 100 + x * 12, z * 12); for (const d of [-2, 2]) w.set(100 + x * 12 + d, 64, z * 12, 'spawner'); }
p = w.player(60.5, 64, 18.5); w.seconds(6); total = w.waiting(); p.x = 118.5; p.y = 68; w.seconds(1);
check('at most 6 placed per second', w.joins.length <= 6, w.joins.length);
w.seconds(60); check('never more than 40 alive around you', w.zombies() <= 40 && w.zombies() > 20, w.zombies());
check('no zombie is lost or invented', w.zombies() + w.waiting() === total, w.zombies() + '+' + w.waiting() + ' of ' + total);

// ---- saving and restarting ----
const saved = w.persistentData, chunk = w.ents.filter(e => !e.removed);
const w2 = newWorld(saved); w2.blocks = w.blocks; chunk.forEach(e => { e.w = w2; w2.join(e); });
w2.seconds(6); check('saved zombies are not put away before anyone has joined', w2.zombies() === chunk.length);
const q = w2.player(118.5, 68, 18.5); w2.seconds(10); check('nothing changes after a restart', w2.zombies() + w2.waiting() === total);
q.x = -500; w2.seconds(10); check('zombies from before the restart are still put away', w2.zombies() === 0 && w2.waiting() === total, w2.waiting());

// ---- chasing ----
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(80.5, 64, 0.5); w.seconds(20);
w.ents[0].target = { isAlive: () => true, isRemoved: () => false }; p.x = -100; w.seconds(10);
check('a zombie chasing someone is not put away', w.zombies() === 1);

// ---- things you would not want lost ----
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(80.5, 64, 0.5); w.seconds(20); total = w.zombies();
w.ents[0].hand = 'tacz:modern_kinetic_gun'; w.ents[1].named = true; p.x = -200; w.seconds(10);
check('a zombie that picked something up or was named stays with it', w.zombies() === 2 && w.waiting() === total - 2, w.zombies() + '+' + w.waiting());
w = waitingWorld(3); room(w, 100, 0); p = w.player(80.5, 64, 0.5);
w.level.createEntity = id => {
  let mob = new Mob(id, w), stats = new Tag();
  mob.hand = 'minecraft:iron_sword';
  mob.handTag = new Tag();
  mob.handTag.putInt('Damage', 2);
  stats.putInt('Damage', 9);
  mob.handTag.put('stats', stats);
  return mob;
};
w.seconds(20);
let [worn, namedGear, changedStats] = w.ents;
check('remembering equipment leaves the original wear value intact', worn.handTag.contains('Damage'));
worn.handTag.putInt('Damage', 4);
let display = new Tag(); display.putString('Name', 'My sword'); namedGear.handTag.put('display', display);
changedStats.handTag.getCompound('stats').putInt('Damage', 8);
p.x = -200; w.seconds(10);
check('an item wearing out still allows its zombie to go back to waiting', worn.removed && w.waiting() >= 1);
check('a same-id item with a custom name keeps its zombie in the world', !namedGear.removed);
check('a change to nested Damage NBT also keeps its zombie in the world', !changedStats.removed);
check('checking equipment leaves the changed wear value intact', worn.handTag.m.get('Damage') === 4);
w = newWorld(); w.set(100, 64, 0, 'spawner'); w.loaded = () => false; w.player(80.5, 64, 0.5); w.seconds(20);
check('chunks still being generated are left for later', w.calls === 0); w.loaded = () => true; w.seconds(20);
check('and searched once they are ready', w.waiting() >= 2);
w = newWorld(); w.set(100, 64, 0, 'spawner'); w.level.dimension = 'minecraft:the_nether'; w.mob = 'minecraft:blaze'; w.player(80.5, 64, 0.5); w.seconds(20);
check('spawners in the Nether are left alone', [...w.blocks.values()].includes('spawner'));

// A nest on a chunk boundary can roll positions across it, including at negative coordinates.
w = newWorld(); room(w, -16, 8); w.set(-16, 64, 8, 'spawner'); w.player(4.5, 64, 8.5);
w.loaded = cx => cx >= -1;
let unloadedChecks = 0;
const collision = w.level.noCollision;
w.level.noCollision = (e, box) => {
  if (e.x < -16) unloadedChecks++;
  return collision(e, box);
};
w.level.hasChunk = () => { throw new Error('blocking chunk lookup'); };
w.seconds(20);
check('edge nests spawn on the loaded side without probing unloaded ground', w.zombies() >= 2 && unloadedChecks === 0, unloadedChecks);
check('edge nests keep their population when the home chunk unloads', (() => {
  const count = w.zombies();
  w.players[0].x = 100; w.seconds(10);
  w.loaded = cx => cx >= 0; w.players[0].x = 4.5; w.seconds(10);
  return count >= 2 && w.waiting() === count && w.zombies() === 0;
})());
w.loaded = () => true; w.seconds(20);
check('edge nests wake again after reload', w.zombies() >= 2 && w.waiting() === 0);

// Box crossing a boundary while middle stays in the spot's chunk checks the neighbour once.
w = newWorld(); room(w, -16, 8);
let spotData = new Tag();
spotData.putString('minecraft:overworld|-1|0', '-16,64,8,1,minecraft:zombie');
w.persistentData.put('if_nests', spotData);
w.loaded = cx => cx >= -1;
let origChunkSource = w.level.getChunkSource, origCreate = w.level.createEntity, origColl = w.level.noCollision;
let chunkLookups = new Map(), inFindPlace = false, boxProbes = 0;
w.level.getChunkSource = () => {
  let cs = origChunkSource();
  return { getChunkNow: (cx, cz) => { if (inFindPlace) { let k = cx + ',' + cz; chunkLookups.set(k, (chunkLookups.get(k) || 0) + 1); } return cs.getChunkNow(cx, cz); } };
};
w.level.createEntity = id => { inFindPlace = true; chunkLookups.clear(); return origCreate(id); };
w.level.noCollision = (e, box) => { if (e.x - 0.5 < -16) boxProbes++; return origColl(e, box); };
w.player(4.5, 64, 8.5);
// Force x = -15.7 (in chunk -1, box reaches -16.2 in chunk -2), y = 64, z = 8.5 on every try.
let savedRandom = Math.random, ri = 0;
Math.random = () => (ri++ % 5 === 0 ? 0.45 : 0.5);
w.ticks(16);
Math.random = savedRandom;
check('edge nest box crossing boundary skips unloaded neighbour without repeat lookups',
  boxProbes === 0 && chunkLookups.get('-2,0') === 1 && !chunkLookups.has('-1,0') && w.zombies() === 0,
  'probes=' + boxProbes + ' neg2=' + chunkLookups.get('-2,0') + ' neg1=' + chunkLookups.get('-1,0') + ' z=' + w.zombies());

// ---- other mods and settings ----
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(80.5, 64, 0.5); w.refuse = true; w.seconds(20); total = w.waiting();
check('a refused spawn costs nothing', w.zombies() === 0 && total >= 2); w.refuse = false; w.seconds(40);
check('and is tried again later', w.zombies() === total);
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(80.5, 64, 0.5); w.refuse = true; w.seconds(20); total = w.waiting(); w.seconds(1200); p.x = -200; w.seconds(10);
check('a whole refused day does not add zombies', w.waiting() === total, w.waiting() + ' instead of ' + total);
p.x = 80.5; w.refuse = false; w.seconds(60); check('and they all come the day after', w.zombies() === total && w.waiting() === 0, w.zombies() + ' of ' + total);
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(80.5, 64, 0.5); w.cancelSpawn = true; w.seconds(20); check('a cancelled spawn costs nothing', w.zombies() === 0 && w.waiting() >= 2);
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); p = w.player(80.5, 64, 0.5); w.difficulty = 'PEACEFUL'; w.seconds(20); check('peaceful places nothing', w.zombies() === 0 && w.waiting() >= 2);
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); w.mob = 'minecraft:husk'; w.player(80.5, 64, 0.5); w.seconds(20); check('a spawner of another mob keeps its mob', w.ents.length > 1 && w.ents.every(e => e.type === 'minecraft:husk'));
w = newWorld(); w.set(100, 64, 0, 'spawner'); w.nbt = '{}'; w.player(80.5, 64, 0.5); w.seconds(20); check('an unreadable spawner is left in place', [...w.blocks.values()].includes('spawner'));
w = newWorld(); w.set(100, 64, 0, 'spawner'); w.breakSet = true; w.player(20.5, 64, 0.5); w.seconds(20); check('a spot is saved before its block is removed', w.waiting() >= 2);
w = newWorld(); w.set(100, 64, 0, 'spawner'); w.start(src.replace('ENABLED: true', 'ENABLED: false')); w.player(80.5, 64, 0.5); w.seconds(20); check('switched off, spawners stay', [...w.blocks.values()].includes('spawner'));
w = newWorld(); room(w, 100, 0); w.set(100, 64, 0, 'spawner'); w.level.dimension = () => ({ location: () => 'minecraft:overworld' }); w.player(80.5, 64, 0.5); w.seconds(20);
check('works when the game hands out the original dimension method', w.zombies() >= 2);
check('no errors logged', !w.logs.some(l => /^W/.test(l)), w.logs.filter(l => /^W/.test(l)).join(' | '));
console.log(fails ? fails + ' checks FAILED, ' + passes + ' passed' : 'zombie population: all ' + passes + ' checks passed');
process.exit(fails ? 1 : 0);
