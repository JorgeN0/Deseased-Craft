// Builds config/ftbquests/quests/chapters/holding_the_line.snbt from the Survival Medicine chapter's layout.
// Run from the instance folder.
const fs = require('fs'), crypto = require('crypto');
const DIR = 'config/ftbquests/quests/chapters/';
const OUT = DIR + 'holding_the_line.snbt';
const src = fs.readFileSync(DIR + 'survival_medicine.snbt', 'utf8');

const used = new Set();
for (const f of fs.readdirSync(DIR)) for (const m of fs.readFileSync(DIR + f, 'utf8').matchAll(/"([0-9A-F]{16})"/g)) used.add(m[1]);
const nid = () => { let id; do { id = crypto.randomBytes(8).toString('hex').toUpperCase(); } while (used.has(id) || id[0] == '0'); used.add(id); return id; };

const qStart = src.indexOf('\tquests: [');
const qEnd = src.lastIndexOf('\n\t]');
if (qStart < 0 || qEnd < qStart) throw new Error('unexpected chapter layout');
let header = src.slice(0, qStart);
let tail = src.slice(qEnd + 3);
const chapterId = nid();
header = header.replace(/filename: "[^"]*"/, 'filename: "holding_the_line"')
	.replace(/(\n\tid: )"[0-9A-F]{16}"/, '$1"' + chapterId + '"')
	.replace(/order_index: \d+/, 'order_index: 9')
	.replace(/icon: "[^"]*"/, 'icon: "minecraft:iron_door"')
	.replace(/subtitle: \[[^\]]*\]/, 'subtitle: ["Keeping the dead outside"]')
	.replace(/subtitle: "[^"]*"/, 'subtitle: "Keeping the dead outside"');
tail = tail.replace(/title: "Survival Medicine"/, 'title: "Holding the Line"');
if (!/title: "Holding the Line"/.test(tail)) throw new Error('title not replaced');

const ids = {};
function q(o) {
	const id = ids[o.key] = nid();
	const L = ['\t\t{'];
	if (o.dep) L.push('\t\t\tdependencies: ["' + ids[o.dep] + '"]');
	L.push('\t\t\tdescription: [');
	o.desc.forEach((d, i) => { if (i) L.push('\t\t\t\t""'); L.push('\t\t\t\t' + JSON.stringify(d)); });
	L.push('\t\t\t]');
	L.push('\t\t\ticon: "' + o.icon + '"');
	L.push('\t\t\tid: "' + id + '"');
	L.push('\t\t\trewards: [{', '\t\t\t\tid: "' + nid() + '"', '\t\t\t\ttype: "xp"', '\t\t\t\txp: ' + o.xp, '\t\t\t}]');
	if (o.shape) L.push('\t\t\tshape: "' + o.shape + '"');
	L.push('\t\t\tsubtitle: ' + JSON.stringify(o.sub));
	L.push('\t\t\ttasks: [{', '\t\t\t\tid: "' + nid() + '"');
	if (o.item) L.push('\t\t\t\titem: "' + o.item + '"', '\t\t\t\ttype: "item"'); else L.push('\t\t\t\ttype: "checkmark"');
	L.push('\t\t\t}]');
	L.push('\t\t\ttitle: ' + JSON.stringify(o.title));
	L.push('\t\t\tx: ' + o.x.toFixed(1) + 'd', '\t\t\ty: ' + o.y.toFixed(1) + 'd', '\t\t}');
	return L.join('\n');
}
const quests = [
	q({ key: 'home', title: 'Holding the Line', sub: 'A base that keeps the dead out', icon: 'minecraft:iron_door', xp: 50, x: 0, y: 0, shape: 'gear', desc: [
		'Four walls aren\'t enough. Zombies smash through weak spots, follow noise, and hordes come with numbers.',
		'Claim your base with &eOpen Parties and Claims&r (the map&apos;s claim screen), then light it up and roof it. Zombies won\'t spawn anywhere in your claim that&apos;s lit or under a roof.',
		'Dark, open ground inside the claim still spawns them, so light your yard.'] }),
	q({ key: 'walls', dep: 'home', title: 'Weak Points', sub: 'What holds and what doesn\'t', icon: 'minecraft:stone_bricks', item: 'minecraft:stone_bricks', xp: 100, x: 2.5, y: -1.5, desc: [
		'A zombie that can&apos;t reach you smashes whatever&apos;s in its way. &cGlass&r goes in seconds. &6Wooden doors, trapdoors, fences and planks&r take a while, less with a crowd.',
		'&aStone, bricks, concrete and metal&r hold. Digging zombies can&apos;t tunnel through built walls either, only natural stone and dirt.',
		'Watch for cracks: that&apos;s a block about to give.'] }),
	q({ key: 'repair', dep: 'walls', title: 'Patch It Up', sub: 'Repairs', icon: 'minecraft:oak_planks', item: 'minecraft:oak_planks', xp: 100, x: 5.0, y: -1.5, desc: [
		'Right-click a cracked wooden block with &eplanks&r to patch it. Two planks fix it completely.',
		'Iron doors, iron bars and log walls are patched with an &eiron ingot&r.',
		'Damage also mends by itself after a minute with no zombies hitting it.'] }),
	q({ key: 'noise', dep: 'home', title: 'Keep It Down', sub: 'Noise draws them in', icon: 'create:mechanical_press', xp: 100, x: 2.5, y: 1.5, desc: [
		'Zombies hunt by sound. &6Running machines&r (Create machines, diesel engines, the diesel generator) carry about 30 blocks, &cengines&r about 60.',
		'&cGunfire&r carries about 80 blocks. A &esuppressor&r cuts that to about 15.',
		'Smashed doors and windows are loud too, and they bring more zombies.'] }),
	q({ key: 'horde', dep: 'walls', title: 'Horde Night', sub: 'When they all come at once', icon: 'minecraft:iron_bars', item: 'minecraft:iron_door', xp: 250, x: 5.0, y: 1.5, desc: [
		'Every 15 days a &4horde&r comes for you. If you&apos;re home, it surrounds your base.',
		'Horde zombies hit twice as hard and can even break &eiron doors, iron bars and log walls&r. Only stone, bricks, concrete and metal blocks really hold.',
		'Doors are the weak point. Have planks and iron ingots ready for repairs.'] })
];
const out = header + '\tquests: [\n' + quests.join('\n') + '\n\t]' + tail;
const fixed = out.split('&apos;').join('\'');
fs.writeFileSync(OUT, fixed);
const o = (fixed.match(/[{[]/g) || []).length, c = (fixed.match(/[}\]]/g) || []).length;
console.log('wrote ' + OUT + ' | quests: ' + quests.length + ' | brackets balanced: ' + (o === c) + ' | quotes even: ' + ((fixed.match(/"/g) || []).length % 2 === 0));
console.log('chapter id ' + chapterId + ' | group line: ' + ((fixed.match(/group: "[^"]*"/) || ['none'])[0]));
console.log('revive mods in mods folder: ' + (fs.readdirSync('mods').filter(f => /reviv/i.test(f)).join(', ') || 'none yet'));
