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

const tpl = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.template.html'), 'utf8');
assert('kartu rekap di Proses Gaji', tpl.indexOf('id="pg-rekap-bayar"') >= 0);
assert('tombol excel rekap bayar', tpl.indexOf('exportExcelRekapBayar') >= 0);
const tv = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'js/modules/app-hr-tunjvar.js'), 'utf8');
assert('tombol tambah prinsipal', tv.indexOf('addPrinsipalBonusColumn') >= 0);

console.log('rekap-bayar-bonus.test.mjs: all passed');
