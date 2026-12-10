/* SiGaji — migrasi saldo PPh YTD (onboarding tengah tahun) */
function migrasiPphTahunUi(){
  var el=document.getElementById('migrasi-pph-tahun');
  if(!el)return new Date().getFullYear();
  return parseInt(el.value,10)||new Date().getFullYear();
}
function parseMigrasiAngka(v){
  if(typeof sigajiRp==='function')return Math.round(sigajiRp(v));
  if(v===null||v===undefined||v==='')return 0;
  if(typeof v==='number'&&!isNaN(v))return Math.round(v);
  var s=String(v).trim().replace(/\s/g,'');
  if(!s)return 0;
  if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)||/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'').replace(',','.');
  else if(s.indexOf(',')>=0&&s.indexOf('.')<0)s=s.replace(',','.');
  return Math.round(parseFloat(s)||0);
}
function parseMigrasiTgl(v){
  if(typeof sigajiExcelTanggal==='function')return sigajiExcelTanggal(v);
  var s=String(v||'').trim();
  if(!s||/^[-—]+$/.test(s))return '';
  if(/^\d{4}-\d{2}-\d{2}$/.test(s))return s;
  var m=s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if(m)return m[3]+'-'+String(m[2]).padStart(2,'0')+'-'+String(m[1]).padStart(2,'0');
  return '';
}
function migrasiPphHeaderIdx(hdr,tests){
  for(var i=0;i<hdr.length;i++){
    var h=String(hdr[i]||'').trim().toLowerCase();
    if(!h)continue;
    for(var t=0;t<tests.length;t++)if(tests[t](h))return i;
  }
  return -1;
}
function karyawanMinimalFromMigrasi(nik,nama,status,tglBerhenti,tahun){
  var tb=parseMigrasiTgl(tglBerhenti);
  var st=String(status||'').toLowerCase();
  var isResign=st.indexOf('resign')>=0||st.indexOf('berhenti')>=0||st.indexOf('phk')>=0||!!tb;
  return{
    nik:nik,
    nama:nama||'Karyawan '+nik,
    dept:'Operasional',
    jabatan:'Staff',
    status:isResign?'Resign':'Tetap',
    masuk:(tahun||new Date().getFullYear())+'-01-01',
    tgl_berhenti:tb||undefined,
    ptkp:'TK0',
    jk:'L',
    agama:'Islam',
    ktp:'',
    npwp:'',
    hp:'',
    email:'',
    alamat:'',
    atasan:'',
    lokasi:'',
    bank:'BCA',
    norek:'',
    reknam:nama||'',
    gapok:0,
    tunjangan:[],
    potongan:[],
    bpjs_aktif:{'kes-prs':true,'kes-kar':true,'jht-prs':true,'jht-kar':true,'jp-prs':true,'jp-kar':true,'jkk-prs':true,'jkm-prs':true},
    bpjs_manual:{},
    natura:[],
    pph_return:{nilai:0,ket:''},
    pph_ytd_awal:{}
  };
}
function renderMigrasiPphSaldo(){
  var wrap=document.getElementById('migrasi-pph-tabel');
  if(!wrap)return;
  var thn=migrasiPphTahunUi();
  var list=typeof sortKaryawanByNik==='function'?sortKaryawanByNik(karyawan||[]):karyawan.slice();
  var withSaldo=0;
  list.forEach(function(k){
    var s=getPphYtdAwal(k,thn);
    if(s.bruto>0||s.pph>0||s.iuran_jht_jp>0)withSaldo++;
  });
  var sum=document.getElementById('migrasi-pph-ringkasan');
  var perlu=0,sumberKosong=0;
  list.forEach(function(k){
    if(typeof sigajiKarPerluSaldoPphLama==='function'&&sigajiKarPerluSaldoPphLama(k,thn))perlu++;
    var s0=getPphYtdAwal(k,thn);
    if((s0.bruto>0||s0.pph>0||s0.iuran_jht_jp>0)&&!s0.tidak_ada&&!s0.sumber)sumberKosong++;
  });
  if(sum)sum.textContent=withSaldo+' / '+list.length+' karyawan punya saldo '+thn+(perlu?' · '+perlu+' masuk tengah tahun belum isi PPh PT lama':'')+(sumberKosong?' · '+sumberKosong+' sumber saldo belum dipilih':'');
  if(!list.length){
    wrap.innerHTML='<div class="u-muted-12">Belum ada karyawan. Import Excel atau tambah di Master Karyawan.</div>';
    return;
  }
  var rows=list.map(function(k){
    var s=getPphYtdAwal(k,thn);
    var tb=String(k.tgl_berhenti||'').trim();
    var sd=s.sd_bulan?('s/d bln '+s.sd_bulan):'';
    if(s.sumber==='manual')sd+=(sd?' · ':'')+'payroll manual di sini';
    else if(s.sumber==='pt_lama')sd+=(sd?' · ':'')+'PT lama';
    var adaSaldo=s.bruto>0||s.pph>0||s.iuran_jht_jp>0;
    var sumberBelum=adaSaldo&&!s.tidak_ada&&!s.sumber;
    if(sumberBelum)sd+=(sd?' · ':'')+'sumber belum dipilih (PT lama atau payroll manual)';
    var tumpang=0;
    (periodes||[]).forEach(function(per){
      if(typeof periodeTumpangSaldoMigrasi==='function'&&periodeTumpangSaldoMigrasi(k,per))tumpang++;
    });
    if(tumpang)sd+=(sd?' · ':'')+'peringatan: '+tumpang+' periode SiGaji tumpang saldo (YTD memakai saldo, bukan gaji periode itu)';
    var perlu=typeof sigajiKarPerluSaldoPphLama==='function'&&sigajiKarPerluSaldoPphLama(k,thn);
    if(perlu)sd+=(sd?' · ':'')+'perlu isi PPh PT lama (bukti potong)';
    return '<tr'+(perlu||sumberBelum?' class="pg-row-neto-neg"':'')+'>'
      +'<td class="fw-600">'+escapeHtml(k.nik)+'</td>'
      +'<td>'+escapeHtml(k.nama||'')+'</td>'
      +'<td>'+(tb?'<span class="bdg b-warn">'+escapeHtml(tb)+'</span>':'<span class="bdg b-ok">Aktif</span>')+'</td>'
      +'<td class="text-right">'+(s.bruto>0?fmt(s.bruto):'—')+'</td>'
      +'<td class="text-right">'+(s.pph>0?fmt(s.pph):'—')+'</td>'
      +'<td class="text-right">'+(s.iuran_jht_jp>0?fmt(s.iuran_jht_jp):'—')+'</td>'
      +'<td class="u-muted-11">'+escapeHtml(sd)+'</td>'
      +'<td><button type="button" class="btn btn-xs btn-out"'+sigajiDataAction('open-profile',{nik:k.nik})+'>Profil</button></td>'
      +'</tr>';
  }).join('');
  wrap.innerHTML='<table class="tbl font-12"><thead><tr>'
    +'<th>NIK</th><th>Nama</th><th>Berhenti</th><th>Bruto PPh kum.</th><th>PPh terpotong kum.</th><th>Iuran JHT+JP kum.</th><th>Catatan</th><th></th>'
    +'</tr></thead><tbody>'+rows+'</tbody></table>';
}
function ensureXlsxMigrasi(cb){
  if(typeof ensureXLSX==='function'){ensureXLSX(cb);return;}
  if(typeof XLSX!=='undefined'){cb();return;}
  toast('Pustaka Excel belum dimuat');
}
function exportMigrasiPphTemplate(){
  ensureXlsxMigrasi(function(){
    var thn=migrasiPphTahunUi();
    var hdr=['NIK','Nama','Status','Tgl berhenti','S/d bulan','Bruto PPh kumulatif','PPh terpotong kumulatif','Iuran JHT+JP kar kum.','Sumber','PTKP','Gaji pokok'];
    var aoa=[
      hdr,
      ['K0001','Contoh Aktif','Aktif','',''+thn+'-04','48000000','1200000','800000','payroll manual','TK/0','5000000'],
      ['K0003','Contoh Budi','Resign',''+thn+'-03-31','3','36000000','900000','600000','PT lama','K/0','5500000']
    ];
    sortKaryawanByNik(karyawan||[]).forEach(function(k){
      var s=getPphYtdAwal(k,thn);
      if(s.bruto<=0&&s.pph<=0&&s.iuran_jht_jp<=0&&!String(k.tgl_berhenti||'').trim())return;
      aoa.push([
        k.nik,
        k.nama||'',
        k.tgl_berhenti?'Resign':'Aktif',
        k.tgl_berhenti||'',
        s.sd_bulan||'',
        s.bruto||'',
        s.pph||'',
        s.iuran_jht_jp||'',
        s.sumber==='manual'?'payroll manual':(s.sumber==='pt_lama'?'PT lama':''),
        k.ptkp||'',
        k.gapok||''
      ]);
    });
    var ws=XLSX.utils.aoa_to_sheet(aoa);
    ws['!cols']=[{wch:10},{wch:22},{wch:10},{wch:12},{wch:10},{wch:18},{wch:18},{wch:20},{wch:16},{wch:8},{wch:12}];
    var wb=XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb,ws,'Migrasi_PPh');
    var note=XLSX.utils.aoa_to_sheet([
      ['PETUNJUK MIGRASI SALDO PPh'],
      ['Tahun pajak: '+thn],
      ['Isi total bruto PPh 21, PPh terpotong, dan iuran JHT+JP karyawan dari bukti potong / A1 PT lama ATAU payroll manual perusahaan ini sebelum SiGaji.'],
      ['Kolom Sumber: "PT lama" (pindahan — bulan kerja ditambah sebelum tanggal masuk) atau "payroll manual" (migrasi SiGaji — bulan kerja hanya dari tanggal masuk).'],
      ['Contoh pindahan: masuk Maret setelah kerja Jan–Feb di PT lain → S/d bulan = 2, Sumber = PT lama. Jangan buat periode gaji Jan–Feb di SiGaji.'],
      ['Contoh migrasi: perusahaan pindah ke SiGaji Mei, pegawai masuk Feb → S/d bulan = 4, Sumber = payroll manual.'],
      ['Bisa juga diisi per orang di profil karyawan. Jangan buat periode gaji bulan yang sama di SiGaji kecuali bulan masuk (hindari double).'],
      ['Resign: isi Tgl berhenti — NIK sama seperti payroll lama, jangan buat karyawan baru.'],
      ['Status: Aktif atau Resign (opsional).']
    ]);
    XLSX.utils.book_append_sheet(wb,note,'Petunjuk');
    if(typeof sigajiWriteXlsx==='function')sigajiWriteXlsx(wb,'Migrasi_Saldo_PPh_'+thn+'.xlsx');
    else XLSX.writeFile(wb,'Migrasi_Saldo_PPh_'+thn+'.xlsx');
    toast('Template migrasi diunduh');
  });
}
function importMigrasiPphExcel(inp){
  var f=inp&&inp.files&&inp.files[0];
  if(!f)return;
  ensureXlsxMigrasi(function(){
    var reader=new FileReader();
    reader.onload=function(ev){
      try{
        var wb=XLSX.read(ev.target.result,{type:'array'});
        var sh=wb.Sheets[wb.SheetNames[0]];
        if(!sh){toast('Sheet kosong');inp.value='';return;}
        var rows=XLSX.utils.sheet_to_json(sh,{header:1,defval:''});
        if(!rows.length||rows.length<2){toast('Minimal header + 1 baris data');inp.value='';return;}
        var hdr=rows[0].map(function(x){return String(x||'').trim();});
        var nikIdx=migrasiPphHeaderIdx(hdr,[function(h){return h==='nik';}]);
        if(nikIdx<0){toast('Kolom NIK wajib');inp.value='';return;}
        var namaIdx=migrasiPphHeaderIdx(hdr,[function(h){return h==='nama';}]);
        var statusIdx=migrasiPphHeaderIdx(hdr,[function(h){return h.indexOf('status')===0;}]);
        var tbIdx=migrasiPphHeaderIdx(hdr,[function(h){return h.indexOf('tgl')>=0&&h.indexOf('berhenti')>=0;}]);
        var sdIdx=migrasiPphHeaderIdx(hdr,[function(h){return h.indexOf('s/d')>=0||h.indexOf('sd bulan')>=0||h==='s/d bulan';}]);
        var brutoIdx=migrasiPphHeaderIdx(hdr,[function(h){return h.indexOf('bruto')>=0;}]);
        var pphIdx=migrasiPphHeaderIdx(hdr,[function(h){return h.indexOf('pph')>=0&&h.indexOf('bruto')<0&&h.indexOf('iuran')<0;}]);
        var iuranIdx=migrasiPphHeaderIdx(hdr,[function(h){return h.indexOf('iuran')>=0||(h.indexOf('jht')>=0&&h.indexOf('jp')>=0);}]);
        var ptkpIdx=migrasiPphHeaderIdx(hdr,[function(h){return h==='ptkp';}]);
        var gapokIdx=migrasiPphHeaderIdx(hdr,[function(h){return h.indexOf('gaji')>=0||h.indexOf('gapok')>=0;}]);
        var sumberIdx=migrasiPphHeaderIdx(hdr,[function(h){return h==='sumber'||h.indexOf('sumber')===0;}]);
        var tahunIdx=migrasiPphHeaderIdx(hdr,[function(h){return h==='tahun';}]);
        var thnDef=migrasiPphTahunUi();
        var buatBaru=document.getElementById('migrasi-pph-buat-baru');
        var allowNew=buatBaru?buatBaru.checked:true;
        var byNik={};
        karyawan.forEach(function(k){byNik[String(k.nik)]=k;});
        var ok=0,skip=0,buat=0,upd=0,nikRusak=0;
        for(var r=1;r<rows.length;r++){
          var row=rows[r];
          if(typeof sigajiExcelBarisKosong==='function'?sigajiExcelBarisKosong(row):!row||!row.length){skip++;continue;}
          if(typeof sigajiExcelNikRusak==='function'&&sigajiExcelNikRusak(row[nikIdx])){nikRusak++;skip++;continue;}
          var nik=typeof sigajiExcelNik==='function'?sigajiExcelNik(row[nikIdx]):String(row[nikIdx]||'').trim();
          if(!nik||/^contoh/i.test(nik)){skip++;continue;}
          var bruto=brutoIdx>=0?parseMigrasiAngka(row[brutoIdx]):0;
          var pph=pphIdx>=0?parseMigrasiAngka(row[pphIdx]):0;
          var iuran=iuranIdx>=0?parseMigrasiAngka(row[iuranIdx]):0;
          if(bruto<=0&&pph<=0&&iuran<=0){skip++;continue;}
          var thn=tahunIdx>=0?parseInt(row[tahunIdx],10):thnDef;
          if(isNaN(thn)||thn<2000)thn=thnDef;
          var nama=namaIdx>=0?String(row[namaIdx]||'').trim():'';
          var status=statusIdx>=0?String(row[statusIdx]||'').trim():'';
          var tb=tbIdx>=0?parseMigrasiTgl(row[tbIdx]):'';
          var sd=sdIdx>=0?parseInt(row[sdIdx],10):0;
          var k=typeof sigajiCariByNik==='function'?sigajiCariByNik(byNik,nik):byNik[nik];
          if(!k){
            if(!allowNew){
              if(typeof sigajiAssertCanAddActiveEmployees==='function'&&!sigajiAssertCanAddActiveEmployees(1)){inp.value='';return;}
              skip++;
              continue;
            }
            if(typeof sigajiAssertCanAddActiveEmployees==='function'){
              var chk=sigajiCanAddActiveEmployees(1);
              if(!chk.ok){toast(chk.message);inp.value='';return;}
            }
            k=karyawanMinimalFromMigrasi(nik,nama,status,tb,thn);
            karyawan.push(k);
            byNik[nik]=k;
            buat++;
          }else{
            upd++;
            if(nama)k.nama=nama;
            if(ptkpIdx>=0&&String(row[ptkpIdx]||'').trim())k.ptkp=String(row[ptkpIdx]).trim().replace(/\//g,'').toUpperCase();
            if(gapokIdx>=0){var g0=parseMigrasiAngka(row[gapokIdx]);if(g0>0)k.gapok=g0;}
          }
          if(tb){
            k.tgl_berhenti=tb;
            if(!k.phk)k.phk={};
            if(!k.phk.alasan)k.phk.alasan='resign_30hr';
          }
          var sumberRaw=sumberIdx>=0?String(row[sumberIdx]||'').trim():'';
          var sumber=typeof normalizePphYtdSumber==='function'?normalizePphYtdSumber(sumberRaw):'';
          setPphYtdAwal(k,thn,bruto,pph,sd||undefined,iuran,false,sumber||undefined);
          ok++;
        }
        saveAll();
        renderMigrasiPphSaldo();
        renderKar();
        renderDash();
        populateSelects();
        if(typeof renderPPH==='function')renderPPH();
        if(typeof renderLaporan==='function')renderLaporan();
        toast('Import migrasi: '+ok+' baris ('+upd+' update, '+buat+' karyawan baru)'+(skip?' · '+skip+' dilewati':'')+(nikRusak&&typeof sigajiExcelNikRusakPesan==='function'?' · '+sigajiExcelNikRusakPesan(nikRusak):''));
      }catch(e){
        console.error(e);
        toast('Gagal baca Excel: '+(e.message||e));
      }
      inp.value='';
    };
    reader.readAsArrayBuffer(f);
  });
}
function clearMigrasiPphSaldoTahun(){
  var thn=migrasiPphTahunUi();
  if(!confirm('Hapus semua saldo migrasi PPh tahun '+thn+' untuk semua karyawan?'))return;
  var n=0;
  karyawan.forEach(function(k){
    if(k.pph_ytd_awal&&k.pph_ytd_awal[String(thn)]){
      delete k.pph_ytd_awal[String(thn)];
      if(!Object.keys(k.pph_ytd_awal).length)delete k.pph_ytd_awal;
      n++;
    }
  });
  saveAll();
  renderMigrasiPphSaldo();
  toast(n?('Saldo '+thn+' dihapus ('+n+' karyawan)'):'Tidak ada saldo untuk tahun ini');
}
function spPphLamaTahunDariMasuk(){
  var masuk=document.getElementById('sp-masuk-f');
  var iso=masuk&&masuk.value?String(masuk.value).slice(0,10):'';
  var y=parseInt(iso.slice(0,4),10);
  if(y>=2000)return y;
  return new Date().getFullYear();
}
function spPphLamaAngka(){
  var baca=typeof parseRpInput==='function'?parseRpInput:function(v){return Math.round(Number(String(v||'').replace(/\./g,''))||0);};
  return{
    b:baca((document.getElementById('sp-pph-lama-bruto')||{}).value),
    p:baca((document.getElementById('sp-pph-lama-pph')||{}).value),
    iuran:baca((document.getElementById('sp-pph-lama-iuran')||{}).value)
  };
}
function spPphLamaModeValue(){
  var n=document.querySelector('input[name="sp-pph-lama-mode"]:checked');
  return n?n.value:'';
}
function spPphLamaSetMode(mode){
  var nodes=document.querySelectorAll('input[name="sp-pph-lama-mode"]');
  for(var i=0;i<nodes.length;i++)nodes[i].checked=nodes[i].value===mode;
}
function spPphLamaKonteks(){
  var masuk=String((document.getElementById('sp-masuk-f')||{}).value||'').slice(0,10);
  var thn=spPphLamaTahunDariMasuk();
  var thnEl=document.getElementById('sp-pph-lama-thn');
  if(thnEl)thnEl.value=String(thn);
  var mm=parseInt(masuk.slice(5,7),10)||0;
  var my=parseInt(masuk.slice(0,4),10)||0;
  var tipeEl=document.getElementById('sp-tipe-kerja-f');
  var tetap=!(tipeEl&&tipeEl.value==='tidak_tetap');
  var tahunIni=new Date().getFullYear();
  return{masuk:masuk,thn:thn,mm:mm,my:my,tetap:tetap,tahunIni:tahunIni,tanya:tetap&&my===tahunIni&&mm>=1&&mm<=12};
}
function spPphLamaSetSdOtomatis(paksa){
  var sdEl=document.getElementById('sp-pph-lama-sd');
  var ctx=spPphLamaKonteks();
  if(!sdEl||!(ctx.mm>=2&&ctx.mm<=12))return;
  if(paksa||!sdEl.value||sdEl.dataset.auto==='1'){
    sdEl.value=String(ctx.mm-1);
    sdEl.dataset.auto='1';
  }
}
function syncSpPphLamaPanel(){
  var wrap=document.getElementById('sp-pph-lama-wrap');
  if(!wrap)return;
  var ctx=spPphLamaKonteks();
  var angka=spPphLamaAngka();
  var ada=angka.b>0||angka.p>0||angka.iuran>0;
  var sumber=(document.getElementById('sp-pph-lama-sumber')||{}).value||'';
  var manual=sumber==='manual'&&ada;
  var tanyaEl=document.getElementById('sp-pph-lama-tanya');
  var grid=document.getElementById('sp-pph-lama-grid');
  var note=document.getElementById('sp-pph-lama-manual-note');
  var lead=document.getElementById('sp-pph-lama-lead');
  if(!ctx.tanya&&!ada){
    wrap.classList.add('u-hidden');
    return;
  }
  wrap.classList.remove('u-hidden');
  if(manual||!ctx.tanya){
    if(tanyaEl)tanyaEl.classList.add('u-hidden');
    if(note){
      if(manual)note.classList.remove('u-hidden');
      else note.classList.add('u-hidden');
    }
    if(grid)grid.classList.remove('u-hidden');
    if(lead){
      lead.textContent=manual
        ?'Angka payroll manual perusahaan ini sebelum SiGaji. Dipakai rekonsiliasi Desember. Bulan kerja pajak tetap dihitung dari tanggal masuk.'
        :'Saldo tahun '+ctx.thn+' tetap tersimpan. Simpan profil tidak menghapus bukti potong ini.';
    }
    return;
  }
  if(note)note.classList.add('u-hidden');
  if(tanyaEl)tanyaEl.classList.remove('u-hidden');
  var namaBln=['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  if(lead){
    lead.textContent=ctx.mm===1
      ?'Masuk Januari '+ctx.thn+'. Kalau sebelum tanggal masuk ada penghasilan di perusahaan lain, pilih bukti potong A1.'
      :'Masuk '+(namaBln[ctx.mm]||'')+' '+ctx.thn+'. Sampai November potongan tetap dari gaji bulan ini. Desember menggabungkan bukti potong perusahaan lama hanya jika angkanya diisi.';
  }
  if(grid)grid.classList.toggle('u-hidden',spPphLamaModeValue()!=='a1');
}
function onSpPphLamaMode(){
  var mode=spPphLamaModeValue();
  var kosong=document.getElementById('sp-pph-lama-kosong');
  if(kosong)kosong.checked=mode==='tidak';
  var src=document.getElementById('sp-pph-lama-sumber');
  if(src&&mode==='a1')src.value='pt_lama';
  if(mode==='a1')spPphLamaSetSdOtomatis(false);
  fillSpPphLamaHint();
}
function fillSpPphLamaFields(k){
  var thnEl=document.getElementById('sp-pph-lama-thn');
  var sdEl=document.getElementById('sp-pph-lama-sd');
  var bEl=document.getElementById('sp-pph-lama-bruto');
  var pEl=document.getElementById('sp-pph-lama-pph');
  var iEl=document.getElementById('sp-pph-lama-iuran');
  var cEl=document.getElementById('sp-pph-lama-kosong');
  if(!thnEl)return;
  var thn=spPphLamaTahunDariMasuk();
  var s=k&&typeof getPphYtdAwal==='function'?getPphYtdAwal(k,thn):{bruto:0,pph:0,sd_bulan:0,iuran_jht_jp:0,tidak_ada:false,sumber:''};
  thnEl.value=String(thn);
  if(sdEl){
    if(s.sd_bulan){
      sdEl.value=String(s.sd_bulan);
      sdEl.dataset.auto='';
    }else{
      sdEl.value='';
      sdEl.dataset.auto='1';
      spPphLamaSetSdOtomatis(true);
    }
  }
  var fmtN=typeof formatRpInputNum==='function'?formatRpInputNum:function(n){return String(n||0);};
  if(bEl)bEl.value=s.bruto?fmtN(s.bruto):'';
  if(pEl)pEl.value=s.pph?fmtN(s.pph):'';
  if(iEl)iEl.value=s.iuran_jht_jp?fmtN(s.iuran_jht_jp):'';
  if(cEl)cEl.checked=!!s.tidak_ada;
  var srcEl=document.getElementById('sp-pph-lama-sumber');
  if(srcEl){
    srcEl.dataset.asli=(s.sumber==='manual'||s.sumber==='pt_lama')?s.sumber:'';
    srcEl.dataset.ada=(s.bruto>0||s.pph>0||s.iuran_jht_jp>0)?'1':'';
    srcEl.dataset.tersimpan=(s.tidak_ada||s.bruto>0||s.pph>0||s.iuran_jht_jp>0)?'1':'';
    srcEl.value=(s.sumber==='manual'||s.sumber==='pt_lama')?s.sumber:'pt_lama';
  }
  var ada=s.bruto>0||s.pph>0||s.iuran_jht_jp>0;
  if(s.tidak_ada)spPphLamaSetMode('tidak');
  else if(ada&&s.sumber==='manual')spPphLamaSetMode('');
  else if(ada)spPphLamaSetMode('a1');
  else spPphLamaSetMode('nanti');
  if(typeof sigajiBindRpInputs==='function'){
    var grid=document.getElementById('sp-pph-lama-grid');
    if(grid)sigajiBindRpInputs(grid);
  }
  fillSpPphLamaHint();
}
function fillSpPphLamaHint(ev){
  try{if(typeof refreshSpMasaKerjaHint==='function')refreshSpMasaKerjaHint();if(typeof refreshSpIstirahatHint==='function')refreshSpIstirahatHint();}catch(eMk){sigajiCatchWarn("js/modules/app-migrasi-pph.js",eMk);}
  var hint=document.getElementById('sp-pph-lama-hint');
  var sdEl=document.getElementById('sp-pph-lama-sd');
  if(ev&&ev.target&&ev.target.id==='sp-pph-lama-sd'&&sdEl)sdEl.dataset.auto='';
  else if(spPphLamaModeValue()==='a1')spPphLamaSetSdOtomatis(false);
  syncSpPphLamaPanel();
  if(!hint)return;
  var ctx=spPphLamaKonteks();
  var angka=spPphLamaAngka();
  var b=angka.b,p=angka.p,iuran=angka.iuran;
  var mode=spPphLamaModeValue();
  var sumber=(document.getElementById('sp-pph-lama-sumber')||{}).value||'pt_lama';
  if(sumber==='manual'&&(b>0||p>0||iuran>0)){
    hint.textContent='Payroll manual perusahaan ini: bulan kerja pajak hanya dari tanggal masuk (tidak ditambah s/d bulan saldo).';
    return;
  }
  if(!ctx.tanya){
    hint.textContent='';
    return;
  }
  if(mode==='tidak'){
    hint.textContent='Tidak ada penghasilan di perusahaan lain tahun '+ctx.thn+'. Desember hanya memakai gaji di sini.';
    return;
  }
  if(mode==='nanti'||!mode){
    var srcEl=document.getElementById('sp-pph-lama-sumber');
    hint.textContent=srcEl&&srcEl.dataset.tersimpan==='1'
      ?'Pilihan ini tidak mengubah saldo yang sudah tersimpan.'
      :'Bukti potong belum disimpan. Tanda PPh PT lama tetap ada sampai A1 diisi, atau sampai dipilih belum kerja di perusahaan lain.';
    return;
  }
  var sd=parseInt((sdEl||{}).value,10)||0;
  var namaBln=['','Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
  if(!(b>0||p>0||iuran>0)){
    hint.textContent=ctx.mm===1
      ?'Isi bruto, PPh yang sudah dipotong, dan iuran JHT+JP dari bukti potong A1. S/d bulan boleh dikosongkan agar gaji Januari di sini tetap dihitung.'
      :'Isi bruto, PPh yang sudah dipotong, dan iuran JHT+JP dari bukti potong A1. S/d bulan mengikuti bulan sebelum tanggal masuk.';
    return;
  }
  if(ctx.my===ctx.thn&&sd>=ctx.mm&&ctx.mm>=1){
    hint.textContent='Bulan '+(namaBln[ctx.mm]||ctx.mm)+' juga dibayar di sini, keduanya tetap dihitung.';
    return;
  }
  hint.textContent='Saldo bukti potong digabung saat rekonsiliasi Desember atau resign. Bulan sebelum masuk dihitung sebagai bulan kerja pajak.';
}
function simpanSpPphLamaFromPanel(k){
  if(!k||typeof setPphYtdAwal!=='function')return;
  var wrap=document.getElementById('sp-pph-lama-wrap');
  if(!wrap)return;
  var ctx=spPphLamaKonteks();
  var thn=ctx.thn;
  var angka=spPphLamaAngka();
  var sumber=(document.getElementById('sp-pph-lama-sumber')||{}).value||'';
  if(wrap.classList.contains('u-hidden'))return;
  var tanyaEl=document.getElementById('sp-pph-lama-tanya');
  var tanyaTampil=!!(tanyaEl&&!tanyaEl.classList.contains('u-hidden'));
  var sd=parseInt((document.getElementById('sp-pph-lama-sd')||{}).value,10)||0;
  var srcEl=document.getElementById('sp-pph-lama-sumber');
  var sumberAsli=srcEl&&typeof srcEl.dataset.asli==='string'?srcEl.dataset.asli:sumber;
  if(!tanyaTampil){
    if(!(angka.b>0||angka.p>0||angka.iuran>0))return;
    var simpanSumber=sumberAsli==='manual'?'manual':(sumberAsli==='pt_lama'?'pt_lama':undefined);
    setPphYtdAwal(k,thn,angka.b,angka.p,sd||undefined,angka.iuran,false,simpanSumber);
    return;
  }
  if(sumberAsli==='manual'&&(angka.b>0||angka.p>0||angka.iuran>0)){
    setPphYtdAwal(k,thn,angka.b,angka.p,sd||undefined,angka.iuran,false,'manual');
    return;
  }
  var mode=spPphLamaModeValue();
  if(mode==='tidak'){
    setPphYtdAwal(k,thn,0,0,0,0,true);
    return;
  }
  if(mode==='a1'){
    if(!(angka.b>0||angka.p>0||angka.iuran>0)){
      setPphYtdAwal(k,thn,0,0,0,0,false);
      return;
    }
    var sumberA1=sumberAsli==='pt_lama'||sumberAsli==='manual'||!(srcEl&&srcEl.dataset.ada==='1')?'pt_lama':undefined;
    if(sumberAsli==='manual')sumberA1='manual';
    setPphYtdAwal(k,thn,angka.b,angka.p,sd||(ctx.mm>=2?ctx.mm-1:undefined),angka.iuran,false,sumberA1);
    return;
  }
}
if(typeof window!=='undefined'){
  window.renderMigrasiPphSaldo=renderMigrasiPphSaldo;
  window.exportMigrasiPphTemplate=exportMigrasiPphTemplate;
  window.importMigrasiPphExcel=importMigrasiPphExcel;
  window.clearMigrasiPphSaldoTahun=clearMigrasiPphSaldoTahun;
  window.fillSpPphLamaFields=fillSpPphLamaFields;
  window.fillSpPphLamaHint=fillSpPphLamaHint;
  window.onSpPphLamaMode=onSpPphLamaMode;
  window.simpanSpPphLamaFromPanel=simpanSpPphLamaFromPanel;
}
