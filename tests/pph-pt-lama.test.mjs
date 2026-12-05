/**
 * Pegawai masuk tengah tahun: saldo PPh PT lama + bulan kerja pajak.
 */
import fs from 'fs';
import path from 'path';
import vm from 'vm';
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

const tplPph = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'index.template.html'), 'utf8');
assert('pertanyaan A1 di profil', tplPph.indexOf('Ada bukti potong A1 dari perusahaan lama') >= 0);
assert('pilihan nanti saja', tplPph.indexOf('Nanti saja, bukti potong belum sampai') >= 0);
assert('pilihan belum kerja di perusahaan lain', tplPph.indexOf('Belum kerja di perusahaan lain tahun ini') >= 0);
assert('pilihan A1 bukan kotak isian penuh', tplPph.indexOf('class="fg ff" id="sp-pph-lama-tanya"') < 0);
const cssPph = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'css/styles.css'), 'utf8');
assert('radio A1 tetap kecil', cssPph.indexOf('#sp-pph-lama-tanya input') >= 0 && /#sp-pph-lama-tanya input\{[^}]*width:16px/.test(cssPph));

{
  function cls() {
    const set = new Set();
    return {
      add(c) { set.add(c); },
      remove(c) { set.delete(c); },
      contains(c) { return set.has(c); },
      toggle(c, on) {
        if (on) set.add(c);
        else set.delete(c);
      },
    };
  }
  function el(value) {
    return { value: value || '', checked: false, dataset: {}, textContent: '', classList: cls(), querySelectorAll: () => [] };
  }
  const ids = {
    'sp-pph-lama-wrap': el(),
    'sp-pph-lama-tanya': el(),
    'sp-pph-lama-grid': el(),
    'sp-pph-lama-manual-note': el(),
    'sp-pph-lama-lead': el(),
    'sp-pph-lama-thn': el(),
    'sp-pph-lama-sd': el(),
    'sp-pph-lama-sumber': el('pt_lama'),
    'sp-pph-lama-bruto': el(),
    'sp-pph-lama-pph': el(),
    'sp-pph-lama-iuran': el(),
    'sp-pph-lama-kosong': el(),
    'sp-pph-lama-hint': el(),
    'sp-masuk-f': el('2026-03-10'),
    'sp-tipe-kerja-f': el('tetap'),
  };
  ids['sp-pph-lama-wrap'].classList.add('u-hidden');
  ids['sp-pph-lama-grid'].classList.add('u-hidden');
  const radios = ['tidak', 'a1', 'nanti'].map((v) => Object.assign(el(), { value: v }));
  const pxForm = loadPayrollCore();
  pxForm.document = {
    getElementById: (id) => ids[id] || null,
    querySelector: (sel) => (String(sel).indexOf(':checked') >= 0 ? radios.find((r) => r.checked) || null : null),
    querySelectorAll: (sel) => (String(sel).indexOf('sp-pph-lama-mode') >= 0 ? radios : []),
  };
  vm.runInContext(
    fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'js/modules/app-migrasi-pph.js'), 'utf8'),
    pxForm
  );
  const th = new Date().getFullYear();
  const thKey = String(th);
  ids['sp-masuk-f'].value = th + '-03-10';
  const kar = { nik: 'K-MAR', masuk: th + '-03-10', tipe_kerja: 'tetap' };
  pxForm.fillSpPphLamaFields(kar);
  assert('masuk Maret tahun ini: pertanyaan tampil', !ids['sp-pph-lama-wrap'].classList.contains('u-hidden'));
  assert('pertanyaan tahun ini terlihat', !ids['sp-pph-lama-tanya'].classList.contains('u-hidden'));
  assert('masuk Maret tanpa angka: nanti', radios.find((r) => r.value === 'nanti').checked);
  assert('angka A1 masih tertutup', ids['sp-pph-lama-grid'].classList.contains('u-hidden'));
  radios.forEach((r) => { r.checked = r.value === 'a1'; });
  pxForm.onSpPphLamaMode();
  assert('pilih A1 membuka angka', !ids['sp-pph-lama-grid'].classList.contains('u-hidden'));
  assertEq('s/d bulan = bulan sebelum masuk', ids['sp-pph-lama-sd'].value, '2');
  ids['sp-pph-lama-bruto'].value = '16000000';
  ids['sp-pph-lama-pph'].value = '400000';
  pxForm.simpanSpPphLamaFromPanel(kar);
  assertEq('simpan A1 sumber pt lama', kar.pph_ytd_awal[thKey].sumber, 'pt_lama');
  assertEq('simpan A1 bruto', kar.pph_ytd_awal[thKey].bruto, 16000000);
  assertEq('simpan A1 s/d Februari', kar.pph_ytd_awal[thKey].sd_bulan, 2);
  radios.forEach((r) => { r.checked = r.value === 'tidak'; });
  pxForm.onSpPphLamaMode();
  pxForm.simpanSpPphLamaFromPanel(kar);
  assert('belum kerja di PT lain', kar.pph_ytd_awal[thKey].tidak_ada === true);

  const jan = { nik: 'K-JAN', masuk: th + '-01-15', tipe_kerja: 'tetap' };
  pxForm.setPphYtdAwal(jan, th, 4_000_000, 60_000, 0, 0, false, 'pt_lama');
  ids['sp-masuk-f'].value = th + '-01-15';
  ids['sp-tipe-kerja-f'].value = 'tetap';
  pxForm.fillSpPphLamaFields(jan);
  assert('masuk Januari tahun ini: pertanyaan tampil', !ids['sp-pph-lama-tanya'].classList.contains('u-hidden'));
  assert('A1 Januari yang sudah ada tetap terbuka', !ids['sp-pph-lama-grid'].classList.contains('u-hidden'));
  pxForm.simpanSpPphLamaFromPanel(jan);
  assertEq('simpan profil tidak menghapus A1 Januari', jan.pph_ytd_awal[thKey].bruto, 4_000_000);
  assertEq('PPh Januari tetap', jan.pph_ytd_awal[thKey].pph, 60_000);

  const lama = { nik: 'K-LAMA', masuk: th + '-01-02', tipe_kerja: 'tetap' };
  pxForm.setPphYtdAwal(lama, th, 15_000_000, 300_000, 1, 0, false);
  ids['sp-masuk-f'].value = th + '-01-02';
  pxForm.fillSpPphLamaFields(lama);
  pxForm.simpanSpPphLamaFromPanel(lama);
  assertEq('saldo migrasi tanpa sumber tidak terhapus', lama.pph_ytd_awal[thKey].bruto, 15_000_000);
  assertEq('PPh migrasi tanpa sumber tetap', lama.pph_ytd_awal[thKey].pph, 300_000);
  assert('sumber kosong tetap kosong', !lama.pph_ytd_awal[thKey].sumber);

  const dulu = { nik: 'K-DULU', masuk: (th - 3) + '-05-01', tipe_kerja: 'tetap' };
  pxForm.setPphYtdAwal(dulu, th - 3, 9_000_000, 100_000, 4, 0, false, 'pt_lama');
  ids['sp-masuk-f'].value = (th - 3) + '-05-01';
  pxForm.fillSpPphLamaFields(dulu);
  assert('masuk tahun lalu: pertanyaan disembunyikan', ids['sp-pph-lama-tanya'].classList.contains('u-hidden'));
  assert('saldo tahun lalu tetap kelihatan', !ids['sp-pph-lama-grid'].classList.contains('u-hidden'));
  pxForm.simpanSpPphLamaFromPanel(dulu);
  assertEq('simpan profil tidak menghapus saldo tahun lalu', dulu.pph_ytd_awal[String(th - 3)].bruto, 9_000_000);

  const nt = { nik: 'NT', masuk: th + '-03-10', tipe_kerja: 'tidak_tetap' };
  pxForm.setPphYtdAwal(nt, th, 16_000_000, 400_000, 2, 0, false, 'pt_lama');
  ids['sp-masuk-f'].value = th + '-03-10';
  ids['sp-tipe-kerja-f'].value = 'tidak_tetap';
  pxForm.fillSpPphLamaFields(nt);
  assert('tidak tetap: pertanyaan disembunyikan', ids['sp-pph-lama-tanya'].classList.contains('u-hidden'));
  pxForm.simpanSpPphLamaFromPanel(nt);
  assertEq('salah ubah ke tidak tetap tidak menghapus A1', nt.pph_ytd_awal[thKey].bruto, 16_000_000);
  assertEq('PPh tidak tetap tetap', nt.pph_ytd_awal[thKey].pph, 400_000);

  const kosong = { nik: 'K-KOSONG', masuk: (th - 1) + '-04-01', tipe_kerja: 'tetap', pph_ytd_awal: {} };
  kosong.pph_ytd_awal[String(th - 1)] = { bruto: 2_000_000, pph: 40_000, sumber: 'pt_lama' };
  ids['sp-masuk-f'].value = '';
  ids['sp-tipe-kerja-f'].value = 'tetap';
  ids['sp-pph-lama-bruto'].value = '';
  ids['sp-pph-lama-pph'].value = '';
  ids['sp-pph-lama-iuran'].value = '';
  ids['sp-pph-lama-wrap'].classList.add('u-hidden');
  pxForm.simpanSpPphLamaFromPanel(kosong);
  assertEq('bagian tersembunyi tidak mengubah saldo', kosong.pph_ytd_awal[String(th - 1)].bruto, 2_000_000);

  const man = { nik: 'K-MAN', masuk: th + '-02-01', tipe_kerja: 'tetap' };
  pxForm.setPphYtdAwal(man, th, 8000000, 200000, 4, 0, false, 'manual');
  ids['sp-masuk-f'].value = th + '-02-01';
  ids['sp-tipe-kerja-f'].value = 'tetap';
  pxForm.fillSpPphLamaFields(man);
  assert('payroll manual: angka tetap terlihat', !ids['sp-pph-lama-grid'].classList.contains('u-hidden'));
  assert('payroll manual: pertanyaan karyawan baru disembunyikan', ids['sp-pph-lama-tanya'].classList.contains('u-hidden'));
  pxForm.simpanSpPphLamaFromPanel(man);
  assertEq('payroll manual tidak berubah jadi A1', man.pph_ytd_awal[thKey].sumber, 'manual');
  assertEq('payroll manual bruto tetap', man.pph_ytd_awal[thKey].bruto, 8000000);

  const nanti = { nik: 'K-NANTI', masuk: th + '-03-01', tipe_kerja: 'tetap' };
  pxForm.setPphYtdAwal(nanti, th, 16_000_000, 400_000, 2, 0, false, 'pt_lama');
  ids['sp-masuk-f'].value = th + '-03-01';
  ids['sp-tipe-kerja-f'].value = 'tetap';
  pxForm.fillSpPphLamaFields(nanti);
  radios.forEach((r) => { r.checked = r.value === 'nanti'; });
  pxForm.onSpPphLamaMode();
  pxForm.simpanSpPphLamaFromPanel(nanti);
  assertEq('nanti saja tidak menghapus bruto A1', nanti.pph_ytd_awal[thKey].bruto, 16_000_000);
  assertEq('nanti saja tidak menghapus PPh A1', nanti.pph_ytd_awal[thKey].pph, 400_000);
  assertEq('nanti saja tidak menghapus sumber A1', nanti.pph_ytd_awal[thKey].sumber, 'pt_lama');

  const belum = { nik: 'K-BELUM', masuk: th + '-04-01', tipe_kerja: 'tetap' };
  pxForm.setPphYtdAwal(belum, th, 0, 0, 0, 0, true);
  ids['sp-masuk-f'].value = th + '-04-01';
  pxForm.fillSpPphLamaFields(belum);
  radios.forEach((r) => { r.checked = r.value === 'nanti'; });
  pxForm.onSpPphLamaMode();
  pxForm.simpanSpPphLamaFromPanel(belum);
  assert('nanti saja tidak menghapus tanda belum kerja di PT lain', belum.pph_ytd_awal[thKey].tidak_ada === true);
}

console.log('pph-pt-lama.test.mjs: all passed');
