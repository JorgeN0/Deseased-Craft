// Simulation for hud.js and mob_body.js: fake KubeJS events, players, mobs and NBT.
// Usage: node sim_hud.js <hud.js> <mob_body.js>
const fs = require('fs');
let bad = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { bad++; console.log('FAIL ' + m); } };

class Tag { constructor() { this.m = {}; }
  contains(k) { return k in this.m; } getString(k) { return typeof this.m[k] == 'string' ? this.m[k] : ''; }
  getDouble(k) { return typeof this.m[k] == 'number' ? this.m[k] : 0; } getLong(k) { return this.getDouble(k); }
  getBoolean(k) { return !!this.m[k]; } putString(k, v) { this.m[k] = String(v); } putDouble(k, v) { this.m[k] = Number(v); }
  putLong(k, v) { this.m[k] = Number(v); } putBoolean(k, v) { this.m[k] = !!v; } remove(k) { delete this.m[k]; } }

// Fake Java classes
class Mob { } class Zombie extends Mob { } class Monster extends Mob { }
const UUIDs = { fromString: s => ({ s, toString() { return s; } }) };
const effects = {}; ['hordes:infected', 'hordes:immunity', 'apocalypsenow:bleeding', 'apocalypsenow:severebleeding', 'apocalypsenow:brokenleg', 'apocalypsenow:splintedleg', 'apocalypsenow:pain', 'apocalypsenow:scratch', 'apocalypsenow:bandaged'].forEach(id => effects[id] = { id });
const classes = {
  'net.minecraftforge.registries.ForgeRegistries': { MOB_EFFECTS: { getValue: rl => effects[rl.id] || null } },
  'net.minecraft.resources.ResourceLocation': function (id) { this.id = id; },
  'sfiomn.legendarysurvivaloverhaul.api.bodydamage.BodyDamageUtil': { getHealthRatio: (p, part) => (p.lso && part in p.lso) ? p.lso[part] : 1, getMaxHealth: (p, part) => (p.lsoMax !== undefined ? p.lsoMax : 6) },
  'sfiomn.legendarysurvivaloverhaul.api.bodydamage.BodyPartEnum': { HEAD: 'HEAD', CHEST: 'CHEST', LEFT_ARM: 'LEFT_ARM', RIGHT_ARM: 'RIGHT_ARM', LEFT_LEG: 'LEFT_LEG', RIGHT_LEG: 'RIGHT_LEG', LEFT_FOOT: 'LEFT_FOOT', RIGHT_FOOT: 'RIGHT_FOOT' },
  'top.theillusivec4.curios.api.CuriosApi': { getCuriosInventory: p => ({ resolve: () => ({ isPresent: () => true, get: () => ({ getCurios: () => ({ get: slot => p.curios && p.curios[slot] ? { getStacks: () => ({ getSlots: () => 1, getStackInSlot: () => ({ id: p.curios[slot], isEmpty: () => false }) }) } : null }) }) }) }) },
  'net.minecraft.world.entity.ai.attributes.Attributes': { MOVEMENT_SPEED: 'speed', ATTACK_DAMAGE: 'attack' },
  'net.minecraft.world.entity.ai.attributes.AttributeModifier': function (id, name, amount, op) { Object.assign(this, { id, name, amount, op }); },
  'net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation': { MULTIPLY_TOTAL: 'mult_total' },
  'net.minecraft.world.entity.EquipmentSlot': { MAINHAND: 'mainhand', OFFHAND: 'offhand' },
  'net.minecraft.world.entity.item.ItemEntity': class { constructor(world, x, y, z, stack) { Object.assign(this, { world, x, y, z, stack }); } setDefaultPickUpDelay() { this.delay = 10; } },
  'net.minecraft.world.item.ItemStack': { EMPTY: { isEmpty: () => true, copy() { return this; } } },
  'net.minecraft.world.effect.MobEffectInstance': function (e, d, a) { Object.assign(this, { e, d, a }); },
  'net.minecraft.world.effect.MobEffects': { MOVEMENT_SLOWDOWN: 'slowness', WEAKNESS: 'weakness' },
  'java.util.UUID': UUIDs,
  'net.minecraft.world.entity.Mob': Mob,
  'net.minecraft.world.entity.monster.Zombie': Zombie,
  ...Object.fromEntries(['monster.AbstractSkeleton','monster.AbstractIllager','monster.piglin.AbstractPiglin','monster.Witch','npc.AbstractVillager','monster.Creeper','monster.EnderMan','monster.Giant'].map(n=>['net.minecraft.world.entity.'+n, class extends Mob {}])),
};
const Java = { loadClass: n => { if (classes[n]) return classes[n]; throw new Error('no class ' + n); } };
const handlers = {};
const on = name => fn => { (handlers[name] = handlers[name] || []).push(fn); };
const fire = (name, ev) => (handlers[name] || []).forEach(f => f(ev));
const EntityEvents = { hurt: on('hurt') }, ServerEvents = { tick: on('tick'), commandRegistry: on('cmd') }, PlayerEvents = { loggedIn: on('in'), loggedOut: on('out'), respawned: on('resp') };
const logs = []; const con = { info: m => logs.push('I ' + m), warn: m => logs.push('W ' + m), error: m => logs.push('E ' + m) };

