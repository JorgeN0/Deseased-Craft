package realcities;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import mcjty.lostcities.varia.ChunkCoord;
import mcjty.lostcities.varia.Tools;
import mcjty.lostcities.worldgen.ChunkDriver;
import mcjty.lostcities.worldgen.ChunkHeightmap;
import mcjty.lostcities.worldgen.IDimensionInfo;
import mcjty.lostcities.worldgen.LostCityTerrainFeature;
import mcjty.lostcities.worldgen.LostTags;
import mcjty.lostcities.worldgen.lost.BuildingInfo;
import net.minecraft.core.BlockPos;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.Property;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraftforge.registries.ForgeRegistries;

/** What makes a city follow the land: banks beside it, slopes where a street climbs to the next street level, walls and railings where the ground drops */
public final class Slopes {
	/** The land beside a city meets its streets over this many blocks. One chunk, because only neighbours are looked at. */
	private static final int REACH = 16;
	private static final BlockState AIR = Blocks.f_50016_.m_49966_();
	/** What the sides of a slope and the walls under a higher neighbourhood are made of, by region */
	private static final Block[] SIDES = { block("stone_bricks"), block("smooth_sandstone"), block("polished_andesite"), block("stone_bricks"), block("cobblestone") };
	/** What stands at the edge where the ground ends above the next neighbourhood, by region */
	private static final Block[] RAILS = { block("iron_bars"), block("sandstone_wall"), block("andesite_wall"), block("spruce_fence"), block("cobblestone_wall") };
	private static final String[] NAMES = { "north", "east", "south", "west" };
	/** Ground that has no half blocks */
	private static final Set<Block> SOIL = Set.of(block("grass_block"), block("dirt"), block("coarse_dirt"), block("podzol"), block("moss_block"), block("mud"));
	private static final String[] SLABS = { "andesite", "polished_blackstone", "blackstone", "stone", "smooth_stone", "cobblestone", "mud_brick", "smooth_sandstone", "granite",
		"diorite", "polished_deepslate", "mossy_cobblestone", "brick", "smooth_quartz" };
	private static final Map<Block, BlockState> HALVES = new HashMap<>();

	private Slopes() {
	}

	private static Block block(String name) {
		return ForgeRegistries.BLOCKS.getValue(new ResourceLocation(name));
	}

	// ---- banks

	/**
	 * Moves the ground of a chunk outside the city up or down, the more the closer it is to a street or building. Takes the
	 * place of the terrain correction of Lost Cities, which makes walls of earth.
	 */
	public static void blend(IDimensionInfo info, ChunkCoord coord, ChunkHeightmap heightmap) {
		int[] street = new int[9];
		boolean any = false;
		for (int i = 0; i < 9; i++) {
			street[i] = Integer.MIN_VALUE;
			if (i == 4) continue;
			BuildingInfo next = BuildingInfo.getBuildingInfo(coord.offset(i % 3 - 1, i / 3 - 1), info);
			if (!next.isCity) continue;
			street[i] = next.getCityGroundLevel();
			any = true;
		}
		if (!any) return;
		ChunkDriver driver = info.getFeature().driver;
		for (int x = 0; x < 16; x++) {
			for (int z = 0; z < 16; z++) {
				int wx = coord.chunkX() * 16 + x, wz = coord.chunkZ() * 16 + z;
				double wobble = 1 + 0.25 * (1 + Math.sin(wx * 0.23 + 1.7 * Math.sin(wz * 0.11)) * Math.cos(wz * 0.19 + 1.3 * Math.sin(wx * 0.13)));
				double most = 0, sum = 0, weight = 0;
				for (int i = 0; i < 9; i++) {
					if (street[i] == Integer.MIN_VALUE) continue;
					double dx = i % 3 == 0 ? x + 0.5 : i % 3 == 2 ? 15.5 - x : 0, dz = i / 3 == 0 ? z + 0.5 : i / 3 == 2 ? 15.5 - z : 0;
					double t = 1 - Math.hypot(dx, dz) * wobble / REACH;
					if (t <= 0) continue;
					t = t * t * (3 - 2 * t);
					double w = t * t / (1.02 - t);
					sum += w * street[i];
					weight += w;
					most = Math.max(most, t);
				}
				if (most == 0) continue;
				int top = top(driver, x, z);
				int to = (int) Math.round(top + (sum / weight - top) * most);
				move(driver, x, z, top, to);
				if (x == 8 && z == 8) heightmap.setHeight(heightmap.getHeight() + to - top);
			}
		}
	}

