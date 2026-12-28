// One shared clinic state, saved in the browser and synced live between every open tab
// (patient app, reception, doctor, pharmacy, waiting-room screen) with BroadcastChannel.
// To go multi-device, replace load()/persist() with calls to your backend (Supabase, Firebase, your own API)
// and call `replaceState(remote)` when the server pushes a change. Nothing else in the app needs to change.
import { useSyncExternalStore, useEffect, useState } from 'react';
import { makeSeed } from './seed.js';
import { today, nowMin, toMin, fromMin, uid, localPhone, fmtTime, fmtDate, fill, appUrl } from './utils.js';
import { tl, WA_DEFAULT } from './i18n.js';

const KEY = 'suwaya_clinic_v6';
const mem = {};
const ls = {
  get(k, s = 'localStorage') { try { return window[s].getItem(k); } catch { return mem[k] ?? null; } },
  set(k, v, s = 'localStorage') { try { window[s].setItem(k, v); } catch { mem[k] = v; } },
  del(k, s = 'localStorage') { try { window[s].removeItem(k); } catch { delete mem[k]; } },
};

function load() {
  try {
    const s = JSON.parse(ls.get(KEY));
    if (!s || s.v !== 6) return null;
    if (s.demo && s.seedDate !== today()) return null; // demo data is refreshed every day so the queue is always "today"
    return s;
  } catch { return null; }
}

let state = load();
if (!state) { state = makeSeed(); ls.set(KEY, JSON.stringify(state)); }
const subs = new Set();
const emit = () => subs.forEach((f) => f());
let bc = null;
try { bc = new BroadcastChannel(KEY); bc.onmessage = () => { const s = load(); if (s && s.rev !== state.rev) { state = s; emit(); } }; } catch { /* older browsers */ }
try { window.addEventListener('storage', (e) => { if (e.key === KEY) { const s = load(); if (s && s.rev !== state.rev) { state = s; emit(); } } }); } catch { /* ignore */ }

function persist() { ls.set(KEY, JSON.stringify(state)); try { bc && bc.postMessage(state.rev); } catch { /* ignore */ } }
export const getState = () => state;
export function replaceState(s) { state = s; persist(); emit(); }
export function update(fn) {
  const d = JSON.parse(JSON.stringify(state));
  if (fn(d) === false) return false;
  d.rev = (d.rev || 0) + 1;
  state = d; persist(); emit();
  return true;
}
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);
export function resetDemo() { replaceState(makeSeed()); }

// ---- This device: language, signed-in patient, signed-in staff member (not shared) ----
const ME = 'suwaya_me';
let me = { lang: 'si', phone: null, staff: null };
try { me = { ...me, ...(JSON.parse(ls.get(ME)) || {}) }; } catch { /* ignore */ }
try { me.staff = JSON.parse(ls.get(ME + '_staff', 'sessionStorage')) || null; } catch { me.staff = null; }
const meSubs = new Set();
export const getMe = () => me;
export function setMe(patch) {
  me = { ...me, ...patch };
  ls.set(ME, JSON.stringify({ lang: me.lang, phone: me.phone }));
  if (me.staff) ls.set(ME + '_staff', JSON.stringify(me.staff), 'sessionStorage'); else ls.del(ME + '_staff', 'sessionStorage');
  meSubs.forEach((f) => f());
}
export const useMe = () => useSyncExternalStore((f) => { meSubs.add(f); return () => meSubs.delete(f); }, () => me);
export function useTick(ms = 20000) { const [, set] = useState(0); useEffect(() => { const i = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(i); }, [ms]); }
export function actor() {
  if (me.staff) return { role: me.staff.role, who: me.staff.name };
  if (me.phone) { const p = state.patients.find((x) => x.phone === me.phone); return { role: 'patient', who: p ? p.name : me.phone }; }
  return { role: 'patient', who: '' };
}

