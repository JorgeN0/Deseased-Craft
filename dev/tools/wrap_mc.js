// Usage: node wrap_mc.js <mm.bin> [--write] <file1.js> [file2.js ...]
// Rewrites every call `recv.name(args)` whose name is a Minecraft method name into `MC(recv, 'name', args)`,
// and inserts an MC() helper (plus the internal-name table for the names that file uses) right after
// the file's opening `(function () {`. MC() calls the readable name when it exists, and otherwise falls
// back to Minecraft's internal (SRG) names for that method. Without --write it only reports.
const fs = require('fs');
const argv = process.argv.slice(2);
const mm = argv.shift();
const write = argv[0] === '--write' ? (argv.shift(), true) : false;
const files = argv;

// --- Rhino mapping file: length-prefixed strings; an SRG name (m_123_) followed by its readable name.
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

const JS = new Set(('push pop shift unshift slice splice indexOf includes join map filter forEach reduce some every find findIndex keys values entries ' +
  'hasOwnProperty toString toFixed toLowerCase toUpperCase trim startsWith endsWith replace split match test exec charAt substring substr padStart padEnd ' +
  'floor ceil round random min max abs sqrt pow atan2 cos sin parse stringify now apply call bind concat sort reverse fill get set has add delete clear ' +
  'info warn error log of isFinite isNaN parseInt parseFloat loadClass MC').split(' '));

// --- Which characters are real code (not in strings, comments or regex literals).
function codeMask(s) {
  const m = new Uint8Array(s.length);
  let i = 0, st = 'code', q = '', prev = '';
  while (i < s.length) {
    const c = s[i], d = s[i + 1];
    if (st === 'code') {
      if (c === '/' && d === '/') { st = 'line'; i += 2; continue; }
      if (c === '/' && d === '*') { st = 'block'; i += 2; continue; }
      if (c === '"' || c === "'" || c === '`') { st = 'str'; q = c; i++; continue; }
      if (c === '/' && (prev === '' || '(,=:[!&|?{};+-*%<>~^'.includes(prev) || /\breturn\s*$/.test(s.slice(Math.max(0, i - 9), i)))) { st = 're'; i++; continue; }
      m[i] = 1; if (!/\s/.test(c)) prev = c; i++; continue;
    }
    if (st === 'line') { if (c === '\n') { st = 'code'; m[i] = 1; } i++; continue; }
    if (st === 'block') { if (c === '*' && d === '/') { st = 'code'; i += 2; continue; } i++; continue; }
    if (st === 'str') { if (c === '\\') { i += 2; continue; } if (c === q) { st = 'code'; prev = q; } i++; continue; }
    if (st === 're') { if (c === '\\') { i += 2; continue; } if (c === '[') { st = 'recls'; i++; continue; } if (c === '/') { st = 'code'; prev = 'x'; } i++; continue; }
    if (st === 'recls') { if (c === '\\') { i += 2; continue; } if (c === ']') st = 're'; i++; continue; }
  }
  return m;
}
function findOpen(s, m, j) { let d = 0; for (let k = j; k >= 0; k--) { if (!m[k]) continue; const c = s[k]; if (')]}'.includes(c)) d++; else if ('([{'.includes(c)) { d--; if (d === 0) return k; } } return -1; }
function findClose(s, m, j) { let d = 0; for (let k = j; k < s.length; k++) { if (!m[k]) continue; const c = s[k]; if ('([{'.includes(c)) d++; else if (')]}'.includes(c)) { d--; if (d === 0) return k; } } return -1; }
function recvStart(s, m, dot) {
  let j = dot - 1;
  while (j >= 0 && /\s/.test(s[j])) j--;
  let start = -1;
  while (j >= 0) {
    const c = s[j];
    if (m[j] && (c === ')' || c === ']')) { const o = findOpen(s, m, j); if (o < 0) return -1; start = o; j = o - 1; continue; }
    if (m[j] && /[\w$]/.test(c)) {
      let k = j; while (k >= 0 && m[k] && /[\w$]/.test(s[k])) k--;
      start = k + 1; j = k;
      let t = j; while (t >= 0 && /\s/.test(s[t])) t--;
      if (t >= 0 && m[t] && s[t] === '.') { j = t - 1; while (j >= 0 && /\s/.test(s[j])) j--; continue; }
      if (/\bnew\s+$/.test(s.slice(Math.max(0, start - 6), start))) start = s.lastIndexOf('new', start);
      break;
    }
    if (start < 0) return -1; // receiver is a literal or something unusual
    break;
  }
  return start;
}

