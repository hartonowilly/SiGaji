/* SiGaji — UX Web HRD: periode sticky, sync cloud, skeleton, empty state */
(function () {
  var _syncHideT = null;
  var _saveHideT = null;
  var _pgGajiCols = 'ringkas';
  var _cloudLoadCount = 0;
  var _cloudLoadFailsafe = null;
  var CLOUD_LOAD_TIMEOUT_MS = 45000;

  function el(id) {
    return document.getElementById(id);
  }

  window.sigajiEmptyState = function (opts) {
    opts = opts || {};
    var btn = '';
    if (opts.btnLabel && opts.btnAction) {
      var actAttrs = sigajiDataAction('invoke', { fn: opts.btnAction, arg: opts.btnActionArg || '' });
      btn =
        '<button type="button" class="btn btn-sm btn-p sigaji-empty-btn"' +
        actAttrs +
        '>' +
        escapeHtml(opts.btnLabel) +
        '</button>';
    }
    var iconHtml = opts.icon || '&#128196;';
    if (typeof sigajiReplaceLegacyIcons === 'function') iconHtml = sigajiReplaceLegacyIcons(iconHtml);
    if (opts.illust && typeof sigajiEmptyIllustSvg === 'function') {
      iconHtml = sigajiEmptyIllustSvg(opts.illust);
    }
    return (
      '<div class="sigaji-empty">' +
      '<div class="sigaji-empty-icon" aria-hidden="true">' +
      iconHtml +
      '</div>' +
      '<div class="sigaji-empty-title">' +
      escapeHtml(opts.title || 'Belum ada data') +
      '</div>' +
      (opts.desc
        ? '<p class="sigaji-empty-desc">' + escapeHtml(opts.desc) + '</p>'
        : '') +
      btn +
      '</div>'
    );
  };

  window.sigajiSkeleton = function (kind) {
    if (kind === 'table') {
      return (
        '<div class="sigaji-skeleton-wrap" aria-busy="true" aria-label="Memuat data">' +
        '<div class="sigaji-skel sigaji-skel-row"></div>'.repeat(5) +
        '</div>'
      );
    }
    if (kind === 'kpi') {
      return (
        '<div class="sigaji-skeleton-wrap sigaji-skeleton-kpi" aria-busy="true">' +
        '<div class="sigaji-skel sigaji-skel-kpi"></div>'.repeat(4) +
        '</div>'
      );
    }
    return (
      '<div class="sigaji-skeleton-wrap" aria-busy="true">' +
      '<div class="sigaji-skel sigaji-skel-block"></div></div>'
    );
  };

  window.sigajiBtnLoading = function (btn, loading, label) {
    if (!btn) return;
    if (loading) {
      if (!btn.dataset.sigajiOrigHtml) btn.dataset.sigajiOrigHtml = btn.innerHTML;
      btn.disabled = true;
      btn.classList.add('is-loading');
      btn.innerHTML =
        '<span class="btn-spinner" aria-hidden="true"></span> ' +
        escapeHtml(label || 'Memproses…');
    } else {
      btn.disabled = false;
      btn.classList.remove('is-loading');
      if (btn.dataset.sigajiOrigHtml) {
        var h = btn.dataset.sigajiOrigHtml;
        btn.innerHTML = h;
        delete btn.dataset.sigajiOrigHtml;
      }
    }
  };

  /** Indikator simpan lokal (#save-ind): menyimpan → tersimpan. */
  window.sigajiSaveFeedback = function (state) {
    var node = el('save-ind');
    if (!node) return;
    clearTimeout(_saveHideT);
    if (state === 'saving') {
      node.dataset.state = 'saving';
      node.textContent = 'Menyimpan…';
      return;
    }
    if (state === 'saved') {
      node.dataset.state = 'saved';
      node.textContent = '✓ Tersimpan';
      _saveHideT = setTimeout(function () {
        if (node.dataset.state === 'saved') {
          node.dataset.state = '';
          node.textContent = '';
        }
      }, 2500);
      return;
    }
    if (state === 'error') {
      node.dataset.state = 'error';
      node.textContent = '✗ Gagal simpan';
    }
  };

  var _syncLast = { state: 'idle', detail: '' };
  /** Jumlah perubahan lokal yang belum sampai awan (outbox). */
  function outboxJumlah() {
    try {
      return window.sigajiOutbox ? window.sigajiOutbox.jumlah() : 0;
    } catch (e) {
      return 0;
    }
  }
  function perubahanLabel(n) {
    return n + ' perubahan belum terkirim';
  }

  window.sigajiSetSyncStatus = function (state, detail) {
    var node = el('sync-status');
    if (!node) return;
    clearTimeout(_syncHideT);
    _syncLast = { state: state || 'idle', detail: detail || '' };
    node.dataset.state = state || 'idle';
    node.title = '';
    var n = outboxJumlah();
    if (state === 'local') {
      if (typeof sigajiSaveFeedback === 'function') sigajiSaveFeedback('saved');
      node.innerHTML = '';
      return;
    }
    if (state === 'pending') {
      node.innerHTML = '<span class="sync-dot" aria-hidden="true"></span><span class="sync-lbl">Menyinkronkan…</span>' + (n ? ' <span class="sync-count">' + escapeHtml(String(n)) + '</span>' : '');
      node.title = 'Menyinkronkan ke cloud' + (n ? ' — ' + perubahanLabel(n) : '');
      return;
    }
    if (state === 'synced') {
      node.innerHTML = '<span class="sync-dot" aria-hidden="true"></span><span class="sync-lbl">Cloud tersimpan</span>';
      node.title = 'Cloud tersimpan' + (detail ? ' — ' + detail : '');
      _syncHideT = setTimeout(function () {
        if (node.dataset.state === 'synced') {
          window.sigajiSetSyncStatus('idle');
        }
      }, 5000);
      return;
    }
    if (state === 'error') {
      node.innerHTML =
        '<span class="sync-dot" aria-hidden="true"></span><span class="sync-lbl">' +
        (n ? escapeHtml(perubahanLabel(n)) : 'Gagal sync') +
        '</span>' +
        ' <button type="button" class="sync-retry-btn" data-sigaji-action="invoke" data-fn="sigajiRetryCloudSync">Coba lagi</button>';
      node.title = 'Gagal sync' + (detail ? ' — ' + detail : '');
      return;
    }
    if (n) {
      // Tidak sedang mengunggah, tetapi masih ada yang menunggu (mis. offline / awan belum siap).
      node.dataset.state = 'queued';
      node.innerHTML =
        '<span class="sync-dot" aria-hidden="true"></span><span class="sync-lbl">' +
        escapeHtml(perubahanLabel(n)) +
        '</span>' +
        ' <button type="button" class="sync-retry-btn" data-sigaji-action="invoke" data-fn="sigajiRetryCloudSync">Kirim</button>';
      node.title = 'Tersimpan di perangkat ini; akan dikirim ke awan saat koneksi tersedia.';
      return;
    }
    node.innerHTML = '';
  };

  /** Dipanggil js/outbox.js tiap jumlah entri berubah — perbarui angka di indikator tanpa mengubah statusnya. */
  window.sigajiOutboxCountChanged = function () {
    var s = _syncLast.state;
    if (s === 'pending' || s === 'error' || s === 'idle' || s === 'queued') {
      window.sigajiSetSyncStatus(s === 'queued' ? 'idle' : s, _syncLast.detail);
    }
  };

  function sigajiCloudLoadDismiss() {
    var ov = el('sigaji-cloud-load');
    if (ov) {
      ov.classList.add('u-hidden');
      ov.setAttribute('aria-busy', 'false');
    }
    document.documentElement.removeAttribute('data-sigaji-cloud-loading');
  }

  /** Paksa tutup overlay (timeout / recovery). */
  window.sigajiCloudLoadForceEnd = function () {
    clearTimeout(_cloudLoadFailsafe);
    _cloudLoadFailsafe = null;
    _cloudLoadCount = 0;
    sigajiCloudLoadDismiss();
  };

  /** Overlay skeleton saat fetch payload Supabase. */
  window.sigajiCloudLoadStart = function () {
    _cloudLoadCount++;
    var ov = el('sigaji-cloud-load');
    if (!ov) return;
    ov.classList.remove('u-hidden');
    ov.setAttribute('aria-busy', 'true');
    document.documentElement.setAttribute('data-sigaji-cloud-loading', '1');
    clearTimeout(_cloudLoadFailsafe);
    _cloudLoadFailsafe = setTimeout(function () {
      if (_cloudLoadCount <= 0) return;
      console.warn('Sigaji: cloud load timeout — menutup overlay');
      window.sigajiCloudLoadForceEnd();
      if (typeof toast === 'function') {
        toast('Memuat data cloud terlalu lama. Periksa koneksi lalu refresh (Ctrl+F5).');
      }
    }, CLOUD_LOAD_TIMEOUT_MS);
  };

  window.sigajiCloudLoadEnd = function () {
    clearTimeout(_cloudLoadFailsafe);
    _cloudLoadFailsafe = null;
    _cloudLoadCount = Math.max(0, _cloudLoadCount - 1);
    if (_cloudLoadCount > 0) return;
    sigajiCloudLoadDismiss();
  };

  /** Konfirmasi hapus massal dengan jumlah item. */
  window.sigajiConfirmBulkDelete = function (opts) {
    opts = opts || {};
    var n = opts.count != null ? opts.count : 0;
    if (!n) {
      if (typeof toast === 'function') toast('Tidak ada data untuk dihapus.');
      return Promise.resolve(false);
    }
    var noun = opts.noun || 'item';
    var msg =
      'Anda akan menghapus ' +
      n +
      ' ' +
      noun +
      '.\n\nTindakan ini tidak dapat dibatalkan.';
    if (opts.hint) msg += '\n\n' + opts.hint;
    return sigajiConfirm({
      title: opts.title || 'Hapus data',
      message: msg,
      danger: true,
      okText: opts.okText || 'Ya, hapus semua',
    });
  };

  function profileMenuSet(open) {
    var menu = el('topbar-profile-menu');
    var btn = el('topbar-profile-btn');
    if (!menu) return;
    if (open) menu.removeAttribute('hidden');
    else menu.setAttribute('hidden', '');
    if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  window.sigajiProfileMenuToggle = function () {
    var menu = el('topbar-profile-menu');
    if (!menu) return;
    profileMenuSet(menu.hasAttribute('hidden'));
  };

  window.sigajiProfileMenuClose = function () {
    profileMenuSet(false);
  };

  window.sigajiProfileMenuRun = function (what) {
    profileMenuSet(false);
    if (what === 'tour' && typeof sigajiProductTourStart === 'function') sigajiProductTourStart(true);
    else if (what === 'logout' && typeof doLogout === 'function') doLogout();
  };

  document.addEventListener('click', function (ev) {
    var menu = el('topbar-profile-menu');
    if (!menu || menu.hasAttribute('hidden')) return;
    var wrap = el('topbar-profile');
    if (wrap && wrap.contains(ev.target)) return;
    profileMenuSet(false);
  });
  document.addEventListener('keydown', function (ev) {
    if (ev.key !== 'Escape') return;
    var menu = el('topbar-profile-menu');
    if (!menu || menu.hasAttribute('hidden')) return;
    profileMenuSet(false);
    var btn = el('topbar-profile-btn');
    if (btn) btn.focus();
  });

  var TODO_CHIP_MAX = 4;

  var TODO_PRIO = { 'mob-review': 1, cuti: 2, 'tutup-slip-tg': 3, 'tutup-slip-em': 3, 'tutup-masuk': 4, 'tutup-resign': 4 };

  function todoPrio(id) {
    if (String(id).indexOf('anom-') === 0) return 0;
    return TODO_PRIO[id] || 9;
  }

  function todoCount(it) {
    if (!it) return 0;
    if (typeof it.count === 'number') return it.count;
    if (it.people && it.people.length) return it.people.length;
    return 1;
  }

  /** Ringkasan keputusan periode aktif di strip periode — memakai daftar yang sudah dikumpulkan dashboard. */
  window.sigajiPeriodTodoChips = function (items) {
    var anom = 0;
    var anomId = '';
    var chips = [];
    (items || []).forEach(function (it) {
      if (!it || !it.id) return;
      if (it.id.indexOf('anom-') === 0) {
        anom += todoCount(it);
        if (!anomId) anomId = it.id;
        return;
      }
      if (it.id === 'mob-review') {
        chips.push({ id: it.id, n: todoCount(it), label: 'absen mobile perlu review', tone: 'warn' });
      } else if (it.id === 'cuti') {
        chips.push({ id: it.id, n: todoCount(it), label: 'cuti menunggu', tone: 'warn' });
      } else if ((it.id === 'tutup-slip-tg' || it.id === 'tutup-slip-em') && !it.ok && !it.pending && typeof it.count === 'number' && it.count > 0) {
        chips.push({ id: it.id, n: it.count, label: it.id === 'tutup-slip-tg' ? 'slip Telegram belum' : 'slip email belum', tone: 'info' });
      } else if ((it.id === 'tutup-masuk' || it.id === 'tutup-resign') && it.people && it.people.length) {
        chips.push({ id: it.id, n: it.people.length, label: it.id === 'tutup-masuk' ? 'masuk (prorata)' : 'berhenti (prorata)', tone: 'info' });
      }
    });
    if (anom > 0) chips.push({ id: anomId, n: anom, label: 'anomali gaji', tone: 'warn' });
    chips.sort(function (a, b) {
      return todoPrio(a.id) - todoPrio(b.id);
    });
    return chips.slice(0, TODO_CHIP_MAX);
  };

  window.sigajiRenderPeriodTodo = function () {
    var host = el('period-todo');
    if (!host) return;
    var p = typeof PA === 'function' ? PA() : null;
    var key = p && p.nama;
    if (!key || window.__sigajiDashTindakanKey !== key) {
      host.innerHTML = '';
      return;
    }
    var chips = window.sigajiPeriodTodoChips(window.__sigajiDashTindakan || []);
    host.innerHTML = chips
      .map(function (c) {
        return (
          '<button type="button" class="period-todo-chip is-' +
          c.tone +
          '" data-sigaji-action="invoke" data-fn="sigajiDashGoTindakan" data-arg="' +
          escapeHtml(c.id) +
          '"><strong>' +
          escapeHtml(String(c.n)) +
          '</strong> ' +
          escapeHtml(c.label) +
          '</button>'
        );
      })
      .join('');
  };

  window.sigajiUpdatePeriodStickyBar = function () {
    var bar = el('period-sticky-bar');
    if (!bar || typeof PA !== 'function') return;
    var p = PA();
    if (!p || !p.nama) {
      bar.classList.add('is-hidden');
      return;
    }
    bar.classList.remove('is-hidden');
    var nameEl = el('period-sticky-name');
    var rangeEl = el('period-sticky-range');
    var bayarEl = el('period-sticky-bayar');
    var lockEl = el('period-sticky-lock');
    var daysEl = el('period-sticky-days');
    var topPer = el('top-periode');
    if (topPer) topPer.textContent = p.nama;
    var pill = el('top-periode-pill');
    var pillState = el('top-periode-state');
    if (pill) pill.classList.toggle('is-locked', !!p.snapshot_locked);
    if (pillState) pillState.textContent = p.snapshot_locked ? 'Terkunci' : 'Aktif';
    document.querySelectorAll('.pst-periode').forEach(function (node) {
      node.textContent = p.nama;
    });
    window.sigajiRenderPeriodTodo();
    if (nameEl) nameEl.textContent = p.nama;
    if (rangeEl) {
      rangeEl.textContent =
        (typeof fmtDate === 'function' ? fmtDate(p.start) : p.start) +
        ' – ' +
        (typeof fmtDate === 'function' ? fmtDate(p.end) : p.end);
    }
    if (bayarEl) {
      bayarEl.textContent =
        'Bayar: ' + (typeof fmtDate === 'function' ? fmtDate(p.bayar) : p.bayar || '-');
    }
    // Status kunci dibaca langsung dari properti periode aktif (p.snapshot_locked).
    // Sebelumnya memanggil isPeriodeSnapshotLocked() yang tidak pernah didefinisikan,
    // sehingga chip selalu menampilkan "Dapat diedit" meski periode terkunci.
    var locked = !!p.snapshot_locked;
    if (lockEl) {
      lockEl.textContent = locked ? 'Terkunci' : 'Dapat diedit';
      lockEl.className = 'period-sticky-chip ' + (locked ? 'is-lock' : 'is-edit');
    }
    if (daysEl) {
      var hP = Math.ceil((new Date(p.bayar) - Date.now()) / 86400000);
      if (isNaN(hP)) daysEl.textContent = '';
      else if (hP < 0) daysEl.textContent = 'Bayar lewat ' + Math.abs(hP) + ' hari';
      else if (hP === 0) daysEl.textContent = 'Bayar hari ini';
      else daysEl.textContent = hP + ' hari menuju bayar';
    }
    if (p.thr_aktif && daysEl) {
      daysEl.textContent += ' · THR ' + (p.thr_nama || '');
    }
  };

  window.sigajiGetPgGajiCols = function () {
    return _pgGajiCols;
  };

  window.sigajiSetPgGajiCols = function (mode) {
    _pgGajiCols = mode === 'lengkap' ? 'lengkap' : 'ringkas';
    try {
      localStorage.setItem('sigaji_pg_gaji_cols', _pgGajiCols);
    } catch(e){sigajiCatchWarn("js/modules/sigaji-hrd-ux.js",e);}
    document.body.setAttribute('data-pg-cols', _pgGajiCols);
    document.querySelectorAll('[data-pg-cols]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.pgCols === _pgGajiCols);
    });
    if (typeof renderPenggajian === 'function') renderPenggajian();
  };

  try {
    var saved = localStorage.getItem('sigaji_pg_gaji_cols');
    if (saved === 'lengkap' || saved === 'ringkas') _pgGajiCols = saved;
  } catch(e){sigajiCatchWarn("js/modules/sigaji-hrd-ux.js",e);}

  window.sigajiPatchMobileFetch = function () {
    if (typeof sigajiMobileFetch !== 'function' || sigajiMobileFetch._sigajiUxPatched) return;
    var orig = sigajiMobileFetch;
    window.sigajiMobileFetch = async function (name, opts) {
      opts = opts || {};
      var host = opts.loadingHost;
      var btn = opts.loadingBtn;
      if (host) {
        var h = sigajiSkeleton('table');
        host.innerHTML = h;
      }
      if (btn) sigajiBtnLoading(btn, true);
      try {
        return await orig(name, opts);
      } finally {
        if (btn) sigajiBtnLoading(btn, false);
      }
    };
    window.sigajiMobileFetch._sigajiUxPatched = true;
  };

  /* Wizard lokasi GPS */
  var _mobLocWizardStep = 1;

  window.mobLocWizardGo = function (step) {
    _mobLocWizardStep = step;
    [1, 2, 3].forEach(function (n) {
      var pane = el('mob-loc-step-' + n);
      var dot = el('mob-loc-wiz-dot-' + n);
      if (pane) pane.style.display = n === step ? 'block' : 'none';
      if (dot) dot.classList.toggle('active', n === step);
      if (dot) dot.classList.toggle('done', n < step);
    });
    var prev = el('mob-loc-wiz-prev');
    var next = el('mob-loc-wiz-next');
    var save = el('mob-loc-wiz-save');
    if (prev) prev.style.display = step > 1 ? 'inline-flex' : 'none';
    if (next) next.style.display = step < 3 ? 'inline-flex' : 'none';
    if (save) save.style.display = step === 3 ? 'inline-flex' : 'none';
    if (step === 2) setTimeout(mobLocInitMapPicker, 200);
    if (step === 3) mobLocWizardPreview();
  };

  window.mobLocWizardNext = function () {
    if (_mobLocWizardStep === 1) {
      var nama = (el('mob-loc-nama') || {}).value.trim();
      if (!nama) {
        toast('Isi nama lokasi dulu');
        return;
      }
    }
    if (_mobLocWizardStep === 2) {
      var lat = parseFloat((el('mob-loc-lat') || {}).value);
      var lon = parseFloat((el('mob-loc-lon') || {}).value);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
        toast('Tempatkan pin di peta atau gunakan lokasi saya');
        return;
      }
    }
    mobLocWizardGo(Math.min(3, _mobLocWizardStep + 1));
  };

  window.mobLocWizardPrev = function () {
    mobLocWizardGo(Math.max(1, _mobLocWizardStep - 1));
  };

  window.mobLocWizardPreview = function () {
    var box = el('mob-loc-wiz-preview');
    if (!box) return;
    var nama = (el('mob-loc-nama') || {}).value.trim();
    var tipe = (el('mob-loc-tipe') || {}).value || 'site';
    var rad = (el('mob-loc-radius') || {}).value || '250';
    var h =
      '<div class="mob-loc-preview-card">' +
      '<div><strong>' +
      escapeHtml(nama) +
      '</strong> <span class="bdg b-info">' +
      escapeHtml(tipe) +
      '</span></div>' +
      '<div class="font-12 text-muted mt-sm">Radius geofence: <strong>' +
      escapeHtml(String(rad)) +
      ' m</strong>' +
      (typeof mobLocRadiusHint === 'function' ? mobLocRadiusHint(rad) : '') +
      '</div>' +
      '<div class="font-11 text-subtle mt-xs">Karyawan harus berada dalam radius ini saat check-in di APK.</div></div>';
    box.innerHTML = h;
  };

  window.mobLocWizardReset = function () {
    _mobLocWizardStep = 1;
    mobLocWizardGo(1);
  };

  function _initHrdUx() {
    document.body.setAttribute('data-pg-cols', _pgGajiCols);
    document.querySelectorAll('[data-pg-cols]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.pgCols === _pgGajiCols);
    });
    if (typeof sigajiUpdatePeriodStickyBar === 'function') sigajiUpdatePeriodStickyBar();
    if (typeof sigajiPatchMobileFetch === 'function') sigajiPatchMobileFetch();
  }

  document.addEventListener('DOMContentLoaded', _initHrdUx);
  if (document.readyState !== 'loading') _initHrdUx();
})();
