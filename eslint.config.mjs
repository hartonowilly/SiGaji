import js from '@eslint/js';
import globals from 'globals';
import noUnsafeInnerhtml from './eslint-rules/no-unsafe-innerhtml.mjs';

/** Global browser SiGaji (script tags, tanpa bundler). */
const sigajiGlobals = {
  perusahaan: 'readonly',
  periodes: 'readonly',
  hariLibur: 'readonly',
  masterCuti: 'readonly',
  absensi: 'readonly',
  prorata: 'readonly',
  thrManual: 'readonly',
  lembur: 'readonly',
  karSnapshot: 'readonly',
  karyawan: 'readonly',
  tunjVarBulan: 'readonly',
  tunjVarLabels: 'readonly',
  approvals: 'readonly',
  notifikasi: 'readonly',
  TER_A: 'readonly',
  TER_B: 'readonly',
  TER_C: 'readonly',
  BPJS_DEF: 'readonly',
  SIGAJI_JKK_TINGKAT: 'readonly',
  sigajiJkkTingkatDef: 'readonly',
  sigajiJkkTingkatPerusahaan: 'readonly',
  DEFAULT_PTKP: 'readonly',
  PTKP_KEYS: 'readonly',
  MODULES: 'readonly',
  fmt: 'readonly',
  toast: 'writable',
  saveAll: 'readonly',
  nilaiPTKP: 'readonly',
  getPTKPTable: 'readonly',
  document: 'readonly',
  window: 'readonly',
  console: 'readonly',
  escapeHtml: 'readonly',
  escapeAttr: 'readonly',
  escNik: 'readonly',
  sigajiFetchJson: 'readonly',
  sigajiApiToast: 'readonly',
  sigajiSetTbodyRows: 'readonly',
  sigajiDataAction: 'readonly',
  sigajiSameId: 'readonly',
  sigajiCatchWarn: 'readonly',
};

const sigajiPlugin = {
  rules: {
    'no-unsafe-innerhtml': noUnsafeInnerhtml,
  },
};

/** Aturan umum modul legacy (banyak global dari script tag). */
const legacyJsRules = {
  'no-undef': 'off',
  'no-global-assign': 'off',
  'no-redeclare': 'warn',
  'no-empty': 'warn',
  'no-unused-vars': [
    'warn',
    { argsIgnorePattern: '^_', caughtErrors: 'none', caughtErrorsIgnorePattern: '^_' },
  ],
  eqeqeq: ['warn', 'always', { null: 'ignore' }],
  'sigaji/no-unsafe-innerhtml': 'warn',
};

export default [
  {
    ignores: ['js/vendor/**', '_archive/**', 'node_modules/**', 'sigaji_mobile/**', 'tests/e2e-smoke.mjs'],
  },
  js.configs.recommended,
  {
    files: ['js/**/*.js'],
    plugins: { sigaji: sigajiPlugin },
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: { ...globals.browser, ...sigajiGlobals },
    },
    rules: legacyJsRules,
  },
  /** Registry global — dipakai modul lain lewat script tag. */
  {
    files: ['js/constants.js', 'js/pajak-aturan.js', 'js/ptkp.js', 'js/storage.js', 'js/periode-pola.js'],
    rules: {
      'no-unused-vars': 'off',
      'no-redeclare': 'off',
    },
  },
  /** Fungsi dipanggil dari HTML / event delegation — bukan dead code. */
  {
    files: [
      'js/modules/**/*.js',
      'js/pesangon.js',
      'js/cloud-sync.js',
      'js/cloud-tables.js',
      'js/sigaji-icons.js',
    ],
    rules: {
      'no-unused-vars': 'off',
    },
  },
  /** Inti payroll + modul data dinamis: innerHTML tidak aman = error. */
  {
    files: [
      'js/modules/app-core.js',
      'js/modules/app-hr-tunjvar.js',
      'js/modules/app-access.js',
      'js/modules/app-auth.js',
      'js/modules/app-sys.js',
      'js/modules/app-master.js',
      'js/modules/app-hr.js',
      'js/modules/app-hr-komponen.js',
      'js/modules/app-hr-payroll.js',
      'js/pesangon.js',
    ],
    rules: {
      'sigaji/no-unsafe-innerhtml': 'error',
    },
  },
  {
    files: ['tests/**/*.mjs', 'scripts/**/*.js', 'scripts/**/*.mjs', 'eslint.config.mjs'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: globals.node,
    },
    rules: {
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },
  /** Callback page.evaluate berjalan di halaman SiGaji. */
  {
    files: ['tests/visual/**/*.mjs'],
    languageOptions: {
      globals: Object.assign({}, globals.browser, {
        karyawan: 'writable',
        periodes: 'writable',
        absensi: 'writable',
        perusahaan: 'readonly',
        enterAppWithUser: 'readonly',
        showPg: 'readonly',
      }),
    },
  },
];
