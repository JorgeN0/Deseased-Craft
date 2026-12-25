package realcities;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.InputStreamReader;
import java.io.Reader;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.HashMap;
import java.util.Map;
import java.util.Random;
import mcjty.lostcities.api.LostChunkCharacteristics;
import mcjty.lostcities.api.LostCityEvent;
import mcjty.lostcities.api.MultiPos;
import mcjty.lostcities.api.RailChunkType;
import mcjty.lostcities.config.LostCityProfile;
import mcjty.lostcities.setup.Registration;
import mcjty.lostcities.varia.ChunkCoord;
import mcjty.lostcities.worldgen.IDimensionInfo;
import mcjty.lostcities.worldgen.LostCityFeature;
import mcjty.lostcities.worldgen.lost.BiomeInfo;
import mcjty.lostcities.worldgen.lost.BuildingInfo;
import mcjty.lostcities.worldgen.lost.City;
import mcjty.lostcities.worldgen.lost.Railway;
import mcjty.lostcities.worldgen.lost.cityassets.AssetRegistries;
import mcjty.lostcities.worldgen.lost.cityassets.Building;
import mcjty.lostcities.worldgen.lost.cityassets.CityStyle;
import mcjty.lostcities.worldgen.lost.cityassets.MultiBuilding;
import net.minecraft.core.Holder;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.tags.TagKey;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraft.world.level.biome.Biome;
import net.minecraft.world.level.levelgen.feature.Feature;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import org.apache.logging.log4j.LogManager;
import org.apache.logging.log4j.Logger;

/**
 * Gives Lost Cities the street plan of Planner. Lost Cities announces what it wants to do with a chunk before it does it
 * (CharacteristicsEvent); this replaces that decision. Lost Cities still decides where a city can be and builds it.
 *
 * Lost Cities posts the event while it holds the lock of BuildingInfo, so only one thread at a time gets here.
 */
@Mod("realcities")
public final class RealCities {
	private static final Logger LOG = LogManager.getLogger("realcities");
	private static final String[] ZONES = { "edge", "suburb", "inner", "core", "shops", "rural" };
	/** Namespace of our own buildings and styles */
	private static final String OWN = "injury_fusion:";
	private static final TagKey<Biome> WATER = tag("water");
	@SuppressWarnings("unchecked")
	private static final TagKey<Biome>[] REGION_TAGS = new TagKey[Planner.REGIONS.length];
	static {
		for (int i = 0; i < REGION_TAGS.length; i++) REGION_TAGS[i] = tag(Planner.REGIONS[i].id());
	}
	private static final String[] TURNS = { "", "_90", "_180", "_270" };

	/** Building without its turn -> the turned copy whose front faces north, east, south, west */
	private static final Map<String, String[]> FACING = new HashMap<>();
	private static final Map<String, Integer> FRONT = new HashMap<>();
	private static final DeferredRegister<Feature<?>> FEATURES = DeferredRegister.create(ForgeRegistries.FEATURES, "realcities");
	private static Field lonely;
	private static Plan plan;
	private static int errors;

	public RealCities() {
		try (Reader in = new InputStreamReader(RealCities.class.getResourceAsStream("/fronts.json"), StandardCharsets.UTF_8)) {
			JsonObject fronts = JsonParser.parseReader(in).getAsJsonObject();
			for (Map.Entry<String, JsonElement> e : fronts.entrySet()) {
				int side = "NESW".indexOf(e.getValue().getAsString());
				FRONT.put(e.getKey(), side);
				FACING.computeIfAbsent(family(e.getKey()), k -> new String[4])[side] = e.getKey();
			}
			lonely = Building.class.getDeclaredField("prefersLonely");
			lonely.setAccessible(true);
		} catch (Exception e) {
			LOG.error("Not started, cities keep the layout of Lost Cities", e);
			return;
		}
		FEATURES.register("materials", Materials::new);
		FEATURES.register(FMLJavaModLoadingContext.get().getModEventBus());
		MinecraftForge.EVENT_BUS.addListener(EventPriority.NORMAL, false, LostCityEvent.CharacteristicsEvent.class, RealCities::onPlan);
	}

	private static TagKey<Biome> tag(String name) {
		return TagKey.m_203882_(Registries.f_256952_, new ResourceLocation("injury_fusion", "region/" + name));
	}

	private static String family(String id) {
		for (int i = 1; i < 4; i++) if (id.endsWith(TURNS[i])) return id.substring(0, id.length() - TURNS[i].length());
		return id;
	}

