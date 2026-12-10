/**
 * Modul Pesangon — estimasi hak PHK.
 * Sebelum 28 Oktober 2026: PP 35/2021. Sejak tanggal itu: UU 27/2026.
 * Bukan pengganti saran hukum; periksa PK/PKWT & keadaan konkret.
 */
(function(){
  function upahSatuHariPenggantianCuti(k,dasar,kaliHari){
    var hari=kaliHari>0?kaliHari:25;
    var siklus=typeof normalizeSiklusGaji==='function'?normalizeSiklusGaji(k&&k.siklus_gaji):'bulanan';
    if(siklus==='harian'){
      var tetap=((k&&k.tunjangan)||[]).filter(function(x){
        return x.tipe==='tetap'||x.tipe==='tetap_no_bpjs';
      }).reduce(function(s,x){return s+sigajiRp(x.nilai);},0);
      return sigajiRp(k&&k.gapok)+tetap/hari;
    }
    return (dasar||0)/hari;
  }
  function dasarUpahPesangon(k){
    if(!k)return 0;
    var t=(k.tunjangan||[]).filter(function(x){
      return x.tipe==='tetap'||x.tipe==='tetap_no_bpjs';
    }).reduce(function(s,x){return s+sigajiRp(x.nilai);},0);
    var gapok=sigajiRp(k.gapok);
    var siklus=typeof normalizeSiklusGaji==='function'?normalizeSiklusGaji(k.siklus_gaji):'bulanan';
    if(siklus==='harian')gapok=gapok*30;
    return Math.round(gapok+t);
  }
  function faktorPhk(opt,tgl){
    if(!opt||opt.manual)return {manual:true,up:null,upmk:null};
    var uu=typeof phkPakaiUu27==='function'&&phkPakaiUu27(tgl);
    if(uu&&opt.uu)return {manual:false,up:opt.uu.up,upmk:opt.uu.upmk};
    if(opt.f===0||opt.uphOnly)return {manual:false,up:0,upmk:0};
    if(opt.f==null)return {manual:false,up:null,upmk:null};
    return {manual:false,up:opt.f,upmk:1};
  }
  function sisaCutiOtomatis(nik,tglBerhenti){
    if(!nik||!tglBerhenti)return 0;
    var thn=new Date(tglBerhenti).getFullYear();
    var sampai=String(tglBerhenti).slice(0,10);
    var pakai=0;
    if(typeof cutiManualUntukTahunDanPeriode==='function'){
      pakai=cutiManualUntukTahunDanPeriode(nik,thn,{start:thn+'-01-01',end:sampai});
      if(typeof countCutiBersama==='function')pakai+=countCutiBersama(thn,nik,sampai)||0;
    }else if(typeof cutiTerpakai==='function'){
      pakai=cutiTerpakai(nik,thn);
    }
    var k=(typeof karyawan!=='undefined'&&karyawan||[]).find(function(x){return x&&x.nik===nik;});
    var kuota=typeof kuotaCutiKaryawan==='function'?kuotaCutiKaryawan(k,thn):((typeof masterCuti!=='undefined'&&masterCuti)?(masterCuti.kuota||12):12);
    return Math.max(0,kuota-pakai);
  }
  window.dasarUpahPesangon=dasarUpahPesangon;
  window.hitungPesangon=function(k){
    if(!k||!k.tgl_berhenti){
      return{ok:false,pesan:'Isi tanggal berhenti di profil karyawan.',dasar:0,mk:0,bUp:0,bUpmk:0,up:0,upmk:0,uph:0,pisah:0,total:0,sisaCuti:0,sisaCutiAuto:0,opt:null};
    }
    var phk=k.phk||{};
    var opt=typeof phkOpt==='function'?phkOpt(phk.alasan||''):{f:1,uphOnly:false,manual:false};
    var dasar=dasarUpahPesangon(k);
    var mk=typeof masaKerjaBulanPHK==='function'?masaKerjaBulanPHK(k):0;
    var bUp=typeof bulanUPPasal40==='function'?bulanUPPasal40(mk):0;
    var bUpmk=typeof bulanUPMKPasal41==='function'?bulanUPMKPasal41(mk):0;
    var sisaAuto=sisaCutiOtomatis(k.nik,k.tgl_berhenti);
    var sisaCuti=sisaAuto;
    if(phk.sisa_cuti_hari!==undefined&&phk.sisa_cuti_hari!==null&&String(phk.sisa_cuti_hari).trim()!==''){
      sisaCuti=Math.max(0,parseFloat(String(phk.sisa_cuti_hari))||0);
    }
    var kaliHari=(typeof perusahaan!=='undefined'&&perusahaan&&perusahaan.hariKerja===5)?21:25;
    var uphCuti=Math.round(upahSatuHariPenggantianCuti(k,dasar,kaliHari)*Math.max(0,sisaCuti));
    var fak=faktorPhk(opt,k.tgl_berhenti);
    var upAuto=0,upmkAuto=0;
    if(opt.manual){
      upAuto=Math.round(sigajiRp(phk.up_manual)||0);
      upmkAuto=Math.round(sigajiRp(phk.upmk_manual)||0);
    }else if(fak.up!=null){
      upAuto=Math.round(bUp*dasar*fak.up);
      upmkAuto=Math.round(bUpmk*dasar*fak.upmk);
    }
    var up=(phk.up_manual!==undefined&&phk.up_manual!==null&&String(phk.up_manual).trim()!=='')?Math.round(sigajiRp(phk.up_manual)):upAuto;
    var upmk=(phk.upmk_manual!==undefined&&phk.upmk_manual!==null&&String(phk.upmk_manual).trim()!=='')?Math.round(sigajiRp(phk.upmk_manual)):upmkAuto;
    var uph=(phk.uph_manual!==undefined&&phk.uph_manual!==null&&String(phk.uph_manual).trim()!=='')?Math.round(sigajiRp(phk.uph_manual)):uphCuti;
    uph+=Math.round(sigajiRp(phk.uph_tambahan)||0);
    var pisahDiisi=phk.pisah!==undefined&&phk.pisah!==null&&String(phk.pisah).trim()!=='';
    var pisahNominal=pisahDiisi?Math.round(sigajiRp(phk.pisah)||0):0;
    var pisahEksplisit=!!phk.pisah_diatur||pisahNominal>0;
    var pisah=pisahEksplisit?pisahNominal:0;
    if(!pisahEksplisit&&typeof phkPakaiUu27==='function'&&phkPakaiUu27(k.tgl_berhenti)&&(opt.id==='resign_30hr'||opt.id==='phk_mangkir'))pisah=dasar;
    var total=up+upmk+uph+pisah;
    return{
      ok:true,dasar:dasar,mk:mk,bUp:bUp,bUpmk:bUpmk,up:up,upmk:upmk,uph:uph,pisah:pisah,total:total,
      sisaCuti:sisaCuti,sisaCutiAuto:sisaAuto,uphCuti:uphCuti,opt:opt,faktor:fak.up,faktorUpmk:fak.upmk
    };
  };
  var selNik=null;
  function optHtml(){
    return PHK_ALASAN_OPTS.map(function(o){
      return '<option value="'+o.id+'">'+(o.lbl||o.id)+'</option>';
    }).join('');
  }
  function applyPhkToKaryawan(nik){
    var k=karyawan.find(function(x){return x.nik===nik;});if(!k)return;
    if(!k.phk)k.phk={};
    var al=document.getElementById('psg-alasan');if(al)k.phk.alasan=al.value;
    var sc=document.getElementById('psg-sisa-cuti');if(sc&&String(sc.value).trim()!=='')k.phk.sisa_cuti_hari=parseFloat(sc.value)||0;else delete k.phk.sisa_cuti_hari;
    function numOrDel(id,key){
      var e=document.getElementById(id);if(!e)return;
      var v=String(e.value||'').trim();
      if(v==='')delete k.phk[key];else k.phk[key]=parseFloat(v)||0;
    }
    numOrDel('psg-up-manual','up_manual');
    numOrDel('psg-upmk-manual','upmk_manual');
    numOrDel('psg-uph-manual','uph_manual');
    numOrDel('psg-uph-tambahan','uph_tambahan');
    numOrDel('psg-pisah','pisah');
    var diatur=document.getElementById('psg-pisah-diatur');
    if(diatur)k.phk.pisah_diatur=!!diatur.checked;
    var ket=document.getElementById('psg-ket');if(ket)k.phk.keterangan=ket.value||'';
  }
  function renderDetail(){
    var wrap=document.getElementById('psg-detail');if(!wrap)return;
    if(!selNik){wrap.innerHTML='<div class="info-box info-blue font-12">Pilih karyawan di tabel.</div>';return;}
    var k=karyawan.find(function(x){return x.nik===selNik;});
    if(!k){wrap.innerHTML='';return;}
    var phk=k.phk||{};
    var h='';
    h+='<div class="stit">'+escapeHtml(k.nama)+' <span class="font-11 text-muted fw-600">'+escapeHtml(k.nik)+'</span></div>';
    h+='<div class="fg2 mt-md">';
    h+='<div class="fg"><label>Tgl. berhenti</label><input type="date" id="psg-tgl" value="'+escapeAttr(k.tgl_berhenti||'')+'" data-sigaji-action="invoke" data-fn="pesangonTglChange"></div>';
    h+='<div class="fg ff"><label>Alasan PHK</label><select id="psg-alasan" data-sigaji-action="invoke" data-fn="pesangonRefresh">'+optHtml()+'</select></div>';
    h+='<div class="fg"><label>Sisa cuti (hari) — kosongkan = otomatis dari absensi</label><input type="number" min="0" step="1" id="psg-sisa-cuti" placeholder="Otomatis" value="'+escapeAttr(phk.sisa_cuti_hari!==undefined&&phk.sisa_cuti_hari!==null&&String(phk.sisa_cuti_hari)!==''?phk.sisa_cuti_hari:'')+'" data-sigaji-action="invoke" data-fn="pesangonRefresh"></div>';
    h+='<div class="fg"><label>Override UP (Rp)</label><input type="number" min="0" step="1" id="psg-up-manual" placeholder="Opsional" value="'+escapeAttr(phk.up_manual!=null&&phk.up_manual!==''?phk.up_manual:'')+'" data-sigaji-action="invoke" data-fn="pesangonRefresh"></div>';
    h+='<div class="fg"><label>Override UPMK (Rp)</label><input type="number" min="0" step="1" id="psg-upmk-manual" placeholder="Opsional" value="'+escapeAttr(phk.upmk_manual!=null&&phk.upmk_manual!==''?phk.upmk_manual:'')+'" data-sigaji-action="invoke" data-fn="pesangonRefresh"></div>';
    h+='<div class="fg"><label>Override UPH total (Rp)</label><input type="number" min="0" step="1" id="psg-uph-manual" placeholder="Kosong = dari cuti" value="'+escapeAttr(phk.uph_manual!=null&&phk.uph_manual!==''?phk.uph_manual:'')+'" data-sigaji-action="invoke" data-fn="pesangonRefresh"></div>';
    h+='<div class="fg"><label>UPH tambahan (ongkos dll., Rp)</label><input type="number" min="0" step="1" id="psg-uph-tambahan" value="'+escapeAttr(phk.uph_tambahan||0)+'" data-sigaji-action="invoke" data-fn="pesangonRefresh"></div>';
    h+='<div class="fg"><label>Uang pisah (Rp)</label><input type="number" min="0" step="1" id="psg-pisah" placeholder="Kosong = 1 bulan bila resign 30 hari" value="'+escapeAttr(phk.pisah!==undefined&&phk.pisah!==null&&String(phk.pisah)!==''?phk.pisah:'')+'" data-sigaji-action="invoke" data-fn="pesangonRefresh"></div>';
    h+='<label class="fl items-center gap-sm font-12" style="margin:0 0 .6rem"><input type="checkbox" id="psg-pisah-diatur"'+(phk.pisah_diatur?' checked':'')+' data-sigaji-action="invoke" data-fn="pesangonRefresh"> Uang pisah sudah diatur di PK, PP, atau PKB (boleh Rp0)</label>';
    h+='<div class="fg ff"><label>Keterangan</label><input id="psg-ket" value="'+escapeAttr(phk.keterangan||'')+'" data-sigaji-action="invoke" data-fn="pesangonRefresh"></div>';
    h+='</div>';
    h+='<div class="fl gap1" style="margin:.75rem 0"><button class="btn btn-sm btn-p"'+sigajiDataAction('pesangon-save')+'>&#128190; Simpan ke profil</button><button class="btn btn-sm btn-out"'+sigajiDataAction('open-profile',{nik:k.nik})+'>Profil karyawan</button></div>';
    h+='<div id="psg-breakdown"></div>';
    wrap.innerHTML=h;
    var al2=document.getElementById('psg-alasan');if(al2)al2.value=phk.alasan||'';
    applyPhkToKaryawan(selNik);
    var r=hitungPesangon(karyawan.find(function(x){return x.nik===selNik;}));
    var bd=document.getElementById('psg-breakdown');if(!bd)return;
    var hb='';
    if(r.ok){
      var uuPhk=typeof phkPakaiUu27==='function'&&phkPakaiUu27(k.tgl_berhenti);
      var mkLbl=(typeof sigajiMasaKerjaSingkat==='function'?sigajiMasaKerjaSingkat(k):'');
      hb+='<div class="info-box info-amber font-11 leading-tight mb-md">Dasar upah = gaji pokok + seluruh tunjangan tetap. Pekerja harian: upah sebulan = 30 × upah sehari (Pasal 234). Uang ganti cuti pekerja harian = upah sehari; pekerja bulanan dibagi 25 atau 21. '+(uuPhk?'Sejak 28 Oktober 2026 pengali UP dan UPMK mengikuti UU 27/2026. PHK baru sah setelah putusan PHI berkekuatan hukum tetap; angka ini adalah besar hak, bukan tanggal bayar (Pasal 228).':'Sebelum 28 Oktober 2026 pengali hanya mengkali UP, UPMK tetap 1× (PP 35/2021).')+'</div>';
      hb+='<table class="w-full font-12" style="border-collapse:collapse"><tbody>';
      hb+='<tr><td style="padding:6px;border-bottom:1px solid var(--bd)">Masa kerja</td><td class="text-right" style="padding:6px; border-bottom:1px solid var(--bd)">'+(mkLbl&&mkLbl!=='—'?escapeHtml(mkLbl)+' ('+r.mk+' bln)':r.mk+' bln')+'</td></tr>';
      hb+='<tr><td style="padding:6px;border-bottom:1px solid var(--bd)">Dasar upah</td><td class="text-right" style="padding:6px; border-bottom:1px solid var(--bd)">'+fmt(r.dasar)+'</td></tr>';
      hb+='<tr><td style="padding:6px;border-bottom:1px solid var(--bd)">Lama UP / UPMK (bulan upah)</td><td class="text-right" style="padding:6px; border-bottom:1px solid var(--bd)">'+r.bUp+' / '+r.bUpmk+'</td></tr>';
      hb+='<tr><td style="padding:6px;border-bottom:1px solid var(--bd)">Pengali UP / UPMK</td><td class="text-right" style="padding:6px; border-bottom:1px solid var(--bd)">'+(r.faktor==null?'—':String(r.faktor))+' / '+(r.faktorUpmk==null?'—':String(r.faktorUpmk))+(r.opt&&r.opt.uphOnly?' <span class="ct-warn">(UP/UPMK = 0; fokus UPH)</span>':'')+'</td></tr>';
      hb+='<tr><td style="padding:6px;border-bottom:1px solid var(--bd)">Sisa cuti (hari)</td><td class="text-right" style="padding:6px; border-bottom:1px solid var(--bd)">'+r.sisaCuti+(r.sisaCuti!==r.sisaCutiAuto?' <span class="u-muted-10">(auto '+r.sisaCutiAuto+')</span>':'')+'</td></tr>';
      hb+='<tr><td style="padding:6px;border-bottom:1px solid var(--bd)">UPH dari cuti (jika tidak di-override)</td><td class="text-right" style="padding:6px; border-bottom:1px solid var(--bd)">'+fmt(r.uphCuti)+'</td></tr>';
      hb+='<tr class="fw-700"><td style="padding:8px;border-bottom:1px solid var(--bd)">Uang Pesangon</td><td class="text-right" style="padding:8px; border-bottom:1px solid var(--bd)">'+fmt(r.up)+'</td></tr>';
      hb+='<tr class="fw-700"><td style="padding:8px;border-bottom:1px solid var(--bd)">Uang Penghargaan Masa Kerja</td><td class="text-right" style="padding:8px; border-bottom:1px solid var(--bd)">'+fmt(r.upmk)+'</td></tr>';
      hb+='<tr class="fw-700"><td style="padding:8px;border-bottom:1px solid var(--bd)">Uang Penggantian Hak (setelah tambahan)</td><td class="text-right" style="padding:8px; border-bottom:1px solid var(--bd)">'+fmt(r.uph)+'</td></tr>';
      hb+='<tr class="fw-700"><td style="padding:8px;border-bottom:1px solid var(--bd)">Uang pisah</td><td class="text-right" style="padding:8px; border-bottom:1px solid var(--bd)">'+fmt(r.pisah)+'</td></tr>';
      hb+='<tr class="fw-800" style="background:#f0f9ff"><td style="padding:10px">Total estimasi</td><td class="text-right ct-brand" style="padding:10px">'+fmt(r.total)+'</td></tr>';
      hb+='</tbody></table>';
    }else hb+='<div class="info-box info-red">'+escapeHtml(r.pesan||'')+'</div>';
    bd.innerHTML=hb;
  }
  function escapeHtml(s){
    return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function escJsStr(s){
    return String(s||'').replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/\r?\n/g,' ');
  }
  window.renderPesangon=function(){
    if(typeof sigajiWithSkeleton==='function'){
      return sigajiWithSkeleton('tb-pesangon',7,renderPesangonBody);
    }
    renderPesangonBody();
  };
  function renderPesangonBody(){
    try{
    var tb=document.getElementById('tb-pesangon');if(!tb)return;
    // Tampilkan hanya karyawan yang berhenti pada periode aktif (agar pegawai resign bulan lalu tidak "nyangkut")
    var p=typeof PA==='function'?PA():null;
    var cutoff=p&&typeof periodeTglCutoffPhk==='function'?periodeTglCutoffPhk(p):(p?String(p.end||p.bayar||p.start||''):'');
    var start=p&&typeof toIsoDate==='function'?toIsoDate(p.start): (p?String(p.start||''):'');
    if(typeof toIsoDate==='function')cutoff=toIsoDate(cutoff);
    var list=karyawan.filter(function(k){
      var t=typeof toIsoDate==='function'?toIsoDate(k.tgl_berhenti): (k.tgl_berhenti?String(k.tgl_berhenti).trim():'');
      if(!t)return false;
      if(!start||!cutoff)return true;
      return t>=start&&t<=cutoff;
    });
    list.sort(function(a,b){
      var d=String(b.tgl_berhenti).localeCompare(String(a.tgl_berhenti));
      if(d!==0)return d;
      return String(a.nik||'').localeCompare(String(b.nik||''),'id',{numeric:true,sensitivity:'base'});
    });
    if(!list.length){
      tb.innerHTML='<tr><td colspan="7">'+(typeof sigajiEmptyState==='function'?sigajiEmptyState({icon:'&#9878;',title:'Tidak ada PHK di periode ini',desc:'Isi tanggal berhenti & alasan PHK di profil karyawan yang resign bulan ini.',btnLabel:'Master karyawan',btnAction:'showPg',btnActionArg:'karyawan'}):'<div class="text-muted font-12 p-md">Tidak ada karyawan berhenti pada periode aktif.</div>')+'</td></tr>';
      selNik=null;renderDetail();return;
    }
    tb.innerHTML=list.map(function(k,i){
      var phk=k.phk||{};
      var opt=phkOpt(phk.alasan||'');
      var r=hitungPesangon(k);
      var al=opt.lbl||'—';
      var cls=selNik===k.nik?'style="background:#eff6ff"':'';
      return '<tr '+cls+' class="psg-row"'+sigajiDataAction('pesangon-pick',{nik:k.nik})+'><td class="text-center fw-700 text-muted">'+(i+1)+'</td><td><strong>'+escapeHtml(k.nama)+'</strong><div class="u-muted-10">'+escapeHtml(k.nik)+'</div></td><td>'+fmtDate(k.tgl_berhenti)+'</td><td class="font-11" style="max-width:180px">'+escapeHtml(al)+'</td><td class="num cell-neto"><strong class="cell-neto-strong">'+(r.ok?fmt(r.total):'—')+'</strong></td><td class="text-center">'+(phk.alasan?'&#10003;':'<span style="color:#b45309">!</span>')+'</td><td><button class="btn btn-xs btn-out"'+sigajiDataAction('open-profile',{nik:k.nik})+'>Profil</button></td></tr>';
    }).join('');
    if(selNik&&!list.find(function(k){return k.nik===selNik;}))selNik=list[0].nik;
    if(!selNik&&list.length)selNik=list[0].nik;
    renderDetail();
    }catch(e){console.error('renderPesangon',e);if(typeof toast==='function')toast('Error modul Pesangon — lihat konsol (F12).');}
  }
  window.pesangonPilih=function(nik){selNik=nik;renderPesangon();};
  window.pesangonRefresh=function(){
    if(!selNik)return;
    applyPhkToKaryawan(selNik);
    renderDetail();
  };
  window.pesangonTglChange=function(){
    var k=karyawan.find(function(x){return x.nik===selNik;});if(!k)return;
    var e=document.getElementById('psg-tgl');
    var v=e&&e.value?e.value.trim():'';
    if(v)k.tgl_berhenti=v;else delete k.tgl_berhenti;
    pesangonRefresh();renderKar();
  };
  window.pesangonSimpan=function(){
    if(!selNik)return;
    applyPhkToKaryawan(selNik);
    var k=karyawan.find(function(x){return x.nik===selNik;});
    if(!k)return;
    if(k.tgl_berhenti&&!k.phk||!k.phk.alasan){toast('Pilih alasan PHK sebelum menyimpan.');return;}
    try{if(typeof syncProrataDariResign==='function')syncProrataDariResign(k);}catch(e){if(typeof sigajiCatchWarn==='function')sigajiCatchWarn('js/pesangon.js',e);}
    saveAll();toast('Data pesangon disimpan');renderPesangon();renderKar();
    if(typeof renderPenggajian==='function')renderPenggajian();
    if(typeof renderAbsensi==='function')renderAbsensi();
  };
})();
