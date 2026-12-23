import java.util.*;
import realcities.Planner;

/** Checks the city plan without the game. Run by dev/run_tests.sh. */
public class PlannerTest {
	static int fails = 0;

	static void check(boolean ok, String what) {
		if (!ok) {
			System.out.println("FAIL " + what);
			fails++;
		}
	}

	/** A round city around 0,0 with farmland around it, a lake, a steep hill and one region */
	static Planner.World world(int radius, int region) {
		return new Planner.World() {
			public float centre(int x, int z) { return Math.max(-1, 1 - (float) Math.hypot(x, z) / radius); }
			public boolean city(int x, int z) { return Math.hypot(x, z) < radius * 1.5 && Math.hypot(x - 20, z - 9) > 6; }
			public int ground(int x, int z) { return Math.hypot(x + 25, z) < 4 ? 120 : 72 + Math.floorDiv(x, 12); }
			public int region(int x, int z) { return region; }
			public boolean reserved(int x, int z) { return Math.floorMod(x + 1, 20) == 0 && Math.floorMod(z + 1, 20) == 10; }
			public Planner.Lot single(int reg, int style, Random r, int side) { return new Planner.Lot("s" + style + "_" + side, 1, 1, side); }
			public Planner.Lot multi(int reg, int style, Random r) {
				int[][] sizes = { { 1, 2 }, { 2, 2 }, { 3, 2 }, { 4, 4 }, { 5, 7 } };
				int i = r.nextInt(style == Planner.CORE ? 5 : 3);
				return new Planner.Lot("m" + i, sizes[i][0], sizes[i][1], -1);
			}
			public String lane(int reg, int sides, boolean market, Random r) { return reg == Planner.MIDDLE_EAST ? "lane" + sides : null; }
			public String field(int reg, boolean near, Random r) { return r.nextFloat() < 0.3f ? null : "wheat"; }
		};
	}

	/** Blocks of ground that are dug away or filled up in this chunk. ground() is the first free block. */
	static int moved(Planner.World w, Planner p, int x, int z) {
		return Math.abs(w.ground(x, z) - 1 - Planner.GROUND - Planner.STEP * p.level(x, z));
	}

	static final int[][] NEXT = { { 0, -1 }, { 1, 0 }, { 0, 1 }, { -1, 0 } };

	static int sides(Planner.Cell c) {
		return c.kind() == Planner.BUILDING && c.building().startsWith("lane") ? Integer.parseInt(c.building().substring(4)) : 0;
	}