	private static void onPlan(LostCityEvent.CharacteristicsEvent event) {
		LostChunkCharacteristics c = event.getCharacteristics();
		try {
			// Most buildings of the pack ask for no neighbours, which would empty every second lot
			if (c.buildingType instanceof Building b) lonely.setFloat(b, 0);
			if (!c.isCity) return;
			IDimensionInfo info = ((LostCityFeature) Registration.LOSTCITY_FEATURE.get()).getDimensionInfo(event.getWorld());
			if (info == null || info.getProfile().CITY_CHANCE >= 0) return; // made for cities placed by noise
			if (plan == null || plan.info != info) {
				plan = new Plan(info, event.getWorld());
				if (Boolean.getBoolean("realcities.scout")) plan.scout();
				if (System.getProperty("realcities.dump") != null) plan.dump(System.getProperty("realcities.dump"));
				LOG.info("Planning the cities of {}", info.getType().m_135782_());
			}
			plan.level = event.getWorld();
			Planner.Cell cell = plan.planner.cell(event.getChunkX(), event.getChunkZ());
			int level = plan.planner.level(event.getChunkX(), event.getChunkZ());
			apply(plan, cell, c, event.getChunkX(), event.getChunkZ());
			if (cell.kind() != Planner.WILD) c.cityLevel = level;
			if (cell.kind() == Planner.BUILDING && !cell.building().startsWith(OWN)) {
				Materials.expect(event.getChunkX(), event.getChunkZ(), plan.materials.pick(Planner.REGIONS[cell.region()].id(),
					event.getChunkX() - cell.ox(), event.getChunkZ() - cell.oz()), Planner.GROUND + Planner.STEP * level);
			}
		} catch (Exception | LinkageError e) {
			if (errors++ < 5) LOG.error("Chunk {} {} keeps the layout of Lost Cities", event.getChunkX(), event.getChunkZ(), e);
		}
	}

	private static void apply(Plan plan, Planner.Cell cell, LostChunkCharacteristics c, int x, int z) {
		MultiPos pos = MultiPos.SINGLE;
		MultiBuilding multi = null;
		Building building = null;
		CityStyle style = plan.style(cell.region(), cell.style(), cell.kind() == Planner.OPEN);
		if (cell.kind() == Planner.BUILDING) {
			String id = cell.building();
			if (cell.w() * cell.d() > 1) {
				multi = AssetRegistries.MULTI_BUILDINGS.getOrThrow(plan.level, id);
				pos = new MultiPos(cell.ox(), cell.oz(), cell.w(), cell.d());
				id = multi.getBuilding(cell.ox(), cell.oz());
			}
			building = AssetRegistries.BUILDINGS.getOrThrow(plan.level, id);
		} else if (cell.kind() == Planner.FIELD) {
			// A field is a building of one layer. The number says on which sides it ends and has a fence.
			building = AssetRegistries.BUILDINGS.getOrThrow(plan.level, OWN + "field_" + cell.building() + "_" + plan.planner.ends(x, z));
		} else if (cell.kind() == Planner.STREET && cell.main() && cell.style() != Planner.RURAL) {
			// Main roads look like downtown streets in the city and like shopping streets further out
			style = plan.style(cell.region(), cell.style() >= Planner.INNER ? Planner.CORE : Planner.SHOPS, false);
		}
		// Nothing is changed before everything has been found
		c.isCity = cell.kind() != Planner.WILD;
		c.couldHaveBuilding = building != null;
		c.multiPos = pos;
		c.multiBuilding = multi;
		c.cityStyle = style;
		if (building != null) {
			c.buildingType = building;
			try {
				lonely.setFloat(building, 0);
			} catch (IllegalAccessException e) {
				throw new IllegalStateException(e);
			}
		}
	}

	/**
	 * A street for Slopes. climb: the side on which it climbs, or -1; joins: the sides on which a slope arrives from below, as
	 * bits; drops: the sides where the ground ends above a lower neighbour; more: the drops of the four neighbours on the same
	 * level, four bits each; depth: how many levels lower the lowest neighbour is; kind: of the plan; ground: height of its surface
	 */
	record Street(int climb, int joins, int drops, int more, int depth, int kind, int ground, boolean country, int region) {
	}

