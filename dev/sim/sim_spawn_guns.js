// Run from the repo root with node dev/sim/sim_spawn_guns.js [startup script].
const assert = require('node:assert/strict');
const fs = require('node:fs');

const src = fs.readFileSync(
  process.argv[2] || 'kubejs/startup_scripts/injury_fusion_spawn_guns.js',
  'utf8',
);
const loadScript = new Function('Java', 'Platform', 'console', src);
const priorities = ['HIGHEST', 'HIGH', 'NORMAL', 'LOW', 'LOWEST'];
const finalize = Symbol('FinalizeSpawn');
const mainHand = Symbol('MAINHAND');
const empty = { id: 'minecraft:air' };
const gun = item('tacz:modern_kinetic_gun');

// These pairs come from Apocalypse Now's entity constructors and item registry.
const starters = {
  soldiers: 'taser',
  soldiers_02: 'electric_baton',
  looter_1: 'fire_axe',
  looter_2: 'hawkbill_machete',
  looter_3: 'hand_axe',
  looter_4: 'cleaver',
  looter_5: 'red_crowbar',
};

function item(id) {
  return { id, isEmpty: () => id === 'minecraft:air' };
}

function mob(type, stack) {
  return {
    type,
    stack,
    writes: [],
    getMainHandItem() { return this.stack; },
    setItemSlot(slot, value) {
      assert.equal(slot, mainHand);
      this.writes.push(value);
      this.stack = value;
    },
  };
}

function srgMob(type, stack) {
  return {
    type,
    stack,
    writes: [],
    m_21205_() { return this.stack; },
    m_8061_(slot, value) {
      assert.equal(slot, mainHand);
      this.writes.push(value);
      this.stack = value;
    },
  };
}

function spawn(entity, atNormal, selectedGun) {
  return { getEntity: () => entity, atNormal, selectedGun, canceled: false };
}

function setup(mods = ['apocalypsenow', 'mobstacz']) {
  const listeners = [];
  const bus = {
    addListener(priority, receiveCanceled, eventClass, fn) {
      assert.equal(eventClass, finalize);
      const order = priorities.indexOf(priority);
      assert.notEqual(order, -1);
      listeners.push({ order, receiveCanceled, fn });
      listeners.sort((a, b) => a.order - b.order);
    },
    post(event) {
      for (const { receiveCanceled, fn } of listeners) {
        if (!event.canceled || receiveCanceled) fn(event);
      }
    },
  };
  class JavaWeakHashMap extends Map {
    put(key, value) { this.set(key, value); }
    remove(key) {
      const previous = this.get(key);
      this.delete(key);
      return previous ?? null;
    }
  }
  const classes = {
    'net.minecraftforge.common.MinecraftForge': { EVENT_BUS: bus },
    'net.minecraftforge.eventbus.api.EventPriority': Object.fromEntries(priorities.map(p => [p, p])),
    'net.minecraftforge.event.entity.living.MobSpawnEvent$FinalizeSpawn': finalize,
    'net.minecraft.world.entity.EquipmentSlot': { MAINHAND: mainHand },
    'net.minecraft.world.item.ItemStack': { EMPTY: empty },
    'java.util.WeakHashMap': JavaWeakHashMap,
    'java.util.Collections': { synchronizedMap: map => map },
  };
  const Java = { loadClass(name) {
    assert.ok(Object.hasOwn(classes, name), `Unexpected Java class ${name}`);
    return classes[name];
  } };
  loadScript(Java, { isLoaded: name => mods.includes(name) }, console);

  const scriptPriorities = listeners.map(({ order }) => priorities[order]);
  // Mobs TACZ's NORMAL listener considers its gun pool only if the hand is empty.
  bus.addListener('NORMAL', false, finalize, event => {
    const entity = event.getEntity();
    const getHand = () => (entity.getMainHandItem ? entity.getMainHandItem() : entity.m_21205_());
    const setHand = v => (entity.setItemSlot ? entity.setItemSlot(mainHand, v) : entity.m_8061_(mainHand, v));
    event.atNormal?.(getHand());
    if (!event.canceled && event.selectedGun && getHand().id === 'minecraft:air') {
      setHand(event.selectedGun);
    }
  });
  return { bus, scriptPriorities };
}

