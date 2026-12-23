// Checks the Regions Unexplored setup: city districts, mod settings, first spawn and biome size agree with each other.
// Usage: node test_city_biomes.js <city_biomes.js> <ru-common.toml> <spawnbiomes.txt> <biomesize.json>
const fs = require('fs');
const [script, toml, spawn, size] = process.argv.slice(2).map(f => fs.readFileSync(f, 'utf8'));
let passes = 0, fails = 0;
function check(name, bad) { if (bad === true || (Array.isArray(bad) && !bad.length)) passes++; else { fails++; console.log('FAIL ' + name + (Array.isArray(bad) ? '  -> ' + bad.join(' ') : '')); } }

// Every biome in RegionsUnexploredForge-0.5.6+1.20.1.jar
const ALL = `alpha_grove ancient_delta arid_mountains ashen_woodland autumnal_maple_forest bamboo_forest baobab_savanna barley_fields bayou bioshroom_caves blackstone_basin blackwood_taiga boreal_taiga chalk_cliffs clover_plains cold_boreal_taiga cold_deciduous_forest cold_river deciduous_forest dry_bushland eucalyptus_forest fen flower_fields frozen_pine_taiga frozen_tundra fungal_fen glistering_meadow golden_boreal_taiga grassland grassy_beach gravel_beach highland_fields hyacinth_deeps icy_heights infernal_holt joshua_desert magnolia_woodland maple_forest marsh mauve_hills mountains muddy_river mycotoxic_undergrowth old_growth_bayou orchard outback pine_slopes pine_taiga poppy_fields prairie prismachasm pumpkin_fields rainforest redstone_abyss redstone_caves redwoods rocky_meadow rocky_reef saguaro_desert scorching_caves shrubland silver_birch_forest sparse_rainforest sparse_redwoods spires steppe temperate_grove towering_cliffs tropical_river tropics willow_forest`.split(/\s+/);
const NETHER = ['blackstone_basin', 'glistering_meadow', 'infernal_holt', 'mycotoxic_undergrowth', 'redstone_abyss'];
const WATER = ['cold_river', 'muddy_river', 'tropical_river', 'rocky_reef', 'gravel_beach', 'grassy_beach'];

function run(mods) {
  const tags = {};
  const asked = [];
  new Function('Platform', 'ServerEvents', 'console', script)({ isLoaded: m => { asked.push(m); return mods.includes(m); } },
    { tags: (reg, f) => { check('uses the biome registry', reg === 'worldgen/biome'); f({ add: (t, b) => (tags[t] = tags[t] || []).push(b) }); } }, { info() {} });
  check('asks for the right mods', asked.includes('regions_unexplored') && asked.every(m => ['regions_unexplored', 'biomesoplenty'].includes(m)));
  return tags;
}
const added = t => Object.values(t).flat();
check('without mods it only adds vanilla biomes', added(run([])).filter(b => !b.startsWith('minecraft:')));
check('without Regions Unexplored it adds none of its biomes', added(run(['biomesoplenty'])).filter(b => b.startsWith('regions_unexplored:')));
const tags = run(['regions_unexplored', 'biomesoplenty']), DIST = ['suburb_residential', 'highrise_office', 'highrise_hotel', 'highrise_residential', 'retail_district'].map(d => 'deceasedcraft:' + d);
check('only tags the pack knows', Object.keys(tags).filter(t => !DIST.includes(t) && t !== 'deceasedcraft:scattered_blacklist'));
check('every district is used', DIST.filter(d => !(tags[d] || []).length));
const strip = b => b.replace('regions_unexplored:', ''), all = DIST.flatMap(d => tags[d] || []), city = all.filter(b => b.startsWith('regions_unexplored:')).map(strip), more = all.filter(b => !b.startsWith('regions_unexplored:')), empty = (tags['deceasedcraft:scattered_blacklist'] || []).map(strip);
const wild = [...script.match(/let WILD = \[([^\]]*)\]/)[1].matchAll(/'(\w+)'/g)].map(m => m[1]);

// Settings: read keys by section, because the mod ignores a key in the wrong one
const cfg = {}; let sec = '';
toml.split('\n').forEach(l => { let m; if ((m = /^\[(\w+)\]/.exec(l))) sec = m[1]; else if ((m = /^\s*(\w+) = (.+)$/.exec(l))) cfg[sec + '.' + m[1]] = m[2]; });
const rename = { ashen_woodland: 'smouldering_woodland', flower_fields: 'flower_field', rocky_meadow: 'meadow', redstone_abyss: 'redstone_hell' };
const toggle = b => cfg['biome_toggles.toggle_' + (rename[b] || b)];
check('every biome has a switch in the right section', ALL.filter(b => toggle(b) === undefined));
const off = ALL.filter(b => toggle(b) === 'false');
check('nine biomes are off', off.length === 9);
check('the Nether is left alone', cfg['region_configs.nether_region_weight'] === '0');
check('built-in placement is used', cfg['region_configs.toggle_custom_regions'] === 'false');

const land = ALL.filter(b => !off.includes(b) && !NETHER.includes(b) && !WATER.includes(b)), listed = [...city, ...wild, ...empty];
check('every land biome is in a list', land.filter(b => !listed.includes(b)));
check('no biome is in two lists', listed.filter((b, i) => listed.indexOf(b) !== i));
check('no misspelt, switched-off or water biome in a list', listed.filter(b => !land.includes(b)));

// The other biomes that get cities are there for a region, so they must belong to one
const region = ['middle_east', 'nordic', 'east_asia', 'mediterranean'].map(r => JSON.parse(fs.readFileSync(require('path').join(__dirname, `../../kubejs/data/injury_fusion/tags/worldgen/biome/region/${r}.json`))).values.map(v => v.id));
check('extra city biomes belong to a region', more.filter(b => !region.flat().includes(b)));
check('no extra city biome twice', more.filter((b, i) => more.indexOf(b) !== i));
// cities.js of the pack has more for each (7 of the Nordic ones and more), but is not in this repo
check('this file gives every region at least three city biomes', region.map((l, i) => [i, l.filter(b => all.includes(b)).length]).filter(([, n]) => n < 3).map(String));

const lines = spawn.split(/\r?\n/).filter(l => l && !l.startsWith('//')), on = lines.filter(l => !l.startsWith('!')).map(l => l.replace(',', ''));
check('spawn list lines are well formed', lines.filter(l => !/^!?[a-z_]+:[a-z_]+,$/.test(l)));
check('spawn list names every biome of the mod', ALL.filter(b => lines.filter(l => l.replace('!', '') === 'regions_unexplored:' + b + ',').length !== 1));
check('several first spawns, all outside cities', on.length >= 3 && !on.some(b => all.includes(b)));
check('first spawns from the mod are left wild', on.filter(b => b.startsWith('regions_unexplored:') && !wild.includes(strip(b))));
check('biome size is 1', JSON.parse(size).biomeSizeModifier.biomeSizeModifier === 1);
console.log(fails ? fails + ' checks FAILED, ' + passes + ' passed' : 'city biomes: all ' + passes + ' checks passed (' + all.length + ' biomes with cities, ' + (wild.length + empty.length) + ' without)');
process.exit(fails ? 1 : 0);
