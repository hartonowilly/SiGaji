/**
 * Tes screenshot pembanding: 5 halaman × 3 tema × desktop/HP, data contoh sama.
 * Dipakai saat merapikan CSS — tampilan harus identik dengan baseline.
 *
 *   npm run test:visual          bandingkan dengan tests/visual/baseline
 *   npm run test:visual:update   tulis ulang baseline (hanya bila tampilan memang sengaja berubah)
 *
 * Opsi: --only=kertas,hp,slip  (saring nama file yang mengandung semua kata itu)
 * Selisih ditulis ke tests/visual/out/ (diff-*.png). Lewati otomatis bila Playwright belum terpasang.
 *
 * Baseline dibuat di Windows + Chromium Playwright 1.65. Render font beda antar-OS / versi browser,
 * jadi bandingkan di mesin yang sama; setelah upgrade Playwright, buat ulang baseline dulu sebelum mengubah CSS.
 * Pemasangan awal: npm install && npx playwright install chromium
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { startStaticServer } from '../../scripts/static-server.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BASE_DIR = path.join(__dirname, 'baseline');
const OUT_DIR = path.join(__dirname, 'out');
const FONT_CACHE = path.join(__dirname, '.font-cache');
const PORT = 8772;
const UPDATE = process.argv.includes('--update');
const onlyArg = process.argv.find(function (a) {
  return a.startsWith('--only=');
});
const ONLY = onlyArg ? onlyArg.slice(7).split(',').filter(Boolean) : [];

let chromium, PNG, pixelmatch;
try {
  ({ chromium } = await import('playwright'));
  ({ PNG } = await import('pngjs'));
  pixelmatch = (await import('pixelmatch')).default;
} catch {
  console.log('Lewati tes screenshot: playwright/pngjs/pixelmatch belum terpasang.');
  process.exit(0);
}

const THEMES = ['brand', 'kertas', 'siang'];
const PAGES = ['dashboard', 'karyawan', 'penggajian', 'slip', 'master'];
const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 } },
  hp: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
const MAX_FRAMES = 6;
/** Sudut kartu berbayang kadang beda beberapa piksel antar-run walau CSS sama. */
const NOISE_PIXELS = 40;
const FIXED_NOW = new Date('2026-10-20T09:00:00+07:00');

const FREEZE_CSS =
  '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}' +
  '#toast,.toast,.sigaji-toast{display:none!important}' +
  '#save-ind,#sync-status{visibility:hidden!important}';

function cacheName(url) {
  return Buffer.from(url).toString('base64url').slice(-120);
}

/** Font Google disimpan lokal agar run berikutnya identik dan tanpa jaringan. */
async function routeFonts(route) {
  const url = route.request().url();
  const file = path.join(FONT_CACHE, cacheName(url));
  if (fs.existsSync(file)) {
    const meta = JSON.parse(fs.readFileSync(file + '.json', 'utf8'));
    await route.fulfill({ status: 200, contentType: meta.type, body: fs.readFileSync(file), headers: { 'Access-Control-Allow-Origin': '*' } });
    return;
  }
  try {
    const res = await route.fetch();
    const body = await res.body();
    fs.mkdirSync(FONT_CACHE, { recursive: true });
    fs.writeFileSync(file, body);
    fs.writeFileSync(file + '.json', JSON.stringify({ type: res.headers()['content-type'] || '' }));
    await route.fulfill({ response: res, body: body });
  } catch {
    await route.abort();
  }
}

