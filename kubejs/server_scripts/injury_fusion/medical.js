// priority: 0
// Injury Fusion, part 2 (works alongside limbs.js):
//
//  1. Wound infection: a new bleeding wound that isn't cleaned within 3 minutes may get infected.
//     Clean it with alcohol, clean rags, a bandage, a suture kit or a medical kit. Plain rags stop
//     the bleeding but don't clean it. An infected wound gets worse in 3 stages (5 min each) and can
//     kill you. Antibiotics cure it (stage III needs two doses).
//  2. Blood: bleeding drains your blood (shown on the action bar). Low blood slows and weakens you,
//     and at 0 you bleed out. Blood bags (+40%) and saline (+15%) put it back; it also refills slowly
//     while you're fed. An empty blood bag draws 25% of your blood into a full one.
//  3. Treating others: right-click another player with a medical item to use it on them.
//     Drawing their blood needs them to crouch, to show they agree.
//  4. Vaccine (injury_fusion:vaccine): immunity to the zombie infection for about an hour.
//  5. Radiation: the wasteland is irradiated. A gas mask or hazmat helmet keeps it out; iodine pills
//     (injury_fusion:iodine_pills) block most of it for 5 minutes.
//  6. Horde zombies (the pack gives them deceasedcraft:entity/... loot tables) bite harder:
//     each hit has an extra chance to infect you.
//
// This is a server script: edit it, then run /reload in-game to apply changes.

