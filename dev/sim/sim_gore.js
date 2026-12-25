// Simulates gore.js + mob_body.js with stand-in Minecraft objects.
// Usage: node sim_gore.js <mob_body.js> <gore.js>
const fs = require('fs');
const [mobBodyFile, goreFile] = process.argv.slice(2);

let fails = 0, passes = 0;
function check(name, ok, extra) { if (ok) passes++; else { fails++; console.log('FAIL ' + name + (extra ? '  -> ' + extra : '')); } }

// ---------- controllable randomness ----------
let rq = [];
Math.random = () => (rq.length ? rq.shift() : 0.99);

// ---------- stand-ins ----------
let gameTime = 1000;
const levelObj = { getGameTime: () => gameTime, addFreshEntity(i) { drops.push(i.stack); return true; } };
let commands = [];
let players = {};
const server = {
  runCommandSilent(cmd) {
    commands.push(cmd);
    const m = /^cripple (\S+) (\S+) true$/.exec(cmd);
    if (m && players[m[1]]) players[m[1]].limbs[m[2]] = true;
    return 1;
  }
};
class Tag {
  constructor() { this.m = {}; }
  contains(k) { return k in this.m; }
  getBoolean(k) { return !!this.m[k]; } putBoolean(k, v) { this.m[k] = !!v; }
  getDouble(k) { return this.m[k] || 0; } putDouble(k, v) { this.m[k] = v; }
  getLong(k) { return this.m[k] || 0; } putLong(k, v) { this.m[k] = v; }
  getInt(k) { return this.m[k] || 0; } putInt(k, v) { this.m[k] = v; }
  getString(k) { return this.m[k] || ''; } getCompound(k) { return this.m[k] || new Tag(); }
  remove(k) { delete this.m[k]; }
}
class Attr { constructor() { this.mods = {}; } removeModifier(id) { delete this.mods[id]; } addPermanentModifier(m) { this.mods[m.id] = m.amount; } total() { return Object.values(this.mods).reduce((a, b) => a + b, 0); } }
class Item { }
class SwordItem extends Item { }
class AxeItem extends Item { }
class PickaxeItem extends Item { }
function stack(id, item, tag) { return { id, isEmpty: () => false, getItem: () => item || new Item(), getTag: () => tag || null, copy() { return this; } }; }
const EMPTY = { id: 'minecraft:air', isEmpty: () => true, getItem: () => new Item(), getTag: () => null };
function gun(id) { const t = new Tag(); t.putLong('x', 0); t.m.GunId = id; return stack('tacz:modern_kinetic_gun', new Item(), t); }

