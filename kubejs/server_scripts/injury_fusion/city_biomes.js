// injury_fusion: city districts for the biomes of Regions Unexplored.
//
// The pack only builds cities in biomes that belong to a district (kubejs/server_scripts/tags/cities.js),
// and the district decides which buildings a city gets. Without this file no city would generate in any
// Regions Unexplored biome. Biomes in WILD get no city on purpose: they are the woods, swamps and mountains
// between cities. dev/sim/test_city_biomes.js checks that every biome of the mod is in exactly one list.
//
// Does nothing when the mod is not installed.

(function () {
	let MOD = 'regions_unexplored';

	let DISTRICTS = {
		suburb_residential: ['grassland', 'shrubland', 'rocky_meadow', 'clover_plains'],
		highrise_office: ['prairie', 'orchard', 'temperate_grove', 'barley_fields', 'poppy_fields', 'flower_fields', 'magnolia_woodland'],
		highrise_residential: ['maple_forest', 'autumnal_maple_forest', 'pine_taiga', 'boreal_taiga'],
		highrise_hotel: ['baobab_savanna', 'dry_bushland', 'eucalyptus_forest', 'bamboo_forest', 'steppe', 'sparse_rainforest', 'tropics'],
		retail_district: ['frozen_tundra', 'cold_boreal_taiga', 'cold_deciduous_forest']
	};

	let WILD = ['ashen_woodland', 'bayou', 'blackwood_taiga', 'deciduous_forest', 'fen', 'frozen_pine_taiga',
		'golden_boreal_taiga', 'highland_fields', 'marsh', 'old_growth_bayou', 'pine_slopes', 'pumpkin_fields',
		'rainforest', 'silver_birch_forest', 'willow_forest'];

	// Also without the pack's lone cabins and farmhouses: bare rock, desert, and trees too big to build between
	let EMPTY = ['arid_mountains', 'chalk_cliffs', 'icy_heights', 'joshua_desert', 'mountains', 'outback', 'redwoods', 'saguaro_desert',
		'sparse_redwoods', 'spires', 'towering_cliffs'];

	// The pack leaves these without cities. They are the climates of the East Asian, Mediterranean and Middle Eastern
	// cities (data/injury_fusion/tags/worldgen/biome/region), which would hardly exist otherwise.
	let MORE = {
		highrise_residential: ['minecraft:cherry_grove', 'minecraft:sparse_jungle', 'minecraft:bamboo_jungle', 'biomesoplenty:snowblossom_grove', 'biomesoplenty:overgrown_greens'],
		highrise_hotel: ['minecraft:savanna', 'minecraft:savanna_plateau', 'biomesoplenty:jacaranda_glade', 'biomesoplenty:rocky_shrubland', 'biomesoplenty:dryland']
	};

	ServerEvents.tags('worldgen/biome', function (event) {
		Object.keys(MORE).forEach(function (d) {
			MORE[d].forEach(function (b) { if (b.indexOf('minecraft:') === 0 || Platform.isLoaded(b.split(':')[0])) event.add('deceasedcraft:' + d, b); });
		});
	});

	if (!Platform.isLoaded(MOD)) return;

	ServerEvents.tags('worldgen/biome', function (event) {
		Object.keys(DISTRICTS).forEach(function (d) {
			DISTRICTS[d].forEach(function (b) { event.add('deceasedcraft:' + d, MOD + ':' + b); });
		});
		EMPTY.forEach(function (b) { event.add('deceasedcraft:scattered_blacklist', MOD + ':' + b); });
		console.info('[injury_fusion] city biomes: districts set for Regions Unexplored, ' + WILD.length + ' of its biomes left wild');
	});
})();
