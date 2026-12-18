// priority: 0
// Injury Fusion: ties Cripple Player (limb loss + prosthetics) into
// Apocalypse Now (bleeding, pain, broken legs) and Hordes (the infection).
//
//  1. Losing a limb makes you bleed and hurt.
//  2. No broken leg / splint effects once both legs are gone.
//  3. Saw (apocalypsenow:saw): right-click picks a limb, sneak + right-click twice cuts it off.
//     Morphine or painkillers first = less damage and no pain.
//     On another player: right-click them to pick their limb, sneak + right-click twice to cut.
//     They have to be crouching, to show they agree.
//  4. Infection (Hordes "Infection" effect, stages I-IV):
//     - you're told where you were bitten
//     - sawing off the bitten limb at stage I or II cures it
//     - stage messages, coughing fits at III, weakness at IV
//     - antibiotics push it back one stage (handled in medical.js); only a golden apple cures it
//     - dying infected turns you into a zombie carrying your items (Hordes config)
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
	let CFG = {
		SAW: 'apocalypsenow:saw',
		CONFIRM_TICKS: 100,              // 5 s to confirm a cut
		NUMB_TICKS: 3600,                // morphine numbs you for 3 min
		CUT_DAMAGE: 8,                   // health lost sawing without painkillers (never kills you by itself)
		CUT_DAMAGE_NUMB: 2,              // health lost with painkillers or morphine
		SAW_WEAR: 25,                    // saw durability used per cut
		MAX_CUT_STAGE: 1,                // sawing off the bitten limb cures stage I (0) and II (1)
		STAGE_SECONDS: 400,              // length of one Hordes infection stage (ticksForEffectStage 8000 / 20)
		ANTIBIOTIC_COOLDOWN_TICKS: 2400, // 2 min between antibiotic doses
		COUGH_CHANCE: 1 / 30,            // per second, at stage III and IV
		BITE_WINDOW_TICKS: 12000,        // only for Apocalypse Now bites, which are off in this pack
		KNOCKOUT_LIMB_CHANCE: 0.08,      // Cripple Player's own chance (baseTriggerChance) of a lethal hit costing a limb
		KNOCKOUT_HIT_TICKS: 40           // the zombie hit has to be this recent to count as what knocked you down
	};

	let LIMBS = [
		{ part: 'left_arm', label: 'left arm', getter: 'cripple_player$isLeftArmDisabled', nbt: 'LeftArmDisabled', arm: 'LEFT' },
		{ part: 'right_arm', label: 'right arm', getter: 'cripple_player$isRightArmDisabled', nbt: 'RightArmDisabled', arm: 'RIGHT' },
		{ part: 'left_leg', label: 'left leg', getter: 'cripple_player$isLeftLegDisabled', nbt: 'LeftLegDisabled', arm: null },
		{ part: 'right_leg', label: 'right leg', getter: 'cripple_player$isRightLegDisabled', nbt: 'RightLegDisabled', arm: null }
	];

	// Where a zombie bite lands. Torso bites can't be cut off.
	let BITE_SPOTS = [['left_arm', 25], ['right_arm', 25], ['left_leg', 20], ['right_leg', 20], ['torso', 10]];

	let HORDES_INFECTION = 'hordes:infected';
	let INFECTION_EFFECTS = [
		HORDES_INFECTION,
		// Apocalypse Now's own infection chain (switched off in its config; handled anyway in case it's turned on)
		'apocalypsenow:bite', 'apocalypsenow:scratch', 'apocalypsenow:infection',
		'apocalypsenow:posinfectioneffect', 'apocalypsenow:zombification'
	];
	let LEG_INJURY_EFFECTS = ['apocalypsenow:brokenleg', 'apocalypsenow:posbrokenleg', 'apocalypsenow:splintedleg'];
	let PAINKILLER_EFFECTS = ['apocalypsenow:painkillerseffect', 'legendarysurvivaloverhaul:painkiller'];
	let MORPHINE_ITEMS = ['apocalypsenow:morphine', 'apocalypsenow:morphinepot', 'legendarysurvivaloverhaul:morphine'];
	let ANTIBIOTIC_ITEMS = ['apocalypsenow:antibiotics', 'apocalypsenow:homemadeantibiotics'];
	let ROMAN = ['I', 'II', 'III', 'IV'];

	// Per-player saved data keys
	let K = {
		prev: 'if_prev_limbs',
		target: 'if_saw_target',
		confirmPart: 'if_saw_confirm_part',
		confirmUntil: 'if_saw_confirm_until',
		numbUntil: 'if_numb_until',
		lastHit: 'if_last_hit',
		lastHitAt: 'if_last_hit_at',
		bite: 'if_bite_limb',
		biteAt: 'if_bite_at',
		stage: 'if_inf_stage',
		abxUntil: 'if_abx_until',
		interactAt: 'if_interact_at',          // shared with medical.js
		koSeen: 'if_ko_seen',                  // knocked down (Hardcore Revival), already handled
		patient: 'if_saw_patient',             // sawing someone else: whose limb
		patientTarget: 'if_saw_patient_target',
		patientConfirm: 'if_saw_patient_confirm',
		patientConfirmUntil: 'if_saw_patient_confirm_until'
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

	// Hardcore Revival catches a lethal hit before Cripple Player's own "lose a limb instead of dying" roll,
	// so that roll is done here instead, when a zombie knocks you down.
	let HR = (function () {
		try { return Java.loadClass('net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI'); } catch (e) { return null; }
	})();
	function knockedOut(p) {
		if (HR == null) return false;
		try { return !!HR.isKnockedOut(p); } catch (e) { return false; }
	}
	function nameOf(p) { return String(MC(MC(p, 'getGameProfile'), 'getName')); }
	function run(p, cmd) { return MC(p, 'getServer').runCommandSilent(cmd); }

	function limbGone(p, limb) {
		try {
			if (typeof p[limb.getter] === 'function') return !!p[limb.getter]();
		} catch (e) { }
		try { // fallback: read Cripple Player's saved data
			let nbt = p.nbt;
			if (MC(nbt, 'contains', limb.nbt)) return MC(nbt, 'getBoolean', limb.nbt);
			if (MC(nbt, 'contains', 'cripple_player')) return MC(MC(nbt, 'getCompound', 'cripple_player'), 'getBoolean', limb.nbt);
		} catch (e) { }
		return false;
	}

	// "0110" style string: one char per LIMBS entry, '1' = missing
	function limbState(p) {
		let s = '';
		for (let i = 0; i < LIMBS.length; i++) s += limbGone(p, LIMBS[i]) ? '1' : '0';
		return s;
	}

	function limbIndex(part) {
		for (let i = 0; i < LIMBS.length; i++) if (LIMBS[i].part == part) return i;
		return -1;
	}

	function spotLabel(part) {
		let i = limbIndex(part);
		return i >= 0 ? LIMBS[i].label : 'torso';
	}

	// Finds an active effect by translation key (effect.<mod>.<name>), so it works for any
	// mod's effect without needing KubeJS to convert the id.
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
	function giveFx(p, id, seconds, amp) {
		run(p, 'effect give ' + nameOf(p) + ' ' + id + ' ' + seconds + ' ' + amp + ' true');
	}
	function clearFx(p, id) {
		if (hasFx(p, id)) run(p, 'effect clear ' + nameOf(p) + ' ' + id);
	}

	// Hordes infection stage: 0 = I ... 3 = IV, -1 = not infected
	function infectionStage(p) {
		let e = getFx(p, HORDES_INFECTION);
		return e == null ? -1 : Number(MC(e, 'getAmplifier'));
	}

	function isNumb(p) {
		for (let i = 0; i < PAINKILLER_EFFECTS.length; i++) if (hasFx(p, PAINKILLER_EFFECTS[i])) return true;
		return now(p) < Number(MC(p.persistentData, 'getLong', K.numbUntil));
	}

	function isInfected(p) {
		for (let i = 0; i < INFECTION_EFFECTS.length; i++) if (hasFx(p, INFECTION_EFFECTS[i])) return true;
		return false;
	}

	// Can the infection still be cut out with the bitten limb?
	function canCutOut(p) {
		let stage = infectionStage(p);
		if (stage >= 0) return stage <= CFG.MAX_CUT_STAGE;
		return now(p) - Number(MC(p.persistentData, 'getLong', K.biteAt)) <= CFG.BITE_WINDOW_TICKS;
	}

	function isUndead(e) {
		try { if (MC(e, 'isInvertedHealAndHarm')) return true; } catch (err) { }
		return /zombie|undead|infected|walker|rotten/.test(String(e.type));
	}

	// Pick where a bite lands, skipping limbs that are already gone
	function rollBiteSpot(p) {
		let state = limbState(p);
		let options = [];
		let total = 0;
		for (let i = 0; i < BITE_SPOTS.length; i++) {
			let idx = limbIndex(BITE_SPOTS[i][0]);
			if (idx >= 0 && state.charAt(idx) == '1') continue;
			options.push(BITE_SPOTS[i]);
			total += BITE_SPOTS[i][1];
		}
		let r = Math.random() * total;
		for (let i = 0; i < options.length; i++) {
			r -= options[i][1];
			if (r < 0) return options[i][0];
		}
		return 'torso';
	}

	function clearInfectionData(pd) {
		MC(pd, 'remove', K.bite);
		MC(pd, 'remove', K.biteAt);
		MC(pd, 'remove', K.stage);
	}

	// Losing the bitten limb (by saw or in a fight) stops the infection, if it's early enough
	function checkBiteCure(p, part) {
		let pd = p.persistentData;
		if (!MC(pd, 'contains', K.bite)) return;
		let bite = String(MC(pd, 'getString', K.bite));
		if (bite != part) {
			MC(p, 'tell', '§7The bite was on your ' + spotLabel(bite) + ', so this won\'t stop the infection.');
			return;
		}
		if (!canCutOut(p)) {
			MC(p, 'tell', '§7Too late. The infection had already spread past it.');
			return;
		}
		for (let i = 0; i < INFECTION_EFFECTS.length; i++) clearFx(p, INFECTION_EFFECTS[i]);
		clearInfectionData(pd);
		MC(p, 'tell', '§aThe infection went with the limb. It won\'t spread now.');
	}

	// Limb lost to Cripple Player's own damage (fatal hits, explosions)
	function onLimbLost(p, limb) {
		// Cripple Player leaves you at 1 HP, so regular bleeding: severe would just kill you.
		giveFx(p, 'apocalypsenow:bleeding', 30, 0);
		if (!isNumb(p)) giveFx(p, 'apocalypsenow:pain', 60, 0);
		MC(p, 'tell', '§4You lost your ' + limb.label + '! §cYou\'re bleeding. Bandage it, then fit a prosthesis.');
		checkBiteCure(p, limb.part);
	}

	// p = whose limb, user = who holds the saw (the same player when sawing your own)
	function cutLimb(p, limb, user, hand) {
		let name = nameOf(p);
		run(p, 'cripple ' + name + ' ' + limb.part + ' true');
		if (!limbGone(p, limb)) {
			MC(user, 'tell', '§cThe saw didn\'t work: Cripple Player rejected the command. Check logs/kubejs/server.log.');
			console.warn('[injury_fusion] /cripple failed for ' + name + ' ' + limb.part);
			return;
		}
		MC(p.persistentData, 'putString', K.prev, limbState(p)); // so the tick check doesn't treat it as a second loss

		let numb = isNumb(p);
		let dmg = Math.min(numb ? CFG.CUT_DAMAGE_NUMB : CFG.CUT_DAMAGE, Math.max(0, MC(p, 'getHealth') - 1));
		if (dmg > 0) MC(p, 'setHealth', MC(p, 'getHealth') - dmg);

		giveFx(p, 'apocalypsenow:severebleeding', 30, 0);
		if (!numb) {
			giveFx(p, 'apocalypsenow:pain', 120, 0);
			giveFx(p, 'minecraft:nausea', 10, 0);
		}
		run(p, 'execute at ' + name + ' run playsound minecraft:item.axe.strip player @a ~ ~ ~ 1 0.6');
		run(p, 'execute at ' + name + ' run playsound minecraft:entity.player.hurt player @a ~ ~ ~ 1 0.8');
		user.damageEquipment(Java.loadClass('net.minecraft.world.entity.EquipmentSlot')[hand == 'MAIN_HAND' ? 'MAINHAND' : 'OFFHAND'], CFG.SAW_WEAR);

		if (MC(user, 'getId') == MC(p, 'getId')) {
			MC(p, 'tell', '§4You sawed off your ' + limb.label + '. §cYou\'re bleeding badly: use a suture kit or bandages, fast.');
		} else {
			MC(p, 'tell', '§4' + nameOf(user) + ' sawed off your ' + limb.label + '. §cYou\'re bleeding badly: you need a suture kit or bandages, fast.');
			MC(user, 'tell', '§7You sawed off ' + name + '\'s ' + limb.label + '. §cStop the bleeding: right-click them with a suture kit or bandage.');
		}
		checkBiteCure(p, limb.part);
	}

	function stageMessage(p, stage, bite) {
		let canSaw = bite != '' && bite != 'torso';
		if (stage == 1) {
			MC(p, 'tell', '§6Infection II: you\'re running a fever. The infection is spreading.'
				+ (canSaw ? ' §eLast chance to saw off your ' + spotLabel(bite) + '.' : ''));
		} else if (stage == 2) {
			MC(p, 'tell', '§cInfection III: it\'s in your blood now.'
				+ (canSaw ? ' Cutting off your ' + spotLabel(bite) + ' won\'t help anymore.' : '')
				+ ' Only a golden apple can cure it. Antibiotics can buy time.');
		} else if (stage >= 3) {
			MC(p, 'tell', '§4Infection IV: you\'re turning. Without a cure you will die and come back as one of them.');
		}
	}

	// ---------- events ----------

	// Remember where the last zombie hit landed, so a bite has a location
	EntityEvents.hurt(event => {
		let p = event.entity;
		if (!MC(p, 'isPlayer')) return;
		let src = event.source;
		let attacker = MC(src, 'getEntity');
		let direct = MC(src, 'getDirectEntity');
		if (attacker == null || direct == null || MC(attacker, 'getId') != MC(direct, 'getId')) return; // melee only
		if (!isUndead(attacker)) return;
		MC(p.persistentData, 'putString', K.lastHit, rollBiteSpot(p));
		MC(p.persistentData, 'putLong', K.lastHitAt, now(p));
	});


	// Cheap once-a-second gate: a counter bumped by the server tick, so players are not asked for the
	// game clock 20 times a second. Each script uses its own offset to spread the work over the second.
	let serverTicks = -1;
	try { ServerEvents.tick(function () { serverTicks++; }); } catch (e) { } // without it, the old clock check is used
	function secondTick(p, offset) { return serverTicks >= 0 ? serverTicks % 20 == offset : now(p) % 20 == 0; }

	PlayerEvents.tick(event => {
		let p = event.player;
		if (!secondTick(p, 8)) return; // once a second
		let t = now(p);
		let pd = p.persistentData;
		let state = limbState(p);

		// 1. Limb lost since last check -> bleeding + pain
		if (!MC(pd, 'contains', K.prev)) {
			MC(pd, 'putString', K.prev, state);
		} else {
			let prev = String(MC(pd, 'getString', K.prev));
			if (prev != state) {
				for (let i = 0; i < LIMBS.length; i++) {
					if (state.charAt(i) == '1' && prev.charAt(i) != '1') onLimbLost(p, LIMBS[i]);
				}
				MC(pd, 'putString', K.prev, state);
			}
		}

		// 1b. Knocked down by a zombie: sometimes it takes the limb it got hold of
		if (knockedOut(p)) {
			if (!MC(pd, 'getBoolean', K.koSeen)) {
				MC(pd, 'putBoolean', K.koSeen, true);
				let idx = limbIndex(String(MC(pd, 'getString', K.lastHit)));
				let fresh = MC(pd, 'contains', K.lastHitAt) && t - Number(MC(pd, 'getLong', K.lastHitAt)) <= CFG.KNOCKOUT_HIT_TICKS;
				if (fresh && idx >= 0 && state.charAt(idx) != '1' && Math.random() < CFG.KNOCKOUT_LIMB_CHANCE) {
					run(p, 'cripple ' + nameOf(p) + ' ' + LIMBS[idx].part + ' true'); // bleeding and pain follow on the next check
				}
			}
		} else if (MC(pd, 'getBoolean', K.koSeen)) {
			MC(pd, 'remove', K.koSeen);
		}

		// 2. No broken leg once both legs are gone (prosthetics don't break like bone)
		if (state.charAt(2) == '1' && state.charAt(3) == '1') {
			for (let i = 0; i < LEG_INJURY_EFFECTS.length; i++) clearFx(p, LEG_INJURY_EFFECTS[i]);
		}

		// 3. Infection
		if (!isInfected(p)) {
			if (MC(pd, 'contains', K.bite) || MC(pd, 'contains', K.stage)) clearInfectionData(pd); // cured, or never infected
			return;
		}

		// 3a. New infection: decide where the bite is
		if (!MC(pd, 'contains', K.bite)) {
			let recentHit = MC(pd, 'contains', K.lastHit) && t - Number(MC(pd, 'getLong', K.lastHitAt)) < 600;
			let spot = recentHit ? String(MC(pd, 'getString', K.lastHit)) : rollBiteSpot(p);
			let idx = limbIndex(spot);
			if (idx >= 0 && state.charAt(idx) == '1') spot = rollBiteSpot(p); // that limb is already gone
			MC(pd, 'putString', K.bite, spot);
			MC(pd, 'putLong', K.biteAt, t);
			if (spot == 'torso') {
				MC(p, 'tell', '§cYou\'ve been bitten on the torso and the wound is infected. You can\'t cut that off: find a golden apple, and use antibiotics to buy time.');
			} else {
				MC(p, 'tell', '§cYou\'ve been bitten on your ' + spotLabel(spot) + ' and the wound is infected. §eSaw it off before the infection reaches stage III, or find a golden apple.');
			}
		}

		// 3b. Stage changes and symptoms (Hordes infection only)
		let stage = infectionStage(p);
		if (stage >= 0) {
			let last = MC(pd, 'contains', K.stage) ? Number(MC(pd, 'getInt', K.stage)) : 0;
			if (stage > last) stageMessage(p, stage, String(MC(pd, 'getString', K.bite)));
			MC(pd, 'putInt', K.stage, stage);

			if (stage >= 2 && Math.random() < CFG.COUGH_CHANCE) {
				giveFx(p, 'minecraft:nausea', 6, 0);
				p.setStatusMessage('§7*you double over coughing*');
			}
			if (stage >= 3 && !hasFx(p, 'minecraft:weakness')) giveFx(p, 'minecraft:weakness', 5, 0);
		}
	});

	ItemEvents.rightClicked(event => {
		let p = event.player;
		let id = String(event.item.id);
		let pd = p.persistentData;
		let t = now(p);

		// Just used this item on another player: don't also use it on yourself.
		if (MC(pd, 'contains', K.interactAt) && t - Number(MC(pd, 'getLong', K.interactAt)) <= 1) {
			MC(pd, 'remove', K.interactAt);
			MC(event, 'cancel'); // must be last: it ends the handler
		}

		// Morphine numbs you for a while (for the saw)
		if (MORPHINE_ITEMS.indexOf(id) >= 0) {
			MC(pd, 'putLong', K.numbUntil, t + CFG.NUMB_TICKS);
			return;
		}

		// (Antibiotics are handled in medical.js, which treats both kinds of infection.)

		if (id != CFG.SAW) return;

		let state = limbState(p);
		let hand = String(MC(event.hand, 'name'));          // MAIN_HAND or OFF_HAND
		let mainArm = String(MC(MC(p, 'getMainArm'), 'name'));   // RIGHT or LEFT
		let sawArm = hand == 'MAIN_HAND' ? mainArm : (mainArm == 'RIGHT' ? 'LEFT' : 'RIGHT');

		// Right-click: pick the next limb that's still there
		if (!MC(p, 'isShiftKeyDown')) {
			let cur = limbIndex(String(MC(pd, 'getString', K.target)));
			let next = -1;
			for (let n = 1; n <= LIMBS.length; n++) {
				let i = (cur + n) % LIMBS.length;
				if (state.charAt(i) != '1') { next = i; break; }
			}
			if (next < 0) {
				p.setStatusMessage('§7You have no limbs left to saw off.');
				return;
			}
			MC(pd, 'putString', K.target, LIMBS[next].part);
			MC(pd, 'remove', K.confirmPart);
			MC(pd, 'remove', K.confirmUntil);
			p.setStatusMessage('§eSaw target: §f' + LIMBS[next].label + ' §7(sneak + right-click to cut)');
			return;
		}

		// Sneak + right-click: cut, after a confirmation click
		let idx = limbIndex(String(MC(pd, 'getString', K.target)));
		if (idx < 0 || state.charAt(idx) == '1') {
			p.setStatusMessage('§7Right-click (not sneaking) to pick a limb first.');
			return;
		}
		let limb = LIMBS[idx];
		if (limb.arm != null && limb.arm == sawArm) {
			MC(p, 'tell', '§cYou can\'t saw off the arm that\'s holding the saw. Swap hands first.');
			return;
		}
		if (String(MC(pd, 'getString', K.confirmPart)) != limb.part || t > Number(MC(pd, 'getLong', K.confirmUntil))) {
			MC(pd, 'putString', K.confirmPart, limb.part);
			MC(pd, 'putLong', K.confirmUntil, t + CFG.CONFIRM_TICKS);
			MC(p, 'tell', '§4Sneak + right-click again within 5 seconds to saw off your ' + limb.label + '.');
			if (!isNumb(p)) MC(p, 'tell', '§cYou\'re not on painkillers or morphine. This is going to hurt.');
			return;
		}
		MC(pd, 'remove', K.confirmPart);
		MC(pd, 'remove', K.confirmUntil);
		cutLimb(p, limb, p, hand);
	});

	// Sawing off someone else's limb. Returns the message for the saw holder's action bar ('' = none).
	function sawOther(m, p, hand) {
		let mpd = m.persistentData;
		let t = now(m);
		let pid = String(MC(p, 'getStringUUID'));
		let state = limbState(p);
		let pname = nameOf(p);

		// Right-click: pick the next limb of theirs that's still there
		if (!MC(m, 'isShiftKeyDown')) {
			let cur = String(MC(mpd, 'getString', K.patient)) == pid ? limbIndex(String(MC(mpd, 'getString', K.patientTarget))) : -1;
			for (let n = 1; n <= LIMBS.length; n++) {
				let i = (cur + n + LIMBS.length) % LIMBS.length;
				if (state.charAt(i) != '1') {
					MC(mpd, 'putString', K.patient, pid);
					MC(mpd, 'putString', K.patientTarget, LIMBS[i].part);
					MC(mpd, 'remove', K.patientConfirm);
					return '§eSaw target: §f' + pname + '\'s ' + LIMBS[i].label + ' §7(sneak + right-click to cut; they must crouch)';
				}
			}
			return '§7' + pname + ' has no limbs left to saw off.';
		}

		// Sneak + right-click: they must agree (crouch), then a confirmation click
		let idx = String(MC(mpd, 'getString', K.patient)) == pid ? limbIndex(String(MC(mpd, 'getString', K.patientTarget))) : -1;
		if (idx < 0 || state.charAt(idx) == '1') return '§7Right-click them (not sneaking) to pick a limb first.';
		let limb = LIMBS[idx];
		if (!MC(p, 'isShiftKeyDown')) {
			MC(m, 'tell', '§c' + pname + ' has to crouch to let you do this.');
			MC(p, 'tell', '§e' + nameOf(m) + ' wants to saw off your ' + limb.label + '. §7Crouch if you agree.');
			return '';
		}
		let key = pid + '/' + limb.part;
		if (String(MC(mpd, 'getString', K.patientConfirm)) != key || t > Number(MC(mpd, 'getLong', K.patientConfirmUntil))) {
			MC(mpd, 'putString', K.patientConfirm, key);
			MC(mpd, 'putLong', K.patientConfirmUntil, t + CFG.CONFIRM_TICKS);
			MC(m, 'tell', '§4Sneak + right-click again within 5 seconds to saw off ' + pname + '\'s ' + limb.label + '.');
			MC(p, 'tell', '§4' + nameOf(m) + ' is about to saw off your ' + limb.label + '. §7Stop crouching to refuse.'
				+ (isNumb(p) ? '' : ' §cYou\'re not on painkillers. This is going to hurt.'));
			return '';
		}
		MC(mpd, 'remove', K.patientConfirm);
		MC(mpd, 'remove', K.patientConfirmUntil);
		cutLimb(p, limb, m, hand);
		return '';
	}

	ItemEvents.entityInteracted(event => {
		if (String(event.item.id) != CFG.SAW) return;
		let m = event.player;
		let p = event.target;
		if (p == null || !MC(p, 'isPlayer') || MC(p, 'getId') == MC(m, 'getId')) return;
		let msg = sawOther(m, p, String(MC(event.hand, 'name')));
		if (msg) m.setStatusMessage(msg);
		MC(m.persistentData, 'putLong', K.interactAt, now(m)); // stops the same click also picking your own limb
		MC(event, 'cancel'); // must be last
	});

	// Fresh start after death: no bite, no pending cut, no numbness.
	// (Dying infected already spawned your zombie through Hordes.)
	PlayerEvents.respawned(event => {
		let p = event.player;
		let pd = p.persistentData;
		let keys = [K.bite, K.biteAt, K.stage, K.confirmPart, K.confirmUntil, K.lastHit, K.lastHitAt, K.numbUntil, K.abxUntil, K.koSeen,
			K.interactAt, K.patient, K.patientTarget, K.patientConfirm, K.patientConfirmUntil];
		for (let i = 0; i < keys.length; i++) MC(pd, 'remove', keys[i]);
		MC(pd, 'putString', K.prev, limbState(p));
	});
})();
