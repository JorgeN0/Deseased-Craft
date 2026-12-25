// Checks that the zone styles, the city profile and the realcities add-on fit together.
// Usage: node test_city_styles.js <citystyles folder> <profile.json> <dev/realcities folder>
const fs = require('fs'), path = require('path');
const [dir, profileFile, mod] = process.argv.slice(2);
let passed = 0, failed = 0;
const check = (ok, what) => { if (ok) passed++; else { failed++; console.log('FAIL ' + what); } };
const fronts = JSON.parse(fs.readFileSync(path.join(mod, 'resources/fronts.json')));
const java = fs.readFileSync(path.join(mod, 'src/realcities/RealCities.java'), 'utf8');
const zones = [...java.match(/ZONES = \{([^}]*)\}/)[1].matchAll(/"(\w+)"/g)].map(m => m[1]);
const planner = fs.readFileSync(path.join(mod, 'src/realcities/Planner.java'), 'utf8');
const data = path.join(dir, '../..'), own = path.join(dir, '..');
const read = f => JSON.parse(fs.readFileSync(f)), has = (kind, id) => fs.existsSync(path.join(own, kind, id.split(':')[1] + '.json'));
const regions = ['american', 'middle_east', 'nordic', 'east_asia', 'mediterranean'];
check(zones.length === 6, 'six zones');
check(regions.every(r => planner.includes(`"${r}"`)), 'the planner knows the same regions');
let styles = 0;
for (const region of regions) for (const zone of [...zones, ...(region === 'middle_east' ? ['old'] : [])]) for (const open of zone === 'old' ? [''] : ['', '_open']) {
  const file = path.join(dir, `zone_${zone}${region === 'american' ? '' : '_' + region}${open}.json`);
  if (!fs.existsSync(file)) { check(false, file + ' is missing'); continue; }
  const style = read(file), s = style.selectors, all = [...s.buildings, ...s.multibuildings];
  styles++;
  // The park chance decides street or park for a chunk without a building; the add-on relies on both extremes
  check(style.parkblocks.parkchance === (open ? 1 : 0), file + ': park chance');
  check(style.parkblocks.parkstreetthreshold === (open ? 0 : 8), file + ': park threshold');
  check(s.buildings.length > 0 && s.multibuildings.length > 0, file + ': has buildings');
  check(all.every(b => b.factor > 0 && /^(deceasedcraft|injury_fusion):/.test(b.value)), file + ': weights and names');
  const lost = [...s.buildings.map(b => ['buildings', b.value]), ...s.multibuildings.map(b => ['multibuildings', b.value]),
    ...Object.values(style.streetblocks.parts).flat().map(p => ['parts', p])].filter(([kind, id]) => id.startsWith('injury_fusion:') && !has(kind, id));
  check(lost.length === 0, file + ': missing ' + lost);
  const unknown = s.buildings.map(b => b.value.split(':')[1]).filter(b => !fronts[b]);
  check(unknown.length === 0, file + ': no front known for ' + unknown);
  if (region === 'nordic' && (zone === 'suburb' || zone === 'edge')) {
    const curved = s.buildings.filter(b => /building_residential[abcd]\//.test(b.value)).map(b => b.value);
    check(curved.length === 0, file + ': curved-roof pack houses left in Nordic ' + zone + ': ' + curved.slice(0, 4));
  }
}
check(fs.readdirSync(dir).filter(n => n.startsWith('zone_')).length === styles, 'no style files that nothing uses');

// Lanes: one tile for every set of open sides, in all three variants
for (let sides = 1; sides < 16; sides++) for (const v of 'abc') check(has('buildings', `x:medina_${sides}_${v}`), `lane tile ${sides} ${v}`);

// Our own city data only refers to files and characters that exist
const list = kind => { const d = path.join(own, kind); return fs.existsSync(d) ? fs.readdirSync(d).map(n => [n.slice(0, -5), read(path.join(d, n))]) : []; };
const parts = new Map(list('parts'));
let broken = [];
for (const [name, b] of list('buildings')) for (const p of b.parts || []) if (p.part.startsWith('injury_fusion:') && !parts.has(p.part.split(':')[1])) broken.push(name + ' -> ' + p.part);
check(broken.length === 0, 'parts of buildings exist: ' + broken.slice(0, 5));
broken = list('multibuildings').filter(([, m]) => m.buildings.length !== m.dimx || m.buildings.some(r => r.length !== m.dimz || r.some(b => b.startsWith('injury_fusion:') && !has('buildings', b))));
check(broken.length === 0, 'large buildings are complete: ' + broken.map(b => b[0]));
const unsafe = list('palettes').filter(([, p]) => p.palette.some(e => e.char !== ' ' && e.char.charCodeAt(0) < 0x100));
check(unsafe.length === 0, 'palettes use a character that Lost Cities uses itself (run install.py): ' + unsafe.map(u => u[0]));
broken = [...parts].filter(([, p]) => p.slices.some(s => s.length !== p.zsize || s.some(r => r.length !== p.xsize)));
check(broken.length === 0, 'parts have the right size: ' + broken.map(b => b[0]).slice(0, 5));

// Regions: each biome belongs to one region at most; materials are block names
const owner = new Map();
for (const r of [...regions.slice(1), 'water']) {
  const tag = read(path.join(data, `tags/worldgen/biome/region/${r}.json`));
  for (const v of tag.values) {
    check(v.required === false, `${r}: ${v.id} must be optional, else a missing mod breaks the tag`);
    check(!owner.has(v.id), `${v.id} is in ${r} and ${owner.get(v.id)}`);
    owner.set(v.id, r);
  }
}
for (const r of regions.slice(1)) {
  const m = read(path.join(data, `realcities/materials/${r}.json`));
  check(m.variants.length > 0 && m.variants.every(v => v.weight > 0 && Object.entries(v.blocks).every(e => e.every(b => /^[a-z0-9_.-]+:[a-z0-9_/.-]+$/.test(b)))), r + ': materials');
}

const p = read(profileFile), pitch = Number(planner.match(/PITCH = (\d+)/)[1]);
check(p.cities.cityChance < 0, 'cities are placed by noise (the add-on does nothing otherwise)');
check(p.cities.cityThreshold < Number(planner.match(/CITY_FROM = ([\d.]+)f/)[1]) - 0.1, 'the city mod lets cities reach far enough out for farmland');
check((p.lostcity.highwayDistanceMask + 1) % (2 * pitch) === 0, 'highways can only be on main roads');
console.log(failed ? `city styles: ${failed} FAILED` : `city styles: all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
