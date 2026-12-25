// injury_fusion: Project Zomboid-style injury map.
// A small body figure sits at the left edge of the screen, each part colored by its worst injury:
//   gray = fine, yellow = minor, orange = serious, red = critical, dark = missing, blue = prosthetic.
// /injuries      shows or hides the full list of what is wrong with each body part
// /injuries hud  shows or hides the small figure
// It reads what the other injury_fusion scripts, Apocalypse Now, Hordes, Cripple Player and
// Legendary Survival Overhaul already track; it changes nothing about the injuries themselves.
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
	MC_SRG.getDouble = ['m_128459_', 'm_128772_'];
	MC_SRG.getX = ['m_20185_', 'm_123341_'];
	MC_SRG.getY = ['m_20186_', 'm_123342_'];
	MC_SRG.getZ = ['m_20189_', 'm_123343_'];
	MC_SRG.getBbHeight = ['m_20206_'];

	let ForgeRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries');
	let ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation');
	let LSO = null, LSOPart = null, Curios = null;
	try {
		LSO = Java.loadClass('sfiomn.legendarysurvivaloverhaul.api.bodydamage.BodyDamageUtil');
		LSOPart = Java.loadClass('sfiomn.legendarysurvivaloverhaul.api.bodydamage.BodyPartEnum');
	} catch (e) { console.warn('[injury_fusion] hud: Legendary Survival Overhaul body health not readable: ' + e); }
	try { Curios = Java.loadClass('top.theillusivec4.curios.api.CuriosApi'); } catch (e) { console.warn('[injury_fusion] hud: Curios not readable: ' + e); }

	let PARTS = ['head', 'torso', 'left_arm', 'right_arm', 'left_leg', 'right_leg'];
	let LABEL = { head: 'Head', torso: 'Torso', left_arm: 'Left arm', right_arm: 'Right arm', left_leg: 'Left leg', right_leg: 'Right leg' };
	// Cripple Player: which getter says a limb is gone, and which Curios slot holds its prosthetic.
	let LIMB = {
		left_arm: { getter: 'cripple_player$isLeftArmDisabled', slot: 'left_arm' },
		right_arm: { getter: 'cripple_player$isRightArmDisabled', slot: 'right_arm' },
		left_leg: { getter: 'cripple_player$isLeftLegDisabled', slot: 'left_leg' },
		right_leg: { getter: 'cripple_player$isRightLegDisabled', slot: 'right_leg' }
	};
	// Legendary Survival Overhaul body parts behind each of ours (legs include the foot).
	let LSO_OF = { head: ['HEAD'], torso: ['CHEST'], left_arm: ['LEFT_ARM'], right_arm: ['RIGHT_ARM'], left_leg: ['LEFT_LEG', 'LEFT_FOOT'], right_leg: ['RIGHT_LEG', 'RIGHT_FOOT'] };
	// Order of the five digits in bullets.js's if_bullets.
	let BULLET_PARTS = ['torso', 'left_arm', 'right_arm', 'left_leg', 'right_leg'];

	let COLOR = ['#B4B4B4', '#E8D44D', '#F08A24', '#E03030'];
	let TEXT_COLOR = ['#D8D8D8', '#F0DC60', '#F59A3C', '#FF5050'];
	let MISSING = '#3A3A3A', PROSTHETIC = '#7FA7C9';
	let MAX_LINES = 18;

	// ---------- reading the player's state ----------
	let fxCache = {};
	function effect(p, id) {
		if (!(id in fxCache)) {
			let f = null;
			try { f = ForgeRegistries.MOB_EFFECTS.getValue(new ResourceLocation(id)); } catch (e) { }
			fxCache[id] = f;
		}
		if (fxCache[id] == null) return null;
		try { return MC(p, 'getEffect', fxCache[id]); } catch (e) { return null; }
	}
	function stage(inst) { try { return Number(MC(inst, 'getAmplifier')) + 1; } catch (e) { return 1; } }
	function str(pd, k) { return MC(pd, 'contains', k) ? String(MC(pd, 'getString', k)) : ''; }
	function num(pd, k, dflt) { return MC(pd, 'contains', k) ? Number(MC(pd, 'getDouble', k)) : dflt; }
	function ticks(pd, k) { return MC(pd, 'contains', k) ? Number(MC(pd, 'getLong', k)) : 0; }
	function flag(pd, k) { return MC(pd, 'contains', k) && !!MC(pd, 'getBoolean', k); }
	function gameTime(p) { let lvl = typeof p.level == 'function' ? p.level() : p.level; return Number(MC(lvl, 'getGameTime')); }

	function limbGone(p, part) {
		let g = LIMB[part] && LIMB[part].getter;
		if (!g || typeof p[g] != 'function') return false;
		try { return !!p[g](); } catch (e) { return false; }
	}

	// Prosthetics, by body part, as "iron", "wooden"... read from Cripple Player's Curios slots.
	function prosthetics(p) {
		let out = {};
		if (Curios == null) return out;
		try {
			let handler = null;
			try { let o = Curios.getCuriosInventory(p).resolve(); if (o.isPresent()) handler = o.get(); } catch (e) { }
			if (handler == null) { try { let o = Curios.getCuriosHelper().getCuriosHandler(p).resolve(); if (o.isPresent()) handler = o.get(); } catch (e) { } }
			if (handler == null) return out;
			let curios = handler.getCurios();
			Object.keys(LIMB).forEach(function (part) {
				let h = curios.get(LIMB[part].slot);
				if (h == null) return;
				let stacks = h.getStacks();
				for (let i = 0; i < stacks.getSlots(); i++) {
					let st = stacks.getStackInSlot(i);
					if (st != null && !MC(st, 'isEmpty')) {
						let id = String(st.id);
						let m = id.match(/:([a-z]+)_/);
						out[part] = id.indexOf('bone_frame') >= 0 ? 'bone frame' : (m ? m[1] : 'fitted');
					}
				}
			});
		} catch (e) { }
		return out;
	}

	function lsoRatio(p, part) {
		if (LSO == null) return 1;
		let r = 1;
		LSO_OF[part].forEach(function (k) {
			try {
				// A new character's body parts have no max health until the mod sets them up (after the
				// first hit or so); the ratio then reads 0. Count those parts as unhurt.
				if (!(Number(LSO.getMaxHealth(p, LSOPart[k])) > 0)) return;
				let v = Number(LSO.getHealthRatio(p, LSOPart[k]));
				if (v === v) r = Math.min(r, v); // skip NaN
			} catch (e) { }
		});
		return r;
	}

	// Where on the body the player was last hurt; used to place bleeding, fractures and wounds,
	// which the mods only track for the whole body.
	function remembered(pd, key, now, fallback) {
		let v = str(pd, key);
		if (v) return v;
		let at = ticks(pd, 'if_hud_hit_at');
		let last = str(pd, 'if_hud_hit_part');
		v = (last && now - at < 200) ? last : fallback;
		MC(pd, 'putString', key, v);
		return v;
	}
	function forget(pd, key) { if (MC(pd, 'contains', key)) MC(pd, 'remove', key); }

	function collect(p) {
		let pd = p.persistentData;
		let now = gameTime(p);
		let parts = {}, body = [];
		PARTS.forEach(function (k) { parts[k] = { sev: 0, notes: [], missing: false, prosthetic: null, health: 1 }; });
		function note(part, sev, text) { let s = parts[part] || parts.torso; s.notes.push(text); if (sev > s.sev) s.sev = sev; }
		function info(sev, text) { body.push({ sev: sev, text: text }); }

		// Body part health from Legendary Survival Overhaul.
		PARTS.forEach(function (k) {
			let r = lsoRatio(p, k);
			parts[k].health = r;
			if (r < 0.999) note(k, r <= 0.05 ? 3 : (r < 0.3 ? 2 : (r < 0.7 ? 1 : 0)), Math.round(r * 100) + '% health');
		});
		// Missing limbs and prosthetics (Cripple Player).
		let pros = prosthetics(p);
		Object.keys(LIMB).forEach(function (k) {
			if (pros[k]) { parts[k].prosthetic = pros[k]; parts[k].notes = [pros[k] == 'bone frame' ? 'regrowing on a bone frame' : 'prosthetic (' + pros[k] + ')']; parts[k].sev = 0; }
			else if (limbGone(p, k)) { parts[k].missing = true; parts[k].notes = ['missing']; parts[k].sev = 0; }
		});
		// Lodged bullets (bullets.js).
		let digits = str(pd, 'if_bullets');
		for (let i = 0; i < BULLET_PARTS.length && i < digits.length; i++) {
			let n = Number(digits.charAt(i));
			if (n > 0) note(BULLET_PARTS[i], 2, n == 1 ? 'bullet lodged - dig it out' : n + ' bullets lodged - dig them out');
		}
		let holes = Math.round(num(pd, 'if_bullet_open', 0));
		if (holes > 0) info(2, holes == 1 ? '1 open bullet hole - patch it' : holes + ' open bullet holes - patch them');
		// Bites and infection (limbs.js, Hordes, Apocalypse Now).
		let inf = effect(p, 'hordes:infected');
		let biteAt = str(pd, 'if_bite_limb');
		if (inf != null) {
			let s = stage(inf);
			let text = 'infected bite, stage ' + s;
			if (biteAt) note(biteAt, s >= 2 ? 3 : 2, biteAt == 'torso' ? text : text + ' - cut it off?');
			else info(s >= 2 ? 3 : 2, 'Zombie infection, stage ' + s);
		} else if (effect(p, 'apocalypsenow:bite') != null) {
			note(biteAt || 'torso', 2, 'bite');
		}
		if (effect(p, 'apocalypsenow:scratch') != null) note(str(pd, 'if_last_hit') || 'torso', 1, 'scratch');
		// Bleeding: placed on the part hurt when it started.
		let heavy = effect(p, 'apocalypsenow:severebleeding') != null;
		let bleeding = heavy || effect(p, 'apocalypsenow:bleeding') != null || effect(p, 'attributeslib:bleeding') != null;
		if (bleeding) {
			let at = remembered(pd, 'if_hud_bleed_part', now, 'torso');
			let dressed = effect(p, 'apocalypsenow:bandaged') != null || effect(p, 'apocalypsenow:bandagedd') != null;
			note(at, heavy ? 3 : 2, (heavy ? 'bleeding heavily' : 'bleeding') + (dressed ? ' (bandaged)' : ''));
		} else forget(pd, 'if_hud_bleed_part');
		// Fractures: Apocalypse Now's broken leg, placed on a leg that is still there.
		let broken = effect(p, 'apocalypsenow:brokenleg') != null || effect(p, 'apocalypsenow:posbrokenleg') != null;
		let splinted = effect(p, 'apocalypsenow:splintedleg') != null;
		if (broken || splinted) {
			let legs = ['left_leg', 'right_leg'].filter(function (k) { return !parts[k].missing && !parts[k].prosthetic; });
			if (legs.length) {
				let leg = remembered(pd, 'if_hud_frac_leg', now, legs[Math.floor(Math.random() * legs.length)]);
				if (legs.indexOf(leg) < 0) { leg = legs[0]; MC(pd, 'putString', 'if_hud_frac_leg', leg); }
				note(leg, splinted ? 1 : 2, splinted ? 'fracture (splinted)' : 'fracture - splint it');
			}
		} else forget(pd, 'if_hud_frac_leg');
		// Dirty and infected wounds (medical.js).
		let wound = str(pd, 'if_wound');
		if (wound) {
			let at = remembered(pd, 'if_hud_wound_part', now, str(pd, 'if_hud_bleed_part') || 'torso');
			if (wound == 'dirty') note(at, 1, 'dirty wound - clean it');
			else if (wound == 'clean') note(at, 0, 'wound cleaned');
			else if (wound == 'infected') {
				let s = Math.max(1, Math.round(num(pd, 'if_sep_stage', 1)));
				note(at, s >= 3 ? 3 : 2, 'infected wound, stage ' + s + ' - antibiotics');
			}
		} else forget(pd, 'if_hud_wound_part');

		if (MC(pd, 'contains', 'if_gutted')) note('torso', 3, 'guts out - stitch it shut'); // gore.js

		// Whole-body conditions.
		if (flag(pd, 'if_downed')) info(3, 'Knocked down - a teammate can pick you up');
		let blood = num(pd, 'if_blood', 100);
		if (blood < 99.5) info(blood < 30 ? 3 : (blood < 55 ? 2 : 1), 'Blood ' + Math.round(blood) + '%');
		if (effect(p, 'apocalypsenow:pain') != null) info(1, 'In pain');
		if (ticks(pd, 'if_numb_until') > now || effect(p, 'apocalypsenow:painkillerseffect') != null || effect(p, 'legendarysurvivaloverhaul:painkiller') != null) info(0, 'Numbed by painkillers');
		let rad = num(pd, 'if_rad', 0);
		if (rad >= 1) info(rad >= 60 ? 3 : (rad >= 30 ? 2 : 1), 'Radiation ' + Math.round(rad) + '%');
		let vax = ticks(pd, 'if_vax_until');
		if (vax > now || effect(p, 'hordes:immunity') != null) info(0, 'Vaccinated' + (vax > now ? ' (' + Math.ceil((vax - now) / 1200) + ' min left)' : ''));
		return { parts: parts, body: body };
	}

	// ---------- drawing ----------
	let X0 = 4, TOP = '$screenH / 2 - 34';
	let SHAPES = { // drawn as seen from behind, so your left side is on the left
		head: [7, 0, 8, 8], left_arm: [1, 9, 4, 14], torso: [6, 9, 10, 14], right_arm: [17, 9, 4, 14],
		left_leg: [6, 24, 4, 15], right_leg: [12, 24, 4, 15]
	};
	function at(dy) { return TOP + ' + ' + dy; }
	function partColor(s) { return s.missing ? MISSING : (s.prosthetic ? PROSTHETIC : COLOR[s.sev]); }

	function paintData(state, showFigure, showList) {
		let d = {};
		PARTS.forEach(function (k) {
			let r = SHAPES[k], s = state.parts[k];
			d['ifh_' + k] = { type: 'rectangle', x: X0 + r[0], y: at(r[1]), w: r[2], h: r[3], color: partColor(s), draw: 'ingame', visible: showFigure };
		});
		let lines = [];
		if (showList) {
			lines.push({ text: 'Injuries  (/injuries to hide)', color: '#FFFFFF' });
			PARTS.forEach(function (k) {
				let s = state.parts[k];
				let color = s.missing ? '#8A8A8A' : (s.prosthetic ? PROSTHETIC : TEXT_COLOR[s.sev]);
				lines.push({ text: LABEL[k] + ': ' + (s.notes.length ? s.notes.join(', ') : 'OK'), color: color });
			});
			state.body.forEach(function (b) { lines.push({ text: b.text, color: TEXT_COLOR[b.sev] }); });
		}
		for (let i = 0; i < MAX_LINES; i++) {
			let l = lines[i];
			d['ifh_line' + i] = l ? { type: 'text', text: l.text, x: X0 + 28, y: at(i * 9 - 4), color: l.color, shadow: true, scale: 0.8, draw: 'ingame', visible: true }
				: { type: 'text', text: '', x: X0 + 28, y: at(0), visible: false };
		}
		return d;
	}

	let EMPTY = { parts: {}, body: [] };
	PARTS.forEach(function (k) { EMPTY.parts[k] = { sev: 0, notes: [], missing: false, prosthetic: null, health: 1 }; });
	let sent = {}; // player uuid -> last painted data, as text
	function refresh(p, force) {
		try {
			let pd = p.persistentData;
			let showFigure = !flag(pd, 'if_hud_hide'), showList = flag(pd, 'if_hud_full');
			let d = paintData((showFigure || showList) ? collect(p) : EMPTY, showFigure, showList);
			let sig = JSON.stringify(d);
			let key = String(p.stringUuid);
			if (!force && sent[key] === sig) return;
			sent[key] = sig;
			p.paint(d);
		} catch (e) {
			console.warn('[injury_fusion] hud: ' + e);
		}
	}

	let tickCount = 0;
	ServerEvents.tick(function (event) {
		if (++tickCount % 20 != 0) return;
		event.server.players.forEach(function (p) { refresh(p, false); });
	});
	PlayerEvents.loggedIn(function (event) { delete sent[String(event.player.stringUuid)]; });
	PlayerEvents.loggedOut(function (event) { delete sent[String(event.player.stringUuid)]; });
	PlayerEvents.respawned(function (event) {
		delete sent[String(event.player.stringUuid)];
		let pd = event.player.persistentData;
		forget(pd, 'if_hud_hit_part');
		forget(pd, 'if_hud_hit_at');
		forget(pd, 'if_hud_bleed_part');
	});

	// Remember where the player was last hurt (same rules as mob_body.js).
	let PI = 3.141592653589793; // this pack's Rhino has no Math.PI (undefined, so every angle became NaN)
	function rad(deg) { return Number(deg) * PI / 180; }
	function enterBox(e, o, d) {
		let cx = Number(MC(e, 'getX')), cy = Number(MC(e, 'getY')), cz = Number(MC(e, 'getZ'));
		let hw = Number(MC(e, 'getBbWidth')) / 2 + 0.1, h = Number(MC(e, 'getBbHeight')) + 0.1;
		let lo = [cx - hw, cy - 0.05, cz - hw], hi = [cx + hw, cy + h, cz + hw], tmin = 0, tmax = 1;
		for (let i = 0; i < 3; i++) {
			if (Math.abs(d[i]) < 1e-9) { if (o[i] < lo[i] || o[i] > hi[i]) return null; continue; }
			let t1 = (lo[i] - o[i]) / d[i], t2 = (hi[i] - o[i]) / d[i];
			if (t1 > t2) { let s = t1; t1 = t2; t2 = s; }
			tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
			if (tmin > tmax) return null;
		}
		return [o[0] + d[0] * tmin, o[1] + d[1] * tmin, o[2] + d[2] * tmin];
	}
	function partAt(e, pt) {
		let cx = Number(MC(e, 'getX')), cy = Number(MC(e, 'getY')), cz = Number(MC(e, 'getZ'));
		let h = Number(MC(e, 'getBbHeight')), hw = Number(MC(e, 'getBbWidth')) / 2;
		let up = (pt[1] - cy) / h, yaw = rad(MC(e, 'getYRot'));
		let side = (pt[0] - cx) * -Math.cos(yaw) + (pt[2] - cz) * -Math.sin(yaw);
		if (up >= 0.78) return 'head';
		if (up < 0.4) return side >= 0 ? 'right_leg' : 'left_leg';
		if (Math.abs(side) > hw * 0.45) return side >= 0 ? 'right_arm' : 'left_arm';
		return 'torso';
	}
	function playerHitPart(p, source) {
		let msg = '';
		try { msg = String(MC(source, 'getMsgId')); } catch (x) { }
		if (msg == 'fall') return Math.random() < 0.5 ? 'left_leg' : 'right_leg';
		let direct = null, attacker = null;
		try { direct = MC(source, 'getDirectEntity'); } catch (x) { }
		try { attacker = MC(source, 'getEntity'); } catch (x) { }
		if (direct == null && attacker == null) return null;
		let pt = null;
		if (direct != null && (attacker == null || direct != attacker)) {
			let m;
			try { m = [Number(direct.getMotionX()), Number(direct.getMotionY()), Number(direct.getMotionZ())]; } catch (x) { m = [0, 0, 0]; }
			let o = [Number(MC(direct, 'getX')), Number(MC(direct, 'getY')), Number(MC(direct, 'getZ'))];
			pt = enterBox(p, [o[0] - m[0], o[1] - m[1], o[2] - m[2]], [m[0] * 2, m[1] * 2, m[2] * 2]) || o;
		} else {
			// Mobs always look at their target's eyes, so only a player's crosshair says where a blow lands.
			let byPlayer = false;
			try { byPlayer = !!attacker.isPlayer(); } catch (x) { }
			if (!byPlayer) {
				let r = Math.random();
				return r < 0.05 ? 'head' : (r < 0.5 ? 'torso' : (r < 0.6 ? 'left_arm' : (r < 0.7 ? 'right_arm' : (r < 0.85 ? 'left_leg' : 'right_leg'))));
			}
			let yaw = rad(MC(attacker, 'getYRot')), pitch = rad(MC(attacker, 'getXRot'));
			let d = [-Math.sin(yaw) * Math.cos(pitch) * 6, -Math.sin(pitch) * 6, Math.cos(yaw) * Math.cos(pitch) * 6];
			pt = enterBox(p, [Number(MC(attacker, 'getX')), Number(MC(attacker, 'getEyeY')), Number(MC(attacker, 'getZ'))], d);
			if (pt == null) return null;
		}
		return partAt(p, pt);
	}
	EntityEvents.hurt(function (event) {
		let p = event.entity;
		try {
			if (!p.isPlayer()) return;
			let part = playerHitPart(p, event.source);
			if (part == null) return;
			let pd = p.persistentData;
			MC(pd, 'putString', 'if_hud_hit_part', part);
			MC(pd, 'putLong', 'if_hud_hit_at', gameTime(p));
		} catch (x) {
			console.warn('[injury_fusion] hud hit: ' + x);
		}
	});

	// ---------- /injuries ----------
	ServerEvents.commandRegistry(function (event) {
		let Commands = event.commands;
		function toggle(ctx, key, onText, offText) {
			let p = MC(ctx.getSource(), 'getPlayerOrException');
			let pd = p.persistentData;
			let on = !flag(pd, key);
			MC(pd, 'putBoolean', key, on);
			refresh(p, true);
			p.tell(on ? onText : offText);
			return 1;
		}
		event.register(Commands.literal('injuries')
			.executes(function (ctx) { return toggle(ctx, 'if_hud_full', 'Injury list shown. Type /injuries again to hide it.', 'Injury list hidden.'); })
			.then(Commands.literal('hud')
				.executes(function (ctx) { return toggle(ctx, 'if_hud_hide', 'Body figure hidden. Type /injuries hud to bring it back.', 'Body figure shown.'); })));
	});
})();
