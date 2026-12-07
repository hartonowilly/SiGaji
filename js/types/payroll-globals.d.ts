/**
 * Deklarasi global SiGaji untuk // @ts-check di app-core.js (tanpa rewrite ke TypeScript).
 * Juga dipakai typecheck:payroll (constants.js + ptkp.js).
 */
declare var perusahaan: {
  nama?: string;
  npwp?: string;
  /** NITKU 6 digit TKU (e-Bupot). */
  nitku?: string;
  alamat?: string;
  telp?: string;
  email?: string;
  logo?: string;
  /** Warna aksen tema "Warna PT" (hex). */
  brand_color?: string;
  web?: string;
  /** Kode virtual account e-Dabu (file gaji BPJS Kesehatan). */
  bpjs_kes_va?: string;
  /** Usaha mikro/kecil atau penangguhan UMK: iuran Kesehatan tidak dinaikkan ke UMK. */
  bpjs_kes_tanpa_lantai_umk?: boolean;
  /** Stempel unduh file BPJS per nama periode: { [nama]: { tk?: string, kes?: string } }. */
  bpjs_file_periode?: Record<string, { tk?: string; kes?: string }>;
  /** Kelompok risiko JKK: sangat_rendah (default 0,24%) … sangat_tinggi. */
  jkk_tingkat?: string;
  jamMasuk?: string;
  jamPulang?: string;
  /** Nomor urut 1721-A1 terakhir per tahun pajak, mis. { "2026": 12 }. */
  a1_seq?: Record<string, number>;
  a1_prefix?: string;
  a1_kota?: string;
  a1_ttd_nama?: string;
  a1_ttd_jabatan?: string;
  converter_bank?: Record<string, unknown>;
  hariKerja?: number;
  /** Patokan gajian: 1–31 atau 'akhir'. */
  hari_gajian?: number | 'akhir' | '';
  ter_custom?: Record<string, number[]>;
  ptkp_nilai?: Record<string, number>;
  /** Tanggal bayar mulai berlakunya ter_custom / ptkp_nilai yang sekarang. */
  aturan_override_berlaku?: string;
  aturan_override_riwayat?: Array<{
    berlakuMulai: string;
    ter_custom?: Record<string, Record<number, number>> | null;
    ptkp_nilai?: Record<string, number> | null;
  }>;
  /** UMK per tahun, mis. { "2026": 5000000 }. */
  umk?: Record<string, Rupiah>;
  aturan_potongan?: Record<string, { mode?: string; nilai?: number }>;
  koreksi_absensi_otomatis?: boolean;
  /** Tahun pajak yang sudah ditinjau di modal PTKP Januari. */
  ptkpJanuariTahun?: string;
};

interface Periode {
  id: number | string;
  nama: string;
  start: string;
  end: string;
  bayar: string;
  status: string;
  thr_aktif?: boolean;
  thr_nama?: string;
  thr_bayar?: string;
  thr_hariraya?: string;
  tipe_periode?: string;
  opsi_lebih_bayar?: string;
  snapshot_locked?: boolean;
  /** Hasil hitungGaji per NIK, disimpan saat periode dikunci. */
  hasil_gaji?: { v: number; aturanId?: string; at?: string; byNik?: Record<string, HitungGajiResult> };
  /** Rekap gross/PPh/neto saat dikunci — laporan tidak perlu muat absensi arsip. */
  arsip_rekap?: { v: number; kar: number; gross: number; thr: number; pph: number; neto: number; at: string };
  absensi_pot_baseline?: Record<
    string,
    {
      total: number;
      details?: unknown[];
      settledAt?: string;
      capturedAt?: string;
      settledIn?: string;
      nowTotal?: number;
      nowDetails?: unknown[];
      nowAt?: string;
      dirty?: boolean;
    }
  >;
}

/** SheetJS (CDN) — tanpa tipe resmi di proyek ini. */
declare var XLSX: any;

/**
 * Modul lama membaca getElementById(...).value / .checked langsung.
 * Dilonggarkan di sini; modul payroll inti tetap cast ke HTMLInputElement.
 */
