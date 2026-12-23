package realcities;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Random;

/**
 * Decides what every chunk of a city and of the farmland around it is: road, building, open ground or field. Knows
 * nothing about Minecraft, so it can be tested and drawn offline (see test/Draw.java).
 *
 * Main roads run straight through city and farmland about every 16 chunks. What lies between four of them (an area) is
 * planned as one piece. How it is cut up depends on the distance from the centre (zone) and on the region: American
 * grid, Middle Eastern quarters with lanes, Nordic and Soviet superblocks, small East Asian blocks, Mediterranean
 * blocks around a courtyard. A block belongs to one zone, so zones change at a street and not along a line of their own.
 *
 * The plan depends only on the seed and on what World answers, never on the order in which chunks are asked for.
 */
public final class Planner {
	public static final int WILD = 0, STREET = 1, BUILDING = 2, OPEN = 3, FIELD = 4;
	/** Zones from the outline to the middle. SHOPS is only a style: lots on main roads. RURAL is the farmland. */
	public static final int EDGE = 0, SUBURB = 1, INNER = 2, CORE = 3, SHOPS = 4, RURAL = 5;
	/** Added to the zone when a large building for an old quarter is asked for */
	public static final int OLD = 10;
	public static final int N = 0, E = 1, S = 2, W = 3;

	/** Distance between main roads. Highways can only be on multiples of 32 (highwayDistanceMask 31), which are always main roads. */
	static final int PITCH = 16;

	/** From this value of World.centre on, a block is suburb, inner city, downtown. Below 0 it is farmland. */
	public static final float[] ZONE_FROM = { 0.0f, 0.1f, 0.47f, 0.8f };

	/** From this city factor of Lost Cities on it is a city. Farmland reaches down to cityThreshold of the profile. */
	static final float CITY_FROM = 0.34f;

	/** Street level: y of level 0, and height of one level */
	public static final int GROUND = 71, STEP = 6;
	/** So many areas around it have a say in the level of an area */
	private static final int SMOOTH = 3;
	/** Ground that is this much higher or lower than the streets of its area stays as it is */
	static final int TOO_STEEP = 15;

	/**
	 * How a region builds. Arrays go by zone (edge, suburb, inner, core).
	 * lng, shrt: longest and shortest side of a block in chunks. multi: part of a block for large buildings.
	 * built: chance that a lot on a street has a building. shop: chance that a lot on a main road is a shop.
	 * old: chance that an area is an old quarter with lanes. superblock: chance that an area has no through streets.
	 */
	public record Region(String id, int[] lng, int[] shrt, float[] multi, float[] built, float[] shop, float[] old, float[] superblock, float culDeSac) { }

	private static final float[] NONE = { 0, 0, 0, 0 };
	public static final Region[] REGIONS = {
		new Region("american", new int[] { 9, 8, 6, 5 }, new int[] { 2, 2, 3, 4 }, new float[] { 0.25f, 0.2f, 0.45f, 0.7f },
			new float[] { 0.5f, 0.88f, 0.93f, 0.96f }, new float[] { 0.25f, 0.45f, 0.6f, 0.15f }, NONE, NONE, 0.4f),
		new Region("middle_east", new int[] { 8, 7, 6, 5 }, new int[] { 2, 2, 3, 4 }, new float[] { 0.2f, 0.15f, 0.4f, 0.6f },
			new float[] { 0.5f, 0.92f, 0.95f, 0.96f }, new float[] { 0.3f, 0.5f, 0.7f, 0.25f }, new float[] { 0.15f, 0.35f, 0.7f, 0.15f }, NONE, 0.2f),
		new Region("nordic", new int[] { 9, 8, 7, 6 }, new int[] { 2, 2, 4, 4 }, new float[] { 0.2f, 0.15f, 0.5f, 0.6f },
			new float[] { 0.45f, 0.75f, 0.85f, 0.95f }, new float[] { 0.15f, 0.25f, 0.35f, 0.15f }, NONE, new float[] { 0, 0.15f, 0.75f, 0 }, 0.4f),
		new Region("east_asia", new int[] { 7, 5, 4, 4 }, new int[] { 2, 2, 2, 3 }, new float[] { 0.15f, 0.1f, 0.3f, 0.6f },
			new float[] { 0.6f, 0.97f, 0.98f, 0.98f }, new float[] { 0.35f, 0.7f, 0.85f, 0.4f }, NONE, NONE, 0.25f),
		new Region("mediterranean", new int[] { 8, 7, 6, 6 }, new int[] { 2, 3, 5, 5 }, new float[] { 0.15f, 0.1f, 0.3f, 0.5f },
			new float[] { 0.5f, 0.9f, 0.98f, 0.98f }, new float[] { 0.25f, 0.5f, 0.65f, 0.3f }, NONE, NONE, 0.15f),
	};
	public static final int AMERICAN = 0, MIDDLE_EAST = 1, NORDIC = 2, EAST_ASIA = 3, MEDITERRANEAN = 4;

