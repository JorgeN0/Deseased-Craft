// Simulates injury_fusion_zombie_targets.js (startup) + hunt.js (server) with stand-in objects.
// Usage: node sim_hunt.js <zombie_targets.js> <hunt.js>
const fs = require('fs');
const [targetsFile, huntFile] = process.argv.slice(2);
let fails = 0, passes = 0;
function check(name, ok, extra) { if (ok) passes++; else { fails++; console.log('FAIL ' + name + (extra ? '  -> ' + extra : '')); } }

const UNDEAD = { n: 'undead' }, NORMAL = { n: 'normal' };
class Mob {
  constructor(type, o) {
    Object.assign(this, { x: 0, y: 64, z: 0, sees: true, mobType: NORMAL, alive: true, removed: false }, o);
    this.type = type; this.uuid = 'u' + Math.random(); this.target = null; this.slots = { main: EMPTY, off: EMPTY };
    if (o && o.main) this.slots.main = o.main;
  }
  isPlayer() { return false; } getMobType() { return this.mobType; }
  getX() { return this.x; } getY() { return this.y; } getZ() { return this.z; } getStringUUID() { return this.uuid; }
  isAlive() { return this.alive; } isRemoved() { return this.removed; }
  getTarget() { return this.target; }
  setTarget(t) { const ev = new LivingChangeTargetEvent(this, t); bus.post(ev); if (!ev.canceled) this.target = ev.newTarget; }
  distanceToSqr(o) { const dx = this.x - o.x, dy = this.y - o.y, dz = this.z - o.z; return dx * dx + dy * dy + dz * dz; }
  hasLineOfSight(o) { return this.sees; }
  getItemBySlot(s) { return this.slots[s]; } setItemSlot(s, v) { this.slots[s] = v; }
  get level() { return world; }
}
class Villager extends Mob { }
class PlayerE extends Mob { isPlayer() { return true; } }
const EMPTY = { id: 'minecraft:air', isEmpty: () => true };
const GUN = { id: 'tacz:modern_kinetic_gun', isEmpty: () => false };
const SWORD = { id: 'minecraft:iron_sword', isEmpty: () => false };

let entities = [];
const world = { getEntitiesOfClass(cls, box) { return { list: entities.filter(e => e instanceof Mob && e.x >= box.a[0] && e.x <= box.a[3] && e.y >= box.a[1] && e.y <= box.a[4] && e.z >= box.a[2] && e.z <= box.a[5]), size() { return this.list.length; }, get(i) { return this.list[i]; } }; } };

class Event { constructor() { this.canceled = false; } setCanceled(v) { this.canceled = v; } }
class LivingChangeTargetEvent extends Event { constructor(e, t) { super(); this.e = e; this.newTarget = t; } getEntity() { return this.e; } getNewTarget() { return this.newTarget; } }
class LivingAttackEvent extends Event { constructor(v, src) { super(); this.v = v; this.src = src; } getEntity() { return this.v; } getSource() { return this.src; } }
const listeners = [];
const bus = { addListener(prio, rc, cls, fn) { listeners.push({ cls, fn }); }, post(ev) { listeners.filter(l => ev instanceof l.cls).forEach(l => l.fn(ev)); } };
function attack(victim, attacker) { const ev = new LivingAttackEvent(victim, { getEntity: () => attacker }); bus.post(ev); return !ev.canceled; }

const classes = {
  'net.minecraftforge.common.MinecraftForge': { EVENT_BUS: bus },
  'net.minecraftforge.eventbus.api.EventPriority': { HIGH: 'high' },
  'net.minecraftforge.event.entity.living.LivingChangeTargetEvent': LivingChangeTargetEvent,
  'net.minecraftforge.event.entity.living.LivingAttackEvent': LivingAttackEvent,
  'net.minecraft.world.entity.MobType': { UNDEAD },
  'net.minecraft.world.phys.AABB': class { constructor(...a) { this.a = a; } },
  'net.minecraft.world.entity.Mob': Mob,
  'net.minecraft.world.entity.npc.AbstractVillager': Villager,
  'net.minecraft.world.entity.EquipmentSlot': { MAINHAND: 'main', OFFHAND: 'off' },
  'net.minecraft.world.item.ItemStack': { EMPTY }
};
const Java = { loadClass: n => { if (!(n in classes)) throw new Error('no class ' + n); return classes[n]; } };
const handlers = { spawned: [], tick: [] };
const sandboxGlobal = {}, logs = [];
const con = { info: m => logs.push('I ' + m), warn: m => logs.push('W ' + m), log: m => logs.push('L ' + m) };
function load(file) {
  new Function('Java', 'EntityEvents', 'ServerEvents', 'global', 'console', fs.readFileSync(file, 'utf8'))(
    Java, { spawned: f => handlers.spawned.push(f) }, { tick: f => handlers.tick.push(f) }, sandboxGlobal, con);
}
load(targetsFile); load(huntFile);
function spawn(e) { entities.push(e); handlers.spawned.forEach(h => h({ entity: e })); return e; }
function seconds(n) { for (let i = 0; i < n * 20; i++) handlers.tick.forEach(h => h()); }