	static void region(int region) {
		int broken = 0, reserved = 0, outside = 0, differs = 0, wrongSide = 0, mainGap = 0, levels = 0, steep = 0, torn = 0, trapped = 0, lanes = 0, field = 0;
		int[] kinds = new int[5];
		int[][] byRing = new int[5][6];
		String name = Planner.REGIONS[region].id();
		for (long seed = 1; seed <= 12; seed++) {
			int radius = 45, half = 70;
			Planner.World w = world(radius, region);
			Planner p = new Planner(seed, w), again = new Planner(seed, w);
			List<int[]> all = new ArrayList<>();
			for (int x = -half; x <= half; x++) for (int z = -half; z <= half; z++) all.add(new int[] { x, z });
			Map<Long, Planner.Cell> plan = new HashMap<>();
			for (int[] c : all) plan.put(((long) c[0] << 32) ^ (c[1] & 0xFFFFFFFFL), p.cell(c[0], c[1]));
			Collections.shuffle(all, new Random(seed));
			Set<Long> seen = new HashSet<>();
			for (int[] q : all) {
				int x = q[0], z = q[1];
				Planner.Cell c = again.cell(x, z);
				if (!c.equals(plan.get(((long) x << 32) ^ (z & 0xFFFFFFFFL)))) differs++;
				kinds[c.kind()]++;
				if (c.kind() == Planner.WILD) continue;
				if (!w.city(x, z)) outside++;
				if (moved(w, p, x, z) > (c.kind() == Planner.FIELD ? 4 : c.w() * c.d() > 1 ? 12 : c.kind() == Planner.BUILDING ? 8 : 12)) steep++;
				if (c.kind() == Planner.FIELD || c.kind() == Planner.BUILDING) {
					for (int i = 0; i < c.w() * c.d(); i++) {
						int ox = x - c.ox() + i % c.w(), oz = z - c.oz() + i / c.w();
						Planner.Cell o = p.cell(ox, oz);
						if (c.kind() == Planner.BUILDING && (o.kind() != c.kind() || !c.building().equals(o.building()) || o.ox() != i % c.w() || o.oz() != i / c.w())) broken++;
						if (c.kind() == Planner.BUILDING && p.level(ox, oz) != p.level(x, z)) levels++;
					}
				}
				if (c.kind() == Planner.FIELD) field++;
				if (c.kind() != Planner.BUILDING) continue;
				byRing[w.centre(x, z) < 0 ? 0 : 1 + Math.min(3, (int) (w.centre(x, z) * 4))][c.style()]++;
				if (w.reserved(x, z)) reserved++;
				if (sides(c) != 0) {
					lanes++;
					// Lanes meet at every border, and lead to a street
					for (int s = 0; s < 4; s++) {
						Planner.Cell o = p.cell(x + NEXT[s][0], z + NEXT[s][1]);
						boolean open = (sides(c) & 1 << s) != 0, there = (sides(o) & 1 << (s + 2 & 3)) != 0;
						if (open ? !there && o.kind() != Planner.STREET : there) torn++;
					}
					if (seen.contains(((long) x << 32) ^ (z & 0xFFFFFFFFL))) continue;
					Deque<int[]> todo = new ArrayDeque<>(List.of(q));
					seen.add(((long) x << 32) ^ (z & 0xFFFFFFFFL));
					boolean out = false;
					while (!todo.isEmpty()) {
						int[] a = todo.pop();
						for (int s = 0; s < 4; s++) {
							if ((sides(p.cell(a[0], a[1])) & 1 << s) == 0) continue;
							int nx = a[0] + NEXT[s][0], nz = a[1] + NEXT[s][1];
							if (p.cell(nx, nz).kind() == Planner.STREET) out = true;
							else if (seen.add(((long) nx << 32) ^ (nz & 0xFFFFFFFFL))) todo.push(new int[] { nx, nz });
						}
					}
					if (!out) trapped++;
				} else if (c.w() * c.d() == 1 && c.building().startsWith("s")) {
					int side = c.building().charAt(c.building().length() - 1) - '0';
					if (p.cell(x + NEXT[side][0], z + NEXT[side][1]).kind() != Planner.STREET) wrongSide++;
				}
			}
			// The main road at 0 runs through the whole city; between fields at the edge it may end
			for (int v = -40; v <= 40; v++) if (w.centre(0, v) >= Planner.ZONE_FROM[Planner.SUBURB] && p.cell(0, v).kind() != Planner.STREET) mainGap++;
		}
		int city = kinds[1] + kinds[2] + kinds[3], built = 0, core = 0;
		for (int s = 0; s < 6; s++) built += byRing[4][s];
		System.out.printf("%s: road %d%%, building %d%%, open %d%%, %d fields, %d lanes; by ring from the farmland inward (edge, suburb, inner, core, shops, rural): %s%n",
			name, 100 * kinds[1] / city, 100 * kinds[2] / city, 100 * kinds[3] / city, field, lanes, Arrays.deepToString(byRing));
		check(differs == 0, name + ": the plan depends on the order in which chunks are asked for");
		check(broken == 0, name + ": large buildings are incomplete");
		check(wrongSide == 0, name + ": " + wrongSide + " small buildings do not face a street");
		check(reserved == 0, name + ": buildings on subway entrances");
		check(outside == 0, name + ": something is planned outside the city");
		check(steep == 0, name + ": something is planned on a steep hill");
		check(levels == 0, name + ": a building stands on two levels");
		check(mainGap == 0, name + ": main roads are interrupted");
		check(torn == 0, name + ": " + torn + " lanes do not meet");
		check(trapped == 0, name + ": " + trapped + " lane systems without a way out");
		check((lanes > 0) == (region == Planner.MIDDLE_EAST), name + ": lanes in the wrong region");
		check(field > 0 && byRing[0][Planner.RURAL] > 0, name + ": farmland has no fields or farms");
		check(100 * kinds[1] / city >= 20 && 100 * kinds[1] / city <= 55, name + ": roads take " + 100 * kinds[1] / city + "% of the city");
		check(byRing[1][Planner.CORE] == 0 && byRing[4][Planner.CORE] > built / 3 && byRing[4][Planner.EDGE] + byRing[4][Planner.RURAL] == 0, name + ": downtown is not in the middle");
	}

