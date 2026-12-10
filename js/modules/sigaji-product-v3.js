/* SiGaji Product v3 — bento dashboard, timeline, tema, waterfall, narasi, tour */
(function () {
  var WIDGET_DEFS = {
    hero: { label: 'Periode aktif', col: 8, row: 2, icon: '&#128197;' },
    sparkline: { label: 'Tren gaji 6 bulan', col: 4, row: 2, icon: '&#128200;' },
    kpis: { label: 'Angka payroll', col: 12, row: 1, icon: '&#128176;' },
    dept_chips: { label: 'Per bagian', col: 4, row: 1, icon: '&#127970;' },
    compliance: { label: 'Jadwal bayar & lapor', col: 4, row: 2, icon: '&#128337;' },
    anomalies: { label: 'Yang perlu dicek', col: 4, row: 2, icon: '&#9888;' },
    narrative: { label: 'Ringkasan bulan ini', col: 8, row: 2, icon: '&#128221;' },
    alerts: { label: 'Pengingat', col: 4, row: 1, icon: '&#128276;' },
    att: { label: 'Kehadiran', col: 6, row: 2, icon: '&#128100;' },
    dept_table: { label: 'Per bagian (tabel)', col: 6, row: 2, icon: '&#128203;' },
  };

  var DEFAULT_ORDER = [
    'hero',
    'sparkline',
    'kpis',
    'dept_chips',
    'compliance',
    'anomalies',
    'narrative',
    'alerts',
    'att',
    'dept_table',
  ];

  var TOUR_STEPS = [
    {
      sel: '#period-timeline-bar',
      title: 'Strip periode',
      body: 'Periode aktif, tanggal bayar, dan hal yang perlu diputuskan ada di satu strip. Pilih tahun, lalu klik bulan — seluruh aplikasi (gaji, absensi, slip, PPh) mengikuti.',
    },
    {
      sel: '#dash-brief',
      title: 'Tiga hal di dashboard',
      body: 'Status periode, daftar yang perlu dikerjakan, dan tiga angka: dibayar ke karyawan, pajak, jumlah orang. Sisanya di Lihat detail.',
    },
    {
      sel: '#dash-brief .dash-tindakan',
      title: 'Yang perlu dikerjakan',
      body: 'Rekening kosong, gaji pokok 0, cuti menunggu, atau pajak belum lengkap — tiap baris ada tombol loncat.',
    },
    {
      sel: '#dash-brief .dash-kpi3',
      title: 'Tiga angka',
      body: 'Dibayar ke karyawan, pajak dipotong, jumlah orang. Perkiraan — bukan slip final. Tren dan grafik ada di Lihat detail.',
    },
    {
      sel: '.ni[data-pg="penggajian"]',
      title: 'Cara final gaji',
      body: 'Proses Gaji → cek tabel, klik PPh / Neto / THR untuk waterfall, lalu final periode saat siap bayar.',
      goto: 'penggajian',
      highlightSel: '#pg-penggajian .pg-table-sticky',
    },
    {
      sel: '#topbar-profile-btn',
      title: 'Tema & kepadatan',
      body: 'Klik profil untuk tema, kepadatan, tur, versi, dan muat ulang. Longgar/Rapat mengatur jarak baris. Default berbentuk kantor dengan warna PT: sudut siku dan garis tegas. Paper bergaya buku besar: kertas krem, judul serif, angka monospace. Green: sage tenang, teal, tanpa blur.',
    },
  ];

  function currentRole() {
    return (typeof CU !== 'undefined' && CU && CU.role) || 'Guest';
  }

  function layoutKey() {
    return 'sigaji_bento_layout_' + currentRole();
  }

  function normalizeBentoRole(role) {
    var raw =
      typeof bentoLayouts !== 'undefined' && bentoLayouts && bentoLayouts[role];
    if (!raw) return { order: null, hidden: [] };
    if (Array.isArray(raw)) return { order: raw, hidden: [] };
    if (typeof raw === 'object') {
      return {
        order: Array.isArray(raw.order) ? raw.order : null,
        hidden: Array.isArray(raw.hidden) ? raw.hidden : [],
      };
    }
    return { order: null, hidden: [] };
  }

  function loadHidden() {
    return normalizeBentoRole(currentRole()).hidden.filter(function (id) {
      return WIDGET_DEFS[id];
    });
  }

  function persistBentoRole(order, hidden) {
    var role = currentRole();
    if (typeof bentoLayouts === 'undefined' || !bentoLayouts || typeof bentoLayouts !== 'object') {
      bentoLayouts = {};
    }
    var payload = { order: order.slice(), hidden: (hidden || []).slice() };
    bentoLayouts[role] = payload;
    try {
      localStorage.setItem(layoutKey(), JSON.stringify(payload));
    } catch (e2) {
      sigajiCatchWarn('js/modules/sigaji-product-v3.js', e2);
    }
    try {
      if (typeof saveAll === 'function') saveAll();
    } catch (e4) {
      sigajiCatchWarn('js/modules/sigaji-product-v3.js', e4);
    }
  }

  function saveHidden(hidden) {
    persistBentoRole(loadLayout(), hidden);
  }

  function migrateBentoFromLocalStorage() {
    if (typeof bentoLayouts === 'undefined' || !bentoLayouts || typeof bentoLayouts !== 'object') {
      bentoLayouts = {};
    }
    var migrated = false;
    ['Admin', 'HRD', 'Guest'].forEach(function (role) {
      if (Array.isArray(bentoLayouts[role]) && bentoLayouts[role].length) {
        bentoLayouts[role] = { order: bentoLayouts[role], hidden: [] };
        migrated = true;
        return;
      }
      var existing = normalizeBentoRole(role);
      if (existing.order && existing.order.length) return;
      try {
        var raw = localStorage.getItem('sigaji_bento_layout_' + role);
        if (!raw) return;
        var arr = JSON.parse(raw);
        if (Array.isArray(arr) && arr.length) {
          bentoLayouts[role] = { order: arr.filter(function (id) {
            return WIDGET_DEFS[id];
          }), hidden: [] };
          migrated = true;
        }
      } catch(e){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e);}
    });
    if (migrated && typeof saveAll === 'function') {
      try {
        saveAll();
      } catch(e2){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e2);}
    }
  }

  function loadLayout() {
    migrateBentoFromLocalStorage();
    var norm = normalizeBentoRole(currentRole());
    if (norm.order && norm.order.length) {
      return norm.order.filter(function (id) {
        return WIDGET_DEFS[id];
      });
    }
    try {
      var raw = localStorage.getItem(layoutKey());
      if (raw) {
        var local = JSON.parse(raw);
        if (Array.isArray(local) && local.length) {
          return local.filter(function (id) {
            return WIDGET_DEFS[id];
          });
        }
        if (local && Array.isArray(local.order) && local.order.length) {
          return local.order.filter(function (id) {
            return WIDGET_DEFS[id];
          });
        }
      }
    } catch (e3) {
      sigajiCatchWarn('js/modules/sigaji-product-v3.js', e3);
    }
    return DEFAULT_ORDER.slice();
  }

  function saveLayout(order) {
    persistBentoRole(order, loadHidden());
  }

  function sparklineSvg(values, w, h) {
    if (!values || !values.length) return '';
    var max = Math.max.apply(null, values.concat([1]));
    var pts = values
      .map(function (v, i) {
        var x = (i / Math.max(1, values.length - 1)) * w;
        var y = h - (v / max) * (h - 4) - 2;
        return x.toFixed(1) + ',' + y.toFixed(1);
      })
      .join(' ');
    return (
      '<svg class="bento-spark-svg" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" preserveAspectRatio="none"><polyline fill="none" stroke="currentColor" stroke-width="2" points="' +
      pts +
      '"/><polygon fill="currentColor" fill-opacity="0.12" points="0,' +
      h +
      ' ' +
      pts +
      ' ' +
      w +
      ',' +
      h +
      '"/></svg>'
    );
  }

  function explainMoneyBtn(nik, pNama) {
    if (!nik) return '';
    return (
      ' <button type="button" class="sigaji-explain-btn" title="Kenapa angka ini?"' +
      (typeof sigajiDataAction === 'function'
        ? sigajiDataAction('explain', { nik: nik, periode: pNama || '' })
        : '') +
      '>?</button>'
    );
  }

  window.sigajiExplainMoneyBtn = explainMoneyBtn;

  window.sigajiRenderBentoDashboard = function (ctx) {
    ctx = ctx || {};
    var grid = document.getElementById('dash-bento-grid');
    if (!grid) return;
    var hidden = loadHidden();
    var order = loadLayout().filter(function (id) {
      return hidden.indexOf(id) < 0;
    });
    var p = ctx.p || (typeof PA === 'function' ? PA() : null);
    var series =
      typeof sigajiPayrollTrendSeries === 'function' ? sigajiPayrollTrendSeries() : [];
    var netoSeries = series.slice(-6).map(function (s) {
      return s.neto || 0;
    });
    var depts = ctx.depts || {};

    function widgetShell(id, inner) {
      var def = WIDGET_DEFS[id] || { col: 4, row: 1, label: id };
      var arrange = !!window.__sigajiDashArrange;
      var chrome = arrange
        ? '<span class="bento-drag" title="Seret untuk ubah urutan">⠿</span>' +
          '<span class="bento-widget-title">' +
          def.icon +
          ' ' +
          escapeHtml(def.label) +
          '</span>' +
          '<button type="button" class="bento-widget-hide btn btn-xs btn-out" title="Sembunyikan widget"' +
          sigajiDataAction('bento-hide', { id: id }) +
          '>−</button>'
        : '<span class="bento-widget-title">' +
          def.icon +
          ' ' +
          escapeHtml(def.label) +
          '</span>';
      return (
        '<div class="bento-widget" data-widget="' +
        id +
        '" data-col="' +
        def.col +
        '" data-row="' +
        def.row +
        '"' +
        (arrange ? ' draggable="true"' : '') +
        '>' +
        '<div class="bento-widget-head' +
        (arrange ? '' : ' bento-widget-head-static') +
        '">' +
        chrome +
        '</div>' +
        '<div class="bento-widget-body">' +
        inner +
        '</div></div>'
      );
    }

    var widgets = {
      hero:
        '<div class="bento-hero">' +
        '<div class="bento-hero-main">' +
        '<div class="bento-hero-lbl">Periode aktif</div>' +
        '<div class="bento-hero-title">' +
        escapeHtml((p && p.nama) || '-') +
        (ctx.thrTag || '') +
        '</div>' +
        '<div class="bento-hero-meta">' +
        (p ? fmtDate(p.start) + ' — ' + fmtDate(p.end) + ' · Bayar ' + fmtDate(p.bayar) : '') +
        '</div></div>' +
        '<div class="bento-hero-count-wrap">' +
        '<div class="bento-hero-count">' +
        (ctx.hP != null ? ctx.hP : '-') +
        '</div>' +
        '<div class="bento-hero-count-lbl">hari menuju bayar gaji</div></div></div>',

      sparkline:
        '<div class="bento-spark-wrap">' +
        (netoSeries.length
          ? sparklineSvg(netoSeries, 200, 56)
          : '<div class="text-subtle font-11">Belum cukup periode</div>') +
        '<div class="bento-spark-lbl">Dibayar ke karyawan — 6 bulan terakhir</div>' +
        (netoSeries.length
          ? '<div class="bento-spark-val">' + fmt(netoSeries[netoSeries.length - 1]) + '</div>'
          : '') +
        '</div>',

      kpis:
        '<div class="bento-kpi-row">' +
        '<div class="bento-kpi" data-tour="kpi-kar"><span class="bento-kpi-lbl">Karyawan</span><span class="bento-kpi-val">' +
        (ctx.nKar != null ? ctx.nKar : '-') +
        '</span></div>' +
        '<div class="bento-kpi bento-kpi-click"' + sigajiDataAction('explain-summary', { type: 'bruto' }) + '><span class="bento-kpi-lbl">Sebelum pajak</span><span class="bento-kpi-val sigaji-money">' +
        fmt(ctx.tB || 0) +
        '</span><span class="bento-kpi-hint" title="Rincian sebelum pajak → potongan → dibayar">Ketuk untuk rincian</span></div>' +
        '<div class="bento-kpi bento-kpi-click"' + sigajiDataAction('explain-summary', { type: 'pph' }) + '><span class="bento-kpi-lbl">Pajak dipotong</span><span class="bento-kpi-val sigaji-money-warn">' +
        fmt(ctx.tP || 0) +
        '</span></div>' +
        '<div class="bento-kpi bento-kpi-click"' + sigajiDataAction('explain-summary', { type: 'neto' }) + '><span class="bento-kpi-lbl">Dibayar ke karyawan</span><span class="bento-kpi-val sigaji-money-ok">' +
        fmt(ctx.tN || 0) +
        '</span></div></div>' +
        (ctx.hintHtml ? '<div class="dash-kpi-hint mt-md">' + ctx.hintHtml + '</div>' : ''),

      dept_chips:
        '<div class="bento-dept-chips">' +
        (Object.keys(depts).length
          ? Object.entries(depts)
              .map(function (ent) {
                var d = ent[0];
                var v = ent[1];
                return (
                  '<span class="bento-dept-chip" title="Neto ' +
                  fmt(v.n2) +
                  '"><strong>' +
                  escapeHtml(d) +
                  '</strong> ' +
                  v.n +
                  ' org · ' +
                  fmt(v.b) +
                  '</span>'
                );
              })
              .join('')
          : '<span class="text-subtle font-11">Belum ada data dept</span>') +
        '</div>',

      compliance:
        '<p class="font-10 text-muted" style="margin:0 0 .4rem">Bulan berjalan — BPJS, e-Bupot, bayar gaji (±45 hari)</p><div id="d-compliance-cal"></div>',

      anomalies:
        '<div id="d-payroll-anomalies"></div>',

      narrative: '<div id="dash-narrative-wrap"></div>',

      alerts: '<div id="d-alerts"></div>',

      att: '<div id="d-att-chart"></div>',

      dept_table:
        '<div class="table-wrap"><table><thead><tr><th>Bagian</th><th>Kar</th><th>Tren</th><th>Sebelum pajak</th><th>Dibayar</th></tr></thead><tbody id="d-table"></tbody></table></div>',
    };

    grid.innerHTML = order
      .map(function (id) {
        return widgetShell(id, widgets[id] || '');
      })
      .join('');

    if (window.__sigajiDashArrange) sigajiBindBentoDrag(grid);
    try {
      if (typeof renderDashComplianceCalendar === 'function') renderDashComplianceCalendar();
    } catch(e1){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e1);}
    try {
      if (typeof renderDashPayrollAnomalies === 'function') renderDashPayrollAnomalies();
    } catch(e2){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e2);}
    try {
      if (typeof sigajiRenderDashAlerts === 'function')
        sigajiRenderDashAlerts({
          thrAktif: ctx.thrAktif,
          thrNama: ctx.thrNama,
          thrTotal: ctx.tT,
          thrBayar: ctx.thrBayar,
          pendingAp: ctx.pAp,
          pphRet: ctx.pRet,
        });
    } catch(e3){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e3);}
    if (ctx.attHtml && document.getElementById('d-att-chart')) {
      var html = ctx.attHtml;
      document.getElementById('d-att-chart').innerHTML = html;
    }
    if (ctx.deptTableHtml && document.getElementById('d-table')) {
      var tableHtml = ctx.deptTableHtml;
      document.getElementById('d-table').innerHTML = tableHtml;
    }
    try {
      if (typeof sigajiRenderPayrollNarrative === 'function') sigajiRenderPayrollNarrative(ctx);
    } catch(e4){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e4);}
  };

  function sigajiBindBentoDrag(grid) {
    var dragId = null;
    grid.querySelectorAll('.bento-widget').forEach(function (w) {
      w.addEventListener('dragstart', function (e) {
        dragId = w.getAttribute('data-widget');
        w.classList.add('bento-dragging');
        e.dataTransfer.effectAllowed = 'move';
      });
      w.addEventListener('dragend', function () {
        w.classList.remove('bento-dragging');
        dragId = null;
      });
      w.addEventListener('dragover', function (e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      });
      w.addEventListener('drop', function (e) {
        e.preventDefault();
        var targetId = w.getAttribute('data-widget');
        if (!dragId || dragId === targetId) return;
        var order = loadLayout();
        var from = order.indexOf(dragId);
        var to = order.indexOf(targetId);
        if (from < 0 || to < 0) return;
        order.splice(from, 1);
        order.splice(to, 0, dragId);
        saveLayout(order);
        if (typeof renderDash === 'function') renderDash();
        toast('Layout dashboard disimpan');
      });
    });
  }

  window.sigajiResetBentoLayout = function () {
    var role = currentRole();
    if (typeof bentoLayouts !== 'undefined' && bentoLayouts) delete bentoLayouts[role];
    localStorage.removeItem(layoutKey());
    try {
      if (typeof saveAll === 'function') saveAll();
    } catch (e) {
      sigajiCatchWarn('js/modules/sigaji-product-v3.js', e);
    }
    if (typeof renderDash === 'function') renderDash();
    toast('Layout dashboard direset (tersimpan ke cloud)');
  };

  window.sigajiHideBentoWidget = function (id) {
    if (!WIDGET_DEFS[id]) return;
    var hidden = loadHidden();
    if (hidden.indexOf(id) >= 0) return;
    hidden.push(id);
    saveHidden(hidden);
    if (typeof renderDash === 'function') renderDash();
    toast('Widget disembunyikan — Atur widget untuk tampilkan lagi');
  };

  window.sigajiOpenBentoWidgetPicker = function () {
    var hidden = loadHidden();
    var rows = DEFAULT_ORDER.map(function (id) {
      var def = WIDGET_DEFS[id];
      if (!def) return '';
      var on = hidden.indexOf(id) < 0;
      return (
        '<label class="bento-picker-row">' +
        '<input type="checkbox" class="bento-picker-chk" data-widget-id="' +
        escapeAttr(id) +
        '"' +
        (on ? ' checked' : '') +
        '> ' +
        '<span>' +
        def.icon +
        ' ' +
        escapeHtml(def.label) +
        '</span></label>'
      );
    }).join('');
    var old = document.getElementById('m-bento-picker');
    if (old) old.remove();
    var wrap = document.createElement('div');
    wrap.id = 'm-bento-picker';
    wrap.className = 'mbd show';
    wrap.innerHTML =
      '<div class="modal modal-sm">' +
      '<div class="modal-head"><strong>Atur widget dashboard</strong></div>' +
      '<p class="font-11 text-muted mt-0 mb-md">Centang widget yang ingin ditampilkan. Urutan bisa diseret (⠿) di dashboard.</p>' +
      '<div class="bento-picker-list">' +
      rows +
      '</div>' +
      '<div class="mfoot mt-lg">' +
      '<button type="button" class="btn btn-sm btn-out" id="bento-picker-cancel">Batal</button>' +
      '<button type="button" class="btn btn-sm btn-p" id="bento-picker-save">Simpan</button>' +
      '</div></div>';
    document.body.appendChild(wrap);
    document.body.style.overflow = 'hidden';
    wrap.addEventListener('click', function (ev) {
      if (ev.target === wrap) sigajiCloseBentoWidgetPicker(false);
    });
    document.getElementById('bento-picker-cancel').addEventListener('click', function () {
      sigajiCloseBentoWidgetPicker(false);
    });
    document.getElementById('bento-picker-save').addEventListener('click', function () {
      var nextHidden = [];
      wrap.querySelectorAll('.bento-picker-chk').forEach(function (el) {
        var wid = el.getAttribute('data-widget-id');
        if (!wid) return;
        if (!el.checked) nextHidden.push(wid);
      });
      saveHidden(nextHidden);
      sigajiCloseBentoWidgetPicker(true);
      if (typeof renderDash === 'function') renderDash();
      toast('Widget dashboard disimpan');
    });
  };

  function sigajiCloseBentoWidgetPicker() {
    var m = document.getElementById('m-bento-picker');
    if (m) m.remove();
    document.body.style.overflow = '';
  }

  window.sigajiMigrateBentoLayouts = migrateBentoFromLocalStorage;

  /* ── Waterfall explain ── */
  window.sigajiBuildWaterfallHtml = function (k, pNama, g) {
    if (!k || !g) return '';
    var rate = typeof rateTerHasil === 'function' ? rateTerHasil(g, k, null) : 0;
    var bpjsKar = (g.bpjs.kes_kar || 0) + (g.bpjs.jht_kar || 0) + (g.bpjs.jp_kar || 0);
    var potLain = g.potT || 0;
    var potKehadiran = (g.potKehadiran && g.potKehadiran.total) || 0;
    var steps = [
      { lbl: 'Gaji pokok' + (g.isPR ? ' (pro-rata ' + g.pr.hh + '/' + g.pr.hk + ')' : ''), val: g.gapokEff, type: 'up' },
    ];
    (g.tItems || []).forEach(function (t) {
      steps.push({ lbl: t.nama, val: t.eff, type: 'up' });
    });
    if (g.lb) steps.push({ lbl: 'Lembur', val: g.lb, type: 'up' });
    if (g.thrBruto) steps.push({ lbl: 'THR bruto', val: g.thrBruto, type: 'up' });
    steps.push({ lbl: '= Gross PPh 21', val: g.grossPPh, type: 'sum' });
    steps.push({
      lbl: 'PPh 21 (TER ' + (g.ptkpStatus || k.ptkp) + ' ' + (rate * 100).toFixed(2) + '%)',
      val: -g.pph,
      type: 'down',
      tip: 'PMK 168/2023 — tarif efektif rata-rata',
    });
    steps.push({ lbl: 'BPJS karyawan', val: -bpjsKar, type: 'down' });
    if (potLain) steps.push({ lbl: 'Potongan tetap', val: -potLain, type: 'down' });
    if (potKehadiran)
      steps.push({
        lbl: 'Potongan kehadiran',
        val: -potKehadiran,
        type: 'down',
        tip: (g.potKehadiran.details || [])
          .map(function (d) {
            return d.label + ': ' + fmt(d.nilai);
          })
          .join(' · '),
      });
    if (g.pphRet) steps.push({ lbl: 'Pengembalian PPh', val: g.pphRet, type: 'up' });
    if (g.refundPph) steps.push({ lbl: 'Lebih bayar PPh (dikembalikan)', val: g.refundPph, type: 'up' });
    if (g.refundPphBawa) steps.push({ lbl: 'Pengembalian PPh tahun lalu', val: g.refundPphBawa, type: 'up' });
    steps.push({ lbl: 'Take Home Pay', val: g.neto, type: 'final' });

    var maxAbs = Math.max.apply(
      null,
      steps.map(function (s) {
        return Math.abs(s.val || 0);
      }).concat([1])
    );

    return (
      '<div class="wf-header"><strong>' +
      escapeHtml(k.nama) +
      '</strong><span>' +
      escapeHtml(k.nik) +
      ' · ' +
      escapeHtml(pNama) +
      '</span></div>' +
      '<div class="wf-steps">' +
      steps
        .map(function (s) {
          var w = Math.max(8, Math.round((Math.abs(s.val) / maxAbs) * 100));
          var cls = 'wf-step wf-step-' + (s.type || 'mid');
          return (
            '<div class="' +
            cls +
            '">' +
            '<div class="wf-step-lbl">' +
            escapeHtml(s.lbl) +
            (s.tip ? '<span class="wf-tip" title="' + escapeHtml(s.tip) + '">ⓘ</span>' : '') +
            '</div>' +
            '<div class="wf-step-bar-wrap"><div class="wf-step-bar" style="width:' +
            w +
            '%"></div></div>' +
            '<div class="wf-step-val">' +
            (s.val < 0 ? '−' : '') +
            fmt(Math.abs(s.val)) +
            '</div></div>'
          );
        })
        .join('') +
      '</div>'
    );
  };

  window.sigajiOpenExplain = function (nik, pNama) {
    var k = (karyawan || []).find(function (x) {
      return x && x.nik === nik;
    });
    if (!k) {
      toast('Karyawan tidak ditemukan');
      return;
    }
    var pn = pNama || (typeof PA === 'function' ? PA().nama : '');
    var g = hitungGaji(k, pn);
    var body = document.getElementById('wf-explain-body');
    var panel = document.getElementById('wf-explain-panel');
    var ov = document.getElementById('wf-explain-overlay');
    if (!body || !panel) return;
    var html = sigajiBuildWaterfallHtml(k, pn, g);
    body.innerHTML = html;
    panel.classList.add('show');
    if (ov) ov.classList.add('show');
  };

  window.sigajiOpenExplainSummary = function (focus) {
    var p = typeof PA === 'function' ? PA() : null;
    if (!p) return;
    var list = typeof karyawanListPeriode === 'function' ? karyawanListPeriode(p) : [];
    var tB = 0;
    var tP = 0;
    var tN = 0;
    var tBpjs = 0;
    list.forEach(function (k) {
      var g = hitungGaji(k, p.nama);
      tB += g.grossPPh || 0;
      tP += g.pph || 0;
      tN += g.neto || 0;
      tBpjs += (g.bpjs.kes_kar || 0) + (g.bpjs.jht_kar || 0) + (g.bpjs.jp_kar || 0);
    });
    var steps = [
      { lbl: 'Total gross PPh 21 (semua karyawan)', val: tB, type: 'sum' },
      { lbl: 'Total PPh 21 terutang', val: -tP, type: 'down' },
      { lbl: 'Total BPJS karyawan', val: -tBpjs, type: 'down' },
      { lbl: 'Total neto (THP)', val: tN, type: 'final' },
    ];
    var maxAbs = Math.max(tB, tP, tN, 1);
    var body = document.getElementById('wf-explain-body');
    var panel = document.getElementById('wf-explain-panel');
    var ov = document.getElementById('wf-explain-overlay');
    if (!body || !panel) return;
    var html =
      '<div class="wf-header"><strong>Ringkasan periode</strong><span>' +
      escapeHtml(p.nama) +
      '</span></div><p class="u-muted-11">Agregat ' +
      String(list.length) +
      ' karyawan. Fokus: <strong>' +
      escapeHtml(focus || 'neto') +
      '</strong>. Klik ? di tabel penggajian untuk per orang.</p>' +
      '<div class="wf-steps">' +
      steps
        .map(function (s) {
          var w = Math.max(8, Math.round((Math.abs(s.val) / maxAbs) * 100));
          return (
            '<div class="wf-step wf-step-' +
            s.type +
            '"><div class="wf-step-lbl">' +
            escapeHtml(s.lbl) +
            '</div><div class="wf-step-bar-wrap"><div class="wf-step-bar" style="width:' +
            String(w) +
            '%"></div></div><div class="wf-step-val">' +
            (s.val < 0 ? '−' : '') +
            fmt(Math.abs(s.val)) +
            '</div></div>'
          );
        })
        .join('') +
      '</div>';
    body.innerHTML = html;
    panel.classList.add('show');
    if (ov) ov.classList.add('show');
  };

  window.sigajiCloseExplain = function () {
    var panel = document.getElementById('wf-explain-panel');
    var ov = document.getElementById('wf-explain-overlay');
    if (panel) panel.classList.remove('show');
    if (ov) ov.classList.remove('show');
  };

  /* ── Period timeline ── */
  function timelineMetaYear(p) {
    if (!p || typeof sigajiPeriodePayrollMeta !== 'function') return 0;
    var y = sigajiPeriodePayrollMeta(p).year;
    return y >= 2000 && y < 2100 ? y : 0;
  }

  window.sigajiCollectTimelineYears = function (list, nowYear) {
    var set = {};
    (list || []).forEach(function (p) {
      var y = timelineMetaYear(p);
      if (y) set[y] = 1;
    });
    var ny = parseInt(nowYear, 10) || new Date().getFullYear();
    if (ny >= 2000 && ny < 2100) set[ny] = 1;
    return Object.keys(set)
      .map(function (k) {
        return parseInt(k, 10);
      })
      .sort(function (a, b) {
        return a - b;
      });
  };

  window.sigajiTimelineItemsForYear = function (list, year) {
    var sorted =
      typeof sortPeriodesByPayrollYm === 'function'
        ? sortPeriodesByPayrollYm(list || [], false)
        : (list || []).slice();
    var yr = parseInt(year, 10) || 0;
    var filtered = sorted.filter(function (p) {
      return timelineMetaYear(p) === yr;
    });
    var byYm = {};
    filtered.forEach(function (p) {
      var meta = typeof sigajiPeriodePayrollMeta === 'function' ? sigajiPeriodePayrollMeta(p) : {};
      if (!meta.ym) return;
      var prev = byYm[meta.ym];
      if (
        !prev ||
        p.status === 'aktif' ||
        (prev.status !== 'aktif' && String(p.end || '') > String(prev.end || ''))
      ) {
        byYm[meta.ym] = p;
      }
    });
    return Object.keys(byYm)
      .sort()
      .map(function (k) {
        return byYm[k];
      });
  };

  window.sigajiSetTimelineYear = function (year) {
    var y = parseInt(year, 10);
    if (!y) return;
    window.__sigajiTimelineYear = y;
    if (typeof sigajiRenderPeriodTimeline === 'function') sigajiRenderPeriodTimeline();
  };

  window.sigajiRenderPeriodTimeline = function () {
    var bar = document.getElementById('period-timeline-bar');
    if (!bar || typeof sigajiPeriodePayrollMeta !== 'function') return;
    var nowY = new Date().getFullYear();
    var active = typeof PA === 'function' ? PA() : null;
    var years = sigajiCollectTimelineYears(periodes || [], nowY);
    var yr = parseInt(window.__sigajiTimelineYear, 10) || 0;
    if (!yr) {
      yr = timelineMetaYear(active) || nowY;
      window.__sigajiTimelineYear = yr;
    }
    if (years.indexOf(yr) < 0) {
      years.push(yr);
      years.sort(function (a, b) {
        return a - b;
      });
    }
    var items = sigajiTimelineItemsForYear(periodes || [], yr);
    var yi = years.indexOf(yr);
    var prevY = yi > 0 ? years[yi - 1] : 0;
    var nextY = yi >= 0 && yi < years.length - 1 ? years[yi + 1] : 0;
    var yearOpts = years
      .map(function (y) {
        var ys = escapeHtml(String(y));
        return (
          '<option value="' +
          ys +
          '"' +
          (y === yr ? ' selected' : '') +
          '>' +
          ys +
          '</option>'
        );
      })
      .join('');
    var parts = [];
    parts.push('<div class="ptl-year">');
    parts.push('<button type="button" class="ptl-year-btn"');
    if (prevY) {
      parts.push(sigajiDataAction('periode-timeline-year', { year: prevY }));
      parts.push(' aria-label="Tahun sebelumnya" title="' + escapeHtml(String(prevY)) + '">');
    } else {
      parts.push(' disabled aria-label="Tahun sebelumnya">');
    }
    parts.push('&lsaquo;</button><select class="ptl-year-sel" id="ptl-year-sel" aria-label="Tahun periode gaji"');
    parts.push(sigajiDataAction('periode-timeline-year'));
    parts.push('>');
    parts.push(yearOpts);
    parts.push('</select><button type="button" class="ptl-year-btn"');
    if (nextY) {
      parts.push(sigajiDataAction('periode-timeline-year', { year: nextY }));
      parts.push(' aria-label="Tahun berikutnya" title="' + escapeHtml(String(nextY)) + '">');
    } else {
      parts.push(' disabled aria-label="Tahun berikutnya">');
    }
    parts.push('&rsaquo;</button></div><div class="ptl-scroll">');
    if (!items.length) {
      parts.push(
        '<div class="ptl-empty">Belum ada periode ' +
          escapeHtml(String(yr)) +
          '. Buat di Master \u2192 Periode.</div>'
      );
    } else {
      parts.push(
        items
          .map(function (p) {
            var meta = sigajiPeriodePayrollMeta(p);
            var lbl = meta.label || p.nama || '-';
            var tip =
              (p.nama || '-') +
              ' · ' +
              (typeof fmtDate === 'function' ? fmtDate(p.start) : p.start) +
              ' – ' +
              (typeof fmtDate === 'function' ? fmtDate(p.end) : p.end);
            if (meta.crossesPriorMonth && meta.priorDays > 0) {
              tip += ' (termasuk ' + meta.priorDays + ' hari bulan sebelumnya)';
            }
            var cls = 'ptl-item';
            if (active && (active.id === p.id || active.nama === p.nama)) cls += ' active';
            if (p.snapshot_locked) cls += ' locked';
            if (meta.crossesPriorMonth) cls += ' ptl-cross';
            return (
              '<button type="button" class="' +
              cls +
              '"' +
              sigajiDataAction('periode-timeline', { id: p.id }) +
              ' title="' +
              escapeHtml(tip) +
              '">' +
              escapeHtml(lbl) +
              '</button>'
            );
          })
          .join('')
      );
    }
    parts.push('</div>');
    bar.innerHTML = parts.join('');
  };

  window.sigajiSwitchPeriodeTimeline = function (id) {
    window.__sigajiAbMonth = '';
    var p = typeof periodesFindById === 'function' ? periodesFindById(id) : null;
    var y = timelineMetaYear(p);
    if (y) window.__sigajiTimelineYear = y;
    if (typeof aktifkanPeriode === 'function') aktifkanPeriode(id);
    sigajiRenderPeriodTimeline();
    try {
      if (typeof sigajiUpdatePeriodStickyBar === 'function') sigajiUpdatePeriodStickyBar();
    } catch (e) {
      sigajiCatchWarn('js/modules/sigaji-product-v3.js', e);
    }
  };

  /* ── Theme & density ── */
  function prefsKey() {
    return 'sigaji_ui_prefs';
  }

  var UI_THEMES = ['brand', 'kertas', 'siang'];
  var UI_THEME_DEFAULT = 'brand';

  /** Tema lama (Terang, Gelap) atau nilai tak dikenal → Default. */
  window.sigajiNormalizeUiTheme = function (theme) {
    return UI_THEMES.indexOf(theme) >= 0 ? theme : UI_THEME_DEFAULT;
  };

  window.sigajiGetUiPrefs = function () {
    var prefs = null;
    try {
      var raw = localStorage.getItem(prefsKey());
      if (raw) prefs = JSON.parse(raw);
    } catch(e){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e);}
    if (!prefs || typeof prefs !== 'object') prefs = { density: 'comfortable' };
    prefs.theme = sigajiNormalizeUiTheme(prefs.theme);
    return prefs;
  };

  function parseHexRgb(hex) {
    var h = String(hex || '').replace('#', '').trim();
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length === 8) h = h.slice(0, 6);
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  function relLum(rgb) {
    function f(x) {
      x = x / 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    }
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  }

  function toHex(rgb) {
    function p(n) {
      var s = Math.max(0, Math.min(255, Math.round(n))).toString(16);
      return s.length === 1 ? '0' + s : s;
    }
    return '#' + p(rgb[0]) + p(rgb[1]) + p(rgb[2]);
  }

  function mixRgb(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  }

  /** Warna aksen yang aman: teks di atasnya tidak tertutup background. */
  function brandPalette(hex) {
    var rgb = parseHexRgb(hex) || parseHexRgb('#1a56a0');
    var btn = rgb.slice();
    var i = 0;
    while (relLum(btn) > 0.45 && i < 10) {
      btn = mixRgb(btn, [0, 0, 0], 0.16);
      i++;
    }
    var dark = mixRgb(btn, [0, 0, 0], 0.28);
    var onBtn = relLum(btn) > 0.55 ? '#1e2330' : '#ffffff';
    return {
      accent: toHex(rgb),
      btn: toHex(btn),
      dark: toHex(dark),
      onPrimary: onBtn,
      ink: relLum(rgb) > 0.55 ? '#1e2330' : toHex(dark),
    };
  }

  function brandAccentRaw() {
    var c = perusahaan && perusahaan.brand_color;
    if (c && String(c).trim() && parseHexRgb(c)) return String(c).trim();
    return '#1a56a0';
  }

  function paintBrandTopbar(theme) {
    var tb = document.querySelector('.topbar');
    if (!tb) return;
    if (theme === 'brand') tb.classList.add('topbar--brand-accent');
    else tb.classList.remove('topbar--brand-accent');
  }

  function clearBrandVars(root) {
    ['--ux-accent', '--ux-accent-dark', '--ux-accent-ink', '--on-primary', '--blue', '--blue-dark', '--color-primary'].forEach(function (k) {
      root.style.removeProperty(k);
    });
  }

  /* Tema "Paper" memakai font sendiri (Fraunces / IBM Plex); dimuat hanya saat dipakai. */
  var KERTAS_THEME = 'kertas';
  var KERTAS_FONT_HREF =
    'https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500;1,9..144,600&family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap';
  function ensureKertasFonts() {
    if (document.getElementById('sigaji-font-kertas')) return;
    var link = document.createElement('link');
    link.id = 'sigaji-font-kertas';
    link.rel = 'stylesheet';
    link.href = KERTAS_FONT_HREF;
    document.head.appendChild(link);
  }
  var SIANG_THEME = 'siang';
  var SIANG_FONT_HREF =
    'https://fonts.googleapis.com/css2?family=Source+Sans+3:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&display=swap';
  function ensureSiangFonts() {
    if (document.getElementById('sigaji-font-siang')) return;
    var link = document.createElement('link');
    link.id = 'sigaji-font-siang';
    link.rel = 'stylesheet';
    link.href = SIANG_FONT_HREF;
    document.head.appendChild(link);
  }

  window.sigajiApplyUiPrefs = function (prefs) {
    prefs = prefs || sigajiGetUiPrefs();
    var root = document.documentElement;
    var theme = sigajiNormalizeUiTheme(prefs.theme);
    prefs.theme = theme;
    root.setAttribute('data-theme', theme);
    root.setAttribute('data-density', prefs.density || 'comfortable');
    paintBrandTopbar(theme);
    if (theme === KERTAS_THEME) ensureKertasFonts();
    if (theme === SIANG_THEME) ensureSiangFonts();
    if (theme === 'brand') {
      var pal = brandPalette(brandAccentRaw());
      root.style.setProperty('--ux-accent', pal.btn);
      root.style.setProperty('--ux-accent-dark', pal.dark);
      root.style.setProperty('--ux-accent-ink', pal.ink);
      root.style.setProperty('--on-primary', pal.onPrimary);
      root.style.setProperty('--blue', pal.btn);
      root.style.setProperty('--blue-dark', pal.dark);
      root.style.setProperty('--color-primary', pal.btn);
    } else {
      clearBrandVars(root);
    }
    try {
      var themeColor = '#ffffff';
      if (theme === 'brand') themeColor = (root.style.getPropertyValue('--color-primary') || '').trim() || '#1a56a0';
      else if (theme === 'kertas') themeColor = '#f4efe4';
      else if (theme === 'siang') themeColor = '#f3f6f2';
      var metaTc = document.querySelector('meta[name="theme-color"]');
      if (metaTc) metaTc.setAttribute('content', themeColor);
    } catch (eTc) {
      sigajiCatchWarn('js/modules/sigaji-product-v3.js', eTc);
    }
    try {
      localStorage.setItem(prefsKey(), JSON.stringify(prefs));
    } catch (e2) {
      sigajiCatchWarn('js/modules/sigaji-product-v3.js', e2);
    }
    var densEl = document.getElementById('ui-pref-density');
    var themeEl = document.getElementById('ui-pref-theme');
    var densM = document.getElementById('ui-pref-density-mobile');
    var themeM = document.getElementById('ui-pref-theme-mobile');
    var densVal = prefs.density || 'comfortable';
    var themeVal = theme;
    if (densEl) densEl.value = densVal;
    if (themeEl) themeEl.value = themeVal;
    if (densM) densM.value = densVal;
    if (themeM) themeM.value = themeVal;
  };

  var UI_PREF_LABEL = {
    comfortable: 'Longgar',
    compact: 'Rapat',
    brand: 'Default',
    kertas: 'Paper',
    siang: 'Green',
  };

  window.sigajiSetUiPref = function (key, val) {
    var p = sigajiGetUiPrefs();
    p[key] = key === 'theme' ? sigajiNormalizeUiTheme(val) : val;
    val = p[key];
    sigajiApplyUiPrefs(p);
    toast('Tampilan: ' + (UI_PREF_LABEL[val] || val));
  };

  /* ── Narrative report ── */
  window.sigajiRenderPayrollNarrative = function (ctx) {
    var wrap = document.getElementById('dash-narrative-wrap');
    if (!wrap) return;
    var p = ctx.p || (typeof PA === 'function' ? PA() : null);
    if (!p) {
      wrap.innerHTML = '';
      return;
    }
    var text = sigajiGenerateNarrativeText(ctx);
    var html =
      '<div class="narrative-box">' +
      '<div class="narrative-text">' +
      text +
      '</div>' +
      '<div class="fl gap1 flex-wrap" style="margin-top:.65rem">' +
      '<button type="button" class="btn btn-sm btn-p"' + sigajiDataAction('invoke', { fn: 'sigajiExportNarrativePdf' }) + '>&#128196; Export PDF</button>' +
      '<button type="button" class="btn btn-sm btn-out"' + sigajiDataAction('invoke', { fn: 'sigajiCopyNarrative' }) + '>Salin teks</button>' +
      '</div></div>';
    wrap.innerHTML = html;
    window.__sigajiNarrativePlain = wrap.querySelector('.narrative-text')
      ? wrap.querySelector('.narrative-text').innerText
      : '';
  };

  /** Rentang YTD kehadiran: 1 Januari tahun periode aktif → akhir periode aktif. */
  function sigajiAttendanceYtdRange(p) {
    var toIso =
      typeof toIsoDate === 'function'
        ? toIsoDate
        : function (v) {
            var t = String(v || '').trim();
            return t.length >= 10 ? t.substring(0, 10) : t;
          };
    var endIso = toIso(p && p.end ? p.end : '');
    if (!endIso || endIso.length < 7) return { start: '', end: '', label: '' };
    var yr = endIso.substring(0, 4);
    var start = yr + '-01-01';
    var bulan = [
      'Januari',
      'Februari',
      'Maret',
      'April',
      'Mei',
      'Juni',
      'Juli',
      'Agustus',
      'September',
      'Oktober',
      'November',
      'Desember',
    ];
    var mIdx = parseInt(endIso.substring(5, 7), 10) - 1;
    var endBulan = bulan[mIdx >= 0 && mIdx < 12 ? mIdx : 0] || endIso.substring(5, 7);
    var label =
      mIdx === 0 ? 'Januari ' + yr : 'Januari–' + endBulan + ' ' + yr;
    return { start: start, end: endIso, label: label, year: yr };
  }

  /**
   * Rekap absensi sakit/izin/alpha per karyawan — kumulatif YTD (Jan → akhir periode aktif).
   * Hanya karyawan yang sering: ada alpha, atau total/single-kategori melewati ambang YTD.
   */
  window.sigajiAttendanceWarnings = function (p) {
    if (!p || typeof karyawanListPeriode !== 'function' || typeof absensi === 'undefined') {
      return { range: sigajiAttendanceYtdRange(p), rows: [] };
    }
    var toIso =
      typeof toIsoDate === 'function'
        ? toIsoDate
        : function (v) {
            var t = String(v || '').trim();
            return t.length >= 10 ? t.substring(0, 10) : t;
          };
    var range = sigajiAttendanceYtdRange(p);
    var pStart = range.start;
    var pEnd = range.end;
    var list = karyawanListPeriode(p) || [];
    var out = [];
    list.forEach(function (k) {
      if (!k || !k.nik) return;
      var abNik = absensi[k.nik] || {};
      var nSakit = 0,
        nIzin = 0,
        nAlpha = 0;
      Object.keys(abNik).forEach(function (tglRaw) {
        var tgl = toIso(tglRaw);
        if (!tgl) return;
        if (pStart && tgl < pStart) return;
        if (pEnd && tgl > pEnd) return;
        var st = abNik[tglRaw];
        if (st === 'sakit') nSakit += 1;
        else if (st === 'setengah_sakit') nSakit += 0.5;
        else if (st === 'izin') nIzin += 1;
        else if (st === 'setengah_ijin') nIzin += 0.5;
        else if (st === 'alpha') nAlpha += 1;
      });
      var total = nSakit + nIzin + nAlpha;
      if (total <= 0) return;
      out.push({
        nik: k.nik,
        nama: k.nama || k.nik,
        sakit: nSakit,
        izin: nIzin,
        alpha: nAlpha,
        total: total,
      });
    });
    // Ambang YTD: alpha ≥1, atau total ≥6 hari, atau satu kategori (sakit/izin) ≥5 hari.
    out = out.filter(function (r) {
      return (
        r.alpha >= 1 ||
        r.total >= 6 ||
        r.sakit >= 5 ||
        r.izin >= 5
      );
    });
    out.sort(function (a, b) {
      if (b.alpha !== a.alpha) return b.alpha - a.alpha;
      return b.total - a.total;
    });
    return { range: range, rows: out };
  };

  function sigajiFmtHari(n) {
    if (n === Math.floor(n)) return String(n);
    return String(n).replace('.', ',');
  }

  window.sigajiGenerateNarrativeText = function (ctx) {
    ctx = ctx || {};
    var p = ctx.p;
    var prev =
      typeof sigajiPreviousPeriode === 'function' ? sigajiPreviousPeriode(p) : null;
    var nNow = ctx.nKar || 0;
    var nPrev = 0;
    var tNPrev = 0;
    if (prev) {
      var listP =
        typeof karyawanListPeriode === 'function' ? karyawanListPeriode(prev) : [];
      nPrev = listP.length;
      listP.forEach(function (k) {
        tNPrev += hitungGaji(k, prev.nama).neto || 0;
      });
    }
    var tN = ctx.tN || 0;
    var tB = ctx.tB || 0;
    var tP = ctx.tP || 0;
    var pctNeto = tNPrev > 0 ? (((tN - tNPrev) / tNPrev) * 100).toFixed(1) : null;
    var pctPph = prev && ctx.tP != null && tNPrev
      ? null
      : null;
    var hireDelta = nNow - nPrev;
    var paras = [];
    paras.push(
      '<p><strong>Ringkasan payroll ' +
        escapeHtml(p.nama) +
        '</strong> (' +
        fmtDate(p.start) +
        ' – ' +
        fmtDate(p.end) +
        '). Perkiraan total biaya tenaga kerja (neto) <strong>' +
        fmt(tN) +
        '</strong> untuk <strong>' +
        nNow +
        '</strong> karyawan aktif.</p>'
    );
    if (pctNeto != null) {
      paras.push(
        '<p>Neto ' +
          (parseFloat(pctNeto) >= 0 ? 'naik' : 'turun') +
          ' <strong>' +
          Math.abs(parseFloat(pctNeto)) +
          '%</strong> dibanding periode sebelumnya' +
          (prev ? ' (' + escapeHtml(prev.nama) + ')' : '') +
          (hireDelta !== 0
            ? ' — headcount ' + (hireDelta > 0 ? 'bertambah ' + hireDelta : 'berkurang ' + Math.abs(hireDelta))
            : '') +
          '.</p>'
      );
    }
    paras.push(
      '<p>Estimasi gross PPh <strong>' +
        fmt(tB) +
        '</strong>, PPh 21 <strong>' +
        fmt(tP) +
        '</strong>. Bayar gaji: <strong>' +
        fmtDate(p.bayar) +
        '</strong>' +
        (p.thr_aktif ? '; periode termasuk <strong>THR ' + escapeHtml(p.thr_nama || '') + '</strong>.' : '.') +
        '</p>'
    );
    if (ctx.pAp > 0) {
      paras.push('<p><span class="narrative-warn">⚠ ' + ctx.pAp + ' approval masih tertunda — selesaikan sebelum transfer.</span></p>');
    }
    var anom =
      typeof sigajiPayrollAnomaliesActionable === 'function'
        ? sigajiPayrollAnomaliesActionable(p.nama).filter(function (a) {
            return a.severity === 'high';
          })
        : [];
    if (anom.length) {
      paras.push('<p><span class="narrative-warn">⚠ ' + anom.length + ' anomali payroll perlu dicek (NPWP/NIK, neto, PPh).</span></p>');
    }
    var absPack =
      typeof window.sigajiAttendanceWarnings === 'function'
        ? window.sigajiAttendanceWarnings(p)
        : { range: {}, rows: [] };
    var absWarn = absPack.rows || [];
    var absRangeLbl = absPack.range && absPack.range.label ? absPack.range.label : 'tahun berjalan';
    if (absWarn.length) {
      var items = absWarn
        .slice(0, 8)
        .map(function (r) {
          var parts = [];
          if (r.alpha > 0) parts.push('<strong>' + sigajiFmtHari(r.alpha) + '× alpha</strong>');
          if (r.sakit > 0) parts.push(sigajiFmtHari(r.sakit) + '× sakit');
          if (r.izin > 0) parts.push(sigajiFmtHari(r.izin) + '× izin');
          return (
            '<li>' +
            escapeHtml(r.nama) +
            ' <span class="u-muted-11">(' +
            escapeHtml(r.nik) +
            ')</span> — ' +
            parts.join(', ') +
            '</li>'
          );
        })
        .join('');
      var lebih = absWarn.length > 8 ? ' <span class="u-muted-11">(+' + (absWarn.length - 8) + ' karyawan lain)</span>' : '';
      paras.push(
        '<p><span class="narrative-warn">⚠ Peringatan kehadiran (kumulatif ' +
          escapeHtml(absRangeLbl) +
          ')</span> — ' +
          absWarn.length +
          ' karyawan dengan pola ketidakhadiran menonjol' +
          lebih +
          ':</p><ul class="narrative-abs-list">' +
          items +
          '</ul>'
      );
    }
    paras.push('<p class="u-muted-11">Dokumen estimasi — angka final mengikuti proses penggajian &amp; snapshot periode. Peringatan kehadiran dihitung kumulatif Januari–akhir periode aktif (bukan bulan ini saja): alpha ≥1, total ≥6 hari, atau sakit/izin masing-masing ≥5 hari.</p>');
    return paras.join('');
  };

  window.sigajiCopyNarrative = function () {
    var t = window.__sigajiNarrativePlain || '';
    if (navigator.clipboard && t) {
      navigator.clipboard.writeText(t).then(function () {
        toast('Cerita payroll disalin');
      });
    }
  };

  window.sigajiExportNarrativePdf = function () {
    var t = window.__sigajiNarrativePlain || '';
    if (!t || (typeof sigajiJsPdfCtor === 'function' ? !sigajiJsPdfCtor() : typeof window.jspdf === 'undefined')) {
      toast('PDF tidak tersedia — muat ulang halaman');
      return;
    }
    var doc = typeof sigajiNewJsPdf === 'function' ? sigajiNewJsPdf() : new window.jspdf.jsPDF({ format: 'a4', unit: 'mm' });
    var nama = (perusahaan && perusahaan.nama) || 'Perusahaan';
    var p = typeof PA === 'function' ? PA() : null;
    var y = 48;
    if (typeof sigajiPdfMagazineCover === 'function') {
      y = sigajiPdfMagazineCover(doc, {
        eyebrow: 'Ringkasan Eksekutif',
        title: 'Cerita Payroll',
        subtitle: nama,
        meta: p ? p.nama + ' · ' + fmtDate(p.bayar) : '',
      });
    }
    doc.setFillColor(248, 250, 252);
    doc.rect(12, y, 186, 28, 'F');
    doc.setFontSize(9);
    doc.setTextColor(80, 80, 80);
    doc.text('Ringkasan untuk direksi — bahasa Indonesia, satu halaman.', 16, y + 8);
    if (p) {
      doc.setFont(undefined, 'bold');
      doc.setTextColor(26, 86, 160);
      doc.text(String(p.nama), 16, y + 18);
    }
    y += 36;
    doc.setFont(undefined, 'normal');
    doc.setTextColor(30, 30, 30);
    doc.setFontSize(10.5);
    var lines = doc.splitTextToSize(t, 178);
    lines.forEach(function (ln) {
      if (y > 270) {
        if (typeof sigajiPdfMagazineFooter === 'function') sigajiPdfMagazineFooter(doc, doc.internal.getNumberOfPages());
        doc.addPage();
        y = 20;
      }
      doc.text(ln, 16, y);
      y += 5.2;
    });
    if (typeof sigajiPdfMagazineFooter === 'function') sigajiPdfMagazineFooter(doc, doc.internal.getNumberOfPages());
    doc.save('cerita-payroll-' + (p && p.nama ? p.nama.replace(/\s+/g, '-') : 'periode') + '.pdf');
    toast('PDF cerita payroll diunduh');
  };

  /* ── Product tour ── */
  var tourIdx = 0;

  window.sigajiProductTourStart = function (force) {
    if (!force) {
      try {
        if (localStorage.getItem('sigaji_tour_done') === '1') return;
      } catch(e){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e);}
    }
    tourIdx = 0;
    sigajiProductTourShowStep();
    var ov = document.getElementById('sigaji-tour-overlay');
    if (ov) ov.classList.add('show');
  };

  function sigajiProductTourShowStep() {
    var step = TOUR_STEPS[tourIdx];
    var pop = document.getElementById('sigaji-tour-popover');
    if (!step || !pop) return;
    document.querySelectorAll('.sigaji-tour-highlight').forEach(function (el) {
      el.classList.remove('sigaji-tour-highlight');
    });
    if (step.goto && typeof showPg === 'function') showPg(step.goto);
    document.getElementById('sigaji-tour-title').textContent = step.title;
    document.getElementById('sigaji-tour-body').textContent = step.body;
    document.getElementById('sigaji-tour-step-lbl').textContent =
      'Langkah ' + (tourIdx + 1) + ' / ' + TOUR_STEPS.length;
    var prev = document.getElementById('sigaji-tour-prev');
    if (prev) prev.style.display = tourIdx > 0 ? '' : 'none';
    var place = function () {
      var target = document.querySelector(step.highlightSel || step.sel);
      pop.style.transform = '';
      if (target) {
        target.classList.add('sigaji-tour-highlight');
        target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        var r = target.getBoundingClientRect();
        pop.style.top = Math.min(window.innerHeight - 200, r.bottom + 12) + 'px';
        pop.style.left = Math.max(12, Math.min(window.innerWidth - 320, r.left)) + 'px';
      } else {
        pop.style.top = '120px';
        pop.style.left = '50%';
        pop.style.transform = 'translateX(-50%)';
      }
    };
    if (step.goto) setTimeout(place, 280);
    else place();
  }

  window.sigajiProductTourNext = function () {
    tourIdx++;
    if (tourIdx >= TOUR_STEPS.length) {
      sigajiProductTourEnd(true);
      return;
    }
    sigajiProductTourShowStep();
  };

  window.sigajiProductTourPrev = function () {
    tourIdx = Math.max(0, tourIdx - 1);
    sigajiProductTourShowStep();
  };

  window.sigajiProductTourEnd = function (done) {
    var ov = document.getElementById('sigaji-tour-overlay');
    if (ov) ov.classList.remove('show');
    document.querySelectorAll('.sigaji-tour-highlight').forEach(function (el) {
      el.classList.remove('sigaji-tour-highlight');
    });
    if (done) {
      try {
        localStorage.setItem('sigaji_tour_done', '1');
      } catch(e){sigajiCatchWarn("js/modules/sigaji-product-v3.js",e);}
    }
  };

  window.sigajiMaybeProductTour = function () {
    if (typeof sigajiOnboardingNeeded === 'function' && sigajiOnboardingNeeded()) return;
    setTimeout(function () {
      if (typeof sigajiOnboardingNeeded === 'function' && sigajiOnboardingNeeded()) return;
      sigajiProductTourStart(false);
    }, 1200);
  };

  document.addEventListener('DOMContentLoaded', function () {
    sigajiApplyUiPrefs(sigajiGetUiPrefs());
  });
  if (document.readyState !== 'loading') sigajiApplyUiPrefs(sigajiGetUiPrefs());
})();
