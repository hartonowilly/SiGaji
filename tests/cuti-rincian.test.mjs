/**
 * Rincian tanggal cuti (modal saldo) harus berjumlah sama dengan penghitung kuota.
 */
import fs from 'fs';
import vm from 'vm';
import { loadPayrollCore } from './lib/payroll-harness.mjs';

function assertEq(name, actual, expected) {
  if (actual !== expected) {
    throw new Error('FAIL: ' + name + ' — dapat ' + JSON.stringify(actual) + ', harus ' + JSON.stringify(expected));
  }
  console.log('OK: ' + name);
}

const px = loadPayrollCore({
  perusahaan: { hariKerja: 6 },
  masterCuti: { cbPotong: true, kuota: 12 },
  hariLibur: [
    { tgl: '2026-01-01', nama: 'Tahun Baru', tipe: 'cuti-bersama' },
    { tgl: '2026-01-04', nama: 'Minggu', tipe: 'cuti-bersama' },
    { tgl: '2025-12-26', nama: 'Cuti Bersama Natal', tipe: 'cuti-bersama' },
  ],
  absensi: {
    'K0001': {
      '2026-01-01': 'cuti',
      '2026-01-05': 'cuti',
      '2026-01-06': 'cuti',
      '2025-12-29': 'cuti',
      '2026-02-02': 'sakit',
    },
  },
  periodes: [
    {
      id: 1,
      nama: 'Jan 2026',
      start: '2025-12-20',
      end: '2026-01-19',
      bayar: '2026-01-25',
      status: 'aktif',
    },
  ],
});

const r = px.rincianCutiTahun('K0001', 2026);
assertEq('manual = cutiManual', r.manual, px.cutiManual('K0001', 2026));
assertEq('cb = countCutiBersama', r.cb, px.countCutiBersama(2026, 'K0001'));
assertEq('manual 2 hari (5 & 6 Jan; 1 Jan tidak dobel)', r.manual, 2);
assertEq('cuti bersama hari kerja 1 hari', r.cb, 1);

const jan1 = r.items.find((it) => it.tgl === '2026-01-01');
assertEq('1 Jan jenis cuti bersama', jan1 && jan1.hitung, 'cuti_bersama');
assertEq('1 Jan nama libur', jan1 && jan1.namaLibur, 'Tahun Baru');
assertEq('1 Jan tetap tercatat di absensi', jan1 && jan1.diAbsensi, true);

const sun = r.items.find((it) => it.tgl === '2026-01-04');
assertEq('Minggu cuti bersama tidak potong kuota', sun && sun.hitung, 'tidak');

const sakit = r.items.find((it) => it.tgl === '2026-02-02');
assertEq('sakit tidak masuk rincian cuti', sakit, undefined);

const tr = px.rincianCutiTahun('K0001', 2026, { tracking: true });
assertEq(
  'tracking manual = cutiManualTrackingYear',
  tr.manual,
  px.cutiManualTrackingYear('K0001', 2026)
);
assertEq(
  'tracking cb = countCutiBersamaTrackingYear',
  tr.cb,
  px.countCutiBersamaTrackingYear(2026, 'K0001')
);
const tail = tr.items.find((it) => it.tgl === '2025-12-29');
assertEq('ekor tahun lalu masuk tracking', tail && tail.hitung, 'manual');
assertEq('ekor ditandai tahun lalu', tail && tail.tahunLalu, true);
const natal = tr.items.find((it) => it.tgl === '2025-12-26');
assertEq('cuti bersama di ekor tahun lalu', natal && natal.hitung, 'cuti_bersama');
assertEq('nama cuti bersama ikut master libur', natal && natal.namaLibur, 'Cuti Bersama Natal');

px.masterCuti.cbPotong = false;
const off = px.rincianCutiTahun('K0001', 2026);
assertEq('cb mati: tidak ada potongan cuti bersama', off.cb, 0);
assertEq('cb mati: 1 Jan yang diabsen jadi cuti manual', off.manual, px.cutiManual('K0001', 2026));
const jan1off = off.items.find((it) => it.tgl === '2026-01-01');
assertEq('cb mati: 1 Jan dihitung manual', jan1off && jan1off.hitung, 'manual');

