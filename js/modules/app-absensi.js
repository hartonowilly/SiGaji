/* SiGaji — absensi, cuti, lembur, hari libur */
// ── ABSENSI ──────────────────────────────────────
/** Daftar tanggal ISO (YYYY-MM-DD) dari p.start s.d. p.end untuk grid kalender */
function absensiDaysFromPeriode(p){
  if(!p||!p.start||!p.end)return[];
  var days=[];
  var cur=new Date(String(p.start).trim()+'T12:00:00');
  var end=new Date(String(p.end).trim()+'T12:00:00');
  if(isNaN(cur.getTime())||isNaN(end.getTime()))return[];
  while(cur<=end){
    var y=cur.getFullYear();
    var m=cur.getMonth()+1;
    var da=cur.getDate();
    var dt=y+'-'+String(m).padStart(2,'0')+'-'+String(da).padStart(2,'0');
    days.push({date:dt,dow:cur.getDay(),d:da,m:m});
    cur.setDate(cur.getDate()+1);
  }
  return days;
}
function populateAbsensiPeriodeSelect(){
  var sel=document.getElementById('ab-periode-sel');
  if(!sel)return;
  var prev=sel.value;
  var sorted=(periodes||[]).slice().sort(function(a,b){return new Date(a.start||0).getTime()-new Date(b.start||0).getTime();});
  sel.innerHTML=sorted.map(function(p){
    var label=(p.nama||'')+' · '+fmtDate(p.start)+' – '+fmtDate(p.end);
    return '<option value="'+p.id+'">'+escapeHtml(label)+'</option>';
  }).join('');
  if(prev&&sorted.some(function(p){return String(p.id)===String(prev);}))sel.value=prev;
  else{
    var aktif=PA();
    if(aktif&&sorted.some(function(p){return p.id===aktif.id;}))sel.value=String(aktif.id);
    else if(sorted.length)sel.value=String(sorted[sorted.length-1].id);
  }
}
async function absensiPrefetchMobileLogs(dateFrom,dateTo){
  if(typeof sigajiIsCloudConfigured!=='function'||!sigajiIsCloudConfigured())return;
  if(typeof sigajiMobileFetch!=='function')return;
  window._mobLogByNikDate=window._mobLogByNikDate||{};
  var cur=new Date(String(dateFrom).trim()+'T12:00:00');
  var end=new Date(String(dateTo).trim()+'T12:00:00');
  if(isNaN(cur.getTime())||isNaN(end.getTime()))return;
  while(cur<=end){
    var iso=cur.toISOString().substring(0,10);
    try{
      var j=await sigajiMobileFetch('mobile-attendance?work_date='+encodeURIComponent(iso),{method:'GET'});
      if(j&&j.ok)(j.items||[]).forEach(function(row){
        if(!row||!row.nik||row.event_type!=='check_in')return;
        if(row.validation_status!=='ok'&&row.validation_status!=='pending_review')return;
        var key=row.nik+'|'+iso;
        var t=row.created_at?String(row.created_at).substring(11,16):'';
        if(t)window._mobLogByNikDate[key]=mobFmtTimeIso?mobFmtTimeIso(row.created_at):t;
      });
    }catch(e){sigajiCatchWarn("js/modules/app-absensi.js",e);}
    cur.setDate(cur.getDate()+1);
  }
}
function absensiMobileTip(nik,date){
  var m=window._mobLogByNikDate||{};
  var t=m[nik+'|'+date];
  return t?' title="Check-in mobile: '+t+' WIB"':'';
}
function abMonthLabel(ym){
  if(!ym)return '-';
  var p=ym.split('-');
  var bln=['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  return (bln[parseInt(p[1],10)]||p[1])+' '+p[0];
}
function abSetViewMonth(ym){
  window.__sigajiAbMonth=ym||'';
  renderAbsensi();
}
function abShiftViewMonth(delta){
  var keys=window.__sigajiAbMonthKeys||[];
  if(!keys.length)return;
  var cur=window.__sigajiAbMonth||keys[0];
  var i=keys.indexOf(cur);
  if(i<0)i=0;
  i=Math.max(0,Math.min(keys.length-1,i+(delta||0)));
  abSetViewMonth(keys[i]);
}
function renderAbsensiDanCuti(){
  if(typeof renderAbsensi==='function')renderAbsensi();
  if(typeof renderCutiRekap==='function')renderCutiRekap();
}
function abSetCari(q){
  window.__sigajiAbCari=String(q==null?'':q);
  if(typeof renderAbsensiBody==='function')renderAbsensiBody();
}
function abBukaKartu(nik){
  var n=String(nik||'');
  window.__sigajiAbOpenNik=window.__sigajiAbOpenNik===n?'':n;
  if(typeof renderAbsensiBody==='function')renderAbsensiBody();
}
function abKarCocokCari(k,q){
  if(!q)return true;
  var s=(String(k.nama||'')+' '+String(k.nik||'')+' '+String(k.jabatan||'')).toLowerCase();
  return s.indexOf(q) >= 0;
}
function renderAbsensi(){
  if(typeof sigajiWithSkeleton==='function'){
    return sigajiWithSkeleton('ab-grid-wrap',12,renderAbsensiBody);
  }
  renderAbsensiBody();
}
function renderAbsensiBody(){
  var infoEl=document.getElementById('ab-kal-periode-info');
  function hideKalBanner(){if(infoEl){infoEl.style.display='none';infoEl.textContent='';}}
  populateAbsensiPeriodeSelect();
  var pid=document.getElementById('ab-periode-sel')&&document.getElementById('ab-periode-sel').value;
  var pAbs=periodes.find(function(x){return String(x.id)===String(pid);})||PA();
  if(!karyawan.length){
    hideKalBanner();
    document.getElementById('ab-grid-wrap').innerHTML=typeof sigajiEmptyState==='function'?sigajiEmptyState({icon:'&#128101;',title:'Belum ada karyawan',desc:'Import Excel atau tambah manual di Master Karyawan untuk mulai mengisi absensi.',btnLabel:'Tambah karyawan',btnAction:'showPg',btnActionArg:'karyawan'}):'<div class="text-center text-subtle p-empty-pad">Belum ada karyawan.</div>';
    document.getElementById('ab-rekap-wrap').innerHTML='';
    return;
  }
  if(!pAbs||!pAbs.start||!pAbs.end){
    hideKalBanner();
    document.getElementById('ab-grid-wrap').innerHTML=typeof sigajiEmptyState==='function'?sigajiEmptyState({icon:'&#128197;',title:'Periode gaji belum lengkap',desc:'Atur tanggal mulai dan akhir di Master → Periode Gaji.',btnLabel:'Atur periode',btnAction:'showPg',btnActionArg:'master'}):'<div class="text-center text-subtle p-empty-pad">Belum ada periode gaji dengan tanggal mulai/akhir. Atur di Master → Periode Gaji.</div>';
    document.getElementById('ab-rekap-wrap').innerHTML='';
    return;
  }
  const ST_LBL={hadir:'H',cuti:'C',izin:'I',sakit:'S',setengah_sakit:'1/2S',setengah_ijin:'1/2I',alpha:'A',libur:'L',libnas:'LN',resign:'R'};
  const ST_BG={hadir:'var(--ab-hadir-bg)',cuti:'var(--ab-cuti-bg)',izin:'var(--ab-izin-bg)',sakit:'var(--ab-sakit-bg)',setengah_sakit:'var(--ab-half-sakit-bg)',setengah_ijin:'var(--ab-half-ijin-bg)',alpha:'var(--ab-alpha-bg)',libur:'var(--ab-libur-bg)',libnas:'var(--ab-libnas-bg)',resign:'var(--ab-resign-bg)'};
  const ST_TX={hadir:'var(--ab-hadir-fg)',cuti:'var(--ab-cuti-fg)',izin:'var(--ab-izin-fg)',sakit:'var(--ab-sakit-fg)',setengah_sakit:'var(--ab-half-sakit-fg)',setengah_ijin:'var(--ab-half-ijin-fg)',alpha:'var(--ab-alpha-fg)',libur:'var(--ab-libur-fg)',libnas:'var(--ab-libnas-fg)',resign:'var(--ab-resign-fg)'};
  const bulanSingkat=['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  const daysAll=absensiDaysFromPeriode(pAbs);
  if(!daysAll.length){
    hideKalBanner();
    document.getElementById('ab-grid-wrap').innerHTML='<div class="text-center text-subtle p-empty-pad">Rentang periode tidak valid.</div>';
    document.getElementById('ab-rekap-wrap').innerHTML='';
    return;
  }
  var monthMap={};
  daysAll.forEach(function(x){monthMap[x.date.substring(0,7)]=x.m;});
  var monthKeys=Object.keys(monthMap).sort();
  window.__sigajiAbMonthKeys=monthKeys;
  if(!window.__sigajiAbMonth||monthKeys.indexOf(window.__sigajiAbMonth)<0)
    window.__sigajiAbMonth=monthKeys[0]||'';
  var days=daysAll.filter(function(x){return x.date.substring(0,7)===window.__sigajiAbMonth;});
  var mi=monthKeys.indexOf(window.__sigajiAbMonth);
  var monthNav='<div class="ab-month-nav">'
    +'<button type="button" class="btn btn-xs btn-out"'+sigajiDataAction('ab-shift-month',{delta:-1})+(mi<=0?' disabled':'')+'>&#9664;</button>'
    +'<span class="ab-month-lbl">'+abMonthLabel(window.__sigajiAbMonth)+'</span>'
    +'<button type="button" class="btn btn-xs btn-out"'+sigajiDataAction('ab-shift-month',{delta:1})+(mi>=monthKeys.length-1?' disabled':'')+'>&#9654;</button>'
    +'<select class="toolbar-select ab-month-sel" data-sigaji-action="call-value" data-fn="abSetViewMonth">'
    +monthKeys.map(function(k){return'<option value="'+k+'" '+(k===window.__sigajiAbMonth?'selected':'')+'>'+abMonthLabel(k)+'</option>';}).join('')
    +'</select></div>';
  var hdrSub='Kalender absensi — '+pAbs.nama+' · '+fmtDate(pAbs.start)+' – '+fmtDate(pAbs.end)+' · '+daysAll.length+' hari (tampil: '+days.length+' hari)';
  if(infoEl){
    if(typeof sigajiShowEl==='function')sigajiShowEl(infoEl);
    else infoEl.style.display='block';
    infoEl.textContent=hdrSub;
  }
  var adaSelTerkunci=days.some(function(x){return !(typeof canEditAbsensiPadaTanggalIso==='function'?canEditAbsensiPadaTanggalIso(x.date):canEditDataPadaTanggalIso(x.date));});
  var roBanner=adaSelTerkunci?'<div class="info-box info-amber font-11 mb-lg">Sebagian tanggal di kalender termasuk <strong>periode gaji yang snapshot-nya terkunci</strong>. Anda hanya dapat melihat (tidak mengubah absensi hari itu). Hubungi <strong>Admin</strong> untuk koreksi atau buka kunci di Master → Periode.</div>':'';
  var listKar=typeof karyawanListPeriode==='function'?karyawanListPeriode(pAbs):sortKaryawanByNik(karyawan||[]);
  listKar.forEach(function(k){if(!absensi[k.nik])absensi[k.nik]={};});
  var hpNav=typeof sigajiIsMobileNav==='function'&&sigajiIsMobileNav();
  var prevMY='';
  var html=hpNav?'':'<table class="font-11 w-full sigaji-table ab-grid-table"><thead><tr class="ab-grid-head">'
    +'<th class="text-center ab-grid-head-sticky ab-sticky-no">No</th>'
    +'<th class="text-left ab-grid-head-sticky ab-sticky-name">Nama</th>'
    +'<th class="text-left font-11 ab-grid-head-sticky ab-sticky-jab">Jabatan</th>';
  if(!hpNav){
  days.forEach(function(x){
    var dowN=['Min','Sen','Sel','Rab','Kam','Jum','Sab'][x.dow];
    var myKey=x.date.substring(0,7);
    var tglParts=x.date.split('-');
    var showMon=myKey!==prevMY;
    prevMY=myKey;
    var thCls='ab-day-th '+(isHL(x.date)?'is-libnas':isHariLiburKerja(x.dow)?'is-libur':'is-normal');
    var dd=parseInt(tglParts[2],10);
    html+='<th class="'+thCls+'"><div class="font-9">'+dowN+'</div><div class="font-12 fw-700">'+dd+'</div>'
      +(showMon?'<div class="ab-day-mon-lbl">'+bulanSingkat[x.m]+'</div>':'')+'</th>';
  });
  html+='<th class="text-center ab-grid-sum-head ab-day-th">H</th><th class="text-center ab-grid-sum-head ab-day-th">C</th><th class="text-center ab-grid-sum-head ab-day-th">S</th><th class="text-center ab-grid-sum-head ab-day-th">I</th><th class="text-center ab-grid-sum-head ab-day-th">A</th></tr></thead><tbody>';
  }
  var cariQ=String(window.__sigajiAbCari||'').trim().toLowerCase();
  var openNik=String(window.__sigajiAbOpenNik||'');
  var cariEl=document.getElementById('ab-mobile-cari');
  if(cariEl&&document.activeElement!==cariEl)cariEl.value=window.__sigajiAbCari||'';
  var mobileCards='';
  var nKartu=0;
  listKar.forEach(function(k,ki){
    var rowCls=ki%2===0?'ab-row-even':'ab-row-odd';
    var tStop=typeof toIsoDate==='function'?toIsoDate(k.tgl_berhenti):String(k.tgl_berhenti||'').trim();
    if(!hpNav)html+='<tr class="'+rowCls+'" data-nik="'+escapeAttr(k.nik)+'"><td class="text-center fw-800 text-subtle ab-sticky-no">'+(ki+1)+'</td><td class="fw-700 ab-sticky-name"><div class="fl items-start gap-xs"><div class="ab-kar-avatar">'+ini(k.nama)+'</div><div class="flex-1 min-w-0"><div class="font-12 fw-700 ab-kar-name">'+escapeHtml(k.nama)+'</div><div class="font-10 text-subtle ab-kar-nik">'+escapeHtml(k.nik)+(tStop?' · resign '+fmtDate(tStop):'')+'</div></div></div></td><td class="font-11 text-muted ab-sticky-jab">'+escapeHtml(k.jabatan||'')+'</td>';
    var cH=0,cC=0,cS=0,cI=0,cA=0;
    days.forEach(function(x){
      var isLN=isHL(x.date);
      var isLK=isHariLiburKerja(x.dow);
      var isRes=!!(tStop&&x.date>=tStop);
      var st=isRes?'resign':(absensi[k.nik][x.date]||(isLN?'libnas':isLK?'libur':'hadir'));
      var lbl=ST_LBL[st]||'-';var cc=!isLK&&!isLN&&!isRes;
      if(st==='hadir')cH++;
      else if(st==='cuti')cC++;
      else if(st==='sakit')cS++;
      else if(st==='setengah_sakit'){cS+=.5;cH+=.5;}
      else if(st==='izin')cI++;
      else if(st==='setengah_ijin'){cI+=.5;cH+=.5;}
      else if(st==='alpha')cA++;
      var canCell=cc&&(typeof canEditAbsensiPadaTanggalIso==='function'?canEditAbsensiPadaTanggalIso(x.date):canEditDataPadaTanggalIso(x.date));
      if(!hpNav){
      var mobTip=(st==='hadir'||st==='libur'||st==='libnas')?absensiMobileTip(k.nik,x.date):'';
      var cellCls='ab-cell ab-st-'+(st||'libur')+(canCell?' is-clickable':'')+(cc&&!canCell?' is-readonly':'')+(isRes?' is-resign':'');
      html+='<td class="'+cellCls+'" '+(canCell?sigajiDataAction('toggle-ab',{nik:k.nik,date:x.date}):(isRes||cc)?'title="'+(isRes?('Sudah resign sejak '+fmtDate(tStop)):'Periode terkunci — hubungi Admin')+'"':'')+mobTip+'>'+lbl+'</td>';
      }
    });
    var fmtHr=typeof fmtHariAbsen==='function'?fmtHariAbsen:function(n,z){return n||(z===false?'0':'');};
    if(!hpNav)html+='<td class="text-center fw-800 ct-success num ab-total-h">'+fmtHr(cH)+'</td><td class="text-center fw-800 ct-purple num ab-total-c">'+fmtHr(cC)+'</td><td class="text-center fw-800 ct-warn num ab-total-s">'+fmtHr(cS)+'</td><td class="text-center fw-800 ct-brand num ab-total-i">'+fmtHr(cI)+'</td><td class="text-center fw-800 ct-danger num ab-total-a">'+fmtHr(cA)+'</td></tr>';
    if(!abKarCocokCari(k,cariQ))return;
    nKartu++;
    var perluCek=cA>0||cS>0||cI>0;
    var isOpen=openNik===String(k.nik);
    mobileCards+='<div class="ab-mobile-card'+(isOpen?' is-open':'')+(perluCek?' is-alert':'')+'">'
      +'<div class="ab-mobile-card-head">'
      +'<div class="ab-kar-avatar">'+ini(k.nama)+'</div>'
      +'<div class="ab-mobile-card-meta"><h4>'+escapeHtml(k.nama)+'</h4>'
      +'<div class="font-10 text-subtle">'+escapeHtml(k.nik)+' · '+(k.jabatan||'-')+(tStop?' · resign '+fmtDate(tStop):'')+'</div></div>'
      +'<button type="button" class="btn btn-xs '+(isOpen?'btn-out':'btn-p')+'"'+sigajiDataAction('invoke',{fn:'abBukaKartu',arg:k.nik})+'>'+(isOpen?'Tutup':'Isi')+'</button></div>'
      +'<div class="ab-mobile-stats">'
      +'<span class="ab-mobile-stat is-hadir">H '+fmtHr(cH,false)+'</span>'
      +'<span class="ab-mobile-stat is-cuti">C '+fmtHr(cC,false)+'</span>'
      +'<span class="ab-mobile-stat is-warn">S '+fmtHr(cS,false)+'</span>'
      +'<span class="ab-mobile-stat is-brand">I '+fmtHr(cI,false)+'</span>'
      +'<span class="ab-mobile-stat is-danger">A '+fmtHr(cA,false)+'</span>'
      +(perluCek?'<span class="ab-mobile-stat is-alert-lbl">Perlu cek</span>':'')
      +'</div>';
    if(isOpen){
      mobileCards+='<div class="ab-mobile-week" role="grid" aria-label="Kalender '+escapeHtml(k.nama)+'">'
        +'<span class="ab-mobile-week-dow">Min</span><span class="ab-mobile-week-dow">Sen</span><span class="ab-mobile-week-dow">Sel</span><span class="ab-mobile-week-dow">Rab</span><span class="ab-mobile-week-dow">Kam</span><span class="ab-mobile-week-dow">Jum</span><span class="ab-mobile-week-dow">Sab</span>';
      var pad=days.length&&days[0].dow!=null?days[0].dow:0;
      var pi;
      for(pi=0;pi<pad;pi++)mobileCards+='<span class="ab-mobile-week-pad"></span>';
      days.forEach(function(x){
        var isLN2=isHL(x.date);
        var isLK2=isHariLiburKerja(x.dow);
        var isRes2=!!(tStop&&x.date>=tStop);
        var st2=isRes2?'resign':(absensi[k.nik][x.date]||(isLN2?'libnas':isLK2?'libur':'hadir'));
        var lbl2=ST_LBL[st2]||'-';
        var cc2=!isLK2&&!isLN2&&!isRes2;
        var canCell2=cc2&&(typeof canEditAbsensiPadaTanggalIso==='function'?canEditAbsensiPadaTanggalIso(x.date):canEditDataPadaTanggalIso(x.date));
        var dd2=parseInt(x.date.split('-')[2],10);
        var cellCls2='ab-cell ab-mobile-day ab-st-'+(st2||'libur')+(canCell2?' is-clickable':'')+(cc2&&!canCell2?' is-readonly':'')+(isRes2?' is-resign':'');
        mobileCards+='<div class="ab-mobile-day-item">'
          +'<div class="ab-mobile-day-lbl">'+dd2+'</div>'
          +(canCell2
            ?'<button type="button" class="'+cellCls2+'"'+sigajiDataAction('ab-open-status',{nik:k.nik,date:x.date})+'>'+lbl2+'</button>'
            :'<span class="'+cellCls2+' ab-mobile-day-static"'+(isRes2?' title="Sudah resign sejak '+fmtDate(tStop)+'"':'')+'>'+lbl2+'</span>')
          +'</div>';
      });
      mobileCards+='</div>'
        +'<div class="ab-mobile-fill fl gap1 flex-wrap">'
        +'<button type="button" class="btn btn-xs btn-out"'+sigajiDataAction('invoke',{fn:'abIsiSemuaHadir',arg:k.nik})+'>Semua hadir</button>'
        +'<button type="button" class="btn btn-xs btn-out"'+sigajiDataAction('invoke',{fn:'abIsiSepertiKemarin',arg:k.nik})+'>Sama seperti kemarin</button>'
        +'</div>'
        +'<p class="ab-mobile-tap-hint">Ketuk tanggal, pilih status. Sama seperti kemarin hanya mengisi tanggal yang diketuk, dari hari kerja sebelumnya.</p>';
    }
    mobileCards+='</div>';
  });
  if(!nKartu){
    mobileCards+='<div class="u-muted-12 p-inset-xs">Tidak ada nama yang cocok.</div>';
  }
  if(!hpNav)html+='</tbody></table>';
  var h=roBanner+monthNav
    +(hpNav?'':'<div class="table-wrap ab-grid-desktop">'+html+'</div>')
    +'<div class="ab-grid-mobile">'+mobileCards+'</div>';
  document.getElementById('ab-grid-wrap').innerHTML=h;
  var hkP=hariKerjaRange(pAbs.start,pAbs.end);
  var cbB=0;
  if(masterCuti.cbPotong){
    hariLibur.forEach(function(l){
      if(l.tipe==='cuti-bersama'&&l.tgl>=pAbs.start&&l.tgl<=pAbs.end&&String(l.tgl)<cutiBersamaTidakPotongSejak()&&!isHariLiburKerja(new Date(l.tgl+'T12:00:00').getDay()))cbB++;
    });
  }
  h='<div class="card fl gap2 flex-wrap items-center"><span class="font-11 fw-700 text-muted">'+escapeHtml(pAbs.nama)+':</span><span class="ab-stat-pill is-hadir">Hari Kerja (dalam rentang): '+String(hkP)+'</span>'+(cbB>0?'<span class="ab-stat-pill is-cuti">Cuti Bersama (dalam rentang): '+String(cbB)+' hari</span>':'')+'<span class="font-10 text-subtle ml-auto">Pola: Senin-'+((perusahaan.hariKerja||6)===6?'Sabtu':'Jumat')+' · hover H = jam check-in mobile</span></div>';
  document.getElementById('ab-rekap-wrap').innerHTML=h;
  absensiPrefetchMobileLogs(pAbs.start,pAbs.end);
}
function toggleAb(nik,date,el){
  if(!(typeof canEditAbsensiPadaTanggalIso==='function'?canEditAbsensiPadaTanggalIso(date):canEditDataPadaTanggalIso(date))){toast('Tanggal ini di periode yang snapshot-nya terkunci. Hanya Admin yang dapat mengubah absensi.');return;}
  var kar=(karyawan||[]).find(function(x){return x&&x.nik===nik;});
  var tStop=typeof toIsoDate==='function'?toIsoDate(kar&&kar.tgl_berhenti):String((kar&&kar.tgl_berhenti)||'').trim();
  if(tStop&&date>=tStop){
    toast('Sudah resign sejak '+fmtDate(tStop)+' — absensi tidak diubah. Ubah tgl. berhenti di profil jika perlu.');
    return;
  }
  if(!absensi[nik])absensi[nik]={};
  const S=['hadir','cuti','izin','sakit','setengah_sakit','setengah_ijin','alpha'];
  const SL={hadir:'H',cuti:'C',izin:'I',sakit:'S',setengah_sakit:'1/2S',setengah_ijin:'1/2I',alpha:'A'};
  const cur=absensi[nik][date]||'hadir';
  if(cur==='resign'){toast('Status resign — ubah lewat tgl. berhenti di profil karyawan');return;}
  const next=S[(S.indexOf(cur)+1)%S.length];
  absensi[nik][date]=next;el.textContent=SL[next];
  var extra=el.classList.contains('ab-mobile-day')?' ab-mobile-day':'';
  if(el.classList.contains('ab-mobile-day-static'))extra+=' ab-mobile-day-static';
  el.className='ab-cell'+extra+' ab-st-'+next+(el.classList.contains('is-readonly')?' is-readonly':' is-clickable');
  if(typeof logPayrollAudit==='function'){
    logPayrollAudit(nik,'Ubah Absensi',date+' '+(SL[cur]||cur)+' → '+(SL[next]||next));
  }
  if(typeof sigajiCatatAbsensiBerubah==='function')sigajiCatatAbsensiBerubah(nik,date);
  saveAll({delta:true});
}
var AB_ST_OPT=[
  {id:'hadir',lbl:'H',nama:'Hadir'},
  {id:'cuti',lbl:'C',nama:'Cuti'},
  {id:'izin',lbl:'I',nama:'Izin'},
  {id:'sakit',lbl:'S',nama:'Sakit'},
  {id:'setengah_sakit',lbl:'½S',nama:'½ Sakit'},
  {id:'setengah_ijin',lbl:'½I',nama:'½ Izin'},
  {id:'alpha',lbl:'A',nama:'Alpha'}
];
var AB_ST_LBL={hadir:'H',cuti:'C',izin:'I',sakit:'S',setengah_sakit:'1/2S',setengah_ijin:'1/2I',alpha:'A'};
function abSisaCutiNik(nik,iso){
  var k=(karyawan||[]).find(function(x){return x&&x.nik===nik;});
  if(!k)return 0;
  var yr=parseInt(String(iso||'').slice(0,4),10)||new Date().getFullYear();
  var kuota=typeof kuotaCutiKaryawan==='function'?kuotaCutiKaryawan(k,yr):(typeof masterCuti!=='undefined'&&masterCuti.kuota)||12;
  var manual=typeof cutiManualTrackingYear==='function'?cutiManualTrackingYear(nik,yr):0;
  var cb=typeof countCutiBersamaTrackingYear==='function'?countCutiBersamaTrackingYear(yr,nik):0;
  return kuota-manual-cb;
}
function abBolehUbahTanggal(nik,date){
  if(!(typeof canEditAbsensiPadaTanggalIso==='function'?canEditAbsensiPadaTanggalIso(date):canEditDataPadaTanggalIso(date))){
    toast('Tanggal ini di periode yang snapshot-nya terkunci. Hanya Admin yang dapat mengubah absensi.');
    return false;
  }
  var kar=(karyawan||[]).find(function(x){return x&&x.nik===nik;});
  var tStop=typeof toIsoDate==='function'?toIsoDate(kar&&kar.tgl_berhenti):String((kar&&kar.tgl_berhenti)||'').trim();
  if(tStop&&date>=tStop){
    toast('Sudah resign sejak '+fmtDate(tStop)+' — absensi tidak diubah. Ubah tgl. berhenti di profil jika perlu.');
    return false;
  }
  return true;
}
function abCloseStatusSheet(){
  var m=document.getElementById('ab-status-sheet');
  if(!m){
    if(document.body&&!document.getElementById('ab-confirm-sheet'))document.body.style.overflow='';
    return;
  }
  if(typeof sigajiHistBackIf==='function'&&sigajiHistBackIf('absen-sheet'))return;
  m.remove();
  if(document.body&&!document.getElementById('ab-confirm-sheet'))document.body.style.overflow='';
}
function abBukaStatusSheet(nik,date){
  if(!abBolehUbahTanggal(nik,date))return;
  window.__sigajiAbTapDate=date;
  var old=document.getElementById('ab-status-sheet');
  if(old)old.remove();
  if(!absensi[nik])absensi[nik]={};
  var cur=absensi[nik][date]||'hadir';
  var nama='';
  var kar=(karyawan||[]).find(function(x){return x&&x.nik===nik;});
  if(kar)nama=kar.nama||nik;
  var wrap=document.createElement('div');
  wrap.id='ab-status-sheet';
  wrap.className='mbd show ab-status-sheet-bd';
  var btns=AB_ST_OPT.map(function(o){
    var on=o.id===cur?' is-on':'';
    return '<button type="button" class="ab-status-pick ab-st-'+o.id+on+'"'+sigajiDataAction('ab-set-status',{nik:nik,date:date,tipe:o.id})+'>'
      +'<span class="ab-status-pick-lbl">'+o.lbl+'</span><span class="ab-status-pick-nama">'+o.nama+'</span></button>';
  }).join('');
  var html='<div class="modal ab-status-sheet" role="dialog" aria-label="Pilih status absensi">'
    +'<div class="modal-head"><strong>'+escapeHtml(nama)+'</strong>'
    +'<div class="u-muted-11">'+escapeHtml(fmtDate(date))+'</div></div>'
    +'<div class="ab-status-picks">'+btns+'</div>'
    +'<div class="mfoot fl gap1 flex-wrap">'
    +'<button type="button" class="btn btn-sm btn-out"'+sigajiDataAction('ab-copy-kemarin',{nik:nik,date:date})+'>Sama seperti kemarin</button>'
    +'<button type="button" class="btn btn-sm btn-out" data-sigaji-action="invoke" data-fn="abCloseStatusSheet">Batal</button></div></div>';
  wrap.innerHTML=html;
  document.body.appendChild(wrap);
  document.body.style.overflow='hidden';
  wrap.addEventListener('click',function(ev){if(ev.target===wrap)abCloseStatusSheet();});
  if(typeof sigajiHistPush==='function')sigajiHistPush({sigaji:'absen-sheet'});
}
function abSetStatus(nik,date,next,opts){
  opts=opts||{};
  if(!abBolehUbahTanggal(nik,date))return false;
  if(!absensi[nik])absensi[nik]={};
  var cur=absensi[nik][date]||'hadir';
  if(cur==='resign'){toast('Status resign — ubah lewat tgl. berhenti di profil karyawan');return false;}
  var ok=false;
  AB_ST_OPT.forEach(function(o){if(o.id===next)ok=true;});
  if(!ok)return false;
  if(next==='cuti'&&cur!=='cuti'&&abSisaCutiNik(nik,date)<=0){
    if(!confirm('Sisa cuti 0 — tetap catat sebagai cuti (akan dipotong)?'))return false;
  }
  if(cur===next)return true;
  absensi[nik][date]=next;
  if(!opts.skipAudit&&typeof logPayrollAudit==='function'){
    logPayrollAudit(nik,'Ubah Absensi',date+' '+(AB_ST_LBL[cur]||cur)+' → '+(AB_ST_LBL[next]||next));
  }
  if(!opts.skipSave){
    if(typeof sigajiCatatAbsensiBerubah==='function')sigajiCatatAbsensiBerubah(nik,date);
    saveAll({delta:true});
  }
  return true;
}
function abPilihStatus(nik,date,tipe){
  var ok=abSetStatus(nik,date,tipe,{});
  abCloseStatusSheet();
  if(ok&&typeof renderAbsensiBody==='function')renderAbsensiBody();
}
function abHariIsiKartu(nik){
  var pid=document.getElementById('ab-periode-sel')&&document.getElementById('ab-periode-sel').value;
  var pAbs=(typeof periodes!=='undefined'&&periodes.find(function(x){return String(x.id)===String(pid);}))||(typeof PA==='function'?PA():null);
  if(!pAbs)return [];
  var daysAll=typeof absensiDaysFromPeriode==='function'?absensiDaysFromPeriode(pAbs):[];
  var ym=window.__sigajiAbMonth||'';
  var days=daysAll.filter(function(x){return x.date.substring(0,7)===ym;});
  var kar=(karyawan||[]).find(function(x){return x&&x.nik===nik;});
  var tStop=typeof toIsoDate==='function'?toIsoDate(kar&&kar.tgl_berhenti):String((kar&&kar.tgl_berhenti)||'').trim();
  return days.filter(function(x){
    if(tStop&&x.date>=tStop)return false;
    if(typeof isHL==='function'&&isHL(x.date))return false;
    if(typeof isHariLiburKerja==='function'&&isHariLiburKerja(x.dow))return false;
    return typeof canEditAbsensiPadaTanggalIso==='function'?canEditAbsensiPadaTanggalIso(x.date):true;
  });
}
function abNamaStatus(st){
  var i;
  for(i=0;i<AB_ST_OPT.length;i++){
    if(AB_ST_OPT[i].id===st)return AB_ST_OPT[i].nama;
  }
  return st||'Hadir';
}
function abStatusTersimpan(nik,date){
  if(!absensi[nik])return '';
  var st=absensi[nik][date];
  if(!st||st==='resign')return '';
  return st;
}
function abCloseConfirmSheet(){
  var m=document.getElementById('ab-confirm-sheet');
  if(!m){
    window.__sigajiAbConfirmOk=null;
    if(document.body&&!document.getElementById('ab-status-sheet'))document.body.style.overflow='';
    return;
  }
  if(typeof sigajiHistBackIf==='function'&&sigajiHistBackIf('absen-sheet'))return;
  m.remove();
  window.__sigajiAbConfirmOk=null;
  if(document.body&&!document.getElementById('ab-status-sheet'))document.body.style.overflow='';
}
function abConfirmSheet(pesan,onOk){
  var old=document.getElementById('ab-confirm-sheet');
  if(old)old.remove();
  window.__sigajiAbConfirmOk=onOk;
  var wrap=document.createElement('div');
  wrap.id='ab-confirm-sheet';
  wrap.className='mbd show ab-status-sheet-bd';
  var html='<div class="modal ab-status-sheet" role="dialog" aria-label="Konfirmasi">'
    +'<div class="modal-head"><strong>Konfirmasi</strong></div>'
    +'<p class="ab-confirm-msg">'+escapeHtml(pesan)+'</p>'
    +'<div class="mfoot fl gap1">'
    +'<button type="button" class="btn btn-sm btn-out" data-sigaji-action="invoke" data-fn="abCloseConfirmSheet">Batal</button>'
    +'<button type="button" class="btn btn-sm btn-p" data-sigaji-action="invoke" data-fn="abConfirmSheetOk">Ya</button>'
    +'</div></div>';
  wrap.innerHTML=html;
  document.body.appendChild(wrap);
  document.body.style.overflow='hidden';
  wrap.addEventListener('click',function(ev){if(ev.target===wrap)abCloseConfirmSheet();});
  if(typeof sigajiHistPush==='function')sigajiHistPush({sigaji:'absen-sheet'});
}
function abConfirmSheetOk(){
  var fn=window.__sigajiAbConfirmOk;
  var m=document.getElementById('ab-confirm-sheet');
  if(m)m.remove();
  window.__sigajiAbConfirmOk=null;
  if(document.body&&!document.getElementById('ab-status-sheet'))document.body.style.overflow='';
  if(typeof sigajiHistBackIf==='function')sigajiHistBackIf('absen-sheet');
  if(typeof fn==='function')fn();
}
function abIsiSemuaHadir(nik){
  var hari=abHariIsiKartu(nik);
  if(!hari.length){toast('Tidak ada tanggal kerja yang bisa diisi');return;}
  if(!absensi[nik])absensi[nik]={};
  var kosong=[];
  var nLain=0;
  hari.forEach(function(x){
    var st=abStatusTersimpan(nik,x.date);
    if(st&&st!=='hadir')nLain++;
    else if(!st)kosong.push(x);
  });
  if(!kosong.length){
    toast(nLain?String(nLain)+' tanggal sudah berisi status lain, tidak diubah.':'Semua tanggal kerja sudah Hadir.');
    return;
  }
  var msg='Isi '+String(kosong.length)+' tanggal kosong jadi Hadir?';
  if(nLain)msg+=' '+String(nLain)+' tanggal sudah berisi status lain, tidak diubah.';
  abConfirmSheet(msg,function(){
    var n=0;
    kosong.forEach(function(x){
      if(!abBolehUbahTanggal(nik,x.date))return;
      absensi[nik][x.date]='hadir';
      if(typeof sigajiCatatAbsensiBerubah==='function')sigajiCatatAbsensiBerubah(nik,x.date);
      n++;
    });
    if(!n){toast('Tidak ada tanggal yang diubah');return;}
    var audit='Semua hadir '+String(n)+' hari kosong';
    if(nLain)audit+='; '+String(nLain)+' sudah terisi tidak diubah';
    if(typeof logPayrollAudit==='function')logPayrollAudit(nik,'Ubah Absensi',audit);
    saveAll({delta:true});
    if(typeof renderAbsensiBody==='function')renderAbsensiBody();
    toast(nLain?('Hadir: '+n+' hari. '+nLain+' tanggal sudah berisi status lain, tidak diubah.'):('Hadir: '+n+' hari'));
  });
}
function abIsoKemarin(iso){
  var d=new Date(String(iso)+'T12:00:00');
  if(isNaN(d.getTime()))return '';
  d.setDate(d.getDate()-1);
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function abIsoHariKerjaSebelum(iso){
  var d=String(iso||'');
  var i;
  for(i=0;i<21;i++){
    d=abIsoKemarin(d);
    if(!d)return '';
    var dt=new Date(d+'T12:00:00');
    if(isNaN(dt.getTime()))return '';
    if(typeof isHL==='function'&&isHL(d))continue;
    if(typeof isHariLiburKerja==='function'&&isHariLiburKerja(dt.getDay()))continue;
    return d;
  }
  return '';
}
function abTerapSepertiKemarin(nik,date){
  if(!date||!abBolehUbahTanggal(nik,date))return;
  var src=abIsoHariKerjaSebelum(date);
  if(!src){toast('Tidak ketemu hari kerja sebelumnya');return;}
  var st=abStatusTersimpan(nik,src)||'hadir';
  var ok=abSetStatus(nik,date,st,{});
  abCloseStatusSheet();
  if(ok&&typeof renderAbsensiBody==='function')renderAbsensiBody();
  if(ok)toast((typeof fmtDate==='function'?fmtDate(date):date)+' ← '+(typeof fmtDate==='function'?fmtDate(src):src)+' ('+abNamaStatus(st)+')');
}
function abIsiSepertiKemarin(nik){
  var hari=abHariIsiKartu(nik);
  var boleh={};
  hari.forEach(function(x){boleh[x.date]=true;});
  var date=window.__sigajiAbTapDate||'';
  if(!boleh[date]){
    var today=typeof toIsoDate==='function'?toIsoDate(new Date()):'';
    date=boleh[today]?today:'';
  }
  if(!date){toast('Ketuk tanggal di kalender dulu, lalu Sama seperti kemarin.');return;}
  var src=abIsoHariKerjaSebelum(date);
  if(!src){toast('Tidak ketemu hari kerja sebelumnya');return;}
  var st=abStatusTersimpan(nik,src)||'hadir';
  var tgl=typeof fmtDate==='function'?fmtDate:function(x){return x;};
  abConfirmSheet('Isi '+tgl(date)+' sama seperti '+tgl(src)+' ('+abNamaStatus(st)+')? Tanggal lain tidak diubah.',function(){
    abTerapSepertiKemarin(nik,date);
  });
}
// ── CUTI REKAP ───────────────────────────────────
function renderCutiRekap(){
  const yr=parseInt((document.getElementById('ab-yr')&&document.getElementById('ab-yr').value)||2026);
  const el=document.getElementById('cuti-yr-lbl');if(el)el.textContent=String(yr);
  const kuotaEl=document.getElementById('cuti-kuota');if(kuotaEl)kuotaEl.value=masterCuti.kuota;
  const coEl=document.getElementById('cuti-carryover');if(coEl)coEl.value=masterCuti.carryover;
  const cbEl=document.getElementById('cuti-cb-potong');if(cbEl)cbEl.checked=masterCuti.cbPotong!==false;
  const hakEl=document.getElementById('cuti-hak-baru');if(hakEl)hakEl.value=masterCuti.hakBaru||'langsung';
  const tb=document.getElementById('tb-cuti-rekap');if(!tb)return;
  var mobCuti=document.getElementById('cuti-rekap-mobile');
  // Tracking cuti = rekap tahunan (tidak terpengaruh periode gaji). Filter: karyawan aktif / belum berhenti sebelum tahun tsb.
  const yearStart=String(yr)+'-01-01';
  var list=sortKaryawanByNik((karyawan||[]).filter(function(k){
    var t=toIsoDate(k&&k.tgl_berhenti);
    return !t||t>=yearStart;
  }));
  if(!list.length){
    tb.innerHTML='<tr><td class="text-center text-subtle" colspan="10" style="padding:1.25rem">Tidak ada karyawan aktif untuk tahun ini.</td></tr>';
    if(mobCuti)mobCuti.innerHTML='<div class="u-muted-12 p-inset-xs">Tidak ada karyawan aktif untuk tahun ini.</div>';
    return;
  }
  var rows=[];
  tb.innerHTML=list.map(function(k,idx){
    const mkLbl=typeof sigajiMasaKerjaSingkat==='function'?sigajiMasaKerjaSingkat(k):(Math.floor(masaKerjaBulan(k)/12)+' thn '+masaKerjaBulan(k)%12+' bln');const manual=cutiManualTrackingYear(k.nik,yr);const cb=countCutiBersamaTrackingYear(yr,k.nik);const total=manual+cb;
    const kuota=typeof kuotaCutiKaryawan==='function'?kuotaCutiKaryawan(k,yr):(masterCuti.kuota||12);
    const sisa=typeof sigajiSisaCutiAngka==='function'?sigajiSisaCutiAngka(k,yr,kuota,total):kuota-total;
    const sisaCatatan=(typeof sigajiTahunAdaIstirahatPanjang==='function'&&sigajiTahunAdaIstirahatPanjang(k,yr)&&total>kuota)?' title="Istirahat panjang: cuti yang sudah diambil tidak menjadi utang"':'';
    const pct=kuota>0?Math.min(100,Math.round(total/kuota*100)):0;
    const sisaCls=sisa<=0?'b-err':sisa<=3?'b-warn':'b-teal';
    const act=sigajiDataAction('cuti-detail',{nik:k.nik,yr:yr,tracking:'1'})+' title="Klik: lihat tanggal cuti '+String(yr)+'"';
    rows.push('<div class="ab-mobile-card cuti-mobile-card">'
      +'<div class="ab-mobile-card-head"><div class="ab-mobile-card-meta"><h4>'+escapeHtml(k.nama)+'</h4>'
      +'<div class="font-10 text-subtle">'+escapeHtml(k.nik)+' · '+escapeHtml(mkLbl)+'</div></div>'
      +'<button type="button" class="btn btn-xs btn-out"'+act+'>Rincian</button></div>'
      +'<div class="ab-mobile-stats">'
      +'<span class="ab-mobile-stat is-cuti">Kuota '+kuota+'</span>'
      +'<span class="ab-mobile-stat is-warn">Pakai '+total+'</span>'
      +'<span class="ab-mobile-stat '+(sisa<=0?'is-danger':sisa<=3?'is-warn':'is-hadir')+'"'+sisaCatatan+'>Sisa '+sisa+'</span>'
      +'</div></div>');
    return '<tr><td class="text-center fw-700 text-muted">'+(idx+1)+'</td><td>'+k.nik+'</td><td><div class="knl"'+sigajiDataAction('open-profile',{nik:k.nik})+'>'+k.nama+'</div></td>'
      +'<td>'+escapeHtml(mkLbl)+'</td>'
      +'<td>'+kuota+'</td><td><span class="bdg sigaji-money-click '+(manual>0?'b-warn':'b-gray')+'"'+act+'>'+manual+'</span></td>'
      +'<td><span class="bdg sigaji-money-click '+(cb>0?'b-pu':'b-gray')+'"'+act+'>'+cb+'</span></td>'
      +'<td><span class="bdg sigaji-money-click '+(total>kuota?'b-err':total>0?'b-warn':'b-gray')+'"'+act+'>'+total+'</span></td>'
      +'<td><span class="bdg sigaji-money-click '+sisaCls+'"'+act+'>'+sisa+'</span>'+(sisaCatatan?'<div class="font-10 text-muted">Tidak menjadi utang</div>':'')+'</td>'
      +'<td><div class="cuti-bar u-inline-block" style="width:120px"><div class="cuti-fill" style="width:'+pct+'%"></div></div> '+pct+'%</td></tr>';
  }).join('');
  if(mobCuti)mobCuti.innerHTML=rows.join('');
}
/**
 * Modal rincian tanggal cuti (dipanggil dari badge saldo cuti di Master Karyawan & Tracking Cuti).
 * `tracking` true = basis rekap tahunan (ikut ekor periode tahun lalu), sama seperti tabel Tracking Cuti.
 */
function detailCuti(nik,yr,tracking){
  var k=(karyawan||[]).find(function(x){return x&&x.nik===nik;});
  if(!k){toast('Karyawan tidak ditemukan');return;}
  var tahun=parseInt(yr,10)||new Date().getFullYear();
  var r=rincianCutiTahun(nik,tahun,{tracking:!!tracking});
  var kuota=typeof kuotaCutiKaryawan==='function'?kuotaCutiKaryawan(k,tahun):(masterCuti.kuota||12);
  var bawa=typeof bawaCutiTahunLalu==='function'?bawaCutiTahunLalu(k,tahun):0;
  var sisa=typeof sigajiSisaCutiAngka==='function'?sigajiSisaCutiAngka(k,tahun,kuota,r.total):kuota-r.total;
  var sisaCatatan=(typeof sigajiTahunAdaIstirahatPanjang==='function'&&sigajiTahunAdaIstirahatPanjang(k,tahun)&&r.total>kuota);
  var sisaCls=sisa<=0?'ct-danger':sisa<=3?'ct-warn':'ct-success';
  var dowN=['Min','Sen','Sel','Rab','Kam','Jum','Sab'];
  var pill=function(nilai,lbl,cls){
    return '<div class="text-center"><div class="font-22 fw-800 '+cls+'">'+String(nilai)+'</div><div class="u-muted-10">'+lbl+'</div></div>';
  };
  var h='<div class="card card-surface-purple mb-md"><div class="fl-center-wrap gap2">'
    +pill(kuota,'Kuota','ct-purple')
    +pill(r.manual,'Cuti Manual','ct-warn')
    +pill(r.cb,'Cuti Bersama','ct-purple')
    +pill(r.total,'Terpakai','ct-brand')
    +pill(sisa,'Sisa',sisaCls)
    +'</div>'+(sisaCatatan?'<div class="font-11 text-muted mt-sm">Istirahat panjang menggantikan cuti tahunan tahun ini. Cuti yang sudah diambil tidak menjadi utang dan tidak dipotong dari gaji.</div>':'')+'</div>';
  if(r.items.length){
    h+='<div class="table-wrap"><table class="sigaji-table"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th></tr></thead><tbody>';
    r.items.forEach(function(it){
      var dow=dowN[new Date(it.tgl+'T12:00:00').getDay()];
      var jenis=it.cutiBersama
        ?'<span class="bdg b-pu">Cuti Bersama</span>'
        :'<span class="bdg b-warn">Cuti</span>';
      var ket=[];
      if(it.namaLibur)ket.push(escapeHtml(it.namaLibur));
      if(it.hitung==='tidak'){
        ket.push(!it.hariKerja
          ?'tidak potong kuota (jatuh di hari libur/akhir pekan)'
          :(masterCuti&&masterCuti.cbPotong===false
            ?'tidak potong kuota (perusahaan tetap masuk kerja)'
            :(String(it.tgl)>=cutiBersamaTidakPotongSejak()
              ?'tidak potong kuota (sejak 28 Oktober 2026 cuti bersama tidak mengurangi jatah)'
              :'tidak potong kuota (perusahaan tetap masuk kerja)')));
      }else if(it.cutiBersama&&it.diAbsensi){
        ket.push('diabsen "C" juga — dihitung sekali');
      }else if(it.hitung==='manual'&&it.cutiBersama){
        ket.push('dihitung sebagai cuti manual');
      }
      if(it.tahunLalu)ket.push('dari periode gaji tahun lalu');
      h+='<tr'+(it.hitung==='tidak'?' class="text-muted"':'')+'><td class="font-mono">'+fmtDate(it.tgl)
        +' <span class="font-10 text-muted">'+dow+'</span></td><td>'+jenis+'</td>'
        +'<td class="font-11">'+(ket.length?ket.join(' · '):'&mdash;')+'</td></tr>';
    });
    h+='</tbody></table></div>';
  }else{
    h+='<div class="text-muted font-12 p-md">Belum ada cuti tercatat di '+String(tahun)+'.</div>';
  }
  if(bawa>0)h+='<div class="font-10 text-muted mt-xs">Kuota termasuk <strong>'+String(bawa)+' hari</strong> sisa tahun '+(tahun-1)+' (Carry Over).</div>';
  if(!masterCuti.cbPotong)h+='<div class="font-10 text-muted mt-xs">Setelan: perusahaan tetap masuk kerja pada hari cuti bersama. Absen C di hari itu dihitung cuti pribadi (Master &rarr; Setting Cuti).</div>';
  var tEl=document.getElementById('m-cuti-t');
  if(tEl)tEl.textContent='Saldo Cuti '+String(tahun)+' — '+(k.nama||nik);
  var cEl=document.getElementById('m-cuti-c');
  if(cEl)cEl.innerHTML=h;
  openModal('m-cuti');
}
function simpanMasterCuti(){
  masterCuti.kuota=parseInt(document.getElementById('cuti-kuota').value)||12;
  masterCuti.carryover=document.getElementById('cuti-carryover').value;
  masterCuti.cbPotong=!!(document.getElementById('cuti-cb-potong')&&document.getElementById('cuti-cb-potong').checked);
  var hakEl=document.getElementById('cuti-hak-baru');
  if(hakEl)  masterCuti.hakBaru=hakEl.value||'langsung';
  try{
    var yLalu=new Date().getFullYear()-1;
    if(typeof sigajiKunciSisaCutiTahun==='function')sigajiKunciSisaCutiTahun(yLalu);
  }catch(eSisa){sigajiCatchWarn('js/modules/app-absensi.js',eSisa);}
  saveAll();renderCutiRekap();renderKar();renderHariLibur();renderAbsensi();toast('Setting cuti disimpan');
}
// ── LEMBUR ───────────────────────────────────────
function addLemburForKar(){const sel=document.getElementById('lembur-kar-sel');const nik=sel&&sel.value;if(!nik){toast('Pilih karyawan');return;}if(!lembur[nik])lembur[nik]=[];lembur[nik].push({tanggal:'',jam:''});saveAll();renderLemburList();}
function renderLemburList(){
  const el=document.getElementById('lembur-list');if(!el)return;
  var num=0;
  var listLem=sortKaryawanByNik(karyawan||[]);
  el.innerHTML=listLem.map(function(k){
    const ld=lembur[k.nik]||[];const upj=typeof upahPerJamDariSiklus==='function'?upahPerJamDariSiklus(k):sigajiRp(k.gapok)/173;if(!ld.length)return'';
    num++;
    var pAktif=typeof PA==='function'?PA():null;
    return '<div class="tabs-spaced-lg"><div class="fw-700 font-12 ct-brand mb-xs">'+escapeHtml(k.nama)+' <span class="text-muted">#'+num+'</span></div>'
      +ld.map(function(r,i){const j=parseFloat(String(r.jam))||0;var h=typeof uangLemburEntri==='function'?uangLemburEntri(r.jam,upj,r.tanggal):0;
        var luarPer=r.tanggal&&pAktif&&typeof lemburTanggalDalamPeriode==='function'&&!lemburTanggalDalamPeriode(r.tanggal,pAktif);
        var lr=r.tanggal&&periodeSnapshotLockedUntukTanggal(r.tanggal);
        var lemRo=CU&&CU.role!=='Admin'&&lr;
        return '<div class="fl gap1 mb1 items-center flex-wrap">'
          +'<input type="date" class="comp-inp lembur-inp-date" value="'+(r.tanggal||'')+'" '+(lemRo?'disabled ':'')+'data-sigaji-action="upd-lembur" data-nik="'+escapeAttr(k.nik)+'" data-i="'+i+'" data-f="tanggal">'
          +'<input type="number" class="comp-inp lembur-inp-jam" placeholder="Jam" value="'+(r.jam||'')+'" '+(lemRo?'disabled ':'')+'min="0" step="0.5" max="12" data-sigaji-action="upd-lembur" data-nik="'+escapeAttr(k.nik)+'" data-i="'+i+'" data-f="jam">'
          +'<span class="font-11 text-muted lembur-inp-amt">'+(j>0?fmt(h):'')+'</span>'
          +(luarPer?'<span class="u-muted-10">di luar periode — tidak dibayar bulan ini</span>':'')
          +(lemRo?'':'<button class="btn btn-sm btn-r"'+sigajiDataAction('del-lembur',{nik:k.nik,i:i})+'>&#10007;</button>')+'</div>';
      }).join('')
      +(function(){
        var warn=typeof peringatanLemburPasal116==='function'?peringatanLemburPasal116(ld):[];
        if(!warn.length)return '';
        return '<div class="font-10 text-muted mt-xs">Peringatan Pasal 116: lembur melewati 4 jam/hari atau 18 jam/minggu ('+escapeHtml(warn.join('; '))+'). Jam ini tetap dibayar. Pelanggaran kena sanksi administratif (Pasal 117).</div>';
      })()
      +'</div>';
  }).join('')||(typeof sigajiEmptyState==='function'?sigajiEmptyState({icon:'&#9203;',title:'Belum ada lembur',desc:'Pilih karyawan lalu tambah baris lembur per tanggal.',btnLabel:'+ Tambah lembur',btnAction:'addLemburForKar'}):'<div class="text-subtle font-12">Belum ada.</div>');
  let tot=0;var pRek=typeof PA==='function'?PA():null;karyawan.forEach(function(k){if(typeof uangLemburKaryawanPeriode==='function'&&pRek){tot+=uangLemburKaryawanPeriode(k.nik,k,pRek);return;}const upj=sigajiRp(k.gapok)/173;(lembur[k.nik]||[]).forEach(function(r){tot+=(typeof uangLemburEntri==='function'?uangLemburEntri(r.jam,upj,r.tanggal):0);});});
  const re=document.getElementById('lembur-result');if(re)re.innerHTML=tot>0?'<div class="pph-box"><div class="pph-box-tit"><span>Total Lembur</span><span>'+fmt(tot)+'</span></div></div>':(typeof sigajiEmptyState==='function'?sigajiEmptyState({icon:'&#128200;',title:'Rekap kosong',desc:'Total lembur muncul setelah ada input jam.'}):'<div class="text-subtle font-12">Belum ada.</div>');
}
function updLembur(nik,i,f,v){
  if(!lembur[nik])lembur[nik]=[];
  var row=lembur[nik][i]||{};
  var tglLama=String(row.tanggal||'').trim();
  var tglBaru=f==='tanggal'?String(v||'').trim():tglLama;
  if(tglLama&&!canEditDataPadaTanggalIso(tglLama)){toast('Lembur di periode terkunci tidak dapat diubah. Buka kunci periode dulu.');renderLemburList();return;}
  if(tglBaru&&!canEditDataPadaTanggalIso(tglBaru)){toast('Tanggal lembur termasuk periode yang snapshot-nya terkunci.');renderLemburList();return;}
  lembur[nik][i][f]=v;saveAll();renderLemburList();
}
function delLembur(nik,i){
  var row=(lembur[nik]||[])[i];
  if(row&&row.tanggal&&!canEditDataPadaTanggalIso(row.tanggal)){toast('Lembur di periode terkunci tidak dapat dihapus.');return;}
  lembur[nik].splice(i,1);saveAll();renderLemburList();
}
function countLemburEntries(){
  var n=0;
  (karyawan||[]).forEach(function(k){n+=(lembur[k.nik]||[]).length;});
  return n;
}
function hapusLemburBulan(){
  if(CU&&CU.role!=='Admin'){
    var ada=false;
    karyawan.forEach(function(k){(lembur[k.nik]||[]).forEach(function(r){if(r.tanggal&&periodeSnapshotLockedUntukTanggal(r.tanggal))ada=true;});});
    if(ada){toast('Ada lembur di periode terkunci. Hanya Admin yang dapat menghapus semua.');return;}
  }
  var n=countLemburEntries();
  var go=typeof sigajiConfirmBulkDelete==='function'
    ?sigajiConfirmBulkDelete({title:'Hapus semua lembur',count:n,noun:'baris lembur',hint:'Semua entri lembur semua karyawan akan dihapus.',okText:'Ya, hapus '+n+' baris'})
    :sigajiConfirm({title:'Hapus semua lembur',message:'Hapus '+n+' baris lembur?',danger:true,okText:'Ya, hapus'});
  Promise.resolve(go).then(function(ok){
    if(!ok)return;
    karyawan.forEach(function(k){lembur[k.nik]=[];});
    saveAll();renderLemburList();toast(n+' baris lembur dihapus');
  });
}
// ── HARI LIBUR ───────────────────────────────────
function initLibnasYearSelect(){var el=document.getElementById('libnas-yr');if(!el)return;var thn=new Date().getFullYear();el.innerHTML='';for(var y=thn+1;y>=2017;y--){var opt=document.createElement('option');opt.value=String(y);opt.textContent=String(y);if(y===thn)opt.selected=true;el.appendChild(opt);}}
function renderHariLibur(){
  var el=document.getElementById('libur-list');if(!el)return;
  var s=[].concat(hariLibur).sort(function(a,b){return a.tgl.localeCompare(b.tgl);});
  var tc={nasional:'b-err','cuti-bersama':'b-pu',perusahaan:'b-info'};var tn={nasional:'Nasional','cuti-bersama':'Cuti Bersama',perusahaan:'Perusahaan'};
  if(!s.length){el.innerHTML='<div class="text-muted font-12" style="padding:.5rem">Belum ada.</div>';return;}
  var grouped={};s.forEach(function(l){var yr=l.tgl.substring(0,4);if(!grouped[yr])grouped[yr]=[];grouped[yr].push(l);});
  el.innerHTML=Object.entries(grouped).sort(function(a,b){return Number(b[0])-Number(a[0]);}).map(function(kv){
    return '<div class="tabs-spaced-lg"><div class="font-11 fw-700 text-muted border-bottom-muted" style="padding:4px 0; margin-bottom:.4rem">'+kv[0]+' — '+kv[1].length+' hari</div>'
      +kv[1].map(function(l){
        return '<div class="libur-item"><div><strong>'+l.nama+'</strong>'+(l.tipe==='cuti-bersama'&&masterCuti.cbPotong&&String(l.tgl)<cutiBersamaTidakPotongSejak()?'<span class="font-9 ct-purple" style="margin-left:4px">-1 kuota</span>':'')+'<br><span class="u-muted-10">'+l.tgl+'</span></div><div class="fl gap1"><span class="bdg '+(tc[l.tipe]||'b-gray')+'">'+(tn[l.tipe]||l.tipe)+'</span><button class="btn btn-sm btn-r"'+sigajiDataAction('hapus-libur',{tgl:l.tgl})+'>&#10007;</button></div></div>';
      }).join('')+'</div>';
  }).join('');
}
function tambahLibur(){var tgl=document.getElementById('lib-tgl').value;var nama=document.getElementById('lib-nama').value.trim();var tipe=document.getElementById('lib-tipe').value;if(!tgl||!nama){toast('Wajib diisi');return;}if(hariLibur.find(function(l){return l.tgl===tgl;})){toast('Tanggal sudah ada');return;}hariLibur.push({tgl:tgl,nama:nama,tipe:tipe});saveAll();renderHariLibur();renderAbsensi();renderCutiRekap();toast('Ditambahkan');}
function hapusLibur(tgl){hariLibur=hariLibur.filter(function(l){return l.tgl!==tgl;});saveAll();renderHariLibur();renderAbsensi();renderCutiRekap();toast('Dihapus');}
function hapusSemuaLibur(){
  var n=(hariLibur||[]).length;
  var go=typeof sigajiConfirmBulkDelete==='function'
    ?sigajiConfirmBulkDelete({title:'Hapus semua hari libur',count:n,noun:'hari libur',hint:'Kalender libur nasional, cuti bersama, dan libur perusahaan akan dikosongkan.',okText:'Ya, hapus '+n+' hari'})
    :sigajiConfirm({title:'Hapus semua hari libur',message:'Hapus '+n+' hari libur?',danger:true,okText:'Ya, hapus'});
  Promise.resolve(go).then(function(ok){
    if(!ok)return;
    hariLibur=[];saveAll();renderHariLibur();renderAbsensi();renderCutiRekap();toast(n+' hari libur dihapus');
  });
}
function loadLiburNasionalDinamis(){var yr=parseInt((document.getElementById('libnas-yr')&&document.getElementById('libnas-yr').value)||new Date().getFullYear());var lb=getLiburNasionalTahun(yr);var added=0;lb.forEach(function(l){if(!hariLibur.find(function(x){return x.tgl===l.tgl;})){hariLibur.push(l);added++;}});saveAll();renderHariLibur();renderAbsensi();renderCutiRekap();toast(added>0?added+' hari libur '+yr+' dimuat':'Semua tanggal '+yr+' sudah ada');}