	public interface World {
		/** 0 at the outline of a city, rising toward its middle; below 0 in the farmland around it, down to -1 */
		float centre(int x, int z);
		/** Can this chunk be city or farmland at all (land, biome)? */
		boolean city(int x, int z);
		/** Height of the natural ground */
		int ground(int x, int z);
		/** Index in REGIONS */
		int region(int x, int z);
		/** Must stay free of buildings, for example a subway entrance */
		boolean reserved(int x, int z);
		/** A building of one chunk for this style whose front faces the given side, if it has such a one */
		Lot single(int region, int style, Random r, int side);
		/** A building of several chunks for this style, or null */
		Lot multi(int region, int style, Random r);
		/** A piece of an old quarter whose lane leaves it on the given sides (bits 1 N, 2 E, 4 S, 8 W), or null if the region has none */
		String lane(int region, int sides, boolean market, Random r);
		/** Name of what grows on a field, or null for land that is left alone. near: close to the city */
		String field(int region, boolean near, Random r);
	}

	/** front: the side with the entrance, or -1 when it does not matter */
	public record Lot(String id, int w, int d, int front) { }

	/**
	 * main: on a main road. building: building id, or for a FIELD the name of what grows there.
	 * ox, oz: position within a building or field of w by d chunks. region: index in REGIONS.
	 */
	public record Cell(int kind, int style, boolean main, String building, int ox, int oz, int w, int d, int region) { }

	private final long seed;
	private final World world;
	private final Map<Long, Integer> grounds = new HashMap<>();
	private final Map<Long, Area> areas = new LinkedHashMap<>(64, 0.75f, true) {
		@Override
		protected boolean removeEldestEntry(Map.Entry<Long, Area> e) {
			return size() > 256;
		}
	};

	public Planner(long seed, World world) {
		this.seed = seed;
		this.world = world;
	}

	/** What to put in this chunk. WILD means that it is neither city nor farmland after all. */
	public Cell cell(int x, int z) {
		Cell c = raw(x, z);
		// Outside the built-up city, a street that leads past nothing is left out. A main road may cross open land.
		if (c.kind == STREET && (c.style == EDGE || c.style == RURAL)) {
			int reach = c.main ? 3 : 1;
			for (int dx = -reach; dx <= reach; dx++) {
				for (int dz = -reach; dz <= reach; dz++) {
					int k = raw(x + dx, z + dz).kind;
					if (k == BUILDING || k == FIELD) return c;
				}
			}
			return wild(c.region);
		}
		return c;
	}

	/** Street level (0, 1, 2 ...) of this chunk. The same for a whole area, so that its streets connect. */
	public int level(int x, int z) {
		return area(x, z).level;
	}

	public static int zone(float centre) {
		return centre >= ZONE_FROM[CORE] ? CORE : centre >= ZONE_FROM[INNER] ? INNER : centre >= ZONE_FROM[SUBURB] ? SUBURB : centre >= 0 ? EDGE : RURAL;
	}

	/** World.centre from the city factor of Lost Cities */
	public static float centre(float factor) {
		return factor >= CITY_FROM ? (factor - CITY_FROM) / 0.76f : Math.max(-1, (factor - CITY_FROM) / CITY_FROM);
	}

	private static Cell wild(int region) {
		return new Cell(WILD, EDGE, false, null, 0, 0, 1, 1, region);
	}

	// ---- main roads