async function masukDummy(page) {
  await page.evaluate(function () {
    var people = [];
    for (var i = 1; i <= 4; i++) {
      people.push({
        nik: 'N' + String(i).padStart(2, '0'),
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
    periodes = [
      { id: 1, nama: 'Oktober 2026', start: '2026-10-01', end: '2026-10-31', bayar: '2026-10-30', status: 'aktif' },
    ];
    absensi = {};
    perusahaan.hariKerja = 6;
    perusahaan.nama = 'PT Uji';
    localStorage.setItem('sigaji_setup_wizard_done', '1');
    enterAppWithUser({ nama: 'Admin Uji', role: 'Admin', username: 'admin', email: 'admin@uji.local' });
    var w = document.getElementById('m-setup-wizard');
    if (w) {
      w.classList.remove('show');
      w.style.display = 'none';
    }
  });
}

async function settle(page) {
  await page.evaluate(function () {
    return document.fonts.ready;
  });
  await page.waitForTimeout(350);
}

function compare(name, actualBuf) {
  const basePath = path.join(BASE_DIR, name);
  if (UPDATE) {
    fs.mkdirSync(BASE_DIR, { recursive: true });
    fs.writeFileSync(basePath, actualBuf);
    return { ok: true, note: 'baseline ditulis' };
  }
  if (!fs.existsSync(basePath)) return { ok: false, note: 'baseline belum ada' };
  const a = PNG.sync.read(fs.readFileSync(basePath));
  const b = PNG.sync.read(actualBuf);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  if (a.width !== b.width || a.height !== b.height) {
    fs.writeFileSync(path.join(OUT_DIR, 'actual-' + name), actualBuf);
    return { ok: false, note: 'ukuran beda ' + a.width + '×' + a.height + ' → ' + b.width + '×' + b.height };
  }
  const diff = new PNG({ width: a.width, height: a.height });
  const n = pixelmatch(a.data, b.data, diff.data, a.width, a.height, { threshold: 0 });
  if (n === 0) return { ok: true, note: '' };
  if (n <= NOISE_PIXELS) return { ok: true, note: n + ' piksel derau antialias' };
  fs.writeFileSync(path.join(OUT_DIR, 'actual-' + name), actualBuf);
  fs.writeFileSync(path.join(OUT_DIR, 'diff-' + name), PNG.sync.write(diff));
  return { ok: false, note: n + ' piksel beda' };
}

const server = await startStaticServer(PORT);
const browser = await chromium.launch({ headless: true });
const failures = [];
let count = 0;

try {
  for (const theme of THEMES) {
    for (const vpName of Object.keys(VIEWPORTS)) {
      const names = PAGES.map(function (pg) {
        return theme + '-' + vpName + '-' + pg + '.png';
      }).filter(function (n) {
        return ONLY.every(function (w) {
          return n.indexOf(w) >= 0;
        });
      });
      if (!names.length) continue;

      const context = await browser.newContext(
        Object.assign({}, VIEWPORTS[vpName], {
          deviceScaleFactor: 1,
          locale: 'id-ID',
          timezoneId: 'Asia/Jakarta',
          serviceWorkers: 'block',
          reducedMotion: 'reduce',
        })
      );
      await context.addInitScript(function (t) {
        localStorage.setItem('sigaji_ui_prefs', JSON.stringify({ theme: t, density: 'comfortable' }));
      }, theme);
      await context.route(/^https?:\/\/fonts\.(googleapis|gstatic)\.com\//, routeFonts);
      await context.route(
        function (url) {
          return url.hostname !== '127.0.0.1' && !/^fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
        },
        function (route) {
          return route.abort();
        }
      );

      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', function (e) {
        errors.push(String(e));
      });
      await page.clock.setFixedTime(FIXED_NOW);
      await page.goto('http://127.0.0.1:' + PORT + '/?e2e=1', { waitUntil: 'load' });
      await page.addStyleTag({ content: FREEZE_CSS });
      await masukDummy(page);
      await settle(page);

      for (const pg of PAGES) {
        const prefix = theme + '-' + vpName + '-' + pg;
        if (names.indexOf(prefix + '.png') < 0) continue;
        const positions = await page.evaluate(
          function (args) {
            showPg(args.pg);
            var el = document.querySelector('.content');
            if (!el || el.scrollHeight <= el.clientHeight + 1) el = document.scrollingElement;
            window.__visScroll = el;
            el.scrollTop = 0;
            var max = el.scrollHeight - el.clientHeight;
            var step = Math.max(200, el.clientHeight - 80);
            var out = [];
            for (var y = 0; y < max && out.length < args.maxFrames - 1; y += step) out.push(y);
            out.push(max > 0 ? max : 0);
            return out;
          },
          { pg: pg, maxFrames: MAX_FRAMES }
        );
        const expected = new Set();
        for (let i = 0; i < positions.length; i++) {
          const name = prefix + '-' + (i + 1) + '.png';
          expected.add(name);
          await page.evaluate(function (y) {
            window.__visScroll.scrollTop = y;
          }, positions[i]);
          await settle(page);
          const buf = await page.screenshot({ animations: 'disabled', caret: 'hide' });
          const r = compare(name, buf);
          count++;
          console.log((r.ok ? 'OK  ' : 'BEDA') + ' ' + name + (r.note ? ' — ' + r.note : ''));
          if (!r.ok) failures.push(name);
        }
        const stale = fs.existsSync(BASE_DIR)
          ? fs.readdirSync(BASE_DIR).filter(function (f) {
              return f.startsWith(prefix + '-') && !expected.has(f);
            })
          : [];
        stale.forEach(function (f) {
          if (UPDATE) fs.unlinkSync(path.join(BASE_DIR, f));
          else failures.push(f + ' — halaman jadi lebih pendek (bingkai hilang)');
        });
      }
      if (errors.length) {
        failures.push(theme + '-' + vpName + ' error JS: ' + errors.join(' | '));
      }
      await context.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

if (failures.length) {
  console.error('\nTes screenshot GAGAL (' + failures.length + '):\n- ' + failures.join('\n- '));
  console.error('Lihat tests/visual/out/ untuk diff.');
  process.exit(1);
}
console.log('\nTes screenshot: ' + count + ' gambar ' + (UPDATE ? 'ditulis ke baseline.' : 'identik dengan baseline.'));
