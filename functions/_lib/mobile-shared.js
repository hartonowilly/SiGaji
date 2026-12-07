/**
 * Logika bersama API mobile absensi & cuti SiGaji.
 */
import {
  loadUsersForAuth,
  matchSigajiUserForAuth,
} from './cf-shared.js';
import {
  loadCloudPayload,
  saveCloudPayload,
  saveAbsensiChanges,
  getAbsensiStatus,
  fetchAll,
} from './tenant-data.js';

export { loadCloudPayload, saveCloudPayload };

const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

export function workDateJakarta(isoNow) {
  const t = isoNow ? new Date(isoNow) : new Date();
  const j = new Date(t.getTime() + JAKARTA_OFFSET_MS);
  const y = j.getUTCFullYear();
  const m = String(j.getUTCMonth() + 1).padStart(2, '0');
  const d = String(j.getUTCDate()).padStart(2, '0');
  return y + '-' + m + '-' + d;
}

export function haversineM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function parseDateOnly(s) {
  const t = String(s || '').trim().substring(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return null;
  return t;
}

export function addDaysIso(iso, n) {
  const d = new Date(iso + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return d.toISOString().substring(0, 10);
}

/** Sabtu hari kerja: penugasan lokasi, atau perusahaan 6 hari. Jangan default true. */
export function payloadWorksSaturday(payload, assignedSaturday) {
  if (assignedSaturday === true) return true;
  const hk = (payload && payload.perusahaan && payload.perusahaan.hariKerja) || 6;
  return hk === 6;
}

export function enumerateWorkDates(payload, dateFrom, dateTo, worksSaturday, opts) {
  const hk = (payload && payload.perusahaan && payload.perusahaan.hariKerja) || 6;
  const hariLibur = (payload && payload.hariLibur) || [];
  const hlMap = {};
  hariLibur.forEach((l) => {
    if (l && l.tgl) hlMap[String(l.tgl).substring(0, 10)] = l.tipe || '';
  });
  const satOk = worksSaturday === true || hk === 6;
  const out = [];
  let cur = dateFrom;
  while (cur <= dateTo) {
    const dow = new Date(cur + 'T12:00:00').getDay();
    if (dow === 0) {
      cur = addDaysIso(cur, 1);
      continue;
    }
    if (dow === 6 && !satOk) {
      cur = addDaysIso(cur, 1);
      continue;
    }
    // Libur nasional, perusahaan, dan libnas selalu dilewati.
    // cuti-bersama ikut dilewati, kecuali pengajuan cuti mengirim cutiBersamaHariKerja
    // (sakelar mati: perusahaan tetap masuk, hari itu hari kerja biasa).
    if (Object.prototype.hasOwnProperty.call(hlMap, cur)) {
      const anggapKerja = opts && opts.cutiBersamaHariKerja && hlMap[cur] === 'cuti-bersama';
      if (!anggapKerja) {
        cur = addDaysIso(cur, 1);
        continue;
      }
    }
    out.push(cur);
    cur = addDaysIso(cur, 1);
  }
  return out;
}

function leaveWorkDateOpts(payload) {
  if (payload && payload.masterCuti && payload.masterCuti.cbPotong === false) {
    return { cutiBersamaHariKerja: true };
  }
  return undefined;
}

export function applyLeaveToPayload(payload, nik, dateFrom, dateTo, absensiStatus, worksSaturday) {
  const dates = enumerateWorkDates(payload, dateFrom, dateTo, worksSaturday, leaveWorkDateOpts(payload));
  if (!payload.absensi) payload.absensi = {};
  if (!payload.absensi[nik]) payload.absensi[nik] = {};
  dates.forEach((d) => {
    payload.absensi[nik][d] = absensiStatus;
  });
  return dates;
}

/** Verifikasi token + cocokkan user SiGaji. Payload tenant tidak dimuat di sini (hemat egress) — panggil loadCloudPayload bila perlu. */
export async function assertCallerAuthenticated(sb, jwt, tenant) {
  if (!jwt) throw new Error('Missing Authorization bearer token');
  const { data: u, error: ue } = await sb.auth.getUser(jwt);
  if (ue || !u || !u.user) throw new Error('Invalid auth token');
  const users = await loadUsersForAuth(sb, tenant);
  const me = matchSigajiUserForAuth(users, u.user);
  if (!me) {
    throw new Error(
      'Akun tidak terhubung ke data SiGaji — samakan email login dengan Manajemen User'
    );
  }
  return { user: u.user, role: me.role, me };
}

export async function assertCallerIsHrdOrAdminMobile(sb, jwt, tenant) {
  const ctx = await assertCallerAuthenticated(sb, jwt, tenant);
  if (ctx.role !== 'Admin' && ctx.role !== 'HRD') {
    throw new Error('Forbidden — hanya Admin/HRD');
  }
  return ctx;
}

export async function assertCallerWithNik(sb, jwt, tenant) {
  const ctx = await assertCallerAuthenticated(sb, jwt, tenant);
  const nik = ctx.me && ctx.me.nik ? String(ctx.me.nik).trim() : '';
  if (!nik) throw new Error('User belum punya NIK karyawan — hubungi HRD');
  return Object.assign(ctx, { nik });
}

export async function fetchAssignmentsForDate(sb, tenant, nik, workDate) {
  const { data, error } = await sb
    .from('sigaji_location_assignments')
    .select('id,location_id,works_saturday,date_from,date_to')
    .eq('tenant_key', tenant)
    .eq('nik', nik)
    .lte('date_from', workDate)
    .gte('date_to', workDate);
  if (error) throw error;
  return data || [];
}

export async function fetchLocationById(sb, tenant, id) {
  const { data, error } = await sb
    .from('sigaji_work_locations')
    .select('*')
    .eq('tenant_key', tenant)
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function fetchDefaultKantorLocations(sb, tenant) {
  const { data, error } = await sb
    .from('sigaji_work_locations')
    .select('*')
    .eq('tenant_key', tenant)
    .eq('aktif', true)
    .in('tipe', ['kantor', 'site', 'mess', 'dinas', 'lainnya']);
  if (error) throw error;
  return data || [];
}

export async function resolveAllowedLocations(sb, tenant, nik, workDate) {
  const assigns = await fetchAssignmentsForDate(sb, tenant, nik, workDate);
  const locs = [];
  for (const a of assigns) {
    const loc = await fetchLocationById(sb, tenant, a.location_id);
    if (loc && loc.aktif) locs.push(loc);
  }
  if (locs.length) return { locations: locs, worksSaturday: assigns.some((x) => x.works_saturday) };
  const all = await fetchDefaultKantorLocations(sb, tenant);
  const kantor = all.filter((l) => l.tipe === 'kantor');
  return {
    locations: kantor.length ? kantor : all,
    worksSaturday: false,
  };
}

export function matchGeofence(lat, lon, locations) {
  let best = null;
  let bestDist = Infinity;
  for (const loc of locations) {
    const d = haversineM(lat, lon, loc.lat, loc.lon);
    if (d <= loc.radius_m && d < bestDist) {
      best = loc;
      bestDist = d;
    }
  }
  return best ? { location: best, distanceM: Math.round(bestDist) } : null;
}

/** Jarak ke lokasi terdekat (selalu dihitung, termasuk di luar radius). */
export function nearestLocation(lat, lon, locations) {
  let best = null;
  let bestDist = Infinity;
  for (const loc of locations) {
    const d = haversineM(lat, lon, loc.lat, loc.lon);
    if (d < bestDist) {
      best = loc;
      bestDist = d;
    }
  }
  if (!best) return null;
  const radiusM = Number(best.radius_m) || 200;
  return {
    location: best,
    distanceM: Math.round(bestDist),
    radiusM,
    inside: bestDist <= radiusM,
  };
}

export function formatDistanceM(meters) {
  const m = Math.round(Number(meters) || 0);
  if (m >= 1000) {
    const km = m / 1000;
    const rounded = km >= 10 ? Math.round(km) : Math.round(km * 10) / 10;
    return rounded + ' km';
  }
  return m + ' m';
}

export function gpsPreviewPayload(lat, lon, locations) {
  const nearest = nearestLocation(lat, lon, locations);
  if (!nearest) {
    return { ok: false, error: 'Tidak ada lokasi kerja aktif' };
  }
  const match = matchGeofence(lat, lon, locations);
  const distLbl = formatDistanceM(nearest.distanceM);
  const radLbl = formatDistanceM(nearest.radiusM);
  const message = nearest.inside
    ? 'Lokasi terdekat: ' +
      nearest.location.nama +
      ' — ' +
      distLbl +
      ' (dalam radius ✓)'
    : 'Lokasi terdekat: ' +
      nearest.location.nama +
      ' — ' +
      distLbl +
      ' di luar radius (butuh ≤ ' +
      radLbl +
      ')';
  return {
    ok: true,
    nearest: {
      id: nearest.location.id,
      nama: nearest.location.nama,
      tipe: nearest.location.tipe || null,
      lat: nearest.location.lat,
      lon: nearest.location.lon,
      distance_m: nearest.distanceM,
      distance_label: distLbl,
      radius_m: nearest.radiusM,
      radius_label: radLbl,
      inside: nearest.inside,
    },
    matched_location_id: match ? match.location.id : null,
    matched_location_nama: match ? match.location.nama : null,
    can_submit: !!match,
    message,
  };
}

export function companyJamMasuk(payload) {
  const jm =
    payload &&
    payload.perusahaan &&
    String(payload.perusahaan.jamMasuk || payload.perusahaan.jam_masuk || '').trim();
  return /^\d{1,2}:\d{2}$/.test(jm) ? jm : '08:00';
}

export function minutesLateFromIso(isoCheckIn, jamMasuk, workDate) {
  if (!isoCheckIn || !workDate) return null;
  const parts = String(jamMasuk || '08:00').split(':');
  const hh = parseInt(parts[0], 10) || 8;
  const mm = parseInt(parts[1], 10) || 0;
  const deadline = new Date(workDate + 'T' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ':00+07:00');
  const cin = new Date(isoCheckIn);
  const diff = Math.round((cin.getTime() - deadline.getTime()) / 60000);
  return diff > 0 ? diff : 0;
}

export async function syncAlphaFromMobileAttendance(sb, tenant, payload, dateFrom, dateTo) {
  const karyawan = (payload && payload.karyawan) || [];
  const absensi = payload.absensi || (payload.absensi = {});
  let marked = 0;
  const today = workDateJakarta();
  const end = dateTo > today ? today : dateTo;
  if (end < dateFrom) return { marked: 0, dates: [] };

  const logs = await fetchAll(() =>
    sb
      .from('sigaji_attendance_logs')
      .select('nik,work_date,event_type,validation_status')
      .eq('tenant_key', tenant)
      .gte('work_date', dateFrom)
      .lte('work_date', end)
      .eq('event_type', 'check_in')
      .order('work_date')
      .order('nik')
  );
  const cinMap = {};
  const mobileNiks = new Set();
  (logs || []).forEach((r) => {
    if (!r || !r.nik) return;
    const nik = String(r.nik).trim();
    mobileNiks.add(nik);
    cinMap[nik + '|' + r.work_date] = r.validation_status;
  });
  const assigns = await fetchAll(() =>
    sb.from('sigaji_location_assignments').select('nik').eq('tenant_key', tenant)
  );
  (assigns || []).forEach((r) => {
    if (r && r.nik) mobileNiks.add(String(r.nik).trim());
  });

  const satOk = payloadWorksSaturday(payload, false);
  const affectedDates = new Set();
  for (const k of karyawan) {
    if (!k || !k.nik || k.aktif === false) continue;
    const nik = String(k.nik).trim();
    if (!mobileNiks.has(nik)) continue;
    const masuk = k.masuk ? String(k.masuk).substring(0, 10) : '';
    const stop = k.tgl_berhenti ? String(k.tgl_berhenti).substring(0, 10) : '';
    // Tetap tanpa cutiBersamaHariKerja. Opsi itu hanya untuk pengajuan cuti.
    // Dipakai di sini, karyawan bisa tercatat alpha pada hari cuti bersama.
    const dates = enumerateWorkDates(payload, dateFrom, end, satOk);
    if (!absensi[nik]) absensi[nik] = {};
    for (const d of dates) {
      if (masuk && d < masuk) continue;
      if (stop && d >= stop) continue;
      const cur = absensi[nik][d];
      if (cur && cur !== 'alpha') continue;
      const st = cinMap[nik + '|' + d];
      if (st === 'ok' || st === 'pending_review') continue;
      if (absensi[nik][d] !== 'alpha') {
        absensi[nik][d] = 'alpha';
        marked++;
        affectedDates.add(d);
      }
    }
  }
  if (marked) await saveCloudPayload(sb, tenant, payload);
  return { marked, dates: [...affectedDates] };
}

export function afterCheckinPairValid(checkInRow, checkOutRow) {
  return !!(checkInRow && checkOutRow);
}

export function attendancePairAllowsHadir(cin, cout) {
  if (!cin || !cout) return false;
  if (cin.validation_status === 'rejected' || cout.validation_status === 'rejected') {
    return false;
  }
  return cin.validation_status === 'ok' && cout.validation_status === 'ok';
}

export async function applyHadirFromAttendance(sb, tenant, payload, nik, workDate) {
  const { data: logs } = await sb
    .from('sigaji_attendance_logs')
    .select('event_type,validation_status')
    .eq('tenant_key', tenant)
    .eq('nik', nik)
    .eq('work_date', workDate);
  const cin = (logs || []).find((x) => x.event_type === 'check_in');
  const cout = (logs || []).find((x) => x.event_type === 'check_out');
  if (!attendancePairAllowsHadir(cin, cout)) return false;
  if (!payload.absensi) payload.absensi = {};
  if (!payload.absensi[nik]) payload.absensi[nik] = {};
  payload.absensi[nik][workDate] = 'hadir';
  return true;
}

export async function clearHadirFromAttendance(sb, tenant, nik, workDate) {
  if ((await getAbsensiStatus(sb, tenant, nik, workDate)) !== 'hadir') return false;
  await saveAbsensiChanges(sb, tenant, { [nik]: { [workDate]: null } });
  return true;
}

export async function trySyncHadirFromAttendance(sb, tenant, nik, workDate) {
  const scratch = { absensi: {} };
  const changed = await applyHadirFromAttendance(sb, tenant, scratch, nik, workDate);
  if (changed) await saveAbsensiChanges(sb, tenant, scratch.absensi);
  return changed;
}

/** Apakah HRD/Admin boleh approve/reject log ini. */
export function attendanceCanDecide(row, decide) {
  if (!row || !decide) return false;
  const st = row.validation_status;
  if (decide === 'approve') {
    return st === 'pending_review' || st === 'outside_geofence';
  }
  if (decide === 'reject') {
    return st === 'pending_review' || st === 'outside_geofence' || st === 'ok';
  }
  return false;
}

/** @deprecated gunakan attendanceCanDecide */
export function attendanceDecideAllowedStatuses() {
  return ['pending_review', 'outside_geofence', 'ok'];
}

export function canRetryAttendanceEvent(row) {
  return (
    !row ||
    row.validation_status === 'rejected' ||
    row.validation_status === 'outside_geofence'
  );
}

export function checkInBlocksCheckOut(cin) {
  return !!(
    cin &&
    cin.validation_status &&
    cin.validation_status !== 'rejected' &&
    cin.validation_status !== 'outside_geofence'
  );
}

// ── Kuota cuti (selaras rekap Absensi → tab Cuti) ───────────────────────────

export function isHariLiburKerjaDow(dow, hariKerja) {
  const hk = hariKerja || 6;
  if (hk === 5) return dow === 0 || dow === 6;
  return dow === 0;
}

function getCrossYearTailRanges(payload, yr) {
  const y = String(yr);
  const yearStart = y + '-01-01';
  const prevDay = addDaysIso(yearStart, -1);
  const tails = [];
  (payload.periodes || []).forEach((p) => {
    const s = parseDateOnly(p && p.start);
    const e = parseDateOnly(p && p.end);
    if (!s || !e) return;
    if (!(s < yearStart && e >= yearStart)) return;
    const tailStart = s;
    const tailEnd = e < yearStart ? e : prevDay;
    if (tailStart <= tailEnd) tails.push({ start: tailStart, end: tailEnd });
  });
  return tails;
}

/** UU 27/2026 Pasal 313 berlaku 28 Oktober 2026. Pasal 118 ayat (6) sejak tanggal ini. */
function cutiBersamaTidakPotongSejak() {
  return '2026-10-28';
}

function isCutiBersamaPotongKuotaTgl(payload, tglIso) {
  const masterCuti = payload.masterCuti || {};
  // Sakelar mati: perusahaan tidak menerapkan cuti bersama, absen C adalah cuti pribadi.
  if (masterCuti.cbPotong === false) return false;
  const d = parseDateOnly(tglIso);
  if (!d) return false;
  // Sakelar nyala: hari cuti bersama bukan cuti pribadi, sebelum maupun sesudah 28 Oktober 2026.
  // Pengurangan jatah sendiri berhenti pada tanggal itu lewat countCutiBersamaYear.
  const lib = (payload.hariLibur || []).find(
    (x) => x && parseDateOnly(x.tgl) === d && x.tipe === 'cuti-bersama'
  );
  if (!lib) return false;
  const hk = (payload.perusahaan && payload.perusahaan.hariKerja) || 6;
  return !isHariLiburKerjaDow(new Date(d + 'T12:00:00').getDay(), hk);
}

function cutiManualTrackingYear(payload, nik, yr) {
  const y = String(yr);
  const ys = y + '-01-01';
  const ab = (payload.absensi && payload.absensi[nik]) || {};
  let n = 0;
  Object.keys(ab).forEach((raw) => {
    if (ab[raw] !== 'cuti') return;
    const d = parseDateOnly(raw);
    if (!d || !d.startsWith(y)) return;
    if (isCutiBersamaPotongKuotaTgl(payload, d)) return;
    n++;
  });
  const tails = getCrossYearTailRanges(payload, yr);
  if (!tails.length) return n;
  Object.keys(ab).forEach((raw) => {
    if (ab[raw] !== 'cuti') return;
    const d = parseDateOnly(raw);
    if (!d || d >= ys) return;
    if (isCutiBersamaPotongKuotaTgl(payload, d)) return;
    for (let i = 0; i < tails.length; i++) {
      const r = tails[i];
      if (d >= r.start && d <= r.end) {
        n++;
        break;
      }
    }
  });
  return n;
}

function tglMasukFromPayload(payload, nik) {
  if (!nik) return '';
  const list = (payload && payload.karyawan) || [];
  const k = list.find((x) => x && String(x.nik) === String(nik));
  return parseDateOnly(k && k.masuk) || '';
}

function cutiBersamaSetelahMasuk(tgl, masuk) {
  if (!tgl || !masuk) return true;
  return tgl >= masuk;
}

function countCutiBersamaYear(payload, yr, nik) {
  const masterCuti = payload.masterCuti || {};
  if (masterCuti.cbPotong === false) return 0;
  const y = String(yr);
  const hk = (payload.perusahaan && payload.perusahaan.hariKerja) || 6;
  const masuk = tglMasukFromPayload(payload, nik);
  return (payload.hariLibur || []).filter((l) => {
    if (!l || l.tipe !== 'cuti-bersama') return false;
    const t = parseDateOnly(l.tgl);
    if (!t || !t.startsWith(y)) return false;
    if (t >= cutiBersamaTidakPotongSejak()) return false;
    if (!cutiBersamaSetelahMasuk(t, masuk)) return false;
    return !isHariLiburKerjaDow(new Date(t + 'T12:00:00').getDay(), hk);
  }).length;
}

function countCutiBersamaTrackingYear(payload, yr, nik) {
  let n = countCutiBersamaYear(payload, yr, nik);
  const tails = getCrossYearTailRanges(payload, yr);
  if (!tails.length) return n;
  const masterCuti = payload.masterCuti || {};
  if (masterCuti.cbPotong === false) return n;
  const y = String(yr);
  const hk = (payload.perusahaan && payload.perusahaan.hariKerja) || 6;
  const masuk = tglMasukFromPayload(payload, nik);
  const extra = (payload.hariLibur || []).filter((l) => {
    if (!l || l.tipe !== 'cuti-bersama') return false;
    const d = parseDateOnly(l.tgl);
    if (!d || d >= y + '-01-01') return false;
    if (d >= cutiBersamaTidakPotongSejak()) return false;
    if (!cutiBersamaSetelahMasuk(d, masuk)) return false;
    if (isHariLiburKerjaDow(new Date(d + 'T12:00:00').getDay(), hk)) return false;
    return tails.some((r) => d >= r.start && d <= r.end);
  }).length;
  return n + extra;
}

/** Hari kerja dalam rentang yang akan diisi status cuti (sama aturan pengajuan). */
export function countLeaveWorkDays(payload, dateFrom, dateTo, worksSaturday) {
  return enumerateWorkDates(payload, dateFrom, dateTo, worksSaturday, leaveWorkDateOpts(payload)).length;
}

function countLeaveWorkDaysInYear(payload, dateFrom, dateTo, worksSaturday, yr) {
  const y = String(yr);
  return enumerateWorkDates(payload, dateFrom, dateTo, worksSaturday, leaveWorkDateOpts(payload)).filter((d) =>
    d.startsWith(y)
  ).length;
}

function yearsInRange(dateFrom, dateTo) {
  const ys = new Set();
  const y0 = parseInt(String(dateFrom).substring(0, 4), 10);
  const y1 = parseInt(String(dateTo).substring(0, 4), 10);
  for (let y = y0; y <= y1; y++) ys.add(y);
  return [...ys];
}

function masaKerjaBulanSampaiMobile(k, sampaiIso) {
  if (!k) return 0;
  const start = new Date(String(k.masuk || '2020-01-01').substring(0, 10) + 'T12:00:00');
  const iso = String(sampaiIso || '').substring(0, 10);
  const end = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T12:00:00') : new Date();
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return 0;
  let m = (end.getFullYear() - start.getFullYear()) * 12 + (end.getMonth() - start.getMonth());
  if (end.getDate() < start.getDate()) m--;
  return Math.max(0, m);
}

function istirahatPanjangMenimpaTahun(k, yr) {
  const mulai = parseDateOnly(k && k.istirahat_panjang_mulai);
  if (!mulai) return false;
  const dt = new Date(mulai + 'T12:00:00');
  if (isNaN(dt.getTime())) return false;
  dt.setDate(dt.getDate() + 29);
  const selesai =
    dt.getFullYear() +
    '-' +
    String(dt.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(dt.getDate()).padStart(2, '0');
  const y = parseInt(String(yr || ''), 10);
  if (!y) return false;
  return parseInt(mulai.slice(0, 4), 10) <= y && parseInt(selesai.slice(0, 4), 10) >= y;
}

function kuotaCutiDasarMobile(payload, k, yr) {
  const yCuti = parseInt(String(yr || ''), 10) || new Date().getFullYear();
  if (k && istirahatPanjangMenimpaTahun(k, yCuti)) return 0;
  const base = Math.max(0, parseInt(String((payload.masterCuti && payload.masterCuti.kuota) || 12), 10) || 12);
  const mode = String((payload.masterCuti && payload.masterCuti.hakBaru) || 'langsung');
  if (!k || mode === 'langsung') return base;
  const y = parseInt(String(yr || ''), 10) || new Date().getFullYear();
  let acuan = String(y) + '-12-31';
  const stop = k.tgl_berhenti ? String(k.tgl_berhenti).substring(0, 10) : '';
  if (stop && stop < acuan) acuan = stop;
  const mb = masaKerjaBulanSampaiMobile(k, acuan);
  if (mode === 'setelah_12bln') return mb >= 12 ? base : 0;
  if (mode === 'prorata' && mb < 12) return Math.floor((base * mb) / 12);
  return base;
}

function bacaSisaCutiTahunMobile(k, yr) {
  const map = k && k.cuti_sisa_tahun;
  if (!map || typeof map !== 'object') return null;
  const raw = map[String(yr)] != null ? map[String(yr)] : map[yr];
  if (raw == null || raw === '') return null;
  const n = parseFloat(String(raw));
  return Number.isNaN(n) ? null : Math.max(0, n);
}

function sisaCutiTahunUntukBawaMobile(payload, k, yr) {
  if (!k) return 0;
  const masuk = k.masuk ? String(k.masuk).substring(0, 10) : '';
  if (masuk && parseInt(masuk.substring(0, 4), 10) > yr) return 0;
  const stop = k.tgl_berhenti ? String(k.tgl_berhenti).substring(0, 10) : '';
  if (stop && stop < String(yr) + '-01-01') return 0;
  const tersimpan = bacaSisaCutiTahunMobile(k, yr);
  if (tersimpan != null) return tersimpan;
  if (!k.nik) return 0;
  const y = parseInt(String(yr), 10);
  const cutoff = payload && payload.archiveCutoffYm ? String(payload.archiveCutoffYm) : '';
  if (/^\d{4}-\d{2}$/.test(cutoff) && cutoff > String(y) + '-01') return 0;
  const terpakai =
    cutiManualTrackingYear(payload, k.nik, yr) + countCutiBersamaTrackingYear(payload, yr, k.nik);
  return Math.max(0, kuotaCutiDasarMobile(payload, k, yr) - terpakai);
}

function kuotaCutiKaryawanMobile(payload, k, yr) {
  const y = parseInt(String(yr || ''), 10) || new Date().getFullYear();
  const co = String((payload.masterCuti && payload.masterCuti.carryover) || 'no');
  const dasar = kuotaCutiDasarMobile(payload, k, y);
  if (!k || !k.nik || (co !== 'yes' && co !== 'max5')) return dasar;
  let sisa = sisaCutiTahunUntukBawaMobile(payload, k, y - 1);
  if (sisa < 0) sisa = 0;
  const bawa = co === 'max5' ? Math.min(5, sisa) : sisa;
  return dasar + bawa;
}

export function computeCutiBalanceForYear(payload, nik, yr, extraPendingDays) {
  const list = (payload && payload.karyawan) || [];
  const k = list.find((x) => x && String(x.nik) === String(nik));
  const kuota = kuotaCutiKaryawanMobile(payload, k, yr);
  const manual = cutiManualTrackingYear(payload, nik, yr);
  const cb = countCutiBersamaTrackingYear(payload, yr, nik);
  const pending = extraPendingDays || 0;
  const terpakai = manual + cb + pending;
  const sisa = kuota - terpakai;
  return {
    year: yr,
    kuota,
    cuti_dari_absensi: manual,
    cuti_bersama: cb,
    pending_pengajuan: pending,
    terpakai,
    sisa,
  };
}

/** Jumlah hari kerja cuti pending (pengajuan menunggu) per tahun kalender. */
export async function sumPendingCutiDaysByYear(sb, tenant, nik, payload, excludeRequestId) {
  const { data, error } = await sb
    .from('sigaji_leave_requests')
    .select('id,date_from,date_to,status,request_type')
    .eq('tenant_key', tenant)
    .eq('nik', nik)
    .eq('request_type', 'cuti')
    .eq('status', 'pending');
  if (error) throw error;
  const byYear = {};
  (data || []).forEach((row) => {
    if (excludeRequestId && String(row.id) === String(excludeRequestId)) return;
    const df = parseDateOnly(row.date_from);
    const dt = parseDateOnly(row.date_to);
    if (!df || !dt) return;
    yearsInRange(df, dt).forEach((yr) => {
      const n = countLeaveWorkDaysInYear(payload, df, dt, payloadWorksSaturday(payload, false), yr);
      byYear[yr] = (byYear[yr] || 0) + n;
    });
  });
  return byYear;
}

/**
 * Validasi pengajuan cuti tidak melebihi sisa kuota (per tahun kalender).
 * @returns {{ ok: boolean, error?: string, details?: object[] }}
 */
export async function validateCutiKuota(
  sb,
  tenant,
  payload,
  nik,
  dateFrom,
  dateTo,
  worksSaturday,
  excludeRequestId
) {
  const pendingByYear = await sumPendingCutiDaysByYear(
    sb,
    tenant,
    nik,
    payload,
    excludeRequestId
  );
  const years = yearsInRange(dateFrom, dateTo);
  const details = [];
  for (const yr of years) {
    const requested = countLeaveWorkDaysInYear(
      payload,
      dateFrom,
      dateTo,
      worksSaturday,
      yr
    );
    if (requested <= 0) continue;
    const pending = pendingByYear[yr] || 0;
    const bal = computeCutiBalanceForYear(payload, nik, yr, pending);
    details.push({
      year: yr,
      requested,
      sisa: bal.sisa,
      kuota: bal.kuota,
      terpakai: bal.terpakai,
    });
    if (requested > bal.sisa) {
      return {
        ok: false,
        error:
          'Cuti melebihi sisa kuota tahun ' +
          yr +
          ': mengajukan ' +
          requested +
          ' hari kerja, sisa ' +
          Math.max(0, bal.sisa) +
          ' hari (kuota ' +
          bal.kuota +
          ', terpakai ' +
          bal.terpakai +
          ' termasuk pengajuan pending)',
        details,
      };
    }
  }
  return { ok: true, details };
}

// ── Notifikasi mobile (PWA karyawan) ────────────────────────────────────────

const LEAVE_TYPE_LABEL = { cuti: 'Cuti tahunan', izin: 'Izin', sakit: 'Sakit' };

export function leaveDecisionNotificationContent(req, decide, rejectNote) {
  const lbl = LEAVE_TYPE_LABEL[req.request_type] || req.request_type || 'Pengajuan';
  const range = req.date_from + ' – ' + req.date_to;
  if (decide === 'approve') {
    return {
      title: lbl + ' disetujui',
      body:
        'Pengajuan ' +
        lbl +
        ' (' +
        range +
        ') telah disetujui HRD. Absensi akan diperbarui.',
    };
  }
  const note = String(rejectNote || '').trim();
  return {
    title: lbl + ' ditolak',
    body:
      'Pengajuan ' +
      lbl +
      ' (' +
      range +
      ') ditolak HRD.' +
      (note ? ' Catatan: ' + note : ''),
  };
}

export async function insertMobileNotification(sb, tenant, nik, row) {
  const { error } = await sb.from('sigaji_mobile_notifications').insert({
    tenant_key: tenant,
    nik,
    category: row.category || 'leave',
    title: row.title,
    body: row.body,
    ref_id: row.ref_id || null,
  });
  if (error) throw error;
}

export async function notifyLeaveDecision(sb, tenant, req, decide, rejectNote) {
  const content = leaveDecisionNotificationContent(req, decide, rejectNote);
  await insertMobileNotification(sb, tenant, req.nik, {
    category: 'leave',
    title: content.title,
    body: content.body,
    ref_id: req.id,
  });
}
