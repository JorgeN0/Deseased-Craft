// Check that every TaCZ class/member referenced by Mobs TACZ exists in the installed TaCZ jar.
const fs = require('fs'), cp = require('child_process');
const [refsFile, taczDir, javap, refmap] = process.argv.slice(2);
const cache = {};
function members(cls) {
  if (cache[cls] !== undefined) return cache[cls];
  const f = taczDir + '/' + cls + '.class';
  if (!fs.existsSync(f)) return (cache[cls] = null);
  const out = cp.execFileSync(javap, ['-p', '-s', '-cp', taczDir, cls.replace(/\//g, '.')], { encoding: 'utf8' });
  const set = new Set(); let last = null;
  for (const line of out.split(/\r?\n/)) {
    const d = line.match(/^\s+descriptor: (.*)$/);
    if (d && last) { set.add(last + ':' + d[1]); continue; }
    const m = line.match(/([\w$<>]+)\(/) || line.match(/\s([\w$]+);$/);
    last = m ? m[1] : null;
    if (/^\s+(public|private|protected|static|final|abstract|default|synchronized|native|volatile|transient|\w)/.test(line) && line.includes(cls.split('/').pop().replace(/.*\$/, '')) && line.includes('(') && !/\s[\w$<>]+\(/.test(line.replace(/.*\s(?=[\w$.]+\()/, ' '))) {}
  }
  return (cache[cls] = set);
}
const missing = [];
let n = 0;
for (const ref of fs.readFileSync(refsFile, 'utf8').split(/\r?\n/).filter(Boolean)) {
  n++;
  const m = ref.match(/^([\w/$]+)(?:\.("?[\w$<>]+"?):(.*))?$/);
  if (!m) { missing.push('UNPARSED ' + ref); continue; }
  const cls = m[1].replace(/^\[*L|;$/g, '');
  const set = members(cls);
  if (set === null) { missing.push('CLASS ' + cls); continue; }
  if (!m[2]) continue;
  const name = m[2].replace(/"/g, '');
  if (name == 'values' || name == 'ordinal' || name == 'valueOf') continue;
  if (!set.has(name + ':' + m[3])) {
    // inherited members: check superclasses/interfaces inside tacz
    missing.push('MEMBER ' + cls + '.' + name + ':' + m[3]);
  }
}
console.log('checked', n, 'refs; problems:', missing.length);
missing.forEach(x => console.log('  ' + x));
// Mixin targets from the refmap
if (refmap && fs.existsSync(refmap)) {
  const rm = JSON.parse(fs.readFileSync(refmap, 'utf8'));
  console.log('== mixin refmap targets ==');
  for (const [mixin, map] of Object.entries(rm.mappings || {})) {
    for (const [k, v] of Object.entries(map)) {
      const t = v.match(/^L([\w/$]+);([\w$<>]+)(\(.*)$/);
      if (t && t[1].startsWith('com/tacz/')) {
        const set = members(t[1]);
        const ok = set && set.has(t[2] + ':' + t[3]);
        console.log((ok ? '  ok   ' : '  MISSING ') + mixin.split('/').pop() + ' -> ' + t[1].split('/').pop() + '.' + t[2] + t[3]);
      } else if (/^L?com\/tacz/.test(v)) console.log('  ?    ' + mixin.split('/').pop() + ' -> ' + v);
    }
  }
}
