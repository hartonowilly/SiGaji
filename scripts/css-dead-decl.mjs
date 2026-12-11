/**
 * Laporkan deklarasi CSS yang selalu kalah: properti sama, selektor identik, konteks @media sama,
 * di aturan yang dimuat lebih belakang (urutan <link> index.template.html).
 * Fallback di aturan yang sama dan nilai modern (color-mix, svh, :has, ...) tidak dihitung mati.
 *
 *   node scripts/css-dead-decl.mjs                  laporan
 *   node scripts/css-dead-decl.mjs --apply          buang (lalu wajib cek tests/visual)
 *   node scripts/css-dead-decl.mjs --files=styles   batasi file sumber
 *   node scripts/css-dead-decl.mjs --check          gagal (exit 1) bila ada; dipakai check:quality
 */
import fs from 'node:fs';

const ORDER = [...fs.readFileSync('index.template.html', 'utf8').matchAll(/<link[^>]+href="\/?css\/([\w.-]+)\.css/g)].map((m) => m[1]);
if (!ORDER.length) {
  console.error('css-dead: tidak ada <link href="/css/*.css"> di index.template.html');
  process.exit(1);
}
const APPLY = process.argv.includes('--apply');
const CHECK = process.argv.includes('--check');
const ONLY = (process.argv.find((a) => a.startsWith('--files=')) || '').slice(8).split(',').filter(Boolean);
const MODERN = /color-mix|\b\d*\.?\d+(s|d|l)v[hwib]\b|\bs?d?vh\b|:has\(|@container|light-dark|oklch|oklab/;

function skipComment(t, i) { const e = t.indexOf('*/', i + 2); return e < 0 ? t.length : e + 2; }
function skipString(t, i) { const q = t[i]; i++; while (i < t.length && t[i] !== q) i += t[i] === '\\' ? 2 : 1; return i + 1; }
function matchBrace(t, i) {
  let d = 0;
  while (i < t.length) {
    const c = t[i];
    if (c === '/' && t[i + 1] === '*') { i = skipComment(t, i); continue; }
    if (c === '"' || c === "'") { i = skipString(t, i); continue; }
    if (c === '{') d++;
    else if (c === '}') { d--; if (d === 0) return i; }
    i++;
  }
  throw new Error('unbalanced');
}
function leadLen(p) {
  let k = 0;
  for (;;) {
    while (k < p.length && /\s/.test(p[k])) k++;
    if (p.startsWith('/*', k)) { k = p.indexOf('*/', k + 2) + 2; continue; }
    return k;
  }
}
function splitTop(p, ch) {
  const out = [];
  let d = 0, s = 0;
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '"' || c === "'") { i = skipString(p, i) - 1; continue; }
    if (c === '/' && p[i + 1] === '*') { i = skipComment(p, i) - 1; continue; }
    if (c === '(' || c === '[') d++;
    else if (c === ')' || c === ']') d--;
    else if (c === ch && d === 0) { out.push([s, i]); s = i + 1; }
  }
  out.push([s, p.length]);
  return out;
}
const norm = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').trim().replace(/"/g, "'").replace(/\s+/g, ' ').replace(/\s*([>+~,])\s*/g, '$1');

// rules: {file, text, selStart, open, close, sels, at, decls:[{prop,val,imp,from,to}]}
const rules = [];
const keyframes = [];
const texts = {};
function walk(f, t, start, end, at) {
  let s = start, i = start;
  while (i < end) {
    const c = t[i];
    if (c === '/' && t[i + 1] === '*') { i = skipComment(t, i); continue; }
    if (c === '"' || c === "'") { i = skipString(t, i); continue; }
    if (c === ';') { s = i + 1; i++; continue; }
    if (c === '{') {
      const j = matchBrace(t, i);
      const pre = t.slice(s, i);
      const ll = leadLen(pre);
      const head = norm(pre.slice(ll));
      if (head.startsWith('@')) {
        if (/^@(media|supports|layer)/.test(head)) walk(f, t, i + 1, j, at + '|' + head);
        const kf = head.match(/^@((?:-webkit-)?keyframes)\s+(\S+)/);
        if (kf) keyframes.push({ file: f, key: at + '§' + kf[1] + ' ' + kf[2], name: kf[2], selStart: s + ll, close: j });
      } else {
        const body = t.slice(i + 1, j);
        const decls = [];
        if (!body.includes('{')) {
          for (const [a, b] of splitTop(body, ';')) {
            const ls = leadLen(body.slice(a, b));
            const m = body.slice(a + ls, b).match(/^([-\w]+)\s*:\s*([\s\S]*?)\s*$/);
            if (!m) continue;
            decls.push({ prop: m[1].toLowerCase(), val: m[2], imp: /!\s*important\s*$/i.test(m[2]), from: i + 1 + a + ls, to: i + 1 + b });
          }
        }
        rules.push({ file: f, selStart: s + ll, open: i, close: j, sels: splitTop(head, ',').map(([a, b]) => head.slice(a, b)), at, decls });
      }
      s = j + 1; i = j + 1;
      continue;
    }
    i++;
  }
}
for (const f of ORDER) {
  const p = 'css/' + f + '.css';
  texts[f] = fs.readFileSync(p, 'utf8');
  walk(f, texts[f], 0, texts[f].length, '');
}

// index: at|sel|prop -> list of {ri, imp}
const idx = new Map();
rules.forEach((r, ri) => r.decls.forEach((d) => r.sels.forEach((s) => {
  const k = r.at + '§' + s + '§' + d.prop;
  if (!idx.has(k)) idx.set(k, []);
  idx.get(k).push({ ri, imp: d.imp, val: d.val });
})));

const dead = [];
rules.forEach((r, ri) => {
  if (ONLY.length && !ONLY.includes(r.file)) return;
  r.decls.forEach((d) => {
    if (r.decls.filter((x) => x.prop === d.prop).length > 1) return;
    if (/^--/.test(d.prop)) return;
    const winners = [];
    const ok = r.sels.every((s) => {
      const later = idx.get(r.at + '§' + s + '§' + d.prop).filter((x) => x.ri > ri && (x.imp || !d.imp));
      if (!later.length) return false;
      if (later.some((x) => MODERN.test(x.val) && !MODERN.test(d.val))) return false;
      winners.push(rules[later[later.length - 1].ri].file + ' ' + s);
      return true;
    });
    if (ok) dead.push({ r, d, why: '-> ' + [...new Set(winners.map((w) => w.split(' ')[0]))].join(',') });
  });
});

// Custom property yang tidak pernah dibaca: tidak ada var(--x) di CSS dan namanya tidak muncul di JS/HTML.
function sources(p) {
  if (!fs.existsSync(p)) return [];
  if (fs.statSync(p).isFile()) return /\.(m?js|html)$/.test(p) ? [fs.readFileSync(p, 'utf8')] : [];
  return fs.readdirSync(p).flatMap((n) => (n === 'node_modules' ? [] : sources(p + '/' + n)));
}
const appText = ['js', 'mobile', 'index.template.html', 'sw.js'].flatMap(sources).join('\n');
const used = new Set();
for (const t of Object.values(texts)) for (const m of t.matchAll(/var\(\s*(--[\w-]+)/g)) used.add(m[1]);
rules.forEach((r) => {
  if (ONLY.length && !ONLY.includes(r.file)) return;
  r.decls.forEach((d) => {
    if (/^--/.test(d.prop) && !used.has(d.prop) && !appText.includes(d.prop)) dead.push({ r, d, why: 'tidak pernah dipakai' });
  });
});

// @keyframes dengan nama sama: yang terakhir menang utuh.
const deadKf = keyframes.filter((k, i) => (!ONLY.length || ONLY.includes(k.file)) && keyframes.some((o, j) => j > i && o.key === k.key));

const byFile = {};
for (const x of dead) {
  const line = texts[x.r.file].slice(0, x.d.from).split('\n').length;
  console.log(x.r.file + ':' + line + '  ' + x.r.sels.join(', ').slice(0, 90) + ' { ' + x.d.prop + ': ' + x.d.val.slice(0, 60) + ' }' + (x.r.at ? '  @' + x.r.at.slice(1, 50) : '') + '  ' + x.why);
  (byFile[x.r.file] = byFile[x.r.file] || { decls: [], kf: [] }).decls.push(x);
}
for (const k of deadKf) {
  console.log(k.file + ':' + texts[k.file].slice(0, k.selStart).split('\n').length + '  @keyframes ' + k.name + '  -> didefinisikan ulang di belakang');
  (byFile[k.file] = byFile[k.file] || { decls: [], kf: [] }).kf.push(k);
}
const totalDead = dead.length + deadKf.length;
console.log('\n' + totalDead + ' deklarasi mati');
if (CHECK && totalDead) {
  console.error('css-dead: deklarasi di atas tidak pernah berpengaruh. Buang (npm run css:dead -- --apply) lalu cek npm run test:visual.');
  process.exit(1);
}

function wholeBlock(t, selStart, close) {
  let a = selStart; while (a > 0 && (t[a - 1] === ' ' || t[a - 1] === '\t')) a--;
  const lineStart = a === 0 || t[a - 1] === '\n';
  if (!lineStart) a = selStart;
  let b = close + 1; while (t[b] === ' ' || t[b] === '\t') b++;
  if (t[b] === '\r') b++;
  if (t[b] === '\n' && lineStart) b++; else b = close + 1;
  return [a, b];
}

if (APPLY) {
  for (const [f, { decls: list, kf }] of Object.entries(byFile)) {
    let t = texts[f];
    const edits = kf.map((k) => wholeBlock(t, k.selStart, k.close));
    const perRule = new Map();
    list.forEach((x) => { if (!perRule.has(x.r)) perRule.set(x.r, []); if (!perRule.get(x.r).includes(x.d)) perRule.get(x.r).push(x.d); });
    for (const [r, ds] of perRule) {
      if (ds.length === r.decls.length && !t.slice(r.open + 1, r.close).replace(/\/\*[\s\S]*?\*\//g, '').includes('{')) {
        edits.push(wholeBlock(t, r.selStart, r.close));
      } else {
        for (const d of ds) {
          let a = d.from, b = d.to;
          if (t[b] === ';') b++;
          let a2 = a; while (a2 > 0 && (t[a2 - 1] === ' ' || t[a2 - 1] === '\t')) a2--;
          let b2 = b; while (t[b2] === ' ' || t[b2] === '\t') b2++;
          if ((a2 === 0 || t[a2 - 1] === '\n') && (t[b2] === '\n' || t[b2] === '\r')) { a = a2; b = b2 + (t[b2] === '\r' ? 2 : 1); }
          else { while (t[b] === ' ') b++; }
          edits.push([a, b]);
        }
      }
    }
    edits.sort((x, y) => x[0] - y[0]);
    const merged = [];
    for (const e of edits) {
      const last = merged[merged.length - 1];
      if (last && e[0] <= last[1]) last[1] = Math.max(last[1], e[1]);
      else merged.push([...e]);
    }
    for (const e of merged) {
      if (t[e[1]] === '}') {
        let p = e[0];
        while (p > 0 && (t[p - 1] === ' ' || t[p - 1] === '\t')) p--;
        if (t[p - 1] === ';') e[0] = p - 1;
      }
      if ((e[0] === 0 || t[e[0] - 1] === '\n') && t[e[1] - 1] !== '\n' && (t[e[1]] === '\r' || t[e[1]] === '\n')) e[1] += t[e[1]] === '\r' ? 2 : 1;
    }
    for (const [a, b] of merged.reverse()) t = t.slice(0, a) + t.slice(b);
    fs.writeFileSync('css/' + f + '.css', t);
    console.log('ditulis', f, edits.length, 'edit');
  }
}