	private long mix(long a, long b, long c) {
		long h = seed ^ (a * 0x9E3779B97F4A7C15L) ^ (b * 0xC2B2AE3D27D4EB4FL) ^ (c * 0x165667B19E3779F9L);
		h = (h ^ (h >>> 30)) * 0xBF58476D1CE4E5B9L;
		h = (h ^ (h >>> 27)) * 0x94D049BB133111EBL;
		return h ^ (h >>> 31);
	}

	/** Position of main road k. Every second one is moved a little, so that the areas between them differ in size. */
	private int line(int axis, int k) {
		return k * PITCH + ((k & 1) == 0 ? 0 : (int) Math.floorMod(mix(axis, k, 77), 7L) - 3);
	}

	private int lineBefore(int axis, int v) {
		int k = Math.floorDiv(v, PITCH);
		if (line(axis, k) > v) k--;
		else if (line(axis, k + 1) <= v) k++;
		return k;
	}

	private Area area(int x, int z) {
		int kx = lineBefore(0, x), kz = lineBefore(1, z);
		return areas.computeIfAbsent(((long) kx << 32) ^ (kz & 0xFFFFFFFFL), k -> new Area(kx, kz));
	}

	/** Street level that fits the ground of an area best, or -1 if there is no city in it */
	private int ground(int kx, int kz) {
		return grounds.computeIfAbsent(((long) kx << 32) ^ (kz & 0xFFFFFFFFL), k -> {
			int[] h = new int[100];
			int n = 0;
			for (int x = line(0, kx) + 2; x < line(0, kx + 1); x += 4) {
				for (int z = line(1, kz) + 2; z < line(1, kz + 1); z += 4) if (n < h.length && world.city(x, z)) h[n++] = world.ground(x, z);
			}
			if (n == 0) return -1;
			Arrays.sort(h, 0, n);
			return h[n / 2] < GROUND + STEP + 2 ? 0 : Math.min(7, Math.round((h[n / 2] - GROUND - 1) / (float) STEP));
		});
	}

	/**
	 * Neighbouring areas differ by one level at most, because Lost Cities has stairs for one level only and more would be a
	 * cliff in the middle of the city. This is the middle between the highest and the lowest levels that keep that rule.
	 */
	private int levelOf(int kx, int kz) {
		int low = 99, high = -99;
		for (int dx = -SMOOTH; dx <= SMOOTH; dx++) {
			for (int dz = -SMOOTH; dz <= SMOOTH; dz++) {
				int g = ground(kx + dx, kz + dz), far = Math.max(Math.abs(dx), Math.abs(dz));
				if (g < 0) continue;
				low = Math.min(low, g + far);
				high = Math.max(high, g - far);
			}
		}
		return low == 99 ? 0 : Math.max(0, Math.min(7, Math.floorDiv(low + high, 2)));
	}

	private Cell raw(int x, int z) {
		Area a = area(x, z);
		if (!a.usable(x, z)) return wild(a.region);
		if (x == a.ax - 1 || z == a.az - 1) return new Cell(STREET, zone(world.centre(x, z)), true, null, 0, 0, 1, 1, a.region);
		if (a.cells == null) a.plan();
		return a.cells[(x - a.ax) + (z - a.az) * a.w];
	}

	// ---- the area between four main roads, together with the roads on its north and west side

	private final class Area {
		/** First chunk after the main roads, and size without them */
		final int ax, az, w, d;
		final int region, level;
		final Region how;
		final Random r;
		Cell[] cells;

		Area(int kx, int kz) {
			ax = line(0, kx) + 1;
			az = line(1, kz) + 1;
			w = line(0, kx + 1) - ax;
			d = line(1, kz + 1) - az;
			r = new Random(mix(kx, kz, 5));
			region = world.region(ax + w / 2, az + d / 2);
			how = REGIONS[region];
			level = levelOf(kx, kz);
		}

		/** For chunks of this area only */
		boolean usable(int x, int z) {
			return world.city(x, z) && Math.abs(world.ground(x, z) - GROUND - level * STEP) <= TOO_STEEP;
		}