let gameT = 1000;
const dropped = []; let refuse = false;
const level = { getTime: () => gameT, addFreshEntity(i) { if (refuse) return false; dropped.push(i); return true; } };
function entity(o) { const e = Object.assign({ x: 0, y: 64, z: 0, yaw: 0, pitch: 0, w: 0.6, h: 1.8, persistentData: new Tag(), fx: {} }, o);
  Object.assign(e, { getX: () => e.x, getY: () => e.y, getZ: () => e.z, getEyeY: () => e.y + e.h * 0.9, getBbWidth: () => e.w, getBbHeight: () => e.h, getYaw: () => e.yaw, getPitch: () => e.pitch, level, stringUuid: e.name || 'uuid', getEffect: f => e.fx[f.id] || null, isPlayer: () => !!e.player, isDamageSourceBlocked: src => !!e.blocking && !(src && src.fromBehind) });
  return e; }
function player(name, extra) { const p = entity(Object.assign({ name, player: true, painted: {}, told: [] }, extra || {}));
  p.paint = d => { for (const k in d) p.painted[k] = Object.assign(p.painted[k] || {}, d[k]); }; p.tell = t => p.told.push(String(t)); return p; }
function mobOf(cls, type, extra) { const m = Object.assign(new cls(), entity(Object.assign({ type, maxHp: 20, attrs: { speed: {}, attack: {} }, hand: { mainhand: { id: 'tacz:glock_17', isEmpty: () => false, copy() { return this; } }, offhand: classes['net.minecraft.world.item.ItemStack'].EMPTY }, effects: [] }, extra || {})));
  m.getMaxHealth = () => m.maxHp; m.getAttribute = a => { const s = m.attrs[a]; if (!s) return null; return { removeModifier: id => delete s[String(id)], addPermanentModifier: mod => s[String(mod.id)] = mod.amount }; };
  m.getItemBySlot = s => m.hand[s]; m.setItemSlot = (s, v) => m.hand[s] = v; m.spawnAtLocation = () => { throw new Error('The choice of Java method is ambiguous'); }; m.addEffect = i => m.effects.push(i.e); m.isLeftHanded = () => false;
  return m; }

const hudSrc = fs.readFileSync(process.argv[2], 'utf8'), mobSrc = fs.readFileSync(process.argv[3], 'utf8');
const run = src => new Function('Java', 'EntityEvents', 'ServerEvents', 'PlayerEvents', 'console', src)(Java, EntityEvents, ServerEvents, PlayerEvents, con);
run(hudSrc); run(mobSrc);

const server = { players: [] };
const tick = n => { for (let i = 0; i < n; i++) { gameT++; fire('tick', { server }); } };
function source(msg, direct, attacker, extra) { return Object.assign({ getType: () => msg, getImmediate: () => direct, getActual: () => attacker }, extra); }
function shoot(target, fromX, fromZ, atY, side) { // bullet flying horizontally toward the target, hitting at height atY, offset sideways
  const dx = target.x - fromX, dz = target.z - fromZ, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
  const px = -uz * side, pz = ux * side; // perpendicular offset
  const b = entity({ x: target.x - ux * 1.5 + px, y: target.y + atY, z: target.z - uz * 1.5 + pz });
  b.getMotionX = () => ux * 3; b.getMotionY = () => 0; b.getMotionZ = () => uz * 3;
  return b; }
const hurt = (e, src, dmg) => fire('hurt', { entity: e, source: src, damage: dmg });

// Commands
let root = null; const Commands = { literal: name => { const n = { name, kids: [], executes(f) { this.run = f; return this; }, then(k) { this.kids.push(k); return this; } }; return n; } };
fire('cmd', { commands: Commands, register: n => root = n });
const cmd = (p, sub) => { const n = sub ? root.kids.find(k => k.name == sub) : root; return n.run({ getSource: () => ({ getPlayerOrException: () => p }) }); };

