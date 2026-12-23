// Checks that the zone styles, the city profile and the realcities add-on fit together.
// Usage: node test_city_styles.js <citystyles folder> <profile.json> <dev/realcities folder>
const fs = require('fs'), path = require('path');
const [dir, profileFile, mod] = process.argv.slice(2);
let passed = 0, failed = 0;
const check = (ok, what) => { if (ok) passed++; else { failed++; console.log('FAIL ' + what); } };
const fronts = JSON.parse(fs.readFileSync(path.join(mod, 'resources/fronts.json')));
const java = fs.readFileSync(path.join(mod, 'src/realcities/RealCities.java'), 'utf8');
const zones = [...java.match(/ZONES = \{([^}]*)\}/)[1].matchAll(/"(\w+)"/g)].map(m => m[1]);
check(zones.length === 5, 'five zones');
for (const zone of zones) for (const open of ['', '_open']) {
  const file = path.join(dir, `zone_${zone}${open}.json`);
  if (!fs.existsSync(file)) { check(false, file + ' is missing'); continue; }
  const style = JSON.parse(fs.readFileSync(file)), s = style.selectors;
  // The park chance decides street or park for a chunk without a building; the add-on relies on both extremes
  check(style.parkblocks.parkchance === (open ? 1 : 0), file + ': park chance');
  check(style.parkblocks.parkstreetthreshold === (open ? 0 : 8), file + ': park threshold');
  check(s.buildings.length > 0 && s.multibuildings.length > 0, file + ': has buildings');
  check([...s.buildings, ...s.multibuildings].every(b => b.factor > 0 && b.value.startsWith('deceasedcraft:')), file + ': weights and names');
  const unknown = s.buildings.map(b => b.value.split(':')[1]).filter(b => !fronts[b]);
  check(unknown.length === 0, file + ': no front known for ' + unknown);
}
const p = JSON.parse(fs.readFileSync(profileFile)), pitch = Number(fs.readFileSync(path.join(mod, 'src/realcities/Planner.java'), 'utf8').match(/PITCH = (\d+)/)[1]);
check(p.cities.cityChance < 0, 'cities are placed by noise (the add-on does nothing otherwise)');
check((p.lostcity.highwayDistanceMask + 1) % (2 * pitch) === 0, 'highways can only be on main roads');
console.log(failed ? `city styles: ${failed} FAILED` : `city styles: all ${passed} checks passed`);
process.exit(failed ? 1 : 0);