	/** The street (or square, building or field) in this chunk if it has to do with a slope or lies above its neighbour, else null */
	static Street street(int x, int z) {
		synchronized (BuildingInfo.class) { // like the event: one thread at a time asks the planner
			if (plan == null) return null;
			Planner p = plan.planner;
			Planner.Cell cell = p.cell(x, z);
			if (cell.kind() == Planner.WILD) return null;
			boolean street = cell.kind() == Planner.STREET;
			int climb = street ? p.climb(x, z) : -1, joins = 0, drops = p.drops(x, z), more = 0, depth = 0;
			for (int s = 0; s < 4; s++) if (street && p.climb(x + Planner.DX[s], z + Planner.DZ[s]) == (s + 2 & 3)) joins |= 1 << s;
			if (climb < 0 && joins == 0 && drops == 0) return null;
			BuildingInfo built = BuildingInfo.getBuildingInfo(plan.at(x, z), plan.info);
			int level = p.level(x, z);
			// Not where Lost Cities has put a highway instead of the street
			if (!built.isCity || street && built.hasBuilding || built.cityLevel != level || onHighway(built.highwayXLevel, level) || onHighway(built.highwayZLevel, level)) return null;
			for (int s = 0; s < 4; s++) {
				int nx = x + Planner.DX[s], nz = z + Planner.DZ[s];
				if (p.level(nx, nz) == level && p.cell(nx, nz).kind() != Planner.FIELD) more |= p.drops(nx, nz) << 4 * s;
				if ((drops & 1 << s) != 0) depth = Math.max(depth, level - p.level(nx, nz));
			}
			return new Street(climb, joins, drops, more, depth, cell.kind(), Planner.GROUND + Planner.STEP * level, cell.style() == Planner.RURAL, cell.region()); // the edge of a city has city streets
		}
	}

	private static boolean onHighway(int highway, int level) {
		return highway == level || highway == level + 1;
	}

	/** Is there a slope from one of these streets to the other? */
	public static boolean climbs(BuildingInfo a, BuildingInfo b) {
		BuildingInfo low = a.cityLevel < b.cityLevel ? a : b, high = low == a ? b : a;
		synchronized (BuildingInfo.class) {
			if (!plans(a)) return false;
			int s = plan.planner.climb(low.coord.chunkX(), low.coord.chunkZ());
			return s >= 0 && low.coord.chunkX() + Planner.DX[s] == high.coord.chunkX() && low.coord.chunkZ() + Planner.DZ[s] == high.coord.chunkZ();
		}
	}

	public static boolean plans(BuildingInfo info) {
		return plans(info.provider);
	}

	/** Are the cities of this dimension planned here? */
	public static boolean plans(IDimensionInfo info) {
		Plan p = plan;
		return p != null && p.info == info;
	}

	/** What the planner needs to know about one dimension */
	private static final class Plan implements Planner.World {
		/** Size in chunks of the pieces of land that share a region */
		static final int LAND = 56;

		final IDimensionInfo info;
		final Planner planner;
		final Materials materials;
		final Map<String, CityStyle> styles = new HashMap<>();
		final Map<Long, Integer> regions = new HashMap<>();
		final JsonObject fields;
		WorldGenLevel level;

		Plan(IDimensionInfo info, WorldGenLevel level) {
			this.info = info;
			this.level = level;
			this.materials = new Materials(level.m_6018_().m_7654_().m_177941_());
			Materials.loadPlants(level.m_6018_());
			this.fields = Materials.read(level.m_6018_().m_7654_().m_177941_(), "realcities/fields.json");
			this.planner = new Planner(info.getSeed(), this);
		}

		/** City style of a zone: zone_NAME_REGION, without the region for the American ones */
		CityStyle style(int region, int zone, boolean open) {
			String name = OWN + "zone_" + (zone >= Planner.OLD ? "old" : ZONES[zone]) + (region == Planner.AMERICAN ? "" : "_" + Planner.REGIONS[region].id()) + (open ? "_open" : "");
			return styles.computeIfAbsent(name, k -> AssetRegistries.CITYSTYLES.getOrThrow(level, k));
		}

