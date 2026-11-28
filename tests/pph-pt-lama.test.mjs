/**
 * Pegawai masuk tengah tahun: saldo PPh PT lama + bulan kerja pajak.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadPayrollCore } from './lib/payroll-harness.mjs';

function assertEq(name, actual, expected) {
  if (actual !== expected) {
    throw new Error('FAIL: ' + name + ' — dapat ' + JSON.stringify(actual) + ', harus ' + JSON.stringify(expected));
  }
  console.log('OK: ' + name);
}
function assert(name, cond) {
  if (!cond) throw new Error('FAIL: ' + name);
  console.log('OK: ' + name);
}

const px = loadPayrollCore({
  periodes: [
    {
      id: 1, nama: 'Desember 2026', start: '2026-12-01', end: '2026-12-31',
      bayar: '2026-12-25', status: 'aktif', tipe_periode: 'desember',
    },
  ],
});
const k = {
  nik: 'K-MAR',
  nama: 'Sari',
  masuk: '2026-03-10',
  ptkp: 'TK0',
  tipe_kerja: 'tetap',
  gapok: 8_000_000,
};

assert('masuk Maret tanpa saldo: perlu isi', px.sigajiKarPerluSaldoPphLama(k, 2026) === true);
assertEq('bulan kerja tanpa saldo = Mar–Des', px.bulanKerjaPajakTahun(k, 2026, '2026-12-31'), 10);

px.setPphYtdAwal(k, 2026, 16_000_000, 400_000, 2, 500_000);
assert('setelah isi saldo: tidak perlu warning', px.sigajiKarPerluSaldoPphLama(k, 2026) === false);
assertEq('bulan kerja + Jan–Feb PT lama = 12', px.bulanKerjaPajakTahun(k, 2026, '2026-12-31'), 12);
assertEq('tanpa sumber: tetap dihitung PT lama', px.getPphYtdAwal(k, 2026).sumber, '');

{
  const feb = { nik: 'K-FEB', nama: 'Ani', masuk: '2026-02-01', ptkp: 'TK0', tipe_kerja: 'tetap', gapok: 8_000_000 };
  px.setPphYtdAwal(feb, 2026, 8_000_000, 200_000, 4, 0, false, 'manual');
  assertEq('Feb + payroll manual: bulan kerja Feb–Des = 11', px.bulanKerjaPajakTahun(feb, 2026, '2026-12-31'), 11);
  const feb2 = { nik: 'K-FEB2', nama: 'Rina', masuk: '2026-02-01', ptkp: 'TK0', tipe_kerja: 'tetap', gapok: 8_000_000 };
  px.setPphYtdAwal(feb2, 2026, 8_000_000, 200_000, 4, 0, false, 'pt_lama');
  assertEq('Feb + PT lama sd=4: extra Jan = 12', px.bulanKerjaPajakTahun(feb2, 2026, '2026-12-31'), 12);
  const feb3 = { nik: 'K-FEB3', nama: 'Dewi', masuk: '2026-02-01', ptkp: 'TK0', tipe_kerja: 'tetap', gapok: 8_000_000 };
  px.setPphYtdAwal(feb3, 2026, 8_000_000, 200_000, 4);
  assertEq('Feb tanpa sumber: tetap extra (data lama)', px.bulanKerjaPajakTahun(feb3, 2026, '2026-12-31'), 12);
  assertEq('normalize payroll manual', px.normalizePphYtdSumber('Payroll manual'), 'manual');
  assertEq('normalize PT lama', px.normalizePphYtdSumber('PT lama'), 'pt_lama');
}

const ytd = px.getBrutoYTD(k, 'Desember 2026');
assertEq('YTD bruto mulai dari saldo PT lama', ytd.totalBruto, 16_000_000);
assertEq('YTD PPh mulai dari saldo PT lama', ytd.totalPPh, 400_000);

px.setPphYtdAwal(k, 2026, 0, 0, 0, 0, true);
assert('centang tidak ada PT lain: warning hilang', px.sigajiKarPerluSaldoPphLama(k, 2026) === false);
assertEq('bulan kerja tetap dari tanggal masuk', px.bulanKerjaPajakTahun(k, 2026, '2026-12-31'), 10);

const tt = { nik: 'NT1', masuk: '2026-03-01', tipe_kerja: 'tidak_tetap' };
assert('tidak tetap tidak wajib saldo', px.sigajiKarPerluSaldoPphLama(tt, 2026) === false);

const jan = { nik: 'K-JAN', masuk: '2026-01-05', tipe_kerja: 'tetap' };
assert('masuk Januari tidak wajib saldo', px.sigajiKarPerluSaldoPphLama(jan, 2026) === false);

px.setPphYtdAwal(k, 2026, 0, 0, 5, 0);
assert('sd_bulan kosong tidak tersimpan tanpa bruto/PPh', !k.pph_ytd_awal || !k.pph_ytd_awal['2026']);

{
  const px2 = loadPayrollCore({
    periodes: [
      { id: 1, nama: 'Februari 2026', start: '2026-02-01', end: '2026-02-28', bayar: '2026-02-25', status: 'tutup' },
      { id: 2, nama: 'Maret 2026', start: '2026-03-01', end: '2026-03-31', bayar: '2026-03-25', status: 'tutup' },
      { id: 3, nama: 'Desember 2026', start: '2026-12-01', end: '2026-12-31', bayar: '2026-12-25', status: 'aktif' },
    ],
  });
  const pindah = {
    nik: 'K-PINDAH', nama: 'Budi', masuk: '2026-03-10', ptkp: 'TK0', tipe_kerja: 'tetap',
    gapok: 15_000_000, tunjangan: [], potongan: [], natura: [],
    bpjs_aktif: {
      'kes-prs': false, 'kes-kar': false, 'jht-prs': false, 'jht-kar': false,
      'jp-prs': false, 'jp-kar': false, 'jkk-prs': false, 'jkm-prs': false,
    },
  };
  px2.setPphYtdAwal(pindah, 2026, 50_000_000, 1_150_000, 3, 0);
  assert('Feb sebelum masuk: tumpang saldo', px2.periodeTumpangSaldoMigrasi(pindah, px2.periodes[0]));
  assert('Maret bulan masuk: gaji SiGaji tetap dihitung', !px2.periodeTumpangSaldoMigrasi(pindah, px2.periodes[1]));
  const gMar = px2.hitungGaji(pindah, 'Maret 2026', { skipResolve: true });
  const ytdPindah = px2.getBrutoYTD(pindah, 'Desember 2026');
  assertEq('YTD pindahan = bukti potong + Maret SiGaji', ytdPindah.totalBruto, 50_000_000 + gMar.grossPPh);
  assertEq('YTD PPh pindahan = bukti potong + Maret SiGaji', ytdPindah.totalPPh, 1_150_000 + gMar.pph);
}

{
  const px3 = loadPayrollCore({
    periodes: [
      { id: 1, nama: 'Februari 2026', start: '2026-02-01', end: '2026-02-28', bayar: '2026-02-25', status: 'tutup' },
      { id: 2, nama: 'Maret 2026', start: '2026-03-01', end: '2026-03-31', bayar: '2026-03-25', status: 'tutup' },
      { id: 3, nama: 'April 2026', start: '2026-04-01', end: '2026-04-30', bayar: '2026-04-25', status: 'tutup' },
      { id: 4, nama: 'Mei 2026', start: '2026-05-01', end: '2026-05-31', bayar: '2026-05-25', status: 'tutup' },
      { id: 5, nama: 'Desember 2026', start: '2026-12-01', end: '2026-12-31', bayar: '2026-12-25', status: 'aktif' },
    ],
  });
  const ani = {
    nik: 'K-MAN', nama: 'Ani', masuk: '2026-02-01', ptkp: 'TK0', tipe_kerja: 'tetap',
    gapok: 12_000_000, tunjangan: [], potongan: [], natura: [],
    bpjs_aktif: {
      'kes-prs': false, 'kes-kar': false, 'jht-prs': false, 'jht-kar': false,
      'jp-prs': false, 'jp-kar': false, 'jkk-prs': false, 'jkm-prs': false,
    },
  };
  px3.setPphYtdAwal(ani, 2026, 36_000_000, 900_000, 4, 0, false, 'manual');
  assert('manual Feb tumpang', px3.periodeTumpangSaldoMigrasi(ani, px3.periodes[0]));
  assert('manual Mar tumpang', px3.periodeTumpangSaldoMigrasi(ani, px3.periodes[1]));
  assert('manual Apr tumpang', px3.periodeTumpangSaldoMigrasi(ani, px3.periodes[2]));
  assert('manual Mei tidak tumpang', !px3.periodeTumpangSaldoMigrasi(ani, px3.periodes[3]));
  const gMei = px3.hitungGaji(ani, 'Mei 2026', { skipResolve: true });
  const ytdMan = px3.getBrutoYTD(ani, 'Desember 2026');
  assertEq('YTD manual tidak dobel Feb–Apr', ytdMan.totalBruto, 36_000_000 + gMei.grossPPh);
  assertEq('YTD PPh manual tidak dobel Feb–Apr', ytdMan.totalPPh, 900_000 + gMei.pph);
}

const hintSrc = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'js/modules/app-migrasi-pph.js'), 'utf8');
assert('petunjuk overlap bulan masuk', hintSrc.indexOf('juga dibayar di sini, keduanya tetap dihitung') >= 0);
assert('petunjuk sumber payroll manual', hintSrc.indexOf('Payroll manual perusahaan ini') >= 0);
assert('Migrasi menandai sumber kosong', hintSrc.indexOf('sumber belum dipilih') >= 0);

console.log('pph-pt-lama.test.mjs: all passed');
