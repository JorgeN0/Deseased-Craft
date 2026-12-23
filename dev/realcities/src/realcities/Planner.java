package realcities;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Random;

/**
 * Decides what every chunk of a city is: road, building or open ground. Knows nothing about Minecraft, so it can be
 * tested and drawn offline (see test/Draw.java).
 *
 * Modelled on American cities. Main roads run straight through the whole city about every 16 chunks. The blocks between
 * them are cut up by local streets: small, nearly square blocks downtown, long narrow ones (1:2 to 1:3) around it, and
 * in the suburbs blocks two houses deep, some with a cul-de-sac. Which zone a block belongs to depends on how far it is
 * from the city centre, so zones change at a street and not along a line of their own.
 *
 * The plan depends only on the seed and on what World answers, never on the order in which chunks are asked for.
 */
public final class Planner {
	public static final int WILD = 0, STREET = 1, BUILDING = 2, OPEN = 3;
	public static final int EDGE = 0, SUBURB = 1, INNER = 2, CORE = 3, SHOPS = 4;
	public static final int N = 0, E = 1, S = 2, W = 3;

	/** Distance between main roads. Highways can only be on multiples of 32 (highwayDistanceMask 31), which are always main roads. */
	static final int PITCH = 16;

	/** From this value of World.centre on, a block is suburb, inner city, downtown. With the noise of the profile 15% of the
	 * city lies below the first value, 60% below the second and 86% below the third (test/Draw.java prints this). */
	public static final float[] ZONE_FROM = { 0.0f, 0.1f, 0.47f, 0.8f };

	/** Longest and shortest side of a block, in chunks, by zone */
	private static final int[] LONG = { 9, 8, 6, 5 }, SHORT = { 2, 2, 3, 4 };
	/** Part of a block that large buildings may take, by style */
	private static final float[] MULTI_SHARE = { 0.25f, 0.2f, 0.45f, 0.7f, 0.3f };
	/** Chance that a lot on a street has a building, by zone; the other lots are open ground */
	private static final float[] BUILT = { 0.5f, 0.88f, 0.93f, 0.96f };
	/** Chance that a lot on a main road is a shop, by zone */
	private static final float[] SHOP = { 0.25f, 0.45f, 0.6f, 0.15f };

	public interface World {
		/** 0 at the outline of a city, rising toward its middle */
		float centre(int x, int z);
		/** Can this chunk be city at all (land, height, biome)? */
		boolean city(int x, int z);
		/** Must stay free of buildings, for example a subway entrance */
		boolean reserved(int x, int z);
		/** A building of one chunk for this style whose front faces the given side, if it has such a one */
		Lot single(int style, Random r, int side);
		/** A building of several chunks for this style, or null */
		Lot multi(int style, Random r);
	}

	/** front: the side with the entrance, or -1 when it does not matter */
	public record Lot(String id, int w, int d, int front) { }

	/** main: on a main road. ox, oz: position within a building of w by d chunks */
	public record Cell(int kind, int style, boolean main, String building, int ox, int oz, int w, int d) { }

	private static final Cell WILD_CELL = new Cell(WILD, EDGE, false, null, 0, 0, 1, 1);

	private final long seed;
	private final World world;
	private final Map<Long, Cell[]> blocks = new LinkedHashMap<>(64, 0.75f, true) {
		@Override
		protected boolean removeEldestEntry(Map.Entry<Long, Cell[]> e) {
			return size() > 256;
		}
	};

	public Planner(long seed, World world) {
		this.seed = seed;
		this.world = world;
	}

	/** What to put in this chunk. WILD means that it is not city after all. */
	public Cell cell(int x, int z) {
		Cell c = raw(x, z);
		// At the edge of the city, a street that leads past nothing is left out. A main road may cross a field.
		if (c.kind == STREET && c.style == EDGE) {
			int reach = c.main ? 3 : 1;
			for (int dx = -reach; dx <= reach; dx++) {
				for (int dz = -reach; dz <= reach; dz++) {
					if (raw(x + dx, z + dz).kind == BUILDING) return c;
				}
			}
			return WILD_CELL;
		}
		return c;
	}