px.masterCuti.cbPotong = true;
px.karyawan = [{ nik: 'K0001', nama: 'Budi Contoh' }];
px.escapeHtml = function (s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
};
px.toast = function () {};
px.openModal = function (id) {
  px._opened = id;
};
const els = {};
px.document = {
  getElementById: function (id) {
    if (!els[id]) els[id] = { textContent: '', innerHTML: '' };
    return els[id];
  },
};
vm.runInContext(fs.readFileSync(new URL('../js/modules/app-absensi.js', import.meta.url), 'utf8'), px, {
  filename: 'js/modules/app-absensi.js',
});
px.detailCuti('K0001', 2026, false);
const html = els['m-cuti-c'].innerHTML;
assertEq('modal terbuka', px._opened, 'm-cuti');
assertEq('judul memuat nama', els['m-cuti-t'].textContent.includes('Budi Contoh'), true);
assertEq('baris cuti bersama', html.includes('Cuti Bersama') && html.includes('Tahun Baru'), true);
assertEq('baris cuti manual', html.includes('>Cuti<'), true);
assertEq('minggu tidak potong kuota', html.includes('tidak potong kuota'), true);

{
  const px2 = loadPayrollCore({
    perusahaan: { hariKerja: 6 },
    masterCuti: { cbPotong: true, kuota: 12 },
    karyawan: [{ nik: 'K0018', nama: 'I Gede Ananda Yudisthira', masuk: '2026-10-01' }],
    hariLibur: [
      { tgl: '2026-03-27', nama: 'Cuti Bersama Lebaran', tipe: 'cuti-bersama' },
      { tgl: '2026-03-30', nama: 'Cuti Bersama Lebaran', tipe: 'cuti-bersama' },
      { tgl: '2026-03-31', nama: 'Cuti Bersama Lebaran', tipe: 'cuti-bersama' },
      { tgl: '2026-04-01', nama: 'Cuti Bersama Lebaran', tipe: 'cuti-bersama' },
      { tgl: '2026-12-24', nama: 'Cuti Bersama Natal', tipe: 'cuti-bersama' },
    ],
  });
  assertEq('masuk Okt: Lebaran dan Natal tidak potong', px2.countCutiBersama(2026, 'K0018'), 0);
  assertEq(
    'masuk Okt: terpakai 0',
    px2.cutiManual('K0018', 2026) + px2.countCutiBersama(2026, 'K0018'),
    0
  );
  const r2 = px2.rincianCutiTahun('K0018', 2026);
  const natalBaru = r2.items.find(function (it) { return it.tgl === '2026-12-24'; });
  assertEq('masuk Okt: Natal tercatat', natalBaru && natalBaru.cutiBersama, true);
  assertEq('masuk Okt: Natal tidak mengurangi jatah', natalBaru && natalBaru.hitung, 'tidak');
  assertEq('masuk Okt: rincian cb 0', r2.cb, 0);
  assertEq(
    'masuk Okt: Lebaran tidak di rincian',
    r2.items.some(function (it) { return it.tgl === '2026-03-31'; }),
    false
  );
  assertEq('karyawan lama: CB sebelum 28 Okt tetap dihitung', px2.countCutiBersama(2026), 4);
}

