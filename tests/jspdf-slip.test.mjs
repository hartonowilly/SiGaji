/**
 * Pustaka PDF slip: dari /js/vendor, bukan CDN yang bisa gagal.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function assert(name, cond) {
  if (!cond) throw new Error('FAIL: ' + name);
  console.log('OK: ' + name);
}

const vendor = path.join(ROOT, 'js', 'vendor', 'jspdf.umd.min.js');
assert('file vendor jspdf ada', fs.existsSync(vendor));
const vsrc = fs.readFileSync(vendor, 'utf8');
assert('vendor adalah jsPDF', vsrc.indexOf('jsPDF') >= 0);
assert('vendor UMD menempel ke jspdf', vsrc.indexOf('jspdf={}') >= 0);

const tpl = fs.readFileSync(path.join(ROOT, 'index.template.html'), 'utf8');
assert('index memakai vendor lokal', tpl.indexOf('src="/js/vendor/jspdf.umd.min.js"') >= 0);
assert('index tidak memakai CDN jspdf', tpl.indexOf('cdnjs.cloudflare.com/ajax/libs/jspdf') < 0);

const slip = fs.readFileSync(path.join(ROOT, 'js/modules/app-slip.js'), 'utf8');
assert('pembuat PDF lewat sigajiNewJsPdf', /function sigajiNewJsPdf/.test(slip));
assert('slip tidak new window.jspdf langsung', !/new window\.jspdf\.jsPDF/.test(slip));
assert('ensureJsPdf memuat vendor', slip.indexOf("s.src='/js/vendor/jspdf.umd.min.js'") >= 0);

const auth = fs.readFileSync(path.join(ROOT, 'js/modules/app-auth.js'), 'utf8');
assert('kirim Telegram menunggu PDF', auth.indexOf('ensureJsPdfPromise') >= 0);

console.log('jspdf-slip.test.mjs: all passed');