	public static int zone(float centre) {
		return centre >= ZONE_FROM[CORE] ? CORE : centre >= ZONE_FROM[INNER] ? INNER : centre >= ZONE_FROM[SUBURB] ? SUBURB : EDGE;
	}

	// ---- main roads

	private long mix(long a, long b, long c) {
		long h = seed ^ (a * 0x9E3779B97F4A7C15L) ^ (b * 0xC2B2AE3D27D4EB4FL) ^ (c * 0x165667B19E3779F9L);
		h = (h ^ (h >>> 30)) * 0xBF58476D1CE4E5B9L;
		h = (h ^ (h >>> 27)) * 0x94D049BB133111EBL;
		return h ^ (h >>> 31);
	}

	/** Position of main road k. Every second one is moved a little, so that the blocks between them differ in size. */
	private int line(int axis, int k) {
		return k * PITCH + ((k & 1) == 0 ? 0 : (int) Math.floorMod(mix(axis, k, 77), 7L) - 3);
	}

	private int lineBefore(int axis, int v) {
		int k = Math.floorDiv(v, PITCH);
		if (line(axis, k) > v) k--;
		else if (line(axis, k + 1) <= v) k++;
		return k;
	}

	private Cell raw(int x, int z) {
		if (!world.city(x, z)) return WILD_CELL;
		int kx = lineBefore(0, x), kz = lineBefore(1, z), x0 = line(0, kx), z0 = line(1, kz);
		if (x == x0 || z == z0) return new Cell(STREET, zone(world.centre(x, z)), true, null, 0, 0, 1, 1);
		int w = line(0, kx + 1) - x0 - 1, d = line(1, kz + 1) - z0 - 1;
		long key = ((long) kx << 32) ^ (kz & 0xFFFFFFFFL);
		Cell[] c = blocks.get(key);
		if (c == null) {
			c = new Area(x0 + 1, z0 + 1, w, d, new Random(mix(kx, kz, 5))).plan();
			blocks.put(key, c);
		}
		return c[(x - x0 - 1) + (z - z0 - 1) * w];
	}

	// ---- the area between four main roads

	private final class Area {
		final int ax, az, w, d;
		final Random r;
		final Cell[] cells;

		Area(int ax, int az, int w, int d, Random r) {
			this.ax = ax;
			this.az = az;
			this.w = w;
			this.d = d;
			this.r = r;
			this.cells = new Cell[w * d];
		}

		Cell[] plan() {
			boolean alongX = r.nextBoolean();
			if (zoneOf(0, 0, w, d) == CORE && r.nextFloat() < 0.75f) landmark(alongX);
			else split(0, 0, w, d, alongX);
			for (int i = 0; i < cells.length; i++) {
				if (!world.city(ax + i % w, az + i / w)) cells[i] = WILD_CELL;
			}
			return cells;
		}

		int zoneOf(int x, int z, int bw, int bd) {
			return zone(world.centre(ax + x + bw / 2, az + z + bd / 2));
		}

		void set(int x, int z, Cell c) {
			cells[x + z * w] = c;
		}

		boolean free(int x, int z) {
			return cells[x + z * w] == null;
		}

		void street(int x, int z, int len, boolean alongX) {
			for (int i = 0; i < len; i++) {
				int sx = alongX ? x + i : x, sz = alongX ? z : z + i;
				set(sx, sz, new Cell(STREET, zone(world.centre(ax + sx, az + sz)), false, null, 0, 0, 1, 1));
			}
		}

