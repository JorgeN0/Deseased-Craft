package realcities;

import com.google.gson.JsonElement;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import java.io.InputStreamReader;
import java.io.Reader;
import java.lang.reflect.Field;
import java.nio.charset.StandardCharsets;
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
import mcjty.lostcities.worldgen.lost.BuildingInfo;
import mcjty.lostcities.worldgen.lost.City;
import mcjty.lostcities.worldgen.lost.Railway;
import mcjty.lostcities.worldgen.lost.cityassets.AssetRegistries;
import mcjty.lostcities.worldgen.lost.cityassets.Building;
import mcjty.lostcities.worldgen.lost.cityassets.CityStyle;
import mcjty.lostcities.worldgen.lost.cityassets.MultiBuilding;
import net.minecraft.world.level.WorldGenLevel;
import net.minecraftforge.common.MinecraftForge;
import net.minecraftforge.eventbus.api.EventPriority;
import net.minecraftforge.fml.common.Mod;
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
	private static final String[] ZONES = { "edge", "suburb", "inner", "core", "shops" };
	private static final String[] TURNS = { "", "_90", "_180", "_270" };

	/** Building without its turn -> the turned copy whose front faces north, east, south, west */
	private static final Map<String, String[]> FACING = new HashMap<>();
	private static final Map<String, Integer> FRONT = new HashMap<>();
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
		MinecraftForge.EVENT_BUS.addListener(EventPriority.NORMAL, false, LostCityEvent.CharacteristicsEvent.class, RealCities::onPlan);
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
				plan = new Plan(info);
				LOG.info("Planning the cities of {}", info.getType().m_135782_());
			}
			plan.level = event.getWorld();
			Planner.Cell cell = plan.planner.cell(event.getChunkX(), event.getChunkZ());
			// Street level: that of the first corner of the building, so that a large building stands on one level
			int level = BuildingInfo.getCityLevel(plan.at(event.getChunkX() - cell.ox(), event.getChunkZ() - cell.oz()), info);
			apply(plan, cell, c);
			c.cityLevel = level;
		} catch (Exception | LinkageError e) {
			if (errors++ < 5) LOG.error("Chunk {} {} keeps the layout of Lost Cities", event.getChunkX(), event.getChunkZ(), e);
		}
	}

	private static void apply(Plan plan, Planner.Cell cell, LostChunkCharacteristics c) {
		MultiPos pos = MultiPos.SINGLE;
		MultiBuilding multi = null;
		Building building = null;
		CityStyle style = plan.style(cell.style(), cell.kind() == Planner.OPEN);
		if (cell.kind() == Planner.BUILDING) {
			String id = cell.building();
			if (cell.w() * cell.d() > 1) {
				multi = AssetRegistries.MULTI_BUILDINGS.getOrThrow(plan.level, id);
				pos = new MultiPos(cell.ox(), cell.oz(), cell.w(), cell.d());
				id = multi.getBuilding(cell.ox(), cell.oz());
			}
			building = AssetRegistries.BUILDINGS.getOrThrow(plan.level, id);
		} else if (cell.kind() == Planner.STREET && cell.main()) {
			// Main roads look like downtown streets in the city and like shopping streets further out
			style = plan.style(cell.style() >= Planner.INNER ? Planner.CORE : Planner.SHOPS, false);
		}
		// Nothing is changed before everything has been found
		c.isCity = cell.kind() != Planner.WILD;
		c.couldHaveBuilding = cell.kind() == Planner.BUILDING;
		c.multiPos = pos;
		c.multiBuilding = multi;
		c.cityStyle = style;
		if (building != null) c.buildingType = building;
	}

	/** What the planner needs to know about one dimension */
	private static final class Plan implements Planner.World {
		final IDimensionInfo info;
		final Planner planner;
		WorldGenLevel level;

		Plan(IDimensionInfo info) {
			this.info = info;
			this.planner = new Planner(info.getSeed(), this);
		}

		CityStyle style(int zone, boolean open) {
			return AssetRegistries.CITYSTYLES.getOrThrow(level, "injury_fusion:zone_" + ZONES[zone] + (open ? "_open" : ""));
		}

		private ChunkCoord at(int x, int z) {
			return new ChunkCoord(info.getType(), x, z);
		}

		@Override
		public float centre(int x, int z) {
			LostCityProfile p = info.getProfile();
			float f = City.getCityRarityMap(info.dimension(), info.getSeed(), p.CITY_PERLIN_SCALE, p.CITY_PERLIN_OFFSET, p.CITY_PERLIN_INNERSCALE).getCityFactor(x, z);
			return Math.max(0, (f - p.CITY_THRESHOLD) / (1 - p.CITY_THRESHOLD));
		}

		@Override
		public boolean city(int x, int z) {
			return BuildingInfo.isCityRaw(at(x, z), info, info.getProfile());
		}

		@Override
		public boolean reserved(int x, int z) {
			return Railway.getRailChunkType(at(x, z), info, info.getProfile()).getType() == RailChunkType.STATION_UNDERGROUND;
		}

		@Override
		public Planner.Lot single(int zone, Random r, int side) {
			String id = style(zone, false).getRandomBuilding(r, at(0, 0));
			if (id == null) return null;
			String name = id.substring(id.indexOf(':') + 1);
			String[] facing = FACING.get(family(name));
			if (facing != null && facing[side] != null) id = id.substring(0, id.length() - name.length()) + facing[side];
			return new Planner.Lot(id, 1, 1, side);
		}

		@Override
		public Planner.Lot multi(int zone, Random r) {
			String id = style(zone, false).getRandomMultiBuilding(r, at(0, 0));
			MultiBuilding m = id == null ? null : AssetRegistries.MULTI_BUILDINGS.get(level, id);
			return m == null ? null : new Planner.Lot(id, m.getDimX(), m.getDimZ(), FRONT.getOrDefault(id.substring(id.indexOf(':') + 1), -1));
		}
	}
}