		/** For testing (java -Drealcities.scout=true): writes the best places for a look at a city of each region to the log */
		void scout() {
			int[] found = new int[Planner.REGIONS.length];
			List<int[]> centres = new ArrayList<>();
			int[] land = new int[found.length];
			for (int x = -640; x <= 640; x += 32) for (int z = -640; z <= 640; z += 32) land[region(x, z)]++;
			LOG.info("SCOUT land by region {}", Arrays.toString(land));
			for (int x = -640; x <= 640; x += 6) for (int z = -640; z <= 640; z += 6) if (centre(x, z) > 0.75f) centres.add(new int[] { x, z });
			centres.sort(Comparator.comparingInt(c -> Math.max(Math.abs(c[0]), Math.abs(c[1]))));
			List<int[]> taken = new ArrayList<>();
			for (int[] c : centres) {
				if (taken.stream().anyMatch(o -> Math.abs(o[0] - c[0]) < 40 && Math.abs(o[1] - c[1]) < 40)) continue;
				int city = 0;
				for (int dx = -20; dx <= 20; dx += 5) for (int dz = -20; dz <= 20; dz += 5) if (city(c[0] + dx, c[1] + dz)) city++;
				if (city < 60) continue; // of 81
				int region = region(c[0], c[1]);
				if (found[region]++ >= 4) continue;
				taken.add(c);
				LOG.info("SCOUT {} city at block {} {}: {}% built up, street level {}", Planner.REGIONS[region].id(), c[0] * 16, c[1] * 16, city * 100 / 81, planner.level(c[0], c[1]));
			}
			LOG.info("SCOUT done");
		}

		/**
		 * For testing (java -Drealcities.dump=X,Z;X,Z with chunk positions): writes what the planner knows of the land around
		 * these places to dump_X_Z.csv, so that plans can be drawn and measured without the game (test/Terrain.java).
		 * Up to 16 chunks from each place the plan itself is included. A third number sets how far to look (72 chunks if left out).
		 */
		void dump(String places) {
			for (String place : places.split(";")) {
				String[] at = place.split(",");
				int cx = Integer.parseInt(at[0]), cz = Integer.parseInt(at[1]), size = at.length > 2 ? Integer.parseInt(at[2]) : 72;
				StringBuilder out = new StringBuilder("x,z,ground,city,centre,region,reserved,kind,level,climb,style,face,size\n");
				for (int z = cz - size; z < cz + size; z++) {
					for (int x = cx - size; x < cx + size; x++) {
						out.append(x).append(',').append(z).append(',').append(ground(x, z)).append(',').append(city(x, z) ? 1 : 0).append(',')
							.append(centre(x, z)).append(',').append(region(x, z)).append(',').append(reserved(x, z) ? 1 : 0);
						if (Math.max(Math.abs(x - cx), Math.abs(z - cz)) <= 16) {
							Planner.Cell c = planner.cell(x, z);
							out.append(',').append(c.kind()).append(',').append(planner.level(x, z)).append(',').append(c.kind() == Planner.STREET ? planner.climb(x, z) : -1)
								.append(',').append(c.style()).append(',').append(c.face()).append(',').append(c.w() * c.d()).append('\n');
						} else {
							out.append(",0,0,-1,0,-1,1\n");
						}
					}
				}
				try {
					Files.writeString(Path.of("dump_" + cx + "_" + cz + ".csv"), out);
				} catch (IOException e) {
					LOG.error("Cannot write the land around {}", place, e);
				}
				LOG.info("DUMP {} done, seed {}", place, info.getSeed());
			}
		}

		private ChunkCoord at(int x, int z) {
			return new ChunkCoord(info.getType(), x, z);
		}

		@Override
		public float centre(int x, int z) {
			LostCityProfile p = info.getProfile();
			return Planner.centre(City.getCityRarityMap(info.dimension(), info.getSeed(), p.CITY_PERLIN_SCALE, p.CITY_PERLIN_OFFSET, p.CITY_PERLIN_INNERSCALE).getCityFactor(x, z));
		}

		@Override
		public boolean city(int x, int z) {
			return BuildingInfo.isCityRaw(at(x, z), info, info.getProfile());
		}

		@Override
		public int ground(int x, int z) {
			return info.getHeightmap(at(x, z)).getHeight();
		}