interface HTMLElement {
  value?: any;
  checked?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  alt?: string;
  placeholder?: string;
  type?: string;
  autocomplete?: string;
}

/** Nilai rupiah: number di memori; data impor/backup lama bisa berupa teks — selalu lewat sigajiRp(). */
type Rupiah = number | string;

/** Salinan komponen gaji karyawan untuk satu periode (karSnapshot[periode][nik]). */
interface KarSnapshot {
  /** Diisi saat snapshot dipakai sebagai target edit panel payroll. */
  nik?: string;
  nama?: string;
  gapok?: Rupiah;
  siklus_gaji?: string;
  hari_gaji?: number;
  tunjangan?: KaryawanPayroll['tunjangan'];
  potongan?: KaryawanPayroll['potongan'];
  natura?: KaryawanPayroll['natura'];
  bpjs_aktif?: Record<string, boolean>;
  bpjs_manual?: Record<string, Rupiah>;
  pph_return?: { nilai?: Rupiah; ket?: string };
  cabangId?: string;
}

interface ProrataEntry {
  enabled?: boolean;
  hk?: number;
  hh?: number;
  manual?: boolean;
  /** Diaktifkan otomatis karena karyawan berhenti di periode ini. */
  autoResign?: boolean;
  /** User mematikan prorata resign secara manual — jangan dinyalakan ulang otomatis. */
  resignPrOff?: boolean;
  /** Diaktifkan otomatis karena tanggal masuk di tengah periode. */
  autoMasuk?: boolean;
  /** User mematikan prorata karyawan baru — jangan dinyalakan ulang otomatis. */
  masukPrOff?: boolean;
}

declare var periodes: Periode[];
declare var hariLibur: Array<{ tgl: string; nama?: string; tipe?: string }>;
declare var masterCuti: {
  cbPotong?: boolean;
  kuota?: number;
  carryover?: string;
  /** Hak cuti karyawan baru: langsung | setelah_12bln | prorata */
  hakBaru?: string;
};
declare var absensi: Record<string, Record<string, string>>;
declare var prorata: Record<string, Record<string, ProrataEntry>>;
declare var thrManual: Record<string, Record<string, { aktif?: boolean; nilai?: Rupiah }>>;
declare var lembur: Record<string, Array<{ tanggal?: string; jam?: string | number }>>;
declare var karSnapshot: Record<string, Record<string, KarSnapshot>>;
declare var karyawan: KaryawanPayroll[];
declare var gajiTemplates: GajiTemplate[];
declare var tunjVarBulan: Record<string, Record<string, Record<string, Rupiah>>>;
declare var tunjVarLabels: Record<string, string>;
declare var tunjVarColumns: Array<{ id: string; nama?: string }>;
declare function isTunjVarBonusPrinsipalCol(col: { id?: string } | null | undefined): boolean;
declare function isTunjVarBonusLumpCol(col: { id?: string; nama?: string } | null | undefined): boolean;
declare function sumTunjVarBonusPrinsipal(
  row: Record<string, Rupiah> | null | undefined,
  cols: Array<{ id?: string; nama?: string }>
): number;
declare function tunjVarKosongkanBonusLumpJikaPrinsipal(
  row: Record<string, Rupiah> | null | undefined,
  cols: Array<{ id?: string; nama?: string }>
): string[];
declare function labelTunjVarKolom(col: { id?: string; nama?: string } | null | undefined): string;
declare function getTunjVariabelForHitung(
  nik: string,
  pNama: string
): Array<{ nama: string; nilai: number; tipe: string; prorata_ikut: boolean }>;
declare function karyawanPunyaNorek(k: KaryawanPayroll | null | undefined): boolean;
declare function rekapBayarPeriode(
  p?: Periode | null,
  gajiByNik?: Record<string, { neto?: number; thrBruto?: number }>
): {
  transfer: Array<{ nik: string; nama: string; neto: number; thr: number; bank: string; norek: string }>;
  tunai: Array<{ nik: string; nama: string; neto: number; thr: number; bank: string; norek: string }>;
  totalTransfer: number;
  totalTunai: number;
  totalThrTransfer: number;
  totalThrTunai: number;
  adaThr: boolean;
  periode: string;
};
declare var approvals: Array<Record<string, any>>;
declare var auditLog: Array<Record<string, any>>;
/** NIK karyawan yang sedang dibuka di panel payroll. */
declare var cpNik: string | null;

