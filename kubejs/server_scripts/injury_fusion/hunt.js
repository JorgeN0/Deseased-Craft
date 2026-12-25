// injury_fusion: zombies hunt the living.
//
// Every 2 seconds, each living person in a loaded area (Apocalypse Now survivors, looters, soldiers,
// hunters and cannibals; villagers; guards and recruits) draws in the zombies around them:
//   - zombies within 16 blocks that can see them, or within 6 blocks even through walls (they smell them),
//   - and that aren't already chasing someone alive,
// turn on them. Players are found by the zombies' own senses and by Zombie Awareness, as before.
// Custom NPCs (the pack's traders and quest givers) are left alone.
//
// Also: zombies never carry guns. Mobs TACZ no longer arms them (kubejs/data/minecraft/mob_tacz), and
// any zombie that already has a gun has it taken away when it loads.
// What counts as a zombie is decided in startup_scripts/injury_fusion_zombie_targets.js.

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
	// Internal names this file needs on top of the shared list (copied from base.js / bullets.js / nests.js)
	MC_SRG.isAlive = ['m_6084_', 'm_107276_'];
	MC_SRG.isRemoved = ['m_213877_'];
	MC_SRG.getItemBySlot = ['m_6844_'];
	MC_SRG.setItemSlot = ['m_8061_'];
	MC_SRG.getX = ['m_20185_', 'm_123341_'];
	MC_SRG.getY = ['m_20186_', 'm_123342_'];
	MC_SRG.getZ = ['m_20189_', 'm_123343_'];
	MC_SRG.getTarget = ['m_5448_', 'm_77406_', 'm_26420_', 'm_134589_', 'm_179603_', 'm_59443_', 'm_147799_'];

	let AABB = Java.loadClass('net.minecraft.world.phys.AABB');
	let MobClass = Java.loadClass('net.minecraft.world.entity.Mob');
	let AbstractVillager = Java.loadClass('net.minecraft.world.entity.npc.AbstractVillager');
	let EquipmentSlot = Java.loadClass('net.minecraft.world.entity.EquipmentSlot');
	let ItemStack = Java.loadClass('net.minecraft.world.item.ItemStack');

	let CFG = {
		RANGE: 16,          // blocks a zombie can spot a living person from
		SMELL: 6,           // blocks it notices them even without line of sight
		SCAN_EVERY: 40,     // ticks between checks (2 seconds)
		MAX_PER_PERSON: 6   // zombies sent after one person per check
	};
	let PEOPLE = /^apocalypsenow:(survivor|looter|soldier|military|hunter|cannibal)|^(guardvillagers|recruits|roamers):/;
	let LEAVE_ALONE = /^customnpcs:/;

	let warned = {};
	function warnOnce(what, x) { if (warned[what]) return; warned[what] = 1; console.warn('[injury_fusion] hunt ' + what + ': ' + x); }

	function zombieLike(e) { return global.injuryFusionZombieLike ? global.injuryFusionZombieLike(e) : false; }
	function isPlayer(e) { try { return !!e.isPlayer(); } catch (x) { return false; } }
	function levelOf(e) { return typeof e.level == 'function' ? e.level() : e.level; }
	function uuidOf(e) {
		let u = null;
		try { u = e.stringUuid; } catch (x) { }
		if (u == null || typeof u == 'function') u = MC(e, 'getStringUUID');
		return String(u);
	}
	function alive(e) { try { return e != null && !!MC(e, 'isAlive') && !MC(e, 'isRemoved'); } catch (x) { return false; } }
	function size(list) { return typeof list.size == 'function' ? Number(list.size()) : list.length; }
	function at(list, i) { return typeof list.get == 'function' ? list.get(i) : list[i]; }

	let personCache = {};
	function isPerson(e) {
		if (e == null || isPlayer(e) || !(e instanceof MobClass)) return false;
		let id = String(e.type);
		if (personCache[id] === undefined) {
			personCache[id] = !LEAVE_ALONE.test(id) && !zombieLike(e) && (PEOPLE.test(id) || e instanceof AbstractVillager);
		}
		return personCache[id];
	}

	function isGun(stack) {
		if (stack == null || MC(stack, 'isEmpty')) return false;
		let id = '';
		try { id = String(stack.id); } catch (x) { }
		return id.indexOf('tacz:') == 0;
	}
	function disarm(e) {
		['MAINHAND', 'OFFHAND'].forEach(function (s) {
			if (isGun(MC(e, 'getItemBySlot', EquipmentSlot[s]))) MC(e, 'setItemSlot', EquipmentSlot[s], ItemStack.EMPTY);
		});
	}

	let people = {}; // uuid -> entity, for the living people currently loaded

	EntityEvents.spawned(function (event) {
		let e = event.entity;
		try {
			if (!(e instanceof MobClass)) return;
			if (zombieLike(e)) disarm(e);
			else if (isPerson(e)) people[uuidOf(e)] = e;
		} catch (x) { warnOnce('spawn', x); }
	});

	function drawZombies(p) {
		let x = Number(MC(p, 'getX')), y = Number(MC(p, 'getY')), z = Number(MC(p, 'getZ')), r = CFG.RANGE;
		let list = MC(levelOf(p), 'getEntitiesOfClass', MobClass, new AABB(x - r, y - 6, z - r, x + r, y + 6, z + r));
		let sent = 0;
		for (let i = 0; i < size(list) && sent < CFG.MAX_PER_PERSON; i++) {
			let zb = at(list, i);
			if (!zombieLike(zb) || !alive(zb)) continue;
			let cur = MC(zb, 'getTarget');
			if (cur != null && alive(cur) && !zombieLike(cur)) continue; // already after someone alive
			let near = Number(MC(zb, 'distanceToSqr', p)) <= CFG.SMELL * CFG.SMELL;
			if (!near && !MC(zb, 'hasLineOfSight', p)) continue;
			MC(zb, 'setTarget', p);
			sent++;
		}
	}

	let ticks = -1;
	ServerEvents.tick(function () {
		ticks++;
		if (ticks % CFG.SCAN_EVERY != 25) return;
		let keys = Object.keys(people);
		for (let i = 0; i < keys.length; i++) {
			let p = people[keys[i]];
			if (!alive(p)) { delete people[keys[i]]; continue; } // died or unloaded; reloading adds it back
			try { drawZombies(p); } catch (x) { warnOnce('scan', x); }
		}
	});
})();
