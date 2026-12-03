/**
 * Lantai BPJS Kesehatan = UMK cabang. JHT/JP tidak naik ke UMK.
 * Plafon atas Kesehatan Rp12jt tetap.
 */
import { loadPayrollCore } from './lib/payroll-harness.mjs';

function assertEq(name, actual, expected) {
  if (actual !== expected) {
    throw new Error('FAIL: ' + name + ' — dapat ' + JSON.stringify(actual) + ', harus ' + JSON.stringify(expected));
  }
  console.log('OK: ' + name);
}

const aktif = {
  'kes-prs': true, 'kes-kar': true, 'jht-prs': true, 'jht-kar': true,
  'jp-prs': true, 'jp-kar': true, 'jkk-prs': true, 'jkm-prs': true,
};

const px = loadPayrollCore();
px.sigajiKarCabangId = function (k) {
  return (k && k.cabangId) || 'utama';
};
px.sigajiCabangUmk = function (id, year) {
  if (id !== 'sumbawa') return 0;
  var y = parseInt(year, 10);
  if (y === 2025) return 5_000_000;
  return 5_400_000;
};

const bawah = {
  nik: 'K1', cabangId: 'sumbawa', gapok: 4_000_000, bpjs_aktif: aktif,
};
const diBawah = px.calcBPJS(bawah, 4_000_000, 0, '2026-10-25');
assertEq('Kesehatan karyawan dari UMK', diBawah.kes_kar, 54_000);
assertEq('Kesehatan perusahaan dari UMK', diBawah.kes_prs, 216_000);
assertEq('JHT tidak naik ke UMK', diBawah.jht_kar, 80_000);
assertEq('JP tidak naik ke UMK', diBawah.jp_kar, 40_000);

const atas = {
  nik: 'K2', cabangId: 'sumbawa', gapok: 15_000_000, bpjs_aktif: aktif,
};
const diAtas = px.calcBPJS(atas, 15_000_000, 0, '2026-10-25');
assertEq('Kesehatan tetap plafon 12jt', diAtas.kes_kar, 120_000);
assertEq('JHT tanpa plafon dari 15jt', diAtas.jht_kar, 300_000);

const tanpa = {
  nik: 'K3', cabangId: 'utama', gapok: 4_000_000, bpjs_aktif: aktif,
};
const kosong = px.calcBPJS(tanpa, 4_000_000, 0, '2026-10-25');
assertEq('UMK kosong: Kesehatan dari gaji', kosong.kes_kar, 40_000);

px.karyawan = [{
  nik: 'K4', nama: 'Dina', masuk: '2026-10-10', ptkp: 'TK0', tipe_kerja: 'tetap',
  gapok: 4_000_000, cabangId: 'sumbawa', tunjangan: [], potongan: [], natura: [],
  bpjs_aktif: aktif,
}];
px.prorata = { K4: { 'Maret 2026': { enabled: true, hk: 30, hh: 15 } } };
px.periodes[0].nama = 'Maret 2026';
const g = px.hitungGaji(px.karyawan[0], 'Maret 2026', { skipResolve: true });
assertEq('gaji yang dibayar diprorata', g.gapokEff, 2_000_000);
assertEq('BPJS Kesehatan prorata tetap dari UMK', g.bpjs.kes_kar, 54_000);
assertEq('JHT prorata tetap dari gaji penuh', g.bpjs.jht_kar, 80_000);
assertEq('file TK prorata = gaji penuh, bukan yang dibayar', g.bpjsUpahTk, 4_000_000);
assertEq('file Kesehatan prorata = UMK', g.bpjsUpahKes, 5_400_000);

const th2025 = px.calcBPJS(bawah, 4_000_000, 0, '2025-12-20');
assertEq('Desember 2025 Kesehatan dari UMK tahun itu', th2025.kes_kar, 50_000);
assertEq('Desember 2025 JHT dari gaji', th2025.jht_kar, 80_000);

px.perusahaan.bpjs_kes_tanpa_lantai_umk = true;
const bebas = px.calcBPJS(bawah, 4_000_000, 0, '2026-10-25');
assertEq('penangguhan: Kesehatan dari gaji', bebas.kes_kar, 40_000);
assertEq('penangguhan: JHT tidak berubah', bebas.jht_kar, 80_000);
px.perusahaan.bpjs_kes_tanpa_lantai_umk = false;

const prorTunj = {
  nik: 'K5', nama: 'Eko', masuk: '2020-01-01', ptkp: 'TK0', tipe_kerja: 'tetap',
  gapok: 6_000_000, cabangId: 'sumbawa',
  tunjangan: [{ nama: 'Tetap', nilai: 2_000_000, tipe: 'tetap' }],
  potongan: [], natura: [], bpjs_aktif: aktif,
};
px.prorata = { K5: { 'Maret 2026': { enabled: true, hk: 22, hh: 11 } } };
const gp = px.hitungGaji(prorTunj, 'Maret 2026', { skipResolve: true });
assertEq('gaji dibayar diprorata', gp.gapokEff, 3_000_000);
assertEq('iuran JHT dari pokok dan tunjangan penuh', gp.bpjs.jht_kar, 160_000);
assertEq('upah SIPP delapan juta', gp.bpjsUpahTk, 8_000_000);
assertEq('upah e-Dabu delapan juta', gp.bpjsUpahKes, 8_000_000);

const resign = {
  nik: 'K6', nama: 'Ria', masuk: '2020-01-01', ptkp: 'TK0', tipe_kerja: 'tetap',
  gapok: 4_000_000, cabangId: 'sumbawa',
  tgl_berhenti: '2026-03-01', phk: { alasan: 'resign' },
  tunjangan: [{ nama: 'Tetap', nilai: 2_000_000, tipe: 'tetap' }],
  potongan: [], natura: [], bpjs_aktif: aktif,
};
const gr = px.hitungGaji(resign, 'Maret 2026', { skipResolve: true });
assertEq('bulan berhenti: upah TK tanpa tunjangan', gr.bpjsUpahTk, 4_000_000);
assertEq('bulan berhenti: e-Dabu naik ke UMK', gr.bpjsUpahKes, 5_400_000);
assertEq('bulan berhenti: JHT dari gaji pokok', gr.bpjs.jht_kar, 80_000);

console.log('bpjs-kes-umk.test.mjs: all passed');
