// Usage: node risky_calls.js <mm.bin> <kjsExtractDir> <script1.js> [script2.js ...]
// Lists method names our scripts call that are Minecraft (Mojang-named) methods, i.e. ones that
// depend on Rhino's remapper, and shows their internal (SRG) names from Rhino's own mapping file.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const [mm, kjsDir, ...scripts] = process.argv.slice(2);

// 1. Parse Rhino mappings: a stream of length-prefixed strings; an srg name (m_123_) followed by its mojang name.
const buf = fs.readFileSync(mm);
const strs = [];
for (let i = 0; i < buf.length;) {
  const n = buf[i];
  if (n > 0 && n < 120 && i + 1 + n <= buf.length) {
    const s = buf.toString('latin1', i + 1, i + 1 + n);
    if (/^[A-Za-z_$][\w$\/.]*$/.test(s)) { strs.push(s); i += 1 + n; continue; }
  }
  i++;
}
const srgOf = new Map();
for (let i = 0; i + 1 < strs.length; i++) {
  if (/^m_\d+_$/.test(strs[i]) && /^[a-z]\w*$/.test(strs[i + 1]) && !/^m_\d+_$/.test(strs[i + 1])) {
    const k = strs[i + 1]; if (!srgOf.has(k)) srgOf.set(k, new Set()); srgOf.get(k).add(strs[i]);
  }
}

// 2. KubeJS-provided names (kjs$foo -> foo), which do not need the remapper.
const kjsNames = new Set();
function walk(d, out = []) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); e.isDirectory() ? walk(p, out) : out.push(p); } return out; }
const kjsClasses = walk(kjsDir).filter(f => /KJS\.class$/.test(f));
for (const f of kjsClasses) {
  const t = fs.readFileSync(f, 'latin1');
  for (const m of t.matchAll(/kjs\$([a-zA-Z]+)/g)) kjsNames.add(m[1]);
}

// 3. Method calls in our scripts.
const JS = new Set('push pop shift unshift slice splice indexOf includes join map filter forEach reduce some every find findIndex keys values entries hasOwnProperty toString toFixed toLowerCase toUpperCase trim startsWith endsWith replace split match test exec charAt substring substr padStart padEnd floor ceil round random min max abs sqrt pow atan2 cos sin parse stringify now apply call bind concat sort reverse fill get set has add delete clear info warn error log of isFinite isNaN parseInt parseFloat loadClass'.split(' '));
const own = new Set();
const calls = new Map();
for (const s of scripts) {
  const t = fs.readFileSync(s, 'utf8');
  for (const m of t.matchAll(/function\s+(\w+)/g)) own.add(m[1]);
  for (const m of t.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*(?:\(|function)/g)) own.add(m[1]);
  t.split(/\r?\n/).forEach((ln, i) => {
    if (/^\s*\/\//.test(ln)) return;
    for (const m of ln.matchAll(/\.([a-zA-Z_$][\w$]*)\s*\(/g)) {
      const k = m[1]; if (!calls.has(k)) calls.set(k, []);
      calls.get(k).push(path.basename(s) + ':' + (i + 1));
    }
  });
}
const rows = [];
for (const [k, where] of [...calls].sort()) {
  if (JS.has(k) || own.has(k) || /^m_\d+_$/.test(k)) continue;
  const srg = srgOf.get(k);
  const kjs = kjsNames.has(k) || kjsNames.has('get' + k[0].toUpperCase() + k.slice(1));
  if (!srg) continue; // not a Minecraft method name
  rows.push(`${kjs ? 'kjs+mc' : 'MC    '} ${k.padEnd(26)} x${String(where.length).padEnd(3)} srg: ${[...srg].slice(0, 6).join(',')}${srg.size > 6 ? ',…' : ''}   e.g. ${where.slice(0, 2).join(' ')}`);
}
console.log(`mapping names parsed: ${srgOf.size} | KubeJS names: ${kjsNames.size} | distinct calls: ${calls.size}`);
console.log(`Minecraft-named calls in our scripts (${rows.length}):`);
rows.forEach(r => console.log(r));