// ---- Read helpers ----
export const skey = (doctorId, date, sessionId) => `${doctorId}|${date}|${sessionId}`;
export const docName = (s, id, lang) => { const d = s.doctors.find((x) => x.id === id); return d ? (d.name[lang] || d.name.en) : ''; };
export const sessionsOn = (doc, date) => {
  if (!doc || !doc.active || (doc.leave || []).includes(date)) return [];
  const wd = new Date(date + 'T00:00:00').getDay();
  return doc.sessions.filter((x) => x.days.includes(wd)).sort((a, b) => toMin(a.start) - toMin(b.start));
};
export function sessStatus(s, doc, sess, date) {
  const ss = s.sessionState[skey(doc.id, date, sess.id)];
  if (ss && ss.status) return ss;
  const t = today();
  if (date < t || (date === t && nowMin() > toMin(sess.end))) return { status: 'ended' };
  return { status: 'scheduled' };
}
// Everything about one doctor session on one date: the queue, who is inside, average time, free numbers.
export function sessionCtx(s, doctorId, date, sessionId) {
  const doc = s.doctors.find((x) => x.id === doctorId);
  const sess = doc && doc.sessions.find((x) => x.id === sessionId);
  if (!sess) return null;
  const list = s.bookings.filter((b) => b.doctorId === doctorId && b.date === date && b.sessionId === sessionId).sort((a, b) => a.token - b.token);
  const st = sessStatus(s, doc, sess, date);
  const current = list.find((b) => b.status === 'consulting') || null;
  const waiting = list.filter((b) => b.status === 'booked' || b.status === 'arrived');
  const timed = list.filter((b) => b.startedAt && b.endedAt);
  let avg = doc.avgMin;
  if (timed.length >= 3) {
    const mean = timed.reduce((a, b) => a + Math.min(30, Math.max(1, (b.endedAt - b.startedAt) / 60000)), 0) / timed.length;
    avg = Math.max(2, Math.round((mean * timed.length + doc.avgMin * 2) / (timed.length + 2)));
  }
  const active = list.filter((b) => b.status !== 'cancelled');
  const isToday = date === today();
  let base;
  if (!isToday) base = toMin(sess.start);
  else if (st.status === 'arrived' || st.status === 'break') base = nowMin();
  else if (st.status === 'onway' && st.eta) base = Math.max(nowMin(), toMin(st.eta));
  else base = Math.max(nowMin(), toMin(sess.start));
  let rem = 0;
  if (current && isToday) rem = Math.max(1, avg - (Date.now() - (current.startedAt || Date.now())) / 60000);
  const estAt = (idx) => Math.round(base + rem + idx * avg);
  const served = list.filter((b) => ['done', 'pharmacy'].includes(b.status)).length;
  return { doc, sess, date, list, st, current, waiting, avg, active, left: Math.max(0, sess.max - active.length), isToday, estAt, served,
    nextToken: list.reduce((mx, b) => Math.max(mx, b.token), 0) + 1,
    open: st.status !== 'ended' && st.status !== 'cancelled' && date >= today() && !s.closedDays[date] };
}
// Position and expected time for one booking.
export function queueInfo(s, b) {
  const ctx = sessionCtx(s, b.doctorId, b.date, b.sessionId);
  if (!ctx) return null;
  const idx = ctx.waiting.findIndex((x) => x.id === b.id);
  const ahead = idx < 0 ? 0 : idx + (ctx.current ? 1 : 0);
  const estMin = idx < 0 ? null : ctx.estAt(idx);
  return { ctx, idx, ahead, estMin, est: estMin == null ? '' : fromMin(estMin), waitMin: ctx.isToday && estMin != null ? Math.max(0, estMin - nowMin()) : null };
}
export const patientHistory = (s, patientId) => s.consults.filter((c) => c.patientId === patientId).sort((a, b) => b.ts - a.ts);
export const medStock = (m) => m.batches.filter((b) => b.exp >= today()).reduce((a, b) => a + b.qty, 0);
export const medExpired = (m) => m.batches.filter((b) => b.exp < today() && b.qty > 0);
export const medNearExp = (m, days = 90) => { const lim = new Date(); lim.setDate(lim.getDate() + days); const l = `${lim.getFullYear()}-${String(lim.getMonth() + 1).padStart(2, '0')}-${String(lim.getDate()).padStart(2, '0')}`; return m.batches.filter((b) => b.qty > 0 && b.exp >= today() && b.exp <= l); };
export const medFlag = (m) => { const st = medStock(m); if (st <= 0) return 'out'; if (medExpired(m).length) return 'expired'; if (st <= m.reorder) return 'low'; if (medNearExp(m).length) return 'near'; return 'ok'; };

