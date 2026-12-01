/**
 * Rekap transfer vs petty cash, dan bonus pecah per prinsipal di hitung gaji / slip.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { loadPayrollCore } from './lib/payroll-harness.mjs';

function assert(name, cond) {
  if (!cond) throw new Error('FAIL: ' + name);
  console.log('OK: ' + name);
}
function assertEq(name, actual, expected) {
  if (actual !== expected) {
    throw new Error('FAIL: ' + name + ' — dapat ' + JSON.stringify(actual) + ', harus ' + JSON.stringify(expected));
  }
  console.log('OK: ' + name);
}

const bpjsOff = {
  'kes-prs': false, 'kes-kar': false, 'jht-prs': false, 'jht-kar': false,
  'jp-prs': false, 'jp-kar': false, 'jkk-prs': false, 'jkm-prs': false,
};

const px = loadPayrollCore({
  tunjVarColumns: [
    { id: 'v1', nama: 'Bonus' },
    { id: 'bp_acme', nama: 'Acme' },
    { id: 'bp_beta', nama: 'Beta' },
  ],
  tunjVarBulan: {
    'Maret 2026': {
      K1: { v1: 1_000_000, bp_acme: 600_000, bp_beta: 400_000 },
      K2: { v1: 250_000 },
      K3: { v1: 999_000, bp_acme: 100_000, bp_beta: 200_000 },
    },
  },
});

assert('bp_ adalah kolom prinsipal', px.isTunjVarBonusPrinsipalCol({ id: 'bp_acme', nama: 'Acme' }));
assertEq('label slip prinsipal', px.labelTunjVarKolom({ id: 'bp_acme', nama: 'Acme' }), 'Bonus — Acme');

const itemsPecah = px.getTunjVariabelForHitung('K1', 'Maret 2026');
assert('pecah: tidak pakai kolom Bonus gabungan', itemsPecah.every(function (t) { return t.nama !== 'Bonus'; }));
assert('pecah: ada Bonus — Acme', itemsPecah.some(function (t) { return t.nama === 'Bonus — Acme' && t.nilai === 600_000; }));
assert('pecah: ada Bonus — Beta', itemsPecah.some(function (t) { return t.nama === 'Bonus — Beta' && t.nilai === 400_000; }));

const itemsLump = px.getTunjVariabelForHitung('K2', 'Maret 2026');
assert('tanpa prinsipal: kolom Bonus tetap', itemsLump.some(function (t) { return t.nama === 'Bonus' && t.nilai === 250_000; }));

assertEq('total bonus otomatis A+B', px.sumTunjVarBonusPrinsipal(
  { v1: 999_000, bp_acme: 100_000, bp_beta: 200_000 },
  px.tunjVarColumns
), 300_000);
const itemsAuto = px.getTunjVariabelForHitung('K3', 'Maret 2026');
assertEq('hitung = jumlah prinsipal, bukan kolom Bonus', itemsAuto.reduce(function (s, t) { return s + t.nilai; }, 0), 300_000);
assert('auto: tidak pakai Bonus gabungan', itemsAuto.every(function (t) { return t.nama !== 'Bonus'; }));

const sisaLama = { v1: 1_500_000, bp_acme: 0, bp_beta: 0 };
assertEq('tanpa prinsipal: Bonus lama tidak dihapus', px.tunjVarKosongkanBonusLumpJikaPrinsipal(sisaLama, px.tunjVarColumns).length, 0);
assertEq('tanpa prinsipal: nilai Bonus tetap', sisaLama.v1, 1_500_000);
sisaLama.bp_acme = 600_000;
const hapus = px.tunjVarKosongkanBonusLumpJikaPrinsipal(sisaLama, px.tunjVarColumns);
assert('prinsipal pertama: kolom Bonus dikosongkan', hapus.indexOf('v1') >= 0);
assertEq('Bonus lama jadi 0', sisaLama.v1, 0);
sisaLama.bp_acme = 0;
px.tunjVarBulan['Maret 2026'].K4 = sisaLama;
const setelahHapus = px.getTunjVariabelForHitung('K4', 'Maret 2026');
assert('setelah prinsipal nol: Bonus 1,5jt tidak hidup lagi', setelahHapus.every(function (t) { return t.nilai !== 1_500_000; }));

const bank = {
  nik: 'K-BANK', nama: 'Ani', masuk: '2020-01-01', ptkp: 'TK0', tipe_kerja: 'tetap',
  gapok: 5_000_000, norek: '1234567890', bank: 'BCA',
  tunjangan: [], potongan: [], natura: [], bpjs_aktif: bpjsOff,
};
const cash = {
  nik: 'K-CASH', nama: 'Budi', masuk: '2020-01-01', ptkp: 'TK0', tipe_kerja: 'tetap',
  gapok: 4_000_000, norek: '', bank: '',
  tunjangan: [], potongan: [], natura: [], bpjs_aktif: bpjsOff,
};
px.karyawan = [bank, cash];
assert('Ani punya norek', px.karyawanPunyaNorek(bank) === true);
assert('Budi tanpa norek', px.karyawanPunyaNorek(cash) === false);

const gAni = px.hitungGaji(bank, 'Maret 2026', { skipResolve: true });
const gBudi = px.hitungGaji(cash, 'Maret 2026', { skipResolve: true });
const rec = px.rekapBayarPeriode(px.periodes[0], { 'K-BANK': gAni, 'K-CASH': gBudi });
assertEq('1 orang transfer', rec.transfer.length, 1);
assertEq('1 orang tunai', rec.tunai.length, 1);
assertEq('nama transfer', rec.transfer[0].nama, 'Ani');
assertEq('nama tunai', rec.tunai[0].nama, 'Budi');
assertEq('total transfer = THP Ani', rec.totalTransfer, Math.round(gAni.neto));
assertEq('total tunai = THP Budi', rec.totalTunai, Math.round(gBudi.neto));
assert('tanpa THR periode: adaThr false', rec.adaThr === false);

px.periodes[0].thr_aktif = true;
px.periodes[0].thr_bayar = '2026-03-10';
const gAniThr = px.hitungGaji(bank, 'Maret 2026', { skipResolve: true });
const gBudiThr = px.hitungGaji(cash, 'Maret 2026', { skipResolve: true });
assert('THR Ani full > 0', gAniThr.thrBruto > 0);
assert('PPh gaji+THR > PPh tanpa THR', gAniThr.pph > gAni.pph);
const recThr = px.rekapBayarPeriode(px.periodes[0], { 'K-BANK': gAniThr, 'K-CASH': gBudiThr });
assert('periode THR: adaThr', recThr.adaThr === true);
assertEq('THR transfer = bruto Ani (full, tanpa potong PPh di THR)', recThr.totalThrTransfer, Math.round(gAniThr.thrBruto));
assertEq('THR tunai = bruto Budi', recThr.totalThrTunai, Math.round(gBudiThr.thrBruto));
assertEq('THP transfer tetap neto (PPh THR sudah di gaji)', recThr.totalTransfer, Math.round(gAniThr.neto));

const tpl = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.template.html'), 'utf8');
assert('kartu rekap di Proses Gaji', tpl.indexOf('id="pg-rekap-bayar"') >= 0);
assert('tombol excel rekap bayar', tpl.indexOf('exportExcelRekapBayar') >= 0);
const tv = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'js/modules/app-hr-tunjvar.js'), 'utf8');
assert('tombol tambah prinsipal', tv.indexOf('addPrinsipalBonusColumn') >= 0);
const lap = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'js/modules/app-reports.js'), 'utf8');
assert('format ringkasan Excel baris Transfer', lap.indexOf('xlsxSetNumFmtRange(wsR,2,adaThr?8:6,adaThr?10:8') >= 0);
assert('format kolom THR ringkasan', lap.indexOf('xlsxSetNumFmtRange(wsR,3,8,10') >= 0);
assert('format kolom dana ringkasan', lap.indexOf('xlsxSetNumFmtRange(wsR,4,8,10') >= 0);

console.log('rekap-bayar-bonus.test.mjs: all passed');