(function () {

	// ---- Minecraft method calls ------------------------------------------------------------------
	// KubeJS translates Minecraft's internal method names (like m_7639_) into readable ones (getEntity),
	// but on this pack some translations are missing, and some names are hidden behind KubeJS's own
	// properties (level.dimension). MC(obj, 'name', args...) calls the readable name when it exists,
	// and otherwise tries Minecraft's internal names for that method, remembering which one worked.
	let MC_SRG = {
		cancel: ['m_6204_', 'm_231149_', 'm_87078_', 'm_86966_', 'm_213832_', 'm_18820_'],
		contains: ['m_128441_', 'm_128425_', 'm_240452_', 'm_82393_', 'm_82390_', 'm_204075_', 'm_36063_', 'm_245372_', 'm_12897_', 'm_203333_', 'm_257694_', 'm_12711_', 'm_12709_', 'm_260992_', 'm_184570_', 'm_186130_', 'm_186107_', 'm_144609_', 'm_144607_', 'm_110087_', 'm_156914_', 'm_18927_', 'm_175380_', 'm_274455_', 'm_11396_'],
		getActiveEffects: ['m_21220_'],
		getAmplifier: ['m_19564_'],
		getBoolean: ['m_128471_', 'm_46207_'],
		getDescriptionId: ['m_41778_', 'm_7705_', 'm_20675_', 'm_5524_', 'm_5671_', 'm_19576_', 'm_44704_', 'm_22087_', 'm_19481_', 'm_46331_', 'm_46274_'],
		getDirectEntity: ['m_7640_'],
		getDouble: ['m_128459_', 'm_128772_'],
		getDuration: ['m_19557_', 'm_132011_', 'm_7235_', 'm_19748_', 'm_264595_'],
		getEntity: ['m_6815_', 'm_8791_', 'm_81373_', 'm_7639_', 'm_8118_', 'm_90592_', 'm_82443_', 'm_61174_', 'm_246794_', 'm_132094_', 'm_132519_', 'm_132901_', 'm_132969_', 'm_133059_', 'm_133210_', 'm_134681_', 'm_91452_', 'm_156819_', 'm_156812_', 'm_15630_', 'm_147481_', 'm_193113_'],
		getFoodData: ['m_36324_'],
		getFoodLevel: ['m_38702_'],
		getGameProfile: ['m_36316_', 'm_134774_', 'm_92548_', 'm_269239_'],
		getGameTime: ['m_46467_', 'm_133358_', 'm_6793_'],
		getHealth: ['m_21223_', 'm_133247_'],
		getId: ['m_19879_', 'm_7060_', 'm_49956_', 'm_41393_', 'm_7447_', 'm_138327_', 'm_6423_', 'm_135015_', 'm_41060_', 'm_46392_', 'm_35965_', 'm_19459_', 'm_46328_', 'm_131496_', 'm_269462_', 'm_126656_', 'm_19028_', 'm_125897_', 'm_22209_', 'm_18860_', 'm_10446_', 'm_29247_', 'm_77981_', 'm_36446_', 'm_117963_', 'm_83633_', 'm_108943_', 'm_78187_', 'm_37781_', 'm_129582_', 'm_131524_', 'm_131624_', 'm_131685_', 'm_131854_', 'm_131975_', 'm_132219_', 'm_179025_', 'm_30985_', 'm_132825_', 'm_179715_', 'm_179732_', 'm_133192_', 'm_31405_', 'm_133430_', 'm_133545_', 'm_133795_', 'm_133901_', 'm_134102_', 'm_262504_', 'm_132492_', 'm_63755_', 'm_82221_', 'm_262452_', 'm_223681_', 'm_264516_', 'm_28820_', 'm_30869_', 'm_91618_', 'm_142980_', 'm_149242_', 'm_269016_', 'm_7295_', 'm_41236_', 'm_77999_', 'm_6445_', 'm_166618_', 'm_142016_', 'm_77787_', 'm_77877_', 'm_107011_', 'm_105150_', 'm_264249_'],
		getInt: ['m_128451_', 'm_128763_', 'm_142683_', 'm_46215_', 'm_14059_', 'm_17228_', 'm_17231_'],
		getLevelData: ['m_6106_', 'm_245503_'],
		getLong: ['m_128454_', 'm_216113_'],
		getLootTable: ['m_5743_', 'm_60589_', 'm_278676_', 'm_214142_'],
		getMaxHealth: ['m_21233_'],
		getName: ['m_7755_', 'm_122433_', 'm_49954_', 'm_7626_', 'm_122477_', 'm_61708_', 'm_6940_', 'm_20751_', 'm_12676_', 'm_83320_', 'm_157821_', 'm_41065_', 'm_46405_', 'm_5758_', 'm_87512_', 'm_5987_', 'm_21607_', 'm_37998_', 'm_43492_', 'm_64208_', 'm_81284_', 'm_126666_', 'm_22214_', 'm_18861_', 'm_18902_', 'm_18886_', 'm_38429_', 'm_6082_', 'm_113177_', 'm_45439_', 'm_85566_', 'm_229241_', 'm_156038_', 'm_266355_', 'm_224194_', 'm_36447_', 'm_84874_', 'm_83620_', 'm_164909_', 'm_210604_', 'm_175372_', 'm_134403_', 'm_134634_', 'm_134588_', 'm_133311_', 'm_90860_', 'm_133476_', 'm_59442_', 'm_176020_', 'm_7812_', 'm_132493_', 'm_15548_', 'm_173365_', 'm_7869_', 'm_87447_', 'm_105400_', 'm_108223_', 'm_120639_', 'm_130861_', 'm_227989_', 'm_91621_', 'm_92546_', 'm_97597_', 'm_229091_', 'm_86097_', 'm_165849_', 'm_149253_', 'm_47758_', 'm_48072_', 'm_41241_', 'm_85551_', 'm_85599_', 'm_267597_', 'm_237348_', 'm_237440_', 'm_61151_', 'm_87713_', 'm_102556_', 'm_77810_', 'm_77783_', 'm_193808_', 'm_146020_', 'm_167607_', 'm_121654_', 'm_130649_', 'm_15064_', 'm_6055_', 'm_67726_', 'm_86075_', 'm_126435_', 'm_126468_', 'm_119082_', 'm_37800_', 'm_127546_', 'm_129210_', 'm_172571_', 'm_173046_', 'm_110022_'],
		getServer: ['m_7654_', 'm_20194_', 'm_81377_', 'm_183377_', 'm_7873_', 'm_9722_'],
		getString: ['m_128461_', 'm_130668_', 'm_128778_', 'm_97040_', 'm_119968_'],
		isAlive: ['m_6084_', 'm_107276_'],
		isBlocking: ['m_21254_'],
		isCreative: ['m_7500_', 'm_46408_', 'm_257552_', 'm_9295_'],
		isDamageSourceBlocked: ['m_21275_'],
		isPlayer: ['m_230897_'],
		isShiftKeyDown: ['m_6144_', 'm_134360_'],
		isSpectator: ['m_5833_'],
		next: ['m_64707_', 'm_213766_', 'm_261203_', 'm_13972_'],
		overworld: ['m_129783_', 'm_255226_', 'm_246737_', 'm_226420_', 'm_255262_', 'm_194807_'],
		putBoolean: ['m_128379_'],
		putDouble: ['m_128347_'],
		putInt: ['m_128405_'],
		putLong: ['m_128356_'],
		putString: ['m_128359_'],
		remove: ['m_142687_', 'm_128473_', 'm_230421_', 'm_6201_', 'm_99648_', 'm_142751_', 'm_82259_', 'm_12715_', 'm_12713_', 'm_188355_', 'm_107274_', 'm_27079_', 'm_105440_', 'm_11286_', 'm_148175_', 'm_148168_', 'm_148160_', 'm_156822_', 'm_156912_', 'm_156897_', 'm_27279_', 'm_223634_', 'm_164681_', 'm_93514_', 'm_136302_', 'm_284320_', 'm_138433_', 'm_26226_', 'm_139335_', 'm_139339_', 'm_11393_', 'm_11386_'],
		setHealth: ['m_21153_'],
		shrink: ['m_41774_', 'm_44186_'],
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
	let CFG = {
		WOUND_GRACE_TICKS: 3600,         // 3 min to clean a new wound
		WOUND_INFECT_CHANCE: 0.6,        // chance an uncleaned wound gets infected
		SEPSIS_STAGE_TICKS: 6000,        // 5 min per wound-infection stage
		SEPSIS_DAMAGE_EVERY: 10,         // seconds between damage at stage III
		ANTIBIOTIC_COOLDOWN_TICKS: 2400, // 2 min between antibiotic doses
		STAGE_SECONDS: 400,              // one Hordes infection stage (ticksForEffectStage 8000 / 20)

		BLEED_LOSS: 0.5,                 // blood % lost per second while Bleeding
		SEVERE_BLEED_LOSS: 2,            // ... while Severe Bleeding
		BLOOD_REGEN: 0.1,                // % gained per second when not bleeding and fed
		REGEN_MIN_FOOD: 10,              // food level needed to make blood
		BLOOD_BAG: 40,
		SALINE: 15,
		DRAW: 25,                        // % taken by an empty blood bag
		DRAW_MIN: 60,                    // can't give blood below this
		SYRINGE_DRAW: 5,

		VACCINE_TICKS: 72000,            // 1 hour = 3 in-game days

		RAD_UPTAKE: 0.5,                 // dose per second in the wasteland without a mask (100 = max)
		RAD_DECAY: 0.1,                  // dose lost per second elsewhere
		IODINE_TICKS: 6000,              // iodine pills last 5 min
		IODINE_BLOCK: 0.75,              // ... and block 75% of uptake
		IODINE_REMOVE: 10,

		HORDE_BITE_CHANCE: 0.05,         // extra infection chance per horde zombie hit
		HORDE_LOOT_PREFIX: 'deceasedcraft:entity/',
		STATUS_EVERY: 4                  // seconds between action-bar status lines
	};

	let BLEEDING = ['apocalypsenow:bleeding', 'attributeslib:bleeding'];
	let SEVERE = ['apocalypsenow:severebleeding'];
	let HORDES_INFECTION = 'hordes:infected';
	let HORDES_IMMUNITY = 'hordes:immunity';
	let ROMAN = ['I', 'II', 'III', 'IV'];
	let MASKS = [
		'apocalypsenow:gasmask_helmet', 'apocalypsenow:pkm_4gasmask_helmet', 'apocalypsenow:pbf_hamstergasmask_helmet',
		'apocalypsenow:soldier_helmet', 'apocalypsenow:hazmat_suit_helmet'
	];
	let ANTIBIOTICS = ['apocalypsenow:antibiotics', 'apocalypsenow:homemadeantibiotics'];
	let DRESSINGS = ['apocalypsenow:cleanrags', 'apocalypsenow:bandage', 'apocalypsenow:rags'];
	let STITCH_KITS = ['apocalypsenow:suturekit', 'apocalypsenow:medicalkit'];

	// Per-player saved data keys. abxUntil, numbUntil and interactAt are shared with limbs.js.
	let K = {
		wound: 'if_wound',               // '' | dirty | clean | infected
		woundAt: 'if_wound_at',
		wasBleeding: 'if_was_bleeding',
		sepStage: 'if_sep_stage',
		sepAt: 'if_sep_at',
		blood: 'if_blood',
		bloodBand: 'if_blood_band',
		abxUntil: 'if_abx_until',
		numbUntil: 'if_numb_until',
		vaxUntil: 'if_vax_until',
		rad: 'if_rad',
		radBand: 'if_rad_band',
		iodineUntil: 'if_iodine_until',
		inWaste: 'if_in_waste',
		interactAt: 'if_interact_at'
	};

	// ---------- helpers ----------

	// Game clock. KubeJS on this pack does not expose Level.getGameTime() by name, so try the
	// readable name, then Minecraft's internal name (m_46467_), then level data, then real time.
	let timeWay = 0;
	function gameTicks(server) {
		let lvl = MC(server, 'overworld');
		let ways = [
			() => MC(lvl, 'getGameTime'),
			() => lvl.m_46467_(),
			() => MC(MC(lvl, 'getLevelData'), 'getGameTime'),
			() => Math.floor(Date.now() / 50)
		];
		for (let i = timeWay; i < ways.length; i++) {
			try {
				let v = Number(ways[i]());
				if (isFinite(v)) { if (i != timeWay) { timeWay = i; console.info("injury_fusion: game clock via method " + i); } return v; }
			} catch (e) { }
		}
		return Math.floor(Date.now() / 50);
	}
	function now(p) { return gameTicks(MC(p, 'getServer')); }

	// Hardcore Revival: while you're knocked down, its own timer decides whether you die, so wounds,
	// blood and radiation pause. Picked up with almost no blood, you get enough back to stay up.
	let DOWNED = 'if_downed';
	let REVIVE_MIN_BLOOD = 30;
	let HR = (function () {
		try { return Java.loadClass('net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI'); } catch (e) { return null; }
	})();
	function knockedOut(p) {
		if (HR == null) return false;
		try { return !!HR.isKnockedOut(p); } catch (e) { return false; }
	}
	function nameOf(p) { return String(MC(MC(p, 'getGameProfile'), 'getName')); }
	function run(p, cmd) { return MC(p, 'getServer').runCommandSilent(cmd); }

	function getFx(p, id) {
		let key = 'effect.' + id.replace(':', '.');
		try {
			let it = MC(p, 'getActiveEffects').iterator();
			while (it.hasNext()) {
				let e = MC(it, 'next');
				if (String(MC(e, 'getDescriptionId')) == key) return e;
			}
		} catch (err) { }
		return null;
	}
	function hasFx(p, id) { return getFx(p, id) != null; }
	function anyFx(p, ids) {
		for (let i = 0; i < ids.length; i++) if (hasFx(p, ids[i])) return true;
		return false;
	}
	function giveFx(p, id, seconds, amp) {
		run(p, 'effect give ' + nameOf(p) + ' ' + id + ' ' + seconds + ' ' + amp + ' true');
	}
	function clearFx(p, id) {
		if (hasFx(p, id)) run(p, 'effect clear ' + nameOf(p) + ' ' + id);
	}
	// Keep a short effect running while a condition lasts; it fades a few seconds after.
	function keepFx(p, id, amp) {
		let e = getFx(p, id);
		if (e == null || Number(MC(e, 'getAmplifier')) < amp || Number(MC(e, 'getDuration')) < 40) giveFx(p, id, 5, amp);
	}

	// Damage with our own death message; falls back to plain damage if the type didn't load.
	function hurt(p, amount, type) {
		let name = nameOf(p);
		if (!run(p, 'damage ' + name + ' ' + amount + ' injury_fusion:' + type)) run(p, 'damage ' + name + ' ' + amount + ' minecraft:generic');
	}
	function heal(p, amount) {
		let h = Number(MC(p, 'getHealth')) + amount;
		MC(p, 'setHealth', Math.max(1, Math.min(Number(MC(p, 'getMaxHealth')), h)));
	}

	function infectionStage(p) {
		let e = getFx(p, HORDES_INFECTION);
		return e == null ? -1 : Number(MC(e, 'getAmplifier'));
	}

	function getBlood(pd) { return MC(pd, 'contains', K.blood) ? Number(MC(pd, 'getDouble', K.blood)) : 100; }
	function setBlood(pd, b) { MC(pd, 'putDouble', K.blood, Math.max(0, Math.min(100, b))); }
	function addBlood(p, amount) { setBlood(p.persistentData, getBlood(p.persistentData) + amount); }

	function wound(pd) { return String(MC(pd, 'getString', K.wound)); }
	function clearWound(pd) {
		MC(pd, 'remove', K.wound); MC(pd, 'remove', K.woundAt); MC(pd, 'remove', K.sepStage); MC(pd, 'remove', K.sepAt);
	}

	function foodLevel(p) {
		try { return Number(MC(MC(p, 'getFoodData'), 'getFoodLevel')); } catch (e) { return 20; }
	}

	// ---------- 1. wounds and wound infection ----------

	function tickWound(p, pd, t, bleedingNow) {
		let was = MC(pd, 'getBoolean', K.wasBleeding);
		MC(pd, 'putBoolean', K.wasBleeding, bleedingNow);
		let w = wound(pd);

		if (bleedingNow && !was && w != 'infected') {
			if (w != 'dirty') MC(p, 'tell', '§cOpen wound. §7Stop the bleeding, then clean it with alcohol, clean rags or a bandage, or it may get infected.');
			MC(pd, 'putString', K.wound, 'dirty');
			MC(pd, 'putLong', K.woundAt, t);
			return;
		}
		if (w == 'dirty' || w == 'clean') {
			if (t - Number(MC(pd, 'getLong', K.woundAt)) < CFG.WOUND_GRACE_TICKS) return;
			if (w == 'dirty' && Math.random() < CFG.WOUND_INFECT_CHANCE) {
				MC(pd, 'putString', K.wound, 'infected');
				MC(pd, 'putInt', K.sepStage, 1);
				MC(pd, 'putLong', K.sepAt, t);
				MC(p, 'tell', '§6Your wound is red, swollen and hot: it\'s infected. §eTake antibiotics before it spreads.');
			} else {
				clearWound(pd);
				if (w == 'dirty') MC(p, 'tell', '§7Your wound is closing up. You were lucky it didn\'t get infected.');
			}
			return;
		}
		if (w != 'infected') return;

		let stage = Math.max(1, Number(MC(pd, 'getInt', K.sepStage)));
		if (stage < 3 && t - Number(MC(pd, 'getLong', K.sepAt)) >= CFG.SEPSIS_STAGE_TICKS) {
			stage++;
			MC(pd, 'putInt', K.sepStage, stage);
			MC(pd, 'putLong', K.sepAt, t);
			if (stage == 2) MC(p, 'tell', '§6The wound infection is spreading and you\'re running a fever. §eAntibiotics, now.');
			else MC(p, 'tell', '§4Blood poisoning. You\'re getting weaker by the minute, and you will die without antibiotics.');
		}
		if (stage == 1) {
			if (Math.random() < 1 / 30) giveFx(p, 'minecraft:hunger', 10, 0);
		} else if (stage == 2) {
			keepFx(p, 'minecraft:weakness', 0);
			if (Math.random() < 1 / 20) giveFx(p, 'minecraft:slowness', 8, 0);
			if (Math.random() < 1 / 40) giveFx(p, 'minecraft:nausea', 6, 0);
		} else {
			keepFx(p, 'minecraft:weakness', 1);
			keepFx(p, 'minecraft:slowness', 0);
			keepFx(p, 'minecraft:mining_fatigue', 0);
			if (Math.floor(t / 20) % CFG.SEPSIS_DAMAGE_EVERY == 0) hurt(p, 1, 'wound_infection');
		}
	}

	// Cleaning a dirty wound (alcohol, clean rags, bandage, suture kit, medical kit)
	function cleanWound(p, quiet) {
		let pd = p.persistentData;
		if (wound(pd) != 'dirty') return false;
		MC(pd, 'putString', K.wound, 'clean');
		if (!quiet) MC(p, 'tell', '§aThe wound is clean and dressed. It should heal without trouble.');
		return true;
	}

	// Antibiotics: cure a wound infection and push the zombie infection back a stage.
	// Returns 'used', 'cooldown' or 'none' (nothing to treat).
	function useAntibiotics(p) {
		let pd = p.persistentData;
		let t = now(p);
		let hordes = infectionStage(p);
		let infectedWound = wound(pd) == 'infected';
		if (hordes < 0 && !infectedWound) return 'none';
		if (t < Number(MC(pd, 'getLong', K.abxUntil))) return 'cooldown';
		MC(pd, 'putLong', K.abxUntil, t + CFG.ANTIBIOTIC_COOLDOWN_TICKS);

		if (infectedWound) {
			if (Number(MC(pd, 'getInt', K.sepStage)) >= 3) {
				MC(pd, 'putInt', K.sepStage, 1);
				MC(pd, 'putLong', K.sepAt, t);
				MC(p, 'tell', '§aThe antibiotics are fighting the blood poisoning. §eYou\'ll need one more dose to clear it.');
			} else {
				clearWound(pd);
				MC(p, 'tell', '§aThe antibiotics cleared the wound infection.');
			}
		}
		if (hordes >= 0) {
			let newStage = Math.max(0, hordes - 1);
			run(p, 'effect clear ' + nameOf(p) + ' ' + HORDES_INFECTION);
			giveFx(p, HORDES_INFECTION, CFG.STAGE_SECONDS, newStage);
			MC(p, 'tell', newStage < hordes
				? '§aThe antibiotics pushed the zombie infection back to stage ' + ROMAN[newStage] + '. They won\'t cure it: only a golden apple, or cutting out the bite early.'
				: '§aThe antibiotics slowed the zombie infection down. They won\'t cure it: only a golden apple, or cutting out the bite early.');
		}
		return 'used';
	}

	// ---------- 2. blood ----------

	function tickBlood(p, pd, t, bleeding, severe) {
		let b = getBlood(pd);
		if (severe) b -= CFG.SEVERE_BLEED_LOSS;
		else if (bleeding) b -= CFG.BLEED_LOSS;
		else if (b < 100 && foodLevel(p) >= CFG.REGEN_MIN_FOOD) b += CFG.BLOOD_REGEN;
		setBlood(pd, b);
		b = getBlood(pd);

		let band = b >= 70 ? 0 : b >= 50 ? 1 : b >= 30 ? 2 : b >= 15 ? 3 : 4;
		let prev = Number(MC(pd, 'getInt', K.bloodBand));
		if (band > prev) {
			if (band == 1) MC(p, 'tell', '§cYou\'ve lost a lot of blood. You feel lightheaded.');
			else if (band == 2) MC(p, 'tell', '§cYour vision keeps going dark. You need a blood bag or saline.');
			else if (band == 3) MC(p, 'tell', '§4You\'re about to pass out from blood loss.');
			else MC(p, 'tell', '§4You\'re bleeding out. Get a blood bag in you now.');
		}
		MC(pd, 'putInt', K.bloodBand, band);

		if (band >= 1) keepFx(p, 'minecraft:slowness', band >= 3 ? 1 : 0);
		if (band >= 2) {
			keepFx(p, 'minecraft:weakness', band >= 3 ? 1 : 0);
			if (Math.random() < 1 / 20) giveFx(p, 'minecraft:darkness', 3, 0);
		}
		if (band >= 3) {
			keepFx(p, 'minecraft:mining_fatigue', 0);
			if (Math.random() < 1 / 15) giveFx(p, 'minecraft:nausea', 5, 0);
		}
		if (band >= 4) {
			if (Math.random() < 1 / 5) giveFx(p, 'minecraft:blindness', 2, 0);
			if (Math.floor(t / 20) % 5 == 0) hurt(p, 1, 'blood_loss');
		}
		if (b <= 0) hurt(p, 1000, 'blood_loss');
	}

	// ---------- 4. vaccine ----------

	function vaccinate(p) {
		let pd = p.persistentData;
		let t = now(p);
		if (infectionStage(p) >= 0) {
			return 'Too late for a vaccine: it can\'t fight an infection that\'s already in the blood. That needs a cure.';
		}
		let left = Number(MC(pd, 'getLong', K.vaxUntil)) - t;
		if (left > CFG.VACCINE_TICKS / 2) return 'Already vaccinated (' + Math.ceil(left / 1200) + ' min left). A booster only works in the last half.';
		MC(pd, 'putLong', K.vaxUntil, t + CFG.VACCINE_TICKS);
		giveFx(p, HORDES_IMMUNITY, CFG.VACCINE_TICKS / 20, 0);
		MC(p, 'tell', '§aVaccinated. You\'re immune to the zombie infection for about an hour (3 in-game days).');
		return '';
	}

	function tickVaccine(p, pd, t) {
		if (!MC(pd, 'contains', K.vaxUntil)) return;
		let until = Number(MC(pd, 'getLong', K.vaxUntil));
		if (until > t) {
			let e = getFx(p, HORDES_IMMUNITY); // put it back if milk or anything else cleared it
			if (e == null || Number(MC(e, 'getDuration')) < 100) giveFx(p, HORDES_IMMUNITY, Math.ceil((until - t) / 20), 0);
		} else {
			MC(pd, 'remove', K.vaxUntil);
			MC(p, 'tell', '§eYour vaccine has worn off. You can catch the infection again.');
		}
	}

	// ---------- 5. radiation ----------

	function takeIodine(p) {
		let pd = p.persistentData;
		MC(pd, 'putLong', K.iodineUntil, now(p) + CFG.IODINE_TICKS);
		MC(pd, 'putDouble', K.rad, Math.max(0, Number(MC(pd, 'getDouble', K.rad)) - CFG.IODINE_REMOVE));
		MC(p, 'tell', '§aIodine pills taken. For 5 minutes your body soaks up much less radiation.');
	}

	function tickRadiation(p, pd, t) {
		let biome = '';
		try { biome = String(p.block.biomeId); } catch (e) { }
		let head = '';
		try { head = String(p.headArmorItem.id); } catch (e) { }
		let exposed = /wasteland/.test(biome) && MASKS.indexOf(head) < 0;
		let dose = Number(MC(pd, 'getDouble', K.rad));

		if (exposed) {
			let up = CFG.RAD_UPTAKE;
			if (t < Number(MC(pd, 'getLong', K.iodineUntil))) up *= 1 - CFG.IODINE_BLOCK;
			dose = Math.min(100, dose + up);
			if (!MC(pd, 'getBoolean', K.inWaste)) MC(p, 'tell', '§eThe air here is irradiated. §7Put on a gas mask or hazmat helmet. Iodine pills slow it down.');
			let name = nameOf(p);
			run(p, 'execute at ' + name + ' run playsound minecraft:block.note_block.hat player ' + name + ' ~ ~ ~ 0.35 ' + (1.6 + Math.random() * 0.4).toFixed(2));
		} else if (dose > 0) {
			dose = Math.max(0, dose - CFG.RAD_DECAY);
		}
		MC(pd, 'putBoolean', K.inWaste, exposed);
		if (dose <= 0 && !MC(pd, 'contains', K.rad)) return;
		MC(pd, 'putDouble', K.rad, dose);

		let band = dose >= 75 ? 3 : dose >= 50 ? 2 : dose >= 25 ? 1 : 0;
		let prev = Number(MC(pd, 'getInt', K.radBand));
		if (band > prev) {
			if (band == 1) MC(p, 'tell', '§eRadiation sickness: you feel queasy and tired.');
			else if (band == 2) MC(p, 'tell', '§6Radiation sickness is getting worse. Get out of the wasteland.');
			else MC(p, 'tell', '§4Severe radiation sickness. You\'re dying.');
		}
		MC(pd, 'putInt', K.radBand, band);

		if (band >= 1) {
			if (Math.random() < 1 / 20) giveFx(p, 'minecraft:hunger', 10, 0);
			if (Math.random() < 1 / 60) giveFx(p, 'minecraft:nausea', 6, 0);
		}
		if (band >= 2) keepFx(p, 'minecraft:weakness', band >= 3 ? 1 : 0);
		if (band >= 3) {
			keepFx(p, 'minecraft:slowness', 0);
			if (Math.floor(t / 20) % 10 == 0) hurt(p, 1, 'radiation');
		}
	}

	// ---------- status line ----------

	function status(p, pd, t, bleedingNow) {
		if (Math.floor(t / 20) % CFG.STATUS_EVERY != 0) return;
		let parts = [];
		let b = getBlood(pd);
		if (b < 95 || bleedingNow) parts.push((b < 50 ? '§4' : '§c') + 'Blood ' + Math.round(b) + '%');
		let w = wound(pd);
		if (w == 'dirty') parts.push('§eWound: dirty');
		else if (w == 'infected') parts.push('§6Wound infected (' + ROMAN[Math.max(0, Number(MC(pd, 'getInt', K.sepStage)) - 1)] + ')');
		let rad = Number(MC(pd, 'getDouble', K.rad));
		if (rad >= 1) parts.push('§aRadiation ' + Math.round(rad));
		if (parts.length) p.setStatusMessage(parts.join(' §8| '));
	}

	// ---------- events ----------


	// Cheap once-a-second gate: a counter bumped by the server tick, so players are not asked for the
	// game clock 20 times a second. Each script uses its own offset to spread the work over the second.
	let serverTicks = -1;
	try { ServerEvents.tick(function () { serverTicks++; }); } catch (e) { } // without it, the old clock check is used
	function secondTick(p, offset) { return serverTicks >= 0 ? serverTicks % 20 == offset : now(p) % 20 == 0; }

	PlayerEvents.tick(event => {
		let p = event.player;
		if (!secondTick(p, 13)) return; // once a second
		let t = now(p);
		if (!MC(p, 'isAlive') || MC(p, 'isSpectator')) return;
		let pd = p.persistentData;
		if (knockedOut(p)) { MC(pd, 'putBoolean', DOWNED, true); return; }
		if (MC(pd, 'getBoolean', DOWNED)) {
			MC(pd, 'remove', DOWNED);
			if (getBlood(pd) < REVIVE_MIN_BLOOD) {
				setBlood(pd, REVIVE_MIN_BLOOD);
				MC(p, 'tell', '§eYou\'re back on your feet, barely. §cYou\'ve lost a lot of blood: stop any bleeding and get a blood bag in you.');
			}
		}
		let bleeding = anyFx(p, BLEEDING);
		let severe = anyFx(p, SEVERE);

		tickWound(p, pd, t, bleeding || severe);
		tickBlood(p, pd, t, bleeding, severe);
		tickVaccine(p, pd, t);
		tickRadiation(p, pd, t);
		status(p, pd, t, bleeding || severe);
	});

	function refusesDressing(m, p, id) {
		let guts = global.injuryFusionGuts;
		if (!guts || DRESSINGS.indexOf(id) < 0 || !guts.isGutted(p)) return false;
		guts.treat(p, id, m);
		return true;
	}

	// Using items on yourself
	ItemEvents.rightClicked(event => {
		let p = event.player;
		let id = String(event.item.id);
		let pd = p.persistentData;
		let t = now(p);

		// Just used this item on another player: don't also use it on yourself.
		if (MC(pd, 'contains', K.interactAt) && t - Number(MC(pd, 'getLong', K.interactAt)) <= 1) {
			MC(pd, 'remove', K.interactAt);
			MC(event, 'cancel');
		}

		if (ANTIBIOTICS.indexOf(id) >= 0) {
			let r = useAntibiotics(p);
			if (r == 'none') return; // nothing to treat: leave the item's normal behaviour alone
			if (r == 'cooldown') p.setStatusMessage('§7Too soon for another dose. Wait a bit.');
			else if (!MC(p, 'isCreative')) MC(event.item, 'shrink', 1);
			MC(event, 'cancel'); // must be last: it ends the handler
		}

		if (id == 'apocalypsenow:alcohol') {
			let w = wound(pd);
			if (w == 'dirty') {
				cleanWound(p, true);
				if (!MC(p, 'isCreative')) MC(event.item, 'shrink', 1);
				heal(p, -1);
				MC(p, 'tell', '§eYou pour alcohol on the wound. It burns like hell, but it\'s clean now.');
				MC(event, 'cancel');
			}
			if (w == 'infected') MC(p, 'tell', '§7It\'s already infected. Cleaning it won\'t help now: you need antibiotics.');
			return;
		}

		if (refusesDressing(p, p, id)) return MC(event, 'cancel');
		if (STITCH_KITS.indexOf(id) >= 0) {
			if (global.injuryFusionGuts) global.injuryFusionGuts.treat(p, id, p);
			cleanWound(p, false);
			return;
		}
		if (id == 'apocalypsenow:bandage' || id == 'apocalypsenow:cleanrags') {
			if (anyFx(p, BLEEDING) || anyFx(p, SEVERE)) cleanWound(p, false);
			return;
		}
		if (id == 'apocalypsenow:rags') {
			if (wound(pd) == 'dirty' && anyFx(p, BLEEDING)) MC(p, 'tell', '§7The rags will stop the bleeding, but they\'re dirty. Clean the wound with alcohol or it may get infected.');
			return;
		}

		if (id == 'apocalypsenow:bloodbag') {
			addBlood(p, CFG.BLOOD_BAG);
			MC(p, 'tell', '§aBlood transfusion: blood back up to ' + Math.round(getBlood(pd)) + '%.');
			return; // Apocalypse Now still heals you and uses up the bag
		}
		if (id == 'apocalypsenow:saline') {
			addBlood(p, CFG.SALINE);
			MC(p, 'tell', '§aSaline drip: blood volume up to ' + Math.round(getBlood(pd)) + '%.');
			return;
		}
		if (id == 'apocalypsenow:emptybloodbag') {
			if (getBlood(pd) < CFG.DRAW_MIN) {
				MC(p, 'tell', '§cYou\'ve lost too much blood to give any more.');
				MC(event, 'cancel');
			}
			addBlood(p, -CFG.DRAW);
			return; // Apocalypse Now fills the bag
		}
		if (id == 'apocalypsenow:syringe') {
			addBlood(p, -CFG.SYRINGE_DRAW);
			return;
		}

		if (id == 'injury_fusion:vaccine') {
			let msg = vaccinate(p);
			if (msg) MC(p, 'tell', '§7' + msg);
			else if (!MC(p, 'isCreative')) MC(event.item, 'shrink', 1);
			MC(event, 'cancel');
		}
		if (id == 'injury_fusion:iodine_pills') {
			takeIodine(p);
			if (!MC(p, 'isCreative')) MC(event.item, 'shrink', 1);
			MC(event, 'cancel');
		}
	});

	// ---------- 3. using items on another player ----------

	function told(medic, patient, toMedic, toPatient) {
		if (toMedic) MC(medic, 'tell', toMedic);
		if (toPatient) MC(patient, 'tell', toPatient);
	}

	// Each handler returns true (used: item is consumed), false (refused, with a message) or null (not handled).
	let ON_OTHERS = {
		'apocalypsenow:bandage': (m, p) => dressWound(m, p, 4, 'apocalypsenow:bandaged', true, 'bandaged'),
		'apocalypsenow:cleanrags': (m, p) => dressWound(m, p, 3, 'apocalypsenow:bandagedd', true, 'dressed'),
		'apocalypsenow:rags': (m, p) => dressWound(m, p, -1, 'apocalypsenow:bandagedd', false, 'tied rags around'),
		'apocalypsenow:suturekit': (m, p) => {
			if (global.injuryFusionGuts) global.injuryFusionGuts.treat(p, 'apocalypsenow:suturekit', m);
			heal(p, 20);
			giveFx(p, 'minecraft:regeneration', 6, 1);
			['apocalypsenow:bleeding', 'apocalypsenow:severebleeding', 'apocalypsenow:scratch'].forEach(id => clearFx(p, id));
			cleanWound(p, true);
			told(m, p, '§aYou stitched up ' + nameOf(p) + '.', '§a' + nameOf(m) + ' stitched up your wounds.');
			return true;
		},
		'apocalypsenow:medicalkit': (m, p) => {
			if (global.injuryFusionGuts) global.injuryFusionGuts.treat(p, 'apocalypsenow:medicalkit', m);
			heal(p, 8);
			giveFx(p, 'minecraft:regeneration', 15, 1);
			['apocalypsenow:bleeding', 'apocalypsenow:severebleeding', 'apocalypsenow:scratch'].forEach(id => clearFx(p, id));
			giveFx(p, 'apocalypsenow:bandaged', 15, 1);
			cleanWound(p, true);
			told(m, p, '§aYou patched up ' + nameOf(p) + ' with a medical kit.', '§a' + nameOf(m) + ' patched you up with a medical kit.');
			return true;
		},
		'apocalypsenow:splint': (m, p) => {
			if (!hasFx(p, 'apocalypsenow:brokenleg')) { MC(m, 'tell', '§7' + nameOf(p) + '\'s leg isn\'t broken.'); return false; }
			clearFx(p, 'apocalypsenow:brokenleg');
			giveFx(p, 'apocalypsenow:splintedleg', 6, 1);
			told(m, p, '§aYou set ' + nameOf(p) + '\'s broken leg in a splint.', '§a' + nameOf(m) + ' set your broken leg in a splint.');
			return true;
		},
		'apocalypsenow:pain_killers': (m, p) => {
			heal(p, 3);
			giveFx(p, 'apocalypsenow:painkillerseffect', 40, 1);
			clearFx(p, 'apocalypsenow:pain');
			told(m, p, '§aYou gave ' + nameOf(p) + ' painkillers.', '§a' + nameOf(m) + ' gave you painkillers.');
			return true;
		},
		'apocalypsenow:morphine': (m, p) => {
			giveFx(p, 'minecraft:resistance', 35, 3);
			clearFx(p, 'apocalypsenow:pain');
			MC(p.persistentData, 'putLong', K.numbUntil, now(p) + 3600);
			told(m, p, '§aYou gave ' + nameOf(p) + ' a shot of morphine.', '§a' + nameOf(m) + ' gave you a shot of morphine. You can\'t feel much now.');
			return true;
		},
		'apocalypsenow:alcohol': (m, p) => {
			if (!cleanWound(p, true)) { MC(m, 'tell', '§7' + nameOf(p) + ' has no fresh wound to clean.'); return false; }
			told(m, p, '§aYou cleaned ' + nameOf(p) + '\'s wound with alcohol.', '§e' + nameOf(m) + ' poured alcohol on your wound. It burns, but it\'s clean now.');
			return true;
		},
		'apocalypsenow:antibiotics': (m, p) => giveAntibioticsTo(m, p),
		'apocalypsenow:homemadeantibiotics': (m, p) => giveAntibioticsTo(m, p),
		'apocalypsenow:bloodbag': (m, p) => {
			addBlood(p, CFG.BLOOD_BAG);
			heal(p, 15);
			told(m, p, '§aYou gave ' + nameOf(p) + ' a blood transfusion.', '§a' + nameOf(m) + ' gave you a blood transfusion. Blood: ' + Math.round(getBlood(p.persistentData)) + '%.');
			return true;
		},
		'apocalypsenow:saline': (m, p) => {
			addBlood(p, CFG.SALINE);
			told(m, p, '§aYou hooked ' + nameOf(p) + ' up to a saline drip.', '§a' + nameOf(m) + ' gave you a saline drip. Blood: ' + Math.round(getBlood(p.persistentData)) + '%.');
			return true;
		},
		'apocalypsenow:emptybloodbag': (m, p) => {
			if (!MC(p, 'isShiftKeyDown')) {
				told(m, p, '§7' + nameOf(p) + ' has to crouch to let you draw their blood.', '§e' + nameOf(m) + ' wants to draw some of your blood. §7Crouch if you agree.');
				return false;
			}
			if (getBlood(p.persistentData) < CFG.DRAW_MIN || Number(MC(p, 'getHealth')) <= 4) {
				MC(m, 'tell', '§c' + nameOf(p) + ' is too weak to give blood.');
				return false;
			}
			addBlood(p, -CFG.DRAW);
			heal(p, -2);
			m.give(Item.of('apocalypsenow:bloodbag'));
			told(m, p, '§aYou drew a bag of blood from ' + nameOf(p) + '.', '§e' + nameOf(m) + ' drew a bag of your blood. Blood: ' + Math.round(getBlood(p.persistentData)) + '%.');
			return true;
		},
		'injury_fusion:vaccine': (m, p) => {
			let msg = vaccinate(p);
			if (msg) { MC(m, 'tell', '§7' + nameOf(p) + ': ' + msg); return false; }
			MC(m, 'tell', '§aYou vaccinated ' + nameOf(p) + '.');
			return true;
		},
		'injury_fusion:iodine_pills': (m, p) => {
			takeIodine(p);
			MC(m, 'tell', '§aYou gave ' + nameOf(p) + ' iodine pills.');
			return true;
		}
	};

	function dressWound(m, p, healAmount, dressedFx, cleans, verb) {
		let bleeding = hasFx(p, 'apocalypsenow:bleeding');
		let severe = hasFx(p, 'apocalypsenow:severebleeding');
		let scratch = hasFx(p, 'apocalypsenow:scratch');
		if (!bleeding && !severe && !scratch) { MC(m, 'tell', '§7' + nameOf(p) + ' isn\'t bleeding.'); return false; }
		if (severe && !cleans) { MC(m, 'tell', '§7Rags won\'t hold a wound that bad. Use a bandage or a suture kit.'); return false; }
		heal(p, healAmount);
		['apocalypsenow:bleeding', 'apocalypsenow:severebleeding', 'apocalypsenow:scratch'].forEach(id => clearFx(p, id));
		giveFx(p, dressedFx, 45, 1);
		if (cleans) cleanWound(p, true);
		told(m, p, '§aYou ' + verb + ' ' + nameOf(p) + '\'s wound.', '§a' + nameOf(m) + ' ' + verb + ' your wound.'
			+ (cleans ? '' : ' §7The rags are dirty: clean it with alcohol.'));
		return true;
	}

	function giveAntibioticsTo(m, p) {
		let r = useAntibiotics(p);
		if (r == 'none') { MC(m, 'tell', '§7' + nameOf(p) + ' doesn\'t have an infection.'); return false; }
		if (r == 'cooldown') { MC(m, 'tell', '§7Too soon for another dose for ' + nameOf(p) + '. Wait a bit.'); return false; }
		MC(m, 'tell', '§aYou gave ' + nameOf(p) + ' antibiotics.');
		return true;
	}

	ItemEvents.entityInteracted(event => {
		let m = event.player;
		let p = event.target;
		if (p == null || !MC(p, 'isPlayer') || MC(p, 'getId') == MC(m, 'getId')) return;
		let id = String(event.item.id);
		let handler = ON_OTHERS[id];
		if (!handler) return;
		let used = !refusesDressing(m, p, id) && handler(m, p);
		MC(m.persistentData, 'putLong', K.interactAt, now(m)); // stops the same click also using it on yourself
		if (used && !MC(m, 'isCreative')) MC(event.item, 'shrink', 1);
		MC(event, 'cancel'); // must be last
	});

	// ---------- 6. horde zombies bite harder ----------

	function isHordeMob(e) {
		try { return String(MC(e, 'getLootTable')).indexOf(CFG.HORDE_LOOT_PREFIX) == 0; } catch (err) { }
		try { return String(MC(e.nbt, 'getString', 'DeathLootTable')).indexOf(CFG.HORDE_LOOT_PREFIX) == 0; } catch (err) { }
		return false;
	}

	EntityEvents.hurt(event => {
		let p = event.entity;
		if (!MC(p, 'isPlayer') || MC(p, 'isCreative') || MC(p, 'isSpectator') || knockedOut(p)) return;
		if (MC(p, 'isDamageSourceBlocked', event.source) || Number(p.invulnerableTime) > 10) return;
		let src = event.source;
		let attacker = MC(src, 'getEntity');
		let direct = MC(src, 'getDirectEntity');
		if (attacker == null || direct == null || MC(attacker, 'getId') != MC(direct, 'getId')) return; // melee only
		if (Math.random() >= CFG.HORDE_BITE_CHANCE) return;
		if (!isHordeMob(attacker)) return;
		if (infectionStage(p) >= 0 || hasFx(p, HORDES_IMMUNITY)) return;
		giveFx(p, HORDES_INFECTION, CFG.STAGE_SECONDS, 0);
	});

	// ---------- fresh start after death ----------
	// Blood, wounds and radiation reset. A vaccine that hasn't worn off yet still counts.
	PlayerEvents.respawned(event => {
		let pd = event.player.persistentData;
		[K.wound, K.woundAt, K.wasBleeding, K.sepStage, K.sepAt, K.blood, K.bloodBand,
			K.rad, K.radBand, K.iodineUntil, K.inWaste, K.interactAt, DOWNED].forEach(k => MC(pd, 'remove', k));
	});
})();
