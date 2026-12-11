/**
 * Bandingkan computed style SEMUA elemen (termasuk yang tersembunyi: modal, tab lain)
 * antara folder kerja dan ref git (default origin/master). Pelengkap screenshot saat
 * merapikan CSS: screenshot hanya melihat yang tampil di layar.
 *
 *   npm run test:visual:style                     bandingkan dengan origin/master
 *   npm run test:visual:style -- --ref=HEAD~1     ref lain
 *   npm run test:visual:style -- --pseudo=hover   paksa :hover di semua .btn
 *       --pseudo-sel=".btn,.ni"                   elemen lain yang dipaksa (default .btn)
 *   npm run test:visual:style -- --ignore-vars    abaikan custom property (--x)
 *   npm run test:visual:style -- --viewports=desktop,tablet,hp   (default desktop,hp)
 *   npm run test:visual:style -- --motion         hanya transition/animation (mode biasa mematikannya)
 *
 * Ref di-checkout sebagai git worktree di folder temp (dipakai ulang per commit).
 */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { startStaticServer } from '../../scripts/static-server.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = function (name, def) {
  const a = process.argv.find(function (x) {
    return x.startsWith('--' + name + '=');
  });
  return a ? a.slice(name.length + 3) : def;
};
const REF = arg('ref', 'origin/master');
const PSEUDO = arg('pseudo', '');
const PSEUDO_SEL = arg('pseudo-sel', '.btn');
/** Lewati custom property (--x): berguna saat token sengaja diubah, agar yang terlihat hanya efek render. */
const IGNORE_VARS = process.argv.includes('--ignore-vars');
const MOTION = process.argv.includes('--motion');
const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  tablet: { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true },
  hp: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
const VP_LIST = arg('viewports', 'desktop,hp').split(',');
const PAGES = ['dashboard', 'karyawan', 'penggajian', 'slip', 'master', 'absensi', 'kompgaji', 'laporan', 'users', 'thr', 'lembur', 'simulasi'];
const FIXED_NOW = new Date('2026-10-20T09:00:00+07:00');
const SKIP_SEL = '#save-ind,#sync-status,#toast,.sigaji-toast-item,.sigaji-toast';
const GEO = /^(width|height|inline-size|block-size|perspective-origin|transform-origin|top|left|right|bottom|inset-.*|min-.*|max-.*|grid-template-.*)$/;

let chromium;
try {
  ({ chromium } = await import('playwright'));
} catch {
  console.log('Lewati style-diff: playwright belum terpasang.');
  process.exit(0);
}

function refDir() {
  const sha = execFileSync('git', ['rev-parse', '--short', REF], { cwd: ROOT, encoding: 'utf8' }).trim();
  const dir = path.join(os.tmpdir(), 'sigaji-style-ref-' + sha);
  if (!fs.existsSync(path.join(dir, 'index.html'))) {
    execFileSync('git', ['worktree', 'add', '--detach', dir, sha], { cwd: ROOT, stdio: 'ignore' });
  }
  const cfg = path.join(ROOT, 'js', 'config.js');
  if (fs.existsSync(cfg)) fs.copyFileSync(cfg, path.join(dir, 'js', 'config.js'));
  pruneOldRefs(dir);
  return { dir: dir, sha: sha };
}

/** Hapus worktree ref lama buatan skrip ini. Tanpa --force: worktree yang diubah manual dibiarkan. */
function pruneOldRefs(keep) {
  const list = execFileSync('git', ['worktree', 'list', '--porcelain'], { cwd: ROOT, encoding: 'utf8' });
  const old = list
    .split(/\r?\n/)
    .filter(function (l) {
      return l.startsWith('worktree ');
    })
    .map(function (l) {
      return path.resolve(l.slice(9));
    })
    .filter(function (p) {
      return /^sigaji-style-ref-[0-9a-f]+$/.test(path.basename(p)) && p !== path.resolve(keep);
    });
  old.forEach(function (p) {
    try {
      execFileSync('git', ['worktree', 'remove', p], { cwd: ROOT, stdio: 'ignore' });
    } catch {
      console.log('style-diff: worktree lama tidak dihapus (ada perubahan): ' + p);
    }
  });
}

