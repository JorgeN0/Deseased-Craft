package realcities;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.IOException;
import java.io.Reader;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import com.mojang.brigadier.StringReader;
import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.commands.arguments.blocks.BlockStateParser;
import net.minecraft.core.BlockPos;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.packs.resources.Resource;
import net.minecraft.server.packs.resources.ResourceManager;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CrossCollisionBlock;
import net.minecraft.world.level.block.WallBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BooleanProperty;
import net.minecraft.world.level.block.state.properties.EnumProperty;
import net.minecraft.world.level.block.state.properties.Property;
import net.minecraft.world.level.block.state.properties.WallSide;
import net.minecraft.world.level.chunk.ChunkAccess;
import net.minecraft.world.level.chunk.LevelChunkSection;
import net.minecraft.world.level.levelgen.Heightmap;
import net.minecraft.world.level.levelgen.feature.Feature;
import net.minecraft.world.level.levelgen.feature.FeaturePlaceContext;
import net.minecraft.world.level.levelgen.feature.configurations.NoneFeatureConfiguration;
import net.minecraftforge.registries.ForgeRegistries;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

/**
 * Builds the pack's American buildings from the materials of another region. Lost Cities has no setting for that, so
 * this runs as the last step of a chunk (see data/realcities/forge/biome_modifier) and replaces blocks by the tables in
 * data/injury_fusion/realcities/materials/REGION.json. Each building gets one of the variants of its region.
 */
public final class Materials extends Feature<NoneFeatureConfiguration> {
	private static final Logger LOG = LogManager.getLogger("realcities");

	/** One table. The block states are worked out when they are first met. */
	record Table(float weight, Map<Block, Block> blocks, Map<BlockState, BlockState> states) {
		BlockState swap(BlockState from) {
			Block to = blocks.get(from.m_60734_());
			return to == null ? from : states.computeIfAbsent(from, s -> withProperties(s, to.m_49966_()));
		}
	}

	/** The table of a chunk, used from the height of the street up: below are natural stone and cellars */
	record Job(Table table, int street) {
	}

	/** Chunks that Lost Cities is about to build */
	private static final Map<Long, Job> EXPECTED = new ConcurrentHashMap<>();
	/**
	 * Stand-ins (note blocks that sound) and the plants that they become. Lost Cities checks the plants next to every block
	 * it places, when the chunk has no light yet and the soil is not in the world yet, and removes nearly all of them.
	 */
	private static volatile Map<BlockState, BlockState> plants = Map.of();
	private final Map<String, List<Table>> regions = new HashMap<>();

	public Materials() {
		super(NoneFeatureConfiguration.f_67815_);
	}

	Materials(ResourceManager resources) {
		this();
		EXPECTED.clear();
		for (Planner.Region region : Planner.REGIONS) {
			JsonObject file = read(resources, "realcities/materials/" + region.id() + ".json");
			if (file == null) continue;
			List<Table> tables = new ArrayList<>();
			int unknown = 0;
			for (JsonElement v : file.getAsJsonArray("variants")) {
				Map<Block, Block> blocks = new HashMap<>();
				for (Map.Entry<String, JsonElement> e : v.getAsJsonObject().getAsJsonObject("blocks").entrySet()) {
					ResourceLocation from = new ResourceLocation(e.getKey()), to = new ResourceLocation(e.getValue().getAsString());
					if (ForgeRegistries.BLOCKS.containsKey(from) && ForgeRegistries.BLOCKS.containsKey(to)) blocks.put(ForgeRegistries.BLOCKS.getValue(from), ForgeRegistries.BLOCKS.getValue(to));
					else unknown++;
				}
				tables.add(new Table(v.getAsJsonObject().get("weight").getAsFloat(), blocks, new ConcurrentHashMap<>()));
			}
			regions.put(region.id(), tables);
			LOG.info("Materials for {}: {} variants, {} replacements left out because a block does not exist", region.id(), tables.size(), unknown);
		}
	}

	static void loadPlants(ServerLevel level) {
		JsonObject file = read(level.m_7654_().m_177941_(), "realcities/plants.json");
		if (file == null) return;
		Map<BlockState, BlockState> all = new HashMap<>();
		for (Map.Entry<String, JsonElement> e : file.entrySet()) {
			BlockState plant;
			try {
				plant = state(level, e.getValue().getAsString());
			} catch (RuntimeException | CommandSyntaxException x) {
				LOG.warn("No such plant: {}", e.getValue());
				plant = Blocks.f_50016_.m_49966_();
			}
			BlockState standIn;
			try {
				standIn = state(level, e.getKey());
			} catch (CommandSyntaxException x) {
				throw new IllegalStateException(x);
			}
			for (BlockState s : standIn.m_60734_().m_49965_().m_61056_()) if (sameButInstrument(s, standIn)) all.put(s, plant);
		}
		plants = all;
		LOG.info("{} kinds of plants", file.size());
	}

	/** The game changes the instrument of a note block when something is placed above or below it, a tree for example. */
	private static boolean sameButInstrument(BlockState a, BlockState b) {
		for (Property<?> p : a.m_61147_()) {
			String name = p.m_61708_();
			if (!name.equals("instrument") && !a.m_61143_(p).equals(b.m_61143_(p))) return false;
		}
		return true;
	}