declare var CU: SigajiUser | null | undefined;

declare function sigajiCatchWarn(where: string, err: unknown): void;
declare function cariGajiTemplate(jabatan?: string, grade?: string, list?: GajiTemplate[]): GajiTemplate | null;
declare function terapkanGajiTemplate(k: KaryawanPayroll, tpl: GajiTemplate): KaryawanPayroll;
declare function gajiTplGapokUntukKaryawan(tpl: GajiTemplate, k?: KaryawanPayroll): Rupiah;
declare function gajiTplPerluKonfirmasi(k: KaryawanPayroll): boolean;
declare function onGajiTplUmkCabangChange(): void;
declare function gajiTplUmkAngka(cabangId?: string): Rupiah;
declare function maybeApplyGajiTplOnSave(k: KaryawanPayroll, jabatanBaru: string, gradeBaru: string): Promise<boolean> | boolean;
declare function populateGajiTplDatalists(): void;
declare function refreshSpGajiTplHint(): void;
declare function renderGajiTplMaster(): void;
declare function onSpJabatanGradeInput(): void;
declare function sigajiSortKaryawanByNik(list: KaryawanPayroll[]): KaryawanPayroll[];
declare function sigajiNextNik(list: KaryawanPayroll[]): string;
declare function sigajiFilterKaryawanByCabang(list: KaryawanPayroll[]): KaryawanPayroll[];
declare function sigajiKarCabangId(k: KaryawanPayroll): string;
declare function sigajiShowEl(el: HTMLElement | null, display?: string): void;
declare function sigajiHideEl(el: HTMLElement | null): void;
declare function sigajiIsPanelVisible(el: HTMLElement | null): boolean;
declare function renderTunjPanel(k: KaryawanPayroll | KarSnapshot): void;
declare function renderPotPanel(k: KaryawanPayroll | KarSnapshot): void;
declare function loadBPJSPanel(k: KaryawanPayroll | KarSnapshot): void;
declare function renderNaturaPanel(k: KaryawanPayroll | KarSnapshot): void;
declare function renderPPhRetPanel(k: KaryawanPayroll | KarSnapshot): void;
declare function updateGajiSummary(): void;
declare function bindPayrollSpTabsOnce(): void;
declare function switchPayrollSpTab(el: Element | null, tid: string): void;
declare function sigajiMultiBranchEnabled(): boolean;
declare function sigajiKarCabangPemotongMeta(k: KaryawanPayroll): {
  nama?: string;
  npwp?: string;
  nitku?: string;
  alamat?: string;
  cabangNama?: string;
  cabangId?: string;
  npwpRaw?: string;
  /** ID TKU 22 digit (NPWP16 + NITKU). */
  idTku22?: string;
  a1_kota?: string;
  a1_ttd_nama?: string;
  a1_ttd_jabatan?: string;
};
declare function sigajiSetPanelVisible(el: HTMLElement | null, on: boolean, display?: string): void;
declare function sigajiSetTbodyRows(tbody: HTMLElement | null, rows: string[], chunkSize?: number): void;
declare function sigajiWithSkeleton(target: Element | string, colspan: number, run: () => unknown): unknown;
declare function sigajiNormalizeKarTipe(v?: string, k?: KaryawanPayroll): string;
declare function renderSlipSendBatchChecklist(): void;
declare function sigajiInferPolaPeriode(p: { start?: string; end?: string } | null): string;
declare function sigajiTanggalPolaUntukBulan(
  pola: string,
  y: number,
  m0: number
): { start: string; end: string; bayar: string } | null;
declare function sigajiNormHariGajian(v: unknown): number | 'akhir' | '';
declare function sigajiHariGajianDariPerusahaan(): number | 'akhir' | '';
declare function sigajiPatokanHariBayar(p: unknown, riwayat?: unknown[]): number | 'akhir' | '';
declare function sigajiFillHariGajianSelect(): void;
declare function ebupotMasaFromIso(iso: string): { yyyymm: string; label: string; tahun: string; bulan: string };
declare function ebupotMasaThrFromPeriode(p: unknown): { yyyymm: string; label?: string; tahun?: string; bulan?: string };
declare function ebupotPeriodeIkutMasa(p: unknown, yyyymm: string): boolean;
declare function sigajiHistPush(state?: Record<string, unknown>): void;
declare function sigajiHistReplace(state?: Record<string, unknown>): void;
declare function sigajiHistReplacePg(pg: string): void;
declare function sigajiHistIsPop(): boolean;
declare function sigajiHistBackIf(kind: string): boolean;
declare function sigajiHistCloseTopLayer(landed?: Record<string, unknown>): boolean;
declare function sigajiSaveFile(data: Blob | ArrayBuffer | Uint8Array | string, filename: string, mime?: string): void | Promise<void>;
declare function sigajiWriteXlsx(wb: unknown, filename: string): void | Promise<void>;
declare function sigajiReloadApp(): void;
declare function sigajiRancangPeriodeBerikutnya(p: unknown, riwayat?: unknown[]): {
  nama: string;
  pola: string;
  start: string;
  end: string;
  bayar: string;
  tipe_periode: string;
  opsi_lebih_bayar?: string;
  thr_aktif: boolean;
} | null;
/** @returns posisi Y setelah sampul */
declare function sigajiPdfMagazineCover(doc: any, opts?: Record<string, unknown>): number;
declare function sigajiPdfMagazineFooter(doc: any, pageNum: number): void;
declare function sigajiKarOptionsHtml(list: KaryawanPayroll[], emptyLabel?: string): string;
declare function sigajiDataAction(action: string, data?: Record<string, unknown>): string;
declare function sigajiEmptyState(opts: Record<string, unknown> | string): string;
declare function populateSelects(): void;
declare function sigajiNormalizeSiklusGaji(v?: string): string;
declare function sigajiSiklusGajiSortRank(v?: string): number;
declare function normalizeHariGaji(v?: string | number): number;
declare function siklusBpjsUpahSebulan(siklus: string, rate: number, hariKerja?: number): number;
declare function siklusBuildPays(
  k: KaryawanPayroll,
  p: { start?: string; end?: string; bayar?: string },
  hariKerja: number,
  libur: Record<string, boolean>,
  absensi?: Record<string, string>
): Array<{ tgl: string; upah: number; parsial?: boolean }>;
declare function pecahPotonganCadangan(
  pays: Array<{ tgl: string; upah: number }>,
  totalPot: number
): {
  items: Array<{ tgl: string; upah: number; potongan: number; dibayar: number; parsial?: boolean }>;
  sisaPotongan: number;
};
declare function liburSetFrom(list: unknown): Record<string, boolean>;
declare function sigajiTanggalAcuanPeriode(p: Periode | null | undefined): string;
declare function aturanPajakUntukTanggal(tanggal?: string): {
  id: string;
  ptkp?: Record<string, number>;
  ter?: { A?: Array<[number, number]>; B?: Array<[number, number]>; C?: Array<[number, number]> };
  progresif?: { bjRate?: number; bjCap?: number; lapis?: Array<{ sampai: number; rate: number }> };
  pesangon?: Array<{ cap: number; rate: number }>;
} | null;
declare function aturanOverrideUntukTanggal(tanggal?: string): {
  ter_custom?: Record<string, Record<number, number>> | null;
  ptkp_nilai?: Record<string, number> | null;
};
declare function bpjsKomponenDef(key: string, tanggal?: string): { pct: number; basis: number | null; lbl?: string };
declare var SIGAJI_JKK_TINGKAT: Array<{ id: string; lbl: string; pct: number }>;
declare function sigajiJkkTingkatDef(id?: string): { id: string; lbl: string; pct: number };
declare function sigajiJkkTingkatPerusahaan(): { id: string; lbl: string; pct: number };
declare function batasUpahJPUntukTanggal(tanggal?: string): number;
declare function masaKerjaBulanSampai(k: KaryawanPayroll, sampaiIso?: string): number;
declare function kuotaCutiDasar(k: KaryawanPayroll | null | undefined, yr?: number | string): number;
declare function bawaCutiTahunLalu(k: KaryawanPayroll | null | undefined, yr?: number | string): number;
declare function kuotaCutiKaryawan(k: KaryawanPayroll | null | undefined, yr?: number | string): number;
declare function sigajiCutiTahunAbsensiLengkap(yr?: number | string): boolean;
declare function sigajiKunciSisaCutiTahun(yr?: number | string, list?: KaryawanPayroll[]): number;
declare function sigajiHapusSisaCutiTahun(yr?: number | string, list?: KaryawanPayroll[]): void;
declare function sigajiKunciSisaCutiDariPeriode(p: Periode | null | undefined): void;
declare function sigajiTahunCutiDitutupPeriode(p: Periode | null | undefined): number;
declare function bulanKerjaPajakTahun(k: KaryawanPayroll, thn: number | string, tglAkhirIso?: string): number;
declare function getPphYtdAwal(
  k: KaryawanPayroll | null | undefined,
  thn: number | string
): { bruto: number; pph: number; sd_bulan: number; iuran_jht_jp: number; tidak_ada: boolean; sumber: '' | 'pt_lama' | 'manual' };
declare function normalizePphYtdSumber(v?: string | null): '' | 'pt_lama' | 'manual';
declare function setPphYtdAwal(
  k: KaryawanPayroll | null | undefined,
  thn: number | string,
  bruto?: number,
  pph?: number,
  sdBulan?: number,
  iuranJhtJp?: number,
  tidakAda?: boolean,
  sumber?: string
): void;
declare function sigajiKarPerluSaldoPphLama(k: KaryawanPayroll | null | undefined, thn?: number | string): boolean;
declare function periodePakaiRekonsiliasiTahunan(p: Periode | null | undefined): boolean;
declare function dasarUpahTHR(k: KaryawanPayroll): number;
declare function dasarUpahLemburSebulan(k: KaryawanPayroll): number;
declare function jumlahTunjanganTetap(k: KaryawanPayroll): number;
declare function sigajiKunciEraOverrideLama(): string;
declare function sigajiPesanBerlakuOverride(): string;
declare function sigajiTanggalHariIni(): string;
declare function saveAll(opts?: { delta?: boolean }): void;
declare function pulihkanKar(nik: string): void;
declare function hapusKarPermanen(nik: string): void;
declare function sigajiToastUndo(msg: string, label: string, fn: () => void): void;
declare function sigajiOutboxCountChanged(n?: number): void;
declare function sigajiOutboxMemRefs(): Record<string, unknown> | null;
declare var sigajiCloudDelta:
  | {
      explodePayload(p: unknown, opts?: unknown): unknown[];
      explodePayloadIds?(p: unknown, ids: string[], opts?: unknown): unknown[];
      stableStringify(v: unknown): string;
      applyEntityToMemory(mem: unknown, e: unknown, data: unknown): void;
      markDirtyAbsensi?(nik: string, dateIso: string): void;
      markDirtyTunjVar?(periodeNama: string, nik: string, kolomId: string): void;
      markDirtyAuditLog?(entry?: unknown): void;
      ensureAuditEntryId?(e: unknown): string;
      markDirtyFull?(): void;
      sanitizeBaselineForCloud?(row: unknown): unknown;
      hasScopedDirty?(): boolean;
      peekDirty?(): { full: boolean; ids: string[] };
      clearDirty?(): void;
      planFromOutbox?(entries: unknown[], base: unknown, types?: string[]): unknown;
    }
  | undefined;