		void plan() {
			cells = new Cell[w * d];
			boolean alongX = r.nextBoolean();
			int zone = zoneOf(0, 0, w, d);
			boolean downtown = false; // does it reach into the area?
			for (int i = 0; i < 4; i++) downtown |= zone(world.centre(ax + (i & 1) * (w - 1), az + (i >> 1) * (d - 1))) == CORE;
			if (zone != RURAL && r.nextFloat() < how.old[downtown ? CORE : zone]) quarter(alongX);
			else if (zone != RURAL && !downtown && r.nextFloat() < how.superblock[zone]) superblock(alongX);
			else if (zone == CORE && r.nextFloat() < 0.75f) landmark(alongX);
			else split(0, 0, w, d, alongX);
			for (int i = 0; i < cells.length; i++) if (!usable(ax + i % w, az + i / w)) cells[i] = wild(region);
		}

		int zoneOf(int x, int z, int bw, int bd) {
			return zone(world.centre(ax + x + bw / 2, az + z + bd / 2));
		}

		Cell simple(int kind, int style) {
			return new Cell(kind, style, false, null, 0, 0, 1, 1, region);
		}

		void set(int x, int z, Cell c) {
			cells[x + z * w] = c;
		}

		boolean free(int x, int z) {
			return cells[x + z * w] == null;
		}

		/** Street next to this lot on side s? Also true for the main roads around the area. */
		boolean streetAt(int x, int z, int s) {
			int nx = x + (s == E ? 1 : s == W ? -1 : 0), nz = z + (s == S ? 1 : s == N ? -1 : 0);
			if (!inside(nx, nz)) return cellRoad(ax + nx, az + nz);
			return cells[nx + nz * w] != null && cells[nx + nz * w].kind == STREET && usable(ax + nx, az + nz);
		}

		boolean inside(int x, int z) {
			return x >= 0 && z >= 0 && x < w && z < d;
		}

		/** Is there really a main road at this place around the area? */
		boolean cellRoad(int x, int z) {
			return x < ax || z < az ? (x == ax - 1 || z == az - 1) && area(x, z).usable(x, z) : area(x, z).usable(x, z);
		}

		void street(int x, int z, int len, boolean alongX) {
			for (int i = 0; i < len; i++) {
				int sx = alongX ? x + i : x, sz = alongX ? z : z + i;
				set(sx, sz, simple(STREET, zone(world.centre(ax + sx, az + sz))));
			}
		}

		/** Downtown: one very large building gets a block of exactly its size; the rest is cut up around it. */
		void landmark(boolean alongX) {
			for (int t = 0; t < 12; t++) {
				Lot m = world.multi(region, CORE, r);
				if (m == null || m.w * m.d < 9 || m.w > w - 3 || m.d > d - 3) continue;
				boolean left = r.nextBoolean(), top = r.nextBoolean();
				int mx = left ? 0 : w - m.w, sx = left ? m.w : w - m.w - 1;
				int mz = top ? 0 : d - m.d, sz = top ? m.d : d - m.d - 1;
				if (!fits(m, mx, mz)) continue;
				put(m, mx, mz, CORE);
				street(sx, 0, d, false);
				street(mx, sz, m.w, true);
				split(mx, top ? m.d + 1 : 0, m.w, d - m.d - 1, alongX);
				split(left ? m.w + 1 : 0, 0, w - m.w - 1, d, alongX);
				return;
			}
			split(0, 0, w, d, alongX);
		}

		/** Cuts a rectangle into blocks with streets between them. alongX: the long side of the blocks runs west to east. */
		void split(int x, int z, int bw, int bd, boolean alongX) {
			int zone = zoneOf(x, z, bw, bd), lng = alongX ? bw : bd, shrt = alongX ? bd : bw;
			if (zone == RURAL) {
				farmland(x, z, bw, bd);
			} else if (lng > how.lng[zone] && lng >= 5) {
				int p = Math.max(2, Math.min(lng - 3, Math.round(lng * (0.35f + 0.3f * r.nextFloat()))));
				cut(x, z, bw, bd, alongX, p, alongX);
			} else if (shrt > how.shrt[zone] && shrt >= 5) {
				int p = how.shrt[zone];
				if (zone <= SUBURB && r.nextFloat() < how.culDeSac) p = 5; // room for a cul-de-sac
				if (region == AMERICAN && zone == INNER && r.nextFloat() < 0.4f) p = 2;
				if (region == AMERICAN && zone == CORE && r.nextFloat() < 0.5f) p = 3;
				if (shrt - p - 1 < 2) p = shrt == 5 ? 5 : shrt - 3;
				if (p >= shrt) block(x, z, bw, bd, alongX, zone);
				else cut(x, z, bw, bd, !alongX, r.nextBoolean() ? p : shrt - p - 1, alongX);
			} else {
				block(x, z, bw, bd, alongX, zone);
			}
		}