let nextId = 1, drops = [];
class Entity {
  isBlocking() { return !!this.blocking; }
  isDamageSourceBlocked(src) { return !!this.blocking && !(src && src.fromBehind); }
  constructor(o) {
    Object.assign(this, { x: 0, y: 64, z: 0, yaw: 0, pitch: 0, h: 1.95, w: 0.6, maxHp: 20 }, o);
    this.id = nextId++; this.uuid = 'uuid-' + this.id;
    this.persistentData = new Tag(); this.effects = {}; this.attrs = { speed: new Attr(), attack: new Attr() };
    this.slots = { main: o.main || EMPTY, off: EMPTY };
    this.level = levelObj;
  }
  getX() { return this.x; } getY() { return this.y; } getZ() { return this.z; } getEyeY() { return this.y + 1.62; }
  getBbHeight() { return this.h; } getBbWidth() { return this.w; } getYRot() { return this.yaw; } getXRot() { return this.pitch; }
  getMaxHealth() { return this.maxHp; } getId() { return this.id; } getStringUUID() { return this.uuid; } getServer() { return server; }
  addEffect(i) { this.effects[i.f.id] = i; } getEffect(f) { return this.effects[f.id] || null; }
  getMainHandItem() { return this.slots.main; } getItemBySlot(s) { return this.slots[s]; } setItemSlot(s, v) { this.slots[s] = v; }
  spawnAtLocation() { throw new Error('The choice of Java method is ambiguous'); } getAttribute(a) { return this.attrs[a]; } isLeftHanded() { return false; }
  distanceToSqr(o) { const dx = this.x - o.x, dy = this.y - o.y, dz = this.z - o.z; return dx * dx + dy * dy + dz * dz; }
  isPlayer() { return false; }
}
class Mob extends Entity { }
class Zombie extends Mob { }
class AbstractSkeleton extends Mob { }
class Player extends Entity {
  constructor(o) { super(o); this.limbs = {}; this.msgs = []; this.status = []; players[o.name] = this; }
  isPlayer() { return true; } getScoreboardName() { return this.name; }
  isAlive() { return !this.dead; } isCreative() { return !!this.creative; }
  isSpectator() { return !!this.spectator; }
  tell(m) { this.msgs.push(String(m)); } setStatusMessage(m) { this.status.push(String(m)); }
  'cripple_player$isLeftArmDisabled'() { return !!this.limbs.left_arm; }
  'cripple_player$isRightArmDisabled'() { return !!this.limbs.right_arm; }
  'cripple_player$isLeftLegDisabled'() { return !!this.limbs.left_leg; }
  'cripple_player$isRightLegDisabled'() { return !!this.limbs.right_leg; }
}
// A TaCZ pellet flying along -z into a victim standing at z=0, at height `up` (share of body) and sideways offset x.
function pellet(victim, up, x) {
  return {
    type: 'tacz:bullet', getClass: () => ({ getSimpleName: () => 'EntityKineticBullet' }),
    getX: () => victim.x + x, getY: () => victim.y + victim.h * up, getZ: () => victim.z + 0.5,
    getMotionX: () => 0, getMotionY: () => 0, getMotionZ: () => -1
  };
}
function source(direct, attacker, msg, extra) { return Object.assign({ getDirectEntity: () => direct, getEntity: () => attacker, getMsgId: () => msg || 'tacz.bullet' }, extra); }

const EFFECTS = {};
['apocalypsenow:severebleeding', 'apocalypsenow:pain', 'apocalypsenow:painkillerseffect', 'attributeslib:bleeding',
  'minecraft:slowness', 'minecraft:weakness', 'minecraft:nausea'].forEach(id => EFFECTS[id] = { id });
const GUNTYPES = { 'tacz:m870': 'shotgun', 'tacz:ak47': 'rifle' };
const classes = {
  'net.minecraft.resources.ResourceLocation': class { constructor(s) { this.s = s; } toString() { return this.s; } },
  'net.minecraftforge.registries.ForgeRegistries': { MOB_EFFECTS: { getValue: rl => EFFECTS[String(rl)] || null } },
  'net.minecraft.world.effect.MobEffectInstance': class { constructor(f, t, a) { this.f = f; this.t = t; this.a = a; } },
  'net.minecraft.world.effect.MobEffects': { MOVEMENT_SLOWDOWN: EFFECTS['minecraft:slowness'], WEAKNESS: EFFECTS['minecraft:weakness'], CONFUSION: EFFECTS['minecraft:nausea'] },
  'net.minecraft.world.item.SwordItem': SwordItem, 'net.minecraft.world.item.AxeItem': AxeItem,
  'com.tacz.guns.api.TimelessAPI': { getCommonGunIndex: rl => { const t = GUNTYPES[String(rl)]; return { isPresent: () => !!t, get: () => ({ getType: () => t }) }; } },
  'net.minecraft.world.entity.ai.attributes.Attributes': { MOVEMENT_SPEED: 'speed', ATTACK_DAMAGE: 'attack' },
  'net.minecraft.world.entity.ai.attributes.AttributeModifier': class { constructor(id, n, amount) { this.id = id; this.amount = amount; } },
  'net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation': { MULTIPLY_TOTAL: 'mt' },
  'net.minecraft.world.entity.EquipmentSlot': { MAINHAND: 'main', OFFHAND: 'off' },
  'net.minecraft.world.entity.item.ItemEntity': class { constructor(world, x, y, z, stack) { this.stack = stack; } setDefaultPickUpDelay() { } },
  'net.minecraft.world.item.ItemStack': { EMPTY },
  'java.util.UUID': { fromString: s => s },
  'net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI': { isKnockedOut: p => !!p.ko },
  'net.minecraft.world.entity.Mob': Mob,
  'net.minecraft.world.entity.monster.Zombie': Zombie,
  'net.minecraft.world.entity.monster.AbstractSkeleton': AbstractSkeleton
};
const Java = { loadClass(n) { if (n in classes) return classes[n]; return class Unused { }; } };
const handlers = { hurt: [], tick: [], respawned: [], serverTick: [] };
const EntityEvents = { hurt: f => handlers.hurt.push(f) };
const PlayerEvents = { tick: f => handlers.tick.push(f), respawned: f => handlers.respawned.push(f) };
const ServerEvents = { tick: f => handlers.serverTick.push(f) };
const sandboxGlobal = {};
const logs = [];
const con = { info: m => logs.push('I ' + m), warn: m => logs.push('W ' + m), log: m => logs.push('L ' + m) };

