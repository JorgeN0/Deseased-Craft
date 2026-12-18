// Usage: node inject_mc.js <source.js with helper> <target.js> [<target.js>...]
// Copies the MC helper block (from "let MC_SRG" to the end of "function MC(o, n)") out of the source
// and puts it where a target has /*@@MC_HELPER@@*/ or an earlier injected block.
const fs = require('fs');
const [src, ...targets] = process.argv.slice(2);
const s = fs.readFileSync(src, 'utf8');
const start = s.indexOf('let MC_SRG');
const fnAt = s.indexOf('function MC(o, n)');
if (start < 0 || fnAt < 0) throw new Error('helper not found in ' + src);
let i = s.indexOf('{', fnAt), depth = 0, q = null;
for (; i < s.length; i++) {
  const c = s[i];
  if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
  if (c === "'" || c === '"' || c === '`') { q = c; continue; }
  if (c === '/' && s[i + 1] === '/') { i = s.indexOf('\n', i); continue; }
  if (c === '{') depth++;
  else if (c === '}' && --depth === 0) break;
}
const lineStart = s.lastIndexOf('\n', start) + 1;
const block = '\t// @@MC_HELPER begin (copied from ' + require('path').basename(src) + ')\n' + s.slice(lineStart, i + 1).replace(/^\s*/, '\t') + '\n\t// @@MC_HELPER end';
for (const t of targets) {
  let txt = fs.readFileSync(t, 'utf8');
  if (txt.includes('/*@@MC_HELPER@@*/')) txt = txt.replace('/*@@MC_HELPER@@*/', block);
  else txt = txt.replace(/\t\/\/ @@MC_HELPER begin[\s\S]*?\/\/ @@MC_HELPER end/, block);
  fs.writeFileSync(t, txt);
  console.log('injected ' + block.split('\n').length + ' lines into ' + t);
}