		void cut(int x, int z, int bw, int bd, boolean acrossX, int p, boolean alongX) {
			if (acrossX) {
				street(x + p, z, bd, false);
				split(x, z, p, bd, alongX);
				split(x + p + 1, z, bw - p - 1, bd, alongX);
			} else {
				street(x, z + p, bw, true);
				split(x, z, bw, p, alongX);
				split(x, z + p + 1, bw, bd - p - 1, alongX);
			}
		}

		void block(int x, int z, int bw, int bd, boolean alongX, int zone) {
			// Fields between the last houses
			if (zone == EDGE && r.nextFloat() < 0.4f) {
				field(x, z, bw, bd, true);
				return;
			}
			int lng = alongX ? bw : bd, shrt = alongX ? bd : bw;
			if (zone <= SUBURB && shrt >= 4 && lng >= 4) {
				int mid = shrt / 2;
				boolean fromStart = r.nextBoolean();
				for (int i = 0; i < lng - 1; i++) {
					int a = fromStart ? i : lng - 1 - i;
					street(alongX ? x + a : x + mid, alongX ? z + mid : z + a, 1, true);
				}
			}
			large(x, z, bw, bd, zone, how.multi[zone] * bw * bd);
			for (int i = 0; i < bw * bd; i++) {
				int cx = x + i % bw, cz = z + i / bw;
				if (free(cx, cz)) lot(cx, cz, zone);
			}
		}

		/** Large buildings, flush with a street: with their front if they have one */
		void large(int x, int z, int bw, int bd, int style, float share) {
			for (int t = 0; t < 10 && share >= 1; t++) {
				Lot m = world.multi(region, style, r);
				if (m == null || m.w > bw || m.d > bd) continue;
				int side = m.front >= 0 ? m.front : r.nextInt(4);
				int mx = side == W ? x : side == E ? x + bw - m.w : x + r.nextInt(bw - m.w + 1);
				int mz = side == N ? z : side == S ? z + bd - m.d : z + r.nextInt(bd - m.d + 1);
				if (!fits(m, mx, mz)) continue;
				put(m, mx, mz, style >= OLD ? style - OLD : style);
				share -= m.w * m.d;
			}
		}

		void lot(int cx, int cz, int zone) {
			int[] sides = new int[4];
			int n = 0, main = -1;
			for (int s = 0; s < 4; s++) {
				if (!streetAt(cx, cz, s)) continue;
				sides[n++] = s;
				if (s == N ? cz == 0 : s == S ? cz == d - 1 : s == W ? cx == 0 : cx == w - 1) main = s;
			}
			Lot b = null;
			int style = zone;
			if (n > 0 && !world.reserved(ax + cx, az + cz) && r.nextFloat() < how.built[zone]) {
				if (main >= 0 && r.nextFloat() < how.shop[zone]) style = SHOPS;
				b = world.single(region, style, r, main >= 0 ? main : sides[r.nextInt(n)]);
			}
			set(cx, cz, b == null ? simple(OPEN, zone) : new Cell(BUILDING, style, false, b.id, 0, 0, 1, 1, region));
		}

		boolean fits(Lot m, int mx, int mz) {
			for (int i = 0; i < m.w * m.d; i++) {
				int cx = mx + i % m.w, cz = mz + i / m.w;
				if (!inside(cx, cz) || !free(cx, cz) || !usable(ax + cx, az + cz) || world.reserved(ax + cx, az + cz)) return false;
			}
			return true;
		}

		void put(Lot m, int mx, int mz, int style) {
			for (int i = 0; i < m.w * m.d; i++) {
				set(mx + i % m.w, mz + i / m.w, new Cell(BUILDING, style, false, m.id, i % m.w, i / m.w, m.w, m.d, region));
			}
		}

		// ---- Nordic and Soviet: slabs in a park, shops on the main road, no through street