declare function getPayloadForCloud(): unknown;
declare function sigajiCanUploadCloudPayload(): boolean;
declare function sigajiQueueCloudSave(): void;
declare function canEditAbsensiPadaTanggalIso(iso: string): boolean;
/** Outbox perubahan lokal yang belum sampai awan (js/outbox.js). */
declare var sigajiOutbox:
  | {
      catat(): number;
      selesai(dibangunPada?: number): void;
      putar(): number;
      tandaiBasis(sejak?: number): void;
      jumlah(): number;
      reset(): void;
      adaBasis(): boolean;
      isi?(): unknown[];
    }
  | undefined;
declare function toast(msg: string): void;
/** True bila data periode sudah di memori; jika belum, mulai muat arsip. */
declare function sigajiNeedPeriodeData(pNama: string): boolean;
declare function sigajiPeriodeDataReady(pNama: string, nik?: string): boolean;
declare function openModal(id: string): void;
declare function closeModal(id: string): void;
declare function escapeHtml(s: unknown): string;
declare function escapeAttr(s: unknown): string;
declare function karyawanSortedAll(): Array<Record<string, unknown>>;
declare function renderKar(): void;
declare function renderPenggajian(): void;
declare function renderPPH(): void;
declare function updatePTKPVal(): void;
/** Data PHK / resign di karyawan (k.phk). Nilai override bisa teks dari impor — baca via sigajiRp. */
interface PhkData {
  alasan?: string;
  sisa_cuti_hari?: number | string;
  up_manual?: Rupiah;
  upmk_manual?: Rupiah;
  uph_manual?: Rupiah;
  uph_tambahan?: Rupiah;
  pisah?: Rupiah;
  /** true bila uang pisah sudah diatur di PK/PP/PKB, termasuk nominal Rp0. */
  pisah_diatur?: boolean;
  keterangan?: string;
}
interface HasilPesangon {
  ok: boolean;
  pesan?: string;
  /** Upah dasar pesangon (gapok + tunjangan tetap). */
  dasar: number;
  /** Masa kerja (bulan). */
  mk: number;
  bUp: number;
  bUpmk: number;
  up: number;
  upmk: number;
  uph: number;
  pisah: number;
  total: number;
  sisaCuti: number;
  sisaCutiAuto: number;
  uphCuti?: number;
  opt: { f?: number | null; uphOnly?: boolean; manual?: boolean; [key: string]: unknown } | null;
  /** Pengali uang pesangon. */
  faktor?: number | null;
  /** Pengali uang penghargaan masa kerja. */
  faktorUpmk?: number | null;
}
declare function hitungPesangon(k: KaryawanPayroll): HasilPesangon;