	/** Undoes what the game did because a stand-in is a solid block: snow on top of it, and fences that attach to it. */
	private static void tidy(LevelChunkSection[] sections, int x, int y, int z) {
		if (get(sections, x, y + 1, z).m_60713_(Blocks.f_50125_)) set(sections, x, y + 1, z, Blocks.f_50016_.m_49966_());
		detach(sections, x - 1, y, z, CrossCollisionBlock.f_52310_, WallBlock.f_57950_);
		detach(sections, x + 1, y, z, CrossCollisionBlock.f_52312_, WallBlock.f_57953_);
		detach(sections, x, y, z - 1, CrossCollisionBlock.f_52311_, WallBlock.f_57952_);
		detach(sections, x, y, z + 1, CrossCollisionBlock.f_52309_, WallBlock.f_57951_);
	}

	private static void detach(LevelChunkSection[] sections, int x, int y, int z, BooleanProperty fence, EnumProperty<WallSide> wall) {
		if (x < 0 || x > 15 || z < 0 || z > 15) return;
		BlockState state = get(sections, x, y, z);
		if (state.m_60734_() instanceof CrossCollisionBlock) set(sections, x, y, z, state.m_61124_(fence, false));
		else if (state.m_60734_() instanceof WallBlock) set(sections, x, y, z, state.m_61124_(wall, WallSide.NONE));
	}

	static BlockState get(LevelChunkSection[] sections, int x, int y, int z) {
		return y >> 4 < sections.length ? sections[y >> 4].m_62982_(x, y & 15, z) : Blocks.f_50016_.m_49966_();
	}

	static void set(LevelChunkSection[] sections, int x, int y, int z, BlockState state) {
		sections[y >> 4].m_62986_(x, y & 15, z, state);
	}

	private static BlockState state(ServerLevel level, String text) throws CommandSyntaxException {
		return BlockStateParser.m_234691_(level.m_246945_(Registries.f_256747_), new StringReader(text), false).f_234748_();
	}

	/** A file of the data pack injury_fusion, or null */
	static JsonObject read(ResourceManager resources, String path) {
		int slash = path.lastIndexOf('/');
		for (Map.Entry<ResourceLocation, Resource> e : resources.m_214159_(path.substring(0, slash), l -> l.toString().equals("injury_fusion:" + path)).entrySet()) {
			try (Reader in = e.getValue().m_215508_()) {
				return JsonParser.parseReader(in).getAsJsonObject();
			} catch (IOException | RuntimeException x) {
				LOG.error("Cannot read {}", path, x);
			}
		}
		return null;
	}

	/** The table for the building whose first chunk is x z, or null if it stays as it is */
	Table pick(String region, int x, int z) {
		List<Table> tables = regions.get(region);
		if (tables == null || tables.isEmpty()) return null;
		float sum = 0;
		for (Table t : tables) sum += t.weight;
		long h = (x * 341873128712L + z * 132897987541L) * 0x9E3779B97F4A7C15L;
		float v = (h >>> 40) / (float) (1 << 24) * sum;
		for (Table t : tables) if ((v -= t.weight) < 0) return t;
		return tables.get(0);
	}

	static void expect(int x, int z, Table table, int street) {
		if (table != null) EXPECTED.put(((long) x << 32) ^ (z & 0xFFFFFFFFL), new Job(table, street));
	}

	@Override
	public boolean m_142674_(FeaturePlaceContext<NoneFeatureConfiguration> context) {
		BlockPos at = context.m_159777_();
		int cx = at.m_123341_() >> 4, cz = at.m_123343_() >> 4;
		Job job = EXPECTED.remove(((long) cx << 32) ^ (cz & 0xFFFFFFFFL));
		Map<BlockState, BlockState> plants = Materials.plants;
		if (!context.m_159774_().m_6018_().m_46472_().m_135782_().toString().equals("minecraft:overworld")) return false;
		Table table = job == null ? null : job.table;
		int bottom = context.m_159774_().m_141937_();
		ChunkAccess chunk = context.m_159774_().m_6325_(cx, cz);
		LevelChunkSection[] sections = chunk.m_7103_();
		List<int[]> planted = new ArrayList<>();
		for (int i = Math.floorDiv((job == null ? Planner.GROUND : job.street) - bottom, 16); i < sections.length; i++) {
			LevelChunkSection section = sections[i];
			if (section.m_188008_()) continue;
			boolean swap = table != null && section.m_63002_(s -> table.blocks.containsKey(s.m_60734_()));
			if (!swap && !section.m_63002_(plants::containsKey)) continue;
			for (int y = job == null ? 0 : Math.max(0, job.street - bottom - i * 16); y < 16; y++) {
				for (int z = 0; z < 16; z++) {
					for (int x = 0; x < 16; x++) {
						BlockState from = section.m_62982_(x, y, z), to = plants.get(from);
						if (to != null) planted.add(new int[] { x, i * 16 + y, z });
						else to = swap ? table.swap(from) : from;
						if (to != from) section.m_62986_(x, y, z, to);
					}
				}
			}
		}
		for (int[] p : planted) tidy(sections, p[0], p[1], p[2]);
		RealCities.Street street = RealCities.street(cx, cz);
		boolean sloped = street != null && Slopes.street(chunk, sections, bottom, street);
		if (sloped || !planted.isEmpty()) Heightmap.m_64256_(chunk, EnumSet.of(Heightmap.Types.MOTION_BLOCKING, Heightmap.Types.MOTION_BLOCKING_NO_LEAVES,
			Heightmap.Types.OCEAN_FLOOR, Heightmap.Types.WORLD_SURFACE));
		return true;
	}

	private static BlockState withProperties(BlockState from, BlockState to) {
		for (Property<?> p : from.m_61147_()) if (to.m_61138_(p)) to = copy(from, to, p);
		return to;
	}

	private static <T extends Comparable<T>> BlockState copy(BlockState from, BlockState to, Property<T> p) {
		return to.m_61124_(p, from.m_61143_(p));
	}
}