		void superblock(boolean alongX) {
			int lng = alongX ? w : d, shrt = alongX ? d : w, mid = shrt / 2;
			boolean fromStart = r.nextBoolean();
			for (int i = 0; i < lng - 3; i++) {
				int a = fromStart ? i : lng - 1 - i;
				street(alongX ? a : mid, alongX ? mid : a, 1, true);
			}
			for (int row = 0; row < shrt; row++) {
				if (Math.floorMod(row - mid, 3) == 0) continue; // green between the rows
				for (int a = r.nextInt(2); a < lng; a++) {
					int cx = alongX ? a : row, cz = alongX ? row : a;
					for (int t = 0; t < 4; t++) {
						Lot m = world.multi(region, INNER, r);
						if (m == null || (alongX ? m.d : m.w) > 2 || !fits(m, cx, cz)) continue;
						put(m, cx, cz, INNER);
						a += alongX ? m.w : m.d; // and a gap of one
						break;
					}
				}
			}
			for (int i = 0; i < w * d; i++) {
				int cx = i % w, cz = i / w;
				if (!free(cx, cz)) continue;
				boolean border = cx == 0 || cz == 0 || cx == w - 1 || cz == d - 1;
				if (border && r.nextFloat() < 0.3f) lot(cx, cz, INNER);
				else set(cx, cz, simple(OPEN, INNER));
			}
		}

		// ---- Middle East: quarters with lanes and dead ends

		/** Few streets; between them the lanes run through the blocks */
		void quarter(boolean alongX) {
			if (world.lane(region, 15, false, new Random(0)) == null) {
				split(0, 0, w, d, alongX);
				return;
			}
			int px = w > 9 ? w / 2 - 1 + r.nextInt(3) : -1, pz = d > 9 ? d / 2 - 1 + r.nextInt(3) : -1;
			if (r.nextFloat() < 0.4f) { // only one street
				if (r.nextBoolean()) px = -1;
				else pz = -1;
			}
			if (px >= 0) street(px, 0, d, false);
			if (pz >= 0) street(0, pz, w, true);
			for (int i = px >= 0 ? 0 : 1; i < 2; i++) {
				for (int j = pz >= 0 ? 0 : 1; j < 2; j++) {
					int x = px < 0 || i == 0 ? 0 : px + 1, z = pz < 0 || j == 0 ? 0 : pz + 1;
					lanes(x, z, px >= 0 && i == 0 ? px : w - x, pz >= 0 && j == 0 ? pz : d - z);
				}
			}
		}

		void lanes(int x, int z, int bw, int bd) {
			int zone = zoneOf(x, z, bw, bd);
			if (zone == RURAL) zone = EDGE;
			large(x, z, bw, bd, OLD + zone, 0.12f * bw * bd); // caravanserai, bath
			int n = bw * bd;
			int[] open = new int[n];
			boolean[] lane = new boolean[n], seen = new boolean[n], market = new boolean[n];
			for (int i = 0; i < n; i++) {
				int cx = x + i % bw, cz = z + i / bw;
				lane[i] = free(cx, cz) && usable(ax + cx, az + cz) && !world.reserved(ax + cx, az + cz) && r.nextFloat() >= 0.04f;
			}
			for (int start = 0; start < n; start++) {
				if (!lane[start] || seen[start]) continue;
				// A tree of lanes through everything that hangs together: grown at the end most of the time, which makes
				// long lanes, and sometimes at a random place, which makes branches and dead ends
				List<Integer> grow = new ArrayList<>(List.of(start)), all = new ArrayList<>(List.of(start));
				seen[start] = true;
				while (!grow.isEmpty()) {
					int at = r.nextFloat() < 0.6f ? grow.size() - 1 : r.nextInt(grow.size()), i = grow.get(at), s0 = r.nextInt(4);
					boolean grown = false;
					for (int k = 0; k < 4 && !grown; k++) {
						int s = (s0 + k) & 3, j = next(i, s, bw, bd);
						if (j < 0 || !lane[j] || seen[j]) continue;
						seen[j] = true;
						open[i] |= 1 << s;
						open[j] |= 1 << (s + 2 & 3);
						grow.add(j);
						all.add(j);
						grown = true;
					}
					if (!grown) grow.remove(at);
				}
				// Ways out to the streets: one for every ten chunks or so, but at least one
				List<int[]> exits = new ArrayList<>();
				for (int i : all) for (int s = 0; s < 4; s++) if (next(i, s, bw, bd) < 0 && streetAt(x + i % bw, z + i / bw, s)) exits.add(new int[] { i, s });
				if (exits.isEmpty()) {
					for (int i : all) lane[i] = false;
					continue;
				}
				for (int k = all.size() / 10 + 1; k > 0 && !exits.isEmpty(); k--) {
					int[] e = exits.remove(r.nextInt(exits.size()));
					open[e[0]] |= 1 << e[1];
					// The market lies along the first lane behind the gate
					for (int i = e[0], steps = 0, from = e[1]; i >= 0 && steps < 4; steps++) {
						market[i] = true;
						int to = -1;
						for (int s = 0; s < 4; s++) if (s != from && (open[i] & 1 << s) != 0 && next(i, s, bw, bd) >= 0) to = s;
						if (to < 0) break;
						from = to + 2 & 3;
						i = next(i, to, bw, bd);
					}
				}
			}
			for (int i = 0; i < n; i++) {
				int cx = x + i % bw, cz = z + i / bw;
				if (!free(cx, cz)) continue;
				String id = lane[i] && open[i] != 0 ? world.lane(region, open[i], market[i] && zone >= SUBURB, r) : null;
				set(cx, cz, id == null ? simple(OPEN, zone) : new Cell(BUILDING, zone, false, id, 0, 0, 1, 1, region));
			}
		}

