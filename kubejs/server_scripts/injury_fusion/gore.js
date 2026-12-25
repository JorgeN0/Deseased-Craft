// injury_fusion: gore, for players and mobs.
//
//   Shotguns     - pellets that hit the same arm or leg in one shot add up; close enough and the limb is
//                  blown off. One pellet does it point-blank (about 1.5 blocks), two within about 3.5
//                  blocks, three within about 4.5; never from further than 6 blocks. Enough pellets in the
//                  stomach from up close tear it open.
//   Blades       - a solid hit with a sword, axe, knife, machete... on the stomach can spill the guts.
//                  A heavy blade (9+ damage) can also take a limb off a mob.
//
// Players: a lost limb goes through Cripple Player (/cripple), so bleeding, pain, prosthetics and the
// injury panel all follow as for any other lost limb (limbs.js). Spilled guts keep you bleeding badly
// until someone stitches you shut with a suture kit or medical kit (medical.js calls treat() below).
// Mobs: Apocalypse Now people and zombies, Spore infected and Custom NPCs lose limbs through mob_body.js.
// Vanilla-type zombies are left to PPs Dismemberment, which cuts their limbs off itself (bullets too,
// since projectilesSeverLimbs is on in config/mcg-common.toml). Any humanoid mob can be gutted.
// Gore pieces (limbs, guts) fall to the ground, can't be picked up and vanish after a minute.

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
		isAlive: ['m_6084_', 'm_107276_'],
		isBlocking: ['m_21254_'],
		isCreative: ['m_7500_', 'm_46408_', 'm_257552_', 'm_9295_'],
		isInvertedHealAndHarm: ['m_21222_'],
		isPlayer: ['m_230897_'],
		isShiftKeyDown: ['m_6144_', 'm_134360_'],
		isSpectator: ['m_5833_'],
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
	// Internal names this file needs on top of the shared list (copied from bullets.js / nests.js)
	MC_SRG.getX = ['m_20185_', 'm_123341_'];
	MC_SRG.getZ = ['m_20189_', 'm_123343_'];
	MC_SRG.getBbHeight = ['m_20206_'];
	MC_SRG.getMainHandItem = ['m_21205_'];
	MC_SRG.isDamageSourceBlocked = ['m_21275_'];

	let ResourceLocation = Java.loadClass('net.minecraft.resources.ResourceLocation');
	let ForgeRegistries = Java.loadClass('net.minecraftforge.registries.ForgeRegistries');
	let MobEffectInstance = Java.loadClass('net.minecraft.world.effect.MobEffectInstance');
	let MobEffects = Java.loadClass('net.minecraft.world.effect.MobEffects');
	let SwordItem = Java.loadClass('net.minecraft.world.item.SwordItem');
	let AxeItem = Java.loadClass('net.minecraft.world.item.AxeItem');
	let TimelessAPI = null;
	try { TimelessAPI = Java.loadClass('com.tacz.guns.api.TimelessAPI'); } catch (x) { console.warn('[injury_fusion] gore: TaCZ API not found, shotguns are recognised by name only'); }
	let HR = (function () {
		try { return Java.loadClass('net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI'); } catch (e) { return null; }
	})();
	function knockedOut(p) {
		if (HR == null) return false;
		try { return !!HR.isKnockedOut(p); } catch (e) { return false; }
	}

	let CFG = {
		BLAST_RANGE: 6,            // blocks: no limb comes off from further than this
		BLAST_LIMB: 1.5,           // pellet score that takes an arm or leg off
		BLAST_GUTS: 3.0,           // pellet score on the stomach that tears it open
		SLASH_MIN_DAMAGE: 4,       // weaker blade hits never spill guts
		SLASH_PLAYER: [0.05, 0.03, 0.35], // chance on a player: base, + per damage point over the minimum, cap
		SLASH_MOB: [0.15, 0.05, 0.6],     // same on a mob
		CHOP_MIN_DAMAGE: 9,        // blade hit that can take a limb off a mob...
		CHOP_MOB: 0.25,            // ...this often
		GORE_LIFE: 1200,           // ticks gore pieces stay on the ground (1 minute)
		GUTS_NAG: 5                // seconds between reminders while your guts are out
	};
	// Shotguns in this pack's gun packs, used when TaCZ can't say what type a gun is.
	let SHOTGUN_NAMES = /^(aa12|cargo_terminal|db_long|db_short|ef46|m870|model10|rs1|rs1mahe|sasg_12|tactical_sasg_12k|wex)$|shotgun/;
	let BLADE_NAMES = /knife|machete|blade|katana|sword|cleaver|sickle|scythe|sab(er|re)|dagger|glaive|halberd|hatchet|(^|[:_])axe/;
	let NOT_BLADE = /pickaxe|gun|bow/;
	let NO_GUTS = /skeleton|stray|wither|creeper|enderman|golem/;   // nothing in there to spill
	let LABEL = { left_arm: 'left arm', right_arm: 'right arm', left_leg: 'left leg', right_leg: 'right leg' };
	let CRIPPLE = {
		left_arm: ['cripple_player$isLeftArmDisabled', 'LeftArmDisabled'],
		right_arm: ['cripple_player$isRightArmDisabled', 'RightArmDisabled'],
		left_leg: ['cripple_player$isLeftLegDisabled', 'LeftLegDisabled'],
		right_leg: ['cripple_player$isRightLegDisabled', 'RightLegDisabled']
	};
	let K = { gutted: 'if_gutted', nag: 'if_gutted_nag', numb: 'if_numb_until' };
	let STITCH = ['apocalypsenow:suturekit', 'apocalypsenow:medicalkit'];

	let warned = {};
	function warnOnce(what, x) { if (warned[what]) return; warned[what] = 1; console.warn('[injury_fusion] gore ' + what + ': ' + x); }
	// Test log: what each hit did, so a missing gore effect can be traced. Set LOG to false to quiet it.
	let LOG = true, logged = {};
	function log(text) { if (LOG) console.info('[injury_fusion] gore: ' + text); }
	function logOnce(key, text) { if (!logged[key]) { logged[key] = 1; log(text); } }
	function typeOf(e) { try { return String(e.type).replace(/^minecraft:/, ''); } catch (x) { return '?'; } }

	function run(e, cmd) {
		try { MC(e, 'getServer').runCommandSilent(cmd); } catch (x) { warnOnce('command', x); }
	}
	function levelOf(e) { return typeof e.level == 'function' ? e.level() : e.level; }
	function gameTime(e) { return Number(MC(levelOf(e), 'getGameTime')); }
	function uuidOf(e) {
		let u = null;
		try { u = e.stringUuid; } catch (x) { }
		if (u == null || typeof u == 'function') u = MC(e, 'getStringUUID');
		return String(u);
	}
	function nameOf(p) { return String(MC(p, 'getScoreboardName')); }
	function same(a, b) {
		if (a == null || b == null) return false;
		if (a == b) return true;
		try { return Number(MC(a, 'getId')) == Number(MC(b, 'getId')); } catch (x) { return false; }
	}
	function isPlayer(e) { try { return !!MC(e, 'isPlayer'); } catch (x) { return false; } }

	let fxCache = {};
	function fx(id) {
		if (fxCache[id] === undefined) {
			let f = null;
			try { f = ForgeRegistries.MOB_EFFECTS.getValue(new ResourceLocation(id)); } catch (x) { }
			fxCache[id] = f;
		}
		return fxCache[id];
	}
	function addFx(e, id, ticks, amp) {
		let f = fx(id);
		if (f != null) MC(e, 'addEffect', new MobEffectInstance(f, ticks, amp, false, false));
	}
	function hasFx(e, id) { let f = fx(id); return f != null && MC(e, 'getEffect', f) != null; }
	function vanillaFx(e, effect, ticks, amp) { MC(e, 'addEffect', new MobEffectInstance(effect, ticks, amp, false, false)); }

	// ---------- what hit you ----------

	function isBullet(e) {
		if (e == null) return false;
		try { if (/bullet/i.test(String(e.getClass().getSimpleName()))) return true; } catch (x) { }
		try { return /bullet/.test(String(e.type)); } catch (x) { return false; }
	}

	let gunCache = {};
	function gunId(stack) {
		if (stack == null || MC(stack, 'isEmpty')) return null;
		let tag = null;
		try { tag = MC(stack, 'getTag'); } catch (x) { }
		if (tag == null || !MC(tag, 'contains', 'GunId')) return null;
		return String(MC(tag, 'getString', 'GunId'));
	}
	function isShotgun(id) {
		if (id == null) return false;
		if (gunCache[id] === undefined) {
			let yes = null;
			if (TimelessAPI != null) {
				try {
					let index = TimelessAPI.getCommonGunIndex(new ResourceLocation(id));
					if (index.isPresent()) yes = String(index.get().getType()) == 'shotgun';
				} catch (x) { warnOnce('gun type lookup', x); }
			}
			if (yes === null) yes = SHOTGUN_NAMES.test(id.split(':').pop());
			gunCache[id] = yes;
		}
		return gunCache[id];
	}

	let bladeCache = {};
	function bladed(stack) {
		if (stack == null || MC(stack, 'isEmpty')) return false;
		let item = MC(stack, 'getItem');
		if (item instanceof SwordItem || item instanceof AxeItem) return true;
		let id = '';
		try { id = String(stack.id); } catch (x) { }
		if (bladeCache[id] === undefined) bladeCache[id] = BLADE_NAMES.test(id) && !NOT_BLADE.test(id);
		return bladeCache[id];
	}

	// ---------- gore pieces ----------

	// Unit direction from the attacker to the victim, flat, so pieces fly away from the blow.
	function away(e, from) {
		let dx = Number(MC(e, 'getX')) - Number(MC(from, 'getX')), dz = Number(MC(e, 'getZ')) - Number(MC(from, 'getZ'));
		let len = Math.sqrt(dx * dx + dz * dz);
		return len < 1e-6 ? [0, 0] : [dx / len, dz / len];
	}
	function limbItem(part) { return part.indexOf('arm') >= 0 ? 'injury_fusion:severed_arm' : 'injury_fusion:severed_leg'; }
	function limbHeight(part) { return part.indexOf('arm') >= 0 ? 0.65 : 0.25; }

	// Blood burst, a wet sound and (optionally) a piece flying off, at a share of the body's height.
	function spray(e, item, at, dir) {
		let pre = 'execute at ' + uuidOf(e) + ' run ';
		let h = (Number(MC(e, 'getBbHeight')) * at).toFixed(2);
		if (item) {
			let mx = (dir[0] * 0.25 + (Math.random() - 0.5) * 0.1).toFixed(3);
			let mz = (dir[1] * 0.25 + (Math.random() - 0.5) * 0.1).toFixed(3);
			let my = (0.25 + Math.random() * 0.1).toFixed(3);
			run(e, pre + 'summon minecraft:item ~ ~' + h + ' ~ {Item:{id:"' + item + '",Count:1b},PickupDelay:32767,Age:' +
				(6000 - CFG.GORE_LIFE) + ',Motion:[' + mx + 'd,' + my + 'd,' + mz + 'd]}');
		}
		run(e, pre + 'particle minecraft:dust 0.5 0 0 1.6 ~ ~' + h + ' ~ 0.25 0.3 0.25 0 40 force');
		run(e, pre + 'particle mcg:blood_drop ~ ~' + h + ' ~ 0.2 0.2 0.2 0.15 30 force');
		run(e, pre + 'playsound minecraft:entity.slime.squish hostile @a ~ ~ ~ 1.2 0.5');
	}

	// ---------- players ----------

	// Whether the player still has this limb. Null when Cripple Player can't be asked.
	function hasLimb(p, part) {
		try { return !MC(p, CRIPPLE[part][0]); } catch (x) { warnOnce('limb check', x); }
		try {
			let pd = p.persistentData;
			if (MC(pd, 'contains', 'cripple_player')) return !MC(MC(pd, 'getCompound', 'cripple_player'), 'getBoolean', CRIPPLE[part][1]);
		} catch (x) { }
		return null;
	}

	function blowOffPlayer(p, part, dir) {
		if (hasLimb(p, part) === false) return false;
		run(p, 'cripple ' + nameOf(p) + ' ' + part + ' true');
		if (hasLimb(p, part) === true) { warnOnce('cripple', '/cripple did not take the ' + part + ' off ' + nameOf(p)); return false; }
		spray(p, limbItem(part), limbHeight(part), dir);
		MC(p, 'tell', '§4The blast tore your ' + LABEL[part] + ' clean off!');
		return true; // limbs.js sees the limb go on its next check and starts the bleeding and pain
	}

	function numb(p) {
		if (hasFx(p, 'apocalypsenow:painkillerseffect') || hasFx(p, 'legendarysurvivaloverhaul:painkiller')) return true;
		let pd = p.persistentData;
		return MC(pd, 'contains', K.numb) && Number(MC(pd, 'getLong', K.numb)) > gameTime(p);
	}

	function gutPlayer(p, dir) {
		let pd = p.persistentData;
		if (MC(pd, 'contains', K.gutted)) return false;
		MC(pd, 'putLong', K.gutted, gameTime(p));
		MC(pd, 'putInt', K.nag, 0);
		addFx(p, 'apocalypsenow:severebleeding', 600, 0);
		if (!numb(p)) addFx(p, 'apocalypsenow:pain', 2400, 0);
		vanillaFx(p, MobEffects.CONFUSION, 160, 0);
		vanillaFx(p, MobEffects.MOVEMENT_SLOWDOWN, 60, 1);
		spray(p, 'injury_fusion:intestines', 0.5, dir);
		MC(p, 'tell', '§4Your stomach is torn open and your guts spill out! §cStitch it shut with a suture kit or a medical kit, fast.');
		return true;
	}

	// ---------- mobs ----------

	function gutsOK(e, body) {
		if (body.eligible(e)) return true;
		return body.ppsHandled(e) && !NO_GUTS.test(String(e.type));
	}

	function gutMob(e, dir) {
		let pd = e.persistentData;
		if (MC(pd, 'getBoolean', K.gutted)) return false;
		MC(pd, 'putBoolean', K.gutted, true);
		vanillaFx(e, MobEffects.MOVEMENT_SLOWDOWN, 600, 1);
		vanillaFx(e, MobEffects.WEAKNESS, 600, 1);
		addFx(e, 'attributeslib:bleeding', 300, 1); // Apothic Attributes' bleeding hurts any mob
		spray(e, 'injury_fusion:intestines', 0.5, dir);
		return true;
	}

	function blowOffMob(e, part, dir, body) {
		if (!body.eligible(e) || !body.sever(e, part)) return false; // PPs Dismemberment mobs: it does its own
		spray(e, limbItem(part), limbHeight(part), dir);
		return true;
	}

	// ---------- hits ----------

	// Pellets of one shot land within a tick or so of each other: add them up per body part.
	let blasts = {}, blastCount = 0;
	function prune(t) {
		let n = 0;
		Object.keys(blasts).forEach(function (k) { if (t - blasts[k].t > 20) delete blasts[k]; else n++; });
		blastCount = n;
	}

	function onPellet(e, player, shooter, src, body) {
		let gun = gunId(MC(shooter, 'getMainHandItem'));
		if (!isShotgun(gun)) { logOnce('gun ' + gun, 'shot by ' + gun + ' - not a shotgun, so no blast gore'); return; }
		let part = body.hitPart(e, src);
		if (part == null || part == 'head') return;
		let d = Math.sqrt(Number(MC(e, 'distanceToSqr', shooter)));
		let s = Math.min(1.7, (CFG.BLAST_RANGE - d) / 3);
		if (s <= 0) { logOnce('far ' + typeOf(e), 'shotgun hit ' + typeOf(e) + ' from ' + d.toFixed(1) + ' blocks - too far (needs under ' + CFG.BLAST_RANGE + ')'); return; }
		let t = gameTime(e);
		let key = uuidOf(e) + '|' + part;
		let b = blasts[key];
		if (b == null || t - b.t > 1) {
			b = { t: t, s: 0, done: false };
			blasts[key] = b;
			if (++blastCount > 200) prune(t);
		}
		b.t = t;
		b.s += s;
		if (b.done) return;
		let limb = part != 'torso';
		if (b.s < (limb ? CFG.BLAST_LIMB : CFG.BLAST_GUTS)) return;
		b.done = true;
		let dir = away(e, shooter);
		let did;
		if (limb) {
			if (player) did = blowOffPlayer(e, part, dir);
			else did = blowOffMob(e, part, dir, body);
		} else if (player) did = gutPlayer(e, dir);
		else did = gutMob(e, dir);
		log('shotgun blast on ' + typeOf(e) + ' ' + part + ' from ' + d.toFixed(1) + ' blocks: ' + (did ? (limb ? 'limb blown off' : 'guts out') : 'already gone or handled by PPs Dismemberment'));
	}

	function onBlade(e, player, attacker, src, body, dmg) {
		let stack = null;
		try { stack = MC(attacker, 'getMainHandItem'); } catch (x) { return; }
		let held = 'bare hands';
		try { if (!MC(stack, 'isEmpty')) held = String(stack.id); } catch (x) { }
		if (!bladed(stack)) { logOnce('noblade ' + held, typeOf(attacker) + ' hit with ' + held + ' - not a blade, so no slash gore'); return; }
		if (dmg < CFG.SLASH_MIN_DAMAGE) { logOnce('weak ' + held, held + ' hit for ' + dmg.toFixed(1) + ' - too weak for gore (needs ' + CFG.SLASH_MIN_DAMAGE + '+)'); return; }
		let part = body.hitPart(e, src);
		if (part == null || part == 'head') { log(held + ' hit ' + typeOf(e) + ' in the head - no gore there'); return; }
		let dir = away(e, attacker);
		if (part == 'torso') {
			let c = player ? CFG.SLASH_PLAYER : CFG.SLASH_MOB;
			let chance = Math.min(c[2], c[0] + c[1] * (dmg - CFG.SLASH_MIN_DAMAGE));
			let hit = Math.random() < chance;
			let did = hit && (player ? gutPlayer(e, dir) : gutMob(e, dir));
			log(held + ' hit ' + typeOf(e) + ' torso for ' + dmg.toFixed(1) + ': ' + (did ? 'GUTS OUT' : hit ? 'already gutted' : 'no luck') + ' (' + Math.round(chance * 100) + '% chance)');
			return;
		}
		if (player) { log(held + ' hit ' + typeOf(e) + ' ' + part + ' - blades only take limbs off mobs'); return; }
		if (dmg < CFG.CHOP_MIN_DAMAGE) { log(held + ' hit ' + typeOf(e) + ' ' + part + ' for ' + dmg.toFixed(1) + ' - too light to chop (needs ' + CFG.CHOP_MIN_DAMAGE + '+)'); return; }
		let roll = Math.random() < CFG.CHOP_MOB;
		let did = roll && blowOffMob(e, part, dir, body);
		log(held + ' hit ' + typeOf(e) + ' ' + part + ' for ' + dmg.toFixed(1) + ': ' + (did ? 'LIMB CHOPPED OFF' : roll ? 'no chop (PPs Dismemberment mob or already gone)' : 'no luck') + ' (' + Math.round(CFG.CHOP_MOB * 100) + '% chance)');
	}

	EntityEvents.hurt(function (event) {
		let e = event.entity;
		try {
			let player = isPlayer(e);
			// Forge LivingAttackEvent fires before blocking and hurt immunity are resolved.
			if (player && (MC(e, 'isCreative') || MC(e, 'isSpectator') || knockedOut(e))) return;
			if (MC(e, 'isDamageSourceBlocked', event.source) || Number(e.invulnerableTime) > 10) return;
			let body = global.injuryFusionMobBody;
			if (body == null) { warnOnce('setup', 'mob_body.js did not load'); return; }
			let src = event.source, direct = null, attacker = null;
			try { direct = MC(src, 'getDirectEntity'); } catch (x) { }
			try { attacker = MC(src, 'getEntity'); } catch (x) { }
			if (direct == null || attacker == null) return;
			if (!player && !gutsOK(e, body)) { logOnce('nogore ' + typeOf(e), typeOf(e) + ' has no gore of ours (no guts, or not a body we track)'); return; }
			if (same(direct, attacker)) onBlade(e, player, attacker, src, body, Number(event.damage));
			else if (isBullet(direct)) onPellet(e, player, attacker, src, body);
		} catch (x) {
			warnOnce('hit', x);
		}
	});

	// ---------- guts out: keep bleeding until stitched ----------

	let serverTicks = -1;
	try { ServerEvents.tick(function () { serverTicks++; }); } catch (e) { }
	function secondTick(p, offset) { return serverTicks >= 0 ? serverTicks % 20 == offset : gameTime(p) % 20 == 0; }

	PlayerEvents.tick(function (event) {
		let p = event.player;
		if (!secondTick(p, 17)) return;
		try {
			if (!MC(p, 'isAlive') || MC(p, 'isSpectator') || knockedOut(p)) return;
			let pd = p.persistentData;
			if (!MC(pd, 'contains', K.gutted)) return;
			if (!hasFx(p, 'apocalypsenow:severebleeding')) addFx(p, 'apocalypsenow:severebleeding', 600, 0);
			vanillaFx(p, MobEffects.MOVEMENT_SLOWDOWN, 40, 1);
			let n = Number(MC(pd, 'getInt', K.nag)) + 1;
			MC(pd, 'putInt', K.nag, n);
			if (n % CFG.GUTS_NAG == 1) p.setStatusMessage('§4Your guts are hanging out. §cStitch it shut: suture kit or medical kit.');
		} catch (x) {
			warnOnce('guts tick', x);
		}
	});

	PlayerEvents.respawned(function (event) {
		try {
			let pd = event.player.persistentData;
			MC(pd, 'remove', K.gutted);
			MC(pd, 'remove', K.nag);
		} catch (x) { warnOnce('respawn', x); }
	});

	// medical.js calls this when a suture kit, medical kit, bandage or rags is used on a player (by
	// themselves, or by medic). True if it stitched their stomach shut.
	global.injuryFusionGuts = {
		isGutted: function (p) { return MC(p.persistentData, 'contains', K.gutted); },
		treat: function (patient, itemId, medic) {
			let pd = patient.persistentData;
			if (!MC(pd, 'contains', K.gutted)) return false;
			let self = medic == null || same(medic, patient);
			if (STITCH.indexOf(itemId) < 0) {
				MC(self ? patient : medic, 'tell', '§cThat won\'t hold the guts in. It needs stitching: a suture kit or a medical kit.');
				return false;
			}
			MC(pd, 'remove', K.gutted);
			MC(pd, 'remove', K.nag);
			if (self) MC(patient, 'tell', '§aYou push your guts back in and stitch the wound shut.');
			else {
				MC(patient, 'tell', '§a' + nameOf(medic) + ' pushed your guts back in and stitched the wound shut.');
				MC(medic, 'tell', '§aYou pushed ' + nameOf(patient) + '\'s guts back in and stitched the wound shut.');
			}
			return true;
		}
	};
})();
