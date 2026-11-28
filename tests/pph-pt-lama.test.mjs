/**
 * Pegawai masuk tengah tahun: saldo PPh PT lama + bulan kerja pajak.
 */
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

console.log('pph-pt-lama.test.mjs: all passed');