async function openApp(browser, port, theme, vp) {
  const ctx = await browser.newContext(Object.assign({ serviceWorkers: 'block' }, VIEWPORTS[vp]));
  await ctx.addInitScript(function (t) {
    localStorage.setItem('sigaji_ui_prefs', JSON.stringify({ theme: t, density: 'comfortable' }));
  }, theme);
  await ctx.route(
    function (u) {
      return u.hostname !== '127.0.0.1';
    },
    function (r) {
      return r.abort();
    }
  );
  const page = await ctx.newPage();
  await page.clock.setFixedTime(FIXED_NOW);
  await page.goto('http://127.0.0.1:' + port + '/?e2e=1', { waitUntil: 'load' });
  await page.waitForFunction(function () {
    return typeof enterAppWithUser === 'function' && typeof perusahaan !== 'undefined';
  });
  await page.evaluate(function ([skipSel, ignoreVars, motion]) {
    if (!motion) {
      var st = document.createElement('style');
      st.textContent = '*,*::before,*::after{transition:none!important;animation:none!important}';
      document.head.appendChild(st);
    }
    var people = [];
    for (var i = 1; i <= 4; i++) {
      people.push({
        nik: 'N0' + i,
        nama: 'Karyawan ' + i,
        jabatan: 'Staff',
        dept: 'HRD',
        status: 'Tetap',
        ptkp: 'TK/0',
        masuk: i === 2 ? '2026-10-05' : '2020-01-01',
        gapok: 5000000,
        norek: '123',
        tunjangan: [],
        potongan: [],
        natura: [],
        bpjs_aktif: {},
        aktif: true,
      });
    }
    karyawan = people;
    periodes = [{ id: 1, nama: 'Oktober 2026', start: '2026-10-01', end: '2026-10-31', bayar: '2026-10-30', status: 'aktif' }];
    absensi = {};
    perusahaan.hariKerja = 6;
    perusahaan.nama = 'PT Uji';
    localStorage.setItem('sigaji_setup_wizard_done', '1');
    enterAppWithUser({ nama: 'Admin Uji', role: 'Admin', username: 'admin', email: 'admin@uji.local' });
    window.__styleSnap = function () {
      var all = document.querySelectorAll('body *');
      var full = [];
      var hashes = [];
      all.forEach(function (el) {
        if (el.closest(skipSel)) {
          full.push('');
          hashes.push(0);
          return;
        }
        var cs = getComputedStyle(el);
        var parts = [];
        for (var i = 0; i < cs.length; i++) {
          if (/^(transition|animation)/.test(cs[i]) !== motion) continue;
          if (ignoreVars && cs[i].startsWith('--')) continue;
          parts.push(cs[i] + ':' + cs.getPropertyValue(cs[i]));
        }
        (motion ? [] : ['::before', '::after']).forEach(function (pseudo) {
          var ps = getComputedStyle(el, pseudo);
          if (ps.content && ps.content !== 'none' && ps.content !== 'normal') {
            parts.push(pseudo + ':' + ps.content + '|' + ps.backgroundColor + '|' + ps.color + '|' + ps.width + '|' + ps.border);
          }
        });
        parts.sort();
        var s = parts.join(';');
        var h = 2166136261;
        for (var j = 0; j < s.length; j++) {
          h ^= s.charCodeAt(j);
          h = Math.imul(h, 16777619);
        }
        full.push(s);
        hashes.push(h >>> 0);
      });
      window.__styleFull = full;
      window.__styleEls = all;
      return hashes;
    };
  }, [SKIP_SEL, IGNORE_VARS, MOTION]);
  return { ctx: ctx, page: page, cdp: null };
}

async function showAndSettle(app, pg) {
  const ok = await app.page.evaluate(function (p) {
    try {
      showPg(p);
      return true;
    } catch {
      return false;
    }
  }, pg);
  if (!ok) return false;
  let prev = -1;
  for (let i = 0; i < 20; i++) {
    await app.page.waitForTimeout(250);
    const n = await app.page.evaluate(function () {
      return document.querySelectorAll('body *').length;
    });
    if (n === prev) break;
    prev = n;
  }
  return true;
}

async function snapshot(app) {
  if (!PSEUDO) return app.page.evaluate(function () {
    return window.__styleSnap();
  });
  if (!app.cdp) {
    app.cdp = await app.ctx.newCDPSession(app.page);
    await app.cdp.send('DOM.enable');
    await app.cdp.send('CSS.enable');
  }
  const doc = await app.cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeIds } = await app.cdp.send('DOM.querySelectorAll', { nodeId: doc.root.nodeId, selector: PSEUDO_SEL });
  const force = async function (list) {
    for (const nodeId of nodeIds) {
      try {
        await app.cdp.send('CSS.forcePseudoState', { nodeId: nodeId, forcedPseudoClasses: list });
      } catch {
        /* node sudah diganti render ulang */
      }
    }
  };
  await force([PSEUDO]);
  const h = await app.page.evaluate(function () {
    return window.__styleSnap();
  });
  await force([]);
  return h;
}

