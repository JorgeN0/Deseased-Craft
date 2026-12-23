// Lost Cities needs every random block list to add up to 128, and the pack's city styles need all ten shared characters.
let fs = require('fs'), bad = 0, n = 0
let ok = (c, m) => { n++; if (!c) { bad++; console.log('FAIL ' + m) } }
let entries = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).palette
let chars = entries.map(e => e.char)
for (let c of '!~G H@=_vz') ok(chars.filter(x => x === c).length === 1, `character "${c}" must be defined once`)
for (let e of entries) {
  ok(!!e.block !== !!e.blocks, `"${e.char}" needs either block or blocks`)
  if (e.blocks) ok(e.blocks.reduce((a, b) => a + b.random, 0) === 128, `"${e.char}" weights must add up to 128`)
  for (let b of e.blocks || [e]) ok(/^[a-z_]+:[a-z_]+(\[[a-z_=,]+\])?$/.test(b.block), `bad block id ${b.block}`)
}
let wall = entries.find(e => e.char === '_')
ok(!JSON.stringify(wall).includes('_wall'), 'the city edge must not be walled')
console.log(`city palette: ${n - bad} of ${n} checks passed`)
process.exit(bad ? 1 : 0)