{
  const kar = {
    nik: 'CO1',
    nama: 'Cuti Over',
    masuk: '2025-01-01',
    gapok: 5_000_000,
    ptkp: 'TK0',
    tunjangan: [],
    potongan: [],
    natura: [],
  };
  const abs = { CO1: { '2025-02-03': 'cuti', '2025-02-04': 'cuti' } };
  const pxNo = loadPayrollCore({
    masterCuti: { kuota: 12, carryover: 'no', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [kar],
    absensi: abs,
    hariLibur: [],
    periodes: [{ id: 1, nama: '2025', start: '2025-01-01', end: '2025-12-31', status: 'tutup' }],
  });
  assertEq('carryover mati: kuota 2026 = 12', pxNo.kuotaCutiKaryawan(kar, 2026), 12);

  const pxYes = loadPayrollCore({
    masterCuti: { kuota: 12, carryover: 'yes', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [kar],
    absensi: abs,
    hariLibur: [],
    periodes: [{ id: 1, nama: '2025', start: '2025-01-01', end: '2025-12-31', status: 'tutup' }],
  });
  assertEq('carryover semua: 12 kuota + 10 sisa 2025', pxYes.kuotaCutiKaryawan(kar, 2026), 22);
  assertEq('bawa 10 hari', pxYes.bawaCutiTahunLalu(kar, 2026), 10);

  const px5 = loadPayrollCore({
    masterCuti: { kuota: 12, carryover: 'max5', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [kar],
    absensi: abs,
    hariLibur: [],
    periodes: [{ id: 1, nama: '2025', start: '2025-01-01', end: '2025-12-31', status: 'tutup' }],
  });
  assertEq('carryover maks 5: 12 + 5', px5.kuotaCutiKaryawan(kar, 2026), 17);

  const pxBaru = loadPayrollCore({
    masterCuti: { kuota: 12, carryover: 'yes', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [{ ...kar, nik: 'CO2', masuk: '2026-03-01' }],
    absensi: {},
    hariLibur: [],
    periodes: [],
  });
  assertEq('karyawan baru 2026: tidak ada bawa', pxBaru.kuotaCutiKaryawan({ ...kar, nik: 'CO2', masuk: '2026-03-01' }, 2026), 12);

  const karLama = { ...kar, nik: 'CO3', masuk: '2024-01-01' };
  const pxLama = loadPayrollCore({
    masterCuti: { kuota: 12, carryover: 'yes', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [karLama],
    absensi: { CO3: { '2025-02-03': 'cuti', '2025-02-04': 'cuti' } },
    hariLibur: [],
    periodes: [{ id: 1, nama: 'Des 2025', start: '2025-12-01', end: '2025-12-31', status: 'tutup' }],
  });
  pxLama.sigajiCloudTables = { archiveCutoffYm: function () { return '2025-01'; } };
  assertEq('arsip 2024 tidak dikira sisa penuh', pxLama.kuotaCutiKaryawan(karLama, 2026), 22);

  const karSimpan = { ...kar, nik: 'CO4', masuk: '2020-01-01', cuti_sisa_tahun: { '2025': 2 } };
  const pxSimpan = loadPayrollCore({
    masterCuti: { kuota: 12, carryover: 'yes', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [karSimpan],
    absensi: {},
    hariLibur: [],
    periodes: [],
  });
  pxSimpan.sigajiCloudTables = { archiveCutoffYm: function () { return '2026-01'; } };
  assertEq('saldo tersimpan: 12 + 2', pxSimpan.kuotaCutiKaryawan(karSimpan, 2026), 14);
  assertEq(
    'tanpa saldo + tahun lalu arsip: jangan karangan 12',
    pxSimpan.kuotaCutiKaryawan({ ...karSimpan, nik: 'CO5', cuti_sisa_tahun: undefined }, 2026),
    12
  );

  const listKunci = [{ nik: 'CO6', masuk: '2025-01-01' }];
  const pxKunci = loadPayrollCore({
    masterCuti: { kuota: 12, carryover: 'max5', cbPotong: false, hakBaru: 'langsung' },
    karyawan: listKunci,
    absensi: { CO6: { '2025-02-03': 'cuti', '2025-02-04': 'cuti' } },
    hariLibur: [],
    periodes: [{ id: 1, nama: 'Des 2025', start: '2025-12-01', end: '2025-12-31', snapshot_locked: false }],
  });
  assertEq(
    'periode 31 Des menutup tahun cuti',
    pxKunci.sigajiTahunCutiDitutupPeriode(pxKunci.periodes[0]),
    2025
  );
  pxKunci.sigajiKunciSisaCutiDariPeriode(pxKunci.periodes[0]);
  assertEq('kunci Desember menyimpan sisa 10', pxKunci.karyawan[0].cuti_sisa_tahun['2025'], 10);
  pxKunci.absensi = {};
  pxKunci.sigajiCloudTables = { archiveCutoffYm: function () { return '2026-01'; } };
  assertEq('setelah arsip, kuota memakai sisa tersimpan (maks 5)', pxKunci.kuotaCutiKaryawan(pxKunci.karyawan[0], 2026), 17);
}

{
  const px27 = loadPayrollCore({
    perusahaan: { hariKerja: 6 },
    masterCuti: { cbPotong: true, kuota: 12, carryover: 'no' },
    hariLibur: [
      { tgl: '2026-03-20', nama: 'Cuti Bersama Idulfitri', tipe: 'cuti-bersama' },
      { tgl: '2026-12-24', nama: 'Cuti Bersama Natal', tipe: 'cuti-bersama' },
      { tgl: '2027-01-04', nama: 'Cuti Bersama 2027', tipe: 'cuti-bersama' },
    ],
    absensi: { K1: { '2026-03-20': 'cuti', '2026-12-24': 'cuti', '2027-01-04': 'cuti' } },
    karyawan: [{ nik: 'K1', nama: 'Sari', masuk: '2020-01-01' }],
    periodes: [],
  });
  assertEq('sebelum UU tetap potong', px27.countCutiBersama(2026, 'K1'), 1);
  assertEq('2027 cuti bersama tidak potong', px27.countCutiBersama(2027, 'K1'), 0);
  const r27 = px27.rincianCutiTahun('K1', 2027);
  const jan = r27.items.find((it) => it.tgl === '2027-01-04');
  assertEq('2027 tetap tercatat cuti bersama', jan && jan.cutiBersama, true);
  assertEq('2027 tidak mengurangi jatah', jan && jan.hitung, 'tidak');
  assertEq('2027 tidak jadi cuti pribadi', r27.manual, 0);
  assertEq('2027 terpakai 0', r27.total, 0);
  const r26 = px27.rincianCutiTahun('K1', 2026);
  const mar = r26.items.find((it) => it.tgl === '2026-03-20');
  const natal = r26.items.find((it) => it.tgl === '2026-12-24');
  assertEq('Maret 2026 tetap mengurangi jatah', mar && mar.hitung, 'cuti_bersama');
  assertEq('24 Des 2026 tidak mengurangi jatah', natal && natal.hitung, 'tidak');
  assertEq('24 Des 2026 tidak jadi cuti pribadi', r26.manual, 0);
  px27.sigajiKunciSisaCutiTahun(2026);
  const sisa26 = px27.karyawan[0].cuti_sisa_tahun['2026'];
  assertEq('kunci 2026 hanya dipotong hari sebelum UU', sisa26, 11);
  px27.rincianCutiTahun('K1', 2027);
  assertEq('lihat 2027 tidak mengubah sisa 2026', px27.karyawan[0].cuti_sisa_tahun['2026'], sisa26);
}

{
  const pxOff = loadPayrollCore({
    perusahaan: { hariKerja: 6 },
    masterCuti: { cbPotong: false, kuota: 12, carryover: 'no' },
    hariLibur: [{ tgl: '2027-01-04', nama: 'Cuti Bersama 2027', tipe: 'cuti-bersama' }],
    absensi: { K1: { '2027-01-04': 'cuti' } },
    karyawan: [{ nik: 'K1', nama: 'Sari', masuk: '2020-01-01' }],
    periodes: [],
  });
  const rOff = pxOff.rincianCutiTahun('K1', 2027);
  const janOff = rOff.items.find((it) => it.tgl === '2027-01-04');
  assertEq('sakelar mati: 2027 tercatat cuti bersama', janOff && janOff.cutiBersama, true);
  assertEq('sakelar mati: 2027 dihitung cuti pribadi', janOff && janOff.hitung, 'manual');
  assertEq('sakelar mati: bukan potongan cuti bersama', rOff.cb, 0);
  assertEq('sakelar mati: terpakai 1', rOff.total, 1);
}

{
  const karIp = { nik: 'IP', nama: 'Istirahat', masuk: '2018-01-01', gapok: 6_000_000, istirahat_panjang_mulai: '2026-06-01' };
  const pxIp = loadPayrollCore({
    perusahaan: { hariKerja: 6, aturan_potongan: { alpha: { mode: 'prorata', nilai: 0 } } },
    masterCuti: { kuota: 12, carryover: 'no', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [karIp],
    absensi: { IP: { '2026-06-02': 'alpha' } },
    periodes: [{ id: 1, nama: 'Juni 2026', start: '2026-06-01', end: '2026-06-30', bayar: '2026-06-30', status: 'aktif' }],
  });
  assertEq('sebelum 28 Okt 2026 jatah cuti tidak dikosongkan', pxIp.kuotaCutiDasar(karIp, 2026), 12);
  assertEq('sebelum 28 Okt 2026 tahun lain tetap 12', pxIp.kuotaCutiDasar(karIp, 2025), 12);
  assertEq('Juni 2026 belum memakai Pasal 118', pxIp.sigajiIstirahatPanjangPakaiUu(karIp), false);
  const pot = pxIp.hitungPotonganKehadiran('IP', pxIp.periodes[0], 22, 6_000_000);
  assertEq('sebelum 28 Okt 2026 alpha tetap dihitung', pot.nAlpha, 1);
  assertEq(
    'masa kerja sampai berhenti',
    pxIp.sigajiMasaKerjaSingkat({ masuk: '2020-01-01', tgl_berhenti: '2026-03-01' }),
    '6 thn 2 bln'
  );
  assertEq(
    'istirahat belum 5 tahun',
    pxIp.sigajiIstirahatPanjangBelumLimaTahun({ masuk: '2024-01-01', istirahat_panjang_mulai: '2025-10-01' }),
    true
  );
  assertEq(
    'istirahat sudah 5 tahun',
    pxIp.sigajiIstirahatPanjangBelumLimaTahun(karIp),
    false
  );
}

{
  const karLewat = { nik: 'IP', masuk: '2018-01-01', gapok: 6_000_000, istirahat_panjang_mulai: '2026-12-20' };
  const pxLewat = loadPayrollCore({
    perusahaan: { hariKerja: 6 },
    masterCuti: { kuota: 12, carryover: 'no', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [karLewat],
    absensi: { IP: { '2027-01-05': 'alpha' } },
    periodes: [{ id: 1, nama: 'Januari 2027', start: '2027-01-01', end: '2027-01-31', bayar: '2027-01-31', status: 'aktif' }],
  });
  assertEq('istirahat Desember hanya mengosongkan tahun mulai', pxLewat.kuotaCutiDasar(karLewat, 2026), 0);
  assertEq('tahun berikutnya jatah cuti tetap', pxLewat.kuotaCutiDasar(karLewat, 2027), 12);
  const potJan = pxLewat.hitungPotonganKehadiran('IP', pxLewat.periodes[0], 22, 6_000_000);
  assertEq('hari istirahat di Januari tidak dipotong alpha', potJan.nAlpha, 0);
}

{
  const karSebelum = { nik: 'IP', masuk: '2018-01-01', gapok: 6_000_000, istirahat_panjang_mulai: '2027-09-01' };
  const pxSebelum = loadPayrollCore({
    perusahaan: { hariKerja: 6, aturan_potongan: { cuti_luar_kuota: { mode: 'prorata', nilai: 0 }, cuti_dalam_kuota: { mode: 'tidak_dipotong', nilai: 0 } } },
    masterCuti: { kuota: 12, carryover: 'no', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [karSebelum],
    absensi: { IP: { '2027-03-03': 'cuti', '2027-11-03': 'cuti' } },
    periodes: [
      { id: 1, nama: 'Maret 2027', start: '2027-03-01', end: '2027-03-31', bayar: '2027-03-31', status: 'aktif' },
      { id: 2, nama: 'November 2027', start: '2027-11-01', end: '2027-11-30', bayar: '2027-11-30', status: 'buka' },
    ],
  });
  const potMar = pxSebelum.hitungPotonganKehadiran('IP', pxSebelum.periodes[0], 22, 6_000_000);
  assertEq('cuti sebelum istirahat tetap dalam kuota', potMar.cutiDalamKuota, 1);
  assertEq('cuti sebelum istirahat tidak dipotong', potMar.cutiLuarKuota, 0);
  const potNov = pxSebelum.hitungPotonganKehadiran('IP', pxSebelum.periodes[1], 22, 6_000_000);
  assertEq('cuti sesudah istirahat di luar kuota', potNov.cutiLuarKuota, 1);
}

{
  const hari15 = [
    '2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06',
    '2027-03-08', '2027-03-09', '2027-03-10', '2027-03-11', '2027-03-12', '2027-03-13',
    '2027-03-15', '2027-03-16', '2027-03-17',
  ];
  const abs15 = {};
  hari15.forEach((d) => { abs15[d] = 'cuti'; });
  const kar15 = { nik: 'IP15', masuk: '2018-01-01', gapok: 5_000_000, istirahat_panjang_mulai: '2027-09-01' };
  const px15 = loadPayrollCore({
    perusahaan: {
      hariKerja: 6,
      aturan_potongan: {
        cuti_dalam_kuota: { mode: 'tidak_dipotong', nilai: 0 },
        cuti_luar_kuota: { mode: 'prorata', nilai: 0 },
      },
    },
    masterCuti: { kuota: 12, carryover: 'no', cbPotong: false, hakBaru: 'langsung' },
    karyawan: [kar15],
    absensi: { IP15: abs15 },
    hariLibur: [],
    periodes: [{ id: 1, nama: 'Maret 2027', start: '2027-03-01', end: '2027-03-31', bayar: '2027-03-31', status: 'aktif' }],
  });
  const hk15 = px15.hariKerjaRange('2027-03-01', '2027-03-31');
  const pot15 = px15.hitungPotonganKehadiran('IP15', px15.periodes[0], hk15, 5_000_000);
  assertEq('Maret 2027 enam hari kerja = 27', hk15, 27);
  assertEq('15 hari sebelum istirahat: 12 dalam jatah normal', pot15.cutiDalamKuota, 12);
  assertEq('15 hari sebelum istirahat: 3 di luar kuota', pot15.cutiLuarKuota, 3);
  assertEq('3 hari di luar kuota dipotong', pot15.total, Math.round(5_000_000 / hk15) * 3);
  const catatan15 = px15.sigajiCatatanCutiIstirahat(kar15, 2027);
  assertEq('catatan: 12 hari tidak menjadi utang', catatan15.indexOf('12 hari sebelum') >= 0, true);
  assertEq('catatan: 3 hari tetap dipotong', catatan15.indexOf('3 hari di luar') >= 0, true);
  const mingguan = px15.siklusMingguanHariTidakDibayar(
    '2027-03-01', '2027-03-31', 6, {}, '2018-01-01', '', abs15,
    { cuti_dalam_kuota: { mode: 'tidak_dipotong' }, cuti_luar_kuota: { mode: 'prorata' } },
    kar15
  );
  assertEq('mingguan: 3 hari di luar jatah tetap tidak dibayar', mingguan, 3);
  delete kar15.istirahat_panjang_mulai;
  const potTanpa = px15.hitungPotonganKehadiran('IP15', px15.periodes[0], hk15, 5_000_000);
  assertEq('tanpa istirahat, 3 hari juga di luar kuota', potTanpa.cutiLuarKuota, 3);
  assertEq('tanpa istirahat, potongan sama', potTanpa.total, pot15.total);
}

console.log('\nRincian cuti: semua tes lulus.');
