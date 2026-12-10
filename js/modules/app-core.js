/* SiGaji — inti: helper, snapshot, hitung gaji, BPJS, THR calc */
/// <reference path="../types/payroll-globals.d.ts" />
/* exported periodesFindById, periodesSortedByStart, sortPeriodesByPayrollYm, namaHL, ini,
   cutiManualTrackingYear, countCutiBersamaTrackingYear, cutiTerpakai, rincianCutiTahun,
   kuotaCutiDasar, bawaCutiTahunLalu, kuotaCutiKaryawan, sigajiKunciSisaCutiDariPeriode,
   setPREnabled, setPRField, hitungPPhProgresif, normalizePphYtdSumber, setPphYtdAwal, sigajiKarPerluSaldoPphLama, syncTunjVarLabelsFromColumns, rekapBayarPeriode, isTunjVarBonusPrinsipalCol, sumTunjVarBonusPrinsipal, tunjVarKosongkanBonusLumpJikaPrinsipal,
   karyawanSortedAll, karyawanResignSampaiPeriode, cmpKarResignTglDesc, nextNikOtomatis, clearPphReturnPanel, canEditDataPadaTanggalIso,
   refreshKarSnapshotFromMaster, setSpPayrollView, getKarSnapshotProgress */
// ── HELPERS ─────────────────────────────────────
/** @returns {Periode} */
const PA=()=>{
  const aktif=periodes.find(p=>p.status==='aktif');
  if(aktif)return aktif;
  // Jika tidak ada yang aktif (mis. user set semua "tutup"), ambil periode paling baru berdasarkan tgl bayar/start
  const sorted=(periodes||[]).slice().sort(function(a,b){
    const ak=String(a.bayar||a.end||a.start||'');
    const bk=String(b.bayar||b.end||b.start||'');
    return ak.localeCompare(bk);
  });
  return sorted.at(-1)||{id:0,nama:'Maret 2026',start:'2026-02-25',end:'2026-03-24',bayar:'2026-03-25',status:'aktif',thr_aktif:false};
};
/** Nilai <select> periode selalu string; id di memori (JSON) bisa number — jangan pakai === mentah. */
function periodesFindById(id){
  if(id==null||id==='')return null;
  var s=String(id).trim();
  return (periodes||[]).find(function(x){return String(x.id).trim()===s;})||null;
}
/** Urut kronologis Jan→Des menurut tanggal mulai periode (untuk dropdown). */
function periodesSortedByStart(list){
  return (list||periodes||[]).slice().sort(function(a,b){
    var ak=typeof toIsoDate==='function'?toIsoDate(a.start):String(a.start||'');
    var bk=typeof toIsoDate==='function'?toIsoDate(b.start):String(b.start||'');
    if(ak&&bk&&ak!==bk)return ak.localeCompare(bk);
    return String(a.nama||'').localeCompare(String(b.nama||''),'id');
  });
}
/** Bulan gaji kanonik periode — dari nama (Januari 2025) lalu tanggal akhir/bayar, bukan tanggal mulai.
 *  Pola 25–24: Maret = 25 Feb – 24 Mar → bulan gaji = Maret (end), bukan Februari (start). */
