// injury_fusion: body damage for the mobs PPs Dismemberment does not cover: Apocalypse Now humans and
// zombies, Spore infected, Custom NPCs and other modded humanoids. Vanilla-type mobs (zombies, husks,
// drowned, skeletons, villagers...) are left to PPs Dismemberment, which cuts limbs off them.
//
// Where a hit lands decides what gets hurt:
//   legs  - the mob slows down; a badly hurt leg slows it a lot, two bad legs leave it barely moving
//   arms  - its attacks get weaker; a badly hurt arm drops whatever that hand holds (guns included)
//   head  - it is stunned for a moment
// Damage per body part is saved on the mob, so the effects last until it dies.
(function () {
	// @@MC_HELPER begin (copied from limbs.js)
	let MC_SRG = {
		cancel: ['m_6204_', 'm_231149_', 'm_87078_', 'm_86966_', 'm_213832_', 'm_18820_'],
		contains: ['m_128441_', 'm_128425_', 'm_240452_', 'm_82393_', 'm_82390_', 'm_204075_', 'm_36063_', 'm_245372_', 'm_12897_', 'm_203333_', 'm_257694_', 'm_12711_', 'm_12709_', 'm_260992_', 'm_184570_', 'm_186130_', 'm_186107_', 'm_144609_', 'm_144607_', 'm_110087_', 'm_156914_', 'm_18927_', 'm_175380_', 'm_274455_', 'm_11396_'],
		getActiveEffects: ['m_21220_'],
		getAmplifier: ['m_19564_'],
		getBoolean: ['m_128471_', 'm_46207_'],
		getCompound: ['m_128469_', 'm_128728_'],
		getDescriptionId: ['m_41778_', 'm_7705_', 'm_20675_', 'm_5524_', 'm_5671_', 'm_19576_', 'm_44704_', 'm_22087_', 'm_19481_', 'm_46331_', 'm_46274_'],
		getDirectEntity: ['m_7640_'],
		getEntity: ['m_6815_', 'm_8791_', 'm_81373_', 'm_7639_', 'm_8118_', 'm_90592_', 'm_82443_', 'm_61174_', 'm_246794_', 'm_132094_', 'm_132519_', 'm_132901_', 'm_132969_', 'm_133059_', 'm_133210_', 'm_134681_', 'm_91452_', 'm_156819_', 'm_156812_', 'm_15630_', 'm_147481_', 'm_193113_'],
		getGameProfile: ['m_36316_', 'm_134774_', 'm_92548_', 'm_269239_'],
		getGameTime: ['m_46467_', 'm_133358_', 'm_6793_'],
		getHealth: ['m_21223_', 'm_133247_'],
		getId: ['m_19879_', 'm_7060_', 'm_49956_', 'm_41393_', 'm_7447_', 'm_138327_', 'm_6423_', 'm_135015_', 'm_41060_', 'm_46392_', 'm_35965_', 'm_19459_', 'm_46328_', 'm_131496_', 'm_269462_', 'm_126656_', 'm_19028_', 'm_125897_', 'm_22209_', 'm_18860_', 'm_10446_', 'm_29247_', 'm_77981_', 'm_36446_', 'm_117963_', 'm_83633_', 'm_108943_', 'm_78187_', 'm_37781_', 'm_129582_', 'm_131524_', 'm_131624_', 'm_131685_', 'm_131854_', 'm_131975_', 'm_132219_', 'm_179025_', 'm_30985_', 'm_132825_', 'm_179715_', 'm_179732_', 'm_133192_', 'm_31405_', 'm_133430_', 'm_133545_', 'm_133795_', 'm_133901_', 'm_134102_', 'm_262504_', 'm_132492_', 'm_63755_', 'm_82221_', 'm_262452_', 'm_223681_', 'm_264516_', 'm_28820_', 'm_30869_', 'm_91618_', 'm_142980_', 'm_149242_', 'm_269016_', 'm_7295_', 'm_41236_', 'm_77999_', 'm_6445_', 'm_166618_', 'm_142016_', 'm_77787_', 'm_77877_', 'm_107011_', 'm_105150_', 'm_264249_'],
		getInt: ['m_128451_', 'm_128763_', 'm_142683_', 'm_46215_', 'm_14059_', 'm_17228_', 'm_17231_'],
		getLevelData: ['m_6106_', 'm_245503_'],
		getLong: ['m_128454_', 'm_216113_'],
		getMainArm: ['m_5737_'],
		getName: ['m_7755_', 'm_122433_', 'm_49954_', 'm_7626_', 'm_122477_', 'm_61708_', 'm_6940_', 'm_20751_', 'm_12676_', 'm_83320_', 'm_157821_', 'm_41065_', 'm_46405_', 'm_5758_', 'm_87512_', 'm_5987_', 'm_21607_', 'm_37998_', 'm_43492_', 'm_64208_', 'm_81284_', 'm_126666_', 'm_22214_', 'm_18861_', 'm_18902_', 'm_18886_', 'm_38429_', 'm_6082_', 'm_113177_', 'm_45439_', 'm_85566_', 'm_229241_', 'm_156038_', 'm_266355_', 'm_224194_', 'm_36447_', 'm_84874_', 'm_83620_', 'm_164909_', 'm_210604_', 'm_175372_', 'm_134403_', 'm_134634_', 'm_134588_', 'm_133311_', 'm_90860_', 'm_133476_', 'm_59442_', 'm_176020_', 'm_7812_', 'm_132493_', 'm_15548_', 'm_173365_', 'm_7869_', 'm_87447_', 'm_105400_', 'm_108223_', 'm_120639_', 'm_130861_', 'm_227989_', 'm_91621_', 'm_92546_', 'm_97597_', 'm_229091_', 'm_86097_', 'm_165849_', 'm_149253_', 'm_47758_', 'm_48072_', 'm_41241_', 'm_85551_', 'm_85599_', 'm_267597_', 'm_237348_', 'm_237440_', 'm_61151_', 'm_87713_', 'm_102556_', 'm_77810_', 'm_77783_', 'm_193808_', 'm_146020_', 'm_167607_', 'm_121654_', 'm_130649_', 'm_15064_', 'm_6055_', 'm_67726_', 'm_86075_', 'm_126435_', 'm_126468_', 'm_119082_', 'm_37800_', 'm_127546_', 'm_129210_', 'm_172571_', 'm_173046_', 'm_110022_'],
		getServer: ['m_7654_', 'm_20194_', 'm_81377_', 'm_183377_', 'm_7873_', 'm_9722_'],
		getString: ['m_128461_', 'm_130668_', 'm_128778_', 'm_97040_', 'm_119968_'],
		getStringUUID: ['m_20149_'],
		hurt: ['m_220157_', 'm_6469_', 'm_31141_', 'm_31120_'],
		isInvertedHealAndHarm: ['m_21222_'],
		isPlayer: ['m_230897_'],
		isShiftKeyDown: ['m_6144_', 'm_134360_'],
		name: ['m_7326_', 'm_246162_', 'm_183497_', 'm_246038_', 'm_137474_', 'm_214655_', 'm_267684_'],
		next: ['m_64707_', 'm_213766_', 'm_261203_', 'm_13972_'],
		overworld: ['m_129783_', 'm_255226_', 'm_246737_', 'm_226420_', 'm_255262_', 'm_194807_'],
		putBoolean: ['m_128379_'],
		putInt: ['m_128405_'],
		putLong: ['m_128356_'],
		putString: ['m_128359_'],
		remove: ['m_142687_', 'm_128473_', 'm_230421_', 'm_6201_', 'm_99648_', 'm_142751_', 'm_82259_', 'm_12715_', 'm_12713_', 'm_188355_', 'm_107274_', 'm_27079_', 'm_105440_', 'm_11286_', 'm_148175_', 'm_148168_', 'm_148160_', 'm_156822_', 'm_156912_', 'm_156897_', 'm_27279_', 'm_223634_', 'm_164681_', 'm_93514_', 'm_136302_', 'm_284320_', 'm_138433_', 'm_26226_', 'm_139335_', 'm_139339_', 'm_11393_', 'm_11386_'],
		setHealth: ['m_21153_'],
		tell: ['m_6937_'],
		tick: ['m_8793_', 'm_8119_', 'm_104726_', 'm_76163_', 'm_21865_', 'm_91398_', 'm_6292_', 'm_36068_', 'm_127628_', 'm_19552_', 'm_90565_', 'm_61969_', 'm_86600_', 'm_276836_', 'm_7673_', 'm_120389_', 'm_64095_', 'm_136128_', 'm_140421_', 'm_140280_', 'm_82256_', 'm_120302_', 'm_155915_', 'm_155107_', 'm_155180_', 'm_127790_', 'm_37775_', 'm_155672_', 'm_214106_', 'm_8037_', 'm_109880_', 'm_155252_', 'm_7788_', 'm_142224_', 'm_5989_', 'm_239355_', 'm_129483_', 'm_7638_', 'm_6363_', 'm_6202_', 'm_120596_', 'm_5519_', 'm_219571_', 'm_267681_', 'm_272276_', 'm_25373_', 'm_213897_', 'm_193225_', 'm_109148_', 'm_11288_', 'm_100386_', 'm_38710_', 'm_26301_', 'm_9933_', 'm_26806_', 'm_26789_', 'm_8126_', 'm_7995_', 'm_157506_', 'm_87968_', 'm_7737_', 'm_272050_', 'm_120704_', 'm_6725_', 'm_41518_', 'm_86821_', 'm_222963_', 'm_267690_', 'm_90931_', 'm_93066_', 'm_193832_', 'm_8124_', 'm_246602_', 'm_94120_', 'm_219263_', 'm_239213_', 'm_8128_', 'm_37957_', 'm_280259_', 'm_201698_', 'm_105287_', 'm_240688_', 'm_105453_', 'm_139954_', 'm_139971_', 'm_7712_', 'm_7551_', 'm_9721_', 'm_107388_', 'm_120183_', 'm_127781_', 'm_266287_', 'm_261056_', 'm_263206_', 'm_109311_', 'm_109823_']
	};
	// KubeJS gives some Minecraft methods its own names (DamageSource.getEntity is getActual, Level.getGameTime
	// is getTime, ...). These are all of KubeJS 2001.6's renames, by Minecraft's readable name.
	let MC_ALT = {
		getMsgId: ['getType'], getDirectEntity: ['getImmediate'], getEntity: ['getActual'],
		getUUID: ['getUuid'], getStringUUID: ['getStringUuid'], getScoreboardName: ['getUsername'],
		isCurrentlyGlowing: ['isGlowing'], setGlowingTag: ['setGlowing'],
		getYRot: ['getYaw'], setYRot: ['setYaw'], getXRot: ['getPitch'], setXRot: ['setPitch'],
		setDeltaMovement: ['setMotion'], moveTo: ['setPositionAndRotation'], isAlliedTo: ['isOnSameTeam'],
		getDirection: ['getHorizontalFacing'], clearFire: ['extinguish'], hurt: ['attack'],
		distanceToSqr: ['distanceToEntitySqr', 'getDistanceSq'], distanceTo: ['distanceToEntity'],
		enchant: ['enchantStack'], getTag: ['getNbt'], setTag: ['setNbt'], hasTag: ['hasNBT'],
		getGameTime: ['getTime'], dimension: ['getDimensionKey'], isDedicatedServer: ['isDedicated'],
		closeContainer: ['closeMenu'], getStats: ['getStatsCounter']
	};
	// Where a KubeJS method took the readable name but does something else (entity.getType() is the
	// entity's id as text in KubeJS), use KubeJS's name for the real Minecraft method first.
	let MC_PREFER = { getType: ['getEntityType'] };
	let MC_PICK = {};
	let MC_SAID = {};
	let MC_RESOLVE = /Can't find method|Cannot convert|cannot be converted|wrong number|ambiguous/i;
	function MC(o, n) {
		let a = Array.prototype.slice.call(arguments, 2);
		let run = (m) => {
			switch (a.length) {
				case 0: return o[m]();
				case 1: return o[m](a[0]);
				case 2: return o[m](a[0], a[1]);
				case 3: return o[m](a[0], a[1], a[2]);
				case 4: return o[m](a[0], a[1], a[2], a[3]);
				case 5: return o[m](a[0], a[1], a[2], a[3], a[4]);
				default: return o[m].apply(o, a);
			}
		};
		if (o == null) throw new TypeError('Cannot call ' + n + '() on ' + o);
		// Usual case: the readable name works. Checked first so nothing else is looked up on the object.
		if (!MC_PREFER[n] && typeof o[n] == 'function') {
			try { return run(n); } catch (e) { if (!MC_RESOLVE.test(String(e))) throw e; }
		}
		let cls = '?';
		try { cls = String(o.getClass().getName()); } catch (e) { }
		let key = cls + '#' + n + '/' + a.length;
		let known = MC_PICK[key];
		let list = (known ? [known] : []).concat(MC_PREFER[n] || [], [n], MC_ALT[n] || [], MC_SRG[n] || []);
		// Declared once, outside the loop: this script engine rejects re-running declarations in a loop.
		let why = '', i, k, r;
		for (i = 0; i < list.length; i++) {
			k = list[i];
			if (typeof o[k] != 'function') continue;
			try {
				r = run(k);
			} catch (e) {
				// Wrong version of the method for these arguments: try the next name. Anything else is a real error.
				if (!MC_RESOLVE.test(String(e))) throw e;
				why = ' (' + e + ')';
				continue;
			}
			if (k != known) {
				if (k != n && !MC_SAID[n + '>' + k]) { MC_SAID[n + '>' + k] = 1; console.info('injury_fusion: ' + n + '() via ' + k + ' (first seen on ' + cls + ')'); }
				MC_PICK[key] = k;
			}
			return r;
		}
		throw new TypeError('injury_fusion: no method ' + n + '() on ' + cls + why);
	}
	// @@MC_HELPER end
	// Internal names this file needs on top of the shared list (copied from bullets.js / medical.js / nests.js)
	MC_SRG.getBbHeight = ['m_20206_'];
	MC_SRG.getX = ['m_20185_', 'm_123341_'];
	MC_SRG.getY = ['m_20186_', 'm_123342_'];
	MC_SRG.getZ = ['m_20189_', 'm_123343_'];
	MC_SRG.getDeltaMovement = ['m_20184_'];
	MC_SRG.getDouble = ['m_128459_', 'm_128772_'];
	MC_SRG.getItemBySlot = ['m_6844_'];
	MC_SRG.getMaxHealth = ['m_21233_'];
	MC_SRG.putDouble = ['m_128347_'];
	MC_SRG.isDamageSourceBlocked = ['m_21275_'];
	MC_SRG.setItemSlot = ['m_8061_'];
	MC_SRG.addFreshEntity = ['m_7967_'];
	MC_SRG.setDefaultPickUpDelay = ['m_32060_'];

	let Attributes = Java.loadClass('net.minecraft.world.entity.ai.attributes.Attributes');
	let AttributeModifier = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier');
	let Operation = Java.loadClass('net.minecraft.world.entity.ai.attributes.AttributeModifier$Operation');
	let EquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot');
	let ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack');
	let ItemEntity = Java.loadClass('net.minecraft.world.entity.item.ItemEntity');
	let MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance');
	let MobEffects = Java.loadClass('net.minecraft.world.effect.MobEffects');
	let UUID = Java.loadClass('java.util.UUID');
	let MobClass = Java.loadClass('net.minecraft.world.entity.Mob');

	// Mob types PPs Dismemberment already handles (it matches these and everything built on them).
	let PPS_HANDLED = [];
	['net.minecraft.world.entity.monster.Zombie', 'net.minecraft.world.entity.monster.AbstractSkeleton',
		'net.minecraft.world.entity.monster.AbstractIllager', 'net.minecraft.world.entity.monster.piglin.AbstractPiglin',
		'net.minecraft.world.entity.monster.Witch', 'net.minecraft.world.entity.npc.AbstractVillager',
		'net.minecraft.world.entity.monster.Creeper', 'net.minecraft.world.entity.monster.EnderMan',
		'net.minecraft.world.entity.monster.Giant'].forEach(function (name) {
		try { PPS_HANDLED.push(Java.loadClass(name)); } catch (e) { console.warn('[injury_fusion] mob_body: cannot load ' + name + ': ' + e); }
	});
	// Not people: rats, cockroaches and supply drops in Apocalypse Now.
	let NOT_HUMANOID = /^apocalypsenow:(rat|cockroach|dropbox|medicaldropbox|militarydrop)/;
	// Custom NPCs keep held items in their own inventory, so they never drop them here.
	let NO_DROPS = /^customnpcs:/;

	let PARTS = ['head', 'torso', 'left_arm', 'right_arm', 'left_leg', 'right_leg'];
	let HURT = 0.15, CRIPPLED = 0.35;      // share of the mob's max health taken by one body part
	// Levels: 0 fine, 1 hurt, 2 crippled, 3 gone (blown or cut off, see gore.js)
	let LEG_SLOW = [0, 0.15, 0.35, 0.55], LEG_SLOW_MAX = 0.75;
	let ARM_WEAK = [0, 0.2, 0.45, 0.6], ARM_WEAK_MAX = 0.85;
	let LEG_ID = UUID.fromString('4f1c2a9e-7d3b-4e61-9a85-2b6d0c7e1a01');
	let ARM_ID = UUID.fromString('4f1c2a9e-7d3b-4e61-9a85-2b6d0c7e1a02');

	let eligibleCache = {}, ppsCache = {};
	// True for mob types PPs Dismemberment gives limbs to (it does its own limb damage for them).
	function ppsHandled(e) {
		if (e == null || !(e instanceof MobClass)) return false;
		let id = String(e.type);
		if (ppsCache[id] === undefined) {
			let yes = false;
			for (let i = 0; !yes && i < PPS_HANDLED.length; i++) if (e instanceof PPS_HANDLED[i]) yes = true;
			ppsCache[id] = yes;
		}
		return ppsCache[id];
	}
	function eligible(e) {
		if (e == null) return false;
		try { if (e.isPlayer()) return false; } catch (x) { }
		if (!(e instanceof MobClass)) return false;
		let id = String(e.type);
		if (eligibleCache[id] === undefined) {
			eligibleCache[id] = id.indexOf('minecraft:') != 0 && !NOT_HUMANOID.test(id) && !ppsHandled(e);
		}
		if (!eligibleCache[id]) return false;
		let h = Number(MC(e, 'getBbHeight')), w = Number(MC(e, 'getBbWidth'));
		return h >= 1.2 && h <= 2.7 && w <= 1.2;
	}

	let PI = 3.141592653589793; // this pack's Rhino has no Math.PI (undefined, so every angle became NaN)
	function rad(deg) { return Number(deg) * PI / 180; }

	// Where a ray from (ox,oy,oz) along (dx,dy,dz) first enters the mob's box; null if it misses.
	function enterBox(e, ox, oy, oz, dx, dy, dz) {
		let cx = Number(MC(e, 'getX')), cy = Number(MC(e, 'getY')), cz = Number(MC(e, 'getZ'));
		let hw = Number(MC(e, 'getBbWidth')) / 2 + 0.1, h = Number(MC(e, 'getBbHeight')) + 0.1;
		let lo = [cx - hw, cy - 0.05, cz - hw], hi = [cx + hw, cy + h, cz + hw];
		let o = [ox, oy, oz], d = [dx, dy, dz], tmin = 0, tmax = 1;
		for (let i = 0; i < 3; i++) {
			if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue; }
			let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
			if (t1 > t2) { let s = t1; t1 = t2; t2 = s; }
			tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
			if (tmin > tmax) return null;
		}
		return [ox + dx * tmin, oy + dy * tmin, oz + dz * tmin];
	}

	// Body part a point on the mob belongs to, from its height on the body and which side it is on.
	function partAt(e, p) {
		let cx = Number(MC(e, 'getX')), cy = Number(MC(e, 'getY')), cz = Number(MC(e, 'getZ'));
		let h = Number(MC(e, 'getBbHeight')), hw = Number(MC(e, 'getBbWidth')) / 2;
		let up = (p[1] - cy) / h;
		let yaw = rad(MC(e, 'getYRot'));
		let side = (p[0] - cx) * -Math.cos(yaw) + (p[2] - cz) * -Math.sin(yaw); // > 0 is the mob's right
		if (up >= 0.78) return 'head';
		if (up < 0.4) return side >= 0 ? 'right_leg' : 'left_leg';
		if (Math.abs(side) > hw * 0.45) return side >= 0 ? 'right_arm' : 'left_arm';
		return 'torso';
	}

	function randomPart() {
		let r = Math.random();
		if (r < 0.05) return 'head';
		if (r < 0.5) return 'torso';
		if (r < 0.6) return 'left_arm';
		if (r < 0.7) return 'right_arm';
		return r < 0.85 ? 'left_leg' : 'right_leg';
	}

	function motionOf(ent) {
		try { return [Number(ent.getMotionX()), Number(ent.getMotionY()), Number(ent.getMotionZ())]; } catch (x) { }
		let v = MC(ent, 'getDeltaMovement');
		let get = function (k, srg) { let a = v[k]; if (typeof a == 'function') { try { return Number(a.call(v)); } catch (y) { } } if (typeof a == 'number') return a; return Number(v[srg]()); };
		return [get('x', 'm_7096_'), get('y', 'm_7098_'), get('z', 'm_7094_')];
	}

	// Which body part a hit landed on, or null when the damage has no direction (fire, drowning...).
	function hitPart(e, source) {
		let msg = '';
		try { msg = String(MC(source, 'getMsgId')); } catch (x) { }
		if (msg == 'fall') return Math.random() < 0.5 ? 'left_leg' : 'right_leg';
		if (msg.indexOf('explosion') >= 0) return randomPart();
		let direct = null, attacker = null;
		try { direct = MC(source, 'getDirectEntity'); } catch (x) { }
		try { attacker = MC(source, 'getEntity'); } catch (x) { }
		if (direct == null && attacker == null) return null;
		let p = null;
		if (direct != null && (attacker == null || direct != attacker)) {
			// A projectile (bullet, arrow): follow its flight path into the mob.
			let m = motionOf(direct);
			let ox = Number(MC(direct, 'getX')), oy = Number(MC(direct, 'getY')), oz = Number(MC(direct, 'getZ'));
			p = enterBox(e, ox - m[0], oy - m[1], oz - m[2], m[0] * 2, m[1] * 2, m[2] * 2);
			if (p == null) p = [ox, oy, oz];
		} else {
			// Melee by a player: follow their crosshair. Mobs always look at their target's eyes, which
			// says nothing about where their blow lands, so those get a random spot.
			let byPlayer = false;
			try { byPlayer = !!attacker.isPlayer(); } catch (x) { }
			if (!byPlayer) return randomPart();
			let yaw = rad(MC(attacker, 'getYRot')), pitch = rad(MC(attacker, 'getXRot'));
			let dx = -Math.sin(yaw) * Math.cos(pitch), dy = -Math.sin(pitch), dz = Math.cos(yaw) * Math.cos(pitch);
			p = enterBox(e, Number(MC(attacker, 'getX')), Number(MC(attacker, 'getEyeY')), Number(MC(attacker, 'getZ')), dx * 6, dy * 6, dz * 6);
			if (p == null) return randomPart();
		}
		return partAt(e, p);
	}

	function level(dmg, maxHp) { return dmg >= maxHp * CRIPPLED ? 2 : (dmg >= maxHp * HURT ? 1 : 0); }
	function gone(pd, part) { return !!MC(pd, 'getBoolean', 'if_mb_gone_' + part); }
	function partLevel(pd, part, maxHp) { return gone(pd, part) ? 3 : level(Number(MC(pd, 'getDouble', 'if_mb_' + part)), maxHp); }

	function setModifier(e, attr, id, name, amount) {
		let inst = null;
		try { inst = MC(e, 'getAttribute', attr); } catch (x) { }
		if (inst == null) return;
		try { MC(inst, 'removeModifier', id); } catch (x) { }
		if (amount != 0) MC(inst, 'addPermanentModifier', new AttributeModifier(id, name, amount, Operation.MULTIPLY_TOTAL));
	}

	function dropHand(e, slot) {
		let stack = MC(e, 'getItemBySlot', slot);
		if (stack == null || MC(stack, 'isEmpty')) return;
		// Not spawnAtLocation: Rhino cannot choose between its ItemStack and ItemLike versions ("ambiguous").
		let world = typeof e.level == 'function' ? e.level() : e.level;
		let item = new ItemEntity(world, Number(MC(e, 'getX')), Number(MC(e, 'getY')) + 0.5, Number(MC(e, 'getZ')), MC(stack, 'copy'));
		MC(item, 'setDefaultPickUpDelay');
		if (!MC(world, 'addFreshEntity', item)) return; // refused: the mob keeps it
		MC(e, 'setItemSlot', slot, ItemStack.EMPTY);
	}

	function applyEffects(e, pd, part, before, after) {
		let lv = {};
		let maxHp = Number(MC(e, 'getMaxHealth'));
		PARTS.forEach(function (k) { lv[k] = partLevel(pd, k, maxHp); });
		let slow = Math.min(LEG_SLOW_MAX, LEG_SLOW[lv.left_leg] + LEG_SLOW[lv.right_leg]);
		if (lv.left_leg >= 2 && lv.right_leg >= 2) slow = LEG_SLOW_MAX;
		setModifier(e, Attributes.MOVEMENT_SPEED, LEG_ID, 'injury_fusion legs', -slow);
		let weak = Math.min(ARM_WEAK_MAX, ARM_WEAK[lv.left_arm] + ARM_WEAK[lv.right_arm]);
		setModifier(e, Attributes.ATTACK_DAMAGE, ARM_ID, 'injury_fusion arms', -weak);
		// An arm that just became badly hurt lets go of what it holds.
		if (before < 2 && after >= 2 && (part == 'left_arm' || part == 'right_arm') && !NO_DROPS.test(String(e.type))) {
			let leftHanded = false;
			try { leftHanded = !!MC(e, 'isLeftHanded'); } catch (x) { }
			let mainArm = leftHanded ? 'left_arm' : 'right_arm';
			dropHand(e, part == mainArm ? EquipmentSlot.MAINHAND : EquipmentSlot.OFFHAND);
		}
		if (part == 'head') {
			MC(e, 'addEffect', new MobEffectInstance(MobEffects.MOVEMENT_SLOWDOWN, 30, 3));
			MC(e, 'addEffect', new MobEffectInstance(MobEffects.WEAKNESS, 30, 1));
		}
	}

	EntityEvents.hurt(function (event) {
		let e = event.entity;
		try {
			if (!eligible(e)) return;
			if (MC(e, 'isDamageSourceBlocked', event.source) || Number(e.invulnerableTime) > 10) return;
			let part = hitPart(e, event.source);
			if (part == null) return;
			let pd = e.persistentData;
			if (gone(pd, part)) return; // nothing left there to hurt
			let key = 'if_mb_' + part;
			let maxHp = Number(MC(e, 'getMaxHealth'));
			let had = Number(MC(pd, 'getDouble', key));
			let now = had + Number(event.damage);
			MC(pd, 'putDouble', key, now);
			applyEffects(e, pd, part, level(had, maxHp), level(now, maxHp));
		} catch (x) {
			console.warn('[injury_fusion] mob_body: ' + x);
		}
	});

	// Blow or cut a limb off a mob this script handles (used by gore.js). False if it was already gone.
	function sever(e, part) {
		let pd = e.persistentData;
		if (part == 'head' || part == 'torso' || gone(pd, part)) return false;
		let maxHp = Number(MC(e, 'getMaxHealth'));
		let before = partLevel(pd, part, maxHp);
		MC(pd, 'putBoolean', 'if_mb_gone_' + part, true);
		applyEffects(e, pd, part, before, 3);
		return true;
	}

	global.injuryFusionMobBody = { eligible: eligible, ppsHandled: ppsHandled, hitPart: hitPart, sever: sever, gone: gone };
})();