		/** Downtown: one very large building gets a block of exactly its size; the rest is cut up around it. */
		void landmark(boolean alongX) {
			for (int t = 0; t < 12; t++) {
				Lot m = world.multi(CORE, r);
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
			if (lng > LONG[zone] && lng >= 5) {
				int p = Math.max(2, Math.min(lng - 3, Math.round(lng * (0.35f + 0.3f * r.nextFloat()))));
				cut(x, z, bw, bd, alongX, p, alongX);
			} else if (shrt > SHORT[zone] && shrt >= 5) {
				int p = SHORT[zone];
				if (zone <= SUBURB && r.nextFloat() < 0.4f) p = 5; // room for a cul-de-sac
				if (zone == INNER && r.nextFloat() < 0.4f) p = 2;
				if (zone == CORE && r.nextFloat() < 0.5f) p = 3;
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
				for (int i = 0; i < bw * bd; i++) set(x + i % bw, z + i / bw, WILD_CELL);
				return;
			}
			int lng = alongX ? bw : bd, shrt = alongX ? bd : bw, mid = -1;
			if (zone <= SUBURB && shrt >= 4 && lng >= 4) {
				mid = shrt / 2;
				boolean fromStart = r.nextBoolean();
				for (int i = 0; i < lng - 1; i++) {
					int a = fromStart ? i : lng - 1 - i;
					street(alongX ? x + a : x + mid, alongX ? z + mid : z + a, 1, true);
				}
			}
			int style = zone;
			float share = MULTI_SHARE[style] * bw * bd;
			for (int t = 0; t < 10 && share >= 1; t++) {
				Lot m = world.multi(style, r);
				if (m == null || m.w > bw || m.d > bd) continue;
				// Flush with a street, the front one if it has a front
				int side = m.front >= 0 ? m.front : r.nextInt(4);
				int mx = side == W ? x : side == E ? x + bw - m.w : x + r.nextInt(bw - m.w + 1);
				int mz = side == N ? z : side == S ? z + bd - m.d : z + r.nextInt(bd - m.d + 1);
				if (!fits(m, mx, mz)) continue;
				put(m, mx, mz, style);
				share -= m.w * m.d;
			}
			for (int i = 0; i < bw * bd; i++) {
				int cx = x + i % bw, cz = z + i / bw;
				if (free(cx, cz)) lot(cx, cz, x, z, bw, bd, zone);
			}
		}

		void lot(int cx, int cz, int x, int z, int bw, int bd, int zone) {
			// Sides that lie on a street: the edges of the block, or a cul-de-sac within it
			int[] sides = new int[4];
			int n = 0, main = -1;
			for (int s = 0; s < 4; s++) {
				int nx = cx + (s == E ? 1 : s == W ? -1 : 0), nz = cz + (s == S ? 1 : s == N ? -1 : 0);
				boolean outside = nx < 0 || nz < 0 || nx >= w || nz >= d;
				if (!world.city(ax + nx, az + nz)) continue;
				if (outside || (cells[nx + nz * w] != null && cells[nx + nz * w].kind == STREET)) {
					sides[n++] = s;
					if (outside) main = s;
				}
			}
			boolean usable = n > 0 && !world.reserved(ax + cx, az + cz);
			if (!usable || r.nextFloat() >= BUILT[zone]) {
				set(cx, cz, new Cell(OPEN, zone, false, null, 0, 0, 1, 1));
				return;
			}
			int side = main >= 0 ? main : sides[r.nextInt(n)];
			int style = main >= 0 && r.nextFloat() < SHOP[zone] ? SHOPS : zone;
			Lot b = world.single(style, r, side);
			set(cx, cz, b == null ? new Cell(OPEN, zone, false, null, 0, 0, 1, 1) : new Cell(BUILDING, style, false, b.id, 0, 0, 1, 1));
		}

		boolean fits(Lot m, int mx, int mz) {
			for (int i = 0; i < m.w * m.d; i++) {
				int cx = mx + i % m.w, cz = mz + i / m.w;
				if (!free(cx, cz) || !world.city(ax + cx, az + cz) || world.reserved(ax + cx, az + cz)) return false;
			}
			return true;
		}

		void put(Lot m, int mx, int mz, int style) {
			for (int i = 0; i < m.w * m.d; i++) {
				set(mx + i % m.w, mz + i / m.w, new Cell(BUILDING, style, false, m.id, i % m.w, i / m.w, m.w, m.d));
			}
		}
	}
}