function details(app, ids) {
  return app.page.evaluate(function (list) {
    return list.map(function (i) {
      var el = window.__styleEls[i];
      var cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).join('.') : '';
      return [el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls, window.__styleFull[i]];
    });
  }, ids);
}

function toMap(s) {
  return new Map(
    s.split(';').map(function (x) {
      const k = x.indexOf(':');
      return [x.slice(0, k), x.slice(k + 1)];
    })
  );
}

const ref = refDir();
const serverRef = await startStaticServer(8791, ref.dir);
const serverCur = await startStaticServer(8792, ROOT);
const browser = await chromium.launch({ headless: true });
const t0 = Date.now();
const report = [];
let total = 0;

try {
  const combos = [];
  ['brand', 'kertas', 'siang'].forEach(function (t) {
    VP_LIST.forEach(function (v) {
      combos.push([t, v]);
    });
  });
  await Promise.all(
    combos.map(async function ([theme, vp]) {
      const [A, B] = await Promise.all([openApp(browser, 8791, theme, vp), openApp(browser, 8792, theme, vp)]);
      for (const pg of PAGES) {
        const [okA, okB] = await Promise.all([showAndSettle(A, pg), showAndSettle(B, pg)]);
        if (!okA || !okB) continue;
        let [ha, hb] = await Promise.all([snapshot(A), snapshot(B)]);
        for (let retry = 0; retry < 3 && ha.length !== hb.length; retry++) {
          await Promise.all([A.page.waitForTimeout(1200), B.page.waitForTimeout(1200)]);
          [ha, hb] = await Promise.all([snapshot(A), snapshot(B)]);
        }
        const key = theme + '/' + vp + '/' + pg;
        if (ha.length !== hb.length) {
          report.push(key + ': jumlah elemen beda ' + ha.length + ' vs ' + hb.length);
          total++;
          continue;
        }
        const idx = [];
        for (let i = 0; i < ha.length; i++) if (ha[i] !== hb[i]) idx.push(i);
        if (!idx.length) continue;
        total += idx.length;
        const pick = idx.slice(0, 60);
        const [da, db] = await Promise.all([details(A, pick), details(B, pick)]);
        const rows = da.map(function (rowA, j) {
          const pa = toMap(rowA[1]);
          const diff = [...toMap(db[j][1])].filter(function ([k, v]) {
            return pa.get(k) !== v;
          });
          const real = diff.filter(function ([k]) {
            return !GEO.test(k);
          });
          const shown = (real.length ? real : diff).slice(0, 5).map(function ([k, v]) {
            return k + ': ' + pa.get(k) + ' -> ' + v;
          });
          return [real.length ? 0 : 1, '    ' + (real.length ? '* ' : '  ') + rowA[0] + '  ' + shown.join(' | ')];
        });
        rows.sort(function (x, y) {
          return x[0] - y[0];
        });
        report.push(key + ': ' + idx.length + ' elemen beda dari ' + ha.length + '\n' + rows.slice(0, 6).map(function (r) {
          return r[1];
        }).join('\n'));
      }
      await A.ctx.close();
      await B.ctx.close();
    })
  );
} finally {
  await browser.close();
  serverRef.close();
  serverCur.close();
}

const secs = Math.round((Date.now() - t0) / 1000);
const what = (PSEUDO ? ' (:' + PSEUDO + ' dipaksa di ' + PSEUDO_SEL + ')' : '') + (MOTION ? ' (transition/animation)' : '');
if (total) {
  console.log(report.join('\n'));
  console.error('\nstyle-diff vs ' + REF + ' (' + ref.sha + ')' + what + ': ' + total + ' beda. * = penyebab (bukan sekadar geometri). ' + secs + ' dtk');
  process.exit(1);
}
console.log('style-diff vs ' + REF + ' (' + ref.sha + ')' + what + ': computed style semua elemen identik — 3 tema × ' + VP_LIST.join('/') + ' × ' + PAGES.length + ' halaman. ' + secs + ' dtk');
