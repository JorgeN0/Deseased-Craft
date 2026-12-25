// injury_fusion: a realistic base system.
//
//  1. Break-ins: a zombie that's after you and can't reach you smashes the weak block in its way.
//     Glass and panes go in seconds. Wooden doors, trapdoors, fences and planks take longer, less with a crowd.
//     Stone, brick, concrete and metal hold (tags.js). This works inside land claims too.
//     Damaged blocks show cracks and mend after a minute without hits. Right-click a damaged wooden block
//     with planks (or an iron door, iron bars or logs with an iron ingot) to patch it up.
//     Off when the mobGriefing gamerule is false.
//  2. Hordes: horde zombies hit twice as hard and can break iron doors, iron bars and log walls.
//     Hordes already spawns the horde around you, so when you're home it surrounds your base.
//  3. Noise: running machines (Create machines, diesel engines, the IE diesel generator) and gunfire draw zombies.
//     Idle zombies in earshot come to look, and Zombie Awareness gets a sound to track.
//     Gunfire is hooked in startup_scripts/injury_fusion_noise.js. A suppressor cuts the range a lot.
//  4. Secured base: in chunks you've claimed (Open Parties and Claims), zombies don't spawn naturally
//     anywhere lit or under a roof. Open, dark ground inside a claim still spawns them.
(function () {

	// ---- Minecraft method calls ------------------------------------------------------------------
	// KubeJS translates Minecraft's internal method names (like m_7639_) into readable ones (getEntity),
	// but on this pack some translations are missing, and some names are hidden behind KubeJS's own
	// properties (level.dimension). MC(obj, 'name', args...) calls the readable name when it exists,
	// and otherwise tries Minecraft's internal names for that method, remembering which one worked.
	let MC_SRG = {
		cancel: ['m_6204_', 'm_231149_', 'm_87078_', 'm_86966_', 'm_213832_', 'm_18820_'],
		checkSpawn: ['m_58255_'],
		destroyBlock: ['m_7740_', 'm_46961_', 'm_46953_', 'm_177434_', 'm_221190_', 'm_105267_', 'm_9280_'],
		destroyBlockProgress: ['m_6801_', 'm_109774_'],
		dimension: ['m_46472_', 'm_122640_', 'm_88805_'],
		distanceToSqr: ['m_20280_', 'm_20238_', 'm_20275_', 'm_82557_', 'm_82531_', 'm_272282_', 'm_77299_', 'm_164702_', 'm_165914_', 'm_114378_', 'm_114471_'],
		getBlock: ['m_73398_', 'm_61229_', 'm_131730_', 'm_6968_', 'm_183556_', 'm_40614_', 'm_116123_', 'm_60734_', 'm_185031_', 'm_15197_', 'm_15224_', 'm_16302_'],
		getBlockEntities: ['m_62954_', 'm_63292_'],
		getBlockPos: ['m_82425_', 'm_58899_', 'm_119568_', 'm_264582_'],
		getBoundingBox: ['m_20191_', 'm_73547_', 'm_74409_', 'm_192798_', 'm_73601_', 'm_202440_', 'm_59666_', 'm_107277_', 'm_163810_', 'm_74633_', 'm_74598_', 'm_214015_'],
		getCategory: ['m_20674_', 'm_19483_', 'm_46332_', 'm_90646_', 'm_90858_', 'm_146021_', 'm_100455_'],
		getChunk: ['m_6325_', 'm_6522_', 'm_46819_', 'm_46865_', 'm_47167_', 'm_47185_', 'm_59947_', 'm_284303_', 'm_7316_', 'm_186411_', 'm_104479_', 'm_7587_', 'm_62227_'],
		getEntities: ['m_142646_', 'm_6249_', 'm_261153_', 'm_260826_', 'm_142425_', 'm_260813_', 'm_261178_', 'm_143280_', 'm_63293_', 'm_156792_', 'm_156845_', 'm_188348_', 'm_260830_', 'm_91461_', 'm_238399_', 'm_260822_', 'm_261111_', 'm_261191_', 'm_45933_'],
		getGameTime: ['m_46467_', 'm_133358_', 'm_6793_'],
		getId: ['m_19879_', 'm_7060_', 'm_49956_', 'm_41393_', 'm_7447_', 'm_138327_', 'm_6423_', 'm_135015_', 'm_41060_', 'm_46392_', 'm_35965_', 'm_19459_', 'm_46328_', 'm_131496_', 'm_269462_', 'm_126656_', 'm_19028_', 'm_125897_', 'm_22209_', 'm_18860_', 'm_10446_', 'm_29247_', 'm_77981_', 'm_36446_', 'm_117963_', 'm_83633_', 'm_108943_', 'm_78187_', 'm_37781_', 'm_129582_', 'm_131524_', 'm_131624_', 'm_131685_', 'm_131854_', 'm_131975_', 'm_132219_', 'm_179025_', 'm_30985_', 'm_132825_', 'm_179715_', 'm_179732_', 'm_133192_', 'm_31405_', 'm_133430_', 'm_133545_', 'm_133795_', 'm_133901_', 'm_134102_', 'm_262504_', 'm_132492_', 'm_63755_', 'm_82221_', 'm_262452_', 'm_223681_', 'm_264516_', 'm_28820_', 'm_30869_', 'm_91618_', 'm_142980_', 'm_149242_', 'm_269016_', 'm_7295_', 'm_41236_', 'm_77999_', 'm_6445_', 'm_166618_', 'm_142016_', 'm_77787_', 'm_77877_', 'm_107011_', 'm_105150_', 'm_264249_'],
		getLevelData: ['m_6106_', 'm_245503_'],
		getLootTable: ['m_5743_', 'm_60589_', 'm_278676_', 'm_214142_'],
		getNavigation: ['m_21573_'],
		getNearestPlayer: ['m_5788_', 'm_45946_', 'm_45949_', 'm_45941_', 'm_45930_', 'm_45924_'],
		getPlayerId: ['m_131606_', 'm_179078_', 'm_133527_', 'm_100618_'],
		getRespawnDimension: ['m_8963_'],
		getRespawnPosition: ['m_8961_'],
		getServer: ['m_7654_', 'm_20194_', 'm_81377_', 'm_183377_', 'm_7873_', 'm_9722_'],
		getSpeed: ['m_6113_', 'm_6624_'],
		getStringUUID: ['m_20149_'],
		getTarget: ['m_5448_', 'm_77406_', 'm_26420_', 'm_134589_', 'm_179603_', 'm_59443_', 'm_147799_'],
		getType: ['m_6095_', 'm_6458_', 'm_6012_', 'm_6662_', 'm_76152_', 'm_58903_', 'm_6671_', 'm_20743_', 'm_210000_', 'm_6772_', 'm_12859_', 'm_131508_', 'm_142587_', 'm_141948_', 'm_6751_', 'm_7162_', 'm_257962_', 'm_142510_', 'm_35560_', 'm_84868_', 'm_9428_', 'm_266204_', 'm_6953_', 'm_195645_', 'm_132277_', 'm_132628_', 'm_141961_', 'm_7940_', 'm_142624_', 'm_142680_', 'm_119795_', 'm_142280_', 'm_7319_', 'm_27177_', 'm_168638_', 'm_142002_', 'm_207234_', 'm_6158_', 'm_6637_', 'm_276855_', 'm_166759_', 'm_142249_', 'm_86041_', 'm_27319_', 'm_13883_', 'm_77803_', 'm_43228_', 'm_142659_', 'm_5713_', 'm_171928_', 'm_48754_', 'm_119832_', 'm_169538_', 'm_129397_'],
		getX: ['m_121983_', 'm_20185_', 'm_20165_', 'm_45592_', 'm_123341_', 'm_252754_', 'm_131500_', 'm_7772_', 'm_174743_', 'm_123156_', 'm_190348_', 'm_132149_', 'm_121371_', 'm_214969_', 'm_131527_', 'm_131607_', 'm_132132_', 'm_195717_', 'm_132314_', 'm_132349_', 'm_132591_', 'm_132818_', 'm_133094_', 'm_133459_', 'm_133548_', 'm_134129_', 'm_134199_', 'm_97315_', 'm_85447_', 'm_168734_', 'm_14993_', 'm_110085_', 'm_84951_', 'm_77804_', 'm_118225_', 'm_94326_', 'm_16208_', 'm_100169_', 'm_97211_'],
		getY: ['m_122008_', 'm_20186_', 'm_20227_', 'm_123342_', 'm_252907_', 'm_131501_', 'm_7780_', 'm_174744_', 'm_123157_', 'm_121372_', 'm_131528_', 'm_131608_', 'm_132133_', 'm_132315_', 'm_132594_', 'm_132821_', 'm_133460_', 'm_133549_', 'm_134140_', 'm_134202_', 'm_162110_', 'm_97314_', 'm_85448_', 'm_14994_', 'm_110086_', 'm_84952_', 'm_77805_', 'm_114158_', 'm_118226_', 'm_94327_', 'm_16245_', 'm_100170_', 'm_97232_'],
		getZ: ['m_122015_', 'm_20189_', 'm_20246_', 'm_45602_', 'm_123343_', 'm_131502_', 'm_7778_', 'm_123158_', 'm_190354_', 'm_132152_', 'm_121373_', 'm_214971_', 'm_131529_', 'm_131609_', 'm_132134_', 'm_195718_', 'm_132316_', 'm_132352_', 'm_132595_', 'm_132822_', 'm_133097_', 'm_133461_', 'm_133550_', 'm_134146_', 'm_134203_', 'm_16247_'],
		hasChunk: ['m_7232_', 'm_63682_', 'm_5563_'],
		hasTag: ['m_41782_'],
		inflate: ['m_82400_', 'm_82377_'],
		isAlive: ['m_6084_', 'm_107276_'],
		isCreative: ['m_7500_', 'm_46408_', 'm_257552_', 'm_9295_'],
		isFriendly: ['m_21609_'],
		isInvertedHealAndHarm: ['m_21222_'],
		isPlayer: ['m_230897_'],
		isSpectator: ['m_5833_'],
		level: ['m_9236_', 'm_159774_', 'm_226058_'],
		location: ['m_135782_', 'm_52651_', 'm_118330_', 'm_222697_', 'm_271757_'],
		moveTo: ['m_20035_', 'm_20219_', 'm_7678_', 'm_6027_', 'm_5624_', 'm_26519_', 'm_26536_'],
		next: ['m_64707_', 'm_213766_', 'm_261203_', 'm_13972_'],
		overworld: ['m_129783_', 'm_255226_', 'm_246737_', 'm_226420_', 'm_255262_', 'm_194807_'],
		saveWithoutMetadata: ['m_187482_'],
		shrink: ['m_41774_', 'm_44186_'],
		size: ['m_128440_', 'm_13562_', 'm_203632_', 'm_188144_', 'm_140394_', 'm_253001_', 'm_156849_', 'm_160741_', 'm_105445_', 'm_210590_', 'm_164683_', 'm_142732_', 'm_196292_', 'm_146355_', 'm_253046_', 'm_100158_'],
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
		SCAN_RADIUS: 24,           // blocks around each player checked for zombies trying to get in
		MOVE_EPS: 0.35,            // moved less than this in a second = pressing against something
		STUCK_SECONDS: 2,          // how long a zombie has to be stuck before it starts smashing
		REACH: 2.0,                // closer than this to its target = just attacking you, not stuck
		DECAY_TICKS: 1200,         // damage on a block mends after a minute with no hits
		HORDE_POWER: 2,
		HORDE_LOOT_PREFIX: 'deceasedcraft:entity/',
		HOME_RADIUS: 64,           // within this many blocks of your bed = you're home
		GRIEF_RECHECK_TICKS: 1200,
		MACHINE_SCAN_EVERY: 100,   // ticks between machine noise checks
		MACHINE_CHUNKS: 2,         // chunk radius around each player checked for machines
		MAX_RESPONDERS: 24         // most zombies one noise sends to investigate
	};

	// hp = zombie-seconds of smashing. hordeOnly blocks can't be broken by an ordinary zombie.
	let TIERS = [
		{ tag: 'injury_fusion:zombie_bash/flimsy', hp: 4, hordeOnly: false, hit: 'minecraft:block.glass.hit', brk: '', repair: '' },
		{ tag: 'injury_fusion:zombie_bash/wood', hp: 20, hordeOnly: false, hit: 'minecraft:entity.zombie.attack_wooden_door', brk: 'minecraft:entity.zombie.break_wooden_door', repair: 'minecraft:planks' },
		{ tag: 'injury_fusion:zombie_bash/heavy', hp: 120, hordeOnly: true, hit: 'minecraft:entity.zombie.attack_iron_door', brk: 'minecraft:entity.zombie.break_wooden_door', repair: 'minecraft:iron_ingot' }
	];

	// range = how far zombies hear it; sense = strength of the Zombie Awareness sound
	let NOISE = {
		engine: { range: 64, sense: 60 },
		machine: { range: 32, sense: 30 },
		gun: { range: 80, sense: 100 },
		gunQuiet: { range: 16, sense: 15 },
		breakIn: { range: 24, sense: 20 }
	};
	let MACHINES = [
		{ re: /^createdieselgenerators:.*engine/, kind: 'engine', test: 'speed' },
		{ re: /^create:powered_shaft$/, kind: 'engine', test: 'speed' },
		{ re: /^create:(mechanical_press|mechanical_mixer|crushing_wheel|millstone|mechanical_drill|mechanical_saw|encased_fan|mechanical_crafter|deployer|mechanical_pump)$/, kind: 'machine', test: 'speed' },
		{ re: /^immersiveengineering:diesel_generator$/, kind: 'engine', test: 'active' }
	];

	let SERVER_CLAIM = '00000000-0000-0000-0000-000000000000';
	let EXPIRED_CLAIM = '00000000-0000-0000-0000-000000000001';

	function tryLoad(name) {
		try { return Java.loadClass(name); } catch (e) { console.warn('[injury_fusion] ' + name + ' not available: ' + e); return null; }
	}
	let PAC = tryLoad('xaero.pac.common.server.api.OpenPACServerAPI');
	let ZA = tryLoad('com.corosus.zombieawareness.ZAUtil');
	let SENSE = tryLoad('com.corosus.zombieawareness.EnumSenseType');
	let Vec3d = tryLoad('org.joml.Vector3d');
	let AABB = tryLoad('net.minecraft.world.phys.AABB');

	let mobs = {};        // entity id -> { x, y, z, still, checkedAt, seen }
	let damage = {};      // 'dim|x|y|z' -> { dmg, last, crack, id, level, pos }
	let chunkScan = {};   // 'dim|cx|cz' -> tick
	let homeWarned = {};  // player uuid -> tick
	let warned = {};
	let griefOk = true, griefCheckedAt = -1e9, lastPrune = -1e9;

	function warnOnce(what, e) {
		if (warned[what]) return;
		warned[what] = true;
		console.warn('[injury_fusion] ' + what + ' failed: ' + e);
	}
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
	function now(e) { return gameTicks(MC(e, 'getServer')); }
	function levelOf(e) { return typeof e.level == 'function' ? MC(e, 'level') : e.level; }
	// KubeJS replaces level.dimension with its own property (a ResourceLocation), so handle both.
	function dimRL(level) { let d = level.dimension; return (typeof d == "function") ? MC(MC(level, 'dimension'), 'location') : d; }
	function dimOf(level) { return String(dimRL(level)); }
	function damageBlock(b) { return String(MC(b.properties, 'get', 'half')) == 'upper' ? b.down : b; }
	function posKey(level, pos) { return dimOf(level) + '|' + MC(pos, 'getX') + '|' + MC(pos, 'getY') + '|' + MC(pos, 'getZ'); }

	function isZombie(e) {
		if (e == null || typeof e.getTarget != 'function' || typeof e.isInvertedHealAndHarm != 'function') return false;
		if (MC(e, 'isPlayer') || !MC(e, 'isAlive') || !MC(e, 'isInvertedHealAndHarm')) return false;
		return !/(skeleton|stray|wither|phantom|bogged)/.test(String(e.type));
	}
	function isHordeMob(e) {
		try {
			let lt = MC(e, 'getLootTable');
			return lt != null && String(lt).indexOf(CFG.HORDE_LOOT_PREFIX) == 0;
		} catch (err) { return false; }
	}
	function griefAllowed(p, t) {
		if (t - griefCheckedAt >= CFG.GRIEF_RECHECK_TICKS) {
			griefCheckedAt = t;
			try { griefOk = Number(MC(p, 'getServer').runCommandSilent('gamerule mobGriefing')) != 0; } catch (e) { griefOk = true; }
		}
		return griefOk;
	}
	function sound(level, pos, id) {
		MC(level, 'getServer').runCommandSilent('execute in ' + dimOf(level) + ' run playsound ' + id + ' hostile @a '
			+ (MC(pos, 'getX') + 0.5) + ' ' + (MC(pos, 'getY') + 0.5) + ' ' + (MC(pos, 'getZ') + 0.5) + ' 1 ' + (0.8 + Math.random() * 0.3).toFixed(2));
	}
	function crackId(key) { // a fake breaker id per block, so each block shows its own cracks
		let h = 0;
		for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) | 0;
		return -1000 - (Math.abs(h) % 1000000000);
	}

	// ---------- 1 + 2. Break-ins ----------

	function tierOf(b, horde) {
		for (let i = 0; i < TIERS.length; i++) {
			if (MC(b, 'hasTag', TIERS[i].tag)) return (TIERS[i].hordeOnly && !horde) ? null : TIERS[i];
		}
		return null;
	}

	// The weak block right in front of the zombie, on the way to its target
	function blockInTheWay(level, e, target, horde) {
		let dx = MC(target, 'getX') - MC(e, 'getX'), dz = MC(target, 'getZ') - MC(e, 'getZ');
		let len = Math.sqrt(dx * dx + dz * dz);
		if (len < 0.01) return null;
		dx /= len; dz /= len;
		let bx = Math.floor(MC(e, 'getX')), bz = Math.floor(MC(e, 'getZ')), by = Math.floor(MC(e, 'getY') + 0.05);
		let ax = Math.floor(MC(e, 'getX') + dx * 0.9), az = Math.floor(MC(e, 'getZ') + dz * 0.9);
		let cols = [[ax, az]];
		if (ax != bx && az != bz) { cols.push([ax, bz]); cols.push([bx, az]); }
		for (let c = 0; c < cols.length; c++) {
			for (let dy = 0; dy <= 1; dy++) {
				let b = MC(level, 'getBlock', cols[c][0], by + dy, cols[c][1]);
				let tier = tierOf(b, horde);
				if (!tier) continue;
				return { block: damageBlock(b), tier: tier };
			}
		}
		return null;
	}

	function bash(level, hit, power, t) {
		let b = hit.block, tier = hit.tier, pos = b.pos;
		let key = posKey(level, pos);
		let id = String(b.id);
		let d = damage[key];
		if (!d || d.id != id) d = damage[key] = { dmg: 0, last: t, crack: crackId(key), id: id, level: level, pos: pos, hp: tier.hp };
		d.dmg += power;
		d.last = t;
		sound(level, pos, tier.hit);
		if (d.dmg < tier.hp) {
			MC(level, 'destroyBlockProgress', d.crack, pos, Math.min(9, Math.floor(d.dmg / tier.hp * 10)));
			return;
		}
		MC(level, 'destroyBlockProgress', d.crack, pos, -1);
		delete damage[key];
		MC(level, 'destroyBlock', pos, false);
		if (tier.brk) sound(level, pos, tier.brk);
		makeNoise(level, MC(pos, 'getX') + 0.5, MC(pos, 'getY') + 0.5, MC(pos, 'getZ') + 0.5, NOISE.breakIn);
	}

	function scanBashers(p, t) {
		if (!griefAllowed(p, t)) return;
		let level = levelOf(p);
		let list = MC(level, 'getEntities', p, MC(MC(p, 'getBoundingBox'), 'inflate', CFG.SCAN_RADIUS));
		for (let i = 0; i < MC(list, 'size'); i++) {
			let e = list.get(i);
			if (!isZombie(e)) continue;
			let target = MC(e, 'getTarget');
			if (target == null || !MC(target, 'isPlayer')) continue;
			let id = String(MC(e, 'getId'));
			let m = mobs[id];
			if (!m) { mobs[id] = { x: MC(e, 'getX'), y: MC(e, 'getY'), z: MC(e, 'getZ'), still: 0, checkedAt: t, seen: t }; continue; }
			if (t - m.checkedAt < 15) continue; // another player's scan already handled it this second
			let moved = Math.abs(MC(e, 'getX') - m.x) + Math.abs(MC(e, 'getY') - m.y) + Math.abs(MC(e, 'getZ') - m.z);
			m.x = MC(e, 'getX'); m.y = MC(e, 'getY'); m.z = MC(e, 'getZ'); m.checkedAt = t; m.seen = t;
			if (moved > CFG.MOVE_EPS || MC(e, 'distanceToSqr', target) <= CFG.REACH * CFG.REACH) { m.still = 0; continue; }
			m.still++;
			let horde = isHordeMob(e);
			if (m.still < (horde ? 1 : CFG.STUCK_SECONDS)) continue;
			let hit = blockInTheWay(level, e, target, horde);
			if (hit) bash(level, hit, horde ? CFG.HORDE_POWER : 1, t);
		}
	}

	function prune(t) {
		if (t - lastPrune < 100) return;
		lastPrune = t;
		let keys = Object.keys(damage);
		for (let i = 0; i < keys.length; i++) {
			let d = damage[keys[i]];
			if (t - d.last <= CFG.DECAY_TICKS) continue;
			try { MC(d.level, 'destroyBlockProgress', d.crack, d.pos, -1); } catch (e) { /* level unloaded */ }
			delete damage[keys[i]];
		}
		keys = Object.keys(mobs);
		for (let i = 0; i < keys.length; i++) if (t - mobs[keys[i]].seen > 400) delete mobs[keys[i]];
		keys = Object.keys(chunkScan);
		for (let i = 0; i < keys.length; i++) if (t - chunkScan[keys[i]] > 2400) delete chunkScan[keys[i]];
	}

	// Breaking or replacing a block clears its damage
	BlockEvents.broken(event => {
		let key = posKey(event.level, damageBlock(event.block).pos);
		let d = damage[key];
		if (!d) return;
		try { MC(d.level, 'destroyBlockProgress', d.crack, d.pos, -1); } catch (e) { /* ignore */ }
		delete damage[key];
	});

	// Patch up a damaged block: planks for wood, an iron ingot for iron doors, bars and logs
	BlockEvents.rightClicked(event => {
		if (String(event.hand) != 'MAIN_HAND') return;
		let block = damageBlock(event.block);
		let key = posKey(event.level, block.pos);
		let d = damage[key];
		if (!d) return;
		let tier = null;
		for (let i = 0; i < TIERS.length; i++) if (MC(block, 'hasTag', TIERS[i].tag)) tier = TIERS[i];
		if (!tier || !tier.repair) return;
		let item = event.item;
		let ok = tier.repair.indexOf('minecraft:planks') == 0 ? MC(item, 'hasTag', tier.repair) : String(item.id) == tier.repair;
		if (!ok) return;
		let p = event.player;
		d.dmg = Math.max(0, d.dmg - tier.hp / 2);
		if (!MC(p, 'isCreative')) MC(item, 'shrink', 1);
		let t = now(p);
		d.last = t;
		if (d.dmg <= 0) {
			MC(d.level, 'destroyBlockProgress', d.crack, d.pos, -1);
			delete damage[key];
			p.setStatusMessage('§aPatched up.');
		} else {
			MC(d.level, 'destroyBlockProgress', d.crack, d.pos, Math.min(9, Math.floor(d.dmg / tier.hp * 10)));
			p.setStatusMessage('§ePatched some of the damage. One more should do it.');
		}
		sound(d.level, d.pos, 'minecraft:block.wood.place');
		MC(event, 'cancel'); // must be last: it ends the handler. Stops the planks being placed.
	});

	// ---------- 3. Noise ----------

	function makeNoise(level, x, y, z, n) {
		if (ZA && SENSE && Vec3d) {
			try { ZA.spawnOrBuffSenseAtPos(level, new Vec3d(x, y, z), SENSE.SOUND, n.sense); } catch (e) { warnOnce('Zombie Awareness noise', e); }
		}
		if (!AABB) return 0;
		let r = n.range, sent = 0;
		let list = MC(level, 'getEntities', null, new AABB(x - r, y - 24, z - r, x + r, y + 24, z + r));
		for (let i = 0; i < MC(list, 'size') && sent < CFG.MAX_RESPONDERS; i++) {
			let e = list.get(i);
			if (!isZombie(e) || MC(e, 'getTarget') != null) continue;
			let d2 = MC(e, 'distanceToSqr', x, y, z);
			if (d2 > r * r || d2 < 64) continue;
			try { if (MC(MC(e, 'getNavigation'), 'moveTo', x, y, z, 1.0)) sent++; } catch (err) { warnOnce('noise pathing', err); }
		}
		return sent;
	}
	// For startup_scripts/injury_fusion_noise.js (gunfire)
	let recentNoise = {}, recentNoiseCount = 0;
	global.injuryFusionNoise = function (level, x, y, z, quiet) {
		// Automatic fire and mobs shooting send many shots from one spot; the first one in 1.5 s already
		// wakes every zombie in range, so the rest skip the (large) search for zombies.
		if (serverTicks >= 0) {
			let key = dimOf(level) + '|' + Math.floor(x / 8) + ',' + Math.floor(y / 8) + ',' + Math.floor(z / 8) + (quiet ? 'q' : '');
			if (recentNoise[key] !== undefined && serverTicks - recentNoise[key] < 30) return 0;
			recentNoise[key] = serverTicks;
			if (++recentNoiseCount > 256) {
				Object.keys(recentNoise).forEach(function (k) { if (serverTicks - recentNoise[k] >= 30) delete recentNoise[k]; });
				recentNoiseCount = Object.keys(recentNoise).length;
			}
		}
		try { return makeNoise(level, x, y, z, quiet ? NOISE.gunQuiet : NOISE.gun); } catch (e) { warnOnce('gunfire noise', e); return 0; }
	};

	function machineKind(level, be) {
		let id = String(MC(level, 'getBlock', MC(be, 'getBlockPos')).id);
		for (let i = 0; i < MACHINES.length; i++) {
			let m = MACHINES[i];
			if (!m.re.test(id)) continue;
			if (m.test == 'speed') return (typeof be.getSpeed == 'function' && Math.abs(MC(be, 'getSpeed')) > 0) ? m : null;
			return /active:1b/.test(String(MC(be, 'saveWithoutMetadata'))) ? m : null;
		}
		return null;
	}

	function scanMachines(p, t) {
		let level = levelOf(p);
		let dim = dimOf(level);
		let pcx = Math.floor(MC(p, 'getX')) >> 4, pcz = Math.floor(MC(p, 'getZ')) >> 4, R = CFG.MACHINE_CHUNKS;
		for (let cx = pcx - R; cx <= pcx + R; cx++) {
			for (let cz = pcz - R; cz <= pcz + R; cz++) {
				let key = dim + '|' + cx + '|' + cz;
				if (key in chunkScan && t - chunkScan[key] < CFG.MACHINE_SCAN_EVERY - 10) continue;
				chunkScan[key] = t;
				if (!MC(level, 'hasChunk', cx, cz)) continue;
				let loudest = null, where = null;
				let it = MC(MC(level, 'getChunk', cx, cz), 'getBlockEntities').values().iterator();
				while (it.hasNext()) {
					let be = MC(it, 'next');
					let m = null;
					try { m = machineKind(level, be); } catch (e) { warnOnce('machine check', e); }
					if (m && (!loudest || NOISE[m.kind].range > NOISE[loudest.kind].range)) { loudest = m; where = MC(be, 'getBlockPos'); }
				}
				if (loudest) makeNoise(level, MC(where, 'getX') + 0.5, MC(where, 'getY') + 0.5, MC(where, 'getZ') + 0.5, NOISE[loudest.kind]);
			}
		}
	}


	// Cheap once-a-second gate: a counter bumped by the server tick, so players are not asked for the
	// game clock 20 times a second. Each script uses its own offset to spread the work over the second.
	let serverTicks = -1;
	try { ServerEvents.tick(function () { serverTicks++; }); } catch (e) { } // without it, the old clock check is used
	function secondTick(p, offset) { return serverTicks >= 0 ? serverTicks % 20 == offset : now(p) % 20 == 0; }

	PlayerEvents.tick(event => {
		let p = event.player;
		let tc = Number(p.tickCount);
		if (tc !== tc) tc = serverTicks; // tickCount not readable: use the server counter
		if (tc % 20 != 10 && tc % CFG.MACHINE_SCAN_EVERY != 50) return;
		if (MC(p, 'isSpectator')) return;
		let t = now(p);
		prune(t);
		if (tc % 20 == 10) {
			try { scanBashers(p, t); } catch (e) { warnOnce('break-in check', e); }
		}
		if (tc % CFG.MACHINE_SCAN_EVERY == 50) {
			try { scanMachines(p, t); } catch (e) { warnOnce('machine noise', e); }
		}
	});

	// Horde warning when you're home
	EntityEvents.spawned(event => {
		let e = event.entity;
		if (!isZombie(e) || !isHordeMob(e)) return;
		let level = event.level;
		let p = MC(level, 'getNearestPlayer', e, 160);
		if (p == null) return;
		let t = now(p);
		let uuid = String(MC(p, 'getStringUUID'));
		if (uuid in homeWarned && t - homeWarned[uuid] < 6000) return;
		let home = MC(p, 'getRespawnPosition');
		if (home == null || String(MC(MC(p, 'getRespawnDimension'), 'location')) != dimOf(level)) return;
		if (MC(p, 'distanceToSqr', MC(home, 'getX') + 0.5, MC(home, 'getY'), MC(home, 'getZ') + 0.5) > CFG.HOME_RADIUS * CFG.HOME_RADIUS) return;
		homeWarned[uuid] = t;
		MC(p, 'tell', '§4The horde is closing in on your base. §7They\'ll smash through doors and windows. Stone walls and iron doors hold longest.');
	});

	// ---------- 4. Secured base ----------

	function claimedByPlayer(level, x, z) {
		if (!PAC) return false;
		try {
			let c = PAC.get(MC(level, 'getServer')).getServerClaimsManager().get(dimRL(level), x >> 4, z >> 4);
			if (c == null) return false;
			let owner = String(MC(c, 'getPlayerId'));
			return owner != SERVER_CLAIM && owner != EXPIRED_CLAIM;
		} catch (e) { warnOnce('claim lookup', e); return false; }
	}

	EntityEvents.checkSpawn(event => {
		if (String(event.type) != 'NATURAL') return;
		let e = event.entity;
		try { if (MC(MC(MC(e, 'getType'), 'getCategory'), 'isFriendly')) return; } catch (err) { return; }
		let b = event.block;
		if (b.getBlockLight() < 1 && b.getCanSeeSky()) return; // dark and open: spawns as normal
		if (!claimedByPlayer(event.level, Math.floor(event.x), Math.floor(event.z))) return;
		MC(event, 'cancel'); // must be last
	});
})();
