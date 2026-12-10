/**
 * Dashboard layar pertama: status + daftar perlu tindakan.
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function assert(name, cond) {
  if (!cond) throw new Error('FAIL: ' + name);
  console.log('OK: ' + name);
}

function load() {
  const sandbox = {
    window: {},
    document: { getElementById: () => null, querySelector: () => null },
    console,
    CU: { role: 'HRD', cabangId: 'c-sumbawa' },
    approvals: [],
    absensi: {},
    tunjVarColumns: [{ id: 'v2', nama: 'Uang Makan' }],
    tunjVarBulan: {},
    escapeHtml: function (s) {
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    },
    fmt: function (n) {
      return 'Rp ' + String(Math.round(n || 0));
    },
  };
  sandbox.window = sandbox;
  const code = fs.readFileSync(path.join(ROOT, 'js/modules/sigaji-dash-brief.js'), 'utf8');
  vm.runInNewContext(code, sandbox, { filename: 'sigaji-dash-brief.js' });
  return sandbox;
}

const s = load();

const lineOpen = s.sigajiDashStatusLine({
  nama: 'Oktober 2026',
  bayar: '2099-12-31',
  snapshot_locked: false,
});
assert('status belum dikunci', /Oktober 2026/.test(lineOpen) && /belum dikunci/.test(lineOpen));
assert('status tidak pakai kata selesai', !/selesai/i.test(lineOpen));

const lineLock = s.sigajiDashStatusLine({
  nama: 'Oktober 2026',
  bayar: '2099-12-31',
  snapshot_locked: true,
});
assert('status terkunci', lineLock === 'Oktober 2026 · terkunci');

const p = { nama: 'Oktober 2026', bayar: '2099-12-01', snapshot_locked: false };
const list = [
  { nik: '1', nama: 'Ani', norek: '', gapok: 0 },
  { nik: '2', nama: 'Budi', norek: '123', gapok: 3000000 },
];

const items = s.sigajiCollectDashTindakan({
  p: p,
  list: list,
  branchHrd: true,
  pendingAp: 2,
  anomalies: [
    { code: 'no_tax_id', severity: 'high', nik: '1', nama: 'Ani' },
    { code: 'no_tax_id', severity: 'high', nik: '2', nama: 'Budi' },
  ],
  deadlines: [
    { cat: 'bpjs', label: 'Iuran BPJS', days: 2 },
    { cat: 'payroll', label: 'Bayar gaji — Oktober 2026', days: 3 },
  ],
});

const ids = items.map(function (x) {
  return x.id;
});
assert('ada rekening kosong', ids.indexOf('norek') >= 0);
assert('ada gapok 0', ids.indexOf('gapok') >= 0);
assert('ada cuti pending', ids.indexOf('cuti') >= 0);
assert('anomali NPWP digabung', items.some(function (x) {
  return x.id === 'anom-no_tax_id' && /2 karyawan/.test(x.text) && /NPWP/.test(x.text);
}));
const anomNpwp = items.filter(function (x) {
  return x.id === 'anom-no_tax_id';
})[0];
assert(
  'anomali menyimpan nama orang',
  anomNpwp &&
    anomNpwp.people &&
    anomNpwp.people.length === 2 &&
    anomNpwp.people[0].nama === 'Ani' &&
    anomNpwp.people[1].nama === 'Budi'
);
assert('ringkasan memuat nama', /Ani/.test(anomNpwp.text) && /Budi/.test(anomNpwp.text));
assert('HRD cabang tidak kebanjiran BPJS HQ', ids.indexOf('dl-0') < 0);
assert('deadline bayar gaji tetap muncul', items.some(function (x) {
  return /Bayar gaji/.test(x.text);
}));

const empty = s.sigajiCollectDashTindakan({
  p: p,
  list: [{ nik: '9', nama: 'Cici', norek: '99', gapok: 4000000 }],
  branchHrd: true,
  pendingAp: 0,
  anomalies: [],
  deadlines: [{ cat: 'bpjs', label: 'Iuran BPJS', days: 2 }],
});
assert('kosong jika beres', empty.length === 0);

const janItems = s.sigajiCollectDashTindakan({
  p: { nama: 'Januari 2026', start: '2025-12-26', bayar: '2026-01-25', snapshot_locked: false },
  list: [{ nik: '9', nama: 'Cici', norek: '99', gapok: 4000000 }],
  branchHrd: true,
  pendingAp: 0,
  anomalies: [],
  deadlines: [],
  perusahaan: {},
});
assert(
  'Januari: reminder update PTKP',
  janItems.some(function (x) {
    return x.id === 'ptkp-januari' && x.openPtkp;
  })
);
const janDone = s.sigajiCollectDashTindakan({
  p: { nama: 'Januari 2026', start: '2025-12-26', bayar: '2026-01-25', snapshot_locked: false },
  list: [{ nik: '9', nama: 'Cici', norek: '99', gapok: 4000000 }],
  branchHrd: true,
  pendingAp: 0,
  anomalies: [],
  deadlines: [],
  perusahaan: { ptkpJanuariTahun: '2026' },
});
assert(
  'setelah ditinjau reminder PTKP hilang',
  !janDone.some(function (x) {
    return x.id === 'ptkp-januari';
  })
);

const tutup = s.sigajiCollectTutupBulan({
  p: {
    nama: 'Oktober 2026',
    start: '2026-10-01',
    end: '2026-10-31',
    bayar: '2026-10-31',
    snapshot_locked: false,
  },
  list: [
    { nik: '1', nama: 'Ani', norek: '', masuk: '2026-10-05' },
    { nik: '2', nama: 'Budi', norek: '123', tgl_berhenti: '2026-10-20' },
  ],
  perusahaan: {},
  slipMeta: { offline: true },
});
const tutupIds = tutup.map(function (x) {
  return x.id;
});
assert('tutup bulan: belum kunci', tutupIds.indexOf('tutup-kunci') >= 0 && !tutup.filter(function (x) { return x.id === 'tutup-kunci'; })[0].ok);
assert('tutup bulan: norek', tutup.some(function (x) { return x.id === 'tutup-norek' && /Ani/.test(x.text); }));
assert('tutup bulan: masuk', tutup.some(function (x) { return x.id === 'tutup-masuk' && /Ani/.test(x.text); }));
assert('tutup bulan: resign', tutup.some(function (x) { return x.id === 'tutup-resign' && /Budi/.test(x.text); }));
assert('tutup bulan: BPJS belum file', tutup.some(function (x) { return x.id === 'tutup-bpjs' && !x.ok; }));
assert('tutup bulan satu layar', tutup.length >= 5);

const tutupTg = s.sigajiCollectTutupBulan({
  p: { nama: 'Oktober 2026', start: '2026-10-01', end: '2026-10-31', bayar: '2026-10-31' },
  list: [
    { nik: '1', nama: 'Ani' },
    { nik: '2', nama: 'Budi' },
  ],
  perusahaan: {},
  slipMeta: {
    tg: { linked: new Set(['1', '2']), sentMap: { '1': { gaji: '2026-10-25T00:00:00Z' } } },
    email: { sentMap: {} },
  },
});
const barisTg = tutupTg.filter(function (x) { return x.id === 'tutup-slip-tg'; })[0];
assert('satu terkirim, satu tertaut belum tercatat', barisTg && !barisTg.ok && /1 tertaut/.test(barisTg.text) && !/gagal/.test(barisTg.text));
assert('slip Telegram menyimpan jumlah belum', barisTg.count === 1);
const barisEm = tutupTg.filter(function (x) { return x.id === 'tutup-slip-em'; })[0];
assert('slip email menyimpan jumlah belum', barisEm && barisEm.count === 2);

const mobItems = s.sigajiCollectDashTindakan({
  p: p,
  list: [{ nik: '9', nama: 'Cici', norek: '99', gapok: 4000000 }],
  branchHrd: true,
  pendingAp: 0,
  anomalies: [],
  deadlines: [],
  mobReview: 3,
});
const mobRow = mobItems.filter(function (x) { return x.id === 'mob-review'; })[0];
assert('absen mobile review masuk perlu tindakan', mobRow && mobRow.count === 3 && mobRow.abpanel === 'abt-lokasi');

function loadHrdUx() {
  const sb = {
    console,
    document: {
      readyState: 'loading',
      addEventListener: function () {},
      getElementById: () => null,
      querySelectorAll: () => [],
    },
    localStorage: { getItem: () => null, setItem: () => {} },
    sigajiCatchWarn: function () {},
    escapeHtml: s.escapeHtml,
  };
  sb.window = sb;
  const code = fs.readFileSync(path.join(ROOT, 'js/modules/sigaji-hrd-ux.js'), 'utf8');
  vm.runInNewContext(code, sb, { filename: 'sigaji-hrd-ux.js' });
  return sb;
}
const ux = loadHrdUx();
const chips = ux.sigajiPeriodTodoChips(
  items.concat(tutupTg, tutup, mobItems).concat([{ id: 'anom-pph_zero', people: [{ nik: '3' }] }])
);
const chipIds = chips.map(function (c) { return c.id; });
assert('strip: anomali digabung di depan', chips[0].label === 'anomali gaji' && chips[0].n === 3);
assert('strip: absen mobile review', chipIds.indexOf('mob-review') >= 0);
assert('strip: paling banyak 4 chip', chips.length <= 4);
assert('strip: tanpa data kosong', ux.sigajiPeriodTodoChips([]).length === 0);
assert(
  'strip: slip memuat status tidak jadi chip',
  ux.sigajiPeriodTodoChips([{ id: 'tutup-slip-tg', ok: false, pending: true }]).length === 0
);

console.log('dash-brief.test.mjs: all passed');