// ---- WhatsApp messages (free: opens WhatsApp with the text ready, staff press Send) ----
export function waText(s, b, type, lang) {
  const L = lang || b.lang || 'si';
  const tpl = (s.wa && s.wa[type] && s.wa[type][L]) || WA_DEFAULT[type][L];
  const q = queueInfo(s, b);
  const ctx = q && q.ctx;
  return fill(tpl, {
    name: b.name, token: b.token, clinic: s.clinic.name[L], doctor: docName(s, b.doctorId, L), date: fmtDate(b.date, L),
    time: q && q.est ? fmtTime(q.est, L) : (ctx ? fmtTime(ctx.sess.start, L) : ''), ahead: q ? q.ahead : '', now: ctx && ctx.current ? ctx.current.token : '-',
    eta: ctx && ctx.st.eta ? fmtTime(ctx.st.eta, L) : '', phone: s.clinic.phone, link: appUrl('#/my'),
  });
}

// ---- Write helpers ----
const note = (d, to, k, p = {}) => { d.notifs.unshift({ id: uid('n'), to, ts: Date.now(), k, p, read: false }); if (d.notifs.length > 250) d.notifs.length = 250; };
const logIt = (d, a, k, p = {}) => { d.log.unshift({ id: uid('l'), ts: Date.now(), role: a.role, who: a.who, k, p }); if (d.log.length > 600) d.log.length = 600; };

// Tell the next people in line that their turn is close (once each).
function nudgeQueue(d, doctorId, date, sessionId) {
  if (date !== today()) return;
  const ctx = sessionCtx(d, doctorId, date, sessionId);
  if (!ctx) return;
  ctx.waiting.slice(0, 2).forEach((b, i) => {
    const row = d.bookings.find((x) => x.id === b.id);
    const tag = i === 0 ? 'next' : 'soon';
    if (row.nudged === 'next' || row.nudged === tag) return;
    row.nudged = tag;
    note(d, 'p:' + row.phone, i === 0 ? 'n.next' : 'n.soon', { token: row.token, name: row.name });
  });
}

export function checkAccount(phone, password) {
  const acc = state.accounts[localPhone(phone)];
  if (!acc) return 'none';
  return acc.password === password ? 'ok' : 'wrong';
}
export function saveAccount(phone, password) { update((d) => { d.accounts[localPhone(phone)] = { password }; }); }

export function createBooking(inp, a = actor()) {
  let out = { error: 'unknown' };
  update((d) => {
    const ctx = sessionCtx(d, inp.doctorId, inp.date, inp.sessionId);
    if (!ctx || !ctx.open) { out = { error: 'closed' }; return false; }
    if (ctx.left <= 0) { out = { error: 'full' }; return false; }
    const phone = localPhone(inp.phone), name = inp.name.trim().replace(/\s+/g, ' ');
    if (ctx.active.some((b) => b.phone === phone && b.name.toLowerCase() === name.toLowerCase() && !['done', 'noshow'].includes(b.status))) { out = { error: 'dup' }; return false; }
    let p = d.patients.find((x) => x.phone === phone && x.name.toLowerCase() === name.toLowerCase());
    if (!p) { p = { id: uid('p'), name, phone, allergies: '' }; d.patients.push(p); }
    Object.assign(p, { dob: inp.dob || p.dob || '', gender: inp.gender || p.gender || '', whatsapp: localPhone(inp.whatsapp || phone) });
    if (inp.password) d.accounts[phone] = { password: inp.password };
    const b = { id: uid('b'), ref: 'SW' + Math.floor(1000 + Math.random() * 9000), token: ctx.nextToken, doctorId: inp.doctorId, sessionId: inp.sessionId, date: inp.date, patientId: p.id,
      name, dob: p.dob, gender: p.gender, phone, whatsapp: p.whatsapp, source: inp.source || 'online', status: inp.arrived ? 'arrived' : 'booked', paid: !!inp.paid || !ctx.doc.fee, fee: ctx.doc.fee,
      note: inp.note || '', lang: inp.lang || 'si', createdAt: Date.now(), by: a.role, wa: {} };
    if (inp.arrived) b.checkedInAt = Date.now();
    d.bookings.push(b);
    logIt(d, a, 'log.booked', { token: b.token, name, source: b.source, doctor: b.doctorId, date: b.date });
    note(d, 'p:' + phone, 'n.confirmed', { token: b.token, doctor: b.doctorId, date: b.date });
    if (a.role === 'patient') note(d, 'r:reception', 'n.newBooking', { token: b.token, name });
    out = { booking: b };
  });
  return out;
}

