// Usage: node check_ids.js <instanceDir> <vanillaClientJar>
// Lists every namespaced id our injury_fusion files use and checks it against
// what the installed mods, vanilla, KubeJS and TaCZ gun packs actually define.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const I = process.argv[2], VJ = process.argv[3];

function walk(d, out = []) { if (!fs.existsSync(d)) return out; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, out) : out.push(p); } return out; }
function sh(cmd, args) { try { return cp.execFileSync(cmd, args, { maxBuffer: 1 << 28, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return e.stdout || ''; } }

// ---------- 1. our files ----------
const ours = [
  ...walk(path.join(I, 'kubejs/server_scripts/injury_fusion')),
  ...fs.readdirSync(path.join(I, 'kubejs/startup_scripts')).filter(f => f.startsWith('injury_fusion')).map(f => path.join(I, 'kubejs/startup_scripts', f)),
  ...walk(path.join(I, 'kubejs/data')).filter(f => /injury_fusion|mob_tacz/.test(f)),
  ...walk(path.join(I, 'config/ftbquests/quests/chapters')).filter(f => { const t = fs.readFileSync(f, 'utf8'); return /injury_fusion|apocalypsenow:scalpel|cripple_player/.test(t); }),
];
const used = new Map(); // id -> Set(file:line)
for (const f of ours) {
  const lines = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  lines.forEach((ln, i) => {
    if (/^\s*\/\//.test(ln)) return;
    for (const m of ln.matchAll(/["'](#?[a-z0-9_.-]+:[a-z0-9_./-]+)["']/g)) {
      const k = m[1]; if (!used.has(k)) used.set(k, new Set());
      used.get(k).add(path.relative(I, f).replace(/\\/g, '/') + ':' + (i + 1));
    }
  });
  // mob_tacz file paths name an entity type
  const mm = f.replace(/\\/g, '/').match(/kubejs\/data\/([^/]+)\/mob_tacz\/(.+)\.json$/);
  if (mm) { const k = 'entity>' + mm[1] + ':' + mm[2]; if (!used.has(k)) used.set(k, new Set()); used.get(k).add(path.relative(I, f).replace(/\\/g, '/')); }
}

// ---------- 2. what exists ----------
const known = { item: new Set(), block: new Set(), effect: new Set(), entity: new Set(), ench: new Set(), sound: new Set(), tag: new Set(), loot: new Set(), dmg: new Set(), recipe: new Set(), other: new Set(), gun: new Set(), lang: new Set() };
function addEntry(e) {
  let m;
  if ((m = e.match(/^assets\/([^/]+)\/models\/item\/(.+)\.json$/))) known.item.add(m[1] + ':' + m[2]);
  if ((m = e.match(/^assets\/([^/]+)\/blockstates\/(.+)\.json$/))) known.block.add(m[1] + ':' + m[2]);
  if ((m = e.match(/^data\/([^/]+)\/tags\/[^/]+\/(.+)\.json$/))) known.tag.add('#' + m[1] + ':' + m[2]);
  if ((m = e.match(/^data\/([^/]+)\/loot_tables\/(.+)\.json$/))) known.loot.add(m[1] + ':' + m[2]);
  if ((m = e.match(/^data\/([^/]+)\/damage_type\/(.+)\.json$/))) known.dmg.add(m[1] + ':' + m[2]);
  if ((m = e.match(/^data\/([^/]+)\/recipes\/(.+)\.json$/))) known.recipe.add(m[1] + ':' + m[2]);
  if ((m = e.match(/^data\/([^/]+)\/(dimension|dimension_type|worldgen\/biome)\/(.+)\.json$/))) known.other.add(m[1] + ':' + m[3]);
}
function addLang(txt, ns) {
  let j; try { j = JSON.parse(txt); } catch { return; }
  for (const k of Object.keys(j)) {
    known.lang.add(k);
    const m = k.match(/^(item|block|effect|entity|enchantment|entity_type)\.([a-z0-9_.-]+?)\.([a-z0-9_./-]+)$/);
    if (m) { const id = m[2] + ':' + m[3]; ({ item: known.item, block: known.block, effect: known.effect, entity: known.entity, entity_type: known.entity, enchantment: known.ench })[m[1]].add(id); }
  }
}
function scanJar(jar) {
  let list = sh('unzip', ['-Z1', jar]).split(/\r?\n/).filter(Boolean);
  if (!list.length) list = sh(path.join('C:/Program Files/Eclipse Adoptium/jdk-21.0.13.10002-hotspot/bin', 'jar.exe'), ['tf', jar]).split(/\r?\n/).filter(Boolean);
  list.forEach(addEntry);
  for (const e of list) {
    if (/^assets\/[^/]+\/lang\/en_us\.json$/.test(e)) addLang(sh('unzip', ['-p', jar, e]), e.split('/')[1]);
    if (/^assets\/[^/]+\/sounds\.json$/.test(e)) { try { for (const k of Object.keys(JSON.parse(sh('unzip', ['-p', jar, e])))) known.sound.add(e.split('/')[1] + ':' + k); } catch { } }
  }
  return list.length;
}
const jars = fs.readdirSync(path.join(I, 'mods')).filter(f => f.endsWith('.jar'));
let empty = [];
for (const j of jars) if (!scanJar(path.join(I, 'mods', j))) empty.push(j);
scanJar(VJ);
// KubeJS own files
for (const f of walk(path.join(I, 'kubejs/data'))) addEntry(path.relative(path.join(I, 'kubejs'), f).replace(/\\/g, '/'));
for (const f of walk(path.join(I, 'kubejs/assets'))) { const r = path.relative(path.join(I, 'kubejs'), f).replace(/\\/g, '/'); addEntry(r); if (/\/lang\/en_us\.json$/.test(r)) addLang(fs.readFileSync(f, 'utf8')); }
// KubeJS startup registrations: event.create('ns:id' or 'id')
for (const f of walk(path.join(I, 'kubejs/startup_scripts'))) {
  const t = fs.readFileSync(f, 'utf8');
  const reg = /StartupEvents\.registry\(\s*['"]([a-z_:]+)['"]/g; let r, kinds = [];
  while ((r = reg.exec(t))) kinds.push([r.index, r[1].replace(/^minecraft:/, '')]);
  for (const m of t.matchAll(/\.create\(\s*['"]([a-z0-9_:.\/-]+)['"]/g)) {
    const id = m[1].includes(':') ? m[1] : 'kubejs:' + m[1];
    const kind = (kinds.filter(k => k[0] < m.index).pop() || [0, 'item'])[1];
    (kind.includes('effect') ? known.effect : kind.includes('block') ? known.block : known.item).add(id);
    if (kind.includes('block')) known.item.add(id);
  }
}
// KubeJS server-side tags: event.add('ns:tag', ...)
for (const f of walk(path.join(I, 'kubejs/server_scripts'))) {
  const t = fs.readFileSync(f, 'utf8');
  for (const m of t.matchAll(/(?:event|e)\.(?:add|get)\(\s*['"]([a-z0-9_.-]+:[a-z0-9_.\/-]+)['"]/g)) known.tag.add('#' + m[1]);
}
// TaCZ gun packs
for (const f of walk(path.join(I, 'tacz'))) { const m = f.replace(/\\/g, '/').match(/\/data\/([^/]+)\/index\/guns\/(.+)\.json$/); if (m) known.gun.add(m[1] + ':' + m[2]); }

// ---------- 3. compare ----------
const anyKnown = id => ['item', 'block', 'effect', 'entity', 'ench', 'sound', 'loot', 'dmg', 'recipe', 'other', 'gun'].filter(k => known[k].has(id));
const rows = [], bad = [];
for (const [k, where] of [...used].sort()) {
  let kinds, id = k;
  if (k.startsWith('entity>')) { id = k.slice(7); kinds = known.entity.has(id) ? ['entity'] : []; }
  else if (k.startsWith('#')) kinds = known.tag.has(k) ? ['tag'] : [];
  else kinds = anyKnown(k);
  const w = [...where].slice(0, 3).join(', ') + (where.size > 3 ? ` (+${where.size - 3})` : '');
  if (kinds.length) rows.push(`ok   ${id}  [${kinds.join(',')}]`);
  else bad.push(`??   ${k}   <- ${w}`);
}
console.log(`files checked: ${ours.length} | ids used: ${used.size} | jars scanned: ${jars.length} (no listing: ${empty.join(', ') || 'none'})`);
console.log(`index sizes: items ${known.item.size}, effects ${known.effect.size}, entities ${known.entity.size}, tags ${known.tag.size}, guns ${known.gun.size}`);
console.log(`\n== NOT FOUND (${bad.length}) ==`); bad.forEach(b => console.log(b));
console.log(`\n== found: ${rows.length} ==`);
if (process.argv[4] === '-v') rows.forEach(r => console.log(r));
