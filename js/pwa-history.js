/* SiGaji — riwayat halaman/modal untuk tombol kembali PWA (iOS geser, Android back). */
(function (w) {
  var pop = false;

  function enabled() {
    return typeof w.history !== 'undefined' && typeof w.history.pushState === 'function';
  }

  function currentPg() {
    var el = document.querySelector && document.querySelector('.pg.active');
    if (!el || !el.id) return '';
    return el.id.replace(/^pg-/, '');
  }

  function baseUrl() {
    return w.location.pathname + (w.location.search || '');
  }

  function hashFor(pg) {
    return pg ? '#' + encodeURIComponent(pg) : '';
  }

  w.sigajiHistIsPop = function () {
    return pop;
  };

  var pushGen = 0;

  function installedApp() {
    try {
      return (w.matchMedia && w.matchMedia('(display-mode: standalone)').matches)
        || w.navigator.standalone === true;
    } catch (eStand) {
      return false;
    }
  }

  /** Jangan catat riwayat kalau lapisan sudah ditutup sebelum push tertunda. */
  function layerStillOpen(state) {
    if (!state || !document.getElementById) return true;
    if (state.sigaji === 'modal' && state.id) {
      var el = document.getElementById(state.id);
      return !!(el && el.classList && el.classList.contains('show'));
    }
    if (state.sigaji === 'panel') {
      var ov = document.getElementById('panel-overlay');
      return !!(ov && ov.classList && ov.classList.contains('show'));
    }
    return true;
  }

  function writePush(state) {
    var pg = (state && state.pg) || currentPg();
    var st = Object.assign({ sigaji: 1, pg: pg }, state || {});
    w.history.pushState(st, '', baseUrl() + hashFor(pg));
  }

  w.sigajiHistPush = function (state) {
    if (pop || !enabled()) return;
    var seq = ++pushGen;
    var run = function () {
      if (pop || seq !== pushGen || !enabled() || !layerStillOpen(state)) return;
      try { writePush(state); } catch (e) { /* ignore */ }
    };
    /* iOS/Android PWA: pushState di ketukan yang sama menahan gambar sampai sentuhan berikutnya. */
    if (installedApp()) w.setTimeout(run, 120);
    else run();
  };

  w.sigajiHistReplacePg = function (pg) {
    if (!enabled() || !pg) return;
    try {
      var st = Object.assign({}, w.history.state || {}, { sigaji: 1, pg: pg });
      w.history.replaceState(st, '', baseUrl() + hashFor(pg));
    } catch (e2) { /* ignore */ }
  };

  w.sigajiHistReplace = function (state) {
    if (pop || !enabled()) return;
    try {
      var pg = (state && state.pg) || currentPg();
      var st = Object.assign({ sigaji: 1, pg: pg }, state || {});
      w.history.replaceState(st, '', baseUrl() + hashFor(pg));
    } catch (eR) { /* ignore */ }
  };

  w.sigajiHistBackIf = function (kind) {
    if (pop || !enabled() || !w.history.state) return false;
    if (w.history.state.sigaji === kind) {
      w.history.back();
      return true;
    }
    return false;
  };

  function closeMbd(el) {
    if (!el) return;
    if (el.id === 'ab-status-sheet' && typeof w.abCloseStatusSheet === 'function') w.abCloseStatusSheet();
    else if (el.id === 'ab-confirm-sheet' && typeof w.abCloseConfirmSheet === 'function') w.abCloseConfirmSheet();
    else el.classList.remove('show');
  }

  w.sigajiHistCloseTopLayer = function (landed) {
    var keepId = landed && landed.sigaji === 'modal' ? landed.id : '';
    var mbds = document.querySelectorAll ? document.querySelectorAll('.mbd.show') : [];
    var i;
    for (i = mbds.length - 1; i >= 0; i--) {
      if (keepId && mbds[i].id === keepId) break;
      closeMbd(mbds[i]);
      return true;
    }
    var ov = document.getElementById('panel-overlay');
    if (ov && ov.classList.contains('show') && typeof w.closeAnyPanel === 'function') {
      w.closeAnyPanel(true);
      return true;
    }
    if (w.__sigajiPgOpenNik && typeof w.pgBukaKartu === 'function') {
      w.pgBukaKartu(w.__sigajiPgOpenNik);
      return true;
    }
    if (w.__sigajiKarOpenNik && typeof w.karBukaKartu === 'function') {
      w.karBukaKartu(w.__sigajiKarOpenNik);
      return true;
    }
    return false;
  };

  w.addEventListener('popstate', function (ev) {
    pop = true;
    try {
      w.sigajiHistCloseTopLayer(ev.state || {});
      var st = ev.state || {};
      var pg = st.pg || '';
      if (!pg) {
        try {
          var h = w.location.hash;
          if (h && h.length > 1) pg = decodeURIComponent(h.substring(1).split('?')[0]);
        } catch (e3) { /* ignore */ }
      }
      if (pg && pg !== currentPg() && typeof w.showPg === 'function') w.showPg(pg);
    } finally {
      pop = false;
    }
  });
})(typeof window !== 'undefined' ? window : this);