export function setStatus(id, status, a = actor()) {
  update((d) => {
    const b = d.bookings.find((x) => x.id === id);
    if (!b || b.status === status) return false;
    const from = b.status, now = Date.now();
    b.status = status;
    if (status === 'arrived') b.checkedInAt = b.checkedInAt || now;
    if (status === 'booked') { delete b.checkedInAt; delete b.startedAt; }
    if (status === 'consulting') {
      d.bookings.forEach((o) => { if (o.id !== id && o.status === 'consulting' && o.doctorId === b.doctorId && o.date === b.date && o.sessionId === b.sessionId) endConsultRow(d, o, 'handwritten'); });
      b.startedAt = now; b.checkedInAt = b.checkedInAt || now;
      const k = skey(b.doctorId, b.date, b.sessionId);
      if (!d.sessionState[k] || !['arrived'].includes(d.sessionState[k].status)) d.sessionState[k] = { ...(d.sessionState[k] || {}), status: 'arrived', arrivedAt: (d.sessionState[k] || {}).arrivedAt || now };
      note(d, 'p:' + b.phone, 'n.yourTurn', { token: b.token, name: b.name });
    }
    if (status === 'pharmacy') endConsultRow(d, b, 'handwritten');
    if (status === 'done') {
      b.endedAt = b.endedAt || now; b.doneAt = now;
      d.dispenses.forEach((x) => { if (x.bookingId === b.id && x.status === 'pending') { x.status = 'done'; x.doneAt = now; x.total = x.items.reduce((q, i) => q + i.qty * i.price, 0) + (x.consultFee || 0); } });
    }
    if (status === 'cancelled') { b.cancelledAt = now; if (a.role === 'patient') note(d, 'r:reception', 'n.cancelledByPatient', { token: b.token, name: b.name }); else note(d, 'p:' + b.phone, 'n.cancelled', { token: b.token, doctor: b.doctorId, date: b.date }); }
    logIt(d, a, 'log.status', { token: b.token, name: b.name, from, status });
    nudgeQueue(d, b.doctorId, b.date, b.sessionId);
  });
}

// Finish the consultation of a row without the doctor's screen (reception pressed "Next").
function endConsultRow(d, b, mode) {
  b.endedAt = Date.now();
  if (mode === 'none') { b.status = 'done'; b.doneAt = Date.now(); return; }
  b.status = 'pharmacy';
  if (!d.dispenses.some((x) => x.bookingId === b.id)) {
    d.dispenses.push({ id: uid('x'), bookingId: b.id, consultId: null, mode: 'handwritten', status: 'pending', items: [], consultFee: b.paid ? 0 : b.fee, createdAt: Date.now() });
    note(d, 'r:pharmacy', 'n.rxChit', { token: b.token, name: b.name });
  }
}