		/** Index of the neighbour on side s in a rectangle of bw by bd, or -1 */
		int next(int i, int s, int bw, int bd) {
			int x = i % bw + (s == E ? 1 : s == W ? -1 : 0), z = i / bw + (s == S ? 1 : s == N ? -1 : 0);
			return x < 0 || z < 0 || x >= bw || z >= bd ? -1 : x + z * bw;
		}

		// ---- farmland

		/** Fields, woods and farms. Small plots near the city, large ones further out. */
		void farmland(int x, int z, int bw, int bd) {
			float c = world.centre(ax + x + bw / 2, az + z + bd / 2);
			int most = c > -0.3f ? 3 : 5;
			boolean acrossX = bw >= bd;
			int lng = Math.max(bw, bd);
			if (lng > most) {
				int p = Math.max(1, Math.min(lng - 1, Math.round(lng * (0.35f + 0.3f * r.nextFloat()))));
				if (acrossX) {
					farmland(x, z, p, bd);
					farmland(x + p, z, bw - p, bd);
				} else {
					farmland(x, z, bw, p);
					farmland(x, z + p, bw, bd - p);
				}
				return;
			}
			// A farm stands on a road
			List<int[]> roadside = new ArrayList<>();
			for (int i = 0; i < bw * bd; i++) for (int s = 0; s < 4; s++) if (streetAt(x + i % bw, z + i / bw, s)) roadside.add(new int[] { x + i % bw, z + i / bw, s });
			if (!roadside.isEmpty() && r.nextFloat() < 0.4f) {
				int[] at = roadside.get(r.nextInt(roadside.size()));
				Lot m = r.nextFloat() < 0.6f ? world.multi(region, RURAL, r) : null;
				if (m != null && m.w <= bw && m.d <= bd) {
					int mx = at[2] == W ? x : at[2] == E ? x + bw - m.w : Math.min(at[0], x + bw - m.w), mz = at[2] == N ? z : at[2] == S ? z + bd - m.d : Math.min(at[1], z + bd - m.d);
					if (fits(m, mx, mz)) put(m, mx, mz, RURAL);
				}
				if (free(at[0], at[1]) && usable(ax + at[0], az + at[1]) && !world.reserved(ax + at[0], az + at[1])) {
					Lot b = world.single(region, RURAL, r, at[2]);
					if (b != null) set(at[0], at[1], new Cell(BUILDING, RURAL, false, b.id, 0, 0, 1, 1, region));
				}
			}
			field(x, z, bw, bd, c > -0.3f);
		}

		/** What is still free in this rectangle becomes one field, or stays wild */
		void field(int x, int z, int bw, int bd, boolean near) {
			String what = world.field(region, near, r);
			for (int i = 0; i < bw * bd; i++) {
				int cx = x + i % bw, cz = z + i / bw;
				if (free(cx, cz)) set(cx, cz, what == null ? wild(region) : new Cell(FIELD, RURAL, false, what, i % bw, i / bw, bw, bd, region));
			}
		}
	}
}