// ---- who counts as a zombie ----
const Z = sandboxGlobal.injuryFusionZombieLike;
check('vanilla zombie is a zombie', Z(new Mob('minecraft:zombie')));
check('Apocalypse Now zombie (undead type) is a zombie', Z(new Mob('apocalypsenow:runner', { mobType: UNDEAD })));
check('Spore infected count as zombies', Z(new Mob('spore:inf_human')));
check('a survivor is not a zombie', !Z(new Mob('apocalypsenow:survivor_3')));
check('a player is not a zombie', !Z(new PlayerE('minecraft:player')));

// ---- zombies ignore each other ----
const z1 = spawn(new Mob('minecraft:zombie', { x: 0 })), z2 = spawn(new Mob('apocalypsenow:runner', { x: 2, mobType: UNDEAD }));
z1.setTarget(z2);
check('a zombie cannot target another zombie', z1.target == null);
check('a zombie cannot hurt another zombie', attack(z2, z1) === false);
const surv = new Mob('apocalypsenow:survivor_1', { x: 30 });
check('a survivor can still shoot zombies', attack(z1, surv) === true);
check('a zombie can still hurt the living', attack(surv, z1) === true);
check('fire/fall damage on zombies still works', attack(z1, null) === true);

// ---- zombies never hold guns ----
const armed = spawn(new Mob('minecraft:zombie', { x: 100, main: GUN }));
check('an armed zombie is disarmed when it loads', armed.slots.main === EMPTY);
const swordZ = spawn(new Mob('minecraft:zombie', { x: 100, main: SWORD }));
check('non-gun items are left alone', swordZ.slots.main === SWORD);
const soldier = spawn(new Mob('apocalypsenow:soldiers', { x: 200, main: GUN }));
check('soldiers keep their guns', soldier.slots.main === GUN);
const srgArmed = new Mob('minecraft:zombie', { x: 100, main: GUN });
srgArmed.setItemSlot = undefined;
srgArmed.m_8061_ = function (s, v) { this.slots[s] = v; };
spawn(srgArmed);
check('an armed zombie is disarmed via SRG setItemSlot', srgArmed.slots.main === EMPTY);

// ---- zombies hunt living people ----
entities = []; Object.keys(sandboxGlobal).length;
const s = spawn(new Mob('apocalypsenow:looter_2', { x: 0 }));
const near = spawn(new Mob('minecraft:zombie', { x: 4, sees: false }));          // 4 blocks, behind a wall: smells it
const seen = spawn(new Mob('minecraft:husk', { x: 12, sees: true }));            // 12 blocks, in sight
const hidden = spawn(new Mob('minecraft:zombie', { x: 12, sees: false }));       // 12 blocks, out of sight
const far = spawn(new Mob('minecraft:zombie', { x: 25, sees: true }));           // too far
const busyPlayer = new PlayerE('minecraft:player', { x: 3 });
const busy = spawn(new Mob('minecraft:zombie', { x: 3 })); busy.target = busyPlayer;
const trader = spawn(new Mob('customnpcs:customnpc', { x: -40 }));
const traderZ = spawn(new Mob('minecraft:zombie', { x: -38 }));
seconds(3);
check('a zombie close by smells the looter', near.target === s);
check('a zombie that can see the looter goes for it', seen.target === s);
check('one that can\'t see it from 12 blocks does not', hidden.target == null);
check('one 25 blocks away does not', far.target == null);
check('a zombie already chasing a player keeps chasing the player', busy.target === busyPlayer);
check('Custom NPCs (traders) are left alone', traderZ.target == null);

const vill = spawn(new Villager('minecraft:villager', { x: 500 }));
const vz = spawn(new Mob('minecraft:zombie_villager', { x: 505 }));
seconds(2);
check('villagers draw zombies too', vz.target === vill);

// A crowd: no more than 6 sent per person per check.
entities = []; const lone = spawn(new Mob('apocalypsenow:survivor_4', { x: 1000 }));
const crowd = []; for (let i = 0; i < 10; i++) crowd.push(spawn(new Mob('minecraft:zombie', { x: 1001 + i * 0.5 })));
seconds(2);
check('at most 6 zombies turned per check', crowd.filter(c => c.target === lone).length == 6, crowd.filter(c => c.target === lone).length);
seconds(2);
check('the rest follow on the next check', crowd.filter(c => c.target === lone).length == 10);

// A dead person is dropped from the list.
lone.alive = false; crowd.forEach(c => c.target = null); seconds(2);
check('dead people draw no zombies', crowd.every(c => c.target == null));

check('no errors logged', !logs.some(l => /^W/.test(l)), logs.filter(l => /^W/.test(l)).join(' | '));
console.log(fails ? fails + ' checks FAILED, ' + passes + ' passed' : 'zombie targeting: all ' + passes + ' checks passed');