var __sigajiPeriodeMetaCache=new WeakMap();
function sigajiPeriodePayrollMeta(p){
  if(!p)return{ym:'',month:0,year:0,label:'-',crossesPriorMonth:false,priorDays:0};
  // Dipanggil di setiap pengurutan periode di dalam hitungGaji — ribuan kali per render.
  if(typeof p!=='object')return sigajiPeriodePayrollMetaCompute(p);
  var hit=__sigajiPeriodeMetaCache.get(p);
  if(hit&&hit.nama===p.nama&&hit.start===p.start&&hit.end===p.end&&hit.bayar===p.bayar)return Object.assign({},hit.out);
  var out=sigajiPeriodePayrollMetaCompute(p);
  __sigajiPeriodeMetaCache.set(p,{nama:p.nama,start:p.start,end:p.end,bayar:p.bayar,out:out});
  return Object.assign({},out);
}
function sigajiPeriodePayrollMetaCompute(p){
  var blnLong=['januari','februari','maret','april','mei','juni','juli','agustus','september','oktober','november','desember'];
  var blnShort=['','Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];
  var nama=String(p.nama||'').toLowerCase();
  var month=0,year=0,i;
  for(i=0;i<blnLong.length;i++){
    if(nama.indexOf(blnLong[i])>=0){month=i+1;break;}
  }
  var yearMatch=String(p.nama||'').match(/(20\d{2})/);
  if(yearMatch)year=parseInt(yearMatch[1],10);
  var ref=String(p.end||p.bayar||p.start||'').trim();
  if(!month&&ref.length>=7){
    month=parseInt(ref.substring(5,7),10);
    if(!year)year=parseInt(ref.substring(0,4),10);
  }
  if(!month&&p.start){
    month=parseInt(String(p.start).substring(5,7),10);
    if(!year)year=parseInt(String(p.start).substring(0,4),10);
  }
  var ym=year&&month?year+'-'+String(month).padStart(2,'0'):(ref.length>=7?ref.substring(0,7):'');
  var startYm=p.start?String(p.start).substring(0,7):'';
  var endYm=p.end?String(p.end).substring(0,7):'';
  var crossesPriorMonth=!!(startYm&&endYm&&startYm!==endYm);
  var priorDays=0;
  if(crossesPriorMonth&&p.start&&p.end){
    var cur=new Date(String(p.start).trim()+'T12:00:00');
    var end=new Date(String(p.end).trim()+'T12:00:00');
    var endYmKey=endYm;
    while(!isNaN(cur.getTime())&&cur<=end){
      var iso=cur.getFullYear()+'-'+String(cur.getMonth()+1).padStart(2,'0')+'-'+String(cur.getDate()).padStart(2,'0');
      if(iso.substring(0,7)!==endYmKey)priorDays++;
      cur.setDate(cur.getDate()+1);
    }
  }
  return{
    ym:ym,
    month:month,
    year:year,
    label:blnShort[month]||(p.nama||'-'),
    crossesPriorMonth:crossesPriorMonth,
    priorDays:priorDays
  };
}
function sortPeriodesByPayrollYm(list,desc){
  var dec=(list||[]).map(function(p){
    return{p:p,ym:sigajiPeriodePayrollMeta(p).ym||'',s:String((p&&p.start)||'')};
  });
  dec.sort(function(a,b){
    var ma=a.ym,mb=b.ym;
    if(ma&&mb&&ma!==mb)return desc?mb.localeCompare(ma):ma.localeCompare(mb);
    var ta=a.s.localeCompare(b.s);
    return desc?-ta:ta;
  });
  return dec.map(function(d){return d.p;});
}
const isHL=d=>hariLibur.some(l=>l.tgl===d);
const namaHL=d=>{const l=hariLibur.find(x=>x.tgl===d);return l?l.nama:'';};
function isHariLiburKerja(dow){const hk=perusahaan.hariKerja||6;return hk===5?(dow===0||dow===6):(dow===0);}
const ini=n=>(n||'?').split(' ').map(w=>w[0]).join('').substring(0,2).toUpperCase();
/** Sama dengan /^\d{4}-\d{2}-\d{2}$/ — tanpa regex karena dipanggil untuk setiap tanggal absensi. */
function isIsoDateStr(t){
  if(t.length!==10||t.charCodeAt(4)!==45||t.charCodeAt(7)!==45)return false;
  for(var i=0;i<10;i++){
    if(i===4||i===7)continue;
    var c=t.charCodeAt(i);
    if(c<48||c>57)return false;
  }
  return true;
}
/** Normalisasi ke YYYY-MM-DD untuk bandingkan kunci absensi / periode (hindari gagal karena sufiks T/Z). */
function toIsoDate(v){
  if(typeof v==='string'&&isIsoDateStr(v))return v;
  if(v==null||v==='')return'';
  var t=String(v).trim();
  if(t.length>=10)t=t.substring(0,10);
  if(isIsoDateStr(t))return t;
  // dd/mm/yyyy (sering dari copy-paste / input manual)
  if(/^\d{2}\/\d{2}\/\d{4}$/.test(t)){
    var p=t.split('/');
    return p[2]+'-'+p[1]+'-'+p[0];
  }
  // yyyy/mm/dd
  if(/^\d{4}\/\d{2}\/\d{2}$/.test(t)){
    var p2=t.split('/');
    return p2[0]+'-'+p2[1]+'-'+p2[2];
  }
  // dd-mm-yyyy
  if(/^\d{2}-\d{2}-\d{4}$/.test(t)){
    var p3=t.split('-');
    return p3[2]+'-'+p3[1]+'-'+p3[0];
  }
  // dd.mm.yyyy
  if(/^\d{2}\.\d{2}\.\d{4}$/.test(t)){
    var p4=t.split('.');
    return p4[2]+'-'+p4[1]+'-'+p4[0];
  }
  if(/^\d{4}-\d{2}-\d{2}$/.test(t))return t;
  var d=new Date(t);
  if(isNaN(d.getTime()))return'';
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
/** Tambah/kurang hari pada ISO YYYY-MM-DD (lokal siang, hindari geser zona). */
function addDaysIso(iso,delta){
  var t=toIsoDate(iso);
  if(!t)return'';
  var d=new Date(t+'T12:00:00');
  if(isNaN(d.getTime()))return'';
  d.setDate(d.getDate()+(delta||0));
  return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
/** Tanggal >= tgl_berhenti → sudah resign (tgl berhenti = hari pertama tidak masuk gaji). */
function isTanggalSetelahBerhenti(k,isoDate){
  var stop=toIsoDate(k&&k.tgl_berhenti);
  var d=toIsoDate(isoDate);
  return !!(stop&&d&&d>=stop);
}
/**
 * Tandai absensi dari tgl berhenti s.d. akhir periode terkait sebagai 'resign'.
 * Hari sebelum tgl berhenti tidak diubah.
 */
function applyAbsensiResign(nik,tglBerhenti){
  if(!nik)return;
  if(!absensi[nik])absensi[nik]={};
  Object.keys(absensi[nik]).forEach(function(d){
    if(absensi[nik][d]==='resign')delete absensi[nik][d];
  });
  var stop=toIsoDate(tglBerhenti);
  if(!stop)return;
  var endMax=stop;
  (periodes||[]).forEach(function(p){
    if(!p||!p.end)return;
    var e=toIsoDate(p.end);
    if(e&&e>=stop&&e>endMax)endMax=e;
  });
  var cur=new Date(stop+'T12:00:00');
  var end=new Date(endMax+'T12:00:00');
  if(isNaN(cur.getTime())||isNaN(end.getTime()))return;
  while(cur<=end){
    var iso=cur.getFullYear()+'-'+String(cur.getMonth()+1).padStart(2,'0')+'-'+String(cur.getDate()).padStart(2,'0');
    absensi[nik][iso]='resign';
    if(typeof sigajiCatatAbsensiBerubah==='function')sigajiCatatAbsensiBerubah(nik,iso);
    cur.setDate(cur.getDate()+1);
  }
}
/** Absensi berubah: tandai koreksi periode terkunci + entitas awan yang perlu dibanding. */
function sigajiTandaiAbsensiKoreksiKotor(nik,tglIso){
  sigajiBuangCacheKoreksi(nik,tglIso);
}
function sigajiCatatAbsensiBerubah(nik,tglIso){
  if(!nik||!tglIso)return;
  sigajiTandaiAbsensiKoreksiKotor(nik,tglIso);
  try{
    var dlt=(typeof window!=='undefined'&&window.sigajiCloudDelta)||null;
    if(dlt&&typeof dlt.markDirtyAbsensi==='function')dlt.markDirtyAbsensi(nik,tglIso);
  }catch(eMark){sigajiCatchWarn('js/modules/app-core.js',eMark);}
}
/**
 * Aktifkan pro-rata otomatis di periode yang memuat tgl berhenti.
 * HH = hari kerja dari awal periode s.d. sehari sebelum tgl berhenti.
 */
function syncProrataDariResign(k){
  if(!k||!k.nik)return;
  var stop=toIsoDate(k.tgl_berhenti);
  if(!stop){
    if(prorata[k.nik]){
      Object.keys(prorata[k.nik]).forEach(function(pn){
        var pr=prorata[k.nik][pn];
        if(pr&&pr.autoResign){
          pr.enabled=false;
          delete pr.autoResign;
          if(!pr.manual){pr.hh=0;}
        }
      });
    }
    applyAbsensiResign(k.nik,'');
    return;
  }
  applyAbsensiResign(k.nik,stop);
  (periodes||[]).forEach(function(p){
    if(!p||!p.nama||!p.start||!p.end)return;
    var ps=toIsoDate(p.start),pe=toIsoDate(p.end);
    if(!ps||!pe)return;
    if(stop<ps||stop>pe){
      var prOut=prorata[k.nik]&&prorata[k.nik][p.nama];
      if(prOut&&prOut.autoResign&&!prOut.manual){
        prOut.enabled=false;
        delete prOut.autoResign;
      }
      return;
    }
    var pr=getPR(k.nik,p.nama);
    if(pr.resignPrOff)return;
    var auto=prorataHkHhOtomatis(k,p);
    pr.enabled=true;
    pr.hk=auto.hk;
    pr.hh=auto.hh;
    pr.autoResign=true;
    pr.manual=false;
  });
}
/** true jika tanggal masuk jatuh di periode dan HH < HK (belum sebulan penuh). */
function karyawanMasukDiTengahPeriode(k,p){
  var masuk=toIsoDate(k&&k.masuk);
  var ps=toIsoDate(p&&p.start);
  var pe=toIsoDate(p&&p.end);
  if(!masuk||!ps||!pe||masuk<ps||masuk>pe)return false;
  var auto=prorataHkHhOtomatis(k,p);
  return auto.hk>0&&auto.hh<auto.hk;
}
/**
 * Aktifkan pro-rata otomatis di periode yang memuat tanggal masuk (tengah bulan).
 * Tidak menimpa pro-rata resign, HH/HK manual, atau jika user mematikan pro-rata.
 */
function syncProrataDariMasuk(k){
  if(!k||!k.nik)return;
  var masuk=toIsoDate(k.masuk);
  if(!masuk){
    if(prorata[k.nik]){
      Object.keys(prorata[k.nik]).forEach(function(pn){
        var pr=prorata[k.nik][pn];
        if(pr&&pr.autoMasuk){
          if(!pr.autoResign&&!pr.manual)pr.enabled=false;
          delete pr.autoMasuk;
        }
      });
    }
    return;
  }
  (periodes||[]).forEach(function(p){
    if(!p||!p.nama||!p.start||!p.end)return;
    var pr=getPR(k.nik,p.nama);
    if(pr.manual||pr.masukPrOff)return;
    if(!karyawanMasukDiTengahPeriode(k,p)){
      if(pr.autoMasuk&&!pr.autoResign){
        pr.enabled=false;
        delete pr.autoMasuk;
        if(!pr.manual){
          var autoOut=prorataHkHhOtomatis(k,p);
          pr.hk=autoOut.hk;
          pr.hh=autoOut.hh;
        }
      }
      return;
    }
    var auto=prorataHkHhOtomatis(k,p);
    pr.hk=auto.hk;
    pr.hh=auto.hh;
    if(pr.autoResign)return;
    pr.enabled=true;
    pr.autoMasuk=true;
    pr.manual=false;
  });
}
/** Tanggal masuk karyawan (ISO). Kosong = data lama, cuti bersama tetap dihitung semua. */
function tglMasukKarIso(nik){
  if(!nik)return '';
  var k=typeof sigajiKarByNik==='function'?sigajiKarByNik(nik):null;
  if(!k){
    var list=typeof karyawan!=='undefined'&&karyawan?karyawan:[];
    k=list.find(function(x){return x&&String(x.nik)===String(nik);});
  }
  return toIsoDate(k&&k.masuk);
}
function tglBerhentiKarIso(nik){
  if(!nik)return '';
  var k=typeof sigajiKarByNik==='function'?sigajiKarByNik(nik):null;
  if(!k){
    var list=typeof karyawan!=='undefined'&&karyawan?karyawan:[];
    k=list.find(function(x){return x&&String(x.nik)===String(nik);});
  }
  return toIsoDate(k&&k.tgl_berhenti);
}
/** Cuti bersama sebelum tanggal masuk tidak memotong kuota. */
function cutiBersamaSetelahMasuk(tglIso,nik){
  if(!nik)return true;
  var d=toIsoDate(tglIso);
  var masuk=tglMasukKarIso(nik);
  if(!d||!masuk)return true;
  return d>=masuk;
}
/** Cuti setelah tgl. berhenti tidak memotong kuota / UPH. */
function cutiSebelumBerhenti(tglIso,nik){
  if(!nik)return true;
  var d=toIsoDate(tglIso);
  var stop=tglBerhentiKarIso(nik);
  if(!d||!stop)return true;
  return d<stop;
}
function cutiDalamMasaKerja(tglIso,nik){
  return cutiBersamaSetelahMasuk(tglIso,nik)&&cutiSebelumBerhenti(tglIso,nik);
}
/**
 * Hak cuti tahun itu tanpa sisa tahun lalu.
 * `langsung` (default), `setelah_12bln` (UU), atau `prorata` tahun pertama.
 * @param {KaryawanPayroll|null} k
 * @param {number|string} [yr]
 */
function kuotaCutiDasar(k,yr){
  var yCuti=parseInt(String(yr||''),10)||new Date().getFullYear();
  if(k&&sigajiTahunAdaIstirahatPanjang(k,yCuti))return 0;
  return kuotaCutiDasarHitung(k,yr);
}
function kuotaCutiDasarHitung(k,yr){
  var base=Math.max(0,parseInt(String((typeof masterCuti!=='undefined'&&masterCuti&&masterCuti.kuota)||12),10)||12);
  var mode=String((typeof masterCuti!=='undefined'&&masterCuti&&masterCuti.hakBaru)||'langsung');
  if(!k||mode==='langsung')return base;
  var y=parseInt(String(yr||''),10)||new Date().getFullYear();
  var acuan=String(y)+'-12-31';
  var stop=toIsoDate(k.tgl_berhenti);
  if(stop&&stop<acuan)acuan=stop;
  var mb=masaKerjaBulanSampai(k,acuan);
  if(mode==='setelah_12bln')return mb>=12?base:0;
  if(mode==='prorata'&&mb<12)return Math.floor(base*mb/12);
  return base;
}
function cutiTerpakaiUntukKuota(nik,yr){
  if(!nik)return 0;
  var manual=typeof cutiManualTrackingYear==='function'?cutiManualTrackingYear(nik,yr):0;
  var cb=typeof countCutiBersamaTrackingYear==='function'?countCutiBersamaTrackingYear(yr,nik):0;
  return (manual||0)+(cb||0);
}
/** Tahun itu masih di jendela boot (bukan arsip yang belum dimuat). */
function sigajiCutiTahunAbsensiLengkap(yr){
  var y=parseInt(String(yr||''),10);
  if(!y)return true;
  var ct=typeof window!=='undefined'?window.sigajiCloudTables:null;
  var cut=ct&&typeof ct.archiveCutoffYm==='function'?String(ct.archiveCutoffYm()||''):'';
  if(/^\d{4}-\d{2}$/.test(cut)&&cut>String(y)+'-01')return false;
  return true;
}
function bacaSisaCutiTahunTersimpan(k,yr){
  var map=k&&k.cuti_sisa_tahun;
  if(!map||typeof map!=='object')return null;
  var key=String(yr);
  var raw=map[key];
  if(raw==null)raw=map[yr];
  if(raw==null||raw==='')return null;
  var n=parseFloat(String(raw));
  return isNaN(n)?null:Math.max(0,n);
}
/** Sisa hak dasar tahun itu (bukan tumpukan kuota). Null = jangan dikarang dari arsip kosong. */
function sisaCutiTahunUntukBawa(k,yr){
  if(!k)return 0;
  var masuk=toIsoDate(k.masuk);
  if(masuk&&parseInt(masuk.slice(0,4),10)>yr)return 0;
  var stop=toIsoDate(k.tgl_berhenti);
  if(stop&&stop<String(yr)+'-01-01')return 0;
  var tersimpan=bacaSisaCutiTahunTersimpan(k,yr);
  if(tersimpan!=null)return tersimpan;
  if(!k.nik||!sigajiCutiTahunAbsensiLengkap(yr))return 0;
  return Math.max(0,kuotaCutiDasar(k,yr)-cutiTerpakaiUntukKuota(k.nik,yr));
}
function capBawaCuti(sisa){
  var co=String((typeof masterCuti!=='undefined'&&masterCuti&&masterCuti.carryover)||'no');
  var n=Math.max(0,sisa||0);
  if(co==='max5')return Math.min(5,n);
  if(co==='yes')return n;
  return 0;
}
/** Sisa tahun lalu yang masuk kuota tahun `yr` (0 bila Carry Over = Tidak). */
function bawaCutiTahunLalu(k,yr){
  var co=String((typeof masterCuti!=='undefined'&&masterCuti&&masterCuti.carryover)||'no');
  if(!k||(co!=='yes'&&co!=='max5'))return 0;
  var y=parseInt(String(yr||''),10)||new Date().getFullYear();
  return capBawaCuti(sisaCutiTahunUntukBawa(k,y-1));
}
/**
 * Hak cuti karyawan: dasar tahun ini + sisa tahun lalu (tersimpan, atau dihitung jika tahun itu masih dimuat).
 * @param {KaryawanPayroll|null} k
 * @param {number|string} [yr]
 */
function kuotaCutiKaryawan(k,yr){
  return kuotaCutiDasar(k,yr)+bawaCutiTahunLalu(k,yr);
}
/** Jatah tahun itu seolah belum diganti istirahat panjang: dasar + sisa tahun lalu. */
function sigajiKuotaNormalTahun(k,yr){
  return kuotaCutiDasarHitung(k,yr)+bawaCutiTahunLalu(k,yr);
}
function sigajiTahunCutiDitutupPeriode(p){
  if(!p)return 0;
  var start=toIsoDate(p.start);
  var end=toIsoDate(p.end||p.bayar);
  if(!start||!end)return 0;
  var y0=parseInt(start.slice(0,4),10);
  var y1=parseInt(end.slice(0,4),10);
  var y;
  for(y=y0;y<=y1;y++){
    var dec=String(y)+'-12-31';
    if(start<=dec&&end>=dec)return y;
  }
  return 0;
}
/** Simpan sisa hak dasar per karyawan untuk tahun itu (dipakai carry-over tahun depan). */
function sigajiKunciSisaCutiTahun(yr,list){
  var y=parseInt(String(yr||''),10);
  if(!y||!sigajiCutiTahunAbsensiLengkap(y))return 0;
  var arr=list||(typeof karyawan!=='undefined'?karyawan:[]);
  var n=0;
  var i;
  for(i=0;i<(arr||[]).length;i++){
    var k=arr[i];
    if(!k||!k.nik)continue;
    if(!k.cuti_sisa_tahun||typeof k.cuti_sisa_tahun!=='object')k.cuti_sisa_tahun={};
    k.cuti_sisa_tahun[String(y)]=Math.max(0,kuotaCutiDasar(k,y)-cutiTerpakaiUntukKuota(k.nik,y));
    n++;
  }
  return n;
}
function sigajiHapusSisaCutiTahun(yr,list){
  var y=parseInt(String(yr||''),10);
  if(!y)return;
  var arr=list||(typeof karyawan!=='undefined'?karyawan:[]);
  var i;
  for(i=0;i<(arr||[]).length;i++){
    var k=arr[i];
    if(!k||!k.cuti_sisa_tahun)continue;
    delete k.cuti_sisa_tahun[String(y)];
  }
}
function sigajiKunciSisaCutiDariPeriode(p){
  var yTutup=sigajiTahunCutiDitutupPeriode(p);
  if(yTutup)sigajiKunciSisaCutiTahun(yTutup);
  var meta=typeof sigajiPeriodePayrollMeta==='function'?sigajiPeriodePayrollMeta(p):null;
  if(meta&&meta.year){
    var prev=meta.year-1;
    if(prev&&prev!==yTutup)sigajiKunciSisaCutiTahun(prev);
  }
}
// Cuti bersama mengurangi kuota (NEW v9). `nik` opsional: skip hari sebelum tgl masuk.
/** Hari kerja yang tercatat sebagai cuti bersama di kalender libur. */
function isHariCutiBersamaKerja(tglIso){
  var d=toIsoDate(tglIso);
  if(!d)return false;
  var l=(hariLibur||[]).find(function(x){return toIsoDate(x.tgl)===d&&x.tipe==='cuti-bersama';});
  if(!l)return false;
  return !isHariLiburKerja(new Date(d+'T12:00:00').getDay());
}
/** UU 27/2026 Pasal 313: berlaku sejak diundangkan. Pasal 118 ayat (6) mulai tanggal ini. */
function cutiBersamaTidakPotongSejak(){return '2026-10-28';}
/** Memotong jatah hanya sebelum 28 Oktober 2026, dan hanya bila sakelar Master nyala. */
function cutiBersamaTanggalMemotongKuota(tglIso){
  if(typeof masterCuti==='undefined'||!masterCuti||masterCuti.cbPotong===false)return false;
  var d=toIsoDate(tglIso);
  if(!d||d>=cutiBersamaTidakPotongSejak())return false;
  return isHariCutiBersamaKerja(d);
}
function countCutiBersama(yr,nik,sampaiIso){
  if(!masterCuti.cbPotong)return 0;
  const y=String(yr);
  const sampai=toIsoDate(sampaiIso);
  return hariLibur.filter(function(l){
    if(l.tipe!=='cuti-bersama')return false;
    const t=toIsoDate(l.tgl);
    if(!t||!t.startsWith(y))return false;
    if(sampai&&t>sampai)return false;
    if(!cutiDalamMasaKerja(t,nik))return false;
    return cutiBersamaTanggalMemotongKuota(t);
  }).length;
}
/** Cuti bersama di tahun `yr` plus hari libur cuti-bersama di tahun sebelumnya yang jatuh dalam periode gaji (penyilang tahun). */
function countCutiBersamaUntukTahunDanPeriode(yr,periode,nik){
  var sampai=toIsoDate(periode&&periode.end);
  var n=countCutiBersama(yr,nik,sampai);
  if(!periode||!periode.start||!periode.end||!masterCuti.cbPotong)return n;
  var y=String(yr);
  var s=toIsoDate(periode.start),e=toIsoDate(periode.end);
  if(!s||!e||!(e>=y+'-01-01'&&s<=y+'-12-31'))return n;
  var extra=hariLibur.filter(function(l){
    if(l.tipe!=='cuti-bersama')return false;
    var t=toIsoDate(l.tgl);
    if(!t||t<s||t>e)return false;
    if(t.startsWith(y))return false;
    if(!cutiBersamaTanggalMemotongKuota(t))return false;
    if(!(t<y+'-01-01'))return false;
    if(!cutiDalamMasaKerja(t,nik))return false;
    return true;
  }).length;
  return n+extra;
}
/** Supaya absensi "C" di hari cuti bersama tidak dihitung lagi sebagai cuti pribadi.
 *  Sakelar mati: perusahaan tidak menerapkan cuti bersama, jadi absen C adalah cuti pribadi.
 *  Sakelar nyala: hari itu bukan cuti pribadi. Sejak 28 Oktober 2026 jatah tetap tidak berkurang. */
function isCutiBersamaPotongKuotaTgl(tglIso){
  var d=toIsoDate(tglIso);
  if(!d)return false;
  if(typeof masterCuti==='undefined'||!masterCuti||masterCuti.cbPotong===false)return false;
  if(d>=cutiBersamaTidakPotongSejak())return isHariCutiBersamaKerja(d);
  return cutiBersamaTanggalMemotongKuota(d);
}
/** Cuti dari absensi yang memakai kuota (hari cuti bersama di absen sebagai C tidak dihitung ganda). */
/** Karyawan per NIK (= karyawan.find pertama) tanpa memindai seluruh daftar tiap panggilan. */
var __sigajiKarIdx={arr:null,map:null};
function sigajiKarByNik(nik){
  if(typeof karyawan==='undefined'||!karyawan)return null;
  if(__sigajiKarIdx.arr!==karyawan){__sigajiKarIdx.arr=karyawan;__sigajiKarIdx.map=null;}
  var m=__sigajiKarIdx.map;
  var i=m?m.get(nik):undefined;
  if(i!==undefined&&karyawan[i]&&karyawan[i].nik===nik)return karyawan[i];
  m=new Map();
  for(var j=0;j<karyawan.length;j++){
    var x=karyawan[j];
    if(x&&!m.has(x.nik))m.set(x.nik,j);
  }
  __sigajiKarIdx.map=m;
  i=m.get(nik);
  return i!==undefined?karyawan[i]:null;
}
/** Absensi satu karyawan dikelompokkan per bulan (YYYY-MM → [[tglIso,status]]) — untuk satu kali hitung saja. */
function sigajiAbsensiIndex(nik){
  var ab=absensi[nik]||{};
  var by=new Map();
  for(var raw in ab){
    if(!Object.prototype.hasOwnProperty.call(ab,raw))continue;
    var d=toIsoDate(raw);
    if(!d)continue;
    var ym=d.substring(0,7);
    var b=by.get(ym);
    if(!b){b=[];by.set(ym,b);}
    b.push([d,ab[raw]]);
  }
  return by;
}
/** Entri indeks di bulan-bulan yang beririsan dengan [s,e] — pemanggil tetap menyaring per tanggal. */
function sigajiAbsensiInRange(idx,s,e){
  var out=[];
  if(!/^\d{4}-\d{2}/.test(String(s||''))||!/^\d{4}-\d{2}/.test(String(e||''))){
    idx.forEach(function(b){for(var i=0;i<b.length;i++)out.push(b[i]);});
    return out;
  }
  var y=parseInt(s.substring(0,4),10),m=parseInt(s.substring(5,7),10);
  var last=e.substring(0,7);
  for(var guard=0;guard<1200;guard++){
    var ym=y+'-'+String(m).padStart(2,'0');
    if(ym>last)break;
    var b=idx.get(ym);
    if(b)for(var i=0;i<b.length;i++)out.push(b[i]);
    if(++m>12){m=1;y++;}
  }
  return out;
}
function cutiManualRange(nik,from,to,idx){
  var a=toIsoDate(from),b=toIsoDate(to);
  if(!a||!b||b<a)return 0;
  const ents=idx?sigajiAbsensiInRange(idx,a,b):Object.entries(absensi[nik]||{});
  return ents.filter(function(ent){
    var dn=toIsoDate(ent[0]);
    return dn>=a&&dn<=b&&ent[1]==='cuti'&&!isCutiBersamaPotongKuotaTgl(dn)&&cutiDalamMasaKerja(dn,nik);
  }).length;
}
function cutiManual(nik,yr,idx){
  const pfx=String(yr);
  if(idx&&idx.cutiManual&&idx.cutiManual.has(pfx))return idx.cutiManual.get(pfx);
  const n=cutiManualRange(nik,pfx+'-01-01',pfx+'-12-31',idx);
  if(idx)(idx.cutiManual||(idx.cutiManual=new Map())).set(pfx,n);
  return n;
}
/** Ambil daftar rentang tanggal "ekor tahun lalu" yang termasuk dalam periode gaji yang menyilang tahun `yr`. */
function getCrossYearTailRanges(yr){
  const y=String(yr);
  const yearStart=y+'-01-01';
  const tails=[];
  // Hitung "tanggal sebelum 1 Jan" dengan aman pakai Date
  const prevDay=(function(){
    const d=new Date(yearStart+'T12:00:00');
    d.setDate(d.getDate()-1);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  })();
  (periodes||[]).forEach(function(p){
    const s=toIsoDate(p&&p.start),e=toIsoDate(p&&p.end);
    if(!s||!e)return;
    if(!(s<yearStart&&e>=yearStart))return;
    const tailStart=s;
    const tailEnd=e<yearStart?e:prevDay;
    if(tailStart<=tailEnd)tails.push({start:tailStart,end:tailEnd});
  });
  return tails;
}
/** Manual cuti untuk Tracking tahun `yr`: cuti di tahun `yr` + cuti di "ekor tahun lalu" yang masuk periode gaji silang tahun `yr`. */
function cutiManualTrackingYear(nik,yr){
  const y=String(yr);
  let n=cutiManual(nik,yr);
  const tails=getCrossYearTailRanges(yr);
  if(!tails.length)return n;
  const ab=absensi[nik]||{};
  for(const raw of Object.keys(ab)){
    if(ab[raw]!=='cuti')continue;
    const d=toIsoDate(raw);
    if(!d||d>=y+'-01-01')continue;
    if(isCutiBersamaPotongKuotaTgl(d))continue;
    if(!cutiDalamMasaKerja(d,nik))continue;
    for(const r of tails){
      if(d>=r.start&&d<=r.end){n++;break;}
    }
  }
  return n;
}
/** Cuti bersama untuk Tracking tahun `yr`: CB tahun `yr` + CB di ekor tahun lalu yang masuk periode silang tahun `yr`. */
function countCutiBersamaTrackingYear(yr,nik){
  let n=countCutiBersama(yr,nik);
  const tails=getCrossYearTailRanges(yr);
  if(!tails.length||!masterCuti.cbPotong)return n;
  const y=String(yr);
  const extra=hariLibur.filter(function(l){
    if(l.tipe!=='cuti-bersama')return false;
    const d=toIsoDate(l.tgl);
    if(!d||d>=y+'-01-01')return false;
    if(!cutiBersamaTanggalMemotongKuota(d))return false;
    if(!cutiDalamMasaKerja(d,nik))return false;
    return tails.some(function(r){return d>=r.start&&d<=r.end;});
  }).length;
  return n+extra;
}
/**
 * Cuti manual untuk tahun kuota `tahun`, plus hari cuti di tahun sebelumnya yang masih dalam
 * rentang periode gaji bila periode beririsan dengan kalender `tahun` (mis. 29 Des 2025–27 Jan 2026
 * untuk tampilan kuota 2026: hari Des 2025 di dalam rentang ikut terhitung).
 */
function cutiManualUntukTahunDanPeriode(nik,tahun,periode,idx){
  const y=String(tahun);
  if(!periode||!periode.start||!periode.end)return cutiManual(nik,tahun,idx);
  const s=toIsoDate(periode.start),e=toIsoDate(periode.end);
  const yearStart=y+'-01-01';
  const yearEnd=y+'-12-31';
  const sampai=e&&e<yearEnd?e:yearEnd;
  let n=cutiManualRange(nik,yearStart,sampai,idx);
  if(!s||!e||!(e>=yearStart&&s<=yearEnd))return n;
  const ents=idx?sigajiAbsensiInRange(idx,s,e):Object.entries(absensi[nik]||{});
  for(const ent of ents){
    if(ent[1]!=='cuti')continue;
    const d=toIsoDate(ent[0]);
    if(!d)continue;
    if(isCutiBersamaPotongKuotaTgl(d))continue;
    if(d<s||d>e)continue;
    if(!cutiDalamMasaKerja(d,nik))continue;
    if(d.startsWith(y))continue;
    if(d<y+'-01-01')n++;
  }
  return n;
}
const cutiTerpakai=(nik,yr)=>cutiManual(nik,yr)+countCutiBersama(yr,nik);
/**
 * Rincian tanggal cuti satu karyawan untuk tahun kuota `yr` — isi modal "Saldo Cuti".
 * Angkanya sengaja direkonsiliasi dengan penghitung yang dipakai kolom saldo:
 * `opts.tracking` true memakai basis cutiManualTrackingYear + countCutiBersamaTrackingYear
 * (ikut ekor periode gaji tahun lalu), false memakai cutiManual + countCutiBersama.
 * @param {string} nik
 * @param {number|string} yr
 * @param {{ tracking?: boolean }} [opts]
 * @returns {RincianCuti}
 */
function rincianCutiTahun(nik,yr,opts){
  opts=opts||{};
  const y=String(yr);
  const tails=opts.tracking?getCrossYearTailRanges(yr):[];
  const dalamLingkup=function(d){
    if(!d)return false;
    if(d.startsWith(y))return true;
    if(!(d<y+'-01-01'))return false;
    return tails.some(function(r){return d>=r.start&&d<=r.end;});
  };
  /** @type {Record<string, RincianCutiItem>} */
  const byTgl={};
  const entri=function(d){
    if(!byTgl[d]){
      byTgl[d]={
        tgl:d,
        hariKerja:!isHariLiburKerja(new Date(d+'T12:00:00').getDay()),
        cutiBersama:false,
        namaLibur:'',
        diAbsensi:false,
        tahunLalu:!d.startsWith(y),
        hitung:'tidak',
      };
    }
    return byTgl[d];
  };
  (hariLibur||[]).forEach(function(l){
    if(!l||l.tipe!=='cuti-bersama')return;
    const d=toIsoDate(l.tgl);
    if(!dalamLingkup(d))return;
    if(!cutiDalamMasaKerja(d,nik))return;
    const it=entri(d);
    it.cutiBersama=true;
    it.namaLibur=l.nama||'Cuti Bersama';
  });
  const ab=absensi[nik]||{};
  Object.keys(ab).forEach(function(raw){
    if(ab[raw]!=='cuti')return;
    const d=toIsoDate(raw);
    if(!dalamLingkup(d))return;
    if(!cutiDalamMasaKerja(d,nik))return;
    entri(d).diAbsensi=true;
  });
  const items=Object.keys(byTgl).sort().map(function(d){return byTgl[d];});
  let manual=0,cb=0;
  items.forEach(function(it){
    // Cuti bersama yang jatuh di hari kerja dipotong dari kuota lewat master hari libur,
    // jadi tanggal itu tidak boleh dihitung ulang sebagai cuti manual walau diabsen "C".
    if(it.cutiBersama&&it.hariKerja&&cutiBersamaTanggalMemotongKuota(it.tgl)){it.hitung='cuti_bersama';cb++;}
    else if(it.cutiBersama&&it.hariKerja&&isCutiBersamaPotongKuotaTgl(it.tgl)){it.hitung='tidak';}
    else if(it.diAbsensi){it.hitung='manual';manual++;}
  });
  return{items:items,manual:manual,cb:cb,total:manual+cb};
}
const masaKerjaBulan=k=>Math.floor((Date.now()-new Date(k.masuk||'2020-01-01').getTime())/(86400000*30.44));
/** Masa kerja kalender (bulan penuh) sampai tanggal acuan — untuk THR memakai hari raya, bukan hari ini. */
function masaKerjaBulanSampai(k,sampaiIso){
  if(!k)return 0;
  var start=new Date(String(k.masuk||'2020-01-01').slice(0,10)+'T12:00:00');
  var iso=String(sampaiIso||'').slice(0,10);
  var end=/^\d{4}-\d{2}-\d{2}$/.test(iso)?new Date(iso+'T12:00:00'):new Date();
  if(isNaN(start.getTime())||isNaN(end.getTime())||end<start)return 0;
  var m=(end.getFullYear()-start.getFullYear())*12+(end.getMonth()-start.getMonth());
  if(end.getDate()<start.getDate())m--;
  return Math.max(0,m);
}
/** Jumlah bulan bekerja di tahun pajak (inklusif), max 12 — plafon biaya jabatan Rp500.000/bulan. */
function bulanKerjaPajakTahun(k,thn,tglAkhirIso){
  var y=parseInt(String(thn||''),10);
  if(!y)y=new Date().getFullYear();
  var y0=y+'-01-01';
  var y1=y+'-12-31';
  var masuk=toIsoDate(k&&k.masuk)||y0;
  var stop=toIsoDate(k&&k.tgl_berhenti);
  var akhir=toIsoDate(tglAkhirIso)||y1;
  var start=masuk>y0?masuk:y0;
  var end=akhir;
  if(stop&&stop<end)end=stop;
  if(end>y1)end=y1;
  if(!start||!end||end<start)return 1;
  var s=new Date(start+'T12:00:00');
  var e=new Date(end+'T12:00:00');
  var m=(e.getFullYear()-s.getFullYear())*12+(e.getMonth()-s.getMonth())+1;
  var saldo=getPphYtdAwal(k,y);
  if(saldo.sd_bulan>0&&!saldo.tidak_ada&&saldo.sumber!=='manual'&&(saldo.bruto>0||saldo.pph>0||saldo.iuran_jht_jp>0)){
    var masukBln=parseInt(String(start).slice(5,7),10)||1;
    var masukThn=parseInt(String(start).slice(0,4),10)||y;
    var blnMasukPerusahaan=masukThn===y?masukBln:1;
    var extra=Math.min(saldo.sd_bulan,Math.max(0,blnMasukPerusahaan-1));
    m+=extra;
  }
  return Math.max(1,Math.min(12,m));
}
/** Masa pajak Desember = bulan tanggal bayar (bukan tanggal selesai / tipe periode). */
function periodePakaiRekonsiliasiTahunan(p){
  if(!p)return false;
  var t=typeof sigajiTanggalAcuanPeriode==='function'
    ?sigajiTanggalAcuanPeriode(p)
    :String(p.bayar||p.end||p.start||'').slice(0,10);
  var m=parseInt(String(t||'').slice(5,7),10);
  return m===12;
}
var __sigajiHkCache=new Map();
function hariKerjaRange(s,e){
  var hl='';
  for(var i=0;i<hariLibur.length;i++)hl+=(hariLibur[i]&&hariLibur[i].tgl)+',';
  var ck=s+'|'+e+'|'+(perusahaan.hariKerja||6)+'|'+hl;
  var hit=__sigajiHkCache.get(ck);
  if(hit!==undefined)return hit;
  var n=hariKerjaRangeCompute(s,e);
  if(__sigajiHkCache.size>2000)__sigajiHkCache.clear();
  __sigajiHkCache.set(ck,n);
  return n;
}
function hariKerjaRangeCompute(s,e){const sd=new Date(s),ed=new Date(e);let c=0;for(let d=new Date(sd);d<=ed;d.setDate(d.getDate()+1)){const dow=d.getDay();const ds=d.toISOString().split('T')[0];if(!isHariLiburKerja(dow)&&!isHL(ds))c++;}return c;}
/** Status 1/2 sakit & 1/2 izin bernilai 0,5 hari — sama seperti dasar potongan gaji. */
function isStatusSetengahHari(st){return st==='setengah_sakit'||st==='setengah_ijin';}
function bobotHariAbsen(st){return isStatusSetengahHari(st)?.5:1;}
/** 0,5 → "0,5" · 2 → "2" · 0 → "" (untuk sel rekap yang dikosongkan) */
function fmtHariAbsen(n,kosongkanNol){
  var v=Math.round((Number(n)||0)*10)/10;
  if(!v)return kosongkanNol===false?'0':'';
  return Number.isInteger(v)?String(v):String(v).replace('.',',');
}
function hariHadirBulan(nik,yr,bln){const pfx=`${yr}-${String(bln).padStart(2,'0')}-`;return Object.entries(absensi[nik]||{}).filter(([d,s])=>d.startsWith(pfx)&&s==='hadir').length;}
/** Frekuensi bayar (harian/mingguan/bulanan). Default karyawan lama: bulanan. */
function normalizeSiklusGaji(v){
  if(typeof sigajiNormalizeSiklusGaji==='function')return sigajiNormalizeSiklusGaji(v);
  var s=String(v==null?'':v).toLowerCase().replace(/[\s-]+/g,'_');
  if(s==='harian'||s==='daily'||s==='hari')return'harian';
  if(s==='mingguan'||s==='weekly'||s==='minggu'||s==='dua_mingguan'||s==='2_mingguan'||s==='biweekly'||s==='dua_minggu'||s==='2mingguan')return'mingguan';
  return'bulanan';
}
function siklusHariKalender(s,e){
  var a=String(s||'').slice(0,10);
  var b=String(e||'').slice(0,10);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(a)||!/^\d{4}-\d{2}-\d{2}$/.test(b))return 30;
  var sd=new Date(a+'T12:00:00');
  var ed=new Date(b+'T12:00:00');
  if(isNaN(sd.getTime())||isNaN(ed.getTime())||ed<sd)return 30;
  return Math.round((ed.getTime()-sd.getTime())/86400000)+1;
}
function siklusUnitPeriode(siklus,p){
  var days=siklusHariKalender(p&&p.start,p&&p.end);
  if(siklus==='mingguan')return Math.max(1,Math.round(days/7));
  return 1;
}
/** Hari kerja berstatus hadir (default kosong = hadir, sama seperti grid absensi). */
function hariHadirUntukUpahHarian(nik,s,e,k){
  var abs=(typeof absensi!=='undefined'&&absensi&&absensi[nik])||{};
  var n=0;
  var sd=new Date(s),ed=new Date(e);
  var masuk=k&&k.masuk?String(k.masuk).slice(0,10):'';
  var stop=k&&k.tgl_berhenti?String(k.tgl_berhenti).slice(0,10):'';
  for(var d=new Date(sd);d<=ed;d.setDate(d.getDate()+1)){
    var dow=d.getDay();
    var ds=d.toISOString().split('T')[0];
    if(isHariLiburKerja(dow)||isHL(ds))continue;
    if(masuk&&ds<masuk)continue;
    if(stop&&ds>=stop)continue;
    if(sigajiDalamIstirahatPanjang(k,ds)){n+=1;continue;}
    var st=abs[ds]||'hadir';
    if(st==='libur'||st==='libnas'||st==='resign')continue;
    if(st==='hadir')n+=1;
    else if(isStatusSetengahHari(st))n+=0.5;
  }
  return n;
}
function gapokKontrakSebulan(k,p,siklus){
  siklus=siklus||normalizeSiklusGaji(k&&k.siklus_gaji);
  var rate=Math.round(sigajiRp(k&&k.gapok));
  var hk=(typeof perusahaan!=='undefined'&&perusahaan&&perusahaan.hariKerja)||6;
  if(typeof siklusBpjsUpahSebulan==='function')return siklusBpjsUpahSebulan(siklus,rate,hk);
  if(siklus==='harian')return Math.round(rate*(hk===5?21:25));
  if(siklus==='mingguan')return Math.round((rate/(hk===5?5:6))*(hk===5?21:25));
  return rate;
}
/** Tarif × unit dalam periode gaji (satu masa pajak). Harian tidak dikali prorata lagi. */
function gapokEffDariSiklus(k,p,prF){
  var siklus=normalizeSiklusGaji(k&&k.siklus_gaji);
  var rate=Math.round(sigajiRp(k&&k.gapok));
  var pf=prF==null?1:prF;
  if(typeof siklusBuildPays==='function'&&(siklus==='harian'||siklus==='mingguan')){
    var hk=(typeof perusahaan!=='undefined'&&perusahaan&&perusahaan.hariKerja)||6;
    var libur=typeof liburSetFrom==='function'?liburSetFrom(typeof hariLibur!=='undefined'?hariLibur:[]):{};
    var abs=(typeof absensi!=='undefined'&&k&&k.nik&&absensi[k.nik])||{};
    var pays=siklusBuildPays(k,p,hk,libur,abs);
    var tot=pays.reduce(function(s,x){return s+Math.round(x.upah||0);},0);
    if(siklus!=='harian')tot=Math.round(tot*pf);
    return{gapokEff:tot,siklus:siklus,units:pays.length,pays:pays};
  }
  if(siklus==='harian'){
    var hh=hariHadirUntukUpahHarian(k&&k.nik,p&&p.start,p&&p.end,k);
    return{gapokEff:Math.round(rate*hh),siklus:siklus,units:hh,pays:[]};
  }
  if(siklus==='mingguan'){
    var units=siklusUnitPeriode(siklus,p);
    return{gapokEff:Math.round(rate*units*pf),siklus:siklus,units:units,pays:[]};
  }
  return{gapokEff:Math.round(rate*pf),siklus:siklus,units:1,pays:[]};
}
function jumlahTunjanganTetap(k){
  return (k&&k.tunjangan||[]).filter(function(t){
    var tp=t&&t.tipe;
    return tp==='tetap'||tp==='tetap_no_bpjs';
  }).reduce(function(s,t){return s+sigajiRp(t.nilai);},0);
}
/** Dasar upah lembur sebulan: gaji pokok + tunjangan tetap (PP 35/2021). Harian = upah sehari ×25 (6 hari) atau ×21 (5 hari). */
function dasarUpahLemburSebulan(k){
  var siklus=normalizeSiklusGaji(k&&k.siklus_gaji);
  var gapok=sigajiRp(k&&k.gapok);
  var tetap=jumlahTunjanganTetap(k);
  if(siklus==='harian'){
    var hkL=(typeof perusahaan!=='undefined'&&perusahaan&&perusahaan.hariKerja)||6;
    return Math.round(gapok*(hkL===5?21:25)+tetap);
  }
  if(siklus==='mingguan'){
    var sebulan=typeof gapokKontrakSebulan==='function'?gapokKontrakSebulan(k,null,siklus):gapok;
    return Math.round(sebulan+tetap);
  }
  return Math.round(gapok+tetap);
}
function upahPerJamDariSiklus(k){
  return dasarUpahLemburSebulan(k)/173;
}
function lemburTanggalDalamPeriode(tgl,p){
  var t=toIsoDate(tgl);
  var ps=toIsoDate(p&&p.start);
  var pe=toIsoDate(p&&p.end);
  if(!t||!ps||!pe)return false;
  return t>=ps&&t<=pe;
}
function lemburHariLiburAtauIstirahat(tgl){
  var t=toIsoDate(tgl);
  if(!t)return false;
  if(typeof isHL==='function'&&isHL(t))return true;
  var dt=new Date(t+'T12:00:00');
  if(isNaN(dt.getTime()))return false;
  return isHariLiburKerja(dt.getDay());
}
/**
 * Uang lembur satu entri.
 * Hari kerja: jam pertama (termasuk pecahan di bawah 1 jam) = 1,5×, sisanya 2×.
 * Hari istirahat/libur resmi (PP 35/2021): 2× untuk 7 jam pertama (6 hari kerja/minggu) atau 8 jam (5 hari),
 * jam berikutnya 3× lalu 4×.
 */
function uangLemburEntri(jam,upj,tgl){
  var j=parseFloat(String(jam))||0;
  if(j<=0||!(upj>0))return 0;
  var h=0;
  if(tgl&&lemburHariLiburAtauIstirahat(tgl)){
    var hkMinggu=(typeof perusahaan!=='undefined'&&perusahaan&&perusahaan.hariKerja)||6;
    var n2=hkMinggu<=5?8:7;
    var a=Math.min(j,n2);
    h+=a*upj*2;
    if(j>n2)h+=Math.min(j-n2,1)*upj*3;
    if(j>n2+1)h+=(j-n2-1)*upj*4;
  }else{
    var pertama=Math.min(j,1);
    h+=pertama*upj*1.5;
    if(j>1)h+=(j-1)*upj*2;
  }
  return Math.round(h);
}
function uangLemburKaryawanPeriode(nik,k,p){
  var upj=upahPerJamDariSiklus(k);
  var list=(typeof lembur!=='undefined'&&lembur&&lembur[nik])||[];
  var s=0,i,r;
  for(i=0;i<list.length;i++){
    r=list[i];
    if(!lemburTanggalDalamPeriode(r&&r.tanggal,p))continue;
    s+=uangLemburEntri(r.jam,upj,r.tanggal);
  }
  return s;
}
/** Pasal 116: peringatan saja, hanya lembur hari kerja. Hari istirahat memakai Pasal 125 dan tidak masuk batas 4 jam atau 18 jam. Jam yang sudah dikerjakan tetap dibayar. */
function peringatanLemburPasal116(entries){
  var byDay={};
  var list=entries||[];
  var i;
  for(i=0;i<list.length;i++){
    var d=toIsoDate(list[i]&&list[i].tanggal);
    var jam=parseFloat(String(list[i]&&list[i].jam))||0;
    if(!d||jam<=0)continue;
    if(lemburHariLiburAtauIstirahat(d))continue;
    byDay[d]=(byDay[d]||0)+jam;
  }
  var msgs=[];
  var weeks={};
  Object.keys(byDay).forEach(function(d){
    if(byDay[d]>4)msgs.push(d+': '+byDay[d]+' jam (batas 4 jam/hari)');
    var dt=new Date(d+'T12:00:00');
    var day=dt.getDay();
    var mundur=day===0?6:day-1;
    var mon=new Date(dt.getTime());
    mon.setDate(dt.getDate()-mundur);
    var key=mon.getFullYear()+'-'+String(mon.getMonth()+1).padStart(2,'0')+'-'+String(mon.getDate()).padStart(2,'0');
    weeks[key]=(weeks[key]||0)+byDay[d];
  });
  Object.keys(weeks).forEach(function(w){
    if(weeks[w]>18)msgs.push('minggu '+w+': '+weeks[w]+' jam (batas 18 jam/minggu)');
  });
  return msgs;
}
/** 30 hari kalender sejak tanggal mulai, inklusif. */
function sigajiIstirahatPanjangRentang(k){
  var mulai=toIsoDate(k&&k.istirahat_panjang_mulai);
  if(!mulai)return null;
  var dt=new Date(mulai+'T12:00:00');
  if(isNaN(dt.getTime()))return null;
  dt.setDate(dt.getDate()+29);
  var selesai=dt.getFullYear()+'-'+String(dt.getMonth()+1).padStart(2,'0')+'-'+String(dt.getDate()).padStart(2,'0');
  return {mulai:mulai,selesai:selesai};
}
function sigajiIstirahatPanjangSejak(){return '2026-10-28';}
function sigajiIstirahatPanjangPakaiUu(k){
  var mulai=toIsoDate(k&&k.istirahat_panjang_mulai);
  return !!mulai&&mulai>=sigajiIstirahatPanjangSejak();
}
function sigajiDalamIstirahatPanjang(k,tglIso){
  if(!sigajiIstirahatPanjangPakaiUu(k))return false;
  var r=sigajiIstirahatPanjangRentang(k);
  var d=toIsoDate(tglIso);
  if(!r||!d)return false;
  return d>=r.mulai&&d<=r.selesai;
}
function sigajiTahunAdaIstirahatPanjang(k,yr){
  if(!sigajiIstirahatPanjangPakaiUu(k))return false;
  var mulai=toIsoDate(k&&k.istirahat_panjang_mulai);
  var y=parseInt(String(yr||''),10);
  if(!y)return false;
  return y===parseInt(mulai.slice(0,4),10);
}
/** Tanggal cuti jatuh sebelum mulai istirahat panjang, di tahun yang sama. */
function sigajiCutiTetapDalamKuotaIstirahat(k,tglIso){
  if(!sigajiIstirahatPanjangPakaiUu(k))return false;
  var mulai=toIsoDate(k&&k.istirahat_panjang_mulai);
  var d=toIsoDate(tglIso);
  if(!mulai||!d)return false;
  if(parseInt(d.slice(0,4),10)!==parseInt(mulai.slice(0,4),10))return false;
  return d<mulai;
}
/** Hari cuti kerja sebelum tanggal mulai, sampai `sampaiIso` inklusif. */
function sigajiCutiKerjaSebelumIstirahat(nik,k,sampaiIso,idx){
  if(!sigajiIstirahatPanjangPakaiUu(k))return 0;
  var mulai=toIsoDate(k&&k.istirahat_panjang_mulai);
  var batas=toIsoDate(sampaiIso);
  if(!mulai||!batas||!nik)return 0;
  var y=mulai.slice(0,4);
  var masuk=toIsoDate(k.masuk);
  var stop=toIsoDate(k.tgl_berhenti);
  var entries=idx?sigajiAbsensiInRange(idx,y+'-01-01',batas):Object.entries((typeof absensi!=='undefined'&&absensi&&absensi[nik])||{});
  var n=0;
  entries.forEach(function(ent){
    if(ent[1]!=='cuti')return;
    var d=toIsoDate(ent[0]);
    if(!d||d.slice(0,4)!==y||d>=mulai||d>batas)return;
    if(masuk&&d<masuk)return;
    if(stop&&d>=stop)return;
    var dow=new Date(d+'T12:00:00').getDay();
    if(typeof isHariLiburKerja==='function'&&isHariLiburKerja(dow))return;
    if(typeof isHL==='function'&&isHL(d))return;
    n++;
  });
  return n;
}
function sigajiCatatanCutiIstirahat(k,yr){
  if(!k||!sigajiTahunAdaIstirahatPanjang(k,yr))return '';
  var mulai=toIsoDate(k.istirahat_panjang_mulai);
  var sampai=addDaysIso(mulai,-1);
  var sebelum=sigajiCutiKerjaSebelumIstirahat(k.nik,k,sampai);
  var normal=sigajiKuotaNormalTahun(k,yr);
  var lindungi=Math.min(sebelum,Math.max(0,normal));
  var luar=Math.max(0,sebelum-Math.max(0,normal));
  if(!lindungi&&!luar)return '';
  var teks='';
  if(lindungi)teks=lindungi+' hari sebelum istirahat panjang tidak menjadi utang.';
  if(luar)teks+=(teks?' ':'')+luar+' hari di luar jatah tetap dipotong.';
  return teks;
}
function sigajiIstirahatPanjangBelumLimaTahun(k){
  var mulai=toIsoDate(k&&k.istirahat_panjang_mulai);
  if(!mulai||!toIsoDate(k&&k.masuk))return false;
  return masaKerjaBulanSampai(k,mulai)<60;
}
function sigajiMasaKerjaBulanKaryawan(k){
  if(!k||!toIsoDate(k.masuk))return null;
  return masaKerjaBulanSampai(k,toIsoDate(k.tgl_berhenti)||undefined);
}
function sigajiMasaKerjaSingkat(k){
  var n=sigajiMasaKerjaBulanKaryawan(k);
  if(n==null)return '—';
  var th=Math.floor(n/12);
  var bl=n%12;
  if(n<=0)return '< 1 bln';
  if(th<=0)return bl+' bln';
  if(bl<=0)return th+' thn';
  return th+' thn '+bl+' bln';
}
function sigajiMasaKerjaKalimat(k){
  var n=sigajiMasaKerjaBulanKaryawan(k);
  if(n==null)return '';
  var th=Math.floor(n/12);
  var bl=n%12;
  var inti;
  if(n<=0)inti='kurang dari 1 bulan';
  else if(th<=0)inti=bl+' bulan';
  else if(bl<=0)inti=th+' tahun';
  else inti=th+' tahun '+bl+' bulan';
  if(toIsoDate(k.tgl_berhenti))return 'Bekerja '+inti+' sampai tanggal berhenti.';
  return 'Sudah bekerja '+inti+'.';
}
function sigajiSisaCutiAngka(k,yr,kuota,terpakai){
  var sisa=(kuota||0)-(terpakai||0);
  if(sigajiTahunAdaIstirahatPanjang(k,yr))return Math.max(0,sisa);
  return sisa;
}
/**
 * HK = hari kerja seluruh periode.
 * HH = hari kerja sejak tanggal masuk (atau awal periode) sampai akhir periode,
 * atau sehari sebelum tanggal berhenti bila resign jatuh di periode ini.
 */
function prorataHkHhOtomatis(k,p){
  var ps=toIsoDate(p&&p.start);
  var pe=toIsoDate(p&&p.end);
  var hk=ps&&pe?hariKerjaRange(ps,pe):0;
  var hhStart=ps;
  var hhEnd=pe;
  var masuk=toIsoDate(k&&k.masuk);
  var stop=toIsoDate(k&&k.tgl_berhenti);
  if(masuk&&ps&&masuk>ps)hhStart=masuk;
  if(masuk&&pe&&masuk>pe)hhEnd='';
  if(stop&&ps&&pe&&hhEnd&&stop>=ps&&stop<=pe){
    var last=addDaysIso(stop,-1);
    if(!last||(hhStart&&last<hhStart))hhEnd='';
    else if(pe&&last<pe)hhEnd=last;
  }
  var hh=0;
  if(hhStart&&hhEnd&&hhEnd>=hhStart)hh=hariKerjaRange(hhStart,hhEnd);
  if(hk>0&&hh>hk)hh=hk;
  return {hk:hk,hh:hh};
}
function sigajiRefreshProrataOtomatis(nik,pN){
  var pr=getPR(nik,pN);
  if(pr.manual)return pr;
  var k=(typeof karyawan!=='undefined'&&karyawan?karyawan:[]).find(function(x){return x&&String(x.nik)===String(nik);});
  var p=(typeof periodes!=='undefined'&&periodes?periodes:[]).find(function(x){return x&&x.nama===pN;});
  if(!p&&typeof PA==='function')p=PA();
  if(!k||!p)return pr;
  var auto=prorataHkHhOtomatis(k,p);
  pr.hk=auto.hk;
  pr.hh=auto.hh;
  return pr;
}
function getPR(nik,pN){if(!prorata[nik])prorata[nik]={};if(!prorata[nik][pN]){var k0=(typeof karyawan!=='undefined'&&karyawan?karyawan:[]).find(function(x){return x&&String(x.nik)===String(nik);});var p0=(typeof periodes!=='undefined'&&periodes?periodes:[]).find(function(x){return x&&x.nama===pN;});if(!p0&&typeof PA==='function')p0=PA();var auto=prorataHkHhOtomatis(k0||{nik:nik},p0||{});prorata[nik][pN]={enabled:false,hk:auto.hk||0,hh:auto.hh||0,manual:false};}return prorata[nik][pN];}
function setPREnabled(nik,pN,v){
  var pr=getPR(nik,pN);
  pr.enabled=!!v;
  if(!v){
    pr.resignPrOff=true;
    pr.masukPrOff=true;
  } else {
    delete pr.resignPrOff;
    delete pr.masukPrOff;
    sigajiRefreshProrataOtomatis(nik,pN);
  }
  saveAll();
  if(typeof renderPenggajian==='function')renderPenggajian(false,{instant:true,keepScroll:true});
}
function setPRField(nik,pN,f,v){
  var pr=getPR(nik,pN);
  var n=parseInt(v,10);
  if(f==='hk')pr.hk=isNaN(n)||n<1?1:Math.min(31,n);
  else if(f==='hh')pr.hh=isNaN(n)||n<0?0:Math.min(31,n);
  else pr[f]=v;
  pr.manual=true;
  delete pr.autoResign;
  delete pr.autoMasuk;
  saveAll();
  if(typeof renderPenggajian==='function')renderPenggajian(false,{instant:true,keepScroll:true});
}
/** Pertahankan HH/HK pro-rata resign bila tgl berhenti di dalam periode (kecuali user mematikan/manual). */
function ensureProrataResignUntukPeriode(k,p){
  if(!k||!p||!p.nama)return getPR(k&&k.nik,p&&p.nama);
  var stop=toIsoDate(k.tgl_berhenti);
  var ps=toIsoDate(p.start),pe=toIsoDate(p.end);
  var pr=getPR(k.nik,p.nama);
  if(!stop||!ps||!pe||stop<ps||stop>pe)return pr;
  if(pr.resignPrOff)return pr;
  if(!pr.manual){
    var autoStop=prorataHkHhOtomatis(k,p);
    pr.hk=autoStop.hk;
    pr.hh=autoStop.hh;
    pr.autoResign=true;
  }
  pr.enabled=true;
  return pr;
}
/** Nyalakan pro-rata karyawan masuk tengah periode (kecuali user mematikan/manual/resign). */
function ensureProrataMasukUntukPeriode(k,p){
  if(!k||!p||!p.nama)return getPR(k&&k.nik,p&&p.nama);
  var pr=getPR(k.nik,p.nama);
  if(pr.masukPrOff||pr.manual)return pr;
  if(!karyawanMasukDiTengahPeriode(k,p))return pr;
  var autoMasuk=prorataHkHhOtomatis(k,p);
  pr.hk=autoMasuk.hk;
  pr.hh=autoMasuk.hh;
  if(pr.autoResign)return pr;
  pr.autoMasuk=true;
  pr.enabled=true;
  return pr;
}
// ── BPJS ─────────────────────────────────────────
function bpjsKompAktif(k,key){
  const ak=k.bpjs_aktif||{};
  // Deteksi format: format baru pakai key dengan dash seperti 'kes-prs'
  const isNewFormat=Object.keys(ak).some(function(k){return k.indexOf('-')>-1;});
  if(isNewFormat) return ak[key]===true; // format baru: harus explicit true
  // Format lama: {kes:true, tk:true}
  const isKes=key==='kes-prs'||key==='kes-kar';
  return isKes?(ak.kes!==false):(ak.tk!==false);
}
function tglAturanDariPeriode(p){
  if(typeof sigajiTanggalAcuanPeriode==='function')return sigajiTanggalAcuanPeriode(p);
  if(!p)return '';
  return String(p.bayar||p.end||p.start||'').slice(0,10);
}
/**
 * @param {KaryawanPayroll} k
 * @param {number} gapokEff
 * @param {number} tunjBPJS
 * @param {string} [tanggal]
 * @returns {Record<string, number>}
 */
/** Lantai UMK Kesehatan aktif, kecuali usaha mikro/kecil atau penangguhan upah minimum. */
function bpjsKesPakaiLantaiUmk(){
  if(typeof perusahaan==='undefined'||!perusahaan)return true;
  return perusahaan.bpjs_kes_tanpa_lantai_umk!==true;
}
/** UMK lokasi karyawan. Kosong = tidak ada lantai iuran. */
function bpjsUmkLokasi(k,tanggal){
  if(!bpjsKesPakaiLantaiUmk())return 0;
  if(typeof sigajiCabangUmk!=='function')return 0;
  var cid=typeof sigajiKarCabangId==='function'?sigajiKarCabangId(k):String((k&&(k.cabangId||k.cabang))||'utama');
  var y=String(tanggal||'').slice(0,4);
  var n=sigajiCabangUmk(cid,y||undefined);
  n=Math.round(Number(n)||0);
  return n>0?n:0;
}
/** Dasar upah TK tetap gaji penuh. Kesehatan naik ke UMK bila UMK lebih tinggi. Plafon dipotong terpisah. */
function bpjsDasarUpah(gapokFull,tunjFull,umkKes){
  var tk=Math.round((Number(gapokFull)||0)+(Number(tunjFull)||0));
  if(!isFinite(tk)||tk<0)tk=0;
  var kes=tk;
  var u=Math.round(Number(umkKes)||0);
  if(u>kes)kes=u;
  return{tk:tk,kes:kes};
}
function calcBPJS(k,gapokEff,tunjBPJS,tanggal){
  const dasar=bpjsDasarUpah(gapokEff,tunjBPJS,bpjsUmkLokasi(k,tanggal));
  const bm=k.bpjs_manual||{};
  const get=key=>{
    if(!bpjsKompAktif(k,key))return 0;
    if(bm[key]!==undefined)return sigajiRp(bm[key]);
    const def=typeof bpjsKomponenDef==='function'?bpjsKomponenDef(key,tanggal):BPJS_DEF[key];
    var b=(key==='kes-prs'||key==='kes-kar')?dasar.kes:dasar.tk;
    if(def.basis)b=Math.min(b,def.basis);
    return Math.round(b*def.pct/100);
  };
  return{kes_prs:get('kes-prs'),kes_kar:get('kes-kar'),jht_prs:get('jht-prs'),jht_kar:get('jht-kar'),jp_prs:get('jp-prs'),jp_kar:get('jp-kar'),jkk_prs:get('jkk-prs'),jkm_prs:get('jkm-prs')};
}
// ── THR helper ───────────────────────────────────
function dasarUpahTHR(k){
  const tTHR=(k.tunjangan||[]).filter(t=>(t.tipe==='tetap'||t.tipe==='tetap_no_bpjs')&&t.thr_ikut!==false).reduce((s,t)=>s+sigajiRp(t.nilai),0);
  const siklus=typeof normalizeSiklusGaji==='function'?normalizeSiklusGaji(k&&k.siklus_gaji):'bulanan';
  const gapok=sigajiRp(k&&k.gapok);
  if(siklus==='harian'){
    var hkT=(typeof perusahaan!=='undefined'&&perusahaan&&perusahaan.hariKerja)||6;
    return Math.round(gapok*(hkT===5?21:25)+tTHR);
  }
  if(siklus==='mingguan'){
    const sebulan=typeof gapokKontrakSebulan==='function'?gapokKontrakSebulan(k,null,siklus):gapok;
    return Math.round(sebulan+tTHR);
  }
  return Math.round(gapok+tTHR);
}
function hitungTHRBruto(k,pNama){
  /** @type {Periode|undefined} */
  const p=periodes.find(x=>x.nama===pNama)||(typeof PA==='function'?PA():undefined);
  const tglHR=(p&&(p.thr_hariraya||p.thr_bayar||p.end))||'';
  const mb=masaKerjaBulanSampai(k,tglHR);
  if(mb<1)return{mb,nilai:0,eligible:false,pl:'<1bln',dasar:0,isManual:false};
  const dasar=dasarUpahTHR(k);const pr=mb>=12?1:mb/12;const pl=mb>=12?'12/12':mb+'/12';
  const nilaiOto=Math.round(dasar*pr);
  // Cek manual override
  const pKey=pNama||PA().nama;
  const man=(thrManual[pKey]||{})[k.nik];
  const nilaiMan=man?sigajiRp(man.nilai):0;
  if(man&&man.aktif&&nilaiMan>0){
    return{mb,nilai:nilaiMan,eligible:true,pl,dasar,isManual:true,nilaiOto};
  }
  return{mb,nilai:nilaiOto,eligible:true,pl,dasar,isManual:false,nilaiOto};
}
function lampiranTerKey(ptkpKey){
  if(ptkpKey==='TK0'||ptkpKey==='TK1'||ptkpKey==='K0')return 'A';
  if(ptkpKey==='K3')return 'C';
  return 'B';
}
function getTERTable(ptkpKey,tanggal){
  var buku=typeof aturanPajakUntukTanggal==='function'?aturanPajakUntukTanggal(tanggal):null;
  var lmp=lampiranTerKey(ptkpKey);
  if(buku&&buku.ter&&buku.ter[lmp]&&buku.ter[lmp].length)return buku.ter[lmp];
  if(lmp==='A')return TER_A;
  if(lmp==='C')return TER_C;
  return TER_B;
}
// PMK 168/2023: metode TER untuk pemotongan bulanan (masa pajak 1-11)
// Desember: idealnya rekonsiliasi tahunan — untuk saat ini TER dipakai sepanjang tahun
/**
 * PPh 21 bulanan metode TER (PMK 168/2023).
 * @param {number} bruto — gross PPh bulan ini
 * @param {string} ptkpKey — mis. TK0, K1
 * @returns {number}
 */
function tarifPPhBln(bruto,ptkpKey,tanggal){
  const tbl=getTERTable(ptkpKey,tanggal);
  const idx=tbl.findIndex(function(r){return bruto<=r[0];});
  const found=idx>=0?tbl[idx]:tbl[tbl.length-1];
  const lmpKey=lampiranTerKey(ptkpKey);
  const ov=typeof aturanOverrideUntukTanggal==='function'?aturanOverrideUntukTanggal(tanggal):{ter_custom:perusahaan&&perusahaan.ter_custom};
  const custom=ov&&ov.ter_custom&&ov.ter_custom[lmpKey];
  const slot=idx>=0?idx:tbl.length-1;
  if(custom&&custom[slot]!==undefined&&custom[slot]!==null)return custom[slot];
  return found[1];
}
function hitungPPhBln(bruto,ptkpKey,tanggal){
  if(bruto<=0)return 0;
  return Math.round(bruto*tarifPPhBln(bruto,ptkpKey,tanggal));
}
/**
 * TER harian pegawai tidak tetap (PMK 168/2023): 0% ≤ Rp450.000/hari,
 * 0,5% di atas itu s.d. Rp2.500.000/hari; di atas Rp2.500.000 memakai TER bulanan.
 */
function tarifPPhHarian(brutoHari,ptkpKey,tanggal){
  var x=Math.max(0,Math.round(brutoHari||0));
  if(x<=450000)return 0;
  if(x<=2500000)return 0.005;
  return tarifPPhBln(x,ptkpKey,tanggal);
}
function hitungPPhTerHarianDariPays(pays,extraGross,ptkpKey,tanggal){
  var pph=0;
  var rate=0;
  var list=(pays||[]).filter(function(it){return Math.round(it&&it.upah||0)>0;});
  var extra=Math.max(0,Math.round(extraGross||0));
  if(!list.length){
    if(extra>0)pph=hitungPPhBln(extra,ptkpKey,tanggal);
    return{pph:pph,terRate:rate};
  }
  var extraEach=Math.floor(extra/list.length);
  var extraRem=extra-extraEach*list.length;
  list.forEach(function(it,i){
    var add=extraEach+(i===list.length-1?extraRem:0);
    var u=Math.round(it.upah||0)+add;
    var t=tarifPPhHarian(u,ptkpKey,tanggal);
    if(t>rate)rate=t;
    pph+=Math.round(u*t);
  });
  return{pph:pph,terRate:rate};
}
function rateTerHasil(g,k,p){
  if(g&&typeof g.terRate==='number')return g.terRate;
  var ptkpKey=typeof ptkpStatusHasil==='function'?ptkpStatusHasil(g,k):(g&&g.ptkpStatus)||(k&&k.ptkp);
  return tarifPPhBln((g&&g.grossPPh)||0,ptkpKey,tglAturanDariPeriode(p));
}
// Fungsi progresif tahunan (untuk referensi / rekonsiliasi Desember)
// Hitung PPh tahunan progresif dari bruto akumulasi setahun
// Dipakai untuk: masa pajak terakhir (Des) dan masa pajak terakhir resign
/**
 * @param {number} brutoTahunan
 * @param {string} ptkpKey
 * @returns {number}
 */
function hitungPkpTahunan(brutoTahunan,ptkpKey,tanggal,opts){
  opts=opts||{};
  var buku=typeof aturanPajakUntukTanggal==='function'?aturanPajakUntukTanggal(tanggal):null;
  var prog=buku&&buku.progresif;
  var bjRate=prog&&prog.bjRate!=null?prog.bjRate:.05;
  var bjCapTahun=prog&&prog.bjCap!=null?prog.bjCap:6e6;
  var nBln=opts.bulanKerja;
  if(!(nBln>0))nBln=12;
  nBln=Math.max(1,Math.min(12,Math.round(nBln)));
  var bjCap=Math.min(bjCapTahun,500000*nBln);
  var iuranKar=Math.max(0,Math.round(opts.iuranJhtJpKar||0));
  const bj=Math.min(brutoTahunan*bjRate,bjCap);
  const pv=nilaiPTKP(ptkpKey,tanggal);
  return Math.max(0,Math.floor((brutoTahunan-bj-iuranKar-pv)/1000)*1000);
}
function hitungPPhTahunanProgresif(brutoTahunan,ptkpKey,tanggal,opts){
  opts=opts||{};
  var buku=typeof aturanPajakUntukTanggal==='function'?aturanPajakUntukTanggal(tanggal):null;
  var prog=buku&&buku.progresif;
  const pkp=hitungPkpTahunan(brutoTahunan,ptkpKey,tanggal,opts);
  var lapis=prog&&prog.lapis&&prog.lapis.length?prog.lapis:[{sampai:60e6,rate:.05},{sampai:250e6,rate:.15},{sampai:500e6,rate:.25},{sampai:5e9,rate:.30},{sampai:Infinity,rate:.35}];
  var pph=0,prev=0;
  for(var i=0;i<lapis.length;i++){
    var upTo=Math.min(pkp,lapis[i].sampai);
    var base=Math.max(0,upTo-prev);
    if(base>0)pph+=base*lapis[i].rate;
    prev=upTo;
    if(pkp<=lapis[i].sampai)break;
  }
  return Math.round(pph);
}
function hitungPPhProgresif(bruto,ptkpKey){
  // Single month annualized estimate (legacy - masih dipakai di beberapa tempat)
  return Math.round(hitungPPhTahunanProgresif(bruto*12,ptkpKey)/12);
}

// PPh 21 FINAL untuk pesangon/THT/JHT dibayar sekaligus (tarif berlapis PP 68/2009)
function hitungPPhFinalPesangon(bruto,tanggal){
  const x=Math.max(0,Math.round(bruto||0));
  let pph=0;
  var buku=typeof aturanPajakUntukTanggal==='function'?aturanPajakUntukTanggal(tanggal):null;
  const lap=(buku&&buku.pesangon&&buku.pesangon.length)?buku.pesangon:[
    {cap:50e6,rate:0},
    {cap:100e6,rate:.05},
    {cap:500e6,rate:.15},
    {cap:Infinity,rate:.25},
  ];
  let prev=0;
  for(const l of lap){
    const upTo=Math.min(x,l.cap);
    const base=Math.max(0,upTo-prev);
    if(base>0)pph+=base*l.rate;
    prev=upTo;
    if(x<=l.cap)break;
  }
  return Math.round(pph);
}

/** 'pt_lama' | 'manual' | '' — manual = payroll perusahaan ini sebelum SiGaji, jangan tambah bulan kerja. */
function normalizePphYtdSumber(v){
  var s=String(v==null?'':v).trim().toLowerCase().replace(/[_-]+/g,' ');
  if(!s)return '';
  if(s==='pt lama'||s==='ptlama'||s==='lama'||s==='a1'||s.indexOf('pt lama')>=0||s.indexOf('pt lain')>=0||s.indexOf('perusahaan lama')>=0||s.indexOf('pindahan')>=0)return 'pt_lama';
  if(s==='manual'||s==='payroll'||s==='migrasi'||s.indexOf('payroll manual')>=0||s.indexOf('perusahaan ini')>=0||s.indexOf('di sini')>=0||s.indexOf('disini')>=0)return 'manual';
  return '';
}
/** Saldo migrasi payroll / PT lama (bruto PPh + PPh terpotong + iuran JHT/JP kar) per tahun — field k.pph_ytd_awal[tahun]. */
function getPphYtdAwal(k,thn){
  const aw=k&&k.pph_ytd_awal;
  if(!aw||typeof aw!=='object')return{bruto:0,pph:0,sd_bulan:0,iuran_jht_jp:0,tidak_ada:false,sumber:''};
  const slot=aw[String(thn)];
  if(!slot||typeof slot!=='object')return{bruto:0,pph:0,sd_bulan:0,iuran_jht_jp:0,tidak_ada:false,sumber:''};
  return{
    bruto:Math.round(slot.bruto||0),
    pph:Math.round(slot.pph||0),
    sd_bulan:Math.min(12,Math.max(0,parseInt(slot.sd_bulan,10)||0)),
    iuran_jht_jp:Math.max(0,Math.round(slot.iuran_jht_jp||slot.iuran||0)),
    tidak_ada:!!slot.tidak_ada,
    sumber:normalizePphYtdSumber(slot.sumber)
  };
}
function setPphYtdAwal(k,thn,bruto,pph,sdBulan,iuranJhtJp,tidakAda,sumber){
  if(!k)return;
  if(!k.pph_ytd_awal||typeof k.pph_ytd_awal!=='object')k.pph_ytd_awal={};
  const key=String(thn);
  if(tidakAda){
    k.pph_ytd_awal[key]={bruto:0,pph:0,tidak_ada:true};
    return;
  }
  const b=Math.round(bruto||0),p=Math.round(pph||0);
  const i=Math.max(0,Math.round(iuranJhtJp||0));
  if(b<=0&&p<=0&&!i){delete k.pph_ytd_awal[key];if(!Object.keys(k.pph_ytd_awal).length)delete k.pph_ytd_awal;return;}
  var prev=k.pph_ytd_awal[key];
  var prevSumber=prev&&typeof prev==='object'?normalizePphYtdSumber(prev.sumber):'';
  var slot={bruto:b,pph:p};
  if(sdBulan)slot.sd_bulan=Math.min(12,Math.max(1,parseInt(sdBulan,10)||0));
  if(i)slot.iuran_jht_jp=i;
  var src=normalizePphYtdSumber(sumber);
  if(src)slot.sumber=src;
  else if(prevSumber)slot.sumber=prevSumber;
  k.pph_ytd_awal[key]=slot;
}
/** Pegawai tetap masuk Feb–Des tahun pajak, belum ada saldo PPh PT lama (rekonsiliasi Desember butuh ini). */
function sigajiKarPerluSaldoPphLama(k,thn){
  if(!k)return false;
  var tipe=typeof sigajiNormalizeKarTipe==='function'?sigajiNormalizeKarTipe(k.tipe_kerja,k):String(k.tipe_kerja||'tetap');
  if(tipe==='tidak_tetap')return false;
  var y=parseInt(String(thn!=null?thn:''),10)||new Date().getFullYear();
  var masuk=String((typeof toIsoDate==='function'?toIsoDate(k.masuk):k.masuk)||'').slice(0,10);
  if(!masuk||masuk.length<7)return false;
  var my=parseInt(masuk.slice(0,4),10);
  var mm=parseInt(masuk.slice(5,7),10);
  if(my!==y||!(mm>=2&&mm<=12))return false;
  var s=getPphYtdAwal(k,y);
  if(s.tidak_ada)return false;
  if(s.bruto>0||s.pph>0||s.iuran_jht_jp>0)return false;
  return true;
}
function periodeBulanPajakBayar(per){
  var iso=String((per&&(per.bayar||per.end||per.start))||'').slice(0,10);
  var y=parseInt(iso.slice(0,4),10)||0;
  var m=parseInt(iso.slice(5,7),10)||0;
  return{thn:y,bln:m};
}
/** Bulan masuk di tahun pajak (1 = sudah di sini sejak Januari / tahun lalu). */
function sigajiKarBlnMasukTahunPajak(k,thn){
  var y=parseInt(String(thn||''),10)||0;
  var masuk=String((typeof toIsoDate==='function'?toIsoDate(k&&k.masuk):k&&k.masuk)||'').slice(0,10);
  var my=parseInt(masuk.slice(0,4),10)||0;
  var mm=parseInt(masuk.slice(5,7),10)||0;
  if(!y||!my||my<y)return 1;
  if(my>y)return 13;
  return Math.max(1,Math.min(12,mm));
}
/** Periode gaji yang bulan bayarnya sudah tercakup saldo migrasi (hindari dobel YTD). */
function periodeTumpangSaldoMigrasi(k,per){
  if(!k||!per)return false;
  var meta=periodeBulanPajakBayar(per);
  if(!meta.thn||!meta.bln)return false;
  var saldo=getPphYtdAwal(k,meta.thn);
  if(!(saldo.sd_bulan&&meta.bln<=saldo.sd_bulan&&(saldo.bruto>0||saldo.pph>0||saldo.iuran_jht_jp>0)))return false;
  if(saldo.sumber==='manual')return true;
  var blnMasuk=sigajiKarBlnMasukTahunPajak(k,meta.thn);
  if(blnMasuk<=1)return true;
  return meta.bln<blnMasuk;
}
/** Karyawan master (bukan salinan resolveKarForPeriode) — tempat saldo carryover disimpan. */
function pphLebihBayarKarAsli(k){
  if(!k)return null;
  if(typeof sigajiKarByNik==='function'&&k.nik){
    var master=sigajiKarByNik(k.nik);
    if(master)return master;
  }
  return k;
}
function pphLebihBayarSlotKar(k){
  var asli=pphLebihBayarKarAsli(k);
  if(asli&&asli.pph_lebih_bayar_bawa)return asli.pph_lebih_bayar_bawa;
  return k&&k.pph_lebih_bayar_bawa;
}
var __sigajiPphBawaSaveTimer=null;
function sigajiSimpanPphLebihBayarBawa(){
  if(__sigajiPphBawaSaveTimer)return;
  if(typeof saveAll!=='function')return;
  __sigajiPphBawaSaveTimer=setTimeout(function(){
    __sigajiPphBawaSaveTimer=null;
    saveAll();
  },0);
}
/** Carryover: cairkan lebih bayar tahun lalu ke THP di periode bayar Januari (sekali). Tidak mengubah PPh 21. */
function pphLebihBayarCairDiPeriode(k,pNama){
  var slot=pphLebihBayarSlotKar(k);
  if(!slot||!(slot.nilai>0))return 0;
  var p=periodes.find(function(x){return x.nama===pNama;})||PA();
  var meta=periodeBulanPajakBayar(p);
  if(meta.thn!==Number(slot.tahun)||meta.bln!==1)return 0;
  /** @type {any} */
  var first=null;
  (periodes||[]).forEach(function(per){
    var m=periodeBulanPajakBayar(per);
    if(m.thn!==meta.thn||m.bln!==1)return;
    if(!first||String(per.bayar||'')<String(first.bayar||''))first=per;
  });
  if(first&&first.nama!==pNama)return 0;
  return Math.round(slot.nilai);
}
function syncPphLebihBayarBawa(k,ytdThn,lebih,opsi){
  if(!k)return;
  var target=pphLebihBayarKarAsli(k);
  var next=Number(ytdThn)+1;
  var before=target.pph_lebih_bayar_bawa?JSON.stringify(target.pph_lebih_bayar_bawa):'';
  if(opsi==='carryover'&&lebih>0){
    var slot={tahun:next,nilai:Math.round(lebih),sumberTahun:Number(ytdThn)};
    target.pph_lebih_bayar_bawa=slot;
    if(k!==target)k.pph_lebih_bayar_bawa=slot;
  }else if(target.pph_lebih_bayar_bawa&&Number(target.pph_lebih_bayar_bawa.sumberTahun)===Number(ytdThn)){
    delete target.pph_lebih_bayar_bawa;
    if(k!==target)delete k.pph_lebih_bayar_bawa;
  }
  var after=target.pph_lebih_bayar_bawa?JSON.stringify(target.pph_lebih_bayar_bawa):'';
  if(before!==after)sigajiSimpanPphLebihBayarBawa();
}
// Hitung total bruto karyawan dari saldo migrasi + periodes sebelumnya dalam tahun yg sama
/**
 * @param {KaryawanPayroll} k
 * @param {string} pNama
 * @returns {{ totalBruto: number, totalPPh: number, totalJhtJpKar: number, thn: number, saldoAwal: { bruto: number, pph: number, sd_bulan: number, iuran_jht_jp: number, tidak_ada: boolean, sumber: string } }}
 */
function getBrutoYTD(k,pNama){
  const p=periodes.find(x=>x.nama===pNama)||PA();
  const thn=new Date(p.bayar||p.end||p.start).getFullYear();
  const saldo=getPphYtdAwal(k,thn);
  let totalBruto=saldo.bruto,totalPPh=saldo.pph,totalJhtJpKar=saldo.iuran_jht_jp||0;
  periodes.forEach(function(per){
    const perThn=new Date(per.bayar||per.end||per.start).getFullYear();
    if(perThn!==thn||per.nama===pNama)return;
    // Hanya hitung periode sebelum periode ini (urut bayar)
    if((per.bayar||'')>=(p.bayar||''))return;
    if(periodeTumpangSaldoMigrasi(k,per))return;
    const g=hitungGaji(k,per.nama);
    totalBruto+=g.grossPPh;
    totalPPh+=g.pph;
    totalJhtJpKar+=(g.bpjs&&g.bpjs.jht_kar||0)+(g.bpjs&&g.bpjs.jp_kar||0);
  });
  return{totalBruto,totalPPh,totalJhtJpKar,thn,saldoAwal:saldo};
}
// Tunjangan variabel per periode (bonus, uang makan, dll.) — input HR di Proses Gaji
function getTunjVarColumnsResolved(){
  if(typeof tunjVarColumns!=='undefined'&&tunjVarColumns&&tunjVarColumns.length)return tunjVarColumns;
  var L=tunjVarLabels||{};
  return [{id:'v1',nama:L.v1||'Bonus'},{id:'v2',nama:L.v2||'Uang Makan'},{id:'v3',nama:L.v3||'Lain-lain'}];
}
function syncTunjVarLabelsFromColumns(){
  var cols=getTunjVarColumnsResolved();
  if(!tunjVarLabels)tunjVarLabels={};
  if(cols[0])tunjVarLabels.v1=cols[0].nama;
  if(cols[1])tunjVarLabels.v2=cols[1].nama;
  if(cols[2])tunjVarLabels.v3=cols[2].nama;
}
function isTunjVarBonusPrinsipalCol(col){
  return !!(col&&String(col.id||'').indexOf('bp_')===0);
}
function isTunjVarBonusLumpCol(col){
  if(!col||isTunjVarBonusPrinsipalCol(col))return false;
  return /^bonus$/i.test(String(col.nama||'').trim());
}
function sumTunjVarBonusPrinsipal(row,cols){
  return (cols||[]).reduce(function(s,c){
    if(!isTunjVarBonusPrinsipalCol(c))return s;
    return s+sigajiRp(row&&row[c.id]);
  },0);
}
function tunjVarPunyaBonusPrinsipal(row,cols){
  return sumTunjVarBonusPrinsipal(row,cols)>0;
}
/** Hapus isian Bonus gabungan lama begitu ada nominal prinsipal, supaya tidak hidup lagi jika prinsipal dikosongkan. */
function tunjVarKosongkanBonusLumpJikaPrinsipal(row,cols){
  var ids=[];
  if(!row||!tunjVarPunyaBonusPrinsipal(row,cols))return ids;
  (cols||[]).forEach(function(c){
    if(!isTunjVarBonusLumpCol(c))return;
    if(!(sigajiRp(row[c.id])>0))return;
    row[c.id]=0;
    ids.push(c.id);
  });
  return ids;
}
function labelTunjVarKolom(col){
  var nama=String((col&&col.nama)||(col&&col.id)||'').trim()||'Tunjangan';
  if(isTunjVarBonusPrinsipalCol(col)&&!/^bonus\b/i.test(nama))return 'Bonus — '+nama;
  return nama;
}
function getTunjVariabelForHitung(nik,pNama){
  const row=(tunjVarBulan[pNama]||{})[nik]||{};
  const cols=getTunjVarColumnsResolved();
  const skipLump=tunjVarPunyaBonusPrinsipal(row,cols);
  const out=[];
  cols.forEach(function(col){
    var nilai=sigajiRp(row[col.id]);
    if(!(nilai>0))return;
    if(skipLump&&isTunjVarBonusLumpCol(col))return;
    out.push({nama:labelTunjVarKolom(col),nilai:nilai,tipe:'tidak_tetap',prorata_ikut:false});
  });
  return out;
}
function karyawanPunyaNorek(k){
  return !!String(k&&k.norek||'').replace(/[^\d]/g,'');
}
/** Rekap THP gaji + THR (full, PPh THR dipotong di gaji): transfer vs petty cash. */
function rekapBayarPeriode(p,gajiByNik){
  p=p||(typeof PA==='function'?PA():null);
  var empty={transfer:[],tunai:[],totalTransfer:0,totalTunai:0,totalThrTransfer:0,totalThrTunai:0,adaThr:false,periode:p&&p.nama||''};
  if(!p||!p.nama)return empty;
  var list=typeof karyawanListPeriode==='function'?karyawanListPeriode(p):[];
  var transfer=[],tunai=[];
  list.forEach(function(k){
    if(!k)return;
    var g=(gajiByNik&&gajiByNik[k.nik])||hitungGaji(k,p.nama);
    var neto=Math.round((g&&g.neto)||0);
    var thr=Math.round((g&&g.thrBruto)||0);
    if(neto<=0&&thr<=0)return;
    var rec={nik:k.nik,nama:k.nama||k.nik,neto:neto,thr:thr,bank:k.bank||'',norek:String(k.norek||'').replace(/[^\d]/g,'')};
    if(karyawanPunyaNorek(k))transfer.push(rec);
    else tunai.push(rec);
  });
  function tot(arr,key){return arr.reduce(function(s,x){return s+(x[key]||0);},0);}
  var totalThrTransfer=tot(transfer,'thr');
  var totalThrTunai=tot(tunai,'thr');
  return{
    transfer:transfer,tunai:tunai,
    totalTransfer:tot(transfer,'neto'),totalTunai:tot(tunai,'neto'),
    totalThrTransfer:totalThrTransfer,totalThrTunai:totalThrTunai,
    adaThr:!!p.thr_aktif||totalThrTransfer>0||totalThrTunai>0,
    periode:p.nama
  };
}
function prevPeriodeChrono(pnama){
  if(!periodes||!periodes.length)return null;
  var sorted=periodes.slice().sort(function(a,b){return new Date(a.start||0).getTime()-new Date(b.start||0).getTime();});
  var i=sorted.findIndex(function(p){return p.nama===pnama;});
  if(i<=0)return null;
  return sorted[i-1].nama;
}

// Karyawan tampil di periode jika masa kerjanya menyinggung rentang periode:
// sudah masuk pada/sebelum tgl akhir, dan belum resign sebelum tgl awal.
// Resign di bulan periode ini (sebelum atau sesudah tgl bayar) tetap masuk
// kertas kerja, BPJS, rekening, dan laporan periode itu.
function karyawanInPeriode(k,p){
  if(!k)return false;
  if(k.dihapusPada)return false;
  if(!p||!p.start)return true;
  var start=toIsoDate(p.start);
  var end=toIsoDate(p.end||p.bayar||p.start);
  var masuk=toIsoDate(k.masuk);
  if(masuk&&end&&masuk>end)return false;
  var t=toIsoDate(k.tgl_berhenti);
  if(!t)return true;
  if(!start)return true;
  return t>=start;
}
function sortKaryawanByNik(list){
  if(typeof sigajiSortKaryawanByNik==='function')return sigajiSortKaryawanByNik(list);
  return (list||[]).slice().sort(function(a,b){
    return String(a.nik||'').localeCompare(String(b.nik||''),'id',{numeric:true,sensitivity:'base'});
  });
}
function karyawanSortedAll(){
  return sortKaryawanByNik((karyawan||[]).filter(function(k){return !k||!k.dihapusPada;}));
}
/** NIK baru per tipe: Kxxxx (tetap) atau NTxxxx (tidak tetap). */
function nextNikOtomatis(tipe){
  if(typeof sigajiNextNik==='function')return sigajiNextNik(tipe||'tetap');
  return 'K0001';
}
function karyawanListPeriode(p){
  var list=sortKaryawanByNik(karyawan.filter(function(k){return karyawanInPeriode(k,p);}));
  if(typeof sigajiFilterKaryawanByCabang==='function')list=sigajiFilterKaryawanByCabang(list);
  return list;
}
/** Batas atas (inklusif) tgl berhenti masuk periode untuk PHK / rekonsiliasi PPh.
 *  Absensi & komponen gaji memakai start–end. Tgl bayar boleh **lebih awal** dari end (transfer bank hari kerja);
 *  dalam kasus itu cutoff tetap **end**. Jika bayar **setelah** end (legacy), cutoff memakai **bayar**. */
function periodeTglCutoffPhk(p){
  if(!p)return '';
  var e=String(p.end||'').trim();
  var b=String(p.bayar||'').trim();
  var s=String(p.start||'').trim();
  if(!e&&!b)return s;
  if(e&&b&&b>e)return b;
  return e||b||s;
}
/** Tab Resign: kumulatif sampai akhir periode terpilih — bukan hanya yang berhenti di bulan itu.
 *  Oktober menampilkan semua yang tgl_berhenti ≤ akhir Oktober; September hanya sampai akhir September.
 *  Yang resign di bulan berikutnya tidak tampil. Payroll (karyawanInPeriode) tidak diubah. */
function karyawanResignSampaiPeriode(k,p){
  if(!k||k.dihapusPada)return false;
  var t=toIsoDate(k.tgl_berhenti);
  if(!t)return false;
  if(!p)return true;
  var cutoff=toIsoDate(periodeTglCutoffPhk(p));
  if(!cutoff)return true;
  return t<=cutoff;
}
/** Urut tab Resign: tgl berhenti terbaru di atas. Format dd/mm/yyyy dinormalisasi dulu. */
function cmpKarResignTglDesc(a,b){
  var ta=toIsoDate(a&&a.tgl_berhenti)||'';
  var tb=toIsoDate(b&&b.tgl_berhenti)||'';
  if(ta!==tb)return tb.localeCompare(ta);
  return String((a&&a.nik)||'').localeCompare(String((b&&b.nik)||''),'id',{numeric:true,sensitivity:'base'});
}

function deepCloneLite(o){
  if(o===undefined)return undefined;
  if(o===null)return null;
  try{return JSON.parse(JSON.stringify(o));}catch(e){return o;}
}

function nowIso(){return new Date().toISOString();}
function auditPush(entry){
  if(!auditLog)auditLog=[];
  if(!entry)return;
  try{
    var dltId=(typeof window!=='undefined'&&window.sigajiCloudDelta)||null;
    if(dltId&&typeof dltId.ensureAuditEntryId==='function')dltId.ensureAuditEntryId(entry);
    else if(!entry.id)entry.id='a'+Date.now().toString(36);
  }catch(eId){sigajiCatchWarn('js/modules/app-core.js',eId);}
  auditLog.unshift(entry);
  // batasi ukuran agar tidak membengkak
  if(auditLog.length>3000)auditLog=auditLog.slice(0,3000);
  try{
    var dlt=(typeof window!=='undefined'&&window.sigajiCloudDelta)||null;
    if(dlt&&typeof dlt.markDirtyAuditLog==='function')dlt.markDirtyAuditLog(entry);
  }catch(eAud){sigajiCatchWarn('js/modules/app-core.js',eAud);}
}
function logPayrollAudit(nik,action,detail){
  try{
    var p=PA();
    var kar=(karyawan||[]).find(function(x){return x&&x.nik===nik;});
    var byNama=(CU&&(CU.nama||CU.username||CU.email))||'';
    auditPush({
      ts:nowIso(),
      periode:(p&&p.nama)||'',
      nik:nik||'',
      nama:(kar&&kar.nama)||'',
      by:byNama,
      byEmail:(CU&&CU.email)||'',
      role:(CU&&CU.role)||'',
      cabangId:(CU&&CU.cabangId)||'',
      action:action||'',
      detail:detail||''
    });
  }catch(e){sigajiCatchWarn("js/modules/app-core.js",e);}
}

function syncPphReturnFieldState(){
  var p=PA();
  var ro=isPayrollSnapshotMode()&&p&&isPeriodeLocked(p.nama);
  var rv=/** @type {HTMLInputElement|null} */(document.getElementById('sp-pphret-val'));
  var rk=/** @type {HTMLInputElement|null} */(document.getElementById('sp-pphret-ket'));
  if(rv)rv.readOnly=!!ro;
  if(rk)rk.readOnly=!!ro;
  var hint=document.getElementById('sp-pphret-mode-hint');
  if(hint){
    if(isPayrollSnapshotMode()){
      hint.innerHTML='Mengedit <strong>snapshot '+escapeHtml(p&&p.nama?p.nama:'-')+'</strong>. Nilai ini hanya untuk periode aktif.';
    }else{
      hint.innerHTML='Mode <strong>Master global</strong>: kosongkan jika masih ada sisa nilai lama. Periode baru <em>tidak</em> menyalin PPh Return dari master.';
    }
    if(typeof sigajiShowEl==='function')sigajiShowEl(hint);
    else hint.style.display='block';
  }
}
function onPPhRetChange(){
  if(!cpNik)return;
  if(!guardPayrollEditUnlocked())return;
  var vEl=/** @type {HTMLInputElement|null} */(document.getElementById('sp-pphret-val'));
  var kEl=/** @type {HTMLInputElement|null} */(document.getElementById('sp-pphret-ket'));
  var val=parseRpInput(vEl&&vEl.value);
  var ket=(kEl&&kEl.value)||'';
  var k;
  if(isPayrollSnapshotMode()){
    k=getPayrollTargetByNik(cpNik,true,'periode');
  }else{
    k=karyawan.find(function(x){return x.nik===cpNik;});
  }
  if(!k)return;
  var before=(k.pph_return&&k.pph_return.nilai)||0;
  k.pph_return={nilai:val,ket:ket};
  logPayrollAudit(cpNik,'Update PPh Return',(isPayrollSnapshotMode()?'snapshot':'master')+` ${before} → ${val} | ${ket}`);
  saveAll();
  renderPPhRetPanel(k);
  updateGajiSummary();
}
function clearPphReturnPanel(){
  if(!cpNik)return;
  if(!guardPayrollEditUnlocked())return;
  var vEl=/** @type {HTMLInputElement|null} */(document.getElementById('sp-pphret-val'));
  var kEl=/** @type {HTMLInputElement|null} */(document.getElementById('sp-pphret-ket'));
  if(vEl)vEl.value='0';
  if(kEl)kEl.value='';
  onPPhRetChange();
  toast('PPh Return dikosongkan');
}

// Snapshot master karyawan per periode agar revisi bulan lain tidak mengubah periode yang sudah dikerjakan.
function snapshotKarCabangId(k,fallback){
  if(fallback!==undefined&&fallback!==null&&fallback!=='')return fallback;
  if(typeof sigajiKarCabangId==='function')return sigajiKarCabangId(k);
  return (k&&(k.cabangId||k.cabang))||'utama';
}
function snapshotKarFromMaster(k){
  return{
    gapok:Math.round(sigajiRp(k.gapok)),
    siklus_gaji:normalizeSiklusGaji(k&&k.siklus_gaji),
    hari_gaji:typeof normalizeHariGaji==='function'?normalizeHariGaji(k&&k.hari_gaji):5,
    tunjangan:deepCloneLite(k.tunjangan||[]),
    potongan:deepCloneLite(k.potongan||[]),
    natura:deepCloneLite(k.natura||[]),
    bpjs_aktif:deepCloneLite(k.bpjs_aktif||{}),
    bpjs_manual:deepCloneLite(k.bpjs_manual||{}),
    pph_return:{nilai:0,ket:''},
    cabangId:snapshotKarCabangId(k),
  };
}
/** Snapshot periode baru: salin dari periode sebelumnya jika ada (tunjangan/gapok tidak kembali ke master global). */
function snapshotKarForPeriodeEntry(k,pNama){
  var p=getPeriodeByNama(pNama);
  var efektif=k&&k.mutasi_payroll_efektif?String(k.mutasi_payroll_efektif).trim():'';
  if(efektif&&p&&p.start&&String(p.start)>=efektif){
    return snapshotKarFromMaster(k);
  }
  var prev=prevPeriodeChrono(pNama);
  var prevSnap=prev&&karSnapshot&&karSnapshot[prev]&&karSnapshot[prev][k.nik];
  if(prevSnap){
    return{
      gapok:prevSnap.gapok!==undefined?Math.round(sigajiRp(prevSnap.gapok)):Math.round(sigajiRp(k.gapok)),
      siklus_gaji:normalizeSiklusGaji(prevSnap.siklus_gaji||k.siklus_gaji),
      hari_gaji:typeof normalizeHariGaji==='function'?normalizeHariGaji(prevSnap.hari_gaji!=null?prevSnap.hari_gaji:k.hari_gaji):5,
      tunjangan:deepCloneLite(prevSnap.tunjangan||[]),
      potongan:deepCloneLite(prevSnap.potongan||[]),
      natura:deepCloneLite(prevSnap.natura||[]),
      bpjs_aktif:deepCloneLite(prevSnap.bpjs_aktif||k.bpjs_aktif||{}),
      bpjs_manual:deepCloneLite(prevSnap.bpjs_manual||{}),
      pph_return:deepCloneLite(prevSnap.pph_return||{nilai:0,ket:''}),
      cabangId:snapshotKarCabangId(k,prevSnap.cabangId),
    };
  }
  return snapshotKarFromMaster(k);
}
function getPeriodeByNama(pNama){
  return periodes.find(function(p){return p.nama===pNama;})||null;
}
function isPeriodeLocked(pNama){
  var p=getPeriodeByNama(pNama);
  return !!(p&&p.snapshot_locked);
}
function guardPayrollEditUnlocked(){
  if(spPayrollView==='master')return true;
  var p=PA();
  if(p&&isPeriodeLocked(p.nama)){
    toast('Periode '+p.nama+' terkunci. Buka kunci jika ingin mengubah komponen payroll.');
    return false;
  }
  return true;
}
/** Periode gaji dengan snapshot terkunci yang rentangnya mencakup tanggal ISO (inklusif). */
function periodeSnapshotLockedUntukTanggal(tglIso){
  if(!tglIso||String(tglIso).trim()===''||!periodes||!periodes.length)return null;
  var t=String(tglIso).trim();
  for(var i=0;i<periodes.length;i++){
    var p=periodes[i];
    if(!p||!p.snapshot_locked||!p.start||!p.end)continue;
    if(t>=String(p.start)&&t<=String(p.end))return p;
  }
  return null;
}
/** Absensi/lembur per tanggal: terkunci penuh untuk SEMUA role (termasuk Admin)
 *  jika tanggal masuk periode dengan snapshot terkunci. Buka kunci periode dulu untuk mengubah. */
function canEditDataPadaTanggalIso(tglIso){
  if(!CU)return false;
  return !periodeSnapshotLockedUntukTanggal(tglIso);
}
/** Admin boleh koreksi absensi di periode snapshot terkunci (untuk koreksi slip bulan berikutnya). */
function canEditAbsensiPadaTanggalIso(tglIso){
  if(!CU)return false;
  if(CU.role==='Admin'&&periodeSnapshotLockedUntukTanggal(tglIso))return true;
  return !periodeSnapshotLockedUntukTanggal(tglIso);
}
function sigajiPotKehadiranUntukPeriodeNik(nik,p,idx){
  if(!nik||!p||!p.nama)return{total:0,details:[]};
  var k=sigajiKarByNik(nik);
  if(!k)return{total:0,details:[]};
  ensureKarSnapshotPeriode(p.nama,[k]);
  k=resolveKarForPeriode(k,p.nama);
  var hkP=hariKerjaRange(p.start,p.end);
  var pr=prorata[nik]&&prorata[nik][p.nama];
  var isPR=pr&&pr.enabled&&pr.hk>0;
  var prF=isPR?pr.hh/pr.hk:1;
  return hitungPotonganKehadiran(nik,p,hkP,Math.round(sigajiRp(k.gapok)),idx);
}
/** Cache potongan terkini hanya di memori (jangan ikut item awan). Kunci: periode + NIK. */
var __sigajiKoreksiNowCache=typeof Map==='function'?new Map():null;
function sigajiKoreksiCacheKey(pNama,nik){return String(pNama||'')+'\u0001'+String(nik||'');}
function sigajiKoreksiFpPerusahaan(){
  var sc=typeof __sigajiHitungScope!=='undefined'?__sigajiHitungScope:null;
  if(sc&&sc.fpPrs)return sc.fpPrs;
  var mc=typeof masterCuti!=='undefined'&&masterCuti?masterCuti:{};
  var ap=perusahaan&&perusahaan.aturan_potongan?perusahaan.aturan_potongan:{};
  var fp=[
    JSON.stringify(ap),
    String(mc.kuota||''),
    mc.cbPotong===false?'0':'1',
    String(mc.hakBaru||''),
    String((perusahaan&&perusahaan.hariKerja)||'')
  ].join('|');
  if(sc)sc.fpPrs=fp;
  return fp;
}
function sigajiKoreksiHlPart(start,end){
  var sc=typeof __sigajiHitungScope!=='undefined'?__sigajiHitungScope:null;
  var k=start+'\u0001'+end;
  if(sc&&sc.hlFp&&sc.hlFp[k]!=null)return sc.hlFp[k];
  var hlPart='';
  (hariLibur||[]).forEach(function(l){
    var t=l&&l.tgl?String(l.tgl):'';
    if(!t||t<start||t>end)return;
    hlPart+=t+':'+(l.tipe||'')+';';
  });
  if(sc){
    if(!sc.hlFp)sc.hlFp=Object.create(null);
    sc.hlFp[k]=hlPart;
  }
  return hlPart;
}
/** Hari cuti manual tahun `yr`, diurutkan — diindeks sekali per NIK per tahun. */
function sigajiCutiManualTahunSorted(nik,yr,idx){
  var y=String(yr||'');
  if(!y)return[];
  if(idx&&idx.cutiSorted&&idx.cutiSorted.has(y))return idx.cutiSorted.get(y);
  var a=y+'-01-01',b=y+'-12-31';
  var ents=idx?sigajiAbsensiInRange(idx,a,b):Object.entries((absensi&&absensi[nik])||{});
  var list=[];
  for(var i=0;i<ents.length;i++){
    var d=toIsoDate(ents[i][0]);
    if(!d||d<a||d>b)continue;
    if(ents[i][1]!=='cuti')continue;
    if(typeof isCutiBersamaPotongKuotaTgl==='function'&&isCutiBersamaPotongKuotaTgl(d))continue;
    if(typeof cutiDalamMasaKerja==='function'&&!cutiDalamMasaKerja(d,nik))continue;
    list.push(d);
  }
  list.sort();
  if(idx)(idx.cutiSorted||(idx.cutiSorted=new Map())).set(y,list);
  return list;
}
function sigajiCutiCountUntil(list,sampai){
  var n=0;
  if(!sampai)return 0;
  for(var i=0;i<(list||[]).length;i++){
    if(list[i]<=sampai)n++;
    else break;
  }
  return n;
}
function sigajiKoreksiSidikJari(nik,p,idx){
  var start=p&&p.start?String(p.start):'';
  var end=p&&p.end?String(p.end):'';
  var abPart='';
  var ents=idx&&start&&end?sigajiAbsensiInRange(idx,start,end):null;
  if(ents){
    ents.sort(function(a,b){return a[0]<b[0]?-1:a[0]>b[0]?1:0;});
    for(var i=0;i<ents.length;i++){
      var d=ents[i][0],st=ents[i][1];
      if(!d||d<start||d>end||st==null||st==='')continue;
      abPart+=d+':'+st+';';
    }
  }else{
    var ab=absensi&&absensi[nik]?absensi[nik]:{};
    Object.keys(ab).sort().forEach(function(d){
      if(!d||d<start||d>end)return;
      var st=ab[d];
      if(st==null||st==='')return;
      abPart+=d+':'+st+';';
    });
  }
  var k=typeof sigajiKarByNik==='function'?sigajiKarByNik(nik):null;
  var snap=karSnapshot&&p&&karSnapshot[p.nama]&&karSnapshot[p.nama][nik];
  var gapok=snap&&snap.gapok!=null?snap.gapok:(k&&k.gapok);
  var yrEnd=end?parseInt(String(end).slice(0,4),10):0;
  var ytdCuti=0;
  var ytdCb=0;
  if(yrEnd){
    var yearStart=yrEnd+'-01-01';
    if(start&&start<yearStart&&end>=yearStart&&typeof cutiManualUntukTahunDanPeriode==='function'){
      ytdCuti=cutiManualUntukTahunDanPeriode(nik,yrEnd,p,idx);
    }else{
      var sampai=end&&end<(yrEnd+'-12-31')?end:(yrEnd+'-12-31');
      ytdCuti=sigajiCutiCountUntil(sigajiCutiManualTahunSorted(nik,yrEnd,idx),sampai);
    }
    ytdCb=typeof countCutiBersamaUntukTahunDanPeriode==='function'?countCutiBersamaUntukTahunDanPeriode(yrEnd,p,nik):0;
  }
  return [
    abPart,
    sigajiKoreksiHlPart(start,end),
    sigajiKoreksiFpPerusahaan(),
    String(gapok||''),
    k&&k.masuk?String(k.masuk):'',
    k&&k.tgl_berhenti?String(k.tgl_berhenti):'',
    String(ytdCuti||0),
    String(ytdCb||0),
    start,
    end
  ].join('|');
}
function sigajiBuangCacheKoreksi(nik,tglIso){
  if(!__sigajiKoreksiNowCache)return;
  if(!nik){__sigajiKoreksiNowCache.clear();return;}
  (periodes||[]).forEach(function(p){
    if(!p||!p.nama)return;
    if(tglIso&&p.start&&p.end&&(tglIso<p.start||tglIso>p.end))return;
    __sigajiKoreksiNowCache.delete(sigajiKoreksiCacheKey(p.nama,nik));
  });
}
/** Potongan kehadiran periode terkunci: hitung ulang hanya jika sidik jari masukan berubah. */
function sigajiPotKehadiranTerkini(nik,p,idx){
  if(!nik||!p||!p.nama)return{total:0,details:[]};
  var fp=sigajiKoreksiSidikJari(nik,p,idx);
  var ck=sigajiKoreksiCacheKey(p.nama,nik);
  var hit=__sigajiKoreksiNowCache&&__sigajiKoreksiNowCache.get(ck);
  if(hit&&hit.fp===fp)return{total:hit.total,details:hit.details||[]};
  var now=sigajiPotKehadiranUntukPeriodeNik(nik,p,idx);
  var det=(now.details||[]).map(function(d){return{label:d.label,nilai:d.nilai};});
  var row={fp:fp,total:now.total||0,details:det};
  if(__sigajiKoreksiNowCache)__sigajiKoreksiNowCache.set(ck,row);
  return{total:row.total,details:det};
}
function sigajiCaptureAbsensiPotBaseline(p,overwrite){
  if(!p)return;
  if(!p.absensi_pot_baseline)p.absensi_pot_baseline={};
  var list=karyawanListPeriode(p);
  list.forEach(function(k){
    if(!k||!k.nik)return;
    if(!overwrite&&p.absensi_pot_baseline[k.nik]!==undefined)return;
    var pot=sigajiPotKehadiranUntukPeriodeNik(k.nik,p);
    var detCap=(pot.details||[]).map(function(d){return{label:d.label,nilai:d.nilai};});
    p.absensi_pot_baseline[k.nik]={
      total:pot.total||0,
      details:detCap,
      capturedAt:new Date().toISOString()
    };
  });
}
/** Setelah periode dikunci, samakan baseline periode lama = potongan absensi terkini (koreksi sudah masuk slip). */
function sigajiRebaselinePriorLockedAbsensiPot(periodeBaruDikunci){
  if(!periodeBaruDikunci||typeof sortPeriodesByPayrollYm!=='function')return;
  var ymActive=sigajiPeriodePayrollMeta(periodeBaruDikunci).ym;
  if(!ymActive)return;
  sortPeriodesByPayrollYm(periodes||[],false).forEach(function(p){
    if(!p||!p.snapshot_locked||!p.absensi_pot_baseline||p.nama===periodeBaruDikunci.nama)return;
    var ym=sigajiPeriodePayrollMeta(p).ym;
    if(!ym||ym>=ymActive)return;
    karyawanListPeriode(p).forEach(function(k){
      if(!k||!k.nik)return;
      var prev=p.absensi_pot_baseline[k.nik]||{};
      var pot=sigajiPotKehadiranTerkini(k.nik,p,typeof sigajiAbsensiIndex==='function'?sigajiAbsensiIndex(k.nik):null);
      if(Math.round(pot.total||0)===Math.round(prev.total||0))return;
      var det=(pot.details||[]).map(function(d){return{label:d.label,nilai:d.nilai};});
      p.absensi_pot_baseline[k.nik]={
        total:pot.total||0,
        details:det,
        capturedAt:prev.capturedAt||null,
        settledIn:periodeBaruDikunci.nama,
        settledAt:new Date().toISOString()
      };
    });
  });
}
/** Selisih potongan absensi vs baseline saat periode lama dikunci — dipotong / dikembalikan di slip bulan ini. */
function hitungKoreksiAbsensiBulanSebelumnya(nik,periodeAktifNama,idx){
  var out={total:0,details:[]};
  if(!nik||!periodeAktifNama)return out;
  if(perusahaan&&perusahaan.koreksi_absensi_otomatis===false)return out;
  var pCur=periodes.find(function(x){return x.nama===periodeAktifNama;})||PA();
  if(!pCur)return out;
  var ymCur=sigajiPeriodePayrollMeta(pCur).ym;
  if(!ymCur||typeof sortPeriodesByPayrollYm!=='function')return out;
  sortPeriodesByPayrollYm(periodes||[],false).forEach(function(p){
    if(!p||!p.snapshot_locked||!p.absensi_pot_baseline)return;
    var ym=sigajiPeriodePayrollMeta(p).ym;
    if(!ym||ym>=ymCur)return;
    var base=p.absensi_pot_baseline[nik];
    if(!base||base.total===undefined)return;
    var sc=sigajiHitungScopeNik(nik);
    var now=sc&&sc.pot.get(p.nama);
    if(!now){
      now=sigajiPotKehadiranTerkini(nik,p,idx||(idx=sigajiAbsensiIndex(nik)));
      if(sc)sc.pot.set(p.nama,now);
    }
    var delta=Math.round((now.total||0)-(base.total||0));
    if(!delta)return;
    out.total+=delta;
    var lbl='Koreksi absensi '+p.nama+(delta>0?' (tambahan potongan)':' (pengembalian)');
    out.details.push({label:lbl,nilai:delta,sourcePeriode:p.nama});
  });
  return out;
}
function ensureKarSnapshotPeriode(pNama,list){
  if(!pNama)return;
  if(!karSnapshot)karSnapshot={};
  if(!karSnapshot[pNama])karSnapshot[pNama]={};
  let changed=false;
  (list||[]).forEach(function(k){
    if(!k||!k.nik)return;
    if(karSnapshot[pNama][k.nik]===undefined){
      karSnapshot[pNama][k.nik]=snapshotKarForPeriodeEntry(k,pNama);
      changed=true;
    }
  });
  if(changed)saveAll();
}
function resolveKarForPeriode(k,pNama){
  if(!k||!pNama)return k;
  const snap=karSnapshot&&karSnapshot[pNama]&&karSnapshot[pNama][k.nik];
  if(!snap)return k;
  const out=Object.assign({},k);
  if(snap.gapok!==undefined)out.gapok=snap.gapok;
  if(snap.tunjangan!==undefined)out.tunjangan=deepCloneLite(snap.tunjangan);
  if(snap.potongan!==undefined)out.potongan=deepCloneLite(snap.potongan);
  if(snap.natura!==undefined)out.natura=deepCloneLite(snap.natura);
  if(snap.bpjs_aktif!==undefined)out.bpjs_aktif=deepCloneLite(snap.bpjs_aktif);
  if(snap.bpjs_manual!==undefined)out.bpjs_manual=deepCloneLite(snap.bpjs_manual);
  if(snap.pph_return!==undefined)out.pph_return=deepCloneLite(snap.pph_return);
  if(snap.cabangId!==undefined)out.cabangId=snap.cabangId;
  if(snap.siklus_gaji!==undefined)out.siklus_gaji=normalizeSiklusGaji(snap.siklus_gaji);
  if(snap.hari_gaji!==undefined)out.hari_gaji=typeof normalizeHariGaji==='function'?normalizeHariGaji(snap.hari_gaji):snap.hari_gaji;
  return out;
}
function upsertKarSnapshotForPeriode(nik,pNama){
  if(!nik||!pNama)return;
  if(isPeriodeLocked(pNama))return;
  var k=karyawan.find(function(x){return x.nik===nik;});
  if(!k)return;
  if(!karSnapshot)karSnapshot={};
  if(!karSnapshot[pNama])karSnapshot[pNama]={};
  karSnapshot[pNama][nik]=snapshotKarFromMaster(k);
}
/** Sinkronkan snapshot periode dari master (semua karyawan di periode). */
function refreshKarSnapshotFromMaster(pNama,list){
  if(!pNama||isPeriodeLocked(pNama))return false;
  var p=getPeriodeByNama(pNama)||PA();
  var arr=list||karyawanListPeriode(p);
  arr.forEach(function(k){if(k&&k.nik)upsertKarSnapshotForPeriode(k.nik,pNama);});
  saveAll();
  return true;
}
let spPayrollView='periode'; // 'periode' | 'master'
function isPayrollSnapshotMode(){return spPayrollView==='periode';}
function getPayrollTargetByNik(nik,createIfMissing,sourceMode){
  var mode=sourceMode||spPayrollView||'periode';
  const p=PA();
  const k=karyawan.find(function(x){return x.nik===nik;});
  if(!k)return null;
  if(mode==='master')return k;
  if(!p||!p.nama)return k;
  if(!karSnapshot)karSnapshot={};
  if(!karSnapshot[p.nama])karSnapshot[p.nama]={};
  if(!karSnapshot[p.nama][nik]){
    if(!createIfMissing)return k;
    karSnapshot[p.nama][nik]=snapshotKarForPeriodeEntry(k,p.nama);
  }
  const tgt=karSnapshot[p.nama][nik];
  if(tgt.potongan===undefined)tgt.potongan=deepCloneLite(k.potongan||[]);
  if(tgt.tunjangan===undefined)tgt.tunjangan=deepCloneLite(k.tunjangan||[]);
  if(tgt.natura===undefined)tgt.natura=deepCloneLite(k.natura||[]);
  if(tgt.bpjs_aktif===undefined)tgt.bpjs_aktif=deepCloneLite(k.bpjs_aktif||{});
  if(tgt.bpjs_manual===undefined)tgt.bpjs_manual=deepCloneLite(k.bpjs_manual||{});
  if(tgt.pph_return===undefined)tgt.pph_return={nilai:0,ket:''};
  if(tgt.gapok===undefined)tgt.gapok=Math.round(sigajiRp(k.gapok));
  // Penting: kembalikan REFERENCE snapshot asli (bukan copy),
  // agar perubahan (mis. pph_return=0) benar-benar tersimpan ke karSnapshot.
  tgt.nik=k.nik;
  tgt.nama=k.nama;
  return tgt;
}
function setSpPayrollView(mode){
  spPayrollView=mode==='master'?'master':'periode';
  var p=PA();
  var bP=document.getElementById('sp-mode-periode');
  var bM=document.getElementById('sp-mode-master');
  if(bP){
    bP.classList.toggle('is-active',spPayrollView==='periode');
    bP.style.removeProperty('border-color');
    bP.style.removeProperty('background');
    bP.style.removeProperty('color');
  }
  if(bM){
    bM.classList.toggle('is-active',spPayrollView==='master');
    bM.style.removeProperty('border-color');
    bM.style.removeProperty('background');
    bM.style.removeProperty('color');
  }
  var lbl=document.getElementById('sp-mode-lbl');
  if(lbl)lbl.textContent=spPayrollView==='periode'?('Periode aktif: '+(p&&p.nama?p.nama:'-')):'Perubahan ke Master global';
  var bdg=document.getElementById('sp-mode-badge');
  if(bdg){
    bdg.classList.remove('sp-mode-badge--periode','sp-mode-badge--master');
    if(spPayrollView==='periode'){
      bdg.textContent='EDIT SNAPSHOT PERIODE';
      bdg.classList.add('sp-mode-badge--periode');
    }else{
      bdg.textContent='EDIT MASTER GLOBAL';
      bdg.classList.add('sp-mode-badge--master');
    }
    bdg.style.removeProperty('background');
    bdg.style.removeProperty('color');
    bdg.style.removeProperty('border');
  }
  var hint=document.getElementById('kg-sp-saved-lbl');
  if(hint){
    hint.textContent=spPayrollView==='periode'
      ?'Mode Snapshot: nominal payroll yang diedit hanya berlaku untuk periode aktif.'
      :'Mode Master: kelola struktur/jenis komponen; nominal payroll dikelola di Snapshot Periode.';
  }
  if(!cpNik)return;
  var src=getPayrollTargetByNik(cpNik,true,spPayrollView);
  if(!src)return;
  syncGapokRpInput(document.getElementById('sp-gapok-f'),src.gapok||0);
  var gap=/** @type {HTMLInputElement|null} */(document.getElementById('sp-gapok-f'));if(gap)gap.readOnly=!isPayrollSnapshotMode();
  syncPphRetRpInput(document.getElementById('sp-pphret-val'),(src.pph_return&&src.pph_return.nilai)||0);
  var rk=/** @type {HTMLInputElement|null} */(document.getElementById('sp-pphret-ket'));if(rk)rk.value=(src.pph_return&&src.pph_return.ket)||'';
  syncPphReturnFieldState();
  function spTabOpen(id){
    var el=document.getElementById(id);
    if(!el)return false;
    if(typeof sigajiIsPanelVisible==='function')return sigajiIsPanelVisible(el);
    return el.style.display!=='none';
  }
  if(spTabOpen('sp-gaji')){renderTunjPanel(src);renderPotPanel(src);}
  if(spTabOpen('sp-bpjs'))loadBPJSPanel(src);
  if(spTabOpen('sp-natura'))renderNaturaPanel(src);
  if(spTabOpen('sp-pphret'))renderPPhRetPanel(src);
  bindPayrollRpInputs();
  updateGajiSummary();
}
function syncGapokRpInput(el,val){
  if(!el)return;
  el.value=typeof formatRpInputNum==='function'?formatRpInputNum(val||0):String(val||0);
  delete el.dataset.rpBound;
  delete el.dataset.rpEditing;
}
function syncPphRetRpInput(el,val){
  if(!el)return;
  el.value=typeof formatRpInputNum==='function'?formatRpInputNum(val||0):String(val||0);
  delete el.dataset.rpBound;
  delete el.dataset.rpEditing;
}
function bindPayrollRpInputs(){
  var root=document.getElementById('slide-panel-payroll');
  if(root&&typeof sigajiBindRpInputs==='function')sigajiBindRpInputs(root);
}
function getKarSnapshotProgress(pNama,list){
  var total=(list||[]).length;
  var snapMap=(karSnapshot&&karSnapshot[pNama])||{};
  var done=(list||[]).filter(function(k){return !!(k&&k.nik&&snapMap[k.nik]);}).length;
  return{done:done,total:total,ok:total>0&&done===total};
}
// ── HITUNG GAJI (dengan integrasi THR v9) ────────
/**
 * Hitung gaji satu karyawan untuk satu periode (slip, penggajian, laporan).
 * @param {KaryawanPayroll} k
 * @param {string} [pNama]
 * @param {{ skipResolve?: boolean }} [opts]
 * @returns {HitungGajiResult}
 */
var __sigajiHitungScope=null;
/**
 * Jalankan fn (render / ekspor sinkron) dengan cache hitung per karyawan: indeks absensi dan potongan
 * periode terkunci (koreksi absensi, rekonsiliasi PPh) dihitung sekali. Cache dibuang saat fn selesai —
 * jangan dipakai di sekitar kode yang mengubah absensi / snapshot di tengah jalan.
 */
function sigajiWithHitungCache(fn){
  if(__sigajiHitungScope)return fn();
  __sigajiHitungScope={byNik:new Map()};
  try{return fn();}finally{__sigajiHitungScope=null;}
}
function sigajiHitungScopeNik(nik){
  var s=__sigajiHitungScope;
  if(!s)return null;
  var x=s.byNik.get(nik);
  if(!x){x={idx:null,pot:new Map()};s.byNik.set(nik,x);}
  return x;
}
var sigajiBekuDalam=false;
function sigajiAmbilHasilBeku(p,nik){
  var hg=p&&p.hasil_gaji;
  if(!hg||hg.v!==1||!hg.byNik||!nik)return null;
  var row=hg.byNik[nik];
  if(!row)return null;
  return deepCloneLite(row);
}
/** Simpan hasil hitungGaji periode terkunci agar perubahan tarif tidak menulis ulang slip. */
function sigajiBekukanHasilPeriode(p,optsBeku){
  if(!p||!p.nama||sigajiBekuDalam)return false;
  if(typeof karyawanListPeriode!=='function')return false;
  optsBeku=optsBeku||{};
  sigajiBekuDalam=true;
  try{
    var byNik={};
    var aturanId='';
    karyawanListPeriode(p).forEach(function(kar){
      if(!kar||!kar.nik)return;
      var g=hitungGaji(kar,p.nama,{fresh:true});
      if(g&&g.aturanId)aturanId=g.aturanId;
      byNik[kar.nik]=g;
    });
    if(!Object.keys(byNik).length)return false;
    p.hasil_gaji={v:1,aturanId:aturanId,at:new Date().toISOString(),byNik:byNik};
    if(!optsBeku.skipSave&&typeof saveAll==='function')saveAll();
    return true;
  }finally{
    sigajiBekuDalam=false;
  }
}
function hitungGaji(k,pNama,opts){
  if(!__sigajiHitungScope)return sigajiWithHitungCache(function(){return hitungGaji(k,pNama,opts);});
  opts=opts||{};
  const pn=pNama||PA().nama;const p=periodes.find(x=>x.nama===pn)||PA();
  const tglAturan=tglAturanDariPeriode(p);
  const ptkpHit=typeof ptkpStatusUntukTanggal==='function'?ptkpStatusUntukTanggal(k,tglAturan):(k.ptkp||'TK0');
  if(!opts.fresh&&p&&p.snapshot_locked&&k&&k.nik){
    var bekuHit=sigajiAmbilHasilBeku(p,k.nik);
    if(bekuHit)return bekuHit;
  }
  if(!opts.skipResolve){
    ensureKarSnapshotPeriode(pn,[k]);
    k=resolveKarForPeriode(k,pn);
  }
  const hsc=sigajiHitungScopeNik(k.nik);
  const abIdx=()=>hsc.idx||(hsc.idx=sigajiAbsensiIndex(k.nik));
  const hkP=hariKerjaRange(p.start,p.end);
  const pr=prorata[k.nik]?.[pn];const isPR=pr?.enabled&&pr.hk>0;
  const prF=isPR?pr.hh/pr.hk:1;
  const siklusHit=gapokEffDariSiklus(k,p,prF);
  const gapokEff=siklusHit.gapokEff;
  const siklusGaji=siklusHit.siklus;
  const siklusUnits=siklusHit.units;
  let tBPJS=0,tBPJSFull=0,tGross=0,tTH=0;const tItems=[];
  var tunjGabungan=[].concat(k.tunjangan||[]).concat(getTunjVariabelForHitung(k.nik,pn));
  for(const t of tunjGabungan){
    const prMul=isPR&&t.prorata_ikut===false?1:prF;
    const eff=Math.round(sigajiRp(t.nilai)*prMul);
    switch(t.tipe){
      case'tetap':
        tBPJS+=eff;
        tBPJSFull+=Math.round(sigajiRp(t.nilai));
        tGross+=eff;tTH+=eff;tItems.push({...t,eff,inTH:true});break;
      case'tetap_no_bpjs':tGross+=eff;tTH+=eff;tItems.push({...t,eff,inTH:true});break;
      case'tidak_tetap':tGross+=eff;tTH+=eff;tItems.push({...t,eff,inTH:true});break;
      case'harian_exclude':{const tot=Math.round(sigajiRp(t.nilai)*prMul);tGross+=tot;tItems.push({...t,eff:tot,inTH:false,isHarian:true});break;}
      default:tGross+=eff;tTH+=eff;tItems.push({...t,eff,inTH:true});
    }
  }
  const natKP=(k.natura||[]).filter(n=>n.kp).reduce((s,n)=>s+sigajiRp(n.nilai),0);
  const natNKP=(k.natura||[]).filter(n=>!n.kp).reduce((s,n)=>s+sigajiRp(n.nilai),0);
  const lb=uangLemburKaryawanPeriode(k.nik,k,p);
  // THR: jika periode aktif ada THR, gabung ke gross PPh
  const periodeAdaTHR=!!p.thr_aktif;
  const thrObj=periodeAdaTHR?hitungTHRBruto(k,pNama):null;
  const thrBruto=(thrObj&&thrObj.eligible)?thrObj.nilai:0;

  // ── PEMBAYARAN BERHENTI (UPH / PHK) ────────────
  // Sumber data: k.tgl_berhenti + k.phk + hitungPesangon() (pesangon.js)
  const tglStopIso=toIsoDate(k.tgl_berhenti);
  // Cutoff: lihat periodeTglCutoffPhk — mendukung bayar lebih awal dari end (bank hari kerja).
  const stopCutoff=toIsoDate(periodeTglCutoffPhk(p));
  const pStartIso=toIsoDate(p.start);
  const isStopInPeriode=!!(tglStopIso&&pStartIso&&stopCutoff&&tglStopIso>=pStartIso&&tglStopIso<=stopCutoff);
  const alasan=(k.phk&&k.phk.alasan)?String(k.phk.alasan):'';
  const hasPhkAlasan=!!alasan.trim();
  const isResign=alasan.indexOf('resign')===0;
  let phkCtx=null;
  if(tglStopIso&&isStopInPeriode&&hasPhkAlasan&&typeof hitungPesangon==='function'){
    const r=hitungPesangon(k);
    if(r&&r.ok){
      const items=[
        {nama:'Uang Pesangon',nilai:Math.round(r.up||0)},
        {nama:'Uang Penghargaan Masa Kerja',nilai:Math.round(r.upmk||0)},
        {nama:'Uang Penggantian Hak',nilai:Math.round(r.uph||0)},
        {nama:'Uang pisah',nilai:Math.round(r.pisah||0)},
      ].filter(it=>it.nilai>0);
      const bruto=items.reduce((s,it)=>s+it.nilai,0);
      if(bruto>0){
        if(isResign){
          // Resign: UPH & uang pisah bukan "uang pesangon" (PP 68/2009) → ikut PPh 21
          // progresif (non-final), masuk grossPPh & take home seperti penghasilan biasa.
          const uphOnly=(items.find(it=>it.nama==='Uang Penggantian Hak')||{}).nilai||0;
          const pisahOnly=(items.find(it=>it.nama==='Uang pisah')||{}).nilai||0;
          if(uphOnly>0){
            tGross+=uphOnly;
            tTH+=uphOnly;
            tItems.push({nama:'Uang Penggantian Hak (Resign)',nilai:uphOnly,tipe:'tidak_tetap',eff:uphOnly,inTH:true,isHarian:false});
          }
          if(pisahOnly>0){
            tGross+=pisahOnly;
            tTH+=pisahOnly;
            tItems.push({nama:'Uang pisah (Resign)',nilai:pisahOnly,tipe:'tidak_tetap',eff:pisahOnly,inTH:true,isHarian:false});
          }
          phkCtx={mode:'resign',tgl:tglStopIso,items:items,bruto:bruto,pphFinal:0,pphFinalBase:0};
        }else{
          // PHK: dipisah, PPh 21 final pesangon dihitung sendiri
          const pphFinal=hitungPPhFinalPesangon(bruto,tglAturan);
          phkCtx={mode:'phk',tgl:tglStopIso,items:items,bruto:bruto,pphFinal:pphFinal,pphFinalBase:bruto};
        }
      }
    }
  }
  // BPJS: iuran sebulan penuh (tidak diprorata). Bulan resign: dasar gapok saja
  // (tunjangan tetap tidak diikutkan — kebijakan perusahaan).
  const isBpjsFullMonth=!!(tglStopIso&&isStopInPeriode&&hasPhkAlasan);
  const gapokBpjs=siklusGaji==='bulanan'
    ?Math.round(sigajiRp(k.gapok))
    :gapokKontrakSebulan(k,p,siklusGaji);
  const tunjBpjs=isBpjsFullMonth?0:tBPJSFull;
  const dasarBpjs=bpjsDasarUpah(gapokBpjs,tunjBpjs,bpjsUmkLokasi(k,tglAturan));
  const bpjs=calcBPJS(k,gapokBpjs,tunjBpjs,tglAturan);
  // BPJS Perusahaan (JKK+JKM+Kes) = natura kena pajak per PMK 168/2023
  const bpjsPrsNatKP=bpjs.jkk_prs+bpjs.jkm_prs+bpjs.kes_prs;
  const skipPotHadir=siklusGaji==='harian'||siklusGaji==='mingguan';
  const potKehadiran=skipPotHadir
    ?{total:0,details:[],gajiHarian:Math.round(sigajiRp(k.gapok)),nIzin:0,nSakit:0,n05S:0,n05I:0,nAlpha:0,nCuti:0,cutiDalamKuota:0,cutiLuarKuota:0}
    :hitungPotonganKehadiran(k.nik,p,hkP,Math.round(sigajiRp(k.gapok)),abIdx());
  const koreksiAbsensi=typeof hitungKoreksiAbsensiBulanSebelumnya==='function'?hitungKoreksiAbsensiBulanSebelumnya(k.nik,pn,abIdx()):{total:0,details:[]};
  const potHadirPph=(potKehadiran.total||0)+(koreksiAbsensi.total||0);
  const grossPPhRegular=Math.max(0,gapokEff+tGross+natKP+lb+bpjsPrsNatKP-potHadirPph);
  const grossPPh=grossPPhRegular+thrBruto; // PPh dihitung termasuk THR
  const brutoTH=gapokEff+tTH+lb;   // Natura fasilitas, tidak ditransfer. THR terpisah.
  // Deteksi masa pajak terakhir: hanya pegawai tetap (BPA1 / Pasal 17).
  // Tidak tetap tetap TER + BP21, termasuk Desember dan bulan resign.
  var terRateHarian=null;
  var tipeKerjaHit=typeof sigajiNormalizeKarTipe==='function'?sigajiNormalizeKarTipe(k.tipe_kerja,k):'tetap';
  var isPegawaiTetap=tipeKerjaHit!=='tidak_tetap';
  var isHarianTidakTetap=siklusGaji==='harian'&&tipeKerjaHit==='tidak_tetap';
  const isMasaPajakTerakhir=isPegawaiTetap&&(
    periodePakaiRekonsiliasiTahunan(p)||
    (!!tglStopIso&&isStopInPeriode&&hasPhkAlasan)
  );
  let pph,reconciliation=null;
  if(isMasaPajakTerakhir){
    const ytd=getBrutoYTD(k,pn);
    const brutoTahunan=ytd.totalBruto+grossPPh;
    const iuranTahun=(ytd.totalJhtJpKar||0)+(bpjs.jht_kar||0)+(bpjs.jp_kar||0);
    const tglAkhirPajak=(tglStopIso&&isStopInPeriode)?tglStopIso:(p.bayar||p.end||tglAturan);
    const nBlnBj=bulanKerjaPajakTahun(k,ytd.thn,tglAkhirPajak);
    const pphTahunan=hitungPPhTahunanProgresif(brutoTahunan,ptkpHit,tglAturan,{bulanKerja:nBlnBj,iuranJhtJpKar:iuranTahun});
    const pkpTahunan=hitungPkpTahunan(brutoTahunan,ptkpHit,tglAturan,{bulanKerja:nBlnBj,iuranJhtJpKar:iuranTahun});
    const pphBulanIni=pphTahunan-ytd.totalPPh;
    pph=Math.max(0,pphBulanIni);
    const selisih=pphBulanIni; // negatif = lebih bayar
    const isStopReason=!!(tglStopIso&&isStopInPeriode);
    const tipeLabel=periodePakaiRekonsiliasiTahunan(p)?'desember':(p.tipe_periode==='resign'||isStopReason)?'resign':p.tipe_periode;
    reconciliation={
      brutoYTD:ytd.totalBruto,pphYTD:ytd.totalPPh,
      saldoAwalBruto:ytd.saldoAwal?ytd.saldoAwal.bruto:0,
      saldoAwalPph:ytd.saldoAwal?ytd.saldoAwal.pph:0,
      saldoAwalIuran:ytd.saldoAwal?ytd.saldoAwal.iuran_jht_jp:0,
      saldoSdBulan:ytd.saldoAwal?ytd.saldoAwal.sd_bulan:0,
      brutoDariPeriode:Math.max(0,ytd.totalBruto-(ytd.saldoAwal?ytd.saldoAwal.bruto:0)),
      pphDariPeriode:Math.max(0,ytd.totalPPh-(ytd.saldoAwal?ytd.saldoAwal.pph:0)),
      brutoTahunan,pphTahunan,pkpTahunan,iuranTahunan:iuranTahun,
      pphBulanIni:selisih,
      lebihBayar:selisih<0?Math.abs(selisih):0,
      kurangBayar:selisih>0?selisih:0,
      opsiLebihBayar:p.opsi_lebih_bayar||'refund', // 'refund' | 'carryover'
      isPajakTerakhir:true,
      tipePeriode:tipeLabel,
      reason:isStopReason?'stop_in_period':(periodePakaiRekonsiliasiTahunan(p)?'desember':'other'),
      tglBerhenti:isStopReason?tglStopIso:''
    };
    if(selisih<0&&(p.opsi_lebih_bayar||'refund')==='refund') pph=0; // lebih bayar → PPh bulan ini 0
    if(!opts.skipKreditBawa)syncPphLebihBayarBawa(k,ytd.thn,reconciliation.lebihBayar,reconciliation.opsiLebihBayar);
  } else if(isHarianTidakTetap){
    var paysHarian=(siklusHit&&siklusHit.pays)||[];
    if(!paysHarian.length&&siklusUnits>0&&gapokEff>0){
      var uh=Math.round(gapokEff/siklusUnits);
      paysHarian=[];
      for(var ih=0;ih<siklusUnits;ih++)paysHarian.push({tgl:'',upah:uh,parsial:false});
    }
    var extraHarian=Math.max(0,grossPPh-gapokEff);
    var terH=hitungPPhTerHarianDariPays(paysHarian,extraHarian,ptkpHit,tglAturan);
    pph=terH.pph;
    terRateHarian=terH.terRate;
  } else {
    pph=hitungPPhBln(grossPPh,ptkpHit,tglAturan);
  }
  const pphTanpaThr=hitungPPhBln(grossPPhRegular,ptkpHit,tglAturan);
  const pphAtasThr=pph-pphTanpaThr;
  const potT=(k.potongan||[]).reduce((s,x)=>s+sigajiRp(x.nilai),0);
  const pphRet=sigajiRp(k.pph_return?.nilai);
  // Lebih bayar rekonsiliasi: refund = masuk THP bulan ini; carryover = cairkan di THP Januari tahun depan (PPh 21 Januari tetap).
  const refundPph=(reconciliation&&reconciliation.lebihBayar>0&&reconciliation.opsiLebihBayar==='refund')?reconciliation.lebihBayar:0;
  const refundPphBawa=(!opts.skipKreditBawa)?pphLebihBayarCairDiPeriode(k,pn):0;
  var jadwalBayar=null;
  if(siklusGaji!=='bulanan'&&typeof pecahPotonganCadangan==='function'){
    var paysJadwal=(siklusHit&&siklusHit.pays)||[];
    var potJadwal=bpjs.kes_kar+bpjs.jht_kar+bpjs.jp_kar+pph+potT;
    jadwalBayar=pecahPotonganCadangan(paysJadwal,potJadwal);
  }
  const sisaPotJadwal=(jadwalBayar&&jadwalBayar.sisaPotongan)||0;
  const totalPot=bpjs.kes_kar+bpjs.jht_kar+bpjs.jp_kar+potT+pph+potKehadiran.total+(koreksiAbsensi.total||0);
  const netoRegular=brutoTH-totalPot+pphRet+refundPph+refundPphBawa+sisaPotJadwal;
  const phkNet=(phkCtx&&phkCtx.mode==='phk')?(phkCtx.bruto-phkCtx.pphFinal):0;
  const neto=netoRegular+phkNet;
  const bebanPrs=bpjs.kes_prs+bpjs.jht_prs+bpjs.jp_prs+bpjs.jkk_prs+bpjs.jkm_prs;
  var bukuAturan=typeof aturanPajakUntukTanggal==='function'?aturanPajakUntukTanggal(tglAturan):null;
  var terRate=terRateHarian!=null?terRateHarian:tarifPPhBln(grossPPh,ptkpHit,tglAturan);
  var aturanId=bukuAturan&&bukuAturan.id?bukuAturan.id:'';
  return{gapokEff,gapokFull:sigajiRp(k.gapok),gapokRate:Math.round(sigajiRp(k.gapok)),siklusGaji,siklusUnits,tBPJS,tBPJSFull,tGross,tTH,tItems,natKP,natNKP,lb,bpjsPrsNatKP,grossPPhRegular,grossPPh,brutoTH,bpjs,pph,pphTanpaThr,pphAtasThr,potT,potKehadiran,koreksiAbsensi,pphRet,refundPph,refundPphBawa,totalPot,netoRegular,neto,bebanPrs,isPR,pr,thrBruto,thrObj,periodeAdaTHR,reconciliation,isMasaPajakTerakhir,phk:phkCtx,jadwalBayar,gapokBpjs,bpjsUpahTk:dasarBpjs.tk,bpjsUpahKes:dasarBpjs.kes,terRate,aturanId,ptkpStatus:ptkpHit};
}
function hitungPotonganKehadiran(nik,periode,hkPeriode,gapokEff,idx){
  const ap=perusahaan.aturan_potongan||{};const gajiHarian=hkPeriode>0?Math.round(gapokEff/hkPeriode):0;
  const abNik=absensi[nik]||{};
  // Fallback: jika browser memuat app.js versi campur (cache), pastikan helper tanggal ada
  const toIso=(typeof toIsoDate==='function')?toIsoDate:function(v){
    if(v==null||v==='')return'';
    var t=String(v).trim();if(t.length>=10)t=t.substring(0,10);
    if(/^\d{4}-\d{2}-\d{2}$/.test(t))return t;
    var d=new Date(t);if(isNaN(d.getTime()))return'';
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  };
  const pStart=toIso((periode&&periode.start)||'2026-01-01'),pEnd=toIso((periode&&periode.end)||'2026-12-31');
  var kar=sigajiKarByNik(nik);
  var tStop=toIso(kar&&kar.tgl_berhenti);
  let nIzin=0,nSakit=0,n05S=0,n05I=0,nAlpha=0,nCuti=0,nCutiSebelumIstirahat=0;
  const entries=idx?sigajiAbsensiInRange(idx,pStart,pEnd):Object.entries(abNik);
  for(const[tglRaw,st]of entries){
    const tgl=toIso(tglRaw);
    if(!tgl||tgl<pStart||tgl>pEnd)continue;
    if(tStop&&tgl>=tStop)continue; // setelah resign tidak dihitung potongan kehadiran
    var tMasuk=toIso(kar&&kar.masuk);
    if(tMasuk&&tgl<tMasuk)continue;
    var dow=new Date(tgl+'T12:00:00').getDay();
    if(typeof isHariLiburKerja==='function'&&isHariLiburKerja(dow))continue;
    if(typeof isHL==='function'&&isHL(tgl))continue;
    if(sigajiDalamIstirahatPanjang(kar,tgl))continue;
    if(st==='resign'||st==='libur'||st==='libnas')continue;
    if(st==='izin')nIzin++;else if(st==='sakit')nSakit++;else if(st==='setengah_sakit')n05S++;else if(st==='setengah_ijin')n05I++;else if(st==='alpha')nAlpha++;else if(st==='cuti'){nCuti++;if(sigajiCutiTetapDalamKuotaIstirahat(kar,tgl))nCutiSebelumIstirahat++;}
  }
  const end=new Date((periode&&periode.end?String(periode.end):'2026-12-31')+'T12:00:00');
  const yr=end.getFullYear();const kuota=kuotaCutiKaryawan(kar,yr);
  const cb=(typeof countCutiBersamaUntukTahunDanPeriode==='function')?countCutiBersamaUntukTahunDanPeriode(yr,periode,nik):countCutiBersama(yr,nik);
  const totalSudahCuti=cutiManualUntukTahunDanPeriode(nik,yr,periode,idx)+cb;
  var dalamSebelum=0;
  if(sigajiTahunAdaIstirahatPanjang(kar,yr)&&nCutiSebelumIstirahat>0){
    var normal=sigajiKuotaNormalTahun(kar,yr);
    var sebelumPeriode=sigajiCutiKerjaSebelumIstirahat(nik,kar,addDaysIso(pStart,-1),idx);
    var sisaNormal=Math.max(0,normal-sebelumPeriode);
    dalamSebelum=Math.min(nCutiSebelumIstirahat,sisaNormal);
  }
  const nCutiSetelah=nCuti-nCutiSebelumIstirahat;
  const kuotaSisa=Math.max(0,kuota-(totalSudahCuti-nCuti));
  const cutiDalamKuota=dalamSebelum+Math.min(nCutiSetelah,kuotaSisa);const cutiLuarKuota=nCuti-cutiDalamKuota;
  function pot(mode,nilai,hari){if(hari<=0)return 0;switch(mode){case'tidak_dipotong':return 0;case'prorata':return Math.round(gajiHarian*hari);case'prorata_setengah':return Math.round(gajiHarian*hari*.5);case'nominal':return Math.round((nilai||0)*hari);case'persen':return Math.round(gajiHarian*(nilai||0)/100*hari);default:return 0;}}
  const pCDK=pot(ap.cuti_dalam_kuota?.mode||'tidak_dipotong',ap.cuti_dalam_kuota?.nilai||0,cutiDalamKuota);
  const pCLK=pot(ap.cuti_luar_kuota?.mode||'prorata',ap.cuti_luar_kuota?.nilai||0,cutiLuarKuota);
  const pIzin=pot(ap.izin?.mode||'prorata',ap.izin?.nilai||0,nIzin);const pSakit=pot(ap.sakit?.mode||'prorata',ap.sakit?.nilai||0,nSakit);
  const p05S=pot(ap.setengah_sakit?.mode||'prorata_setengah',ap.setengah_sakit?.nilai||0,n05S);
  const p05I=pot(ap.setengah_ijin?.mode||'prorata_setengah',ap.setengah_ijin?.nilai||0,n05I);
  const pAlpha=pot(ap.alpha?.mode||'prorata',ap.alpha?.nilai||0,nAlpha);
  const total=pCDK+pCLK+pIzin+pSakit+p05S+p05I+pAlpha;const details=[];
  if(pCDK>0)details.push({label:`Cuti dlm kuota (${cutiDalamKuota}hr)`,nilai:pCDK});if(pCLK>0)details.push({label:`Cuti luar kuota (${cutiLuarKuota}hr)`,nilai:pCLK});
  if(pIzin>0)details.push({label:`Izin (${nIzin}hr)`,nilai:pIzin});if(pSakit>0)details.push({label:`Sakit (${nSakit}hr)`,nilai:pSakit});
  if(p05S>0)details.push({label:`1/2 Sakit (${n05S}hr)`,nilai:p05S});if(p05I>0)details.push({label:`1/2 Izin (${n05I}hr)`,nilai:p05I});if(pAlpha>0)details.push({label:`Alpha (${nAlpha}hr)`,nilai:pAlpha});
  return{total,details,gajiHarian,nIzin,nSakit,n05S,n05I,nAlpha,nCuti,cutiDalamKuota,cutiLuarKuota};
}
