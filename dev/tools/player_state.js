// Prints the injury-related state of the player in the newest save: health, effects, Cripple Player limbs,
// injury_fusion data. Usage: node player_state.js <saves folder>
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const saves = process.argv[2];
const world = fs.readdirSync(saves).map(d => path.join(saves, d)).filter(d => fs.existsSync(path.join(d, 'level.dat')))
  .sort((a, b) => fs.statSync(path.join(b, 'level.dat')).mtimeMs - fs.statSync(path.join(a, 'level.dat')).mtimeMs)[0];
const pdDir = path.join(world, 'playerdata');
const file = fs.readdirSync(pdDir).filter(f => /\.dat$/.test(f)).map(f => path.join(pdDir, f))
  .sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs)[0];
console.log('world: ' + path.basename(world) + '   player file saved ' + fs.statSync(file).mtime.toLocaleTimeString());

const buf = zlib.gunzipSync(fs.readFileSync(file));
let o = 0;
const u8 = () => buf[o++], i16 = () => { const v = buf.readInt16BE(o); o += 2; return v; }, i32 = () => { const v = buf.readInt32BE(o); o += 4; return v; };
const i64 = () => { const v = buf.readBigInt64BE(o); o += 8; return Number(v); }, f32 = () => { const v = buf.readFloatBE(o); o += 4; return v; };
const f64 = () => { const v = buf.readDoubleBE(o); o += 8; return v; };
const str = () => { const n = buf.readUInt16BE(o); o += 2; const s = buf.toString('utf8', o, o + n); o += n; return s; };
function payload(t) {
  switch (t) {
    case 1: return (u8() << 24) >> 24; case 2: return i16(); case 3: return i32(); case 4: return i64(); case 5: return f32(); case 6: return f64();
    case 7: { const n = i32(); o += n; return '[bytes x' + n + ']'; }
    case 8: return str();
    case 9: { const et = u8(), n = i32(), a = []; for (let i = 0; i < n; i++) a.push(payload(et)); return a; }
    case 10: { const c = {}; for (;;) { const tt = u8(); if (tt === 0) break; const k = str(); c[k] = payload(tt); } return c; }
    case 11: { const n = i32(), a = []; for (let i = 0; i < n; i++) a.push(i32()); return a; }
    case 12: { const n = i32(), a = []; for (let i = 0; i < n; i++) a.push(i64()); return a; }
  }
  throw new Error('bad tag ' + t);
}
u8(); str(); const root = payload(10);

console.log('health: ' + root.Health + '   dimension: ' + root.Dimension + '   pos: ' + (root.Pos || []).map(n => Math.round(n)).join(', '));
console.log('active effects: ' + ((root.ActiveEffects || root.active_effects || []).map(e => (e.forge_id || e.Id || e.id) + ' lvl' + ((e.Amplifier || 0) + 1) + ' ' + Math.round((e.Duration || 0) / 20) + 's').join(', ') || 'none'));
const fd = root.ForgeData || {};
// Find every key that looks like ours or Cripple Player's, wherever it is nested.
function walk(c, p, out) {
  for (const k in c) {
    const v = c[k];
    if (/^if_|cripple|Disabled|LeftArm|RightArm|LeftLeg|RightLeg/i.test(k) && (typeof v != 'object' || Array.isArray(v))) out.push(p + k + ' = ' + JSON.stringify(v));
    else if (v && typeof v == 'object' && !Array.isArray(v)) walk(v, p + k + '.', out);
  }
  return out;
}
const found = walk(root, '', []);
console.log('injury data (' + found.length + ' values):');
found.forEach(l => console.log('  ' + l));
// Legendary Survival Overhaul body-part health: only the parts that are set up or hurt.
const bd = (root.ForgeCaps || {})['legendarysurvivaloverhaul:body_damage'] || {};
const parts = {};
for (const k in bd) { const m = /^([A-Z_]+)_(damage|maxHealth)$/.exec(k); if (m) (parts[m[1]] = parts[m[1]] || {})[m[2]] = bd[k]; }
const lso = Object.keys(parts).filter(p => parts[p].maxHealth > 0 || parts[p].damage > 0)
  .map(p => p.toLowerCase() + ' ' + Math.max(0, Math.round((parts[p].maxHealth - (parts[p].damage || 0)) * 10) / 10) + '/' + parts[p].maxHealth);
console.log('body-part health: ' + (lso.length ? lso.join(', ') : 'not set up yet (new character)'));