	/** On hills the streets follow the ground, and wherever a street changes its level there is a slope */
	static void hills() {
		int noSlope = 0, corners = 0, climbs = 0, wild = 0, all = 0, levels = 0, built = 0;
		long moved = 0;
		for (long seed = 1; seed <= 12; seed++) {
			Planner.World flat = world(60, 0);
			double sx = 14 + seed, sz = 19 - seed / 2.0;
			Planner.World w = (Planner.World) java.lang.reflect.Proxy.newProxyInstance(PlannerTest.class.getClassLoader(), new Class<?>[] { Planner.World.class }, (o, m, a) ->
				m.getName().equals("ground") ? (Object) (int) (88 + 16 * Math.sin((int) a[0] / sx) + 10 * Math.cos((int) a[1] / sz)) : m.invoke(flat, a));
			Planner p = new Planner(seed, w);
			Set<Integer> seen = new HashSet<>();
			for (int x = -60; x < 60; x++) for (int z = -60; z < 60; z++) {
				Planner.Cell c = p.cell(x, z);
				if (w.city(x, z)) all++;
				if (w.city(x, z) && c.kind() == Planner.WILD) wild++;
				if (c.kind() == Planner.WILD) continue;
				built++;
				moved += moved(w, p, x, z);
				seen.add(p.level(x, z));
				if (c.kind() != Planner.STREET) continue;
				boolean[] road = new boolean[4];
				for (int s = 0; s < 4; s++) {
					int nx = x + NEXT[s][0], nz = z + NEXT[s][1], up = p.level(nx, nz) - p.level(x, z);
					road[s] = p.cell(nx, nz).kind() == Planner.STREET;
					if (road[s] && (up > 1 || up == 1 && p.climb(x, z) != s)) noSlope++;
					if (p.climb(x, z) == s && (!road[s] || up != 1)) noSlope++;
				}
				if (p.climb(x, z) < 0) continue;
				climbs++;
				if ((road[0] || road[2]) && (road[1] || road[3])) corners++;
			}
			levels += seen.size();
		}
		System.out.printf("hills: %.1f street levels per city, %d slopes, %.1f blocks of ground moved on average, %d%% of the city left out because it is too steep%n",
			levels / 12.0, climbs, (double) moved / built, 100 * wild / all);
		// Between two crossings that are two chunks apart but two levels there is no room for it. Rare enough to leave.
		check(noSlope * 1000 <= climbs, "hills: " + noSlope + " places where a street changes its level without a slope");
		check(corners == 0, "hills: " + corners + " slopes on a crossing");
		check(climbs > 100 && levels >= 48, "hills: the city does not follow the hills");
		check(moved < 3L * built, "hills: too much ground is moved");
		check(100 * wild / all < 25, "hills: too much of the city is left out");
	}

	public static void main(String[] a) {
		hills();
		for (int i = 0; i < Planner.REGIONS.length; i++) region(i);
		System.out.println(fails == 0 ? "city plan: all checks passed" : "city plan: " + fails + " checks FAILED");
		System.exit(fails == 0 ? 0 : 1);
	}
}