	private static boolean loose(BlockState state) {
		return LostCityTerrainFeature.isEmpty(state) || state.m_60713_(Blocks.f_50126_) || state.m_60713_(Blocks.f_50125_) || Tools.hasTag(state.m_60734_(), LostTags.FOLIAGE_TAG);
	}

	/** Highest block of the ground */
	private static int top(ChunkDriver driver, int x, int z) {
		int y = driver.getPrimer().m_5885_(Heightmap.Types.WORLD_SURFACE_WG, x, z) + 1;
		while (y > -50 && loose(driver.getBlock(x, y, z))) y--;
		return y;
	}

	private static void move(ChunkDriver driver, int x, int z, int top, int to) {
		if (to == top) return;
		BlockState[] layers = new BlockState[6];
		for (int i = 0; i < layers.length; i++) {
			layers[i] = driver.getBlock(x, top - i, z);
			if (i > 0 && loose(layers[i])) layers[i] = layers[i - 1]; // a cave
		}
		if (to >= Planner.SHORE && layers[0].m_60713_(Blocks.f_50493_)) layers[0] = Blocks.f_50440_.m_49966_();
		BlockState above = driver.getBlock(x, top + 1, z);
		for (int y = to; y > Math.min(to, top) - layers.length; y--) driver.setBlockRange(x, y, z, y + 1, layers[Math.min(layers.length - 1, to - y)]);
		for (int y = to + 1; y <= top + 1; y++) driver.setBlockRange(x, y, z, y + 1, AIR);
		// Plants move with the ground
		if (!above.m_60795_() && !LostCityTerrainFeature.isEmpty(above) && loose(above) && !above.m_60713_(Blocks.f_50126_)) {
			driver.setBlockRange(x, to + 1, z, to + 2, driver.getBlock(x, to + 1, z).m_60795_() ? above : driver.getBlock(x, to + 1, z));
		}
	}

	// ---- streets

	/** Height of a slope in half blocks, at 0 to 15 blocks from its lower end: 12 halves are the 6 blocks to the next level */
	static int height(int k) {
		return Math.round(2 * Planner.STEP * (k + 1) / 17f);
	}