export function callNext(doctorId, date, sessionId, a = actor()) {
  let called = null;
  update((d) => {
    const ctx = sessionCtx(d, doctorId, date, sessionId);
    if (!ctx) return false;
    if (ctx.current) endConsultRow(d, d.bookings.find((x) => x.id === ctx.current.id), 'handwritten');
    const next = ctx.waiting.find((b) => b.status === 'arrived') || ctx.waiting[0];
    if (!next && !ctx.current) return false;
    if (next) {
      const b = d.bookings.find((x) => x.id === next.id);
      b.status = 'consulting'; b.startedAt = Date.now(); b.checkedInAt = b.checkedInAt || Date.now();
      const k = skey(doctorId, date, sessionId);
      d.sessionState[k] = { ...(d.sessionState[k] || {}), status: 'arrived', arrivedAt: (d.sessionState[k] || {}).arrivedAt || Date.now() };
      note(d, 'p:' + b.phone, 'n.yourTurn', { token: b.token, name: b.name });
      logIt(d, a, 'log.called', { token: b.token, name: b.name });
      called = b;
    }
    nudgeQueue(d, doctorId, date, sessionId);
  });
  return called;
}

export function setSession(doctorId, date, sessionId, patch, a = actor()) {
  update((d) => {
    const k = skey(doctorId, date, sessionId);
    d.sessionState[k] = { ...(d.sessionState[k] || {}), ...patch };
    if (patch.status === 'arrived') d.sessionState[k].arrivedAt = Date.now();
    if (patch.status) {
      const key = { arrived: 'n.docArrived', onway: 'n.docOnWay', break: 'n.docBreak', ended: 'n.sessEnded', cancelled: 'n.sessCancelled' }[patch.status];
      const seen = new Set();
      d.bookings.forEach((b) => {
        if (b.doctorId === doctorId && b.date === date && b.sessionId === sessionId && ['booked', 'arrived'].includes(b.status) && !seen.has(b.phone) && key) { seen.add(b.phone); note(d, 'p:' + b.phone, key, { doctor: doctorId, eta: patch.eta || d.sessionState[k].eta || '' }); }
      });
      logIt(d, a, 'log.session', { doctor: doctorId, status: patch.status, eta: patch.eta || '' });
    }
  });
}

// Doctor finishes: mode 'pharmacy' (sent digitally), 'handwritten' (paper chit), 'none' (no medicine).
export function finishConsult(bookingId, data, mode, a = actor()) {
  update((d) => {
    const b = d.bookings.find((x) => x.id === bookingId);
    if (!b) return false;
    let c = d.consults.find((x) => x.bookingId === bookingId);
    if (!c) { c = { id: uid('c'), bookingId, patientId: b.patientId, doctorId: b.doctorId, date: b.date }; d.consults.push(c); }
    Object.assign(c, data, { ts: Date.now(), rxMode: mode });
    const p = d.patients.find((x) => x.id === b.patientId);
    if (p && data.allergies != null) p.allergies = data.allergies;
    b.endedAt = Date.now();
    d.dispenses = d.dispenses.filter((x) => !(x.bookingId === bookingId && x.status === 'pending'));
    if (mode === 'none') { b.status = 'done'; b.doneAt = Date.now(); }
    else {
      b.status = 'pharmacy';
      const items = mode === 'pharmacy' ? (c.rx || []).map((r) => { const m = d.meds.find((x) => x.id === r.medId); return { medId: r.medId || null, name: r.name, qty: Number(r.qty) || 0, price: m ? m.price : 0 }; }) : [];
      d.dispenses.push({ id: uid('x'), bookingId, consultId: c.id, mode: mode === 'pharmacy' ? 'digital' : 'handwritten', status: 'pending', items, charge: c.charge || null, consultFee: b.paid ? 0 : b.fee, createdAt: Date.now() });
      note(d, 'r:pharmacy', mode === 'pharmacy' ? 'n.rxNew' : 'n.rxChit', { token: b.token, name: b.name });
      note(d, 'p:' + b.phone, 'n.goPharmacy', { token: b.token, name: b.name });
    }
    if ((c.tests || []).length || c.referral) note(d, 'p:' + b.phone, 'n.docsReady', { name: b.name });
    logIt(d, a, mode === 'none' ? 'log.consultDone' : 'log.toPharmacy', { token: b.token, name: b.name });
    nudgeQueue(d, b.doctorId, b.date, b.sessionId);
  });
}
export function saveConsultDraft(bookingId, data) {
  update((d) => {
    const b = d.bookings.find((x) => x.id === bookingId);
    if (!b) return false;
    let c = d.consults.find((x) => x.bookingId === bookingId);
    if (!c) { c = { id: uid('c'), bookingId, patientId: b.patientId, doctorId: b.doctorId, date: b.date, rxMode: 'draft' }; d.consults.push(c); }
    Object.assign(c, data, { ts: Date.now() });
  });
}

