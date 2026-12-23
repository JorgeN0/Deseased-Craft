import java.awt.Color;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.nio.file.*;
import java.util.*;
import net.minecraft.world.level.levelgen.LegacyRandomSource;
import net.minecraft.world.level.levelgen.synth.SimplexNoise;
import realcities.Planner;

/** Draws the city plan and prints its numbers, without the game. Arguments: lots.tsv out.png seed size(chunks) scale offset inner threshold [pixels] */
public class Draw {
	record L(Planner.Lot lot, float weight) { }
	static final Map<Integer, List<L>> LOTS = new HashMap<>();

	static SimplexNoise noise;
	static double noiseAt(double x, double y) { // as in Lost Cities' PerlinNoiseGenerator14, whose four levels share one seed
		double v = 0, f = 1;
		for (int i = 0; i < 4; i++, f /= 2) v += noise.m_75464_(x * f, y * f) / f;
		return v;
	}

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

	public static void main(String[] a) throws Exception {
		for (String s : Files.readAllLines(Path.of(a[0]))) {
			String[] f = s.split("\t");
			LOTS.computeIfAbsent(Integer.parseInt(f[0]) * 2 + Integer.parseInt(f[1]), k -> new ArrayList<>())
				.add(new L(new Planner.Lot(f[2], Integer.parseInt(f[4]), Integer.parseInt(f[5]), Integer.parseInt(f[6])), Float.parseFloat(f[3])));
		}
		long seed = Long.parseLong(a[2]);
		int size = Integer.parseInt(a[3]), px = a.length > 8 ? Integer.parseInt(a[8]) : 4;
		double scale = Double.parseDouble(a[4]), off = Double.parseDouble(a[5]), inner = Double.parseDouble(a[6]), thr = Double.parseDouble(a[7]);
		noise = new SimplexNoise(new LegacyRandomSource(seed));
		Planner.World w = new Planner.World() {
			float f(int x, int z) { return (float) Math.max(0, noiseAt(x / scale, z / scale) * inner - off); }
			public float centre(int x, int z) { return Math.max(0, (float) ((f(x, z) - thr) / (1 - thr))); }
			public boolean city(int x, int z) { return f(x, z) > thr; }
			public boolean reserved(int x, int z) { int mx = Math.floorMod(x + 1, 20), mz = Math.floorMod(z + 1, 20); return mx == 0 && mz == 10 || mx == 10 && mz == 0; }
			public Planner.Lot single(int s, Random r, int side) { return pick(s, 0, r, side); }
			public Planner.Lot multi(int s, Random r) { return pick(s, 1, r, -1); }
		};
		Planner p = new Planner(seed, w);
		BufferedImage img = new BufferedImage(size * px, size * px, BufferedImage.TYPE_INT_RGB);
		Graphics2D g = img.createGraphics();
		int[] kinds = new int[4], zones = new int[5];
		Map<String, Integer> count = new TreeMap<>();
		int h = size / 2, dead = 0, streets = 0, landlocked = 0, broken = 0;
		Color[] fill = { new Color(0xC9A27A), new Color(0xE8B96A), new Color(0xC46A4A), new Color(0x5B4B8A), new Color(0xD84A8A) };
		for (int x = -h; x < h; x++) for (int z = -h; z < h; z++) {
			Planner.Cell c = p.cell(x, z);
			kinds[c.kind()]++;
			if (c.kind() == Planner.BUILDING) {
				zones[c.style()]++;
				if (c.ox() == 0 && c.oz() == 0) count.merge(c.building().replaceAll("^.*/|_(90|180|270)$", ""), 1, Integer::sum);
				Planner.Cell o = p.cell(x - c.ox(), z - c.oz());
				if (o.kind() != Planner.BUILDING || !o.building().equals(c.building()) || o.ox() != 0 || o.oz() != 0) broken++;
				if (c.w() * c.d() == 1 && p.cell(x + 1, z).kind() != 1 && p.cell(x - 1, z).kind() != 1 && p.cell(x, z + 1).kind() != 1 && p.cell(x, z - 1).kind() != 1) landlocked++;
			}
			if (c.kind() == Planner.STREET) {
				int n = 0;
				for (int[] q : new int[][] { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } }) if (p.cell(x + q[0], z + q[1]).kind() == Planner.STREET) n++;
				streets++;
				if (n <= 1) dead++;
			}
			Color col = switch (c.kind()) { case 0 -> new Color(0x9CC48A); case 1 -> c.main() ? new Color(0x3A3A3A) : new Color(0x808080); case 3 -> new Color(0x6FAF5A); default -> fill[c.style()]; };
			g.setColor(col);
			int ix = (x + h) * px, iz = (z + h) * px;
			g.fillRect(ix, iz, px, px);
			if (c.kind() == Planner.BUILDING && px > 3) {
				g.setColor(col.darker());
				if (c.ox() == 0) g.drawLine(ix, iz, ix, iz + px - 1);
				if (c.oz() == 0) g.drawLine(ix, iz, ix + px - 1, iz);
			}
		}
		List<Float> centres = new ArrayList<>();
		for (int x = -h; x < h; x++) for (int z = -h; z < h; z++) if (w.city(x, z)) centres.add(w.centre(x, z));
		Collections.sort(centres);
		StringBuilder q = new StringBuilder("centre at 10%, 20% ... 90%, 95% of the city:");
		for (double s : new double[] { .1, .15, .2, .3, .4, .5, .6, .7, .8, .85, .9, .95 }) q.append(String.format(" %.2f", centres.get((int) (s * centres.size()))));
		System.out.println(q);
		javax.imageio.ImageIO.write(img, "png", new java.io.File(a[1]));
		int city = kinds[1] + kinds[2] + kinds[3];
		System.out.printf("city %.0f%% of land; road %.0f%% building %.0f%% open %.0f%% of city; dead ends %.0f%% of roads; landlocked %d, broken %d%n", 100.0 * city / (size * size),
			100.0 * kinds[1] / city, 100.0 * kinds[2] / city, 100.0 * kinds[3] / city, 100.0 * dead / streets, landlocked, broken);
		System.out.println("building chunks: edge " + zones[0] + " suburb " + zones[1] + " inner " + zones[2] + " core " + zones[3] + " shops " + zones[4]);
		System.out.println(count);
	}
}
