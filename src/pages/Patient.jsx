// Patient app: find a doctor, book in a few taps, follow the live queue, see prescriptions.
import React, { useMemo, useState } from 'react';
import { useStore, useMe, setMe, useTick, sessionsOn, sessionCtx, queueInfo, createBooking, checkAccount, saveAccount, setStatus, waText, docName, actor } from '../store.js';
import { t, L, tl } from '../i18n.js';
import { Icon, Btn, IconBtn, Sheet, Field, Input, Area, Seg, Chips, StatusBadge, Empty, QR, toast, ask, go, back, useForm, Avatar, DocFace } from '../ui.jsx';
import { today, addDays, fmtDate, fmtTime, ageOf, validPhone, localPhone, prettyPhone, waLink, telLink, money, parseYmd, pad, appUrl, downloadFile, toMin, nowMin } from '../utils.js';
import { SPECS } from '../seed.js';
import { openDoc } from './Print.jsx';
import { LangSwitch } from '../App.jsx';

const SS_ICON = { scheduled: 'clock', onway: 'car-profile', arrived: 'stethoscope', break: 'coffee', ended: 'door-open', cancelled: 'x-circle' };
export function SessionPill({ st, lang }) {
  const txt = st.status === 'onway' && st.eta ? tl(lang, 'ss.onwayEta', { eta: fmtTime(st.eta, lang) }) : tl(lang, 'ss.' + st.status);
  return <span className={`pill ss-${st.status}`}><Icon n={SS_ICON[st.status]} fill /> {txt}</span>;
}
export const ageText = (dob) => { const a = ageOf(dob); if (!a) return ''; return a.y >= 2 ? t('ageY', { y: a.y }) : t('ageM', { m: a.y * 12 + a.m }); };
const activeSt = ['booked', 'arrived', 'consulting', 'pharmacy'];
export const myBookings = (s, phone) => (phone ? s.bookings.filter((b) => b.phone === phone) : []);

// The live ticket: your number, the number inside now, people ahead, expected time.
export function Tracker({ b, compact }) {
  const s = useStore(); const me = useMe(); useTick(15000);
  const q = queueInfo(s, b);
  if (!q) return null;
  const { ctx } = q;
  const cur = ctx.current ? ctx.current.token : null;
  const total = Math.max(1, b.token - 1);
  const passed = ctx.list.filter((x) => x.token < b.token && !['booked', 'arrived', 'consulting'].includes(x.status)).length;
  const pct = b.status === 'consulting' || b.status === 'pharmacy' ? 100 : Math.min(96, Math.round((passed / total) * 100));
  const isToday = b.date === today();
  let headline, tone = '';
  if (b.status === 'consulting') { headline = t('trk.goIn', { room: ctx.doc.room }); tone = 'go'; }
  else if (b.status === 'pharmacy') { headline = t('trk.pharmacy'); tone = 'go'; }
  else if (!isToday) headline = t('trk.onDay', { date: fmtDate(b.date, me.lang) });
  else if (ctx.st.status === 'ended' || ctx.st.status === 'cancelled') headline = t('ss.' + ctx.st.status);
  else if (q.ahead === 0) { headline = t('trk.next'); tone = 'go'; }
  else headline = t('trk.ahead', { n: q.ahead });
  const leaveBy = isToday && q.waitMin != null && q.waitMin > 25 && b.status === 'booked' ? fmtTime(`${pad(Math.floor((q.estMin - 20) / 60) % 24)}:${pad((q.estMin - 20) % 60)}`, me.lang) : null;
  return (
    <div className={`ticket ${tone}`}>
      <div className="ticket-top">
        <div><div className="ticket-l">{t('yourNo')}</div><div className="ticket-n">{pad(b.token)}</div></div>
        <div className="ticket-mid"><DocFace d={ctx.doc} className="xs" /><div><b>{docName(s, b.doctorId, me.lang)}</b><div className="small">{b.name}</div></div></div>
        <div className="ta-r"><div className="ticket-l">{t('nowServing')}</div><div className="ticket-n sm">{cur ? pad(cur) : '--'}</div></div>
      </div>
      <div className="ticket-cut" />
      <div className="ticket-bot">
        <div className="ticket-head">{headline}</div>
        {activeSt.slice(0, 2).includes(b.status) && (
          <>
            <div className="bar"><i style={{ width: pct + '%' }} /></div>
            <div className="ticket-facts">
              <div><Icon n="clock-countdown" /> <span>{t('yourTime')}</span> <b>{fmtTime(q.est, me.lang)}</b></div>
              <div><Icon n="timer" /> <span>{t('perPatient')}</span> <b>{t('mins', { n: ctx.avg })}</b></div>
            </div>
            {isToday && <div className="ticket-row"><SessionPill st={ctx.st} lang={me.lang} />{b.status === 'arrived' && <span className="pill ok"><Icon n="check-circle" fill /> {t('checkedIn')}</span>}</div>}
            {leaveBy && <div className="ticket-tip"><Icon n="house" /> {t('trk.leaveBy', { time: leaveBy })}</div>}
          </>
        )}
        {!compact && activeSt.slice(0, 2).includes(b.status) && (
          <div className="ticket-actions">
            <Btn size="sm" kind="onDark" icon="qr-code" onClick={() => go('/ticket/' + b.id)}>{t('viewTicket')}</Btn>
            <Btn size="sm" kind="onDark" icon="x" onClick={() => cancelBooking(b)}>{t('cancelBooking')}</Btn>
          </div>
        )}
      </div>
    </div>
  );
}
async function cancelBooking(b) {
  if (await ask({ title: t('cancelQ'), text: t('cancelQText', { token: b.token }), ok: t('cancelBooking'), danger: true })) { setStatus(b.id, 'cancelled'); toast(t('cancelled')); }
}