function load(file) { new Function('Java', 'EntityEvents', 'PlayerEvents', 'ServerEvents', 'global', 'console', fs.readFileSync(file, 'utf8'))(Java, EntityEvents, PlayerEvents, ServerEvents, sandboxGlobal, con); }
load(goreFile);      // KubeJS loads the folder alphabetically: gore.js before mob_body.js
load(mobBodyFile);

function hurt(victim, src, dmg) { handlers.hurt.forEach(h => h({ entity: victim, source: src, damage: dmg })); }
function reset() { commands = []; drops = []; rq = []; }
const has = (re) => commands.some(c => re.test(c));

// ---------- players: shotguns ----------
const shooter = new Player({ name: 'Shooter', z: 1.4, main: gun('tacz:m870') });
let v = new Player({ name: 'Victim' });

reset(); hurt(v, source(pellet(v, 0.2, 0.15), shooter), 4);
check('point-blank pellet takes the left leg', v.limbs.left_leg === true, commands.join(' | '));
check('severed leg drops', has(/summon minecraft:item .*severed_leg.*PickupDelay:32767,Age:4800/));
check('victim is told', v.msgs.some(m => /tore your left leg/.test(m)));
check('blood and sound', has(/particle minecraft:dust/) && has(/playsound/));

reset(); gameTime += 10; shooter.z = 5; v = new Player({ name: 'V2' });
hurt(v, source(pellet(v, 0.2, 0.15), shooter), 4);
check('one pellet at 5 blocks takes nothing', !v.limbs.left_leg && !has(/cripple/));

reset(); gameTime += 10; shooter.z = 4; v = new Player({ name: 'V3' });
hurt(v, source(pellet(v, 0.2, -0.15), shooter), 4); hurt(v, source(pellet(v, 0.2, -0.15), shooter), 4);
check('two pellets at 4 blocks are not enough', !v.limbs.right_leg);
hurt(v, source(pellet(v, 0.2, -0.15), shooter), 4);
check('three pellets at 4 blocks take the right leg', v.limbs.right_leg === true);
hurt(v, source(pellet(v, 0.2, -0.15), shooter), 4);
check('only one leg drop per blast', commands.filter(c => /severed_leg/.test(c)).length == 1);

reset(); gameTime += 10; v = new Player({ name: 'V4' });
hurt(v, source(pellet(v, 0.2, -0.15), shooter), 4); hurt(v, source(pellet(v, 0.2, -0.15), shooter), 4);
gameTime += 5; hurt(v, source(pellet(v, 0.2, -0.15), shooter), 4);
check('pellets from separate shots do not add up', !v.limbs.right_leg);

reset(); gameTime += 10; const rifleman = new Player({ name: 'Rifle', z: 1, main: gun('tacz:ak47') }); v = new Player({ name: 'V5' });
hurt(v, source(pellet(v, 0.2, 0.15), rifleman), 8);
check('a rifle point-blank takes nothing', !v.limbs.left_leg && commands.length == 0);