// ---------- 1. healthy player ----------
const steve = player('steve'); server.players = [steve]; tick(20);
const P = steve.painted;
ok(P.ifh_head && P.ifh_head.color == '#B4B4B4' && P.ifh_head.visible === true, 'healthy head is gray and visible: ' + JSON.stringify(P.ifh_head));
ok(P.ifh_line0 && P.ifh_line0.visible === false, 'list hidden by default');
ok(typeof P.ifh_torso.y == 'string' && P.ifh_torso.y.indexOf('$screenH') == 0, 'position uses screen height');
const sentBefore = JSON.stringify(P); steve.paint = (orig => d => { steve.paintCalls = (steve.paintCalls || 0) + 1; orig(d); })(steve.paint); tick(40);
ok(!steve.paintCalls, 'no repaint when nothing changed');

// ---------- 2. injuries ----------
// Zombie in front hits the left arm (player faces +Z, zombie at z=+1 facing -Z looks at player's ... )
const zombie = entity({ x: 0.25, y: 64, z: 1.2, yaw: 180, pitch: 10 }); // facing -Z toward the player
steve.fx['apocalypsenow:bleeding'] = effects['apocalypsenow:bleeding'];
hurt(steve, source('mob', zombie, zombie), 3);
const hitPart = steve.persistentData.getString('if_hud_hit_part');
ok(/^(head|torso|left_arm|right_arm|left_leg|right_leg)$/.test(hitPart), 'zombie melee hit gets a body part: ' + hitPart);
hurt(steve, source('fall', null, null), 4);
ok(/_leg$/.test(steve.persistentData.getString('if_hud_hit_part')), 'fall hurts a leg');
steve.fx['apocalypsenow:brokenleg'] = effects['apocalypsenow:brokenleg'];
steve.persistentData.putString('if_bullets', '10010');
steve.persistentData.putDouble('if_blood', 48);
steve.persistentData.putString('if_wound', 'dirty');
steve.lso = { LEFT_ARM: 0.5 };
steve.fx['hordes:infected'] = Object.assign({ getAmplifier: () => 1 }, effects['hordes:infected']);
steve.persistentData.putString('if_bite_limb', 'right_arm');
tick(20);
ok(P.ifh_torso.color == '#F08A24', 'torso orange for a lodged bullet: ' + P.ifh_torso.color);
ok(P.ifh_right_arm.color == '#E03030', 'bitten arm red at stage 2: ' + P.ifh_right_arm.color);
const fracLeg = steve.persistentData.getString('if_hud_frac_leg');
ok(/_leg$/.test(fracLeg) && P['ifh_' + fracLeg].color == '#F08A24', 'fractured leg orange: ' + fracLeg + ' ' + (P['ifh_' + fracLeg] || {}).color);
ok(P.ifh_left_leg.color != '#B4B4B4', 'left leg (bullet) not gray');
cmd(steve); tick(20);
const lines = Object.keys(P).filter(k => /^ifh_line/.test(k) && P[k].visible).map(k => P[k].text);
ok(lines.length >= 8, 'list shown after /injuries: ' + lines.length + ' lines');
const all = lines.join(' | ');
['bullet lodged', 'infected bite, stage 2', 'fracture - splint it', 'Blood 48%', 'dirty wound', '50% health', 'bleeding'].forEach(t => ok(all.indexOf(t) >= 0, 'list mentions "' + t + '"'));

// A brand-new character: LSO has not set up body-part health yet (max 0, ratio 0). Nothing should be red.
const fresh = player('fresh'); fresh.lsoMax = 0; server.players.push(fresh);
fresh.lso = { HEAD: 0, CHEST: 0, LEFT_ARM: 0, RIGHT_ARM: 0, LEFT_LEG: 0, RIGHT_LEG: 0, LEFT_FOOT: 0, RIGHT_FOOT: 0 };
tick(20);
const FP = fresh.painted;
ok(['head','torso','left_arm','right_arm','left_leg','right_leg'].every(k => FP['ifh_' + k] && FP['ifh_' + k].color == '#B4B4B4'), 'fresh character shows all gray, not red: ' + ['head','torso','left_leg'].map(k => (FP['ifh_' + k] || {}).color).join(','));
server.players = server.players.filter(x => x !== fresh);
ok(steve.told.length == 1 && /shown/.test(steve.told[0]), 'command replies');
steve.fx['apocalypsenow:splintedleg'] = effects['apocalypsenow:splintedleg']; tick(20);
ok(Object.keys(P).some(k => /^ifh_line/.test(k) && P[k].visible && /fracture \(splinted\)/.test(P[k].text)), 'splint shows in the list');
delete steve.fx['apocalypsenow:bleeding']; tick(20);
ok(!steve.persistentData.contains('if_hud_bleed_part'), 'bleed location forgotten when bleeding stops');
cmd(steve); tick(20);
ok(!Object.keys(P).some(k => /^ifh_line/.test(k) && P[k].visible), 'list hidden again');
cmd(steve, 'hud'); tick(20);
ok(P.ifh_head.visible === false, '/injuries hud hides the figure');
cmd(steve, 'hud'); tick(20);