	/**
	 * Builds the slope of a street that climbs, and joins it to the street above. Works with the blocks that the street has
	 * there, so it fits every kind of street. Also puts up the walls and railings. Runs in the last step of a chunk.
	 */
	static boolean street(ChunkAccess chunk, LevelChunkSection[] sections, int bottom, RealCities.Street street) {
		int ground = street.ground() - bottom;
		for (int s = 0; s < 4; s++) {
			if ((street.joins() & 1 << s) == 0) continue;
			// The wall at the edge ends where the slope arrives
			for (int t = street.country() ? 0 : 3; t < (street.country() ? 16 : 13); t++) {
				int[] from = at(s, 13, t), to = at(s, 15, t);
				Materials.set(sections, to[0], ground, to[1], Materials.get(sections, from[0], ground, from[1]));
				clear(chunk, sections, bottom, to[0], ground + 1, ground + 3, to[1]);
			}
		}
		walls(sections, ground, street);
		if (street.kind() != Planner.FIELD) rails(sections, ground, street); // fields have fences
		if (street.climb() < 0) return true;
		BlockState side = SIDES[street.region()].m_49966_();
		for (int t = 0; t < 16; t++) {
			if (!street.country() && (t < 3 || t > 12)) continue; // the pavement stays, there are front doors
			BlockState[] lane = new BlockState[16];
			for (int k = 0; k < 16; k++) {
				int[] p = at(street.climb(), k, t);
				lane[k] = Materials.get(sections, p[0], ground, p[1]);
			}
			for (int k = 0; k < 16; k++) {
				int[] at = at(street.climb(), k, t);
				int x = at[0], z = at[1], h = height(k);
				BlockState surface = lane[k];
				if (surface.m_60795_()) continue;
				// A soil strip crossing a city carriageway (e.g. a dead-end verge) would be rounded up to a full-block step
				if (!street.country() && t > 3 && t < 12 && SOIL.contains(surface.m_60734_())) surface = roadSurface(lane, k, side);
				if (street.country()) h = Math.round(h * Math.min(1, (Math.min(t, 15 - t) + 1) / 4f));
				boolean soil = SOIL.contains(surface.m_60734_()), wall = !street.country() && (t == 3 || t == 12) && h > 2;
				if (soil || wall) h = (h + 1) / 2 * 2 + (wall ? 2 : 0);
				clear(chunk, sections, bottom, x, ground + 1, ground + 9, z);
				if (h == 0) continue;
				BlockState below = soil || street.country() ? Blocks.f_50493_.m_49966_() : side;
				if (h > 1) Materials.set(sections, x, ground, z, below);
				else if (surface != lane[k]) Materials.set(sections, x, ground, z, surface);
				for (int y = 1; y <= h / 2; y++) Materials.set(sections, x, ground + y, z, wall ? side : y == h / 2 ? surface : below);
				if (h % 2 == 1) Materials.set(sections, x, ground + h / 2 + 1, z, half(surface));
			}
		}
		return true;
	}

	/** Nearest non-soil block along the same lane of a ramp, preferring the middle of the chunk */
	private static BlockState roadSurface(BlockState[] lane, int k, BlockState fallback) {
		int dir = k < 8 ? 1 : -1;
		for (int d = 1; d < 16; d++) {
			int a = k + dir * d, b = k - dir * d;
			if (a >= 0 && a < 16 && !lane[a].m_60795_() && !SOIL.contains(lane[a].m_60734_())) return lane[a];
			if (b >= 0 && b < 16 && !lane[b].m_60795_() && !SOIL.contains(lane[b].m_60734_())) return lane[b];
		}
		return fallback;
	}

	/** Below such an edge the ground shows. Cover the soil, the rock and the foundations there with the stone of the region. */
	private static void walls(LevelChunkSection[] sections, int ground, RealCities.Street street) {
		BlockState side = SIDES[street.region()].m_49966_();
		for (int s = 0; s < 4; s++) {
			if ((street.drops() & 1 << s) == 0) continue;
			for (int t = 0; t < 16; t++) {
				int[] at = at(s, 15, t);
				for (int y = ground - 1; y > ground - Planner.STEP * street.depth(); y--) {
					BlockState state = Materials.get(sections, at[0], y, at[1]);
					// A cellar keeps its windows, doors and furniture
					boolean solid = state.m_60815_() && state.m_60838_(net.minecraft.world.level.EmptyBlockGetter.INSTANCE, BlockPos.f_121853_) && !state.m_155947_();
					if (solid || street.kind() != Planner.BUILDING && !state.m_155947_()) Materials.set(sections, at[0], y, at[1], side);
				}
			}
		}
	}

	/** Railings where the ground drops to a lower street level, but not where a slope arrives */
	private static void rails(LevelChunkSection[] sections, int ground, RealCities.Street street) {
		boolean[][] rail = new boolean[16][16];
		for (int s = 0; s < 4; s++) {
			if ((street.drops() & 1 << s) == 0) continue;
			boolean joined = (street.joins() & 1 << s) != 0;
			for (int t = 0; t < 16; t++) {
				if (joined && (street.country() || t > 2 && t < 13)) continue;
				int[] at = at(s, 15, t);
				if (!free(Materials.get(sections, at[0], ground, at[1])) && free(Materials.get(sections, at[0], ground + 1, at[1])) && free(Materials.get(sections, at[0], ground + 2, at[1]))) rail[at[0]][at[1]] = true;
			}
		}
		for (int x = 0; x < 16; x++) {
			for (int z = 0; z < 16; z++) {
				if (!rail[x][z]) continue;
				BlockState state = RAILS[street.region()].m_49966_();
				for (int s = 0; s < 4; s++) {
					int nx = x + Planner.DX[s], nz = z + Planner.DZ[s];
					// In the next chunk the railing goes on along the same edge
					boolean on = nx >= 0 && nz >= 0 && nx < 16 && nz < 16 ? rail[nx][nz] : (street.more() >> 4 * s & edges(x, z) & ~(1 << s | 1 << (s + 2 & 3))) != 0;
					if (on) state = with(with(state, NAMES[s], "true"), NAMES[s], "low");
				}
				Materials.set(sections, x, ground + 1, z, state);
				if (!Materials.get(sections, x, ground + 2, z).m_60795_()) Materials.set(sections, x, ground + 2, z, AIR); // the upper half of a plant
			}
		}
	}