reset(); gameTime += 10; shooter.z = 1; v = new Player({ name: 'V6' }); v.limbs.left_leg = true;
hurt(v, source(pellet(v, 0.2, 0.15), shooter), 4);
check('a leg already gone is not blown off again', !has(/cripple|severed/));

reset(); gameTime += 10; shooter.z = 1; v = new Player({ name: 'V7' });
hurt(v, source(pellet(v, 0.2, 0.15), shooter), 4);
check('arm pellet aimed at leg height does not take an arm', !v.limbs.left_arm && !v.limbs.right_arm);
reset(); gameTime += 10; v = new Player({ name: 'V7b' });
hurt(v, source(pellet(v, 0.6, 0.25), shooter), 4);
check('pellet at the side of the chest takes the left arm', v.limbs.left_arm === true && has(/severed_arm/), commands.join(' | '));

// ---------- players: guts ----------
reset(); gameTime += 10; v = new Player({ name: 'V8' });
hurt(v, source(pellet(v, 0.56, 0), shooter), 4);
check('one point-blank pellet in the stomach is not enough', !v.persistentData.contains('if_gutted'));
hurt(v, source(pellet(v, 0.56, 0), shooter), 4);
check('two point-blank pellets in the stomach spill the guts', v.persistentData.contains('if_gutted'));
check('intestines drop', has(/summon minecraft:item .*intestines/));
check('severe bleeding and pain start', !!v.effects['apocalypsenow:severebleeding'] && !!v.effects['apocalypsenow:pain']);
check('player is told what to do', v.msgs.some(m => /guts spill out.*suture kit/.test(m)));

// Once a second the bleeding is kept going.
delete v.effects['apocalypsenow:severebleeding'];
for (let i = 0; i < 18; i++) handlers.serverTick.forEach(h => h());   // server counter reaches 17
handlers.tick.forEach(h => h({ player: v }));
check('bleeding comes back while the guts are out', !!v.effects['apocalypsenow:severebleeding']);
check('reminder shown', v.status.some(m => /guts are hanging out/.test(m)));
for (let state of ['ko', 'dead', 'spectator']) {
  let paused = new Player({ name: 'Gutted-' + state, [state]: true });
  paused.persistentData.putLong('if_gutted', gameTime);
  handlers.tick.forEach(h => h({ player: paused }));
  check('guts tick pauses with ' + state, Object.keys(paused.effects).length == 0 && !paused.persistentData.contains('if_gutted_nag') && paused.status.length == 0);
  paused[state] = false;
  handlers.tick.forEach(h => h({ player: paused }));
  check('guts tick resumes after ' + state, !!paused.effects['apocalypsenow:severebleeding'] && paused.persistentData.getInt('if_gutted_nag') == 1);
}
for (let i = 0; i < 5; i++) handlers.serverTick.forEach(h => h());
const before = v.effects['apocalypsenow:severebleeding']; delete v.effects['apocalypsenow:severebleeding'];
handlers.tick.forEach(h => h({ player: v }));
check('nothing happens off the once-a-second tick', !v.effects['apocalypsenow:severebleeding']);
v.effects['apocalypsenow:severebleeding'] = before;