const { bus, scriptPriorities } = setup();
assert.deepEqual(scriptPriorities, ['HIGH', 'LOWEST']);
for (const [type, weapon] of Object.entries(starters)) {
  const original = { ...item(`apocalypsenow:${weapon}`), damage: 4 };
  const armed = mob(`apocalypsenow:${type}`, original);
  bus.post(spawn(armed, hand => assert.ok(hand.id === 'minecraft:air', `${type} gun roll`), gun));
  assert.equal(armed.getMainHandItem(), gun, `${type} keeps the selected gun`);
  assert.deepEqual(armed.writes, [empty, gun], `${type} gun is never overwritten`);

  const fallback = mob(`apocalypsenow:${type}`, original);
  bus.post(spawn(fallback, hand => assert.ok(hand.id === 'minecraft:air', `${type} no gun roll`)));
  assert.equal(fallback.getMainHandItem(), original, `${type} restores the original stack`);
  assert.deepEqual(fallback.writes, [empty, original]);
}

for (const [type, weapon] of [
  ['minecraft:zombie', 'apocalypsenow:taser'],
  ['apocalypsenow:military_01', 'apocalypsenow:taser'],
  ['apocalypsenow:soldiers', 'minecraft:diamond_sword'],
  ['apocalypsenow:looter_1', 'apocalypsenow:hand_axe'],
  ['apocalypsenow:looter_1', gun.id],
]) {
  const original = item(weapon);
  const entity = mob(type, original);
  bus.post(spawn(entity, hand => assert.equal(hand, original, `${type} keeps ${weapon}`), gun));
  assert.equal(entity.getMainHandItem(), original);
  assert.deepEqual(entity.writes, []);
}

const outerWeapon = item('apocalypsenow:taser');
const innerWeapon = item('apocalypsenow:fire_axe');
const outer = mob('apocalypsenow:soldiers', outerWeapon);
const inner = mob('apocalypsenow:looter_1', innerWeapon);
bus.post(spawn(outer, hand => {
  assert.ok(hand.id === 'minecraft:air');
  bus.post(spawn(inner, innerHand => assert.ok(innerHand.id === 'minecraft:air')));
  assert.equal(inner.getMainHandItem(), innerWeapon);
  assert.ok(outer.getMainHandItem().id === 'minecraft:air');
}));
assert.equal(outer.getMainHandItem(), outerWeapon);
assert.equal(inner.getMainHandItem(), innerWeapon);

const canceled = mob('apocalypsenow:soldiers', outerWeapon);
const canceledSpawn = spawn(canceled, hand => {
  assert.ok(hand.id === 'minecraft:air');
  canceledSpawn.canceled = true;
}, gun);
bus.post(canceledSpawn);
assert.equal(canceled.getMainHandItem(), outerWeapon, 'a canceled spawn restores the weapon');

for (const mods of [['apocalypsenow'], ['mobstacz']]) {
  assert.deepEqual(setup(mods).scriptPriorities, [], 'both mods are required');
}

assert.ok(!/\b(MC_PICK|MC_SAID)\b/.test(src), 'spawn_guns must not use stateful MC helper caches');
const srgWeapon = item('apocalypsenow:taser');
const srgArmed = srgMob('apocalypsenow:soldiers', srgWeapon);
bus.post(spawn(srgArmed, hand => assert.ok(hand.id === 'minecraft:air', 'srg gun roll'), gun));
assert.equal(srgArmed.m_21205_(), gun, 'srg mob keeps the selected gun');
assert.deepEqual(srgArmed.writes, [empty, gun]);
const srgFallback = srgMob('apocalypsenow:soldiers', srgWeapon);
bus.post(spawn(srgFallback, hand => assert.ok(hand.id === 'minecraft:air', 'srg no gun roll')));
assert.equal(srgFallback.m_21205_(), srgWeapon, 'srg mob restores the original stack');
assert.deepEqual(srgFallback.writes, [empty, srgWeapon]);

console.log('Spawn guns: all offline checks passed');