interface SigajiUser {
  username?: string;
  email?: string;
  password?: string;
  role?: string;
  nama?: string;
  nik?: string | null;
  aktif?: boolean;
  cabangId?: string;
}
interface Cabang {
  id: string;
  nama: string;
  kode?: string;
  npwp?: string;
  nitku?: string;
  alamat?: string;
  /** Angka tunggal lama, atau peta tahun ke rupiah. */
  umk?: Rupiah | Record<string, Rupiah>;
  aktif?: boolean;
}
declare var users: SigajiUser[];
/** Hak akses: nama role → daftar id modul. */
declare var roles: Record<string, string[]>;
declare var cabang: Cabang[];
declare var notifikasi: Array<Record<string, any>>;
declare var tenantLicense: { maxEmployees: number; planLabel: string; multiBranchEnabled: boolean; maxBranches: number };
declare var bmState: Record<string, any>;
declare const DB_KEY: string;

/**
 * Kode UI lama mengakses properti elemen hasil querySelector tanpa cast.
 * Dilonggarkan untuk properti DOM umum saja; nama properti lain tetap dicek.
 */
interface Element {
  style: CSSStyleDeclaration;
  dataset: DOMStringMap;
  value?: any;
  checked?: boolean;
  disabled?: boolean;
  src?: string;
  options?: HTMLOptionsCollection;
  selectedIndex?: number;
  files?: FileList | null;
  focus(): void;
  click(): void;
  blur(): void;
}

