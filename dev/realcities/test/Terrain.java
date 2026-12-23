import java.awt.Color;
import java.awt.image.BufferedImage;
import java.nio.file.*;
import java.util.*;
import realcities.Planner;

/**
 * Measures how well a plan fits real land, without the game: how much ground is cut away or filled up, how high the banks are,
 * and where streets climb. The land comes from the game (java -Drealcities.dump=..., see RealCities.java).
 * Arguments: lots.tsv seed out.png dump_X_Z.csv
 */
public class Terrain {
	record P(int ground, boolean city, float centre, int region, boolean reserved) { }
	record L(Planner.Lot lot, float weight) { }
	static final Map<Integer, List<L>> LOTS = new HashMap<>();

	static Planner.Lot pick(int style, int multi, Random r, int side) {
		List<L> all = LOTS.get(style * 2 + multi), l = new ArrayList<>();
		if (side >= 0) for (L x : all) if (x.lot.front() == side || x.lot.front() < 0) l.add(x);
		if (l.isEmpty()) l = all;
		float sum = 0;
		for (L x : l) sum += x.weight;
		float v = r.nextFloat() * sum;
		for (L x : l) if ((v -= x.weight) <= 0) return x.lot;
		return l.get(l.size() - 1).lot;
	}

	static String shares(List<Integer> v, int... limits) {
		StringBuilder s = new StringBuilder();
		int from = 0;
		for (int i = 0; i <= limits.length; i++) {
			int lo = from, hi = i < limits.length ? limits[i] : Integer.MAX_VALUE;
			s.append(String.format("%s %.1f%%  ", i < limits.length ? lo + "-" + hi : lo + "+", 100.0 * v.stream().filter(x -> x >= lo && x <= hi).count() / Math.max(1, v.size())));
			from = hi + 1;
		}
		return s.toString();
	}

