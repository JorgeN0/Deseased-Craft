import java.util.*;
import realcities.Planner;

/** Checks the city plan without the game. Run by dev/run_tests.sh. */
public class PlannerTest {
	static int fails = 0;

	static void check(boolean ok, String what) {
		System.out.println((ok ? "ok   " : "FAIL ") + what);
		if (!ok) fails++;
	}

	/** A round city around 0,0 with a lake in it, and lots of made-up sizes */
	static Planner.World world(int radius) {
		return new Planner.World() {
			public float centre(int x, int z) { return Math.max(0, 1 - (float) Math.hypot(x, z) / radius); }
			public boolean city(int x, int z) { return Math.hypot(x, z) < radius && Math.hypot(x - 20, z - 9) > 6; }
			public boolean reserved(int x, int z) { return Math.floorMod(x + 1, 20) == 0 && Math.floorMod(z + 1, 20) == 10; }
			public Planner.Lot single(int style, Random r, int side) { return new Planner.Lot("s" + style + "_" + side, 1, 1, side); }
			public Planner.Lot multi(int style, Random r) {
				int[][] sizes = { { 1, 2 }, { 2, 2 }, { 3, 2 }, { 4, 4 }, { 5, 7 } };
				int i = r.nextInt(style == Planner.CORE ? 5 : 3);
				return new Planner.Lot("m" + i, sizes[i][0], sizes[i][1], -1);
			}
		};
	}

	public static void main(String[] a) {
		int landlocked = 0, broken = 0, reserved = 0, outside = 0, differs = 0, wrongSide = 0, mainGap = 0;
		int[] kinds = new int[4];
		int[][] byRing = new int[4][5];
		for (long seed = 1; seed <= 20; seed++) {
			int radius = 45;
			Planner.World w = world(radius);
			Planner p = new Planner(seed, w), again = new Planner(seed, w);
			List<int[]> all = new ArrayList<>();
			for (int x = -50; x <= 50; x++) for (int z = -50; z <= 50; z++) all.add(new int[] { x, z });
			Map<Long, Planner.Cell> plan = new HashMap<>();
			for (int[] c : all) plan.put(((long) c[0] << 32) ^ (c[1] & 0xFFFFFFFFL), p.cell(c[0], c[1]));
			Collections.shuffle(all, new Random(seed));
			for (int[] q : all) {
				int x = q[0], z = q[1];
				Planner.Cell c = again.cell(x, z);
				if (!c.equals(plan.get(((long) x << 32) ^ (z & 0xFFFFFFFFL)))) differs++;
				kinds[c.kind()]++;
				if (c.kind() != Planner.WILD && !w.city(x, z)) outside++;
				if (c.kind() != Planner.BUILDING) continue;
				byRing[Math.min(3, (int) (w.centre(x, z) * 4))][c.style()]++;
				if (w.reserved(x, z)) reserved++;
				for (int i = 0; i < c.w() * c.d(); i++) {
					Planner.Cell o = p.cell(x - c.ox() + i % c.w(), z - c.oz() + i / c.w());
					if (o.kind() != Planner.BUILDING || !c.building().equals(o.building()) || o.ox() != i % c.w() || o.oz() != i / c.w()) broken++;
				}
				if (c.w() * c.d() > 1) continue;
				int[][] next = { { 0, -1 }, { 1, 0 }, { 0, 1 }, { -1, 0 } };
				int streets = 0;
				for (int[] n : next) if (p.cell(x + n[0], z + n[1]).kind() == Planner.STREET) streets++;
				if (streets == 0) landlocked++;
				int side = c.building().charAt(c.building().length() - 1) - '0';
				if (p.cell(x + next[side][0], z + next[side][1]).kind() != Planner.STREET) wrongSide++;
			}
			// The main road at 0 runs through the whole city; between fields at the edge it may end
			for (int v = -40; v <= 40; v++) if (w.centre(0, v) >= Planner.ZONE_FROM[Planner.SUBURB] && p.cell(0, v).kind() != Planner.STREET) mainGap++;
		}
		int city = kinds[1] + kinds[2] + kinds[3];
		System.out.printf("road %d%%, building %d%%, open %d%%; buildings by ring from the outline inward (edge, suburb, inner, core, shops): %s%n",
			100 * kinds[1] / city, 100 * kinds[2] / city, 100 * kinds[3] / city, Arrays.deepToString(byRing));
		check(differs == 0, "the plan does not depend on the order in which chunks are asked for");
		check(broken == 0, "large buildings are complete");
		check(landlocked == 0, "every small building touches a street");
		check(wrongSide == 0, "every small building faces a street");
		check(reserved == 0, "nothing is built on subway entrances");
		check(outside == 0, "nothing is planned outside the city");
		check(mainGap == 0, "main roads are not interrupted");
		check(100 * kinds[1] / city >= 25 && 100 * kinds[1] / city <= 50, "roads take a quarter to half of the city");
		check(byRing[0][Planner.CORE] == 0 && byRing[3][Planner.CORE] > 0 && byRing[3][Planner.EDGE] == 0, "downtown is in the middle, fields and workshops at the outline");
		System.exit(fails == 0 ? 0 : 1);
	}
}