// ---------- 3. missing limb and prosthetic ----------
const alex = player('alex', { cripple_player$isLeftArmDisabled: () => true, cripple_player$isRightLegDisabled: () => true, curios: { right_leg: 'cripple_player:iron_prosthesis_leg' } });
alex.cripple_player$isRightArmDisabled = () => false; alex.cripple_player$isLeftLegDisabled = () => false;
server.players = [steve, alex]; tick(20);
ok(alex.painted.ifh_left_arm.color == '#3A3A3A', 'missing arm dark');
ok(alex.painted.ifh_right_leg.color == '#7FA7C9', 'prosthetic leg blue');
cmd(alex); tick(20);
const al = Object.keys(alex.painted).filter(k => /^ifh_line/.test(k) && alex.painted[k].visible).map(k => alex.painted[k].text).join(' | ');
ok(/Left arm: missing/.test(al) && /Right leg: prosthetic \(iron\)/.test(al), 'list names missing and prosthetic limbs: ' + al);

// ---------- 4. mob body ----------
const looter = mobOf(Monster, 'apocalypsenow:looter_1', { x: 0, z: 10, yaw: 180 }); // faces -Z, toward a shooter at z=0
hurt(looter, source('bullet', shoot(looter, 0, 0, 0.5, 0), steve), 8); // leg height, dead centre
ok(looter.persistentData.getDouble('if_mb_left_leg') + looter.persistentData.getDouble('if_mb_right_leg') == 8, 'bullet at hip height counts as a leg hit');
ok(Object.values(looter.attrs.speed)[0] == -0.35, 'one badly hurt leg slows by 35%: ' + JSON.stringify(looter.attrs.speed));
hurt(looter, source('bullet', shoot(looter, 0, 0, 1.2, 0), steve), 3);
ok(looter.persistentData.getDouble('if_mb_torso') == 3, 'chest-height centre shot hits the torso');
// Looter faces -Z (toward the shooter), so its right side is +X; offset the shot toward +X.
hurt(looter, source('bullet', shoot(looter, 0, 0, 1.2, -0.28), steve), 8);
const armHit = looter.persistentData.getDouble('if_mb_right_arm') > 0 ? 'right_arm' : (looter.persistentData.getDouble('if_mb_left_arm') > 0 ? 'left_arm' : 'none');
ok(armHit != 'none', 'off-centre chest shot hits an arm: ' + armHit);
ok(Object.values(looter.attrs.attack)[0] < 0, 'hurt arm weakens attacks');
if (armHit == 'right_arm') ok(dropped.length == 1 && dropped[0].stack.id == 'tacz:glock_17' && dropped[0].delay == 10 && looter.hand.mainhand.isEmpty(), 'badly hurt gun arm drops the gun');
hurt(looter, source('bullet', shoot(looter, 0, 0, 1.65, 0), steve), 2);
ok(looter.effects.indexOf('slowness') >= 0, 'head hit stuns');
const steve2 = player('steve2', { x: 0, z: 8.6, yaw: 0, pitch: 32 }); hurt(looter, source('player', steve2, steve2), 1);
ok(looter.persistentData.getDouble('if_mb_torso') == 4, 'player melee follows the crosshair to the torso: ' + JSON.stringify(looter.persistentData.m));
const vz = mobOf(Zombie, 'minecraft:zombie'); hurt(vz, source('bullet', shoot(vz, 0, -10, 0.5, 0), steve), 5);
ok(Object.keys(vz.persistentData.m).length == 0, 'vanilla zombie left to PPs Dismemberment');
const modZombie = mobOf(Zombie, 'hordes:zombie_player'); hurt(modZombie, source('bullet', shoot(modZombie, 0, -10, 0.5, 0), steve), 5);
ok(Object.keys(modZombie.persistentData.m).length == 0, 'modded zombie built on vanilla Zombie left to PPs');
const rat = mobOf(Monster, 'apocalypsenow:rat', { h: 0.4 }); hurt(rat, source('mob', steve, steve), 5);
ok(Object.keys(rat.persistentData.m).length == 0, 'rats ignored');
hurt(steve, source('mob', zombie, zombie), 1);
ok(!steve.persistentData.contains('if_mb_torso'), 'players get no mob body damage');
const fireHit = mobOf(Monster, 'spore:inf_human'); hurt(fireHit, source('onFire', null, null), 4);
ok(Object.keys(fireHit.persistentData.m).length == 0, 'fire damage has no body part');

