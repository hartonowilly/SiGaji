/* SiGaji — periode, master perusahaan, backup, import */
// ── PERIODE & MASTER ─────────────────────────────
function toggleThrFields(){var aktif=document.getElementById('p-thr-aktif')&&document.getElementById('p-thr-aktif').checked;var f=document.getElementById('thr-fields');if(f)f.style.display=aktif?'block':'none';}
function renderPeriodes(){
  if(typeof sigajiWithSkeleton==='function'){
    return sigajiWithSkeleton('tb-periode',8,renderPeriodesBody);
  }
  renderPeriodesBody();
}
function syncKoreksiAbsensiOtomatisUi(){
  var el=document.getElementById('prs-koreksi-absensi-otomatis');
  if(!el)return;
  var on=!perusahaan||perusahaan.koreksi_absensi_otomatis!==false;
  el.checked=on;
}
function onKoreksiAbsensiOtomatisChange(){
  var el=document.getElementById('prs-koreksi-absensi-otomatis');
  if(!el)return;
  if(!perusahaan)perusahaan={};
  perusahaan.koreksi_absensi_otomatis=!!el.checked;
  saveAll();
  try{renderPenggajian();}catch(ePg){sigajiCatchWarn("js/modules/app-master.js",ePg);}
  toast(el.checked?'Koreksi absensi otomatis: aktif':'Koreksi absensi otomatis: nonaktif');
}
if(typeof window!=='undefined'){
  window.syncKoreksiAbsensiOtomatisUi=syncKoreksiAbsensiOtomatisUi;
  window.onKoreksiAbsensiOtomatisChange=onKoreksiAbsensiOtomatisChange;
}
function renderPeriodesBody(){
  syncKoreksiAbsensiOtomatisUi();
  renderPBanner('pb-master');
  var p=PA();var pn=document.getElementById('p-nama');
  if(pn&&!pn.value){
    pn.value=p.nama;
    if(document.getElementById('p-start'))document.getElementById('p-start').value=p.start;
    if(document.getElementById('p-end'))document.getElementById('p-end').value=p.end;
    if(document.getElementById('p-bayar'))document.getElementById('p-bayar').value=p.bayar;
    if(document.getElementById('p-status'))document.getElementById('p-status').value=p.status;
    var thrEl=document.getElementById('p-thr-aktif');if(thrEl)thrEl.checked=!!p.thr_aktif;
    toggleThrFields();
    if(p.thr_aktif){
      if(document.getElementById('p-thr-nama'))document.getElementById('p-thr-nama').value=p.thr_nama||'Idul Fitri 1447 H';
      if(document.getElementById('p-thr-bayar'))document.getElementById('p-thr-bayar').value=p.thr_bayar||'';
      if(document.getElementById('p-thr-hariraya'))document.getElementById('p-thr-hariraya').value=p.thr_hariraya||'';
    }
  }
  var periodeRows=typeof sortPeriodesByPayrollYm==='function'?sortPeriodesByPayrollYm(periodes||[],false):(typeof periodesSortedByStart==='function'?periodesSortedByStart(periodes):periodes||[]);
  document.getElementById('tb-periode').innerHTML=periodeRows.map(function(p){
    var lockBdg=p.snapshot_locked?'<span class="bdg b-err" style="margin-left:6px">Snapshot Terkunci</span>':'<span class="bdg b-gray" style="margin-left:6px">Snapshot Terbuka</span>';
    var lockBtn='<button class="btn btn-sm '+(p.snapshot_locked?'btn-out':'btn-p')+'"'+sigajiDataAction('periode-lock',{id:p.id})+'>'+(p.snapshot_locked?'Buka Kunci':'Kunci')+'</button>';
    var rebuildBtn='<button class="btn btn-sm btn-danger-out"'+sigajiDataAction('periode-rebuild',{id:p.id})+' title="Timpa snapshot periode ini dengan data Master saat ini">Rebuild Snapshot</button>';
    return '<tr><td><strong>'+p.nama+'</strong></td><td>'+p.start+'</td><td>'+p.end+'</td><td>'+p.bayar+'</td>'
      +'<td>'+(p.thr_aktif?'<div class="font-11 ct-purple fw-700">&#127873; '+(p.thr_nama||'THR')+'<br><span class="text-subtle" style="font-weight:400">Bayar: '+fmtDate(p.thr_bayar||'-')+'</span></div>':'&#8212;')+'</td>'
      +'<td><span class="bdg '+(p.status==='aktif'?'b-ok':'b-gray')+'">'+(p.status==='aktif'?'Aktif':'Tutup')+'</span>'+lockBdg+'</td>'
      +'<td><div class="fl gap1"><button class="btn btn-sm btn-out"'+sigajiDataAction('periode-aktifkan',{id:p.id})+'>Aktifkan</button>'+lockBtn+rebuildBtn+'<button class="btn btn-sm btn-r"'+sigajiDataAction('periode-hapus',{id:p.id})+'>Hapus</button></div></td></tr>';
  }).join('');
  updatePeriodeSimpanButtonState();
}
function renderPBanner(id){var p=PA();var el=document.getElementById(id);if(!el)return;var hP=Math.max(0,Math.ceil((new Date(p.bayar).getTime()-Date.now())/86400000));var thrBadge=p.thr_aktif?' <span class="font-12 rounded-pill" style="background:rgba(255,255,255,.22);padding:2px 8px">&#127873; THR</span>':'';var html='<div class="pb mb2"><div><div class="dash-hero-label">Periode Aktif</div><div class="dash-hero-title">'+escapeHtml(p.nama)+thrBadge+'</div><div class="dash-hero-meta">'+fmtDate(p.start)+' – '+fmtDate(p.end)+'</div></div><div class="text-right"><div class="dash-hero-count">'+String(hP)+'</div><div class="dash-hero-count-lbl">hari</div></div></div>';el.innerHTML=html;}
function toggleOpsiLebihBayar(){
  const tipe=document.getElementById('p-tipe-periode')&&document.getElementById('p-tipe-periode').value;
  const el=document.getElementById('fg-opsi-lebih-bayar');
  if(el)el.style.display=(tipe==='desember'||tipe==='resign')?'block':'none';
}
function isPeriodeSnapshotTerbuka(p){
  if(!p)return false;
  return p.snapshot_locked!==true;
}
function findPeriodeByNama(nama){
  var n=String(nama||'').trim().toLowerCase();
  if(!n)return null;
  return (periodes||[]).find(function(p){return String(p.nama||'').trim().toLowerCase()===n;})||null;
}
function isNamaPeriodeBaru(nama){
  return !findPeriodeByNama(nama);
}
/** Periode yang snapshot-nya masih terbuka (belum dikunci). */
function getPeriodesSnapshotTerbuka(excludeNama){
  var exNorm=excludeNama?String(excludeNama).trim().toLowerCase():'';
  return (periodes||[]).filter(function(p){
    if(!isPeriodeSnapshotTerbuka(p))return false;
    if(exNorm&&String(p.nama||'').trim().toLowerCase()===exNorm)return false;
    return true;
  });
}
function getNamaPeriodeForm(){
  var el=document.getElementById('p-nama');
  return el?String(el.value||'').trim():'';
}
/** Peringatan snapshot hanya relevan saat form menarget periode baru (nama belum ada di daftar). */
function shouldShowPeriodeSnapshotGuard(){
  var nama=getNamaPeriodeForm();
  if(nama&&!isNamaPeriodeBaru(nama))return false;
  return getPeriodesSnapshotTerbuka().length>0;
}
function hidePeriodeSnapshotGuard(){
  var el=document.getElementById('periode-guard-msg');
  if(!el)return;
  el.style.display='none';
  el.innerHTML='';
}
function renderPeriodeSnapshotGuardUi(blocking){
  var el=document.getElementById('periode-guard-msg');
  if(!el)return;
  if(!blocking){hidePeriodeSnapshotGuard();return;}
  if(!shouldShowPeriodeSnapshotGuard()){hidePeriodeSnapshotGuard();return;}
  var open=getPeriodesSnapshotTerbuka();
  if(typeof sortPeriodesByPayrollYm==='function')open=sortPeriodesByPayrollYm(open,false);
  var namaForm=getNamaPeriodeForm();
  var items=open.map(function(p){
    var aktif=p.status==='aktif'?' <span class="bdg b-ok font-9" style="vertical-align:middle">aktif</span>':'';
    return '<li style="margin:.2rem 0"><strong>'+escapeHtml(p.nama)+'</strong>'+aktif+' — snapshot terbuka</li>';
  }).join('');
  var names=open.map(function(p){return p.nama;}).join(', ');
  var sub=namaForm
    ?'Untuk menambah <strong>'+escapeHtml(namaForm)+'</strong>, kunci dulu snapshot periode berikut (tombol <em>Kunci</em> di tabel Riwayat Periode):'
    :'Kunci snapshot periode berikut sebelum menambah periode baru:';
  var hint='<p class="font-10 text-muted m-0 mt-sm leading-normal">Kunci periode aktif yang masih snapshot terbuka, lalu coba Simpan lagi.</p>';
  el.style.display='block';
  var html='<div class="rounded-md mt-lg font-12 leading-tight snap-guard-blocking" style="border:1.5px solid; padding:.75rem 1rem">'
    +'<strong>Periode baru ditolak.</strong> '+sub+'<ul style="margin:.45rem 0 .55rem 1.15rem">'+items+'</ul>'
    +hint
    +'<div class="fl gap1 mt-md"><button type="button" class="btn btn-sm btn-p"'+sigajiDataAction('invoke',{fn:'goToDaftarPeriode'})+'>Ke daftar periode</button></div></div>';
  el.innerHTML=html;
  toast('Kunci dulu: '+names+' (snapshot terbuka)');
}
function suggestNamaPeriodeBerikutnya(){
  var bulan=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  /** @type {Periode|null} */
  var latest=null;
  (periodes||[]).forEach(function(p){
    if(!p||!p.end)return;
    if(!latest||String(p.end)>String(latest.end))latest=p;
  });
  if(!latest||!latest.end){
    var now=new Date();
    return bulan[now.getMonth()]+' '+now.getFullYear();
  }
  var d=new Date(String(latest.end).substring(0,10)+'T12:00:00');
  d.setMonth(d.getMonth()+1);
  return bulan[d.getMonth()]+' '+d.getFullYear();
}
function mulaiFormPeriodeBaru(){
  var nama=suggestNamaPeriodeBerikutnya();
  var elN=document.getElementById('p-nama');if(elN)elN.value=nama;
  var st=document.getElementById('p-status');if(st)st.value='aktif';
  var thr=document.getElementById('p-thr-aktif');if(thr){thr.checked=false;toggleThrFields();}
  var pola=document.getElementById('p-pola');
  if(pola&&(!pola.value||pola.value==='custom'))pola.value='1-akhir';
  updatePolaPeriode();
  updatePeriodeSimpanButtonState();
  if(elN){try{elN.focus();}catch(e){sigajiCatchWarn('js/modules/app-master.js',e);}}
  toast('Form periode baru — tanggal mengikuti nama & pola');
}
function goToDaftarPeriode(){
  if(!canAccessModule('master')){toast('Tidak punya akses Master Perusahaan');return;}
  sigajiCloseNavDrawer();
  showPg('master');
  setTimeout(function(){
    var tab=document.querySelector('#pg-master .tab[data-mstab="periode"]');
    if(tab&&canAccessSubTab('master','periode'))switchTab(tab,'m-periode');
    var tb=document.getElementById('tb-periode');
    if(tb){try{tb.scrollIntoView({behavior:'smooth',block:'nearest'});}catch(e){tb.scrollIntoView(true);}}
  },100);
}
function guardCanBuatPeriodeBaru(nama){
  if(nama!=null&&nama!==''&&!isNamaPeriodeBaru(nama)){
    hidePeriodeSnapshotGuard();
    updatePeriodeSimpanButtonState();
    return true;
  }
  var open=getPeriodesSnapshotTerbuka();
  if(!open.length){
    hidePeriodeSnapshotGuard();
    updatePeriodeSimpanButtonState();
    return true;
  }
  renderPeriodeSnapshotGuardUi(true);
  updatePeriodeSimpanButtonState();
  return false;
}
function updatePeriodeSimpanButtonState(){
  var btn=document.getElementById('btn-simpan-periode');
  var namaEl=document.getElementById('p-nama');
  if(!btn||!namaEl)return;
  var nama=namaEl.value.trim();
  var blockBaru=isNamaPeriodeBaru(nama)&&getPeriodesSnapshotTerbuka().length>0;
  btn.disabled=blockBaru;
  btn.style.opacity=blockBaru?'.55':'';
  btn.style.cursor=blockBaru?'not-allowed':'';
  btn.title=blockBaru?'Kunci snapshot periode aktif dulu (tombol Kunci di tabel)':'';
  if(!blockBaru)hidePeriodeSnapshotGuard();
}
function simpanPeriode(){
  var nama=document.getElementById('p-nama').value.trim();var start=document.getElementById('p-start').value;var end=document.getElementById('p-end').value;var bayar=document.getElementById('p-bayar').value;var status=document.getElementById('p-status').value;
  if(!nama||!start||!end||!bayar){toast('Wajib diisi');return;}
  if(isNamaPeriodeBaru(nama)&&!guardCanBuatPeriodeBaru(nama))return;
  var tipeP=(document.getElementById('p-tipe-periode')&&document.getElementById('p-tipe-periode').value)||'normal';
  var selTipe=document.getElementById('p-tipe-periode');
  var blnBayar=parseInt(String(bayar||end||'').slice(5,7),10);
  if(blnBayar===12&&(tipeP==='normal'||tipeP==='biasa'||!tipeP)){
    tipeP='desember';
    if(selTipe)selTipe.value='desember';
    if(typeof toggleOpsiLebihBayar==='function')toggleOpsiLebihBayar();
  }else if(blnBayar!==12&&tipeP==='desember'){
    tipeP='normal';
    if(selTipe)selTipe.value='normal';
    if(typeof toggleOpsiLebihBayar==='function')toggleOpsiLebihBayar();
  }
  var opsiLB=(document.getElementById('p-opsi-lebih-bayar')&&document.getElementById('p-opsi-lebih-bayar').value)||'refund';
  var thrAktif=!!(document.getElementById('p-thr-aktif')&&document.getElementById('p-thr-aktif').checked);
  var thrNama=thrAktif&&document.getElementById('p-thr-nama')?document.getElementById('p-thr-nama').value:'';
  var thrBayar=thrAktif&&document.getElementById('p-thr-bayar')?document.getElementById('p-thr-bayar').value:'';
  var thrHR=thrAktif&&document.getElementById('p-thr-hariraya')?document.getElementById('p-thr-hariraya').value:'';
  var obj={nama:nama,start:start,end:end,bayar:bayar,status:status,tipe_periode:tipeP,opsi_lebih_bayar:opsiLB,thr_aktif:thrAktif,thr_nama:thrNama,thr_bayar:thrBayar,thr_hariraya:thrHR};
  var ex=findPeriodeByNama(nama);
  var isNew=!ex;
  if(ex)Object.assign(ex,obj);
  else periodes.push(Object.assign({id:Date.now(),snapshot_locked:false},obj));
  if(status==='aktif')periodes.forEach(function(p){if(p.nama!==nama)p.status='tutup';});
  if(isNew){
    var list=karyawanListPeriode({nama:nama,start:start,end:end,status:status});
    ensureKarSnapshotPeriode(nama,list);
  }
  saveAll();renderPeriodes();document.getElementById('top-periode').textContent=PA().nama;renderKar();renderPenggajian();renderDash();renderPPH();renderLaporan();renderPeriodeSelects();populateSelects();toast('Periode disimpan'+(thrAktif?' dengan THR':''));
  if(isNew&&typeof isNamaPeriodeJanuari==='function'&&isNamaPeriodeJanuari(nama)&&typeof openPtkpJanuariModal==='function'){
    setTimeout(function(){openPtkpJanuariModal(nama);},350);
  }
}
function aktifkanPeriode(id){periodes.forEach(function(p){p.status=sigajiSameId(p.id,id)?'aktif':'tutup';});try{var pAkt=typeof periodesFindById==='function'?periodesFindById(id):null;var yAkt=pAkt&&typeof sigajiPeriodePayrollMeta==='function'?sigajiPeriodePayrollMeta(pAkt).year:0;if(yAkt)window.__sigajiTimelineYear=yAkt;}catch(eAkt){sigajiCatchWarn('js/modules/app-master.js',eAkt);}saveAll();renderPeriodes();document.getElementById('top-periode').textContent=PA().nama;renderKar();renderPenggajian();renderDash();renderPPH();renderLaporan();renderPeriodeSelects();populateSelects();toast('Diaktifkan');}
function isiFormPeriodeObj(p,pola){
  if(!p)return;
  var n=document.getElementById('p-nama');if(n)n.value=p.nama||'';
  var s=document.getElementById('p-start');if(s)s.value=p.start||'';
  var e=document.getElementById('p-end');if(e)e.value=p.end||'';
  var b=document.getElementById('p-bayar');if(b)b.value=p.bayar||'';
  var st=document.getElementById('p-status');if(st)st.value=p.status||'aktif';
  var tp=document.getElementById('p-tipe-periode');if(tp)tp.value=p.tipe_periode||'normal';
  var lb=document.getElementById('p-opsi-lebih-bayar');if(lb)lb.value=p.opsi_lebih_bayar||'refund';
  var polaEl=document.getElementById('p-pola');
  if(polaEl)polaEl.value=pola||(typeof sigajiInferPolaPeriode==='function'?sigajiInferPolaPeriode(p):'custom');
  var thr=document.getElementById('p-thr-aktif');if(thr){thr.checked=!!p.thr_aktif;toggleThrFields();}
  if(typeof toggleOpsiLebihBayar==='function')toggleOpsiLebihBayar();
}
function kunciSnapshotPeriode(p,opts){
  opts=opts||{};
  if(!p)return false;
  if(p.snapshot_locked)return true;
  if(typeof canAccessSubTab==='function'&&!canAccessSubTab('master','periode')){
    toast('Tidak ada hak mengubah kunci periode');
    return false;
  }
  var list=karyawanListPeriode(p);
  ensureKarSnapshotPeriode(p.nama,list);
  var prog=getKarSnapshotProgress(p.nama,list);
  if(!prog.ok){toast('Snapshot belum lengkap: '+prog.done+'/'+prog.total);return false;}
  if(!opts.skipConfirm&&!confirm('Kunci snapshot periode "'+p.nama+'"? Setelah dikunci, perubahan master, tarif pajak, dan iuran BPJS tidak mengubah slip periode ini.'))return false;
  p.snapshot_locked=true;
  try{
    if(typeof sigajiBekukanHasilPeriode==='function')sigajiBekukanHasilPeriode(p,{skipSave:true});
  }catch(eBeku){sigajiCatchWarn("js/modules/app-master.js",eBeku);}
  try{
    if(typeof sigajiCaptureAbsensiPotBaseline==='function')sigajiCaptureAbsensiPotBaseline(p,true);
    if(typeof sigajiRebaselinePriorLockedAbsensiPot==='function')sigajiRebaselinePriorLockedAbsensiPot(p);
  }catch(eAbsBase){sigajiCatchWarn("js/modules/app-master.js",eAbsBase);}
  try{
    if(typeof sigajiSimpanArsipRekap==='function')sigajiSimpanArsipRekap(p);
  }catch(eArsip){sigajiCatchWarn("js/modules/app-master.js",eArsip);}
  try{
    if(typeof sigajiKunciSisaCutiDariPeriode==='function')sigajiKunciSisaCutiDariPeriode(p);
  }catch(eCutiSisa){sigajiCatchWarn('js/modules/app-master.js',eCutiSisa);}
  try{
    if(typeof auditPush==='function')auditPush({
      ts:typeof nowIso==='function'?nowIso():new Date().toISOString(),
      periode:p.nama||'',
      nik:'',
      nama:p.nama||'',
      by:(typeof CU!=='undefined'&&CU&&(CU.nama||CU.username||CU.email))||'',
      byEmail:(typeof CU!=='undefined'&&CU&&CU.email)||'',
      role:(typeof CU!=='undefined'&&CU&&CU.role)||'',
      cabangId:(typeof CU!=='undefined'&&CU&&CU.cabangId)||'',
      action:'kunci_periode',
      detail:'Snapshot dikunci'
    });
  }catch(eAud){sigajiCatchWarn('js/modules/app-master.js',eAud);}
  try{if(window.sigajiCloudDelta&&window.sigajiCloudDelta.markDirtyFull)window.sigajiCloudDelta.markDirtyFull();}catch(eFull){sigajiCatchWarn('js/modules/app-master.js',eFull);}
  if(!opts.skipSave){
    saveAll();renderPeriodes();renderPeriodeSnapshotGuardUi(false);updatePeriodeSimpanButtonState();toast('Periode '+p.nama+' terkunci (baseline absensi tersimpan)');
  }
  return true;
}
function buatPeriodeBerikutnya(){
  if(typeof canAccessSubTab==='function'&&!canAccessSubTab('master','periode')){
    toast('Tidak ada hak mengubah periode');
    return;
  }
  var p=typeof PA==='function'?PA():null;
  if(!p){toast('Belum ada periode aktif');return;}
  if(typeof sigajiRancangPeriodeBerikutnya!=='function'){mulaiFormPeriodeBaru();return;}
  var r=sigajiRancangPeriodeBerikutnya(p);
  if(!r||!r.nama||!r.start||!r.end){mulaiFormPeriodeBaru();return;}
  var existing=findPeriodeByNama(r.nama);
  var tipeLbl=r.tipe_periode==='desember'?'rekonsiliasi Desember':'normal';
  var polaLbl=r.pola==='custom'?'tanggal digeser 1 bulan':r.pola;
  var masaLbl='';
  if(typeof ebupotMasaFromPeriode==='function'){
    var masa=ebupotMasaFromPeriode({bayar:r.bayar,end:r.end,start:r.start});
    if(masa&&masa.label)masaLbl=', masa e-Bupot '+masa.label;
  }
  var msg=existing
    ?('Periode "'+r.nama+'" sudah ada. Kunci "'+p.nama+'" (jika masih terbuka) lalu aktifkan '+r.nama+'?')
    :('Kunci "'+p.nama+'" lalu buat "'+r.nama+'" ('+r.start+' s.d. '+r.end+', bayar '+r.bayar+', pola '+polaLbl+', pajak '+tipeLbl+masaLbl+')? THR tidak ikut disalin.');
  if(!confirm(msg))return;
  if(!p.snapshot_locked){
    if(!kunciSnapshotPeriode(p,{skipConfirm:true,skipSave:true}))return;
  }
  var open=getPeriodesSnapshotTerbuka(r.nama).filter(function(x){return !sigajiSameId(x.id,p.id);});
  if(open.length){
    saveAll();renderPeriodes();renderPeriodeSnapshotGuardUi(false);updatePeriodeSimpanButtonState();
    toast('Masih ada snapshot terbuka: '+open.map(function(x){return x.nama;}).join(', ')+'. Kunci dulu.');
    goToDaftarPeriode();
    return;
  }
  if(existing){
    saveAll();
    aktifkanPeriode(existing.id);
    isiFormPeriodeObj(existing,r.pola);
    toast('Periode '+r.nama+' diaktifkan');
    return;
  }
  var obj={id:Date.now(),snapshot_locked:false,nama:r.nama,start:r.start,end:r.end,bayar:r.bayar,status:'aktif',tipe_periode:r.tipe_periode||'normal',opsi_lebih_bayar:r.opsi_lebih_bayar||'refund',thr_aktif:false,thr_nama:'',thr_bayar:'',thr_hariraya:''};
  periodes.push(obj);
  periodes.forEach(function(x){if(x.nama!==obj.nama)x.status='tutup';});
  var listBaru=karyawanListPeriode(obj);
  ensureKarSnapshotPeriode(obj.nama,listBaru);
  saveAll();
  isiFormPeriodeObj(obj,r.pola);
  renderPeriodes();
  var topP=document.getElementById('top-periode');if(topP)topP.textContent=PA().nama;
  renderKar();renderPenggajian();renderDash();renderPPH();renderLaporan();renderPeriodeSelects();populateSelects();
  toast('Periode '+obj.nama+' dibuat dan aktif');
  if(typeof isNamaPeriodeJanuari==='function'&&isNamaPeriodeJanuari(obj.nama)&&typeof openPtkpJanuariModal==='function'){
    setTimeout(function(){openPtkpJanuariModal(obj.nama);},350);
  }
}
function toggleLockPeriode(id){
  var p=periodesFindById(id);
  if(!p)return;
  if(typeof canAccessSubTab==='function'&&!canAccessSubTab('master','periode')){
    toast('Tidak ada hak mengubah kunci periode');
    return;
  }
  if(!p.snapshot_locked){
    kunciSnapshotPeriode(p);
  }else{
    var roleBuka=(typeof CU!=='undefined'&&CU&&CU.role)||'';
    if(roleBuka!=='Admin'){toast('Hanya Admin yang dapat membuka kunci periode');return;}
    if(typeof sigajiNeedPeriodeData==='function'&&!sigajiNeedPeriodeData(p.nama)){toast('Data periode '+p.nama+' masih dimuat dari arsip — coba lagi sebentar lagi.');return;}
    if(!confirm('Buka kunci snapshot periode "'+p.nama+'"? Perubahan berikutnya pada periode ini bisa mengubah snapshot. Hasil beku lama dihapus; kunci ulang akan menghitung ulang, bukan menimpa diam-diam.'))return;
    p.snapshot_locked=false;
    delete p.hasil_gaji;
    delete p.arsip_rekap;
    delete p.absensi_pot_baseline;
    try{
      var yBuka=typeof sigajiTahunCutiDitutupPeriode==='function'?sigajiTahunCutiDitutupPeriode(p):0;
      if(yBuka&&typeof sigajiHapusSisaCutiTahun==='function')sigajiHapusSisaCutiTahun(yBuka);
    }catch(eCutiBuka){sigajiCatchWarn('js/modules/app-master.js',eCutiBuka);}
    try{
      if(typeof auditPush==='function')auditPush({
        ts:typeof nowIso==='function'?nowIso():new Date().toISOString(),
        periode:p.nama||'',
        nik:'',
        nama:p.nama||'',
        by:(typeof CU!=='undefined'&&CU&&(CU.nama||CU.username||CU.email))||'',
        byEmail:(typeof CU!=='undefined'&&CU&&CU.email)||'',
        role:(typeof CU!=='undefined'&&CU&&CU.role)||'',
        cabangId:(typeof CU!=='undefined'&&CU&&CU.cabangId)||'',
        action:'buka_kunci_periode',
        detail:'Snapshot dibuka; hasil beku dihapus dari memori'
      });
    }catch(eAud2){sigajiCatchWarn('js/modules/app-master.js',eAud2);}
    try{if(window.sigajiCloudDelta&&window.sigajiCloudDelta.markDirtyFull)window.sigajiCloudDelta.markDirtyFull();}catch(eFull2){sigajiCatchWarn('js/modules/app-master.js',eFull2);}
    saveAll();renderPeriodes();updatePeriodeSimpanButtonState();toast('Kunci periode dibuka');
  }
}
function rebuildSnapshotPeriode(id){
  var p=periodesFindById(id);
  if(!p)return;
  if(p.snapshot_locked){toast('Periode '+p.nama+' terkunci. Buka kunci dulu untuk rebuild snapshot.');return;}
  if(!confirm('Rebuild snapshot periode "'+p.nama+'"? Snapshot lama periode ini akan ditimpa dari Master saat ini.'))return;
  if(!karSnapshot)karSnapshot={};
  karSnapshot[p.nama]={};
  ensureKarSnapshotPeriode(p.nama,karyawanListPeriode(p));
  saveAll();
  renderPeriodes();
  if(sigajiSameId(PA().id,p.id)){renderDash();renderPenggajian();renderPPH();renderLaporan();}
  toast('Snapshot '+p.nama+' berhasil di-rebuild dari Master saat ini');
}
function hapusPeriode(id){var p=periodesFindById(id);if(!p)return;if(p.snapshot_locked){var roleHapus=(typeof CU!=='undefined'&&CU&&CU.role)||'';if(roleHapus!=='Admin'){toast('Hanya Admin yang dapat menghapus periode terkunci');return;}}sigajiConfirm({title:'Hapus periode',message:'Apakah Anda yakin ingin menghapus periode "'+(p.nama||String(id))+'"?',danger:true,okText:'Ya, hapus'}).then(function(ok){if(!ok)return;periodes=periodes.filter(function(x){return !sigajiSameId(x.id,id);});saveAll();renderPeriodes();toast('Periode dihapus');});}
function parseNamaPeriodeBulanTahun(nama){
  var bulan=['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
  var m=String(nama||'').trim().match(/^([A-Za-zÀ-ÿ]+)\s+(\d{4})$/i);
  if(!m)return null;
  var bi=bulan.indexOf(m[1].toLowerCase());
  if(bi<0)return null;
  return{bulan:bi,tahun:parseInt(m[2],10)};
}
function resolveBulanTahunUntukPola(){
  var parsed=parseNamaPeriodeBulanTahun(document.getElementById('p-nama')&&document.getElementById('p-nama').value);
  if(parsed)return parsed;
  /** @type {Periode|null} */
  var latest=null;
  (periodes||[]).forEach(function(p){
    if(!p||!p.end)return;
    if(!latest||String(p.end)>String(latest.end))latest=p;
  });
  if(latest&&latest.end){
    var d=new Date(String(latest.end).substring(0,10)+'T12:00:00');
    d.setMonth(d.getMonth()+1);
    return{bulan:d.getMonth(),tahun:d.getFullYear()};
  }
  var now=new Date();
  return{bulan:now.getMonth(),tahun:now.getFullYear()};
}
function updatePolaPeriode(){
  var polaEl=document.getElementById('p-pola');
  var pola=polaEl?polaEl.value:'custom';
  if(pola==='custom')return;
  var bt=resolveBulanTahunUntukPola();
  var tgl=typeof sigajiTanggalPolaUntukBulan==='function'?sigajiTanggalPolaUntukBulan(pola,bt.tahun,bt.bulan):null;
  if(!tgl)return;
  var sEl=document.getElementById('p-start');if(sEl)sEl.value=tgl.start;
  var eEl=document.getElementById('p-end');if(eEl)eEl.value=tgl.end;
  var bEl=document.getElementById('p-bayar');if(bEl)bEl.value=tgl.bayar;
}
function onPeriodeNamaInput(){
  updatePeriodeSimpanButtonState();
  var polaEl=document.getElementById('p-pola');
  if(polaEl&&polaEl.value!=='custom')updatePolaPeriode();
}
function simpanPerusahaan(){perusahaan.nama=document.getElementById('prs-nama').value;perusahaan.npwp=document.getElementById('prs-npwp').value;perusahaan.nitku=(document.getElementById('prs-nitku')&&document.getElementById('prs-nitku').value.trim())||'';perusahaan.alamat=document.getElementById('prs-alamat').value;perusahaan.telp=document.getElementById('prs-telp').value;perusahaan.email=document.getElementById('prs-email').value;perusahaan.web=document.getElementById('prs-web').value;perusahaan.bpjs_kes_va=(document.getElementById('prs-bpjs-va')&&document.getElementById('prs-bpjs-va').value.trim())||'';var jkkEl=document.getElementById('prs-jkk-tingkat');if(jkkEl)perusahaan.jkk_tingkat=(typeof sigajiJkkTingkatDef==='function'?sigajiJkkTingkatDef(jkkEl.value).id:'sangat_rendah');var bc=document.getElementById('prs-brand-color');if(bc)perusahaan.brand_color=bc.value||'#1a56a0';perusahaan.a1_kota=(document.getElementById('prs-a1-kota')&&document.getElementById('prs-a1-kota').value)||'';perusahaan.a1_prefix=(document.getElementById('prs-a1-prefix')&&document.getElementById('prs-a1-prefix').value.trim())||'A1';perusahaan.a1_ttd_nama=(document.getElementById('prs-a1-ttd')&&document.getElementById('prs-a1-ttd').value)||'';perusahaan.a1_ttd_jabatan=(document.getElementById('prs-a1-jab')&&document.getElementById('prs-a1-jab').value)||'';perusahaan.jamMasuk=(document.getElementById('prs-jam-masuk')&&document.getElementById('prs-jam-masuk').value)||'08:00';var hgEl=document.getElementById('prs-hari-gajian');if(hgEl){var hgVal=typeof sigajiNormHariGajian==='function'?sigajiNormHariGajian(hgEl.value):'';if(hgVal)perusahaan.hari_gajian=hgVal;else delete perusahaan.hari_gajian;}var hk=document.querySelector('input[name="hk-radio"]:checked');perusahaan.hariKerja=hk?parseInt(hk.value)||6:6;var kAbsEl=document.getElementById('prs-koreksi-absensi-otomatis');if(kAbsEl)perusahaan.koreksi_absensi_otomatis=!!kAbsEl.checked;saveAll();applyBranding();if(typeof sigajiApplyUiPrefs==='function')sigajiApplyUiPrefs();updateHKRadioStyle();renderPenggajian();renderDash();toast('Data perusahaan disimpan');}
function sigajiFillJkkTingkatSelect(){
  var sel=document.getElementById('prs-jkk-tingkat');
  if(!sel)return;
  var list=typeof SIGAJI_JKK_TINGKAT!=='undefined'?SIGAJI_JKK_TINGKAT:[];
  var pick=typeof sigajiJkkTingkatPerusahaan==='function'?sigajiJkkTingkatPerusahaan().id:'sangat_rendah';
  sel.innerHTML=list.map(function(x){
    return '<option value="'+escapeAttr(x.id)+'">'+escapeHtml(x.lbl)+'</option>';
  }).join('');
  sel.value=pick;
}
function onPrsBrandColorInput(){
  var el=document.getElementById('prs-brand-color');
  if(!el||typeof perusahaan==='undefined'||!perusahaan)return;
  perusahaan.brand_color=el.value;
  if(typeof sigajiApplyUiPrefs==='function')sigajiApplyUiPrefs();
}
function loadPrsForm(){['nama','npwp','nitku','alamat','telp','email','web'].forEach(function(f){var e=document.getElementById('prs-'+f);if(e)e.value=perusahaan[f]||'';});var bc=document.getElementById('prs-brand-color');if(bc)bc.value=/^#[0-9a-f]{6}$/i.test(String(perusahaan.brand_color||''))?perusahaan.brand_color:'#1a56a0';try{if(typeof sigajiTogglePrsNitkuField==='function')sigajiTogglePrsNitkuField();}catch(eNt){sigajiCatchWarn("js/modules/app-master.js",eNt);}try{if(typeof sigajiRenderLicenseQuotaUi==='function')sigajiRenderLicenseQuotaUi();}catch(eLq){sigajiCatchWarn("js/modules/app-master.js",eLq);}var bpjsVa=document.getElementById('prs-bpjs-va');if(bpjsVa)bpjsVa.value=perusahaan.bpjs_kes_va||'';try{if(typeof sigajiFillJkkTingkatSelect==='function')sigajiFillJkkTingkatSelect();}catch(eJkk){sigajiCatchWarn('js/modules/app-master.js',eJkk);}var a1k=document.getElementById('prs-a1-kota');if(a1k)a1k.value=perusahaan.a1_kota||'';var a1p=document.getElementById('prs-a1-prefix');if(a1p)a1p.value=perusahaan.a1_prefix!=null?perusahaan.a1_prefix:'A1';var a1t=document.getElementById('prs-a1-ttd');if(a1t)a1t.value=perusahaan.a1_ttd_nama||'';var a1j=document.getElementById('prs-a1-jab');if(a1j)a1j.value=perusahaan.a1_ttd_jabatan||'';var jm=document.getElementById('prs-jam-masuk');if(jm)jm.value=perusahaan.jamMasuk||'08:00';var hk=perusahaan.hariKerja||6;var r=document.getElementById('hk-'+hk);if(r)r.checked=true;updateHKRadioStyle();if(typeof sigajiFillHariGajianSelect==='function')sigajiFillHariGajianSelect();syncKoreksiAbsensiOtomatisUi();renderPTKPForm();}
function sigajiFillHariGajianSelect(){
  var sel=document.getElementById('prs-hari-gajian');
  if(!sel)return;
  var opts=['<option value="">Otomatis (ikuti tanggal bayar periode sebelumnya)</option>','<option value="akhir">Akhir bulan</option>'];
  var i;
  for(i=1;i<=31;i++)opts.push('<option value="'+i+'">Tanggal '+i+'</option>');
  var html=opts.join('');
  sel.innerHTML=html;
  var saved=typeof sigajiNormHariGajian==='function'?sigajiNormHariGajian(typeof perusahaan!=='undefined'&&perusahaan&&perusahaan.hari_gajian):'';
  sel.value=saved?String(saved):'';
  var hint=document.getElementById('prs-hari-gajian-hint');
  if(!hint)return;
  var p=typeof PA==='function'?PA():null;
  var g=typeof sigajiPatokanHariBayar==='function'?sigajiPatokanHariBayar(p,typeof periodes!=='undefined'?periodes:[]):'';
  var deteksi=g==='akhir'?'akhir bulan':(g?'tanggal '+g:'');
  if(saved){
    hint.textContent=saved==='akhir'
      ?'Tersimpan: akhir bulan. Periode berikutnya memakai hari terakhir bulan, bukan tebakan dari tanggal bayar.'
      :'Tersimpan: tanggal '+saved+'. Periode berikutnya memakai tanggal ini, bukan tebakan dari riwayat.';
    return;
  }
  hint.textContent=deteksi
    ?'Terdeteksi: '+deteksi+'. Tetap pilih Otomatis kecuali gaji memang selalu akhir bulan atau tanggal tetap (mis. 25).'
    :'Belum ada periode. Biarkan Otomatis; pilih Akhir bulan atau tanggal hanya jika patokannya sudah pasti.';
}
var __umkEditing=false;
function ensurePerusahaanUmk(){if(!perusahaan.umk||typeof perusahaan.umk!=='object')perusahaan.umk={};}
function renderUmkYearSelect(){
  ensurePerusahaanUmk();
  var sel=document.getElementById('umk-year-sel');if(!sel)return;
  var yr=new Date().getFullYear();
  var years={};
  var minY=yr-8;
  var maxY=yr+15;
  for(var y=minY;y<=maxY;y++)years[y]=1;
  Object.keys(perusahaan.umk||{}).forEach(function(y){var n=parseInt(y,10);if(!isNaN(n)&&n>=2000&&n<2100)years[n]=1;});
  (periodes||[]).forEach(function(p){
    [p.start,p.end,p.bayar].forEach(function(d){
      if(!d)return;
      var m=String(d).match(/^(\d{4})/);
      if(m){var ny=parseInt(m[1],10);if(!isNaN(ny))years[ny]=1;}
    });
  });
  var list=Object.keys(years).map(Number).filter(function(y){return y>=2000&&y<2100;}).sort(function(a,b){return b-a;});
  if(!list.length)list=[yr];
  var prev=sel.value;
  sel.innerHTML=list.map(function(y){return'<option value="'+y+'">'+y+'</option>';}).join('');
  if(prev&&list.indexOf(parseInt(prev,10))>=0)sel.value=prev;
  else if(list.indexOf(yr)>=0)sel.value=String(yr);
}
function renderUmkLokasiHint(){
  var hint=document.getElementById('umk-lokasi-hint');
  var lbl=document.getElementById('umk-lokasi-lbl');
  var wrap=document.getElementById('umk-cabang-wrap');
  var rowPrs=document.getElementById('umk-perusahaan-row');
  var rowMulti=document.getElementById('umk-multi-actions');
  var multi=typeof sigajiMultiBranchEnabled==='function'&&sigajiMultiBranchEnabled();
  var list=(multi&&typeof sigajiGetCabangList==='function')?sigajiGetCabangList()||[]:[];
  if(lbl)lbl.textContent='1 lokasi / seluruh karyawan';
  if(hint){
    hint.textContent=multi
      ?'Multi-cabang: tabel mengikuti tahun yang dipilih. Menyimpan tahun baru tidak menimpa tahun lain. Tahun yang kosong memakai UMK tahun terakhir sebelumnya, bukan tahun yang lebih baru. Angka itu lantai iuran BPJS Kesehatan (kecuali centang di atas) dan patokan Mutasi.'
      :'Paket 1 lokasi: isi UMK per tahun di sini. Tahun yang kosong memakai UMK tahun terakhir sebelumnya. Angka itu lantai iuran BPJS Kesehatan untuk seluruh karyawan, kecuali centang di atas diaktifkan. Mutasi antar lokasi membutuhkan lisensi multi-cabang.';
  }
  if(rowPrs)rowPrs.classList.toggle('u-hidden',!!(multi&&list.length));
  if(rowMulti)rowMulti.classList.toggle('u-hidden',!(multi&&list.length));
  if(!wrap)return;
  if(!multi||!list.length){
    wrap.classList.add('u-hidden');
    wrap.replaceChildren();
    return;
  }
  wrap.classList.remove('u-hidden');
  wrap.replaceChildren();
  var tit=document.createElement('div');
  tit.className='font-11 fw-700 text-muted mb-sm';
  tit.textContent='UMK per cabang ('+list.length+' lokasi)';
  wrap.appendChild(tit);
  var tbl=document.createElement('table');
  tbl.className='font-12 select-inline';
  tbl.style.minWidth='380px';
  tbl.style.borderCollapse='collapse';
  var thead=document.createElement('thead');
  var hr=document.createElement('tr');
  hr.className='bg-surface-2';
  var tahunDipilih=document.getElementById('umk-year-sel');
  var tahunUmk=tahunDipilih&&tahunDipilih.value?tahunDipilih.value:String(new Date().getFullYear());
  ['Cabang','UMK '+tahunUmk+' (Rp)'].forEach(function(h,i){
    var th=document.createElement('th');
    th.textContent=h;
    th.style.padding='6px 10px';
    th.style.border='1px solid var(--bd)';
    th.style.textAlign=i?'right':'left';
    hr.appendChild(th);
  });
  thead.appendChild(hr);
  tbl.appendChild(thead);
  var tb=document.createElement('tbody');
  list.forEach(function(c){
    var id=String((c&&c.id)||'');
    var umk=typeof sigajiCabangUmkRaw==='function'?sigajiCabangUmkRaw(c,tahunUmk):Math.round(Number((c&&c.umk)||0)||0);
    var tr=document.createElement('tr');
    var tdN=document.createElement('td');
    tdN.style.padding='6px 10px';
    tdN.style.border='1px solid var(--bd)';
    tdN.className='fw-700';
    tdN.textContent=(c&&(c.nama||id))||'Cabang';
    var tdU=document.createElement('td');
    tdU.style.padding='6px 10px';
    tdU.style.border='1px solid var(--bd)';
    var inp=document.createElement('input');
    inp.type='text';
    inp.className='inp-rp umk-cabang-nilai';
    inp.setAttribute('data-cabang-id',id);
    inp.value=umk>0&&typeof formatRpInputNum==='function'?formatRpInputNum(umk):(umk?String(umk):'');
    inp.style.width='100%';
    inp.style.maxWidth='220px';
    inp.style.marginLeft='auto';
    inp.style.display='block';
    tdU.appendChild(inp);
    tr.appendChild(tdN);
    tr.appendChild(tdU);
    tb.appendChild(tr);
  });
  tbl.appendChild(tb);
  wrap.appendChild(tbl);
  var riw=document.createElement('div');
  riw.className='font-11 text-muted mt-sm leading-normal';
  var baris=[];
  list.forEach(function(c){
    var nama=(c&&(c.nama||c.id))||'Cabang';
    if(!c||c.umk==null||c.umk==='')return;
    if(typeof c.umk==='number'){
      if(c.umk>0)baris.push(nama+': angka tunggal '+fmt(c.umk)+', dipakai sampai tahun itu diisi sendiri.');
      return;
    }
    if(typeof c.umk==='object'){
      var keys=Object.keys(c.umk).filter(function(k){return Math.round(Number(c.umk[k])||0)>0;}).sort(function(a,b){return Number(b)-Number(a);});
      if(keys.length)baris.push(nama+': '+keys.map(function(k){return k+' '+fmt(c.umk[k]);}).join(' · '));
    }
  });
  riw.textContent=baris.length?baris.join(' '):'';
  if(baris.length)wrap.appendChild(riw);
}
function simpanUmkSemuaCabang(){
  if(!canAccessSubTab('master','umk')){toast('Tidak punya akses tab UMK');return;}
  if(typeof sigajiMultiBranchEnabled!=='function'||!sigajiMultiBranchEnabled()){
    toast('Multi-cabang belum aktif');
    return;
  }
  var n=0;
  var selTahun=document.getElementById('umk-year-sel');
  var tahunSimpan=selTahun&&selTahun.value?selTahun.value:String(new Date().getFullYear());
  document.querySelectorAll('.umk-cabang-nilai').forEach(function(inp){
    var id=inp.getAttribute('data-cabang-id');
    var c=typeof sigajiCabangById==='function'?sigajiCabangById(id):null;
    if(!c)return;
    var v=typeof parseRpInput==='function'?parseRpInput(inp.value):Math.round(Number(inp.value)||0);
    if(typeof sigajiCabangSetUmk==='function')sigajiCabangSetUmk(c,tahunSimpan,v);
    else c.umk=v>0?v:0;
    n++;
  });
  if(typeof saveAll==='function')saveAll();
  if(typeof sigajiRenderCabangMasterTab==='function')sigajiRenderCabangMasterTab();
  renderUmkPanel();
  toast(n?'UMK '+n+' cabang disimpan':'Tidak ada cabang');
}
function renderUmkPanel(){
  ensurePerusahaanUmk();
  renderUmkYearSelect();
  renderUmkLokasiHint();
  var sel=document.getElementById('umk-year-sel');
  var inp=document.getElementById('umk-nilai');
  var btn=document.getElementById('umk-btn-edit');
  if(!sel||!inp)return;
  var y=sel.value||String(new Date().getFullYear());
  var raw=perusahaan.umk[y];
  var v=raw!=null&&raw!==''?Number(raw):0;
  if(!__umkEditing||document.activeElement!==inp){
    __umkEditing=false;
    inp.readOnly=true;
    if(btn){btn.textContent='Edit';btn.className='btn btn-sm btn-out';}
    syncGapokRpInput(inp,v);
  }
  var wrap=document.getElementById('umk-history-wrap');
  if(wrap){
    var keys=Object.keys(perusahaan.umk).filter(function(k){return perusahaan.umk[k]!=null&&perusahaan.umk[k]!=='';}).sort(function(a,b){return Number(b)-Number(a);});
    wrap.innerHTML=keys.length?'<div class="font-11 fw-700 text-muted mb-sm">Riwayat UMK tersimpan</div><table class="font-12 select-inline" style="min-width:280px; border-collapse:collapse"><thead><tr class="bg-surface-2"><th class="text-left" style="padding:6px 10px; border:1px solid var(--bd)">Tahun</th><th class="text-right" style="padding:6px 10px; border:1px solid var(--bd)">UMK</th></tr></thead><tbody>'+keys.map(function(yr){return'<tr><td style="padding:6px 10px;border:1px solid var(--bd)">'+yr+'</td><td class="text-right fw-700" style="padding:6px 10px; border:1px solid var(--bd)">'+fmt(perusahaan.umk[yr]||0)+'</td></tr>';}).join('')+'</tbody></table>':'<div class="u-muted-12">Belum ada UMK tersimpan. Pilih tahun, Edit, isi nilai, lalu Simpan &amp; Kunci.</div>';
  }
  var lantai=document.getElementById('umk-bpjs-tanpa-lantai');
  if(lantai)lantai.checked=!!(perusahaan&&perusahaan.bpjs_kes_tanpa_lantai_umk);
  var root=document.getElementById('m-umk');
  if(root&&typeof sigajiBindRpInputs==='function')sigajiBindRpInputs(root);
}
function simpanBpjsKesTanpaLantai(){
  var el=document.getElementById('umk-bpjs-tanpa-lantai');
  if(!el)return;
  if(!perusahaan)perusahaan={};
  perusahaan.bpjs_kes_tanpa_lantai_umk=!!el.checked;
  if(typeof saveAll==='function')saveAll();
  toast(el.checked?'Iuran Kesehatan mengikuti gaji asli, tidak dinaikkan ke UMK':'Iuran Kesehatan di bawah UMK dinaikkan ke UMK');
}
function toggleUmkEdit(){
  if(!canAccessSubTab('master','umk')){toast('Tidak punya akses tab UMK');return;}
  var inp=document.getElementById('umk-nilai');
  var btn=document.getElementById('umk-btn-edit');
  if(!inp||!btn)return;
  if(__umkEditing){
    var sel=document.getElementById('umk-year-sel');
    var y=sel&&sel.value?String(sel.value):String(new Date().getFullYear());
    var n=parseRpInput(inp.value);
    if(n<=0){toast('Isi nilai UMK lebih dari 0');return;}
    ensurePerusahaanUmk();
    perusahaan.umk[y]=n;
    saveAll();
    __umkEditing=false;
    inp.readOnly=true;
    btn.textContent='Edit';
    btn.className='btn btn-sm btn-out';
    renderUmkPanel();
    toast('UMK '+y+' disimpan & dikunci');
    return;
  }
  __umkEditing=true;
  inp.readOnly=false;
  btn.textContent='Simpan & Kunci';
  btn.className='btn btn-sm btn-p';
  inp.value=String(parseRpInput(inp.value)||'');
  delete inp.dataset.rpBound;
  try{inp.focus();/** @type {HTMLInputElement} */(inp).select();}catch(e){sigajiCatchWarn("js/modules/app-master.js",e);}
}
function umkCabangTahunTercatat(cid,y){
  var c=typeof sigajiCabangById==='function'?sigajiCabangById(cid):null;
  if(c&&typeof sigajiCabangUmkRaw==='function')return sigajiCabangUmkRaw(c,y);
  if(typeof sigajiCabangUmk==='function')return sigajiCabangUmk(cid,y);
  return 0;
}
function karSiklusBukanBulanan(k){
  var s=typeof sigajiNormalizeSiklusGaji==='function'?sigajiNormalizeSiklusGaji(k&&k.siklus_gaji):String((k&&k.siklus_gaji)||'bulanan');
  return s!=='bulanan';
}
function applyUmkToAllGapok(){
  if(!canAccessSubTab('master','umk')){toast('Tidak punya akses tab UMK');return;}
  ensurePerusahaanUmk();
  var sel=document.getElementById('umk-year-sel');
  var y=sel&&sel.value?String(sel.value):String(new Date().getFullYear());
  var multi=typeof sigajiMultiBranchEnabled==='function'&&sigajiMultiBranchEnabled();
  var umk=perusahaan.umk[y];
  var n=umk!=null?Math.round(Number(umk)||0):0;
  if(multi){
    var missing=0;
    (karyawan||[]).forEach(function(k){
      if(!k||!k.nik||karSiklusBukanBulanan(k))return;
      var cid=typeof sigajiKarCabangId==='function'?sigajiKarCabangId(k):'utama';
      var u=umkCabangTahunTercatat(cid,y);
      if(u<=0)missing++;
    });
    if(missing){toast('Ada karyawan yang cabangnya belum punya UMK. Isi tabel UMK per cabang lalu Simpan.');return;}
    if(!confirm('Terapkan UMK cabang masing-masing ke gaji pokok karyawan bulanan?\n\nKaryawan harian/mingguan tidak diubah. Snapshot periode terkunci tidak diubah.'))return;
    var cntM=0;
    (karyawan||[]).forEach(function(k){
      if(!k||!k.nik||karSiklusBukanBulanan(k))return;
      var cid=typeof sigajiKarCabangId==='function'?sigajiKarCabangId(k):'utama';
      var u=umkCabangTahunTercatat(cid,y);
      if(u>0){k.gapok=u;cntM++;}
    });
    var pM=PA();
    var snapM=0;
    if(pM&&pM.nama&&!isPeriodeLocked(pM.nama)){
      var listM=karyawanListPeriode(pM);
      ensureKarSnapshotPeriode(pM.nama,listM);
      listM.forEach(function(k){
        if(!karSnapshot[pM.nama]||!karSnapshot[pM.nama][k.nik])return;
        if(karSiklusBukanBulanan(k))return;
        var cid=typeof sigajiKarCabangId==='function'?sigajiKarCabangId(k):'utama';
        var u=umkCabangTahunTercatat(cid,y);
        if(u>0){karSnapshot[pM.nama][k.nik].gapok=u;snapM++;}
      });
    }
    saveAll();
    renderKompgaji();
    renderPenggajian();
    try{renderDash();}catch(eM){sigajiCatchWarn("js/modules/app-master.js",eM);}
    toast(cntM+' karyawan: gaji pokok = UMK cabangnya'+(snapM?' ('+snapM+' snapshot periode aktif)':''));
    return;
  }
  if(n<=0){toast('UMK tahun '+y+' belum diisi. Tab UMK → Edit → Simpan & Kunci.');return;}
  if(!confirm('Terapkan UMK '+y+' ('+fmt(n)+') ke gaji pokok karyawan bulanan (master)?\n\nKaryawan harian/mingguan tidak diubah. Snapshot periode terkunci tidak diubah. Periode aktif yang tidak terkunci ikut diperbarui.'))return;
  var cnt=0;
  (karyawan||[]).forEach(function(k){if(!k||!k.nik||karSiklusBukanBulanan(k))return;k.gapok=n;cnt++;});
  var p=PA();
  var snapN=0;
  if(p&&p.nama&&!isPeriodeLocked(p.nama)){
    var list=karyawanListPeriode(p);
    ensureKarSnapshotPeriode(p.nama,list);
    list.forEach(function(k){
      if(karSiklusBukanBulanan(k))return;
      if(karSnapshot[p.nama]&&karSnapshot[p.nama][k.nik]){karSnapshot[p.nama][k.nik].gapok=n;snapN++;}
    });
  }
  saveAll();
  renderKompgaji();
  renderPenggajian();
  try{renderDash();}catch(e){sigajiCatchWarn("js/modules/app-master.js",e);}
  toast(cnt+' karyawan: gaji pokok = '+fmt(n)+(snapN?' ('+snapN+' snapshot periode aktif)':''));
}
function renderPTKPForm(){
  var tb=document.getElementById('tb-ptkp-master');if(!tb)return;
  var t=getPTKPTable();
  var hint={TK0:'Tidak kawin, tanggungan 0',TK1:'Tidak kawin, tanggungan 1',TK2:'Tidak kawin, tanggungan 2',TK3:'Tidak kawin, tanggungan 3',K0:'Kawin, tanggungan 0',K1:'Kawin, tanggungan 1',K2:'Kawin, tanggungan 2',K3:'Kawin, tanggungan 3'};
  tb.innerHTML=PTKP_KEYS.map(function(k){
    return'<tr><td class="fw-700" style="white-space:nowrap">'+PTKP_LBL[k]+'</td><td class="text-muted font-11">'+hint[k]+'</td>'
      +'<td><input class="comp-inp inp-rp" type="number" min="0" step="1000" id="ptkp-val-'+k+'" value="'+Math.round(t[k])+'" style="max-width:200px"></td></tr>';
  }).join('');
}
function simpanPTKP(){
  if(typeof sigajiKunciEraOverrideLama==='function')sigajiKunciEraOverrideLama();
  if(!perusahaan.ptkp_nilai)perusahaan.ptkp_nilai={};
  var next={},ok=true;
  PTKP_KEYS.forEach(function(k){
    var el=document.getElementById('ptkp-val-'+k);if(!el)return;
    var n=parseFloat(el.value);
    if(isNaN(n)||n<0){ok=false;}
    else next[k]=n;
  });
  if(!ok){toast('Semua nilai PTKP harus angka ≥ 0');return;}
  PTKP_KEYS.forEach(function(k){
    var n=next[k],def=DEFAULT_PTKP[k];
    if(Math.round(n)===Math.round(def))delete perusahaan.ptkp_nilai[k];else perusahaan.ptkp_nilai[k]=n;
  });
  if(!Object.keys(perusahaan.ptkp_nilai).length)perusahaan.ptkp_nilai={};
  saveAll();toast('Tabel PTKP disimpan.'+(typeof sigajiPesanBerlakuOverride==='function'?sigajiPesanBerlakuOverride():''));renderPenggajian();renderPPH();renderPTKPForm();
}
function resetPTKP(){if(!confirm('Reset semua nilai PTKP ke default (seperti PMK umum)? Periode yang tanggal bayarnya sudah lewat tidak ikut berubah.'))return;if(typeof sigajiKunciEraOverrideLama==='function')sigajiKunciEraOverrideLama();perusahaan.ptkp_nilai={};saveAll();renderPTKPForm();renderPenggajian();renderPPH();toast('PTKP direset.'+(typeof sigajiPesanBerlakuOverride==='function'?sigajiPesanBerlakuOverride():''));}
function updateHKRadioStyle(){var hk=perusahaan.hariKerja||6;var l5=document.getElementById('hk-5-lbl');var l6=document.getElementById('hk-6-lbl');if(l5){l5.className='fl items-center gap-sm cursor-pointer rounded-sm flex-1 hk-radio-label '+(hk===5?'hk-radio-active':'hk-radio-idle');}if(l6){l6.className='fl items-center gap-sm cursor-pointer rounded-sm flex-1 hk-radio-label '+(hk===6?'hk-radio-active':'hk-radio-idle');}}
document.addEventListener('change',function(e){var tg=/** @type {HTMLInputElement} */(e.target);if(tg.name==='hk-radio'){perusahaan.hariKerja=parseInt(tg.value)||6;updateHKRadioStyle();}});
// ── ATURAN POTONGAN ──────────────────────────────
var JENIS_POT=[{key:'cuti_dalam_kuota',lbl:'Cuti (dalam kuota)',ket:'Dalam saldo'},{key:'cuti_luar_kuota',lbl:'Cuti (luar kuota)',ket:'Saldo habis'},{key:'izin',lbl:'Izin 1 hari',ket:'Izin tertulis'},{key:'sakit',lbl:'Sakit 1 hari',ket:'Dengan/tanpa surat'},{key:'setengah_sakit',lbl:'1/2 Sakit',ket:'Hadir 1/2 hari'},{key:'setengah_ijin',lbl:'1/2 Izin',ket:'Hadir 1/2 hari'},{key:'alpha',lbl:'Alpha/Mangkir',ket:'Tanpa keterangan'}];
var MODE_OPTS='<option value="tidak_dipotong">Tidak Dipotong</option><option value="prorata">Pro-Rata (1 hari)</option><option value="prorata_setengah">Pro-Rata (1/2 hari)</option><option value="nominal">Nominal Tetap (Rp)</option><option value="persen">Persentase Harian (%)</option>';
function loadAturanPotongan(){
  var ap=perusahaan.aturan_potongan||{};
  document.getElementById('tb-aturan-pot').innerHTML=JENIS_POT.map(function(j){
    var rule=ap[j.key]||{mode:'prorata',nilai:0};var show=rule.mode==='nominal'||rule.mode==='persen';
    return '<tr><td class="fw-700 border-bottom-muted"><span class="master-jab-badge">'+j.lbl+'</span></td>'
      +'<td class="font-11 text-muted border-bottom-muted">'+j.ket+'</td>'
      +'<td class="border-bottom-muted"><select class="w-full font-11 comp-inp" id="ap-mode-'+j.key+'" data-sigaji-action="invoke" data-fn="onApModeChange" data-arg="'+j.key+'">'+MODE_OPTS+'</select></td>'
      +'<td class="border-bottom-muted"><div class="fl items-center gap-xs"><span class="u-muted-11" id="ap-pfx-'+j.key+'">'+(rule.mode==='persen'?'%':rule.mode==='nominal'?'Rp':'')+'</span><input class="w-full font-12 comp-inp" type="number" id="ap-val-'+j.key+'" value="'+(rule.nilai||0)+'" style="display:'+(show?'block':'none')+'"></div></td></tr>';
  }).join('');
  JENIS_POT.forEach(function(j){var sel=document.getElementById('ap-mode-'+j.key);var rule=ap[j.key]||{mode:'prorata'};if(sel)sel.value=rule.mode;});
}
function onApModeChange(key){var mode=document.getElementById('ap-mode-'+key)&&document.getElementById('ap-mode-'+key).value;var el=document.getElementById('ap-val-'+key);var pfx=document.getElementById('ap-pfx-'+key);if(el)el.style.display=(mode==='nominal'||mode==='persen')?'block':'none';if(pfx)pfx.textContent=mode==='persen'?'%':mode==='nominal'?'Rp':'';}
function simpanAturanPotongan(){if(!perusahaan.aturan_potongan)perusahaan.aturan_potongan={};JENIS_POT.forEach(function(j){var mode=(document.getElementById('ap-mode-'+j.key)&&document.getElementById('ap-mode-'+j.key).value)||'prorata';var nilai=parseFloat((document.getElementById('ap-val-'+j.key)&&document.getElementById('ap-val-'+j.key).value))||0;perusahaan.aturan_potongan[j.key]={mode:mode,nilai:nilai};});saveAll();toast('Aturan potongan disimpan');renderPenggajian();}
function resetAturanPotongan(){perusahaan.aturan_potongan={cuti_dalam_kuota:{mode:'tidak_dipotong',nilai:0},cuti_luar_kuota:{mode:'prorata',nilai:0},izin:{mode:'prorata',nilai:0},sakit:{mode:'prorata',nilai:0},setengah_sakit:{mode:'prorata_setengah',nilai:0},setengah_ijin:{mode:'prorata_setengah',nilai:0},alpha:{mode:'prorata',nilai:0}};saveAll();loadAturanPotongan();toast('Reset ke default');}
// ── NOTIFIKASI ───────────────────────────────────
function renderNotif(){
  if(typeof sigajiWithSkeleton==='function'){
    return sigajiWithSkeleton('notif-list',1,renderNotifBody);
  }
  renderNotifBody();
}
function renderNotifBody(){
  var el=document.getElementById('notif-list');if(!el)return;
  el.innerHTML=notifikasi.length?notifikasi.map(function(n){
    return '<div class="notif-item'+(n.read?'':' notif-unread')+'">'+
      '<span class="notif-dot" aria-hidden="true"></span>'+
      '<div class="notif-body"><div class="notif-title">'+escapeHtml(n.title)+'</div><div class="notif-text">'+escapeHtml(n.body)+'</div></div>'+
      '<button type="button" class="btn btn-sm btn-r"'+sigajiDataAction('hapus-notif',{id:String(n.id)})+' aria-label="Hapus">&#10007;</button></div>';
  }).join(''):'<div class="notif-empty">Belum ada notifikasi</div>';
}
function hapusNotif(id){notifikasi=notifikasi.filter(function(n){return n.id!==id;});saveAll();renderNotif();updateNotifBadge();}
function hapusNotifSemua(){
  var n=(notifikasi||[]).length;
  var go=typeof sigajiConfirmBulkDelete==='function'
    ?sigajiConfirmBulkDelete({title:'Hapus semua notifikasi',count:n,noun:'notifikasi',okText:'Ya, hapus semua'})
    :sigajiConfirm({title:'Hapus semua notifikasi',message:'Hapus '+n+' notifikasi?',danger:true,okText:'Ya, hapus semua'});
  Promise.resolve(go).then(function(ok){
    if(!ok)return;
    notifikasi=[];saveAll();renderNotif();updateNotifBadge();toast(n+' notifikasi dihapus');
  });
}
function markAllRead(){notifikasi.forEach(function(n){n.read=true;});saveAll();renderNotif();updateNotifBadge();}
function updateNotifBadge(){var u=notifikasi.filter(function(n){return !n.read;}).length;var d=document.getElementById('ndot');if(d)d.className=u>0?'ndot on':'ndot';var b=document.getElementById('nc-badge');if(b){b.style.display=u>0?'inline':'none';b.textContent=String(u);}}
// ── MY CUTI ──────────────────────────────────────
function renderMyCuti(){
  if(!CU||!CU.nik)return;var k=karyawan.find(function(x){return x.nik===CU.nik;});if(!k)return;
  var yr=new Date().getFullYear();
  var kuota=typeof kuotaCutiKaryawan==='function'?kuotaCutiKaryawan(k,yr):(masterCuti.kuota||12);
  var manual=cutiManual(k.nik,yr);var cb=countCutiBersama(yr,k.nik);var total=manual+cb;
  var sisa=typeof sigajiSisaCutiAngka==='function'?sigajiSisaCutiAngka(k,yr,kuota,total):kuota-total;
  var catatanIstirahat=typeof sigajiCatatanCutiIstirahat==='function'?sigajiCatatanCutiIstirahat(k,yr):'';
  var sisaCatatan=catatanIstirahat?'<div class="font-11 text-muted mt-sm">'+escapeHtml(catatanIstirahat)+'</div>':'';
  var sisaCls=sisa<=0?'cuti-sisa-danger':sisa<=3?'cuti-sisa-warn':'cuti-sisa-ok';
  var rinci=typeof rincianCutiTahun==='function'?rincianCutiTahun(k.nik,yr):{items:[]};
  var dowN=['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  var rows=(rinci.items||[]).map(function(it){
    var dow=dowN[new Date(it.tgl+'T12:00:00').getDay()];
    var jenis=it.cutiBersama?'<span class="bdg b-pu">Cuti Bersama</span>':'<span class="bdg b-warn">Cuti</span>';
    var ket=it.namaLibur?escapeHtml(it.namaLibur):(it.hitung==='manual'?'Cuti':'');
    if(it.hitung==='tidak')ket=(ket?ket+' · ':'')+'tidak potong kuota';
    return '<tr'+(it.hitung==='tidak'?' class="text-muted"':'')+'><td class="font-mono">'+fmtDate(it.tgl)+' <span class="font-10 text-muted">'+dow+'</span></td><td>'+jenis+'</td><td class="font-11">'+(ket||'&mdash;')+'</td></tr>';
  }).join('');
  var html='<div class="card card-surface-purple"><div class="fl-between-wrap"><div><strong class="font-14 ct-purple">Saldo Cuti '+String(yr)+' - '+escapeHtml(k.nama)+'</strong></div><div class="fl gap2"><div class="text-center"><div class="font-22 fw-800 ct-purple">'+String(kuota)+'</div><div class="u-muted-10">Kuota</div></div><div class="text-center"><div class="font-22 fw-800 ct-warn">'+String(manual)+'</div><div class="u-muted-10">Cuti Manual</div></div>'+(cb>0?'<div class="text-center"><div class="font-22 fw-800 ct-purple">'+String(cb)+'</div><div class="u-muted-10">Cuti Bersama</div></div>':'')+'<div class="text-center"><div class="font-22 fw-800 '+sisaCls+'">'+String(sisa)+'</div><div class="u-muted-10">Sisa</div></div></div></div>'+sisaCatatan+'</div><div class="card"><div class="ct">Riwayat Cuti '+String(yr)+'</div>'+(rows?'<table class="sigaji-table"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th></tr></thead><tbody>'+rows+'</tbody></table>':'<div class="text-muted font-12">Belum ada cuti.</div>')+'</div>';
  document.getElementById('my-cuti-content').innerHTML=html;
}
// ── SELECTS & BACKUP ─────────────────────────────
function populateSelects(){
  var pid=document.getElementById('slip-per')&&document.getElementById('slip-per').value;
  var p=periodesFindById(pid)||PA();
  var list=karyawanListPeriode(p);
  var opts=list.map(function(k){return '<option value="'+escapeAttr(k.nik)+'">'+escapeHtml(k.nik)+' — '+escapeHtml(k.nama)+'</option>';}).join('');
  var sc=document.getElementById('slip-kar');
  if(sc){
    var html='<option value="">-- Pilih Karyawan --</option>'+opts;
    sc.innerHTML=html;
    if(sc.value&&!list.find(function(k){return k.nik===sc.value;}))sc.value='';
    renderSlipSendBatchChecklist();
  }
  var simNik=document.getElementById('sim-nik');
  if(simNik){
    var cur=simNik.value;
    var h='<option value="">Semua karyawan</option>'+opts;
    simNik.innerHTML=h;
    if(cur&&list.find(function(k){return k.nik===cur;}))simNik.value=cur;
  }
}
function renderPeriodeSelects(){
  var aktif = PA().id;
  var sorted=typeof periodesSortedByStart==='function'?periodesSortedByStart():periodes;
  var slipEl = document.getElementById('slip-per');
  var prevSlip = slipEl && slipEl.value;
  var myEl = document.getElementById('my-period');
  var prevMe = myEl && myEl.value;
  ['slip-per', 'my-period'].forEach(function (id) {
    var el = document.getElementById(id);
    if (!el) return;
    var listP=sorted;
    if(id==='my-period'&&typeof CU!=='undefined'&&CU&&CU.nik&&typeof karyawanInPeriode==='function'){
      var karMe=(karyawan||[]).find(function(x){return x&&String(x.nik)===String(CU.nik);});
      if(karMe)listP=sorted.filter(function(p){return karyawanInPeriode(karMe,p);});
    }
    el.innerHTML=listP.map(function(p){
      return '<option value="'+escapeAttr(String(p.id))+'">'+escapeHtml(p.nama)+'</option>';
    }).join('');
    var idsOk=listP.map(function(p){return String(p.id);});
    var keepVal=id==='slip-per'?prevSlip:prevMe;
    if(keepVal&&idsOk.indexOf(String(keepVal).trim())>=0){
      var keep=periodesFindById(keepVal);
      el.value=keep?String(keep.id):String(keepVal).trim();
    }else el.value=idsOk.indexOf(String(aktif))>=0?String(aktif):(idsOk[0]||'');
  });
}
var DATA_KEYS=['karyawan','periodes','hariLibur','masterCuti','absensi','lembur','prorata','approvals','notifikasi','perusahaan','users','roles','thrManual','tunjVarBulan','tunjVarLabels','tunjVarColumns','karSnapshot','auditLog','cabang','gajiTemplates'];
var DATA_LABELS={karyawan:'Karyawan',periodes:'Periode',hariLibur:'Hari Libur',masterCuti:'Setting Cuti',absensi:'Absensi',lembur:'Lembur',prorata:'Pro-Rata',approvals:'Approval',notifikasi:'Notifikasi',perusahaan:'Perusahaan',users:'Users',roles:'Roles',thrManual:'THR Manual',tunjVarBulan:'Tunjangan variabel per periode',tunjVarLabels:'Label kolom tunj. variabel',tunjVarColumns:'Definisi kolom tunj. variabel',karSnapshot:'Snapshot karyawan per periode',auditLog:'Audit trail payroll',cabang:'Daftar cabang',gajiTemplates:'Template gaji'};
/** Salinan dalam memori agar backup identik dengan data tersimpan & tidak ada field yang terpotong */
function sigajiDeepClone(o){try{if(o===undefined)return undefined;return JSON.parse(JSON.stringify(o));}catch(e){console.warn('sigajiDeepClone',e);return o;}}
/** Cache koreksi (nowTotal/dirty) tidak ikut file backup; hasil beku tetap. */
function sigajiBackupSanitizePeriodes(list){
  return (list||[]).map(function(p){
    var o=sigajiDeepClone(p);
    if(!o||!o.absensi_pot_baseline)return o;
    Object.keys(o.absensi_pot_baseline).forEach(function(nik){
      var r=o.absensi_pot_baseline[nik];
      if(!r||typeof r!=='object')return;
      if(typeof window!=='undefined'&&window.sigajiCloudDelta&&typeof window.sigajiCloudDelta.sanitizeBaselineForCloud==='function'){
        o.absensi_pot_baseline[nik]=window.sigajiCloudDelta.sanitizeBaselineForCloud(r);
        return;
      }
      var clean={};
      Object.keys(r).forEach(function(k){
        if(k==='nowTotal'||k==='nowDetails'||k==='nowAt'||k==='dirty')return;
        clean[k]=r[k];
      });
      o.absensi_pot_baseline[nik]=clean;
    });
    return o;
  });
}
function buildExportData(){
  saveAll();
  var snapPeriods=Object.keys(karSnapshot||{});
  var snapRows=snapPeriods.reduce(function(s,pn){return s+Object.keys((karSnapshot&&karSnapshot[pn])||{}).length;},0);
  var meta={
    versi:typeof SIGAJI_APP_LABEL!=='undefined'?SIGAJI_APP_LABEL:'SiGaji',
    schemaVersion:typeof SCHEMA_VERSION!=='undefined'?SCHEMA_VERSION:3,
    tanggal:new Date().toISOString(),
    catatan:(document.getElementById('backup-catatan')&&document.getElementById('backup-catatan').value)||'',
    totalKaryawan:karyawan.length,
    periodeAktif:PA().nama,
    snapshotPeriodeCount:snapPeriods.length,
    snapshotRowCount:snapRows,
    blokData:DATA_KEYS.slice(),
    keterangan:'Backup lengkap semua komponen basis data lokal (setara isi sigaji_db)',
    freezePeriodeCount:(periodes||[]).filter(function(p){return p&&p.hasil_gaji&&p.hasil_gaji.byNik;}).length
  };
  return{
    _meta:meta,
    karyawan:sigajiDeepClone(karyawan),
    periodes:sigajiBackupSanitizePeriodes(periodes),
    hariLibur:sigajiDeepClone(hariLibur),
    masterCuti:sigajiDeepClone(masterCuti),
    absensi:sigajiDeepClone(absensi),
    lembur:sigajiDeepClone(lembur),
    prorata:sigajiDeepClone(prorata),
    approvals:sigajiDeepClone(approvals),
    notifikasi:sigajiDeepClone(notifikasi),
    perusahaan:sigajiDeepClone(perusahaan),
    users:sigajiDeepClone(users),
    roles:sigajiDeepClone(roles),
    thrManual:sigajiDeepClone(thrManual),
    tunjVarBulan:sigajiDeepClone(tunjVarBulan),
    tunjVarLabels:sigajiDeepClone(tunjVarLabels),
    tunjVarColumns:sigajiDeepClone(tunjVarColumns),
    karSnapshot:sigajiDeepClone(karSnapshot||{}),
    auditLog:sigajiDeepClone(auditLog||[]),
    cabang:sigajiDeepClone(typeof cabang!=='undefined'&&Array.isArray(cabang)?cabang:[]),
    gajiTemplates:sigajiDeepClone(typeof gajiTemplates!=='undefined'&&Array.isArray(gajiTemplates)?gajiTemplates:[])
  };
}
var JSON_BACKUP_PREFIX='jsonBackup:';
var JSON_BACKUP_INDEX_KEY='jsonBackupIndex';
var JSON_BACKUP_KEEP=5;
function jsonBackupTenantKey(){
  return (window.SIGAJI_TENANT_KEY&&String(window.SIGAJI_TENANT_KEY).trim())||'main';
}
function jsonBackupStripLogo(data){
  var o=sigajiDeepClone(data);
  if(o&&o.perusahaan&&o.perusahaan.logo)o.perusahaan.logo='';
  return o;
}
function jsonBackupDownloadFile(data, filename){
  var json=JSON.stringify(data,null,2);
  var blob=new Blob([json],{type:'application/json;charset=utf-8'});
  if(typeof sigajiSaveFile==='function')sigajiSaveFile(blob,filename,'application/json;charset=utf-8');
  else{
    var a=document.createElement('a');
    a.href=URL.createObjectURL(blob);
    a.download=filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);
  }
  return json.length;
}
function exportBackup(){
  var data=buildExportData();
  var fn=((document.getElementById('backup-filename')&&document.getElementById('backup-filename').value)||'SiGaji_Backup').trim();
  var tgl=new Date().toISOString().split('T')[0];
  var filename=fn+'_'+tgl+'.json';
  jsonBackupDownloadFile(data, filename);
  simpanRiwayatBackup(data._meta);
  var inf=document.getElementById('backup-info');
  if(inf)inf.textContent='Backup lengkap diunduh ('+DATA_KEYS.length+' jenis data, '+data._meta.totalKaryawan+' karyawan, snapshot '+(data._meta.snapshotPeriodeCount||0)+' periode / '+(data._meta.snapshotRowCount||0)+' baris): '+filename;
  toast('Backup lengkap diunduh ke komputer');
}
async function exportBackupJsonCloud(){
  var inf=document.getElementById('backup-info');
  var btn=document.getElementById('btn-json-cloud-save');
  try{
    if(!sigajiIsAdminOrHrd()){toast('Hanya Admin/HRD');return;}
    if(!window.sigajiSupabase){
      toast('Login cloud dulu (email Supabase)');
      if(inf)inf.textContent='Cloud belum siap — login email, lalu coba lagi.';
      return;
    }
    if(btn){btn.disabled=true;btn.textContent='Menyimpan ke cloud…';}
    if(inf)inf.textContent='Menyimpan JSON ke cloud…';
    var data=buildExportData();
    var ok=await jsonBackupSaveToCloud(data);
    if(!ok){
      toast('Gagal: login cloud (email Supabase) dulu');
      if(inf)inf.textContent='Belum ada sesi cloud.';
      return;
    }
    if(inf)inf.textContent='JSON tersimpan di cloud ('+DATA_KEYS.length+' jenis data, '+(data._meta&&data._meta.totalKaryawan||0)+' karyawan). Lihat Riwayat di bawah.';
    toast('JSON tersimpan di cloud — lihat Riwayat backup');
    renderBackupRiwayat();
  }catch(e){
    console.warn('exportBackupJsonCloud', e);
    toast('Gagal simpan JSON ke cloud: '+(e&&e.message?e.message:e));
    if(inf)inf.textContent='Gagal simpan JSON ke cloud: '+(e&&e.message?e.message:e);
  }finally{
    if(btn){btn.disabled=false;btn.innerHTML='&#9729; Simpan JSON ke cloud';}
  }
}
async function jsonBackupSaveToCloud(data){
  if(!sigajiIsAdminOrHrd())return false;
  if(!window.sigajiSupabase)return false;
  var sess=await window.sigajiSupabase.auth.getSession();
  if(!sess.data||!sess.data.session)return false;
  var ex=document.getElementById('backup-exclude-logo');
  var payload=(ex&&ex.checked)?jsonBackupStripLogo(data):sigajiDeepClone(data);
  var id=Date.now().toString(36);
  var storeKey=JSON_BACKUP_PREFIX+id;
  var tk=jsonBackupTenantKey();
  var bytes=JSON.stringify(payload).length;
  var meta={
    id:id,
    store_key:storeKey,
    tanggal:(payload._meta&&payload._meta.tanggal)||new Date().toISOString(),
    tanggalDisplay:new Date().toLocaleString('id-ID'),
    totalKaryawan:(payload._meta&&payload._meta.totalKaryawan)||0,
    catatan:(payload._meta&&payload._meta.catatan)||'',
    bytes:bytes,
    excludeLogo:!!(ex&&ex.checked)
  };
  var row={tenant_key:tk, store_key:storeKey, data:payload, updated_at:new Date().toISOString()};
  var up=await window.sigajiSupabase.from('sigaji_store').upsert(row,{onConflict:'tenant_key,store_key'});
  if(up.error)throw up.error;
  var idxRes=await window.sigajiSupabase.from('sigaji_store').select('data').eq('tenant_key',tk).eq('store_key',JSON_BACKUP_INDEX_KEY).maybeSingle();
  if(idxRes.error)throw idxRes.error;
  var items=((idxRes.data&&idxRes.data.data&&idxRes.data.data.items)||[]).slice();
  items.unshift(meta);
  var drop=items.slice(JSON_BACKUP_KEEP);
  items=items.slice(0,JSON_BACKUP_KEEP);
  var idxUp=await window.sigajiSupabase.from('sigaji_store').upsert(
    {tenant_key:tk, store_key:JSON_BACKUP_INDEX_KEY, data:{items:items}, updated_at:new Date().toISOString()},
    {onConflict:'tenant_key,store_key'}
  );
  if(idxUp.error)throw idxUp.error;
  for(var i=0;i<drop.length;i++){
    if(!drop[i]||!drop[i].store_key)continue;
    await window.sigajiSupabase.from('sigaji_store').delete().eq('tenant_key',tk).eq('store_key',drop[i].store_key);
  }
  return true;
}
async function jsonBackupLoadIndex(){
  if(!window.sigajiSupabase)return [];
  var tk=jsonBackupTenantKey();
  var r=await window.sigajiSupabase.from('sigaji_store').select('data').eq('tenant_key',tk).eq('store_key',JSON_BACKUP_INDEX_KEY).maybeSingle();
  if(r.error||!r.data||!r.data.data)return [];
  return Array.isArray(r.data.data.items)?r.data.data.items:[];
}
async function jsonBackupFetchPayload(id){
  var tk=jsonBackupTenantKey();
  var key=id&&String(id).indexOf(JSON_BACKUP_PREFIX)===0?id:JSON_BACKUP_PREFIX+id;
  var r=await window.sigajiSupabase.from('sigaji_store').select('data').eq('tenant_key',tk).eq('store_key',key).maybeSingle();
  if(r.error)throw r.error;
  if(!r.data||!r.data.data)throw new Error('Salinan JSON tidak ditemukan');
  return r.data.data;
}
async function jsonBackupUnduhDariCloud(id){
  try{
    var data=await jsonBackupFetchPayload(id);
    var tgl=new Date().toISOString().split('T')[0];
    jsonBackupDownloadFile(data, 'SiGaji_Backup_cloud_'+tgl+'.json');
    toast('JSON cloud diunduh');
  }catch(e){
    toast('Gagal unduh JSON cloud: '+(e.message||e));
  }
}
async function jsonBackupPakaiImport(id){
  try{
    var data=await jsonBackupFetchPayload(id);
    importData=data;
    var meta=data._meta||{};
    var el=document.getElementById('import-info');
    if(el)el.innerHTML='<strong>Dari cloud:</strong> '+escapeHtml(meta.versi||'SiGaji')+' - '+String((data.karyawan||[]).length)+' karyawan';
    var cl=document.getElementById('import-checklist');
    if(cl){
      cl.innerHTML=DATA_KEYS.map(function(k){
        var ada=data[k]!==undefined;
        return '<label class="fl items-center gap-xs font-12" style="cursor:'+(ada?'pointer':'default')+'; opacity:'+(ada?1:.4)+'"><input class="chk-brand" type="checkbox" id="imp-'+escapeAttr(k)+'" '+(ada?'checked':'')+' '+(ada?'':'disabled')+'> '+escapeHtml(DATA_LABELS[k]||k)+'</label>';
      }).join('');
    }
    var prev=document.getElementById('import-preview');
    if(prev)prev.style.display='block';
    if(prev&&prev.scrollIntoView)prev.scrollIntoView({block:'start',behavior:'smooth'});
    toast('Salinan cloud siap di-import — pilih komponen lalu Import');
  }catch(e){
    toast('Gagal buka JSON cloud: '+(e.message||e));
  }
}
function sigajiIsAdminOrHrd(){
  return !!(CU&&(CU.role==='Admin'||CU.role==='HRD'));
}
function sigajiCloudBackupAvailable(){
  if(typeof sigajiIsCloudConfigured==='function'&&sigajiIsCloudConfigured())return true;
  if(window.sigajiSupabase)return true;
  if(window.sigajiCloudOnlyMode)return true;
  return false;
}
function sigajiUpdateCloudBackupUi(){
  var staff=sigajiIsAdminOrHrd();
  var btn=document.getElementById('btn-cloud-db-export');
  var jsonBtn=document.getElementById('btn-json-cloud-save');
  var wrap=document.getElementById('backup-exclude-logo-wrap');
  if(btn)btn.style.display=staff?'inline-block':'none';
  if(jsonBtn)jsonBtn.style.display=staff?'inline-block':'none';
  if(wrap)wrap.style.display=staff?'flex':'none';
}
async function exportCloudDatabaseBackup(){
  var inf=document.getElementById('backup-info');
  var btn=document.getElementById('btn-cloud-db-export');
  try{
    if(inf)inf.textContent='Memproses backup database cloud…';
    toast('Memproses backup database…');
    if(btn){btn.disabled=true;btn.textContent='Mengunduh…';}
    if(window.sigajiCloudBootPromise){
      try{await window.sigajiCloudBootPromise;}catch(eBoot){console.warn(eBoot);}
    }
    if(!sigajiIsAdminOrHrd()){toast('Hanya Admin/HRD');if(inf)inf.textContent='';return;}
    if(!sigajiCloudBackupAvailable()&&!window.sigajiSupabase){
      toast('Mode cloud belum aktif — pastikan config.js di server & login email Supabase');
      if(inf)inf.textContent='Cloud belum aktif (config.js / login).';
      return;
    }
    if(!window.sigajiSupabase){
      toast('Supabase belum siap — tunggu beberapa detik lalu coba lagi');
      if(inf)inf.textContent='Menunggu koneksi Supabase…';
      return;
    }
    if(location.protocol==='file:'){
      toast('Backup cloud butuh situs https (Cloudflare), bukan file:// lokal');
      if(inf)inf.textContent='Buka lewat https://www.cemerlang.online';
      return;
    }
    var sess=await window.sigajiSupabase.auth.getSession();
    if(!sess.data||!sess.data.session){
      toast('Login dengan email Supabase (bukan login cepat lokal)');
      if(inf)inf.textContent='Belum ada sesi cloud.';
      return;
    }
    var ex=document.getElementById('backup-exclude-logo');
    var q=ex&&ex.checked?'?exclude_logo=1':'';
    var apiBase=typeof sigajiFunctionUrl==='function'?sigajiFunctionUrl('backup-database-export'):'/api/backup-database-export';
    var apiUrl=apiBase+q;
    if(inf)inf.textContent='Menghubungi server backup…';
    var r=await fetch(apiUrl,{headers:{authorization:'Bearer '+sess.data.session.access_token}});
    var text=await r.text();
    if(!r.ok){
      var errMsg=text;
      try{var ej=JSON.parse(text);if(ej&&ej.error)errMsg=ej.error;}catch(eJ){sigajiCatchWarn("js/modules/app-master.js",eJ);}
      if(r.status===404)errMsg='API backup belum deploy — push functions/api/backup-database-export.js + env Cloudflare';
      else if(/<html class="fl justify-between items-center p-inset-xs rounded-sm mb-sm font-12"/i.test(text))errMsg='API mengembalikan HTML (bukan JSON) — cek /api/backup-database-export di deploy';
      toast('Gagal: '+errMsg);
      if(inf)inf.textContent='Error: '+errMsg;
      return;
    }
    var disp=r.headers.get('content-disposition')||'';
    var m=/filename="([^"]+)"/i.exec(disp);
    var fn=m?m[1]:'Sigaji_DB_Export_'+new Date().toISOString().split('T')[0]+'.json';
    var blobDb=new Blob([text],{type:'application/json;charset=utf-8'});
    if(typeof sigajiSaveFile==='function')sigajiSaveFile(blobDb,fn,'application/json;charset=utf-8');
    else{
      var a=document.createElement('a');
      a.href=URL.createObjectURL(blobDb);
      a.download=fn;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(a.href);
    }
    var detail='';
    try{
      var parsed=JSON.parse(text);
      if(parsed&&parsed._meta&&parsed._meta.row_counts)detail=' — '+JSON.stringify(parsed._meta.row_counts);
    }catch(eP){sigajiCatchWarn("js/modules/app-master.js",eP);}
    if(inf)inf.textContent='Backup database cloud: '+fn+' ('+Math.round(text.length/1024)+' KB)'+detail;
    toast('Backup database diunduh — cek folder Downloads');
  }catch(e){
    console.error('exportCloudDatabaseBackup',e);
    toast('Gagal: '+(e.message||e));
    if(inf)inf.textContent='Gagal: '+(e.message||e);
  }finally{
    if(btn){btn.disabled=false;btn.innerHTML='&#9729; Unduh backup database (cloud)';}
  }
}
if(typeof window!=='undefined'){
  window.exportCloudDatabaseBackup=exportCloudDatabaseBackup;
  window.exportBackupJsonCloud=exportBackupJsonCloud;
  window.jsonBackupUnduhDariCloud=jsonBackupUnduhDariCloud;
  window.jsonBackupPakaiImport=jsonBackupPakaiImport;
  window.jsonBackupSaveToCloud=jsonBackupSaveToCloud;
  window.sigajiBackupSanitizePeriodes=sigajiBackupSanitizePeriodes;
}
function simpanRiwayatBackup(meta){try{var r=JSON.parse(localStorage.getItem('sigaji_backup_riwayat')||'[]');r.unshift(Object.assign({},meta,{tanggalDisplay:new Date().toLocaleString('id-ID')}));r=r.slice(0,3);localStorage.setItem('sigaji_backup_riwayat',JSON.stringify(r));}catch(e){sigajiCatchWarn("js/modules/app-master.js",e);}}
function renderBackupRiwayat(){
  var el=document.getElementById('backup-riwayat');
  if(!el)return;
  try{
    var r=JSON.parse(localStorage.getItem('sigaji_backup_riwayat')||'[]');
    el.innerHTML=r.length?r.map(function(x,i){return '<div class="border-default'+(i===0?' backup-latest-row':'')+'"><div><div class="fw-700">'+escapeHtml(x.tanggalDisplay||x.tanggal)+'</div><div class="u-muted-10">Unduh komputer — '+escapeHtml(x.versi||'SiGaji')+' - '+(x.totalKaryawan||'?')+' karyawan'+(x.catatan?' - "'+escapeHtml(x.catatan)+'"':'')+'</div></div>'+(i===0?'<span class="bdg b-ok">Terakhir</span>':'')+'</div>';}).join(''):'<div class="font-12 text-muted p-empty-sm">Belum ada unduhan di komputer ini.</div>';
  }catch(e){sigajiCatchWarn("js/modules/app-master.js",e);}
  if(!window.sigajiSupabase)return;
  jsonBackupLoadIndex().then(function(items){
    if(!el)return;
    if(!items||!items.length){
      el.innerHTML+='<div class="font-11 text-muted mt1">Belum ada salinan JSON di cloud. Klik Download .json saat login cloud.</div>';
      return;
    }
    var html='<div class="stit mt1">Salinan JSON di cloud</div>'+items.map(function(x){
      var kb=x.bytes?Math.round(x.bytes/1024)+' KB':'';
      return '<div class="border-default"><div><div class="fw-700">'+escapeHtml(x.tanggalDisplay||x.tanggal||'')+'</div><div class="u-muted-10">'+(x.totalKaryawan||'?')+' karyawan'+(kb?' · '+kb:'')+(x.catatan?' — '+escapeHtml(x.catatan):'')+'</div></div><div class="fl gap1"><button type="button" class="btn btn-sm btn-out" data-sigaji-action="invoke" data-fn="jsonBackupUnduhDariCloud" data-arg="'+escapeAttr(x.id||x.store_key||'')+'">Unduh</button><button type="button" class="btn btn-sm btn-p" data-sigaji-action="invoke" data-fn="jsonBackupPakaiImport" data-arg="'+escapeAttr(x.id||x.store_key||'')+'">Import</button></div></div>';
    }).join('');
    el.innerHTML+=html;
  }).catch(function(e){sigajiCatchWarn("js/modules/app-master.js",e);});
}
function renderAuditLog(){
  var wrap=document.getElementById('audit-log');
  var sel=document.getElementById('audit-periode');
  if(!wrap||!sel)return;
  var q=(document.getElementById('audit-q')&&document.getElementById('audit-q').value||'').toLowerCase();
  // isi opsi periode
  var perList=['(Semua)'].concat((typeof periodesSortedByStart==='function'?periodesSortedByStart():periodes||[]).map(function(p){return p.nama;}));
  if(!sel.options.length){
    sel.innerHTML=perList.map(function(n){return '<option value="'+n+'">'+n+'</option>';}).join('');
    sel.value='(Semua)';
  }
  var pPick=sel.value||'(Semua)';
  var list=(auditLog||[]).filter(function(e){
    if(pPick!=='(Semua)'&&e.periode!==pPick)return false;
    if(!q)return true;
    var s=(e.ts+' '+e.periode+' '+e.nik+' '+(e.nama||'')+' '+e.by+' '+(e.byEmail||'')+' '+e.action+' '+e.detail).toLowerCase();
    return s.indexOf(q)>=0;
  }).slice(0,200);
  if(!list.length){
    wrap.innerHTML=typeof sigajiEmptyState==='function'?sigajiEmptyState({icon:'&#128221;',title:'Belum ada jejak audit',desc:'Siapa mengubah gapok, tunjangan, potongan, atau absensi — tercatat otomatis (nama, jam, periode).',btnLabel:'Buka Komponen Gaji',btnAction:'showPg',btnActionArg:'kompgaji'}):'<div class="text-muted font-12" style="padding:12px">Belum ada audit log.</div>';
    return;
  }
  wrap.innerHTML='<div class="sigaji-audit-timeline-inner">'+list.map(function(e,idx){
    var t=typeof sigajiFmtAuditTimeline==='function'?sigajiFmtAuditTimeline(e):escapeHtml(e.action||'-');
    var ts=typeof sigajiFmtAuditTimeline==='function'&&e.ts?new Date(e.ts).toLocaleString('id-ID',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'}):String(e.ts||'').replace('T',' ').substring(0,16);
    return '<div class="sigaji-audit-item'+(idx===0?' is-latest':'')+'">'
      +'<div class="sigaji-audit-dot" aria-hidden="true"></div>'
      +'<div class="sigaji-audit-body">'
      +'<div class="sigaji-audit-line">'+t+'</div>'
      +'<div class="sigaji-audit-meta">'
      +'<span class="bdg b-gray">'+escapeHtml(e.periode||'-')+'</span> '
      +'<span>'+escapeHtml(ts)+'</span>'
      +(e.role?(' · <span class="text-subtle">'+escapeHtml(e.role)+'</span>'):'')
      +'</div></div></div>';
  }).join('')+'</div>';
}
function renderMigrationStatus(){
  var el=document.getElementById('migration-status');
  if(!el)return;
  var pers=periodes||[];
  var totalPer=pers.length;
  var aktifPer=0;
  var totalRows=0;
  var totalExpected=0;
  var snap=karSnapshot||{};
  pers.forEach(function(p){
    var pn=(p&&p.nama)||'';
    var ps=(p&&p.start)||'';
    if(!pn||!ps)return;
    var list=karyawanListPeriode(p);
    var exp=list.length;
    var got=Object.keys((snap[pn]||{})).length;
    totalExpected+=exp;
    totalRows+=got;
    if(exp>0&&got>=exp)aktifPer++;
  });
  var pct=totalExpected>0?Math.min(100,Math.round((totalRows/totalExpected)*100)):100;
  var html=
    '<div class="fl flex-wrap gap-sm mb-sm">'
    +'<span class="bdg b-info">Periode: '+String(totalPer)+'</span>'
    +'<span class="bdg '+(pct===100?'b-ok':'b-warn')+'">Progress: '+String(pct)+'%</span>'
    +'<span class="bdg b-pu">Snapshot rows: '+String(totalRows)+'</span>'
    +'<span class="bdg b-teal">Expected rows: '+String(totalExpected)+'</span>'
    +'</div>'
    +'<div class="u-muted-11">Periode lengkap: '+String(aktifPer)+'/'+String(totalPer)+'. Periode dianggap lengkap jika seluruh karyawan aktif di periode tersebut punya snapshot payroll.</div>';
  el.innerHTML=html;
}
var importData=null;
function readImportFile(input){var f=input.files[0];if(!f)return;var r=new FileReader();r.onload=function(e){try{var data=JSON.parse(String(e.target.result));importData=data;var meta=data._meta||{};var el=document.getElementById('import-info');var html='';if(el){html='<strong>File:</strong> '+escapeHtml(meta.versi||'SiGaji')+' - '+String((data.karyawan||[]).length)+' karyawan'+(meta.snapshotPeriodeCount!=null?' | snapshot '+String(meta.snapshotPeriodeCount)+' periode / '+String(meta.snapshotRowCount||0)+' baris':'');el.innerHTML=html;}var cl=document.getElementById('import-checklist');if(cl){html=DATA_KEYS.map(function(k){var ada=data[k]!==undefined;return '<label class="fl items-center gap-xs font-12" style="cursor:'+(ada?'pointer':'default')+'; opacity:'+(ada?1:.4)+'"><input class="chk-brand" type="checkbox" id="imp-'+escapeAttr(k)+'" '+(ada?'checked':'')+' '+(ada?'':'disabled')+'> '+escapeHtml(DATA_LABELS[k]||k)+'</label>';}).join('');cl.innerHTML=html;}document.getElementById('import-preview').style.display='block';toast('File dibaca');}catch(err){toast('Gagal baca file: '+err.message);}};r.readAsText(f);}
/** Import: salin utuh tanpa membuang field (thr_ikut, tgl_berhenti, natura.kp, dll.). */
function normalisasiData(key,val){
  var v=sigajiDeepClone(val);
  if(v===undefined)return v;
  if(key==='karyawan'||key==='gajiTemplates'||key==='cabang')return Array.isArray(v)?v:[];
  return v;
}
function eksekusiImport(){
  if(!importData){toast('Pilih file dulu');return;}
  var mode=document.getElementById('import-mode').value;
  var dipilih=DATA_KEYS.filter(function(k){return document.getElementById('imp-'+k)&&document.getElementById('imp-'+k).checked;});
  if(!dipilih.length){toast('Pilih minimal satu');return;}
  if(mode==='overwrite'&&!confirm('Semua data akan DITIMPA. Lanjutkan?'))return;
  dipilih.forEach(function(k){
    if(importData[k]===undefined)return;
    var val=normalisasiData(k,importData[k]);
    if(k==='periodes')val=sigajiBackupSanitizePeriodes(Array.isArray(val)?val:[]);
    if(mode==='merge'){
      if(k==='karyawan'){var ex=karyawan.map(function(x){return x.nik;});var baru=val.filter(function(x){return !ex.includes(x.nik);});var upd=val.filter(function(x){return ex.includes(x.nik);});var baruAktif=baru.filter(function(x){return !String((x&&x.tgl_berhenti)||'').trim();});if(typeof sigajiCanAddActiveEmployees==='function'){var chk=sigajiCanAddActiveEmployees(baruAktif.length);if(!chk.ok){toast(chk.message);return;}}upd.forEach(function(nk){var i=karyawan.findIndex(function(x){return x.nik===nk.nik;});if(i>=0)karyawan[i]=Object.assign({},karyawan[i],nk);});karyawan.push.apply(karyawan,baru);if(typeof sigajiSortKaryawanByNik==='function')karyawan=sigajiSortKaryawanByNik(karyawan);}
      else if(k==='periodes'){var en=periodes.map(function(x){return x.nama;});periodes.push.apply(periodes,val.filter(function(x){return !en.includes(x.nama);}));}
      else if(k==='hariLibur'){var et=hariLibur.map(function(x){return x.tgl;});hariLibur.push.apply(hariLibur,val.filter(function(x){return !et.includes(x.tgl);}));}
      else if(k==='cabang'){if(!Array.isArray(cabang))cabang=[];(val||[]).forEach(function(c){if(!c||!c.id){if(c)cabang.push(c);return;}var i=cabang.findIndex(function(x){return x&&x.id===c.id;});if(i>=0)cabang[i]=Object.assign({},cabang[i],c);else cabang.push(c);});}
      else if(k==='gajiTemplates'){if(!Array.isArray(gajiTemplates))gajiTemplates=[];(val||[]).forEach(function(t){if(!t||!t.id){if(t)gajiTemplates.push(t);return;}var i=gajiTemplates.findIndex(function(x){return x&&x.id===t.id;});if(i>=0)gajiTemplates[i]=t;else gajiTemplates.push(t);});}
      else if(k==='absensi'||k==='lembur'||k==='prorata'){var cur=k==='absensi'?absensi:k==='lembur'?lembur:prorata;Object.keys(val).forEach(function(n){if(!cur[n])cur[n]=val[n];else Object.assign(cur[n],val[n]);});}
      else if(k==='karSnapshot'){if(!karSnapshot)karSnapshot={};Object.keys(val||{}).forEach(function(pn){if(!karSnapshot[pn])karSnapshot[pn]={};Object.assign(karSnapshot[pn],val[pn]||{});});}
      else if(k==='auditLog'){if(!auditLog)auditLog=[];auditLog=(auditLog||[]).concat(val||[]).slice(0,3000);}
      else if(k==='tunjVarColumns'&&Array.isArray(val))tunjVarColumns=val;
      else if(typeof val==='object'&&!Array.isArray(val)){var cur2=k==='masterCuti'?masterCuti:k==='perusahaan'?perusahaan:k==='roles'?roles:k==='tunjVarBulan'?tunjVarBulan:k==='tunjVarLabels'?tunjVarLabels:{};Object.assign(cur2,val);}
    }else{
      if(k==='karyawan')karyawan=val;else if(k==='periodes')periodes=val;else if(k==='hariLibur')hariLibur=val;else if(k==='masterCuti')masterCuti=val;else if(k==='absensi')absensi=val;else if(k==='lembur')lembur=val;else if(k==='prorata')prorata=val;else if(k==='approvals')approvals=val;else if(k==='notifikasi')notifikasi=val;else if(k==='perusahaan')perusahaan=val;else if(k==='users')users=val;else if(k==='roles')roles=val;else if(k==='thrManual')thrManual=val;else if(k==='tunjVarBulan')tunjVarBulan=val;else if(k==='tunjVarLabels')tunjVarLabels=val;else if(k==='tunjVarColumns')tunjVarColumns=val;else if(k==='karSnapshot')karSnapshot=val||{};else if(k==='auditLog')auditLog=val||[];else if(k==='cabang')cabang=Array.isArray(val)?val:[];else if(k==='gajiTemplates')gajiTemplates=Array.isArray(val)?val:[];
    }
  });
  if(dipilih.indexOf('roles')>=0&&typeof window.sigajiMigrateRolePerms==='function')window.sigajiMigrateRolePerms(roles);
  try{if(window.sigajiCloudDelta&&window.sigajiCloudDelta.markDirtyFull)window.sigajiCloudDelta.markDirtyFull();}catch(eImp){sigajiCatchWarn('js/modules/app-master.js',eImp);}
  saveAll();renderAll();updateNotifBadge();applyBranding();renderSidebar();toast('Import selesai');
  document.getElementById('import-preview').style.display='none';importData=null;
  var inp=document.getElementById('import-file-input');if(inp)inp.value='';
}
function exportCSVAll(){var rows=[['NIK','Nama','Dept','Jabatan','Gaji Pokok','Gross PPh','THR','TH Bruto','BPJS Kar','PPh 21','Neto','PTKP','Status','Tgl Masuk']];sortKaryawanByNik(karyawan||[]).forEach(function(k){var g=hitungGaji(k);rows.push([k.nik,k.nama,k.dept,k.jabatan,k.gapok,Math.round(g.grossPPh),Math.round(g.thrBruto),Math.round(g.brutoTH),Math.round(g.bpjs.kes_kar+g.bpjs.jht_kar+g.bpjs.jp_kar),g.pph,Math.round(g.neto),k.ptkp,k.status,k.masuk]);});var csv=rows.map(function(r){return r.map(function(v){return '"'+String(v).replace(/"/g,'""')+'"';}).join(',');}).join('\n');var b=new Blob(['\uFEFF'+csv],{type:'text/csv'});if(typeof sigajiSaveFile==='function')sigajiSaveFile(b,'SiGaji_'+new Date().toISOString().split('T')[0]+'.csv','text/csv');else{var a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='SiGaji_'+new Date().toISOString().split('T')[0]+'.csv';a.click();}toast('CSV diunduh');}