interface SigajiIdbStore {
  available(): boolean;
  get(key: string): Promise<any>;
  put(key: string, value: unknown): Promise<unknown>;
  del(key: string): Promise<unknown>;
}

interface Window {
  /** Fungsi diekspor ke window untuk onclick / modul lain (script tag tanpa bundler). */
  [key: string]: any;
  SIGAJI_CLOUD_ONLY_MODE?: boolean;
  sigajiIdb?: SigajiIdbStore;
  getPTKPTable?: Function;
  nilaiPTKP?: Function;
  fmtPTKPVal?: Function;
  isJkPerempuan?: Function;
  isSigajiAdminUser?: Function;
  canEditPtkpStatus?: Function;
  applyPtkpFieldState?: Function;
  togglePtkpFemaleOverride?: Function;
  onJkChange?: Function;
  openPtkpJanuariModal?: Function;
  simpanPtkpJanuari?: Function;
  isNamaPeriodeJanuari?: Function;
}

/** Hasil hitungGaji — field utama untuk slip & laporan. */
interface HitungGajiResult {
  gapokEff: number;
  gapokFull: number;
  gapokRate?: number;
  siklusGaji?: string;
  siklusUnits?: number;
  gapokBpjs?: number;
  jadwalBayar?: {
    items: Array<{ tgl: string; upah: number; potongan: number; dibayar: number; parsial?: boolean }>;
    sisaPotongan: number;
  } | null;
  grossPPh: number;
  brutoTH: number;
  pph: number;
  terRate?: number;
  aturanId?: string;
  ptkpStatus?: string;
  pphTanpaThr: number;
  pphAtasThr: number;
  refundPphBawa?: number;
  neto: number;
  netoRegular: number;
  thrBruto: number;
  isPR?: boolean;
  isMasaPajakTerakhir?: boolean;
  periodeAdaTHR?: boolean;
  reconciliation?: {
    brutoYTD: number;
    pphYTD: number;
    saldoAwalBruto?: number;
    saldoAwalPph?: number;
    saldoAwalIuran?: number;
    saldoSdBulan?: number;
    brutoDariPeriode?: number;
    pphDariPeriode?: number;
    opsiLebihBayar?: string;
    isPajakTerakhir?: boolean;
    brutoTahunan: number;
    pphTahunan: number;
    pkpTahunan?: number;
    iuranTahunan?: number;
    pphBulanIni?: number;
    lebihBayar: number;
    kurangBayar: number;
    tipePeriode: string;
    reason: string;
    tglBerhenti?: string;
  } | null;
  bpjs: Record<string, number>;
  /** Tunjangan yang ikut basis BPJS / gross PPh / take home. */
  tBPJS: number;
  /** Tunjangan tetap sebulan penuh, sebelum prorata. */
  tBPJSFull?: number;
  /** Upah yang ditulis ke file SIPP. */
  bpjsUpahTk?: number;
  /** Upah yang ditulis ke file e-Dabu. */
  bpjsUpahKes?: number;
  tGross: number;
  tTH: number;
  tItems: Array<Record<string, unknown> & { eff: number; inTH: boolean }>;
  natKP: number;
  natNKP: number;
  /** Lembur (rupiah). */
  lb: number;
  bpjsPrsNatKP: number;
  koreksiAbsensi: { total: number; details: Array<{ label: string; nilai: number }> };
  pr?: ProrataEntry;
  thrObj?: Record<string, unknown> | null;
  phk?: {
    /** 'resign' | 'phk' */
    mode: string;
    tgl: string;
    items: Array<{ nama: string; nilai: number }>;
    bruto: number;
    pphFinal: number;
    pphFinalBase: number;
  } | null;
  potKehadiran: { total: number; details: Array<{ label: string; nilai: number }>; gajiHarian?: number };
  potT: number;
  pphRet: number;
  /** Lebih bayar PPh rekonsiliasi yang dikembalikan ke THP (0 bila carryover). */
  refundPph: number;
  totalPot: number;
  bebanPrs: number;
  grossPPhRegular: number;
}