		/** The land is divided into pieces around scattered points. Each has the region that most of its biomes belong to. */
		@Override
		public int region(int x, int z) {
			int cx = Math.floorDiv(x, LAND), cz = Math.floorDiv(z, LAND);
			long best = Long.MAX_VALUE;
			int bx = 0, bz = 0;
			for (int i = cx - 1; i <= cx + 1; i++) {
				for (int j = cz - 1; j <= cz + 1; j++) {
					long dx = x - point(i, j, 0), dz = z - point(i, j, 1);
					if (dx * dx + dz * dz < best) {
						best = dx * dx + dz * dz;
						bx = i;
						bz = j;
					}
				}
			}
			int px = bx, pz = bz;
			Integer known = regions.get(((long) px << 32) ^ (pz & 0xFFFFFFFFL));
			if (known == null) {
				known = climate(point(px, pz, 0), point(px, pz, 1));
				regions.put(((long) px << 32) ^ (pz & 0xFFFFFFFFL), known);
				LOG.info("The land around {} {} is {}", point(px, pz, 0) * 16, point(px, pz, 1) * 16, Planner.REGIONS[known].id());
			}
			return known;
		}

		private int point(int cx, int cz, int axis) {
			return (axis == 0 ? cx : cz) * LAND + LAND / 2 + new Random(info.getSeed() * 31 + cx * 341873128712L + cz * 132897987541L + axis).nextInt(37) - 18;
		}

		private int climate(int x, int z) {
			int[] votes = new int[Planner.REGIONS.length];
			for (int dx = -24; dx <= 24; dx += 8) {
				for (int dz = -24; dz <= 24; dz += 8) {
					Holder<Biome> biome = BiomeInfo.getBiomeInfo(info, at(x + dx, z + dz)).getMainBiome();
					if (biome.m_203656_(WATER)) continue;
					int region = region(biome);
					votes[region] += region == Planner.AMERICAN ? 2 : 3; // the others would be too rare
				}
			}
			int best = Planner.AMERICAN;
			for (int i = 0; i < votes.length; i++) if (votes[i] > votes[best]) best = i;
			return best;
		}

		/** From the tags injury_fusion:region/..., else from the temperature */
		private static int region(Holder<Biome> biome) {
			for (int i = 0; i < REGION_TAGS.length; i++) if (biome.m_203656_(REGION_TAGS[i])) return i;
			float t = biome.m_203334_().m_47554_();
			return t < 0.3f ? Planner.NORDIC : t >= 1.5f ? Planner.MIDDLE_EAST : Planner.AMERICAN;
		}

		@Override
		public boolean reserved(int x, int z) {
			return Railway.getRailChunkType(at(x, z), info, info.getProfile()).getType() == RailChunkType.STATION_UNDERGROUND;
		}

		@Override
		public Planner.Lot single(int region, int zone, Random r, int side) {
			String id = style(region, zone, false).getRandomBuilding(r, at(0, 0));
			if (id == null) return null;
			String name = id.substring(id.indexOf(':') + 1);
			String[] facing = FACING.get(family(name));
			if (facing != null && facing[side] != null) id = id.substring(0, id.length() - name.length()) + facing[side];
			return new Planner.Lot(id, 1, 1, side);
		}

		@Override
		public Planner.Lot multi(int region, int zone, Random r) {
			if (zone >= Planner.OLD && region != Planner.MIDDLE_EAST) return null;
			// Out there the large buildings are mostly gas stations; only America has large farms
			if (zone == Planner.RURAL && region != Planner.AMERICAN && r.nextFloat() < 0.65f) return null;
			String id = style(region, zone, false).getRandomMultiBuilding(r, at(0, 0));
			MultiBuilding m = id == null ? null : AssetRegistries.MULTI_BUILDINGS.get(level, id);
			return m == null ? null : new Planner.Lot(id, m.getDimX(), m.getDimZ(), FRONT.getOrDefault(id.substring(id.indexOf(':') + 1), -1));
		}

		@Override
		public String lane(int region, int sides, boolean market, Random r) {
			return region != Planner.MIDDLE_EAST ? null : OWN + "medina_" + sides + "_" + (market ? 'c' : r.nextBoolean() ? 'a' : 'b');
		}

		@Override
		public String field(int region, boolean near, Random r) {
			if (fields == null) return null;
			String id = Planner.REGIONS[region].id();
			JsonObject crops = fields.getAsJsonObject(id).getAsJsonObject(near ? "near" : "far");
			float sum = 0;
			for (Map.Entry<String, JsonElement> e : crops.entrySet()) sum += e.getValue().getAsFloat();
			float v = r.nextFloat() * sum;
			for (Map.Entry<String, JsonElement> e : crops.entrySet()) {
				if ((v -= e.getValue().getAsFloat()) < 0) return e.getKey().equals("wild") ? null : id + "_" + e.getKey();
			}
			return null;
		}
	}
}