// Day / month / year pickers are easier than a calendar when the year is 1958.
export function DobInput({ value, onChange }) {
  const me = useMe();
  const [y, m, d] = (value || '--').split('-');
  const set = (ny, nm, nd) => onChange(ny && nm && nd ? `${ny}-${nm}-${nd}` : `${ny || ''}-${nm || ''}-${nd || ''}`);
  const thisY = new Date().getFullYear();
  const months = useMemo(() => Array.from({ length: 12 }, (_, i) => fmtDate(new Date(2020, i, 1), me.lang, 'mon')), [me.lang]);
  return (
    <div className="dob">
      <select className="input" value={d || ''} onChange={(e) => set(y, m, e.target.value)} aria-label={t('day')}><option value="">{t('day')}</option>{Array.from({ length: 31 }, (_, i) => <option key={i} value={pad(i + 1)}>{i + 1}</option>)}</select>
      <select className="input" value={m || ''} onChange={(e) => set(y, e.target.value, d)} aria-label={t('month')}><option value="">{t('month')}</option>{months.map((n, i) => <option key={i} value={pad(i + 1)}>{n}</option>)}</select>
      <select className="input" value={y || ''} onChange={(e) => set(e.target.value, m, d)} aria-label={t('year')}><option value="">{t('year')}</option>{Array.from({ length: 105 }, (_, i) => <option key={i} value={thisY - i}>{thisY - i}</option>)}</select>
    </div>
  );
}
export const validDob = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v || '') && !isNaN(parseYmd(v)) && parseYmd(v) <= new Date();

export function DateStrip({ doc, value, onChange, days = 14 }) {
  const s = useStore(); const me = useMe();
  return (
    <div className="datestrip">
      {Array.from({ length: days }, (_, i) => {
        const d = addDays(today(), i);
        const ctxs = sessionsOn(doc, d).map((se) => sessionCtx(s, doc.id, d, se.id)).filter((c) => c.open);
        const left = ctxs.reduce((a, c) => a + c.left, 0);
        return (
          <button type="button" key={d} disabled={!ctxs.length || left <= 0} className={`date ${value === d ? 'on' : ''}`} onClick={() => onChange(d)}>
            <span>{i === 0 ? t('today') : fmtDate(d, me.lang, 'wd')}</span><b>{parseYmd(d).getDate()}</b><small>{!ctxs.length ? t('closed') : left <= 0 ? t('full') : t('leftShort', { n: left })}</small>
          </button>
        );
      })}
    </div>
  );
}