interface RincianCutiItem {
  tgl: string;
  hariKerja: boolean;
  cutiBersama: boolean;
  namaLibur: string;
  diAbsensi: boolean;
  tahunLalu: boolean;
  hitung: 'manual' | 'cuti_bersama' | 'tidak';
}

interface RincianCuti {
  items: RincianCutiItem[];
  manual: number;
  cb: number;
  total: number;
}

interface GajiTemplate {
  id: string;
  nama?: string;
  jabatan?: string;
  grade?: string;
  /** umk_cabang = gaji pokok dari UMK lokasi karyawan; nominal = angka tetap di template. */
  gapok_dari?: 'umk_cabang' | 'nominal';
  gapok?: Rupiah;
  siklus_gaji?: string;
  tunjangan?: KaryawanPayroll['tunjangan'];
  potongan?: KaryawanPayroll['potongan'];
}

interface KaryawanPayroll {
  nik: string;
  nama?: string;
  jk?: string;
  hp?: string;
  email?: string;
  npwp?: string;
  ktp?: string;
  /** Nomor peserta BPJS Ketenagakerjaan (KPJ). */
  bpjs_kpj?: string;
  /** Nomor kartu BPJS Kesehatan (JKN-KIS). */
  bpjs_kes_kartu?: string;
  aktif?: boolean;
  gapok: Rupiah;
  siklus_gaji?: 'bulanan' | 'harian' | 'mingguan' | string;
  hari_gaji?: number;
  ptkp: string;
  /** Tanggal mulai status PTKP yang sekarang. Sebelumnya ada di ptkp_riwayat. */
  ptkp_berlaku?: string;
  ptkp_riwayat?: Array<{ berlakuMulai: string; ptkp: string }>;
  masuk?: string;
  tgl_berhenti?: string;
  /** ISO mulai istirahat panjang 30 hari (UU 27/2026 Pasal 118). */
  istirahat_panjang_mulai?: string;
  /** ISO — karyawan di sampah (pulihkan ≤ 30 hari). */
  dihapusPada?: string;
  /** Penanda internal saat membersihkan sampah kedaluwarsa. */
  _buang?: boolean;
  cabangId?: string;
  cabang?: string;
  mutasi_payroll_efektif?: string;
  phk?: PhkData;
  tipe_kerja?: string;
  dept?: string;
  jabatan?: string;
  /** Golongan/grade opsional — kunci template gaji bersama jabatan. */
  grade?: string;
  status?: string;
  agama?: string;
  alamat?: string;
  atasan?: string;
  lokasi?: string;
  bank?: string;
  norek?: string;
  reknam?: string;
  /** Baris baru di form karyawan yang belum disimpan. */
  _new?: boolean;
  /** Karyawan baru: isi komponen dari template tanpa konfirmasi. */
  _gajiTplFresh?: boolean;
  /** Id template gaji yang terakhir diterapkan. */
  _gajiTplId?: string;
  mutasi_riwayat?: Array<Record<string, any>>;
  tunjangan?: Array<{
    nama: string;
    nilai: Rupiah;
    tipe: string;
    thr_ikut?: boolean;
    prorata_ikut?: boolean;
  }>;
  potongan?: Array<{ nama: string; nilai: Rupiah; ket?: string }>;
  natura?: Array<{ nama: string; nilai: Rupiah; kp?: boolean }>;
  bpjs_aktif?: Record<string, boolean>;
  bpjs_manual?: Record<string, Rupiah>;
  pph_return?: { nilai?: Rupiah; ket?: string };
  pph_ytd_awal?: Record<string, { bruto?: number; pph?: number; sd_bulan?: number; iuran_jht_jp?: number; tidak_ada?: boolean; sumber?: 'pt_lama' | 'manual' | string }>;
  pph_lebih_bayar_bawa?: { tahun?: number; nilai?: number; sumberTahun?: number };
  /** Sisa hak cuti dasar per tahun kalender, diisi saat periode 31 Des dikunci. */
  cuti_sisa_tahun?: Record<string, number>;
}