// Take stock out, earliest expiry first.
function takeStock(m, qty) {
  let left = qty;
  [...m.batches].filter((b) => b.exp >= today() && b.qty > 0).sort((x, y) => (x.exp < y.exp ? -1 : 1)).forEach((b) => {
    if (left <= 0) return;
    const row = m.batches.find((x) => x.id === b.id), take = Math.min(row.qty, left);
    row.qty -= take; left -= take;
  });
  return qty - left;
}
// Pharmacist hands over the medicine: stock goes down, the visit is completed everywhere at once.
export function dispense(dispId, items, a = actor(), pay = {}) {
  update((d) => {
    const x = d.dispenses.find((q) => q.id === dispId);
    if (!x || x.status === 'done') return false;
    const b = d.bookings.find((q) => q.id === x.bookingId);
    x.items = items.filter((i) => Number(i.qty) > 0);
    x.items.forEach((i) => { const m = d.meds.find((q) => q.id === i.medId); if (m) { takeStock(m, Number(i.qty)); if (medStock(m) <= m.reorder) note(d, 'r:pharmacy', 'n.lowStock', { med: `${m.name} ${m.strength}`, qty: medStock(m) }); } });
    x.sub = x.items.reduce((s, i) => s + i.qty * i.price, 0) + (x.consultFee || 0);
    x.total = pay.total != null ? Number(pay.total) : x.sub;
    x.cash = pay.cash != null && pay.cash !== '' ? Number(pay.cash) : null;
    // Did the pharmacy give exactly what the doctor prescribed?
    const c = d.consults.find((q) => q.id === x.consultId);
    if (c && x.mode === 'digital') {
      const diff = [];
      (c.rx || []).forEach((r) => { const it = x.items.find((i) => i.name === r.name); if (!it) diff.push(`- ${r.name}`); else if (Number(it.qty) !== Number(r.qty)) diff.push(`${r.name}: ${r.qty} > ${it.qty}`); });
      x.items.forEach((i) => { if (!(c.rx || []).some((r) => r.name === i.name)) diff.push(`+ ${i.name} x ${i.qty}`); });
      x.match = diff.length === 0; x.diff = diff;
    }
    x.status = 'done'; x.doneAt = Date.now(); x.by = a.who;
    if (b) { b.status = 'done'; b.doneAt = Date.now(); b.paid = true; note(d, 'r:doctor', x.match === false ? 'n.dispensedDiff' : 'n.dispensed', { token: b.token, name: b.name }); note(d, 'r:reception', 'n.dispensed', { token: b.token, name: b.name }); note(d, 'p:' + b.phone, 'n.thanks', { name: b.name });
      logIt(d, a, 'log.dispensed', { token: b.token, name: b.name, total: x.total }); }
  });
}
// Patient is not there: mark absent and move straight to the next number.
export function absentNext(doctorId, date, sessionId, a = actor()) {
  let called = null;
  update((d) => {
    const ctx = sessionCtx(d, doctorId, date, sessionId);
    const target = ctx && (ctx.current || ctx.waiting.find((b) => b.status === 'arrived') || ctx.waiting[0]);
    if (!target) return false;
    const row = d.bookings.find((x) => x.id === target.id);
    row.status = 'noshow'; delete row.startedAt;
    logIt(d, a, 'log.status', { token: row.token, name: row.name, from: target.status, status: 'noshow' });
    const c2 = sessionCtx(d, doctorId, date, sessionId);
    const next = c2.waiting.find((b) => b.status === 'arrived') || c2.waiting[0];
    if (next) { const n = d.bookings.find((x) => x.id === next.id); n.status = 'consulting'; n.startedAt = Date.now(); n.checkedInAt = n.checkedInAt || Date.now(); note(d, 'p:' + n.phone, 'n.yourTurn', { token: n.token, name: n.name }); called = n; }
    nudgeQueue(d, doctorId, date, sessionId);
  });
  return called;
}
// Doctor is not coming on a day (can be set days ahead): every session that day is cancelled and patients are told.
export function setDayOff(doctorId, date, off) {
  const doc = state.doctors.find((x) => x.id === doctorId);
  sessionsOn(doc, date).forEach((se) => setSession(doctorId, date, se.id, { status: off ? 'cancelled' : 'scheduled' }));
}

