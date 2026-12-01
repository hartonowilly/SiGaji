/* SiGaji — tunjangan variabel bulanan (dipisah dari app-hr.js) */
function tunjVarAktifInp() {
  var a = typeof document !== 'undefined' ? document.activeElement : null;
  if (!a || !a.classList || !a.classList.contains('tunjvar-inp')) return null;
  return a;
}
function tunjVarCommitCell(nik, colId, rawVal) {
  setTunjVarNilai(nik, colId, rawVal);
}
function tunjVarFocusNextRow(inp) {
  if (!inp || !inp.closest) return;
  var td = inp.closest('td');
  var tr = inp.closest('tr');
  if (!td || !tr || !tr.parentElement) return;
  var col = Array.prototype.indexOf.call(tr.children, td);
  var next = tr.nextElementSibling;
  if (!next) return;
  var nextTd = next.children[col];
  var nextInp = nextTd && nextTd.querySelector('input.tunjvar-inp');
  if (nextInp) {
    try {
      nextInp.focus();
    } catch (eF) {
      void eF;
    }
  }
}
function sigajiTunjVarCellIsEditing(nik, colId) {
  var a = tunjVarAktifInp();
  if (!a) return false;
  return String(a.getAttribute('data-nik') || '') === String(nik) && String(a.getAttribute('data-col-id') || '') === String(colId);
}
function sigajiTunjVarIsEditingAny() {
  return !!tunjVarAktifInp();
}
if (typeof window !== 'undefined') {
  window.sigajiTunjVarCellIsEditing = sigajiTunjVarCellIsEditing;
  window.sigajiTunjVarIsEditingAny = sigajiTunjVarIsEditingAny;
  window.tunjVarFocusNextRow = tunjVarFocusNextRow;
}
function renderTunjVarColEditor() {
  var wrap = document.getElementById('tunjvar-col-editor');
  if (!wrap) return;
  var cols = getTunjVarColumnsResolved();
  var biasa = cols.filter(function (c) {
    return typeof isTunjVarBonusPrinsipalCol !== 'function' || !isTunjVarBonusPrinsipalCol(c);
  });
  var prinsip = cols.filter(function (c) {
    return typeof isTunjVarBonusPrinsipalCol === 'function' && isTunjVarBonusPrinsipalCol(c);
  });
  var biasaHtml =
    '<div class="fl flex-wrap gap-md items-end">' +
    biasa
      .map(function (c) {
        return (
          '<div class="fg m-0 min-w-160"><label class="font-10">Nama kolom</label><div class="fl items-center" style="gap:4px">' +
          '<input class="comp-inp flex-1 font-12" value="' +
          escapeHtml(c.nama) +
          '" placeholder="Nama"' +
          sigajiDataAction('set-tunjvar-nama', { 'col-id': c.id }) +
          '>' +
          (cols.length > 1
            ? '<button type="button" class="btn btn-xs btn-r" title="Hapus kolom"' +
              sigajiDataAction('hapus-tunjvar-col', { 'col-id': c.id }) +
              '>&#10007;</button>'
            : '') +
          '</div></div>'
        );
      })
      .join('') +
    '</div>';
  var prinsipHtml =
    '<div class="tunjvar-prinsip-box mt-sm">' +
    '<div class="font-10 fw-700 mb-xs">Prinsipal bonus (tampil di slip: Bonus — nama)</div>' +
    '<div class="fl flex-wrap gap-xs items-center mb-xs">' +
    prinsip
      .map(function (c) {
        return (
          '<span class="bdg b-ok fl items-center gap-xs">' +
          escapeHtml(c.nama) +
          (cols.length > 1
            ? '<button type="button" class="btn btn-xs btn-r" title="Hapus prinsipal"' +
              sigajiDataAction('hapus-tunjvar-col', { 'col-id': c.id }) +
              '>&#10007;</button>'
            : '') +
          '</span>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="fl gap-xs items-end flex-wrap">' +
    '<div class="fg m-0 min-w-160"><label class="font-10">Nama prinsipal</label>' +
    '<input class="comp-inp font-12" id="tunjvar-prinsip-nama" placeholder="mis. PT Maju" maxlength="60"></div>' +
    '<button type="button" class="btn btn-sm btn-out" data-sigaji-action="invoke" data-fn="addPrinsipalBonusColumn">+ Prinsipal</button>' +
    '</div>' +
    '<div class="u-muted-10 mt-xs">Isi nominal per prinsipal di tabel. Kolom Bonus terisi otomatis (jumlah prinsipal) dan tidak dihitung lagi di gaji (hindari dobel).</div>' +
    '</div>';
  var html = biasaHtml + prinsipHtml;
  wrap.innerHTML = html;
}
function setTunjVarColNama(id, nama) {
  var cols = tunjVarColumns || [];
  var c = cols.find(function (x) {
    return x.id === id;
  });
  if (c) c.nama = String(nama || '').trim() || c.nama;
  syncTunjVarLabelsFromColumns();
  saveAll();
  renderTunjVariabelBulan();
  renderPenggajian(true);
}
function addPrinsipalBonusColumn() {
  var inp = document.getElementById('tunjvar-prinsip-nama');
  var nama = inp && inp.value ? String(inp.value).trim() : '';
  if (!nama) {
    toast('Isi nama prinsipal');
    return;
  }
  if (!tunjVarColumns) tunjVarColumns = [];
  var ada = tunjVarColumns.some(function (c) {
    return (
      typeof isTunjVarBonusPrinsipalCol === 'function' &&
      isTunjVarBonusPrinsipalCol(c) &&
      String(c.nama || '').toLowerCase() === nama.toLowerCase()
    );
  });
  if (ada) {
    toast('Prinsipal itu sudah ada');
    return;
  }
  tunjVarColumns.push({
    id: 'bp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    nama: nama,
  });
  if (inp) inp.value = '';
  syncTunjVarLabelsFromColumns();
  saveAll();
  renderTunjVariabelBulan();
  renderPenggajian(true);
  toast('Prinsipal ditambahkan — isi nominal di tabel');
}
function addTunjVarColumn() {
  if (!tunjVarColumns) tunjVarColumns = [];
  var n = tunjVarColumns.length + 1;
  tunjVarColumns.push({
    id: 'tv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
    nama: 'Tunjangan ' + n,
  });
  syncTunjVarLabelsFromColumns();
  saveAll();
  renderTunjVariabelBulan();
  toast('Kolom ditambahkan');
}
function hapusTunjVarColumn(id) {
  if (!tunjVarColumns || tunjVarColumns.length <= 1) {
    toast('Minimal satu kolom');
    return;
  }
  if (!confirm('Hapus kolom ini beserta nilai terkait di semua periode?')) return;
  tunjVarColumns = tunjVarColumns.filter(function (x) {
    return x.id !== id;
  });
  var pn, s;
  for (pn in tunjVarBulan) {
    if (!tunjVarBulan[pn]) continue;
    for (s in tunjVarBulan[pn]) {
      if (tunjVarBulan[pn][s] && tunjVarBulan[pn][s][id] !== undefined)
        delete tunjVarBulan[pn][s][id];
    }
  }
  syncTunjVarLabelsFromColumns();
  saveAll();
  renderTunjVariabelBulan();
  renderPenggajian(true);
  toast('Kolom dihapus');
}
function tunjVarNilaiSelTampil(r, c, cols, skipLump) {
  var v = sigajiRp(r && r[c.id]);
  if (isNaN(v)) v = 0;
  if (
    skipLump &&
    typeof isTunjVarBonusLumpCol === 'function' &&
    isTunjVarBonusLumpCol(c) &&
    typeof sumTunjVarBonusPrinsipal === 'function'
  ) {
    return sumTunjVarBonusPrinsipal(r, cols);
  }
  return v;
}
function refreshTunjVarTotals() {
  var pn = PA().nama;
  var cols = getTunjVarColumnsResolved();
  var Lsum = {};
  cols.forEach(function (c) {
    Lsum[c.id] = 0;
  });
  if (!tunjVarBulan[pn]) return;
  var grandRows = 0;
  karyawan.forEach(function (k) {
    var r = tunjVarBulan[pn][k.nik] || {};
    var skipLump = typeof tunjVarPunyaBonusPrinsipal === 'function' && tunjVarPunyaBonusPrinsipal(r, cols);
    var sum = 0;
    cols.forEach(function (c) {
      var v = tunjVarNilaiSelTampil(r, c, cols, skipLump);
      var skipAdd =
        skipLump && typeof isTunjVarBonusLumpCol === 'function' && isTunjVarBonusLumpCol(c);
      if (!skipAdd) {
        Lsum[c.id] += v;
        sum += v;
      } else {
        Lsum[c.id] += v;
      }
      var inp = document.querySelector(
        'input.tunjvar-inp[data-nik="' + k.nik + '"][data-col-id="' + c.id + '"]'
      );
      if (inp && inp instanceof HTMLInputElement && typeof isTunjVarBonusLumpCol === 'function' && isTunjVarBonusLumpCol(c)) {
        var lockedNow = typeof isPeriodeLocked === 'function' && isPeriodeLocked(pn);
        if (skipAdd) {
          if (typeof formatRpInputNum === 'function') inp.value = formatRpInputNum(v);
          inp.setAttribute('readonly', 'readonly');
          inp.disabled = true;
          inp.classList.add('tunjvar-inp-auto');
          inp.title = 'Jumlah otomatis dari bonus prinsipal';
        } else {
          inp.removeAttribute('readonly');
          inp.disabled = !!lockedNow;
          inp.classList.remove('tunjvar-inp-auto');
          inp.removeAttribute('title');
        }
      }
    });
    var el = document.querySelector('[data-tunjvar-sum="' + k.nik + '"]');
    if (el) el.textContent = fmt(sum);
    grandRows += sum;
  });
  var foot = document.getElementById('tunjvar-foot');
  if (foot) {
    var parts = cols.map(function (c) {
      var nm =
        typeof isTunjVarBonusLumpCol === 'function' && isTunjVarBonusLumpCol(c)
          ? c.nama + ' (total)'
          : c.nama;
      return '<strong>' + escapeHtml(nm) + '</strong> ' + fmt(Lsum[c.id] || 0);
    });
    foot.innerHTML =
      'Ringkasan periode ini: ' +
      parts.join(' · ') +
      ' · Total keseluruhan <strong>' +
      fmt(grandRows) +
      '</strong>';
  }
}
var __tunjVarPgTimer = null;
function tunjVarJadwalHitungGaji() {
  if (__tunjVarPgTimer) clearTimeout(__tunjVarPgTimer);
  __tunjVarPgTimer = setTimeout(function () {
    __tunjVarPgTimer = null;
    if (typeof renderPenggajian === 'function') renderPenggajian(true);
  }, 400);
}
function setTunjVarNilai(nik, vKey, val) {
  var p = typeof PA === 'function' ? PA() : null;
  var pn = p && p.nama;
  if (!pn) return;
  if (typeof isPeriodeLocked === 'function' && isPeriodeLocked(pn)) return;
  var cols = typeof getTunjVarColumnsResolved === 'function' ? getTunjVarColumnsResolved() : [];
  var colTulis = cols.find(function (c) {
    return c && c.id === vKey;
  });
  if (
    colTulis &&
    typeof isTunjVarBonusLumpCol === 'function' &&
    isTunjVarBonusLumpCol(colTulis) &&
    typeof tunjVarPunyaBonusPrinsipal === 'function' &&
    tunjVarPunyaBonusPrinsipal((tunjVarBulan[pn] || {})[nik] || {}, cols)
  ) {
    refreshTunjVarTotals();
    return;
  }
  if (!tunjVarBulan[pn]) tunjVarBulan[pn] = {};
  if (!tunjVarBulan[pn][nik]) tunjVarBulan[pn][nik] = {};
  var n = Math.max(0, parseRpInput(val));
  if (tunjVarBulan[pn][nik][vKey] === n) {
    refreshTunjVarTotals();
    return;
  }
  tunjVarBulan[pn][nik][vKey] = n;
  var lumpCleared =
    typeof tunjVarKosongkanBonusLumpJikaPrinsipal === 'function'
      ? tunjVarKosongkanBonusLumpJikaPrinsipal(tunjVarBulan[pn][nik], cols)
      : [];
  try {
    if (window.sigajiCloudDelta && window.sigajiCloudDelta.markDirtyTunjVar) {
      window.sigajiCloudDelta.markDirtyTunjVar(pn, nik, vKey);
      (lumpCleared || []).forEach(function (idLump) {
        window.sigajiCloudDelta.markDirtyTunjVar(pn, nik, idLump);
      });
    }
  } catch (eTv) {
    if (typeof sigajiCatchWarn === 'function') sigajiCatchWarn('js/modules/app-hr-tunjvar.js', eTv);
  }
  saveAll({delta:true});
  refreshTunjVarTotals();
  tunjVarJadwalHitungGaji();
}
function salinTunjVarDariPeriodeLalu() {
  var pn = PA().nama;
  var prev = prevPeriodeChrono(pn);
  if (!prev) {
    toast('Tidak ada periode sebelumnya di data');
    return;
  }
  if (!confirm('Salin nilai tunjangan variabel dari "' + prev + '" ke periode aktif "' + pn + '"?'))
    return;
  if (!tunjVarBulan[pn]) tunjVarBulan[pn] = {};
  var src = tunjVarBulan[prev] || {};
  karyawan.forEach(function (k) {
    if (src[k.nik]) tunjVarBulan[pn][k.nik] = JSON.parse(JSON.stringify(src[k.nik]));
  });
  saveAll();
  renderPenggajian();
  toast('Disalin dari ' + prev);
}
function ensureXlsxForTunjVar(cb) {
  if (typeof ensureXLSX === 'function') {
    ensureXLSX(cb);
    return;
  }
  if (typeof XLSX !== 'undefined') {
    cb();
    return;
  }
  toast('Pustaka Excel belum dimuat');
}
function exportTunjVarExcelTemplate() {
  ensureXlsxForTunjVar(function () {
    var p = PA(),
      pn = p.nama;
    var cols = getTunjVarColumnsResolved();
    var listK = karyawanListPeriode(p);
    var hdr = ['NIK', 'Nama'].concat(
      cols.map(function (c) {
        return c.nama;
      })
    );
    var aoa = [hdr];
    listK.forEach(function (k) {
      var r = (tunjVarBulan[pn] || {})[k.nik] || {};
      var row = [k.nik, k.nama];
      cols.forEach(function (c) {
        var skipLump =
          typeof tunjVarPunyaBonusPrinsipal === 'function' && tunjVarPunyaBonusPrinsipal(r, cols);
        var v = tunjVarNilaiSelTampil(r, c, cols, skipLump);
        row.push(isNaN(v) ? 0 : v);
      });
      aoa.push(row);
    });
    var ws = XLSX.utils.aoa_to_sheet(aoa);
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TunjVar');
    var fn =
      'TunjVar_' +
      pn.replace(/[^\w\d]+/g, '_') +
      '_' +
      new Date().toISOString().split('T')[0] +
      '.xlsx';
    if (typeof sigajiWriteXlsx === 'function') sigajiWriteXlsx(wb, fn);
    else XLSX.writeFile(wb, fn);
    toast('Template diunduh — isi kolom nilai lalu Import Excel');
  });
}
function importTunjVarExcel(inp) {
  var f = inp && inp.files && inp.files[0];
  if (!f) return;
  ensureXlsxForTunjVar(function () {
    var reader = new FileReader();
    reader.onload = function (ev) {
      try {
        var wb = XLSX.read(ev.target.result, { type: 'array' });
        var sh = wb.Sheets[wb.SheetNames[0]];
        if (!sh) {
          toast('Sheet kosong');
          inp.value = '';
          return;
        }
        var rows = XLSX.utils.sheet_to_json(sh, { header: 1, defval: '' });
        if (!rows.length || rows.length < 2) {
          toast('Minimal baris header + 1 data');
          inp.value = '';
          return;
        }
        var hdr = rows[0].map(function (x) {
          return String(x || '').trim();
        });
        var nikIdx = hdr.findIndex(function (h) {
          return /^nik$/i.test(h);
        });
        if (nikIdx < 0) {
          toast('Kolom NIK wajib di baris pertama');
          inp.value = '';
          return;
        }
        var cols = getTunjVarColumnsResolved();
        var colMap = [];
        hdr.forEach(function (h, i) {
          if (i === nikIdx || /^nama$/i.test(h)) return;
          var hLow = h.toLowerCase();
          var c = cols.find(function (x) {
            return String(x.id).toLowerCase() === hLow || String(x.nama).toLowerCase() === hLow;
          });
          if (c) colMap.push({ idx: i, id: c.id });
        });
        if (!colMap.length) {
          toast('Header kolom tidak cocok dengan definisi tunjangan (nama/id kolom)');
          inp.value = '';
          return;
        }
        var pn = PA().nama;
        if (!tunjVarBulan[pn]) tunjVarBulan[pn] = {};
        var nikSet = {};
        karyawan.forEach(function (k) {
          if (k && k.nik != null) nikSet[String(k.nik)] = k;
        });
        var ok = 0,
          skip = 0,
          dup = 0,
          nikRusak = 0,
          seenNik = {};
        for (var r = 1; r < rows.length; r++) {
          var row = rows[r];
          if (typeof sigajiExcelBarisKosong === 'function' ? sigajiExcelBarisKosong(row) : !row || !row.length) {
            skip++;
            continue;
          }
          if (typeof sigajiExcelNikRusak === 'function' && sigajiExcelNikRusak(row[nikIdx])) {
            nikRusak++;
            skip++;
            continue;
          }
          var nikRaw = typeof sigajiExcelNik === 'function' ? sigajiExcelNik(row[nikIdx]) : String(row[nikIdx] || '').trim();
          var kar = typeof sigajiCariByNik === 'function' ? sigajiCariByNik(nikSet, nikRaw) : nikSet[nikRaw];
          if (!kar || !kar.nik) {
            skip++;
            continue;
          }
          var nik = String(kar.nik);
          if (seenNik[nik]) dup++;
          seenNik[nik] = true;
          if (!tunjVarBulan[pn][nik]) tunjVarBulan[pn][nik] = {};
          colMap.forEach(function (cm) {
            var colDef = cols.find(function (x) {
              return x.id === cm.id;
            });
            if (
              colDef &&
              typeof isTunjVarBonusLumpCol === 'function' &&
              isTunjVarBonusLumpCol(colDef) &&
              cols.some(function (x) {
                return typeof isTunjVarBonusPrinsipalCol === 'function' && isTunjVarBonusPrinsipalCol(x);
              })
            ) {
              return;
            }
            var cell = row[cm.idx];
            var v = typeof sigajiRp === 'function' ? sigajiRp(cell) : Math.round(Number(cell) || 0);
            if (v) tunjVarBulan[pn][nik][cm.id] = Math.max(0, Math.round(v));
          });
          if (typeof tunjVarKosongkanBonusLumpJikaPrinsipal === 'function') {
            tunjVarKosongkanBonusLumpJikaPrinsipal(tunjVarBulan[pn][nik], cols);
          }
          ok++;
        }
        saveAll();
        renderTunjVariabelBulan();
        renderPenggajian(true);
        toast(
          'Import selesai: ' +
            Object.keys(seenNik).length +
            ' karyawan' +
            (dup ? ' (' + dup + ' NIK dobel, nilai terakhir dipakai)' : '') +
            (skip ? ' · ' + skip + ' baris dilewati' : '') +
            (nikRusak && typeof sigajiExcelNikRusakPesan === 'function' ? ' · ' + sigajiExcelNikRusakPesan(nikRusak) : nikRusak ? ' · NIK ilmiah dilewati' : '')
        );
      } catch (e) {
        console.error(e);
        toast('Gagal baca Excel: ' + (e.message || e));
      }
      inp.value = '';
    };
    reader.readAsArrayBuffer(f);
  });
}
function renderTunjVariabelBulan() {
  var card = document.getElementById('tunjvar-card'),
    wrap = document.getElementById('tunjvar-tabel-wrap'),
    foot = document.getElementById('tunjvar-foot');
  if (!card || !wrap) return;
  if (typeof sigajiShowEl === 'function') sigajiShowEl(card);
  else {
    card.classList.remove('u-hidden');
    card.removeAttribute('hidden');
    card.style.removeProperty('display');
  }
  if (!periodes.length) {
    wrap.innerHTML =
      '<div class="info-box info-amber font-12">Belum ada periode gaji. Buat di <strong>Master → Periode Gaji &amp; THR</strong> terlebih dahulu.</div>';
    if (foot) foot.textContent = '';
    var sub0 = document.getElementById('tunjvar-per-lbl');
    if (sub0) sub0.textContent = '-';
    return;
  }
  var p = PA(),
    pn = p.nama;
  var cols = getTunjVarColumnsResolved();
  if (!tunjVarColumns || !tunjVarColumns.length) {
    tunjVarColumns = cols.slice();
    syncTunjVarLabelsFromColumns();
    saveAll();
  }
  renderTunjVarColEditor();
  var sub = document.getElementById('tunjvar-per-lbl');
  if (sub) sub.textContent = pn;
  var listK = karyawanListPeriode(p);
  if (!listK.length) {
    wrap.innerHTML =
      typeof sigajiEmptyState === 'function'
        ? sigajiEmptyState({
            icon: '&#128101;',
            title: 'Belum ada karyawan aktif',
            desc: 'Tambah atau aktifkan karyawan untuk periode ' + escapeHtml(pn) + '.',
            btnLabel: 'Buka Master Karyawan',
            btnAction: 'showPg',
            btnActionArg: 'karyawan',
          })
        : '<div class="p-empty-pad text-subtle">Belum ada karyawan aktif untuk periode ini.</div>';
    if (foot) foot.textContent = '';
    return;
  }
  if (!tunjVarBulan[pn]) tunjVarBulan[pn] = {};
  var locked = typeof isPeriodeLocked === 'function' && isPeriodeLocked(pn);
  var thead =
    '<th class="text-center sticky-no" style="min-width:42px">No</th><th class="sticky-name">Karyawan</th>' +
    cols
      .map(function (c) {
        var h =
          typeof labelTunjVarKolom === 'function' ? labelTunjVarKolom(c) : c.nama;
        if (typeof isTunjVarBonusLumpCol === 'function' && isTunjVarBonusLumpCol(c) &&
            cols.some(function (x) { return typeof isTunjVarBonusPrinsipalCol === 'function' && isTunjVarBonusPrinsipalCol(x); })) {
          h = (c.nama || 'Bonus') + ' (total)';
        }
        return '<th class="num" style="min-width:110px">' + escapeHtml(h) + '</th>';
      })
      .join('') +
    '<th class="num">Jumlah</th>';
  var rows = listK.map(function (k, idx) {
    var r = tunjVarBulan[pn][k.nik] || {};
    var skipLump = typeof tunjVarPunyaBonusPrinsipal === 'function' && tunjVarPunyaBonusPrinsipal(r, cols);
    var sum = 0;
    var tds = cols
      .map(function (c) {
        var autoLump = skipLump && typeof isTunjVarBonusLumpCol === 'function' && isTunjVarBonusLumpCol(c);
        var v = tunjVarNilaiSelTampil(r, c, cols, skipLump);
        if (!autoLump) sum += v;
        return (
          '<td><div class="tunjvar-cell-wrap">' +
          '<input type="text" class="tunjvar-inp inp-rp tunjvar-inp-narrow' +
          (autoLump ? ' tunjvar-inp-auto' : '') +
          '" value="' +
          formatRpInputNum(v) +
          '" data-rp="1"' +
          (locked || autoLump ? ' disabled' : '') +
          (autoLump ? ' readonly title="Jumlah otomatis dari bonus prinsipal"' : '') +
          sigajiDataAction('tunjvar-commit', { nik: k.nik, 'col-id': c.id }) +
          '></div></td>'
        );
      })
      .join('');
    return (
      '<tr><td class="text-center fw-700 text-muted sticky-no">' +
      (idx + 1) +
      '</td><td class="sticky-name"><div class="fl gap2 items-center"><div class="ka">' +
      ini(k.nama) +
      '</div><div><div class="fw-600 font-12">' +
      escapeHtml(k.nama) +
      '</div><div class="u-muted-10">' +
      escapeHtml(k.nik) +
      '</div></div></div></td>' +
      tds +
      '<td class="num cell-money font-11 fw-700 ct-brand" data-tunjvar-sum="' +
      escapeAttr(k.nik) +
      '">' +
      fmt(sum) +
      '</td></tr>'
    );
  });
  if (typeof sigajiSetTbodyRows === 'function') {
    wrap.innerHTML =
      '<table class="sigaji-table sigaji-table-sticky"><thead><tr>' +
      thead +
      '</tr></thead><tbody></tbody></table>';
    var tb = wrap.querySelector('tbody');
    sigajiSetTbodyRows(tb, rows, 50);
  } else {
    wrap.innerHTML =
      '<table class="sigaji-table sigaji-table-sticky"><thead><tr>' +
      thead +
      '</tr></thead><tbody>' +
      rows.join('') +
      '</tbody></table>';
  }
  sigajiBindRpInputs(wrap);
  refreshTunjVarTotals();
}