const blockedMob = mobOf(Monster, 'apocalypsenow:looter_1', { x: 0, z: 10, yaw: 180, blocking: true });
hurt(blockedMob, source('bullet', shoot(blockedMob, 0, 0, 1.2, 0), steve), 5);
ok(!blockedMob.persistentData.contains('if_mb_torso'), 'blocked hit adds no mob body damage');
hurt(blockedMob, source('bullet', shoot(blockedMob, 0, 0, 1.2, 0), steve, { fromBehind: true }), 5);
ok(blockedMob.persistentData.getDouble('if_mb_torso') == 5, 'hit from behind shield adds mob body damage');
blockedMob.isDamageSourceBlocked = undefined;
blockedMob.m_21275_ = src => !(src && src.fromBehind);
hurt(blockedMob, source('bullet', shoot(blockedMob, 0, 0, 1.2, 0), steve), 5);
ok(blockedMob.persistentData.getDouble('if_mb_torso') == 5, 'SRG isDamageSourceBlocked blocks front hit');
const immuneMob = mobOf(Monster, 'apocalypsenow:looter_1', { x: 0, z: 10, yaw: 180, invulnerableTime: 11 });
hurt(immuneMob, source('bullet', shoot(immuneMob, 0, 0, 1.2, 0), steve), 5);
ok(!immuneMob.persistentData.contains('if_mb_torso'), 'immune hit adds no mob body damage');
immuneMob.invulnerableTime = 10;
hurt(immuneMob, source('bullet', shoot(immuneMob, 0, 0, 1.2, 0), steve), 5);
ok(immuneMob.persistentData.getDouble('if_mb_torso') == 5, 'hit at invulnerableTime 10 adds mob body damage');
const srgLooter = mobOf(Monster, 'apocalypsenow:looter_1', { x: 0, z: 10, yaw: 180 });
srgLooter.setItemSlot = undefined;
srgLooter.m_8061_ = (s, v) => { srgLooter.hand[s] = v; };
dropped.length = 0;
hurt(srgLooter, source('bullet', shoot(srgLooter, 0, 0, 1.2, -0.28), steve), 8);
ok(dropped.length == 1 && dropped[0].stack.id == 'tacz:glock_17' && srgLooter.hand.mainhand.isEmpty(), 'crippled arm drops gun via SRG setItemSlot');
const keeper = mobOf(Monster, 'apocalypsenow:looter_1', { x: 0, z: 10, yaw: 180 });
refuse = true;
hurt(keeper, source('bullet', shoot(keeper, 0, 0, 1.2, -0.28), steve), 8);
refuse = false;
ok(keeper.persistentData.getDouble('if_mb_right_arm') == 8 && !keeper.hand.mainhand.isEmpty(), 'the mob keeps the gun if the world refuses the item');

let previous = ['if_hud_hit_part', 'if_hud_hit_at', 'if_hud_bleed_part'];
steve.persistentData.putString('if_hud_bleed_part', 'left_arm');
ok(previous.every(k => steve.persistentData.contains(k)), 'HUD remembers hit and bleed before death');
fire('resp', { player: steve });
ok(previous.every(k => !steve.persistentData.contains(k)), 'respawn forgets hit and bleed locations and time');

let fits = h => global.injuryFusionMobBody.eligible(mobOf(Monster, 'example:survivor', { h }));
ok(!fits(0.8) && fits(1.8) && !fits(0.8), 'same mob type checked at each size');

const warns = logs.filter(l => /^[WE]/.test(l));
ok(warns.length == 0, 'no warnings: ' + warns.join(' || '));
console.log(bad ? bad + ' of ' + checks + ' checks FAILED' : 'hud + mob body: all ' + checks + ' checks passed');
