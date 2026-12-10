/**
 * Lembur hanya tanggal di periode aktif; hari Minggu/libur pakai tarif 2× (PP 35/2021).
 * Gapok uji Rp5.190.000 → upah/jam = 5.190.000 / 173 = 30.000.
 */
import { loadPayrollCore } from './lib/payroll-harness.mjs';

function assertEq(name, actual, expected) {
  if (actual !== expected) {
    throw new Error('FAIL: ' + name + ' — dapat ' + actual + ', harus ' + expected);
  }
  console.log('OK: ' + name);
}

const pMaret = {
  id: 1,
  nama: 'Maret 2026',
  start: '2026-03-01',
  end: '2026-03-31',
  bayar: '2026-03-31',
  status: 'aktif',
};

const k = {
  nik: 'LB-01',
  nama: 'Uji Lembur',
  gapok: 5_190_000,
  ptkp: 'TK0',
  masuk: '2020-01-01',
  tunjangan: [],
  potongan: [],
  natura: [],
  bpjs_aktif: {},
};

function hitungLb(entries) {
  const px = loadPayrollCore({
    perusahaan: { hariKerja: 6 },
    periodes: [pMaret],
    karyawan: [k],
    lembur: { 'LB-01': entries },
    hariLibur: [],
  });
  return px.hitungGaji(k, pMaret.nama).lb;
}

assertEq('upah per jam 5190000/173', Math.round(5_190_000 / 173), 30_000);
assertEq('Selasa 2 jam = 105.000', hitungLb([{ tanggal: '2026-03-03', jam: 2 }]), 105_000);
assertEq(
  'entri Februari tidak dibayar di Maret',
  hitungLb([
    { tanggal: '2026-03-03', jam: 2 },
    { tanggal: '2026-02-10', jam: 2 },
  ]),
  105_000
);
assertEq('Minggu 2 jam = 120.000', hitungLb([{ tanggal: '2026-03-01', jam: 2 }]), 120_000);
assertEq('tanpa tanggal tidak dibayar', hitungLb([{ tanggal: '', jam: 2 }]), 0);

const pxLibur = loadPayrollCore({
  perusahaan: { hariKerja: 6 },
  periodes: [pMaret],
  karyawan: [k],
  hariLibur: [{ tgl: '2026-03-10', nama: 'Libur uji', tipe: 'nasional' }],
  lembur: { 'LB-01': [{ tanggal: '2026-03-10', jam: 2 }] },
});
assertEq('libur nasional Selasa 2 jam = 120.000', pxLibur.hitungGaji(k, pMaret.nama).lb, 120_000);
assertEq('1,5 jam hari kerja = 75.000', hitungLb([{ tanggal: '2026-03-03', jam: 1.5 }]), 75_000);
assertEq('0,5 jam hari kerja = 22.500', hitungLb([{ tanggal: '2026-03-03', jam: 0.5 }]), 22_500);
const pxJam = loadPayrollCore({ perusahaan: { hariKerja: 6 }, karyawan: [k], lembur: {} });
assertEq(
  '5 jam sehari memicu peringatan, tidak mengubah tarif',
  pxJam.peringatanLemburPasal116([{ tanggal: '2026-03-03', jam: 5 }]).length > 0,
  true
);
assertEq('5 jam tetap dihitung', hitungLb([{ tanggal: '2026-03-03', jam: 5 }]), 285_000);
assertEq(
  '8 jam hari Minggu tidak memicu batas 4 jam',
  pxJam.peringatanLemburPasal116([{ tanggal: '2026-03-01', jam: 8 }]).length,
  0
);
const campur = pxJam.peringatanLemburPasal116([
  { tanggal: '2026-03-01', jam: 8 },
  { tanggal: '2026-03-02', jam: 4 },
  { tanggal: '2026-03-03', jam: 4 },
  { tanggal: '2026-03-04', jam: 4 },
  { tanggal: '2026-03-05', jam: 4 },
  { tanggal: '2026-03-06', jam: 4 },
]);
assertEq(
  'hari Minggu tidak disebut di peringatan harian',
  campur.some((m) => String(m).indexOf('2026-03-01') >= 0),
  false
);
assertEq(
  '20 jam hari kerja memicu batas 18 jam seminggu',
  campur.some((m) => String(m).indexOf('18 jam') >= 0),
  true
);

console.log('\nLembur periode: semua tes lulus.');
