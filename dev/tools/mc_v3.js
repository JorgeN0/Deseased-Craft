// Usage: node mc_v3.js <helper.txt> <script.js>...
// 1) Updates the helper text: try the readable name first (no class lookup), log each fallback once per name.
// 2) Replaces the MC helper block in each script with it, and turns MC(XxxEvents, 'name', ...) back into
//    XxxEvents.name(...): KubeJS event groups treat any unknown property (like getClass) as an event name.
const fs = require('fs');
const [helperFile, ...files] = process.argv.slice(2);
let h = fs.readFileSync(helperFile, 'utf8');
const anchor = "\t\tif (o == null) throw new TypeError('Cannot call ' + n + '() on ' + o);\n";
if (!h.includes(anchor)) throw new Error('anchor missing in helper');
if (!h.includes('Usual case')) {
  h = h.replace(anchor, anchor +
    "\t\t// Usual case: the readable name works. Checked first so nothing else is looked up on the object.\n" +
    "\t\tif (!MC_PREFER[n] && typeof o[n] == 'function') {\n" +
    "\t\t\ttry { return run(n); } catch (e) { if (!MC_RESOLVE.test(String(e))) throw e; }\n" +
    "\t\t}\n");
}
const logOld = "\t\t\t\tif (k != n) console.info('injury_fusion: ' + cls + '.' + n + '() via ' + k);\n";
const logNew = "\t\t\t\tif (k != n && !MC_SAID[n + '>' + k]) { MC_SAID[n + '>' + k] = 1; console.info('injury_fusion: ' + n + '() via ' + k + ' (first seen on ' + cls + ')'); }\n";
if (h.includes(logOld)) h = h.replace(logOld, logNew);
if (!h.includes('let MC_SAID')) h = h.replace('\tlet MC_PICK = {};\n', '\tlet MC_PICK = {};\n\tlet MC_SAID = {};\n');
fs.writeFileSync(helperFile, h);

for (const f of files) {
  let s = fs.readFileSync(f, 'utf8');
  const a = s.indexOf('\t// KubeJS gives some Minecraft methods its own names');
  const b = s.indexOf("throw new TypeError('injury_fusion: no method", a);
  if (a < 0 || b < 0) throw new Error('helper not found in ' + f);
  const end = s.indexOf('\n\t}\n', b) + 4;
  s = s.slice(0, a) + h + s.slice(end);
  const n = (s.match(/MC\((\w+Events), '/g) || []).length;
  s = s.replace(/MC\((\w+Events), '(\w+)', /g, '$1.$2(');
  fs.writeFileSync(f, s);
  console.log(f.replace(/.*[\\/]/, '') + ': helper updated, ' + n + ' event registrations unwrapped');
}