// End of day: nothing is left hanging in the queue, a summary is kept in history.
export function closeDay(date, a = actor()) {
  update((d) => {
    let noshow = 0;
    d.bookings.forEach((b) => {
      if (b.date !== date) return;
      if (b.status === 'booked' || b.status === 'arrived') { b.status = 'noshow'; noshow++; }
      else if (b.status === 'consulting' || b.status === 'pharmacy') { b.status = 'done'; b.doneAt = Date.now(); }
    });
    d.dispenses.forEach((x) => { const b = d.bookings.find((q) => q.id === x.bookingId); if (b && b.date === date && x.status === 'pending') { x.status = 'done'; x.doneAt = Date.now(); x.total = x.items.reduce((s, i) => s + i.qty * i.price, 0) + (x.consultFee || 0); } });
    d.doctors.forEach((doc) => sessionsOn(doc, date).forEach((se) => { d.sessionState[skey(doc.id, date, se.id)] = { ...(d.sessionState[skey(doc.id, date, se.id)] || {}), status: 'ended' }; }));
    d.closedDays[date] = { at: Date.now(), by: a.who, ...daySummary(d, date) };
    d.notifs = d.notifs.filter((n) => Date.now() - n.ts < 86400000 * 2);
    logIt(d, a, 'log.closeDay', { date, noshow });
  });
}
export function reopenDay(date) { update((d) => { delete d.closedDays[date]; }); }

export function daySummary(s, date) {
  const list = s.bookings.filter((b) => b.date === date);
  const by = (st) => list.filter((b) => b.status === st).length;
  const ids = new Set(list.map((b) => b.id));
  const disp = s.dispenses.filter((x) => ids.has(x.bookingId) && x.status === 'done');
  const medIncome = disp.reduce((a, x) => a + (x.total != null ? x.total - (x.consultFee || 0) : x.items.reduce((q, i) => q + i.qty * i.price, 0)), 0);
  const feeIncome = list.filter((b) => b.paid && b.status !== 'cancelled').reduce((a, b) => a + (b.fee || 0), 0);
  const src = {}; list.forEach((b) => { if (b.status !== 'cancelled') src[b.source] = (src[b.source] || 0) + 1; });
  return { total: list.length, seen: by('done') + by('pharmacy'), waiting: by('booked') + by('arrived') + by('consulting'), cancelled: by('cancelled'), noshow: by('noshow'), medIncome, feeIncome, income: medIncome + feeIncome, src };
}

export const markWa = (id, type) => update((d) => { const b = d.bookings.find((x) => x.id === id); if (!b) return false; b.wa = { ...(b.wa || {}), [type]: Date.now() }; logIt(d, actor(), 'log.wa', { token: b.token, name: b.name, type }); });
export const markRead = (to) => update((d) => { let n = 0; d.notifs.forEach((x) => { if (to.includes(x.to) && !x.read) { x.read = true; n++; } }); return n > 0; });
export const myChannels = (m = me) => { const c = []; if (m.staff) { c.push('r:' + m.staff.role); if (m.staff.role === 'admin') c.push('r:reception', 'r:doctor', 'r:pharmacy'); } else if (m.phone) c.push('p:' + m.phone); return c; };
export const notifText = (s, n, lang) => tl(lang, n.k, { ...n.p, doctor: n.p.doctor ? docName(s, n.p.doctor, lang) : '', date: n.p.date ? fmtDate(n.p.date, lang, 'short') : '', eta: n.p.eta ? fmtTime(n.p.eta, lang) : '' });