const G = sandboxGlobal.injuryFusionGuts;
check('treat() is shared with medical.js', G && typeof G.treat == 'function');
check('a bandage does not fix it', G.treat(v, 'apocalypsenow:bandage', v) === false && v.persistentData.contains('if_gutted') && v.msgs.some(m => /won't hold the guts in/.test(m)));
const medic = new Player({ name: 'Medic' });
check('rags on someone else warn the medic', G.treat(v, 'apocalypsenow:rags', medic) === false && medic.msgs.some(m => /won't hold the guts in/.test(m)));
check('a medic\'s suture kit stitches it', G.treat(v, 'apocalypsenow:suturekit', medic) === true && !v.persistentData.contains('if_gutted'));
check('both are told', v.msgs.some(m => /Medic pushed your guts/.test(m)) && medic.msgs.some(m => /You pushed V8's guts/.test(m)));
check('treat() on someone not gutted does nothing', G.treat(v, 'apocalypsenow:suturekit', v) === false);

// Blades.
reset(); gameTime += 10; const looter = new Mob({ type: 'apocalypsenow:looter', z: 1, main: stack('apocalypsenow:machete') }); v = new Player({ name: 'V9' });
rq = [0.3, 0.1];   // mob blow lands on the torso; chance roll 0.1 < 0.14
hurt(v, source(looter, looter, 'mob'), 7);
check('a machete to the stomach can gut a player', v.persistentData.contains('if_gutted'));
for (let [state, value] of Object.entries({ ko: true, creative: true, spectator: true, blocking: true, invulnerableTime: 11 })) {
  reset(); v = new Player({ name: 'Protected-' + state, [state]: value }); rq = [0.3, 0.1];
  hurt(v, source(looter, looter, 'mob'), 7);
  hurt(v, source(pellet(v, 0.2, 0.15), shooter), 4);
  check('blade gore skipped with ' + state, !v.persistentData.contains('if_gutted'));
  check('shotgun gore skipped with ' + state, !v.limbs.left_leg && !has(/severed_leg/));
}
reset(); gameTime += 10; shooter.z = 1; v = new Player({ name: 'BehindShield', blocking: true }); rq = [0.3, 0.1];
hurt(v, source(looter, looter, 'mob', { fromBehind: true }), 7);
hurt(v, source(pellet(v, 0.2, 0.15), shooter, null, { fromBehind: true }), 4);
check('blade gore lands from behind shield', v.persistentData.contains('if_gutted'));
check('shotgun gore lands from behind shield', v.limbs.left_leg === true && has(/severed_leg/));
reset(); v = new Player({ name: 'V10' }); rq = [0.3, 0.2];
hurt(v, source(looter, looter, 'mob'), 7);
check('...but not every time (roll 0.2 > 14%)', !v.persistentData.contains('if_gutted'));
reset(); v = new Player({ name: 'V11' }); rq = [0.3, 0.0];
hurt(v, source(looter, looter, 'mob'), 3);
check('a weak blade hit never guts', !v.persistentData.contains('if_gutted'));
reset(); v = new Player({ name: 'V12' }); rq = [0.3, 0.0]; looter.slots.main = stack('minecraft:iron_pickaxe', new PickaxeItem());
hurt(v, source(looter, looter, 'mob'), 9);
check('a pickaxe is not a blade', !v.persistentData.contains('if_gutted'));
reset(); v = new Player({ name: 'V13' }); rq = [0.3, 0.0]; looter.slots.main = EMPTY;
hurt(v, source(looter, looter, 'mob'), 9);
check('bare hands (zombie claws) never gut', !v.persistentData.contains('if_gutted'));

v.persistentData.putLong('if_gutted', 5);
handlers.respawned.forEach(h => h({ player: v }));
check('respawning clears it', !v.persistentData.contains('if_gutted'));

// ---------- mobs ----------
for (let [state, value] of Object.entries({ blocking: true, invulnerableTime: 11 })) {
  reset(); shooter.z = 1;
  let guarded = new Mob({ type: 'apocalypsenow:looter', [state]: value });
  hurt(guarded, source(pellet(guarded, 0.2, 0.15), shooter), 4);
  check('mob keeps its leg with ' + state, !guarded.persistentData.getBoolean('if_mb_gone_left_leg') && guarded.persistentData.getDouble('if_mb_left_leg') == 0);
}
reset(); gameTime += 10; shooter.z = 1;
let mobBehind = new Mob({ type: 'apocalypsenow:looter', blocking: true });
hurt(mobBehind, source(pellet(mobBehind, 0.2, 0.15), shooter, null, { fromBehind: true }), 4);
check('mob loses its leg from behind shield', mobBehind.persistentData.getBoolean('if_mb_gone_left_leg'));
reset(); gameTime += 10; shooter.z = 1; let m = new Mob({ type: 'apocalypsenow:looter' });
hurt(m, source(pellet(m, 0.2, 0.15), shooter), 4);
check('a looter loses its left leg', m.persistentData.getBoolean('if_mb_gone_left_leg') && has(/severed_leg/));
check('...and slows right down', Math.abs(m.attrs.speed.total() + 0.55) < 1e-9, m.attrs.speed.total());
gameTime += 10; hurt(m, source(pellet(m, 0.2, 0.15), shooter), 4);
check('a leg already gone is not blown off again', commands.filter(c => /severed_leg/.test(c)).length == 1);
gameTime += 10; reset(); shooter.z = 5;
for (let i = 0; i < 4; i++) hurt(m, source(pellet(m, 0.2, -0.15), shooter), 4);  // 16 damage to the right leg, too far to blow off
check('the other leg still takes normal damage', m.persistentData.getDouble('if_mb_right_leg') == 16);
check('one leg gone + one crippled = barely moving', Math.abs(m.attrs.speed.total() + 0.75) < 1e-9, m.attrs.speed.total());

reset(); gameTime += 10; shooter.z = 1; m = new Mob({ type: 'apocalypsenow:soldiers', main: gun('tacz:m4a1') });
hurt(m, source(pellet(m, 0.6, -0.25), shooter), 4);
check('a soldier\'s gun arm comes off and the gun drops', m.persistentData.getBoolean('if_mb_gone_right_arm') && drops.length == 1 && has(/severed_arm/));

reset(); gameTime += 10; let z = new Zombie({ type: 'minecraft:zombie' });
hurt(z, source(pellet(z, 0.2, 0.15), shooter), 4);
check('vanilla zombies keep their legs here (PPs Dismemberment does those)', !has(/severed/) && !z.persistentData.getBoolean('if_mb_gone_left_leg'));
hurt(z, source(pellet(z, 0.56, 0), shooter), 4); hurt(z, source(pellet(z, 0.56, 0), shooter), 4);
check('but they can be gutted', z.persistentData.getBoolean('if_gutted') && has(/intestines/));
check('gutted mobs bleed and slow down', !!z.effects['attributeslib:bleeding'] && !!z.effects['minecraft:slowness']);

reset(); gameTime += 10; const sk = new AbstractSkeleton({ type: 'minecraft:skeleton' });
hurt(sk, source(pellet(sk, 0.56, 0), shooter), 4); hurt(sk, source(pellet(sk, 0.56, 0), shooter), 4);
check('skeletons have no guts to spill', commands.length == 0);
reset(); const cow = new Mob({ type: 'minecraft:cow', h: 1.4, w: 0.9 });
hurt(cow, source(pellet(cow, 0.56, 0), shooter), 4); hurt(cow, source(pellet(cow, 0.56, 0), shooter), 4);
check('animals are left alone', commands.length == 0);

// A player chopping a looter's leg with a heavy axe (crosshair aimed low).
reset(); gameTime += 10; m = new Mob({ type: 'apocalypsenow:looter' });
const axeman = new Player({ name: 'Axe', z: 2, yaw: 180, pitch: 37, main: stack('minecraft:diamond_axe', new AxeItem()) });
rq = [0.1];
hurt(m, source(axeman, axeman, 'player'), 10);
check('a heavy axe blow can take a looter\'s leg', (m.persistentData.getBoolean('if_mb_gone_left_leg') || m.persistentData.getBoolean('if_mb_gone_right_leg')) && has(/severed_leg/), commands.join(' | '));
reset(); m = new Mob({ type: 'apocalypsenow:looter' }); rq = [0.1];
hurt(m, source(axeman, axeman, 'player'), 6);
check('a light axe blow does not', !has(/severed/));

// Memory stays bounded.
reset(); shooter.z = 5.9;
for (let i = 0; i < 400; i++) { gameTime += 30; const t = new Mob({ type: 'apocalypsenow:looter' }); hurt(t, source(pellet(t, 0.2, 0.15), shooter), 1); }
check('no errors logged', !logs.some(l => /^W/.test(l)), logs.filter(l => /^W/.test(l)).join(' | '));

console.log(fails ? fails + ' checks FAILED, ' + passes + ' passed' : 'gore: all ' + passes + ' checks passed');