const report = [];
for (const file of files) {
  let s = fs.readFileSync(file, 'utf8');
  const own = new Set();
  for (const x of s.matchAll(/function\s+(\w+)/g)) own.add(x[1]);
  for (const x of s.matchAll(/(?:const|let|var)\s+(\w+)\s*=\s*(?:\(|function)/g)) own.add(x[1]);
  const wrapName = (n) => srgOf.has(n) && !JS.has(n) && !own.has(n);
  const used = new Map(); const skipped = []; let count = 0;
  for (let guard = 0; guard < 5000; guard++) {
    const m = codeMask(s);
    const re = /\.\s*([A-Za-z_$][\w$]*)\s*\(/g;
    let last = null, x;
    while ((x = re.exec(s))) {
      if (!m[x.index] || !wrapName(x[1])) continue;
      if (skipped.includes(x.index)) continue;
      last = x;
    }
    if (!last) break;
    const dot = last.index, name = last[1];
    const open = s.indexOf('(', dot + 1 + name.length);
    const close = findClose(s, m, open);
    const rs = recvStart(s, m, dot);
    const line = s.slice(0, dot).split('\n').length;
    if (rs < 0 || close < 0) { skipped.push(dot); report.push(`${file}:${line} SKIPPED .${name}(`); continue; }
    const recv = s.slice(rs, dot).trim();
    const args = s.slice(open + 1, close);
    const repl = `MC(${recv}, '${name}'${args.trim() ? ', ' + args : ''})`;
    s = s.slice(0, rs) + repl + s.slice(close + 1);
    used.set(name, (used.get(name) || 0) + 1); count++;
  }
  // leftover calls inside template literals or strings that look like code
  const leftover = [...s.matchAll(/\$\{[^}]*\.([A-Za-z_]\w*)\s*\(/g)].filter(x => wrapName(x[1])).map(x => x[1]);
  if (leftover.length) report.push(`${file}: template-literal calls NOT wrapped: ${leftover.join(',')}`);

  const table = [...used.keys()].sort().map(n => `\t\t${n}: [${[...srgOf.get(n)].map(v => `'${v}'`).join(', ')}]`).join(',\n');
  const helper = `
	// ---- Minecraft method calls ------------------------------------------------------------------
	// KubeJS translates Minecraft's internal method names (like m_7639_) into readable ones (getEntity),
	// but on this pack some translations are missing, and some names are hidden behind KubeJS's own
	// properties (level.dimension). MC(obj, 'name', args...) calls the readable name when it exists,
	// and otherwise tries Minecraft's internal names for that method, remembering which one worked.
	let MC_SRG = {
${table}
	};
	let MC_PICK = {};
	function MC(o, n) {
		let a = Array.prototype.slice.call(arguments, 2);
		let run = (k) => {
			switch (a.length) {
				case 0: return o[k]();
				case 1: return o[k](a[0]);
				case 2: return o[k](a[0], a[1]);
				case 3: return o[k](a[0], a[1], a[2]);
				case 4: return o[k](a[0], a[1], a[2], a[3]);
				case 5: return o[k](a[0], a[1], a[2], a[3], a[4]);
				default: return o[k].apply(o, a);
			}
		};
		if (o == null) throw new TypeError('Cannot call ' + n + '() on ' + o);
		if (typeof o[n] == 'function') return run(n);
		let cls = '?';
		try { cls = String(o.getClass().getName()); } catch (e) { }
		let key = cls + '#' + n + '/' + a.length;
		let known = MC_PICK[key];
		if (known && typeof o[known] == 'function') return run(known);
		let list = MC_SRG[n] || [];
		let why = '';
		for (let i = 0; i < list.length; i++) {
			let k = list[i];
			if (typeof o[k] != 'function') continue;
			try {
				let r = run(k);
				if (!MC_PICK[key]) console.info('injury_fusion: ' + cls + '.' + n + '() via ' + k);
				MC_PICK[key] = k;
				return r;
			} catch (e) {
				// Wrong overload (different arguments): try the next internal name. Anything else is a real error.
				if (!/Can't find method|Cannot convert|cannot be converted|wrong number|ambiguous/i.test(String(e))) throw e;
				why = ' (' + e + ')';
			}
		}
		throw new TypeError('injury_fusion: no method ' + n + '() on ' + cls + why);
	}
`;
  const iife = s.search(/^\s*\(\s*function\s*\(\s*\)\s*\{[^\n]*\n/m);
  if (count && iife < 0) { report.push(`${file}: NO (function () { wrapper found, helper not inserted`); }
  else if (count) { const eol = s.indexOf('\n', iife + 1) + 1; s = s.slice(0, eol) + helper + s.slice(eol); }
  report.push(`${file}: wrapped ${count} calls, ${used.size} names: ${[...used].map(([k, v]) => k + (v > 1 ? 'x' + v : '')).join(' ')}`);
  if (write && count) fs.writeFileSync(file, s);
  else if (!write) fs.writeFileSync(file + '.mcpreview', s);
}
console.log(report.join('\n'));