export function Book({ doctorId, q }) {
  const s = useStore(); const me = useMe(); useTick();
  const doc = s.doctors.find((d) => d.id === doctorId);
  const family = useMemo(() => (me.phone ? s.patients.filter((p) => p.phone === me.phone) : []), [s.patients, me.phone]);
  const firstOpen = (d0) => { if (!doc) return ''; for (let i = 0; i < 14; i++) { const d = addDays(today(), i); if (sessionsOn(doc, d).some((se) => { const c = sessionCtx(s, doc.id, d, se.id); return c.open && c.left > 0; })) return d; } return d0; };
  const [date, setDate] = useState(q.d || firstOpen(today()));
  const [sid, setSid] = useState(q.s || '');
  const [who, setWho] = useState(family[0] ? family[0].id : 'new');
  const pre = family.find((p) => p.id === who);
  const [f, set, bind, setAll] = useForm({ name: pre ? pre.name : '', dob: pre ? pre.dob : '', gender: pre ? pre.gender : '', phone: me.phone || '', whatsapp: pre ? pre.whatsapp : '', sameWa: true, note: '', password: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  if (!doc) return null;
  const ctxs = sessionsOn(doc, date).map((se) => sessionCtx(s, doc.id, date, se.id));
  const chosen = ctxs.find((c) => c.sess.id === sid && c.open && c.left > 0) || ctxs.find((c) => c.open && c.left > 0);
  const hasAcc = validPhone(f.phone) && !!s.accounts[localPhone(f.phone)];
  const signedIn = me.phone && localPhone(f.phone) === me.phone;
  const pick = (id) => { setWho(id); const p = family.find((x) => x.id === id); setAll((o) => ({ ...o, name: p ? p.name : '', dob: p ? p.dob : '', gender: p ? p.gender : '', whatsapp: p ? p.whatsapp : o.whatsapp })); };

  const submit = () => {
    const e = {};
    if (f.name.trim().length < 3) e.name = t('err.name');
    if (!validDob(f.dob)) e.dob = t('err.dob');
    if (!validPhone(f.phone)) e.phone = t('err.phone');
    if (!f.sameWa && !validPhone(f.whatsapp)) e.whatsapp = t('err.phone');
    if (!chosen) e.session = t('err.session');
    if (!signedIn) {
      if ((f.password || '').length < 4) e.password = t('err.password');
      else if (hasAcc && checkAccount(f.phone, f.password) === 'wrong') e.password = t('err.wrongPass');
    }
    setErr(e);
    if (Object.keys(e).length) { toast(Object.values(e)[0], 'err'); return; }
    setBusy(true);
    const phone = localPhone(f.phone);
    const r = createBooking({ doctorId: doc.id, sessionId: chosen.sess.id, date, name: f.name, dob: f.dob, gender: f.gender, phone, whatsapp: f.sameWa ? phone : f.whatsapp, note: f.note, source: 'online', lang: me.lang, password: signedIn ? null : f.password }, { role: 'patient', who: f.name });
    setBusy(false);
    if (r.error) { toast(t('err.' + r.error), 'err'); return; }
    if (!signedIn) setMe({ phone });
    if (q.re) setStatus(q.re, 'cancelled', { role: 'patient', who: f.name });
    go('/ticket/' + r.booking.id);
  };

  return (
    <div className="page book">
      <div className="back-row"><IconBtn icon="arrow-left" label={t('back')} onClick={() => go('/dr/' + doctorId)} /><h1>{q.re ? t('reschedule') : t('bookTitle')}</h1></div>
      <div className="card doc slim">
        <div className="row gap"><DocFace d={doc} className="sm" /><div className="grow"><h3>{L(doc.name)}</h3><div className="doc-spec">{t('spec.' + doc.spec)}</div><div className="muted small">{doc.quals}</div></div>{doc.fee > 0 && <div className="fee"><b>{money(doc.fee).replace('.00', '')}</b><span>{t('fee')}</span></div>}</div>
      </div>

      <h2 className="step"><b>1</b>{t('pickDate')}</h2>
      <DateStrip doc={doc} value={date} onChange={(d) => { setDate(d); setSid(''); }} />

      <h2 className="step"><b>2</b>{t('pickSession')}</h2>
      <div className="col gap-s">
        {ctxs.length === 0 && <Empty icon="calendar-dots" title={t('noSessionDay')} />}
        {ctxs.map((c) => {
          const dis = !c.open || c.left <= 0; const on = chosen && chosen.sess.id === c.sess.id;
          return (
            <button type="button" key={c.sess.id} disabled={dis} className={`sess ${on ? 'on' : ''}`} onClick={() => setSid(c.sess.id)}>
              <span className="radio" />
              <span className="grow">
                <b>{fmtTime(c.sess.start, me.lang)} – {fmtTime(c.sess.end, me.lang)}</b>
                <span className="muted small">{dis ? (c.left <= 0 ? t('full') : t('ss.' + c.st.status)) : t('sessLine', { no: c.nextToken, time: fmtTime(`${pad(Math.floor(c.estAt(c.waiting.length) / 60) % 24)}:${pad(c.estAt(c.waiting.length) % 60)}`, me.lang) })}</span>
                <span className="row gap-s wrap mt-xs">{date === today() && !dis && <SessionPill st={c.st} lang={me.lang} />}<span className="pill">{t('leftN', { n: c.left })}</span></span>
              </span>
            </button>
          );
        })}
      </div>

      <h2 className="step"><b>3</b>{t('patientDetails')}</h2>
      {family.length > 0 && <Chips className="scroll" value={who} onChange={pick} options={[...family.map((p) => ({ v: p.id, l: p.name, icon: 'user' })), { v: 'new', l: t('someoneElse'), icon: 'user-plus' }]} />}
      <div className="card form">
        <Field label={t('fullName')} error={err.name}><Input {...bind('name')} autoComplete="name" placeholder={t('ph.name')} /></Field>
        <Field label={t('dob')} error={err.dob} hint={validDob(f.dob) ? t('ageIs', { age: ageText(f.dob) }) : null}><DobInput value={f.dob} onChange={(v) => set('dob', v)} /></Field>
        <Field label={t('gender')}><Seg value={f.gender} onChange={(v) => set('gender', v)} options={[{ v: 'M', l: t('male') }, { v: 'F', l: t('female') }]} /></Field>
        <Field label={t('phone')} error={err.phone}><Input {...bind('phone')} inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" disabled={!!me.phone} /></Field>
        <label className="check"><input type="checkbox" checked={f.sameWa} onChange={(e) => set('sameWa', e.target.checked)} /><Icon n="whatsapp-logo" fill className="wa-c" /><span>{t('sameWa')}</span></label>
        {!f.sameWa && <Field label={t('waNumber')} error={err.whatsapp}><Input {...bind('whatsapp')} inputMode="tel" placeholder="07X XXX XXXX" /></Field>}
        <Field label={t('reason')}><Area {...bind('note')} placeholder={t('ph.reason')} /></Field>
        {!signedIn && <Field label={hasAcc ? t('yourPassword') : t('createPassword')} hint={hasAcc ? t('hasAccHint') : t('passwordHint')} error={err.password}><Input {...bind('password')} type="password" autoComplete={hasAcc ? 'current-password' : 'new-password'} placeholder="••••" /></Field>}
      </div>

      <div className="sticky-cta">
        <div className="cta-info">
          {chosen ? <><span className="tok">{pad(chosen.nextToken)}</span><div className="grow"><b>{fmtDate(date, me.lang, 'short')}, {fmtTime(chosen.sess.start, me.lang)}</b><div className="muted small">{doc.fee > 0 ? t('payAtClinic', { fee: money(doc.fee) }) : t('noCharge')}</div></div></> : <span className="muted">{t('err.session')}</span>}
        </div>
        <Btn kind="primary" block icon="check" disabled={busy || !chosen} onClick={submit}>{t('confirmBooking')}</Btn>
      </div>
    </div>
  );
}

function icsFor(s, b, lang) {
  const c = sessionCtx(s, b.doctorId, b.date, b.sessionId); const q = queueInfo(s, b);
  const hm = (q && q.est) || c.sess.start; const dt = b.date.replace(/-/g, '') + 'T' + hm.replace(':', '') + '00';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Suwaya//EN', 'BEGIN:VEVENT', `UID:${b.id}@suwaya`, `DTSTART:${dt}`, `DURATION:PT30M`, `SUMMARY:${docName(s, b.doctorId, 'en')} - No. ${b.token}`, `LOCATION:${s.clinic.name.en}, ${s.clinic.address.en}`, 'BEGIN:VALARM', 'TRIGGER:-PT60M', 'ACTION:DISPLAY', 'DESCRIPTION:Doctor appointment', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}

export function Ticket({ id }) {
  const s = useStore(); const me = useMe(); useTick();
  const b = s.bookings.find((x) => x.id === id);
  if (!b) return <div className="page"><Empty icon="ticket" title={t('notFound')}><Btn kind="primary" onClick={() => go('/')}>{t('tab.home')}</Btn></Empty></div>;
  const q = queueInfo(s, b); const c = q.ctx;
  return (
    <div className="page">
      <div className="back-row"><IconBtn icon="arrow-left" label={t('back')} onClick={() => go('/my')} /><h1>{t('ticketTitle')}</h1></div>
      {b.status === 'booked' && Date.now() - b.createdAt < 120000 && <div className="banner ok"><Icon n="check-circle" fill /> <div><b>{t('bookedTitle')}</b><div>{t('bookedSub')}</div></div></div>}
      <div className="slip">
        <div className="slip-head"><b>{L(s.clinic.name)}</b><span>{L(s.clinic.address)}</span></div>
        <div className="slip-no"><span>{t('yourNo')}</span><b>{pad(b.token)}</b><StatusBadge s={b.status} /></div>
        <div className="slip-grid">
          <div><span>{t('doctor')}</span><b>{docName(s, b.doctorId, me.lang)}</b></div>
          <div><span>{t('date')}</span><b>{fmtDate(b.date, me.lang)}</b></div>
          <div><span>{t('session')}</span><b>{fmtTime(c.sess.start, me.lang)} – {fmtTime(c.sess.end, me.lang)}</b></div>
          <div><span>{t('yourTime')}</span><b>{q.est ? fmtTime(q.est, me.lang) : '-'}</b></div>
          <div><span>{t('patient')}</span><b>{b.name}{b.dob ? `, ${ageText(b.dob)}` : ''}</b></div>
          {b.fee > 0 && <div><span>{t('fee')}</span><b>{money(b.fee)} {b.paid ? `(${t('paid')})` : ''}</b></div>}
          <div><span>{t('room')}</span><b>{c.doc.room}</b></div>
          <div><span>{t('refNo')}</span><b>{b.ref}</b></div>
        </div>
        <div className="slip-cut" />
        <div className="slip-qr"><QR text={appUrl('#/scan')} size={132} /><p>{t('qrHint')}</p></div>
      </div>
      <div className="col gap-s">
        <Btn kind="primary" block icon="broadcast" onClick={() => go('/my')}>{t('trackLive')}</Btn>
        <div className="row gap-s">
          <a className="btn wa grow" href={`https://wa.me/?text=${encodeURIComponent(waText(s, b, 'confirm', me.lang))}`} target="_blank" rel="noreferrer"><Icon n="whatsapp-logo" fill /><span>{t('share')}</span></a>
          <Btn kind="soft" className="grow" icon="calendar-plus" onClick={() => downloadFile(`booking-${b.token}.ics`, icsFor(s, b, me.lang), 'text/calendar')}>{t('addCalendar')}</Btn>
        </div>
        {['booked', 'arrived'].includes(b.status) && <Btn kind="ghost" block icon="x" onClick={() => cancelBooking(b)}>{t('cancelBooking')}</Btn>}
      </div>
    </div>
  );
}

export function SignIn({ onDone }) {
  const s = useStore();
  const [f, , bind] = useForm({ phone: '', password: '' });
  const [err, setErr] = useState('');
  const known = validPhone(f.phone) && !!s.accounts[localPhone(f.phone)];
  const submit = () => {
    if (!validPhone(f.phone)) return setErr(t('err.phone'));
    if ((f.password || '').length < 4) return setErr(t('err.password'));
    const r = checkAccount(f.phone, f.password);
    if (r === 'wrong') return setErr(t('err.wrongPass'));
    if (r === 'none') { saveAccount(f.phone, f.password); toast(t('accountCreated')); }
    setMe({ phone: localPhone(f.phone) }); onDone && onDone();
  };
  return (
    <div className="card form">
      <Field label={t('phone')}><Input {...bind('phone')} inputMode="tel" autoComplete="tel" placeholder="07X XXX XXXX" /></Field>
      <Field label={known || !validPhone(f.phone) ? t('password') : t('createPassword')} hint={validPhone(f.phone) && !known ? t('firstTimeHint') : null} error={err}><Input {...bind('password')} type="password" placeholder="••••" onKeyDown={(e) => e.key === 'Enter' && submit()} /></Field>
      <Btn kind="primary" block icon="sign-in" onClick={submit}>{t('signIn')}</Btn>
      {s.demo && <button type="button" className="demo-hint" onClick={() => { setMe({ phone: '0770000001' }); onDone && onDone(); }}><Icon n="hand-tap" /> {t('demoPatient')}</button>}
    </div>
  );
}

export function MyBookings() {
  const s = useStore(); const me = useMe(); useTick();
  const [tab, setTab] = useState('up');
  if (!me.phone) return <div className="page"><h1>{t('tab.my')}</h1><p className="muted">{t('signInHint')}</p><SignIn /></div>;
  const all = myBookings(s, me.phone);
  const up = all.filter((b) => b.date >= today() && activeSt.includes(b.status)).sort((a, b) => (a.date + pad(a.token) < b.date + pad(b.token) ? -1 : 1));
  const past = all.filter((b) => !up.includes(b)).sort((a, b) => (a.date + pad(a.token) > b.date + pad(b.token) ? -1 : 1));
  return (
    <div className="page">
      <h1>{t('tab.my')}</h1>
      <Seg value={tab} onChange={setTab} options={[{ v: 'up', l: t('upcoming'), n: up.length }, { v: 'past', l: t('past'), n: past.length }]} />
      {tab === 'up' && (up.length ? up.map((b) => (
        <div key={b.id} className="col gap-s">
          <Tracker b={b} compact />
          <div className="row gap-s wrap">
            <Btn size="sm" kind="soft" icon="qr-code" onClick={() => go('/ticket/' + b.id)}>{t('viewTicket')}</Btn>
            {['booked'].includes(b.status) && <Btn size="sm" kind="soft" icon="calendar-dots" onClick={() => go(`/book/${b.doctorId}?re=${b.id}`)}>{t('reschedule')}</Btn>}
            {['booked', 'arrived'].includes(b.status) && <Btn size="sm" kind="ghost" icon="x" onClick={() => cancelBooking(b)}>{t('cancelBooking')}</Btn>}
          </div>
        </div>
      )) : <Empty icon="ticket" title={t('noUpcoming')} text={t('noUpcomingHint')}><Btn kind="primary" icon="calendar-plus" onClick={() => go('/doctors')}>{t('bookNow')}</Btn></Empty>)}
      {tab === 'past' && (past.length ? <div className="list">{past.map((b) => {
        const c = s.consults.find((x) => x.bookingId === b.id && x.rxMode !== 'draft');
        return (
          <div key={b.id} className="li">
            <span className="tok">{pad(b.token)}</span>
            <div className="grow"><b>{docName(s, b.doctorId, me.lang)}</b><div className="muted small">{fmtDate(b.date, me.lang)}, {b.name}</div></div>
            <div className="col ta-r gap-xs"><StatusBadge s={b.status} />{c && <a className="link small" href="#/records">{t('tab.records')}</a>}</div>
          </div>
        );
      })}</div> : <Empty icon="clock-clockwise" title={t('noPast')} />)}
    </div>
  );
}

export function Records() {
  const s = useStore(); const me = useMe();
  if (!me.phone) return <div className="page"><h1>{t('tab.records')}</h1><p className="muted">{t('signInHint')}</p><SignIn /></div>;
  const ids = new Set(s.patients.filter((p) => p.phone === me.phone).map((p) => p.id));
  const list = s.consults.filter((c) => ids.has(c.patientId) && c.rxMode !== 'draft').sort((a, b) => b.ts - a.ts);
  return (
    <div className="page">
      <h1>{t('tab.records')}</h1>
      <p className="muted">{t('recordsHint')}</p>
      {list.length ? list.map((c) => {
        const p = s.patients.find((x) => x.id === c.patientId);
        return (
          <div key={c.id} className="card rec">
            <div className="row gap-s"><Icon n="clipboard-text" fill className="rec-ic" /><div className="grow"><b>{fmtDate(c.date, me.lang, 'full')}</b><div className="muted small">{docName(s, c.doctorId, me.lang)}, {p ? p.name : ''}</div></div></div>
            {c.diagnosis && <div className="rec-dx">{c.diagnosis}</div>}
            {c.rx.length > 0 && <ul className="rec-rx">{c.rx.map((r) => <li key={r.id}><Icon n="pill" /> <span><b>{r.name}</b> <span className="muted">{r.dose} × {t('freq.' + r.freq)}, {t('daysN', { n: r.days })}</span></span></li>)}</ul>}
            {c.nextVisit && <div className="pill warn"><Icon n="calendar-dots" /> {t('nextVisit')}: {fmtDate(c.nextVisit, me.lang, 'short')}</div>}
            <div className="row gap-s wrap">
              {(c.rx.length > 0 || c.rxMode === 'pharmacy') && <Btn size="sm" kind="soft" icon="prescription" onClick={() => openDoc({ type: 'rx', consultId: c.id })}>{t('doc.rx')}</Btn>}
              {c.tests.length > 0 && <Btn size="sm" kind="soft" icon="flask" onClick={() => openDoc({ type: 'lab', consultId: c.id })}>{t('doc.lab')}</Btn>}
              {c.referral && <Btn size="sm" kind="soft" icon="hospital" onClick={() => openDoc({ type: 'referral', consultId: c.id })}>{t('doc.referral')}</Btn>}
              {c.cert && <Btn size="sm" kind="soft" icon="seal-check" onClick={() => openDoc({ type: 'cert', consultId: c.id })}>{t('doc.cert')}</Btn>}
            </div>
          </div>
        );
      }) : <Empty icon="files" title={t('noRecords')} text={t('noRecordsHint')} />}
    </div>
  );
}

export function Profile() {
  const s = useStore(); const me = useMe();
  const fam = me.phone ? s.patients.filter((p) => p.phone === me.phone) : [];
  const c = s.clinic;
  return (
    <div className="page">
      <h1>{t('tab.me')}</h1>
      <div className="card"><h2>{t('language')}</h2><LangSwitch big /></div>
      {me.phone ? (
        <div className="card">
          <div className="row gap"><Icon n="user-circle" fill className="big-ic" /><div className="grow"><b>{prettyPhone(me.phone)}</b><div className="muted small">{t('signedIn')}</div></div><Btn size="sm" kind="ghost" icon="sign-out" onClick={() => { setMe({ phone: null }); toast(t('signedOut')); }}>{t('signOut')}</Btn></div>
          <h3 className="mt">{t('family')}</h3>
          <div className="list">{fam.map((p) => <div key={p.id} className="li"><Avatar name={p.name} /><div className="grow"><b>{p.name}</b><div className="muted small">{p.dob ? ageText(p.dob) : ''}{p.gender ? `, ${t(p.gender === 'M' ? 'male' : 'female')}` : ''}</div></div>{p.allergies && <span className="pill danger"><Icon n="warning" /> {p.allergies}</span>}</div>)}</div>
          <p className="muted small">{t('familyHint')}</p>
        </div>
      ) : <><p className="muted">{t('signInHint')}</p><SignIn /></>}
      <div className="card">
        <h2>{L(c.name)}</h2>
        <div className="list">
          <a className="li" href={telLink(c.phone)}><Icon n="phone-call" /><div className="grow">{prettyPhone(c.phone)}</div><Icon n="caret-right" /></a>
          <a className="li" href={waLink(c.whatsapp)} target="_blank" rel="noreferrer"><Icon n="whatsapp-logo" className="wa-c" fill /><div className="grow">{prettyPhone(c.whatsapp)}</div><Icon n="caret-right" /></a>
          <a className="li" href={c.mapUrl} target="_blank" rel="noreferrer"><Icon n="map-pin" /><div className="grow">{L(c.address)}</div><Icon n="caret-right" /></a>
        </div>
      </div>
      <Btn kind="soft" block icon="files" onClick={() => go('/records')}>{t('tab.records')}</Btn>
      <Btn kind="ghost" block icon="identification-badge" onClick={() => go('/login?staff=1')}>{t('staffLogin')}</Btn>
    </div>
  );
}