	public static void main(String[] a) throws Exception {
		for (String s : Files.readAllLines(Path.of(a[0]))) {
			String[] f = s.split("\t");
			LOTS.computeIfAbsent(Integer.parseInt(f[0]) * 2 + Integer.parseInt(f[1]), k -> new ArrayList<>())
				.add(new L(new Planner.Lot(f[2], Integer.parseInt(f[4]), Integer.parseInt(f[5]), Integer.parseInt(f[6])), Float.parseFloat(f[3])));
		}
		Map<Long, P> land = new HashMap<>();
		int x0 = Integer.MAX_VALUE, z0 = x0, x1 = Integer.MIN_VALUE, z1 = x1;
		for (String s : Files.readAllLines(Path.of(a[3]))) {
			if (s.startsWith("x")) continue;
			String[] f = s.split(",");
			int x = Integer.parseInt(f[0]), z = Integer.parseInt(f[1]);
			land.put(((long) x << 32) ^ (z & 0xFFFFFFFFL), new P(Integer.parseInt(f[2]), f[3].equals("1"), Float.parseFloat(f[4]), Integer.parseInt(f[5]), f[6].equals("1")));
			x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z);
		}
		P none = new P(64, false, -1, 0, false);
		Planner.World w = new Planner.World() {
			P at(int x, int z) { return land.getOrDefault(((long) x << 32) ^ (z & 0xFFFFFFFFL), none); }
			public float centre(int x, int z) { return at(x, z).centre; }
			public boolean city(int x, int z) { return at(x, z).city; }
			public boolean reserved(int x, int z) { return at(x, z).reserved; }
			public int ground(int x, int z) { return at(x, z).ground; }
			public int region(int x, int z) { return at(x, z).region; }
			public Planner.Lot single(int g, int s, Random r, int side) { return pick(s == 5 ? 0 : s, 0, r, side); }
			public Planner.Lot multi(int g, int s, Random r) { return s >= 10 ? null : pick(s == 5 ? 0 : s, 1, r, -1); }
			public String lane(int g, int sides, boolean market, Random r) { return g == Planner.MIDDLE_EAST ? (market ? "market" : "lane") + sides : null; }
			public String field(int g, boolean near, Random r) { return r.nextFloat() < (near ? 0.15f : 0.5f) ? null : "f" + r.nextInt(3); }
		};
		Planner p = new Planner(Long.parseLong(a[1]), w);
		int px = 7, edge = 26; // the plan looks this far around a chunk
		x0 += edge; z0 += edge; x1 -= edge; z1 -= edge;
		BufferedImage img = new BufferedImage((x1 - x0 + 1) * px, (z1 - z0 + 1) * px, BufferedImage.TYPE_INT_RGB);
		List<Integer> moved = new ArrayList<>(), cut = new ArrayList<>(), fill = new ArrayList<>(), bank = new ArrayList<>(), roads = new ArrayList<>(), others = new ArrayList<>();
		int wanted = 0, used = 0, climbs = 0, badClimbs = 0, blocked = 0, patches = 0, split = 0;
		int[][] sides = { { 1, 0 }, { 0, 1 }, { -1, 0 }, { 0, -1 } };
		for (int x = x0; x <= x1; x++) for (int z = z0; z <= z1; z++) {
			Planner.Cell c = p.cell(x, z);
			int street = Planner.GROUND + Planner.STEP * p.level(x, z), d = w.ground(x, z) - street;
			if (w.city(x, z)) wanted++;
			boolean built = c.kind() != Planner.WILD;
			if (built) {
				used++;
				moved.add(Math.abs(d));
				if (d > 0) cut.add(d);
				if (d < 0) fill.add(-d);
				if (c.kind() == Planner.BUILDING && c.w() * c.d() > 1 && p.level(x, z) != p.level(x - c.ox(), z - c.oz())) split++;
			}
			for (int i = 0; i < 4; i++) {
				int nx = x + sides[i][0], nz = z + sides[i][1];
				Planner.Cell n = p.cell(nx, nz);
				if (built && n.kind() == Planner.WILD) bank.add(Math.abs(w.ground(nx, nz) - street));
				if (i > 1 || !built || n.kind() == Planner.WILD) continue;
				int diff = Math.abs(p.level(x, z) - p.level(nx, nz));
				if (c.kind() == Planner.STREET && n.kind() == Planner.STREET) {
					roads.add(diff);
					if (diff == 1) {
						climbs++;
						if (p.climb(x, z) != (i == 0 ? 1 : 2) && p.climb(nx, nz) != (i == 0 ? 3 : 0)) blocked++;
						boolean here = p.level(x, z) < p.level(nx, nz); // the ramp is on the lower chunk
						int lx = here ? x : nx, lz = here ? z : nz, across = 0;
						for (int k = 0; k < 4; k++) if (k % 2 != i % 2 && p.cell(lx + sides[k][0], lz + sides[k][1]).kind() == Planner.STREET) across++;
						if (across > 0) badClimbs++;
					}
				} else others.add(diff);
			}
			int g = w.ground(x, z);
			Color col = Color.getHSBColor(g < 63 ? 0.6f : 0.28f - Math.min(0.2f, (g - 63) / 350f), 0.45f, Math.max(0.35f, Math.min(1, 0.6f + (g - w.ground(x - 1, z - 1)) * 0.05f)));
			if (built) {
				float v = 0.45f + 0.07f * p.level(x, z);
				col = switch (c.kind()) { case 1 -> new Color(v * 0.45f, v * 0.45f, v * 0.45f); case 4 -> new Color(Math.min(1, v), Math.min(1, v * 0.85f), 0.25f); case 3 -> new Color(0.3f, Math.min(1, v), 0.3f); default -> new Color(Math.min(1, v), v * 0.6f, v * 0.5f); };
			}
			for (int i = 0; i < px; i++) for (int j = 0; j < px; j++) img.setRGB((x - x0) * px + i, (z - z0) * px + j, col.getRGB());
		}
		javax.imageio.ImageIO.write(img, "png", new java.io.File(a[2]));
		System.out.printf("%s%n  land used %.0f%% of what may be city%n  ground moved: mean %.1f; %s%n  cut on %.0f%%, mean %.1f; filled on %.0f%%, mean %.1f%n  banks to wild land: %s%n", Path.of(a[3]).getFileName(), 100.0 * used / wanted,
			moved.stream().mapToInt(i -> i).average().orElse(0), shares(moved, 3, 6, 9, 15), 100.0 * cut.size() / moved.size(), cut.stream().mapToInt(i -> i).average().orElse(0),
			100.0 * fill.size() / moved.size(), fill.stream().mapToInt(i -> i).average().orElse(0), shares(bank, 3, 6, 9, 15));
		System.out.printf("  street to street, levels: %s climbs %d, of them at a crossing %d, without a slope %d%n  other neighbours, levels: %s large buildings on two levels %d%n", shares(roads, 0, 1), climbs, badClimbs, blocked, shares(others, 0, 1), split);
	}
}
