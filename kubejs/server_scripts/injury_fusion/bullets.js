// priority: 0
// Injury Fusion, part 4: gunshot wounds (works alongside medical.js and limbs.js).
//
//  - Getting shot by any TaCZ gun (another player, or an armed mob) can leave the bullet lodged in
//    your chest, an arm or a leg; you're told where. Some go straight through instead. A bulletproof
//    vest can stop chest hits and a ballistic helmet head hits. Head hits never lodge: they graze.
//  - While a bullet is in you, the wound keeps tearing open, the limb works badly (a leg slows you,
//    an arm tires you, the chest weakens you) and after 10 minutes the wound goes bad (infected).
//  - Carve it out: hold a scalpel (or a knife, which is worse) and right-click to see your bullets
//    and pick one, then sneak + right-click to dig it out. Surgical clamps in your other hand make it
//    far more likely to come out. Painkillers or morphine first take most of the pain and damage;
//    alcohol on the wound first keeps it clean. You can't cut into the arm holding the blade.
//  - On someone else: right-click them with the scalpel to pick a bullet, then sneak + right-click.
//    They have to crouch to show they agree.
//  - The hole left behind (or a bullet that went straight through) keeps bleeding until you patch
//    it: a bandage, suture kit, medical kit or rags, anything that stops the bleeding.
//  - Cutting off a limb takes any bullets in it with it.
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
		getBbHeight: ['m_20206_'],
		getDamageValue: ['m_41773_'],
		getDeltaMovement: ['m_20184_'],
		getDescriptionId: ['m_41778_', 'm_7705_', 'm_20675_', 'm_5524_', 'm_5671_', 'm_19576_', 'm_44704_', 'm_22087_', 'm_19481_', 'm_46331_', 'm_46274_'],
		getDirectEntity: ['m_7640_'],
		getDuration: ['m_19557_', 'm_132011_', 'm_7235_', 'm_19748_', 'm_264595_'],
		getEncodeId: ['m_20078_'],
		getEntity: ['m_6815_', 'm_8791_', 'm_81373_', 'm_7639_', 'm_8118_', 'm_90592_', 'm_82443_', 'm_61174_', 'm_246794_', 'm_132094_', 'm_132519_', 'm_132901_', 'm_132969_', 'm_133059_', 'm_133210_', 'm_134681_', 'm_91452_', 'm_156819_', 'm_156812_', 'm_15630_', 'm_147481_', 'm_193113_'],
		getGameProfile: ['m_36316_', 'm_134774_', 'm_92548_', 'm_269239_'],
		getGameTime: ['m_46467_', 'm_133358_', 'm_6793_'],
		getHealth: ['m_21223_', 'm_133247_'],
		getInt: ['m_128451_', 'm_128763_', 'm_142683_', 'm_46215_', 'm_14059_', 'm_17228_', 'm_17231_'],
		getItemBySlot: ['m_6844_'],
		getLevelData: ['m_6106_', 'm_245503_'],
		getLong: ['m_128454_', 'm_216113_'],
		getMainArm: ['m_5737_'],
		getMainHandItem: ['m_21205_'],
		getMaxDamage: ['m_41776_', 'm_41462_'],
		getMsgId: ['m_19385_'],
		getName: ['m_7755_', 'm_122433_', 'm_49954_', 'm_7626_', 'm_122477_', 'm_61708_', 'm_6940_', 'm_20751_', 'm_12676_', 'm_83320_', 'm_157821_', 'm_41065_', 'm_46405_', 'm_5758_', 'm_87512_', 'm_5987_', 'm_21607_', 'm_37998_', 'm_43492_', 'm_64208_', 'm_81284_', 'm_126666_', 'm_22214_', 'm_18861_', 'm_18902_', 'm_18886_', 'm_38429_', 'm_6082_', 'm_113177_', 'm_45439_', 'm_85566_', 'm_229241_', 'm_156038_', 'm_266355_', 'm_224194_', 'm_36447_', 'm_84874_', 'm_83620_', 'm_164909_', 'm_210604_', 'm_175372_', 'm_134403_', 'm_134634_', 'm_134588_', 'm_133311_', 'm_90860_', 'm_133476_', 'm_59442_', 'm_176020_', 'm_7812_', 'm_132493_', 'm_15548_', 'm_173365_', 'm_7869_', 'm_87447_', 'm_105400_', 'm_108223_', 'm_120639_', 'm_130861_', 'm_227989_', 'm_91621_', 'm_92546_', 'm_97597_', 'm_229091_', 'm_86097_', 'm_165849_', 'm_149253_', 'm_47758_', 'm_48072_', 'm_41241_', 'm_85551_', 'm_85599_', 'm_267597_', 'm_237348_', 'm_237440_', 'm_61151_', 'm_87713_', 'm_102556_', 'm_77810_', 'm_77783_', 'm_193808_', 'm_146020_', 'm_167607_', 'm_121654_', 'm_130649_', 'm_15064_', 'm_6055_', 'm_67726_', 'm_86075_', 'm_126435_', 'm_126468_', 'm_119082_', 'm_37800_', 'm_127546_', 'm_129210_', 'm_172571_', 'm_173046_', 'm_110022_'],
		getOffhandItem: ['m_21206_'],
		getServer: ['m_7654_', 'm_20194_', 'm_81377_', 'm_183377_', 'm_7873_', 'm_9722_'],
		getString: ['m_128461_', 'm_130668_', 'm_128778_', 'm_97040_', 'm_119968_'],
		getStringUUID: ['m_20149_'],
		getX: ['m_121983_', 'm_20185_', 'm_20165_', 'm_45592_', 'm_123341_', 'm_252754_', 'm_131500_', 'm_7772_', 'm_174743_', 'm_123156_', 'm_190348_', 'm_132149_', 'm_121371_', 'm_214969_', 'm_131527_', 'm_131607_', 'm_132132_', 'm_195717_', 'm_132314_', 'm_132349_', 'm_132591_', 'm_132818_', 'm_133094_', 'm_133459_', 'm_133548_', 'm_134129_', 'm_134199_', 'm_97315_', 'm_85447_', 'm_168734_', 'm_14993_', 'm_110085_', 'm_84951_', 'm_77804_', 'm_118225_', 'm_94326_', 'm_16208_', 'm_100169_', 'm_97211_'],
		getY: ['m_122008_', 'm_20186_', 'm_20227_', 'm_123342_', 'm_252907_', 'm_131501_', 'm_7780_', 'm_174744_', 'm_123157_', 'm_121372_', 'm_131528_', 'm_131608_', 'm_132133_', 'm_132315_', 'm_132594_', 'm_132821_', 'm_133460_', 'm_133549_', 'm_134140_', 'm_134202_', 'm_162110_', 'm_97314_', 'm_85448_', 'm_14994_', 'm_110086_', 'm_84952_', 'm_77805_', 'm_114158_', 'm_118226_', 'm_94327_', 'm_16245_', 'm_100170_', 'm_97232_'],
		getYRot: ['m_146908_', 'm_90590_', 'm_237567_', 'm_132596_', 'm_132823_', 'm_134131_', 'm_134204_'],
		getZ: ['m_122015_', 'm_20189_', 'm_20246_', 'm_45602_', 'm_123343_', 'm_131502_', 'm_7778_', 'm_123158_', 'm_190354_', 'm_132152_', 'm_121373_', 'm_214971_', 'm_131529_', 'm_131609_', 'm_132134_', 'm_195718_', 'm_132316_', 'm_132352_', 'm_132595_', 'm_132822_', 'm_133097_', 'm_133461_', 'm_133550_', 'm_134146_', 'm_134203_', 'm_16247_'],
		hurt: ['m_220157_', 'm_6469_', 'm_31141_', 'm_31120_'],
		id: ['m_260927_', 'm_262377_', 'm_106984_', 'm_261006_', 'm_260796_'],
		isAlive: ['m_6084_', 'm_107276_'],
		isBlocking: ['m_21254_'],
		isCreative: ['m_7500_', 'm_46408_', 'm_257552_', 'm_9295_'],
		isDamageSourceBlocked: ['m_21275_'],
		isDamageableItem: ['m_41763_'],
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
		setDamageValue: ['m_41721_'],
		setHealth: ['m_21153_'],
		shaped: ['m_245327_', 'm_246608_'],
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
		LODGE_CHANCE: 0.7,            // otherwise the bullet goes straight through
		VEST_STOP: 0.7,               // a bulletproof vest stops a chest hit
		HELMET_STOP: 0.6,             // a ballistic helmet stops a head hit
		MAX_PER_PART: 3,
		HIT_COOLDOWN_TICKS: 5,        // one wound per burst of shotgun pellets
		REOPEN_TICKS: 1800,           // a lodged bullet tears the wound open again every 90 s...
		REOPEN_TICKS_CHEST: 1200,     // ...60 s in the chest
		ROT_SECONDS: 600,             // 10 min with a bullet in you and the wound gets infected
		SURGERY_COOLDOWN_TICKS: 20,
		SELECT_TICKS: 1200,           // how long a medic's choice of bullet is remembered

		// Chance the bullet comes out on one try
		CHANCE: { scalpel: 0.5, knife: 0.3 },
		CHANCE_CLAMPS: { scalpel: 0.95, knife: 0.7 },
		MEDIC_BONUS: 0.15,            // someone else doing it can see what they're doing
		SELF_CHEST_PENALTY: 0.2,      // digging in your own chest is hard

		// Health lost per try (never kills you)
		CUT_DAMAGE: { scalpel: 3, knife: 5 },
		CHEST_EXTRA: 1,
		NUMB_DAMAGE: 1,               // on painkillers or morphine
		SCALPEL_BREAK_CHANCE: 0.2     // if the scalpel has no durability bar: chance it snaps per use
	};

	let SCALPEL = 'apocalypsenow:scalpel';
	let CLAMPS = 'apocalypsenow:surgicalclamps';
	let BLEEDING = ['apocalypsenow:bleeding', 'attributeslib:bleeding'];
	let SEVERE = ['apocalypsenow:severebleeding'];
	let PAINKILLER_EFFECTS = ['apocalypsenow:painkillerseffect', 'legendarysurvivaloverhaul:painkiller'];
	let BULLET_NBT = "{display:{Name:'{\"text\":\"Extracted Bullet\",\"italic\":false}',Lore:['{\"text\":\"Dug out of a gunshot wound.\",\"color\":\"gray\",\"italic\":true}']}}";

	let PARTS = [
		{ key: 'chest', label: 'chest', limb: null, arm: null },
		{ key: 'left_arm', label: 'left arm', limb: 'cripple_player$isLeftArmDisabled', arm: 'LEFT' },
		{ key: 'right_arm', label: 'right arm', limb: 'cripple_player$isRightArmDisabled', arm: 'RIGHT' },
		{ key: 'left_leg', label: 'left leg', limb: 'cripple_player$isLeftLegDisabled', arm: null },
		{ key: 'right_leg', label: 'right leg', limb: 'cripple_player$isRightLegDisabled', arm: null }
	];

	// Per-player saved data. wound, woundAt, wasBleeding, sepStage, sepAt, numbUntil and interactAt
	// are shared with medical.js and limbs.js.
	let K = {
		bullets: 'if_bullets',        // one digit per PARTS entry: how many bullets are lodged there
		open: 'if_bullet_open',       // holes still to be patched
		reopenAt: 'if_bullet_reopen_at',
		rot: 'if_bullet_rot',
		hitAt: 'if_bullet_hit_at',
		sel: 'if_bullet_sel',         // which of your own bullets you picked
		surgeryAt: 'if_surgery_at',
		pt: 'if_bullet_pt',           // medic: whose bullet...
		ptPart: 'if_bullet_pt_part',  // ...and which one
		ptAt: 'if_bullet_pt_at',
		wound: 'if_wound',
		woundAt: 'if_wound_at',
		wasBleeding: 'if_was_bleeding',
		sepStage: 'if_sep_stage',
		sepAt: 'if_sep_at',
		numbUntil: 'if_numb_until',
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
	function nameOf(p) { return String(MC(MC(p, 'getGameProfile'), 'getName')); }
	function uuidOf(p) { return String(MC(p, 'getStringUUID')); }
	function run(p, cmd) { return MC(p, 'getServer').runCommandSilent(cmd); }

	let HR = (function () {
		try { return Java.loadClass('net.blay09.mods.hardcorerevival.api.HardcoreRevivalAPI'); } catch (e) { return null; }
	})();
	function knockedOut(p) {
		if (HR == null) return false;
		try { return !!HR.isKnockedOut(p); } catch (e) { return false; }
	}
	let EquipmentSlot = (function () {
		try { return Java.loadClass('net.minecraft.world.entity.EquipmentSlot'); } catch (e) { return null; }
	})();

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
	function keepFx(p, id, amp) {
		let e = getFx(p, id);
		if (e == null || Number(MC(e, 'getAmplifier')) < amp || Number(MC(e, 'getDuration')) < 40) giveFx(p, id, 5, amp);
	}
	function isNumb(p) {
		for (let i = 0; i < PAINKILLER_EFFECTS.length; i++) if (hasFx(p, PAINKILLER_EFFECTS[i])) return true;
		return now(p) < Number(MC(p.persistentData, 'getLong', K.numbUntil));
	}
	function sound(p, id) {
		run(p, 'execute at ' + nameOf(p) + ' run playsound ' + id + ' player @a ~ ~ ~ 1 1');
	}
	// Surgery hurts but never kills
	function cut(p, amount) {
		let hp = Number(MC(p, 'getHealth'));
		MC(p, 'setHealth', Math.max(1, hp - amount));
		sound(p, 'minecraft:entity.player.hurt');
	}

	function armorId(p, slot) {
		try { return String(MC(p, 'getItemBySlot', EquipmentSlot[slot]).id); } catch (e) { return ''; }
	}
	function limbMissing(p, part) {
		if (!part.limb) return false;
		try { return !!p[part.limb](); } catch (e) { return false; }
	}

	// Bullet counts, one digit per part
	function bullets(pd) {
		let s = String(MC(pd, 'getString', K.bullets));
		while (s.length < PARTS.length) s += '0';
		return s;
	}
	function countAt(pd, i) { return Number(bullets(pd).charAt(i)); }
	function setCount(pd, i, n) {
		let s = bullets(pd);
		s = s.substring(0, i) + Math.max(0, Math.min(9, n)) + s.substring(i + 1);
		if (/^0+$/.test(s)) MC(pd, 'remove', K.bullets); else MC(pd, 'putString', K.bullets, s);
	}
	function total(pd) {
		let s = bullets(pd), n = 0;
		for (let i = 0; i < s.length; i++) n += Number(s.charAt(i));
		return n;
	}
	function partIndex(key) {
		for (let i = 0; i < PARTS.length; i++) if (PARTS[i].key == key) return i;
		return -1;
	}
	function listBullets(pd) {
		let out = [];
		for (let i = 0; i < PARTS.length; i++) {
			let n = countAt(pd, i);
			if (n > 0) out.push(PARTS[i].label + (n > 1 ? ' x' + n : ''));
		}
		return out.join(', ');
	}
	// The next part (after `from`) that has a bullet in it
	function nextLodged(pd, from) {
		for (let k = 1; k <= PARTS.length; k++) {
			let i = (from + k + PARTS.length) % PARTS.length;
			if (countAt(pd, i) > 0) return i;
		}
		return -1;
	}

	function toolKind(id) {
		if (id == SCALPEL) return 'scalpel';
		if (/knife/.test(id) && !/spear|utensil|throw/.test(id)) return 'knife';
		return null;
	}
	function otherHandId(m, hand) {
		try { return String((hand == 'MAIN_HAND' ? MC(m, 'getOffhandItem') : MC(m, 'getMainHandItem')).id); } catch (e) { return ''; }
	}
	function toolArm(m, hand) {
		let mainArm = String(MC(MC(m, 'getMainArm'), 'name'));
		return hand == 'MAIN_HAND' ? mainArm : (mainArm == 'RIGHT' ? 'LEFT' : 'RIGHT');
	}
	function wearTool(m, stack) {
		if (MC(m, 'isCreative')) return;
		try {
			if (MC(stack, 'isDamageableItem')) {
				let d = Number(MC(stack, 'getDamageValue')) + 1;
				if (d >= Number(MC(stack, 'getMaxDamage'))) {
					MC(stack, 'shrink', 1);
					sound(m, 'minecraft:entity.item.break');
				} else MC(stack, 'setDamageValue', d);
				return;
			}
		} catch (e) { }
		if (Math.random() < CFG.SCALPEL_BREAK_CHANCE) {
			MC(stack, 'shrink', 1);
			sound(m, 'minecraft:entity.item.break');
			MC(m, 'tell', '§7The blade snapped.');
		}
	}

	// ---------- getting shot ----------

	function entityId(e) {
		try { let t = e.type; if (t != null) return String(t); } catch (x) { }
		try { return String(MC(e, 'getEncodeId')); } catch (x) { }
		return '';
	}
	function isBullet(e) {
		if (e == null) return false;
		try { if (/bullet/i.test(String(e.getClass().getSimpleName()))) return true; } catch (x) { }
		return /bullet/.test(entityId(e));
	}
	// The bullet entity if this damage is a gunshot (null when it's a gunshot without one), else false
	function gunshot(src) {
		let d = null, a = null, msg = '';
		try { d = MC(src, 'getDirectEntity'); } catch (x) { }
		try { a = MC(src, 'getEntity'); } catch (x) { }
		if (isBullet(d)) return d;
		if (isBullet(a)) return a;
		try { msg = String(MC(src, 'getMsgId')); } catch (x) { }
		if (msg.indexOf('tacz.bullet') == 0) return null;
		return false;
	}

	function num(v, k) {
		try { return Number(v[k]()); } catch (e) { }
		try { return Number(v[k]); } catch (e) { }
		return 0;
	}

	// Where on the body the bullet hit: head, chest, left_arm, right_arm, left_leg or right_leg
	function hitPart(p, bullet) {
		if (bullet == null) {
			let r = Math.random();
			return r < 0.4 ? 'chest' : r < 0.55 ? 'left_arm' : r < 0.7 ? 'right_arm' : r < 0.85 ? 'left_leg' : 'right_leg';
		}
		let px = Number(MC(p, 'getX')), py = Number(MC(p, 'getY')), pz = Number(MC(p, 'getZ'));
		let h = Number(MC(p, 'getBbHeight')) || 1.8;
		let bx = Number(MC(bullet, 'getX')), by = Number(MC(bullet, 'getY')), bz = Number(MC(bullet, 'getZ'));
		let v = MC(bullet, 'getDeltaMovement');
		let vx = num(v, 'x'), vy = num(v, 'y'), vz = num(v, 'z');
		// Follow the bullet's path to where it passes closest to the player's middle
		let vh2 = vx * vx + vz * vz;
		let s = vh2 > 1e-6 ? -((bx - px) * vx + (bz - pz) * vz) / vh2 : 0;
		s = Math.max(-1.5, Math.min(1.5, s));
		let hx = bx + vx * s, hy = by + vy * s, hz = bz + vz * s;

		let rel = Math.max(0, Math.min(1, (hy - py) / h));
		if (rel >= 0.76) return 'head';
		let yaw = 0;
		try { yaw = Number(p.yBodyRot); } catch (e) { }
		if (!isFinite(yaw)) yaw = Number(MC(p, 'getYRot'));
		let rad = yaw * 3.141592653589793 /* no Math.PI in this Rhino */ / 180;
		let lat = (hx - px) * -Math.cos(rad) + (hz - pz) * -Math.sin(rad); // > 0: the player's right
		let side = lat > 0.03 ? 'right' : lat < -0.03 ? 'left' : (Math.random() < 0.5 ? 'right' : 'left'); // dead centre: either leg
		if (rel < 0.42) return side + '_leg';
		return Math.abs(lat) > 0.17 ? side + '_arm' : 'chest';
	}

	function onShot(p, part, t) {
		let pd = p.persistentData;
		if (part == 'head') {
			if (/bullet_helmet|ballistic/.test(armorId(p, 'HEAD')) && Math.random() < CFG.HELMET_STOP) {
				giveFx(p, 'minecraft:nausea', 4, 0);
				MC(p, 'tell', '§eYour helmet stopped a bullet. §7Your ears are ringing.');
				return;
			}
			giveFx(p, 'apocalypsenow:bleeding', 30, 0);
			giveFx(p, 'minecraft:nausea', 8, 0);
			giveFx(p, 'minecraft:blindness', 2, 0);
			MC(p, 'tell', '§cA bullet grazed your head. §7You\'re seeing double, and it\'s bleeding.');
			return;
		}
		let i = partIndex(part);
		let label = PARTS[i].label;
		if (part == 'chest' && /bulletproo/.test(armorId(p, 'CHEST')) && Math.random() < CFG.VEST_STOP) {
			giveFx(p, 'minecraft:slowness', 3, 1);
			MC(p, 'tell', '§eYour vest caught the bullet. §7It still feels like getting kicked by a horse.');
			return;
		}
		if (limbMissing(p, PARTS[i])) {
			MC(p, 'tell', '§7The bullet hit where your ' + label + ' used to be. Nothing there for it to lodge in.');
			return;
		}
		if (Math.random() < CFG.LODGE_CHANCE && countAt(pd, i) < CFG.MAX_PER_PART) {
			if (total(pd) == 0) MC(pd, 'putInt', K.rot, 0);
			setCount(pd, i, countAt(pd, i) + 1);
			MC(pd, 'putLong', K.reopenAt, t);
			giveFx(p, 'apocalypsenow:bleeding', 45, 0);
			giveFx(p, 'apocalypsenow:pain', 20, 0);
			MC(p, 'tell', '§cYou\'ve been shot in the ' + label + ' and the bullet\'s still in there. '
				+ '§7Dig it out with a scalpel (surgical clamps help), then patch the wound.');
		} else {
			MC(pd, 'putInt', K.open, Number(MC(pd, 'getInt', K.open)) + 1);
			giveFx(p, 'apocalypsenow:bleeding', 600, 0);
			giveFx(p, 'apocalypsenow:pain', 15, 0);
			MC(p, 'tell', '§cA bullet went straight through your ' + label + '. '
				+ '§7Nothing to dig out, but it won\'t stop bleeding until you patch it: bandage, suture kit or medical kit.');
		}
	}

	EntityEvents.hurt(event => {
		let p = event.entity;
		if (!MC(p, 'isPlayer') || MC(p, 'isCreative') || MC(p, 'isSpectator')) return;
		let bullet = gunshot(event.source);
		if (bullet === false) return;
		if (knockedOut(p)) return;
		try { if (MC(p, 'isDamageSourceBlocked', event.source)) return; } catch (e) { }
		try { if (Number(p.invulnerableTime) > 10) return; } catch (e) { } // this hit won't land
		let pd = p.persistentData;
		let t = now(p);
		if (MC(pd, 'contains', K.hitAt) && t - Number(MC(pd, 'getLong', K.hitAt)) < CFG.HIT_COOLDOWN_TICKS) return;
		MC(pd, 'putLong', K.hitAt, t);
		onShot(p, hitPart(p, bullet), t);
	});

	// ---------- living with it ----------


	// Cheap once-a-second gate: a counter bumped by the server tick, so players are not asked for the
	// game clock 20 times a second. Each script uses its own offset to spread the work over the second.
	let serverTicks = -1;
	try { ServerEvents.tick(function () { serverTicks++; }); } catch (e) { } // without it, the old clock check is used
	function secondTick(p, offset) { return serverTicks >= 0 ? serverTicks % 20 == offset : now(p) % 20 == 0; }

	PlayerEvents.tick(event => {
		let p = event.player;
		if (!secondTick(p, 3)) return; // once a second
		let t = now(p);
		if (!MC(p, 'isAlive') || MC(p, 'isSpectator')) return;
		let pd = p.persistentData;
		if (!MC(pd, 'contains', K.bullets) && !MC(pd, 'contains', K.open)) return;
		if (knockedOut(p)) return;

		let bleeding = anyFx(p, BLEEDING);
		let severe = anyFx(p, SEVERE);

		// A hole is patched once something has stopped the bleeding
		if (MC(pd, 'contains', K.open) && !bleeding && !severe) {
			MC(pd, 'remove', K.open);
			MC(p, 'tell', '§aThe bullet wound is patched. §7Keep it clean.');
		}

		// Losing a limb takes its bullets with it
		for (let i = 0; i < PARTS.length; i++) {
			if (countAt(pd, i) > 0 && limbMissing(p, PARTS[i])) setCount(pd, i, 0);
		}
		if (total(pd) == 0) {
			MC(pd, 'remove', K.rot); MC(pd, 'remove', K.reopenAt); MC(pd, 'remove', K.sel);
			return;
		}

		let chest = countAt(pd, 0) > 0;
		let arms = countAt(pd, 1) + countAt(pd, 2) > 0;
		let legL = countAt(pd, 3) > 0, legR = countAt(pd, 4) > 0;
		if (legL || legR) keepFx(p, 'minecraft:slowness', legL && legR ? 1 : 0);
		if (arms) keepFx(p, 'minecraft:mining_fatigue', 0);
		if (chest) keepFx(p, 'minecraft:weakness', 0);

		// The wound keeps tearing open around the bullet
		let every = chest ? CFG.REOPEN_TICKS_CHEST : CFG.REOPEN_TICKS;
		if (bleeding || severe) MC(pd, 'putLong', K.reopenAt, t);
		else if (t - Number(MC(pd, 'getLong', K.reopenAt)) >= every) {
			MC(pd, 'putLong', K.reopenAt, t);
			giveFx(p, 'apocalypsenow:bleeding', 30, 0);
			giveFx(p, 'apocalypsenow:pain', 15, 0);
			let where = PARTS[nextLodged(pd, -1)].label;
			MC(p, 'tell', '§cThe bullet in your ' + where + ' shifts and the wound tears open again. §7It has to come out.');
		}

		// Left in long enough, the wound goes bad
		let rot = Number(MC(pd, 'getInt', K.rot)) + 1;
		if (rot >= CFG.ROT_SECONDS) {
			rot = 0;
			if (String(MC(pd, 'getString', K.wound)) != 'infected') {
				MC(pd, 'putString', K.wound, 'infected');
				MC(pd, 'putInt', K.sepStage, 1);
				MC(pd, 'putLong', K.sepAt, t);
				MC(p, 'tell', '§6The wound around the bullet has gone bad: it\'s infected. §eGet the bullet out, and take antibiotics.');
			}
		}
		MC(pd, 'putInt', K.rot, rot);
	});

	// ---------- carving it out ----------

	// One try at getting the bullet at PARTS[i] out of p. m is whoever holds the blade (may be p).
	function extract(m, p, i, kind, hand, stack) {
		let self = uuidOf(m) == uuidOf(p);
		let pd = p.persistentData;
		let t = now(p);
		let part = PARTS[i];
		let clamps = otherHandId(m, hand) == CLAMPS;

		let chance = (clamps ? CFG.CHANCE_CLAMPS : CFG.CHANCE)[kind];
		if (!self) chance += CFG.MEDIC_BONUS;
		else if (part.key == 'chest') chance -= CFG.SELF_CHEST_PENALTY;
		chance = Math.max(0.05, Math.min(0.98, chance));

		let numb = isNumb(p);
		cut(p, numb ? CFG.NUMB_DAMAGE : CFG.CUT_DAMAGE[kind] + (part.key == 'chest' ? CFG.CHEST_EXTRA : 0));
		if (!numb) {
			giveFx(p, 'apocalypsenow:pain', 40, 0);
			giveFx(p, 'minecraft:nausea', 6, 0);
		}
		wearTool(m, stack);

		let whose = self ? 'your ' : nameOf(p) + '\'s ';
		if (Math.random() >= chance) {
			giveFx(p, 'apocalypsenow:bleeding', 40, 0);
			if (kind == 'knife' && Math.random() < 0.2) giveFx(p, 'apocalypsenow:severebleeding', 10, 0);
			let tip = clamps ? '' : ' §8Surgical clamps in your other hand would help.';
			let scream = !self && !numb ? ' while they scream' : '';
			MC(m, 'tell', '§cYou dig into ' + whose + part.label + scream + ' but can\'t get a grip on the bullet. §7It\'s still in there.' + tip);
			if (!self) MC(p, 'tell', '§c' + nameOf(m) + ' dug into your ' + part.label + ' but couldn\'t get the bullet out.');
			return;
		}

		setCount(pd, i, countAt(pd, i) - 1);
		if (total(pd) == 0) { MC(pd, 'remove', K.rot); MC(pd, 'remove', K.reopenAt); MC(pd, 'remove', K.sel); }

		// The hole left behind: clean if you cleaned it first and used a scalpel, dirty otherwise
		let w = String(MC(pd, 'getString', K.wound));
		if (kind == 'scalpel' && w == 'clean') MC(pd, 'putBoolean', K.wasBleeding, true); // medical.js: not a new wound
		else if (w != 'infected') {
			MC(pd, 'putString', K.wound, 'dirty');
			MC(pd, 'putLong', K.woundAt, t);
		}
		MC(pd, 'putInt', K.open, Number(MC(pd, 'getInt', K.open)) + 1);
		giveFx(p, 'apocalypsenow:severebleeding', 15, 0);
		giveFx(p, 'apocalypsenow:bleeding', 600, 0);
		p.give(Item.of('minecraft:iron_nugget', BULLET_NBT));
		sound(p, 'minecraft:entity.item.pickup');

		let left = total(pd);
		let patch = ' §7Now patch the hole: bandage, suture kit or medical kit.';
		let more = left > 0 ? ' §e' + left + ' more still in: ' + listBullets(pd) + '.' : '';
		if (self) MC(p, 'tell', '§aYou pulled the bullet out of your ' + part.label + '.' + patch + more);
		else {
			MC(m, 'tell', '§aYou pulled the bullet out of ' + nameOf(p) + '\'s ' + part.label + '.' + patch + more);
			MC(p, 'tell', '§a' + nameOf(m) + ' pulled the bullet out of your ' + part.label + '.' + patch + more);
		}
	}

	// On yourself
	ItemEvents.rightClicked(event => {
		let p = event.player;
		let kind = toolKind(String(event.item.id));
		if (!kind) return;
		let pd = p.persistentData;
		let t = now(p);
		// Just used on another player: medical.js and limbs.js cancel this click
		if (MC(pd, 'contains', K.interactAt) && t - Number(MC(pd, 'getLong', K.interactAt)) <= 1) return;
		if (total(pd) == 0) return; // nothing to dig out: leave the item's normal use alone

		let hand = String(MC(event.hand, 'name'));
		let sel = partIndex(String(MC(pd, 'getString', K.sel)));
		if (!MC(p, 'isShiftKeyDown')) {
			let i = nextLodged(pd, sel);
			MC(pd, 'putString', K.sel, PARTS[i].key);
			MC(p, 'tell', '§eBullets in you: ' + listBullets(pd) + '. §7Picked: ' + PARTS[i].label
				+ '. Sneak + right-click to dig it out' + (kind == 'knife' ? ' (a scalpel would be cleaner)' : '') + '.');
			MC(event, 'cancel'); // must be last
		}
		if (t - Number(MC(pd, 'getLong', K.surgeryAt)) < CFG.SURGERY_COOLDOWN_TICKS) MC(event, 'cancel');
		let i = sel >= 0 && countAt(pd, sel) > 0 ? sel : nextLodged(pd, -1);
		if (PARTS[i].arm != null && PARTS[i].arm == toolArm(p, hand)) {
			MC(p, 'tell', '§7You can\'t cut into your ' + PARTS[i].label + ' with the blade in that hand. Switch hands, or get someone to do it.');
			MC(event, 'cancel');
		}
		MC(pd, 'putLong', K.surgeryAt, t);
		extract(p, p, i, kind, hand, event.item);
		MC(event, 'cancel');
	});

	// On someone else: they have to crouch
	ItemEvents.entityInteracted(event => {
		let m = event.player;
		let p = event.target;
		let kind = toolKind(String(event.item.id));
		if (!kind || p == null || !MC(p, 'isPlayer') || uuidOf(p) == uuidOf(m)) return;
		let mpd = m.persistentData;
		let pd = p.persistentData;
		let t = now(m);
		if (total(pd) == 0) {
			if (kind != 'scalpel') return;
			MC(m.persistentData, 'putLong', K.interactAt, t);
			MC(m, 'tell', '§7' + nameOf(p) + ' has no bullets in them.');
			MC(event, 'cancel');
		}
		MC(mpd, 'putLong', K.interactAt, t); // stops the same click also counting as using it on yourself

		let pid = uuidOf(p);
		let picked = String(MC(mpd, 'getString', K.pt)) == pid && t - Number(MC(mpd, 'getLong', K.ptAt)) < CFG.SELECT_TICKS
			? partIndex(String(MC(mpd, 'getString', K.ptPart))) : -1;
		if (!MC(m, 'isShiftKeyDown')) {
			let i = nextLodged(pd, picked);
			MC(mpd, 'putString', K.pt, pid);
			MC(mpd, 'putString', K.ptPart, PARTS[i].key);
			MC(mpd, 'putLong', K.ptAt, t);
			MC(m, 'tell', '§eBullets in ' + nameOf(p) + ': ' + listBullets(pd) + '. §7Picked: ' + PARTS[i].label
				+ '. Sneak + right-click to dig it out; they have to crouch.');
			MC(event, 'cancel');
		}
		if (!MC(p, 'isShiftKeyDown')) {
			MC(m, 'tell', '§7' + nameOf(p) + ' has to crouch to let you cut into them.');
			MC(p, 'tell', '§e' + nameOf(m) + ' wants to dig a bullet out of you. §7Crouch if you agree.');
			MC(event, 'cancel');
		}
		if (t - Number(MC(mpd, 'getLong', K.surgeryAt)) < CFG.SURGERY_COOLDOWN_TICKS) MC(event, 'cancel');
		let i = picked >= 0 && countAt(pd, picked) > 0 ? picked : nextLodged(pd, -1);
		MC(mpd, 'putLong', K.surgeryAt, t);
		extract(m, p, i, kind, String(MC(event.hand, 'name')), event.item);
		MC(event, 'cancel');
	});

	// Surgical clamps: the pack had removed them along with their handle part, so they get a simpler recipe.
	ServerEvents.recipes(event => {
		MC(MC(event, 'shaped', 'apocalypsenow:surgicalclamps', [' N', 'IN', 'S '], {
			N: 'minecraft:iron_nugget',
			I: 'minecraft:iron_ingot',
			S: 'minecraft:stick'
		}), 'id', 'injury_fusion:surgical_clamps');
	});

	// ---------- fresh start after death ----------
	PlayerEvents.respawned(event => {
		let pd = event.player.persistentData;
		[K.bullets, K.open, K.reopenAt, K.rot, K.hitAt, K.sel, K.surgeryAt, K.pt, K.ptPart, K.ptAt].forEach(k => MC(pd, 'remove', k));
	});
})();
