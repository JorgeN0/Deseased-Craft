// injury_fusion: a fixed population of zombies instead of mob spawners.
//
// The city generator still marks rooms with spawner blocks. This script takes each one out before you
// get close and remembers the spot with a set number of zombies (2 to 5), like Project Zomboid:
//   - they are placed when you come near, never where a player could see them appear,
//   - once killed they are gone for good, so a building can be cleared,
//   - if you leave them behind, they go back into the spot's count and wait there.
// Zombies are not all kept alive at once: a small city already holds thousands.
//
// Hordes and In Control's outdoor zombies are separate and still arrive from outside.
// Works in old worlds too. Test log: lines starting "[injury_fusion] nests:" in logs/kubejs/server.log.

(function () {
	// @@MC_HELPER begin (copied from base.js)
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
	// @@MC_HELPER end
	// Internal names this file needs on top of the shared list
	MC_SRG.getBlockEntitiesPos = ['m_5928_'];
	MC_SRG.addFreshEntity = ['m_7967_'];
	MC_SRG.setPersistenceRequired = ['m_21530_'];
	MC_SRG.getCurrentDifficultyAt = ['m_6436_'];
	MC_SRG.noCollision = ['m_45756_']; // Entity + AABB avoids Rhino's ambiguous one-argument overload
	MC_SRG.clip = ['m_45547_'];
	MC_SRG.getEyePosition = ['m_146892_'];
	MC_SRG.moveTo = ['m_7678_'];
	MC_SRG.discard = ['m_146870_'];
	MC_SRG.getDifficulty = ['m_46791_'];
	MC_SRG.blockPosition = ['m_20183_'];
	MC_SRG.getTarget = ['m_5448_'];
	MC_SRG.isAlive = ['m_6084_'];
	MC_SRG.isRemoved = ['m_213877_'];
	MC_SRG.isSpectator = ['m_5833_'];
	MC_SRG.put = ['m_128365_'];
	MC_SRG.contains = ['m_128441_'];
	MC_SRG.getString = ['m_128461_'];
	MC_SRG.putString = ['m_128359_'];
	MC_SRG.getCompound = ['m_128469_'];
	MC_SRG.remove = ['m_128473_'];
	MC_SRG.getTag = ['m_41783_'];                 // ItemStack
	MC_SRG.copy = ['m_6426_'];                   // CompoundTag
	MC_SRG.isEmpty = ['m_128456_'];              // CompoundTag
	MC_SRG.getChunkSource = ['m_7726_'];
	MC_SRG.getChunkNow = ['m_7131_'];
	MC_SRG.getAllSlots = ['m_20158_'];
	MC_SRG.hasCustomName = ['m_8077_'];
	MC_SRG.getType = ['m_6662_'];                 // only used on ray results here
	MC_SRG.getX = ['m_20185_', 'm_123341_'];      // entity, block position
	MC_SRG.getY = ['m_20186_', 'm_123342_'];
	MC_SRG.getZ = ['m_20189_', 'm_123343_'];

	let CFG = {
		ENABLED: true,      // false: leave the spawner blocks alone (zombies already placed stay)
		DIMENSION: 'minecraft:overworld', // only here, so blaze spawners in the Nether keep working
		MIN: 2, MAX: 5,     // zombies per spot, picked once when the spot is found
		REACH: 24,          // blocks: spots this close to a player come to life...
		REACH_UP: 8,        // ...if they are also within this many blocks above or below
		SPREAD: 4,          // blocks around the spot they are placed in, the same as the spawners used
		NO_CLOSER: 6,       // never appear closer to a player than this, seen or not
		MAX_ALIVE: 40,      // zombies from spots alive around one player
		PER_SECOND: 6,      // zombies placed per player per second
		TRIES: 12,          // places tried per zombie
		LEAVE: 64,          // blocks from every player at which zombies go back to waiting
		SCAN_CHUNKS: 6,     // how far ahead spawner blocks are taken out
		SCAN_PER_SECOND: 40, // chunks lined up per player per second...
		SCAN_PER_TICK: 2    // ...and searched per tick, so arriving in a city does not stutter
	};
	let LOG = true;
	let HOME = 'if_nest';       // on a zombie: the spot it belongs to
	let GEAR = 'if_nest_gear';  // on a zombie: what it carried when placed
	let STORE = 'if_nests';     // on the server: every spot with zombies left

	let CompoundTag = Java.loadClass('net.minecraft.nbt.CompoundTag');
	let Vec3 = Java.loadClass('net.minecraft.world.phys.Vec3');
	let ClipContext = Java.loadClass('net.minecraft.world.level.ClipContext');
	let ClipBlock = Java.loadClass('net.minecraft.world.level.ClipContext$Block');
	let ClipFluid = Java.loadClass('net.minecraft.world.level.ClipContext$Fluid');
	let MobSpawnType = Java.loadClass('net.minecraft.world.entity.MobSpawnType');
	let ForgeEventFactory = Java.loadClass('net.minecraftforge.event.ForgeEventFactory');
	// VISUAL looks through glass, so nothing appears behind a window you can see through
	let SEE = ClipBlock.valueOf('VISUAL'), NO_FLUID = ClipFluid.valueOf('NONE'), AS_SPAWNER = MobSpawnType.valueOf('SPAWNER');

	let warned = {};
	function warnOnce(what, x) { if (warned[what]) return; warned[what] = 1; console.warn('[injury_fusion] nests ' + what + ': ' + x); }
	function log(m) { if (LOG) console.info('[injury_fusion] nests: ' + m); }

	function levelOf(e) { return typeof e.level == 'function' ? e.level() : e.level; }
	// KubeJS replaces level.dimension with its own property (the dimension's id), so handle both.
	function dimOf(level) { let d = level.dimension; return String(typeof d == 'function' ? MC(MC(level, 'dimension'), 'location') : d); }
	function uuidOf(e) {
		let u = null;
		try { u = e.stringUuid; } catch (x) { }
		if (u == null || typeof u == 'function') u = MC(e, 'getStringUUID');
		return String(u);
	}
	function alive(e) { try { return e != null && !!MC(e, 'isAlive') && !MC(e, 'isRemoved'); } catch (x) { return false; } }
	function px(e) { return Number(MC(e, 'getX')); }
	function py(e) { return Number(MC(e, 'getY')); }
	function pz(e) { return Number(MC(e, 'getZ')); }

	// ---------- The spots, saved with the world ----------
	// One text per chunk: "x,y,z,count,mob;x,y,z,count,mob". Kept in memory after the first read.

	let spots = {};     // "dim|cx|cz" -> [{x, y, z, n, mob, rest}]
	let scanned = {};   // chunks already searched since the world opened
	function store(server) {
		let pd = server.persistentData;
		if (!MC(pd, 'contains', STORE)) MC(pd, 'put', STORE, new CompoundTag());
		return MC(pd, 'getCompound', STORE);
	}
	function chunkKey(dim, x, z) { return dim + '|' + (Math.floor(x) >> 4) + '|' + (Math.floor(z) >> 4); }
	function spotsIn(server, key) {
		if (spots[key]) return spots[key];
		let list = [], text = String(MC(store(server), 'getString', key));
		if (text.length) text.split(';').forEach(function (s) {
			let f = s.split(',');
			list.push({ x: Number(f[0]), y: Number(f[1]), z: Number(f[2]), n: Number(f[3]), mob: f[4], rest: 0 });
		});
		spots[key] = list;
		return list;
	}
	function save(server, key) {
		let list = (spots[key] || []).filter(function (s) { return s.n > 0; });
		spots[key] = list;
		if (list.length) MC(store(server), 'putString', key, list.map(function (s) { return [s.x, s.y, s.z, s.n, s.mob].join(','); }).join(';'));
		else MC(store(server), 'remove', key);
	}
	function addTo(server, key, x, y, z, n, mob) {
		let list = spotsIn(server, key);
		for (let i = 0; i < list.length; i++) if (list[i].x == x && list[i].y == y && list[i].z == z) { list[i].n += n; return; }
		list.push({ x: x, y: y, z: z, n: n, mob: mob, rest: 0 });
	}

	// ---------- Taking the spawner blocks out ----------

	function clearChunk(level, server, dim, cx, cz, chunk) {
		let it = MC(chunk, 'getBlockEntitiesPos').iterator(), found = [];
		while (it.hasNext()) {
			let pos = MC(it, 'next');
			let b = MC(level, 'getBlock', pos);
			if (String(b.id) != 'minecraft:spawner') continue;
			let mob = /SpawnData:\{.*?entity:\{[^{}]*?\bid:"([a-z0-9_.-]+:[a-z0-9_\/.-]+)"/.exec(String(b.entityData));
			if (!mob) { warnOnce('unreadable spawner, left in place', b.entityData); continue; }
			found.push({ b: b, x: Number(MC(pos, 'getX')), y: Number(MC(pos, 'getY')), z: Number(MC(pos, 'getZ')), mob: mob[1] });
		}
		if (!found.length) return;
		let key = dim + '|' + cx + '|' + cz, total = 0;
		found.forEach(function (f) {
			let n = CFG.MIN + Math.floor(Math.random() * (CFG.MAX - CFG.MIN + 1));
			total += n;
			addTo(server, key, f.x, f.y, f.z, n, f.mob);
		});
		save(server, key); // written down first, so a failure below cannot lose a spot
		found.forEach(function (f) { f.b.set('minecraft:air'); });
		log('chunk ' + cx + ' ' + cz + ': took out ' + found.length + ' spawner(s), ' + total + ' zombies waiting');
	}

	// Chunks around the middle one, nearest first
	let RING = [];
	for (let a = -CFG.SCAN_CHUNKS; a <= CFG.SCAN_CHUNKS; a++) for (let b = -CFG.SCAN_CHUNKS; b <= CFG.SCAN_CHUNKS; b++) RING.push([a, b]);
	RING.sort(function (p, q) { return (p[0] * p[0] + p[1] * p[1]) - (q[0] * q[0] + q[1] * q[1]); });

	let cleared = {};   // "dim|cx|cz" of player chunks whose whole ring is searched: nothing left to look for there
	function scanAround(p, level, server, dim) {
		let cx = Math.floor(px(p)) >> 4, cz = Math.floor(pz(p)) >> 4, done = 0, waiting = 0, here = dim + '|' + cx + '|' + cz;
		if (cleared[here]) return;
		let source = MC(level, 'getChunkSource');
		for (let i = 0; i < RING.length && done < CFG.SCAN_PER_SECOND; i++) {
			let x = cx + RING[i][0], z = cz + RING[i][1], key = dim + '|' + x + '|' + z;
			if (scanned[key]) continue;
			// Ready chunks only: asking for one that is still being generated would freeze the game until it is done
			let chunk = MC(source, 'getChunkNow', x, z);
			if (chunk == null) { waiting++; continue; }
			done++;
			scanned[key] = 1; // also when it fails, so one bad chunk is not retried every second
			queue.push({ level: level, server: server, dim: dim, x: x, z: z, key: key });
		}
		if (!waiting && done < CFG.SCAN_PER_SECOND) cleared[here] = 1;
	}
	let queue = [];
	function searchQueued() {
		for (let i = 0; i < CFG.SCAN_PER_TICK && queue.length; i++) {
			let q = queue.shift();
			try {
				let chunk = MC(MC(q.level, 'getChunkSource'), 'getChunkNow', q.x, q.z);
				if (chunk == null) { delete scanned[q.key]; cleared = {}; continue; } // unloaded meanwhile: look again next time
				clearChunk(q.level, q.server, q.dim, q.x, q.z, chunk);
			} catch (e) { warnOnce('chunk ' + q.key, e); }
		}
	}

	// ---------- Placing zombies ----------

	let online = {};    // uuid -> {p, dim, at}: players seen in the last two seconds
	let live = {};      // uuid -> {e, dim}: zombies from spots that are loaded now
	let ticks = 0, quietUntil = 0;

	function playersIn(dim) {
		return Object.keys(online).filter(function (k) {
			if (ticks - online[k].at > 40) { delete online[k]; return false; }
			return online[k].dim == dim;
		}).map(function (k) { return online[k].p; });
	}
	function canSee(level, eye, x, y, z, p) {
		let hit = MC(level, 'clip', new ClipContext(eye, new Vec3(x, y, z), SEE, NO_FLUID, p));
		return String(MC(hit, 'getType')) == 'MISS';
	}
	function hidden(level, players, x, y, z) {
		for (let i = 0; i < players.length; i++) {
			// Where each player is does not change within a tick, so it is read once
			let v = players[i];
			if (!v.eye) { v.x = px(v.p); v.y = py(v.p); v.z = pz(v.p); v.eye = MC(v.p, 'getEyePosition'); }
			let dx = v.x - x, dy = v.y - y, dz = v.z - z;
			if (dx * dx + dy * dy + dz * dz < CFG.NO_CLOSER * CFG.NO_CLOSER) return false;
			if (canSee(level, v.eye, x, y + 1.7, z, v.p) || canSee(level, v.eye, x, y + 0.2, z, v.p)) return false;
		}
		return true;
	}
	// Puts the mob somewhere near the spot: room to stand, floor under it, out of everyone's sight
	function findPlace(level, mob, s, players) {
		let scx = s.x >> 4, scz = s.z >> 4, ready = {}, source = null;
		for (let i = 0; i < CFG.TRIES; i++) {
			let x = s.x + 0.5 + (Math.random() - Math.random()) * CFG.SPREAD;
			let y = s.y + Math.floor(Math.random() * 3) - 1;
			let z = s.z + 0.5 + (Math.random() - Math.random()) * CFG.SPREAD;
			// Spread and the mob's own box can cross a chunk boundary. Check before collision or visibility queries.
			let x0 = Math.floor(x - 0.5) >> 4, x1 = Math.floor(x + 0.5) >> 4;
			let z0 = Math.floor(z - 0.5) >> 4, z1 = Math.floor(z + 0.5) >> 4;
			let ok = true;
			for (let cx = x0; ok && cx <= x1; cx++) for (let cz = z0; ok && cz <= z1; cz++) {
				if (cx == scx && cz == scz) continue;
				let k = cx + ',' + cz;
				if (ready[k] === undefined) {
					if (source == null) source = MC(level, 'getChunkSource');
					ready[k] = MC(source, 'getChunkNow', cx, cz) != null;
				}
				if (!ready[k]) ok = false;
			}
			if (!ok) continue;
			let yaw = Math.random() * 360;
			MC(mob, 'moveTo', x, y - 0.6, z, yaw, 0);
			if (MC(level, 'noCollision', mob, MC(mob, 'getBoundingBox'))) continue; // nothing underfoot
			MC(mob, 'moveTo', x, y, z, yaw, 0);
			if (MC(level, 'noCollision', mob, MC(mob, 'getBoundingBox')) && hidden(level, players, x, y, z)) return true;
		}
		return false;
	}
	function gearOf(e) {
		let it = MC(e, 'getAllSlots').iterator(), gear = [];
		while (it.hasNext()) {
			let stack = MC(it, 'next'), id = String(stack.id);
			// Rhino treats empty stacks as null inside MC().
			let tag = id == 'minecraft:air' ? null : MC(stack, 'getTag');
			if (tag != null) {
				tag = MC(tag, 'copy');
				MC(tag, 'remove', 'Damage');
				if (!MC(tag, 'isEmpty')) id += String(tag);
			}
			gear.push(id);
		}
		return gear.join(',');
	}
	// 'placed', 'nowhere' (no hidden place right now) or 'refused' (another mod said no, e.g. In Control on day one)
	// spare: mobs that found no place, by type. Never added to the world, so the next spot can try with the same one.
	function place(level, s, dim, players, spare) {
		let mob = spare[s.mob] || level.createEntity(s.mob);
		if (mob == null) return 'refused';
		if (!findPlace(level, mob, s, players)) { spare[s.mob] = mob; return 'nowhere'; }
		delete spare[s.mob];
		let home = [dim, s.x, s.y, s.z, s.mob].join(',');
		MC(mob.persistentData, 'putString', HOME, home);
		// The same steps and spawn type as a real spawner, so In Control's city buffs still apply
		ForgeEventFactory.onFinalizeSpawn(mob, level, MC(level, 'getCurrentDifficultyAt', MC(mob, 'blockPosition')), AS_SPAWNER, null, null);
		if (mob.isSpawnCancelled()) return 'refused';
		MC(mob.persistentData, 'putString', GEAR, gearOf(mob));
		MC(mob, 'setPersistenceRequired'); // only this script puts it away
		if (MC(level, 'addFreshEntity', mob)) return 'placed';
		delete live[uuidOf(mob)]; // the event below runs before In Control refuses, so it was already noted as alive
		return 'refused';
	}

	function wake(p, level, server, dim) {
		if (String(MC(level, 'getDifficulty')) == 'PEACEFUL') return;
		let x = px(p), y = py(p), z = pz(p), near = 0, left = CFG.PER_SECOND, R = Math.ceil(CFG.REACH / 16);
		Object.keys(live).forEach(function (k) {
			let e = live[k].e;
			if (live[k].dim == dim && alive(e) && Math.abs(px(e) - x) < CFG.LEAVE && Math.abs(pz(e) - z) < CFG.LEAVE) near++;
		});
		let spare = {};
		let players = playersIn(dim).map(function (q) { return { p: q }; }), pcx = Math.floor(x) >> 4, pcz = Math.floor(z) >> 4;
		for (let cx = pcx - R; cx <= pcx + R; cx++) for (let cz = pcz - R; cz <= pcz + R; cz++) {
			let key = dim + '|' + cx + '|' + cz, changed = false;
			// Only loaded chunks: placing into an unloaded one would lose the zombie
			if (near >= CFG.MAX_ALIVE || left <= 0) return;
			let list = spotsIn(server, key);
			if (!list.length || MC(MC(level, 'getChunkSource'), 'getChunkNow', cx, cz) == null) continue;
			for (let i = 0; i < list.length; i++) {
				let s = list[i], dx = s.x - x, dz = s.z - z;
				if (s.n <= 0 || s.rest > ticks || dx * dx + dz * dz > CFG.REACH * CFG.REACH || Math.abs(s.y - y) > CFG.REACH_UP) continue;
				let put = 0, how = '';
				while (s.n > 0 && left > 0 && near < CFG.MAX_ALIVE) {
					how = place(level, s, dim, players, spare);
					if (how != 'placed') break;
					s.n--; near++; left--; put++; changed = true;
				}
				if (put) log('spot ' + s.x + ' ' + s.y + ' ' + s.z + ': ' + put + ' placed, ' + s.n + ' still waiting');
				if (how == 'refused') { s.rest = ticks + 600; if (ticks >= quietUntil) { quietUntil = ticks + 1200; log('spot ' + s.x + ' ' + s.y + ' ' + s.z + ': another mod refused the spawn (In Control does on the first day), trying again every 30 s'); } }
				else if (how == 'nowhere') s.rest = ticks + 40 + 20 * Math.floor(Math.random() * 4); // 2-5 s, so a full block of rooms does not retry all at once
			}
			if (changed) save(server, key);
		}
	}

	// Also runs when a saved zombie loads again, so it is found after a restart
	EntityEvents.spawned(function (event) {
		let e = event.entity;
		try {
			if (!MC(e.persistentData, 'contains', HOME)) return;
			live[uuidOf(e)] = { e: e, dim: dimOf(levelOf(e)) };
		} catch (x) { warnOnce('tracking', x); }
	});

	// ---------- Putting away the ones left behind ----------

	function putAway(server) {
		let back = 0;
		if (!Object.keys(online).length) return; // nobody has finished joining yet
		Object.keys(live).forEach(function (k) {
			let e = live[k].e, dim = live[k].dim;
			if (!alive(e)) { delete live[k]; return; } // killed, or unloaded and saved with its chunk
			let target = MC(e, 'getTarget');
			if (target != null && alive(target)) return;
			let x = px(e), z = pz(e);
			let close = playersIn(dim).some(function (p) { return Math.abs(px(p) - x) < CFG.LEAVE && Math.abs(pz(p) - z) < CFG.LEAVE; });
			if (close) return;
			// It picked something up (maybe your gear) or was named: it stays in the world with it
			if (MC(e, 'hasCustomName') || gearOf(e) != String(MC(e.persistentData, 'getString', GEAR))) return;
			let f = String(MC(e.persistentData, 'getString', HOME)).split(',');
			let key = chunkKey(f[0], Number(f[1]), Number(f[3]));
			addTo(server, key, Number(f[1]), Number(f[2]), Number(f[3]), 1, f[4]);
			save(server, key);
			delete live[k];
			MC(e, 'discard');
			back++;
		});
		if (back) log(back + ' left behind, back to waiting');
	}

	ServerEvents.tick(function (event) {
		ticks++;
		searchQueued();
		if (!CFG.ENABLED || ticks % 100 != 57) return;
		try { putAway(event.server); } catch (x) { warnOnce('put away', x); }
	});

	PlayerEvents.tick(function (event) {
		let now = ticks % 20;
		if (!CFG.ENABLED || (now != 6 && now != 16)) return;
		let p = event.player;
		try {
			if (MC(p, 'isSpectator')) return;
			let level = levelOf(p), dim = dimOf(level), uuid = uuidOf(p);
			// Everyone is noted first and served half a second later, so nobody's view is forgotten
			if (now == 6) { online[uuid] = { p: p, dim: dim, at: ticks }; return; }
			if (dim != CFG.DIMENSION) return;
			let seen = online[uuid];
			if (!seen || seen.at != ticks - 10 || seen.dim != dim || seen.p !== p) return;
			let server = MC(p, 'getServer');
			scanAround(p, level, server, dim);
			wake(p, level, server, dim);
		} catch (x) { warnOnce('check', x); }
	});
})();
