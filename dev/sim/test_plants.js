// Checks the stand-ins for plants (dev/realcities/install.py writes them, Materials.java replaces them).
// Usage: node test_plants.js <kubejs/data/injury_fusion>
const fs = require('fs'), path = require('path');
const root = process.argv[2], plants = JSON.parse(fs.readFileSync(path.join(root, 'realcities/plants.json'), 'utf8'));
let fails = 0, passes = 0;
function check(name, bad) { if (!bad.length) passes++; else { fails++; console.log('FAIL ' + name + '  -> ' + bad.slice(0, 8).join(' ')); } }
const keys = Object.keys(plants), plain = k => k.replace(/instrument=\w+,/, '');
check('stand-ins are note blocks or targets', keys.filter(k => !/^minecraft:(note_block\[instrument=harp,note=([0-9]|1\d|2[0-4]),powered=(true|false)\]|target\[power=([1-9]|1[0-5])\])$/.test(k)));
check('no stand-in looks like a real note block or target', keys.filter(k => /note=0,powered=false|power=0/.test(k)));
check('they differ in more than the instrument', keys.filter((k, i) => keys.findIndex(o => plain(o) === plain(k)) !== i));
check('no plant has two stand-ins', Object.values(plants).filter((p, i, a) => a.indexOf(p) !== i));
const used = new Set(), dir = path.join(root, 'lostcities/palettes');
for (const f of fs.readdirSync(dir)) for (const e of JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')).palette) for (const b of e.block ? [e] : e.blocks || []) used.add(b.block);
check('no palette still has the plant itself', Object.values(plants).filter(p => used.has(p)));
check('every stand-in in a palette is known', [...used].filter(b => /^minecraft:(note_block|target)/.test(b) && !plants[b]));
check('every stand-in is used', keys.filter(k => !used.has(k)));
console.log(fails ? fails + ' checks FAILED, ' + passes + ' passed' : 'plants: all ' + passes + ' checks passed (' + keys.length + ' kinds)');
process.exit(fails ? 1 : 0);
