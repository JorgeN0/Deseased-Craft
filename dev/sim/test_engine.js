// The offline tests run in Node, which knows more than the pack's script engine (rhino-forge-2001.2.3-build.10).
// These are missing there and give undefined or an error without any message. Checked in the pack's own Rhino jar on 2026-12-25.
// Usage: node test_engine.js <script or folder>...
const fs = require('fs'), path = require('path');
const MISSING = [
  [/\bMath\.(PI|E|LN2|LN10|LOG2E|LOG10E|SQRT2|SQRT1_2)\b/, 'Math constants are undefined; write the number'],
  [/\bNumber\.EPSILON\b/, 'Number.EPSILON is undefined'],
  [/\.(flat|flatMap)\(/, 'arrays have no flat() or flatMap()'],
];
const files = process.argv.slice(2).flatMap(p => fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter(f => f.endsWith('.js')).map(f => path.join(p, f)) : [p]);
let bad = 0;
for (const file of files) {
  const code = fs.readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' ')).replace(/(^|[\s;{}(,])\/\/.*$/gm, '$1');
  code.split('\n').forEach((line, i) => { for (const [re, why] of MISSING) if (re.test(line)) { bad++; console.log(`FAIL ${file}:${i + 1}: ${why}: ${line.trim().slice(0, 100)}`); } });
}
if (bad || !files.length) process.exit(1);
console.log(`script engine: nothing used that it lacks (${files.length} scripts)`);
