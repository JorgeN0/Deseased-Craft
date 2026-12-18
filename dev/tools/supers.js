// Usage: node supers.js <jar> [<jar>...] -- <regex for class simple names>
// For entity-like classes, prints the first Minecraft ancestor class. Reads class files straight from the jars.
const fs = require('fs'), zlib = require('zlib');
const args = process.argv.slice(2), sep = args.indexOf('--');
const jars = args.slice(0, sep), re = new RegExp(args[sep + 1], 'i');
function entries(buf) { // minimal zip central directory reader
  let e = buf.length - 22; while (buf.readUInt32LE(e) !== 0x06054b50) e--;
  let n = buf.readUInt16LE(e + 10), p = buf.readUInt32LE(e + 16), out = [];
  for (let i = 0; i < n; i++) { const m = buf.readUInt16LE(p + 10), cs = buf.readUInt32LE(p + 20), fl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42); const name = buf.toString('utf8', p + 46, p + 46 + fl); out.push({ name, m, cs, off }); p += 46 + fl + xl + cl; }
  return out.map(z => ({ name: z.name, data: () => { const l = z.off, s = l + 30 + buf.readUInt16LE(l + 26) + buf.readUInt16LE(l + 28); const d = buf.subarray(s, s + z.cs); return z.m === 8 ? zlib.inflateRawSync(d) : d; } }));
}
function superOf(b) { // parse constant pool up to super_class
  let p = 10, n = b.readUInt16LE ? b.readUInt16BE(8) : 0, utf = {}, cls = {};
  for (let i = 1; i < n; i++) { const t = b[p++];
    if (t === 1) { const l = b.readUInt16BE(p); utf[i] = b.toString('utf8', p + 2, p + 2 + l); p += 2 + l; }
    else if (t === 7) { cls[i] = b.readUInt16BE(p); p += 2; } else if (t === 8 || t === 16 || t === 19 || t === 20) p += 2;
    else if (t === 15) p += 3; else if (t === 5 || t === 6) { p += 8; i++; } else p += 4; }
  p += 2; const me = utf[cls[b.readUInt16BE(p)]], sup = utf[cls[b.readUInt16BE(p + 2)]]; return [me, sup];
}
const sup = {};
for (const j of jars) for (const e of entries(fs.readFileSync(j))) if (e.name.endsWith('.class') && !e.name.includes('$')) { try { const [me, s] = superOf(e.data()); sup[me] = s; } catch (x) {} }
const rows = [];
for (const c of Object.keys(sup)) { const simple = c.split('/').pop(); if (!re.test(simple)) continue; let a = c, guard = 0; while (a && !a.startsWith('net/minecraft/') && sup[a] && guard++ < 30) a = sup[a]; if (a && a.startsWith('net/minecraft/world/entity')) rows.push(simple.padEnd(34) + ' -> ' + a.replace('net/minecraft/world/entity/', '')); }
console.log(rows.sort().join('\n') || 'none');
