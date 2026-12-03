/**
 * UMK cabang per tahun. Angka tunggal lama tetap dipakai semua tahun
 * sampai satu tahun diubah. Tahun yang lebih baru tidak mengalir ke belakang.
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const now = new Date().getFullYear();

function assertEq(name, actual, expected) {
  if (actual !== expected) {
    throw new Error('FAIL: ' + name + ' — dapat ' + JSON.stringify(actual) + ', harus ' + JSON.stringify(expected));
  }
  console.log('OK: ' + name);
}

const sandbox = {
  window: {},
  document: {
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
  },
  console,
  Date,
  Math,
  Object,
  Array,
  String,
  Number,
  parseInt,
  parseFloat,
  isNaN,
  JSON,
  cabang: [
    { id: 'sumbawa', nama: 'Sumbawa', umk: 5_400_000, aktif: true },
    { id: 'utama', nama: 'Pusat', aktif: true },
  ],
  karyawan: [],
  periodes: [],
  perusahaan: { umk: { 2024: 4_800_000, 2026: 5_000_000, 2027: 5_200_000 } },
  tenantLicense: { multiBranchEnabled: true, maxBranches: 5 },
  toast() {},
  saveAll() {},
  escapeHtml(s) {
    return String(s);
  },
  fmt(n) {
    return String(n);
  },
  sigajiCatchWarn() {},
  sigajiDataAction() {
    return '';
  },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/modules/sigaji-cabang.js'), 'utf8'), sandbox, {
  filename: 'sigaji-cabang.js',
});

const umk = sandbox.sigajiCabangUmk;
const setUmk = sandbox.sigajiCabangSetUmk;
function cab(id) {
  return sandbox.sigajiCabangById(id);
}

assertEq('angka tunggal dipakai tahun lalu', umk('sumbawa', 2025), 5_400_000);
assertEq('angka tunggal dipakai tahun ini', umk('sumbawa', now), 5_400_000);
setUmk(cab('sumbawa'), now, 5_400_000);
assertEq('menyimpan nilai yang sama tidak memecah angka', typeof cab('sumbawa').umk, 'number');

setUmk(cab('sumbawa'), now + 1, 6_000_000);
assertEq('tahun baru tersimpan', umk('sumbawa', now + 1), 6_000_000);
assertEq('tahun berjalan tidak ketimpa', umk('sumbawa', now), 5_400_000);
assertEq('tahun lalu tetap angka lama', umk('sumbawa', 2025), 5_400_000);
assertEq('tahun depan yang belum diisi mengikuti tahun terakhir', umk('sumbawa', now + 2), 6_000_000);

setUmk(cab('sumbawa'), 2025, 5_000_000);
assertEq('2025 diisi sendiri', umk('sumbawa', 2025), 5_000_000);
assertEq('2026 tidak ikut 2025', umk('sumbawa', now), 5_400_000);
assertEq('tahun depan tidak ikut ke 2025', umk('sumbawa', now + 1), 6_000_000);

assertEq('cabang tanpa UMK memakai perusahaan tahun itu', umk('utama', 2026), 5_000_000);
assertEq('2025 perusahaan kosong, pakai 2024', umk('utama', 2025), 4_800_000);
assertEq('2026 tidak memakai UMK 2027', umk('utama', 2026), 5_000_000);
assertEq('2027 perusahaan terisi', umk('utama', 2027), 5_200_000);

console.log('cabang-umk-tahun.test.mjs: all passed');