// Move a booking to another day or session (it gets the next free number there).
export function moveBooking(id, date, sessionId, a = actor()) {
  let ok = false;
  update((d) => {
    const b = d.bookings.find((x) => x.id === id);
    const ctx = b && sessionCtx(d, b.doctorId, date, sessionId);
    if (!ctx || !ctx.open || ctx.left <= 0) return false;
    Object.assign(b, { date, sessionId, token: ctx.nextToken, status: 'booked', nudged: null });
    delete b.checkedInAt;
    note(d, 'p:' + b.phone, 'n.moved', { token: b.token, doctor: b.doctorId, date });
    logIt(d, a, 'log.moved', { token: b.token, name: b.name, date });
    ok = true;
  });
  return ok;
}
export const setPaid = (id, paid) => update((d) => { const b = d.bookings.find((x) => x.id === id); if (!b) return false; b.paid = paid; logIt(d, actor(), 'log.paid', { token: b.token, name: b.name, paid: paid ? 1 : 0 }); });
export function defaultSession(s, doctorId, date) {
  const doc = s.doctors.find((x) => x.id === doctorId);
  const list = sessionsOn(doc, date).map((se) => sessionCtx(s, doctorId, date, se.id));
  const c = list.find((x) => ['arrived', 'onway', 'break'].includes(x.st.status)) || list.find((x) => x.st.status !== 'ended' && x.st.status !== 'cancelled') || list[list.length - 1];
  return c ? c.sess.id : '';
}

// ---- Medicine pickup orders (patient books medicine, pharmacy prepares it) ----
export function createOrder(inp) {
  let id = null;
  update((d) => {
    d.orders = d.orders || [];
    const o = { id: uid('o'), ref: 'MO' + Math.floor(1000 + Math.random() * 9000), phone: inp.phone, name: inp.name, items: inp.items, note: inp.note || '', photo: inp.photo || '', pickDate: inp.pickDate, pickTime: inp.pickTime, lang: inp.lang || 'si', status: 'new', createdAt: Date.now() };
    d.orders.unshift(o); id = o.id;
    note(d, 'r:pharmacy', 'n.orderNew', { name: o.name, ref: o.ref });
    logIt(d, { role: 'patient', who: o.name }, 'log.order', { name: o.name, ref: o.ref });
  });
  return id;
}
export function setOrder(id, status, a = actor()) {
  update((d) => {
    const o = (d.orders || []).find((x) => x.id === id);
    if (!o || o.status === status) return false;
    o.status = status; o[status + 'At'] = Date.now();
    if (status === 'ready') note(d, 'p:' + o.phone, 'n.orderReady', { ref: o.ref });
    if (status === 'collected') { o.items.forEach((i) => { const m = d.meds.find((q) => q.id === i.medId); if (m) takeStock(m, Number(i.qty) || 0); }); o.total = o.items.reduce((t, i) => { const m = d.meds.find((q) => q.id === i.medId); return t + (m ? m.price * (Number(i.qty) || 0) : 0); }, 0); }
    if (status === 'cancelled' && a.role !== 'patient') note(d, 'p:' + o.phone, 'n.orderCancelled', { ref: o.ref });
  });
}
// Free numbers for the next few days, for the availability strip on doctor cards.
export function nextDays(s, doc, n = 5) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() + i);
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const cs = sessionsOn(doc, date).map((se) => sessionCtx(s, doc.id, date, se.id)).filter((c) => c.open);
    return { date, open: cs.length > 0, left: cs.reduce((a, c) => a + c.left, 0), first: cs.find((c) => c.left > 0) || null };
  });
}

export const soloDoctor = (s) => { const a = s.doctors.filter((d) => d.active); return a.length === 1 ? a[0] : null; };