	/** The sides of the chunk that this column touches */
	private static int edges(int x, int z) {
		return (z == 0 ? 1 << Planner.N : 0) | (x == 15 ? 1 << Planner.E : 0) | (z == 15 ? 1 << Planner.S : 0) | (x == 0 ? 1 << Planner.W : 0);
	}

	/** Air, or a plant that one can walk through */
	private static boolean free(BlockState state) {
		return state.m_60819_().m_76178_() && state.m_60812_(net.minecraft.world.level.EmptyBlockGetter.INSTANCE, BlockPos.f_121853_).m_83281_();
	}

	private static BlockState with(BlockState state, String name, String value) {
		return with(state, state.m_60734_().m_49965_().m_61081_(name), value);
	}

	private static <T extends Comparable<T>> BlockState with(BlockState state, Property<T> property, String value) {
		return property == null ? state : property.m_6215_(value).map(v -> state.m_61124_(property, v)).orElse(state);
	}

	/** Position in the chunk: k from 0 at the far side to 15 at side s, t across */
	private static int[] at(int s, int k, int t) {
		return switch (s) {
			case Planner.N -> new int[] { t, 15 - k };
			case Planner.E -> new int[] { k, t };
			case Planner.S -> new int[] { t, k };
			default -> new int[] { 15 - k, t };
		};
	}

	private static void clear(ChunkAccess chunk, LevelChunkSection[] sections, int bottom, int x, int from, int to, int z) {
		for (int y = from; y <= to; y++) {
			BlockState state = Materials.get(sections, x, y, z);
			if (state.m_60795_()) continue;
			if (state.m_155947_()) chunk.m_8114_(new BlockPos(chunk.m_7697_().m_45604_() + x, bottom + y, chunk.m_7697_().m_45605_() + z));
			Materials.set(sections, x, y, z, AIR);
		}
	}

	/** The slab of this block, or the slab with the most similar colour */
	private static synchronized BlockState half(BlockState state) {
		return HALVES.computeIfAbsent(state.m_60734_(), b -> {
			ResourceLocation id = ForgeRegistries.BLOCKS.getKey(b);
			String name = id.m_135815_();
			for (String n : new String[] { name, name.replaceAll("s$", ""), name.replaceAll("_block$", ""), name.replaceAll("_paving$", "") }) {
				ResourceLocation slab = new ResourceLocation(id.m_135827_(), n + "_slab");
				if (ForgeRegistries.BLOCKS.containsKey(slab)) return ForgeRegistries.BLOCKS.getValue(slab).m_49966_();
			}
			int colour = colour(b), best = Integer.MAX_VALUE;
			Block found = null;
			for (String n : SLABS) {
				Block slab = block(n + "_slab");
				int c = colour(slab), d = 0;
				for (int i = 0; i < 24; i += 8) d += Math.pow((c >> i & 255) - (colour >> i & 255), 2);
				if (d < best) {
					best = d;
					found = slab;
				}
			}
			return found.m_49966_();
		});
	}

	private static int colour(Block b) {
		return b.m_49966_().m_284242_(net.minecraft.world.level.EmptyBlockGetter.INSTANCE, BlockPos.f_121853_).f_283871_;
	}
}
