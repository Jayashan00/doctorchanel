// Front desk: today's queue, quick bookings (walk-in / phone / WhatsApp), calendar, patients, end of day.
import React, { useEffect, useMemo, useState } from 'react';
import { useStore, useMe, useTick, sessionsOn, sessionCtx, queueInfo, createBooking, setStatus, callNext, absentNext, setDayOff, setSession, waText, markWa, moveBooking, setPaid, defaultSession, closeDay, reopenDay, daySummary, docName, patientHistory, notifText } from '../store.js';
import { t, L, tl } from '../i18n.js';
import { Icon, Btn, IconBtn, Sheet, Field, Input, Select, Area, Seg, Chips, StatusBadge, SourceTag, Empty, Stat, toast, ask, go, useForm, Avatar } from '../ui.jsx';
import { today, addDays, fmtDate, fmtTime, fmtTs, validPhone, localPhone, prettyPhone, waLink, telLink, money, pad, parseYmd, ymd, dobFromAge, hmOf, fromMin, nowMin } from '../utils.js';
import { Shell } from '../App.jsx';
import { SessionPill, ageText, DobInput, validDob, DateStrip } from './Patient.jsx';
import { openDoc } from './Print.jsx';
import { PatientLog } from './Log.jsx';

export function usePick(lockDoctorId) {
  const s = useStore();
  const first = lockDoctorId || (s.doctors.find((d) => d.active && sessionsOn(d, today()).some((se) => ['arrived', 'onway', 'break'].includes(sessionCtx(s, d.id, today(), se.id).st.status))) || s.doctors.find((d) => d.active && sessionsOn(d, today()).length) || s.doctors[0]).id;
  const [pick, setPick] = useState(() => ({ doctorId: first, date: today(), sessionId: defaultSession(s, first, today()) }));
  const set = (patch) => setPick((o) => { const n = { ...o, ...patch }; if (patch.doctorId || patch.date) n.sessionId = defaultSession(s, n.doctorId, n.date); return n; });
  return [pick, set];
}

export function SessionBar({ pick, set, lockDoctor, days = 7 }) {
  const s = useStore(); const me = useMe();
  const doc = s.doctors.find((d) => d.id === pick.doctorId);
  const sess = sessionsOn(doc, pick.date);
  return (
    <div className="sessbar">
      {!lockDoctor && s.doctors.filter((d) => d.active).length > 1 && <Chips className="scroll" value={pick.doctorId} onChange={(v) => set({ doctorId: v })} options={s.doctors.filter((d) => d.active).map((d) => ({ v: d.id, l: L(d.name), icon: 'stethoscope' }))} />}
      <div className="row gap-s wrap">
        <div className="daynav">
          <IconBtn icon="caret-left" label={t('prevDay')} onClick={() => set({ date: addDays(pick.date, -1) })} />
          <label className="daynav-d"><b>{pick.date === today() ? t('today') : pick.date === addDays(today(), 1) ? t('tomorrow') : fmtDate(pick.date, me.lang, 'short')}</b><small>{fmtDate(pick.date, me.lang, 'wd')}</small><input type="date" value={pick.date} onChange={(e) => e.target.value && set({ date: e.target.value })} aria-label={t('date')} /></label>
          <IconBtn icon="caret-right" label={t('nextDay')} onClick={() => set({ date: addDays(pick.date, 1) })} />
        </div>
        {sess.length > 1 && <Chips value={pick.sessionId} onChange={(v) => set({ sessionId: v })} options={sess.map((x) => ({ v: x.id, l: `${fmtTime(x.start, me.lang)} – ${fmtTime(x.end, me.lang)}` }))} />}
        {sess.length === 1 && <span className="pill"><Icon n="clock" /> {fmtTime(sess[0].start, me.lang)} – {fmtTime(sess[0].end, me.lang)}</span>}
      </div>
    </div>
  );
}

// Where is the doctor? One tap updates every patient's phone and the waiting-room screen.
export function DoctorStatus({ ctx }) {
  const me = useMe();
  const [eta, setEta] = useState(null);
  const st = ctx.st.status;
  const put = (patch) => { setSession(ctx.doc.id, ctx.date, ctx.sess.id, patch); toast(t('statusUpdated')); };
  const opts = [['onway', 'car-profile'], ['arrived', 'stethoscope'], ['break', 'coffee'], ['ended', 'door-open']];
  return (
    <div className="card docstat">
      <div className="row gap-s"><Icon n="user-focus" /><b className="grow">{t('doctorStatus')}</b><SessionPill st={ctx.st} lang={me.lang} /></div>
      <div className="docstat-btns">
        {opts.map(([v, ic]) => <button type="button" key={v} className={`statbtn ${st === v ? 'on' : ''}`} onClick={() => (v === 'onway' ? setEta(ctx.st.eta || fromMin(Math.ceil((nowMin() + 15) / 5) * 5)) : put({ status: v }))}><Icon n={ic} fill={st === v} /><span>{t('ssBtn.' + v)}</span></button>)}
      </div>
      {eta != null && (
        <Sheet title={t('ssBtn.onway')} sub={t('etaHint')} onClose={() => setEta(null)} footer={<Btn kind="primary" block icon="check" onClick={() => { put({ status: 'onway', eta }); setEta(null); }}>{t('saveNotify')}</Btn>}>
          <Field label={t('arrivalTime')}><Input type="time" value={eta} onChange={(e) => setEta(e.target.value)} /></Field>
          <Chips value="" onChange={(v) => setEta(fromMin(nowMin() + Number(v)))} options={[10, 15, 30, 45, 60].map((n) => ({ v: String(n), l: t('inMins', { n }) }))} />
        </Sheet>
      )}
    </div>
  );
}

const smartWa = (ctx, b, q) => (ctx.st.status === 'cancelled' ? 'cancel' : b.status === 'booked' && ctx.st.status === 'onway' ? 'delay' : q && q.ahead <= 2 && ctx.isToday ? 'turn' : ctx.isToday ? 'reminder' : 'confirm');
export function WaBtn({ b, type, label }) {
  const s = useStore();
  const ctx = sessionCtx(s, b.doctorId, b.date, b.sessionId); const q = queueInfo(s, b);
  const ty = type || smartWa(ctx, b, q);
  const sent = b.wa && Object.keys(b.wa).length > 0;
  return <a className={`btn wa ${label ? '' : 'sq'} ${sent ? 'sent' : ''}`} href={waLink(b.whatsapp || b.phone, waText(s, b, ty))} target="_blank" rel="noreferrer" onClick={() => markWa(b.id, ty)} title={t('wa.' + ty)} aria-label={`WhatsApp: ${t('wa.' + ty)}`}><Icon n="whatsapp-logo" fill />{label && <span>{label}</span>}{sent && <Icon n="check" className="tick" />}</a>;
}

function BookingSheet({ b, onClose }) {
  const s = useStore(); const me = useMe();
  const [lang, setLang] = useState(b.lang || 'si');
  const [moving, setMoving] = useState(false);
  const [mv, setMv] = useState({ date: b.date, sessionId: b.sessionId });
  const doc = s.doctors.find((d) => d.id === b.doctorId);
  const hist = patientHistory(s, b.patientId).filter((c) => c.rxMode !== 'draft');
  const act = (st, msg) => { setStatus(b.id, st); toast(msg || t('st.' + st)); onClose(); };
  const live = ['booked', 'arrived', 'consulting', 'pharmacy'].includes(b.status);
  return (
    <Sheet title={`${pad(b.token)}  ${b.name}`} sub={`${b.dob ? ageText(b.dob) : ''}${b.gender ? ', ' + t(b.gender === 'M' ? 'male' : 'female') : ''}`} onClose={onClose}>
      <div className="row gap-s wrap"><StatusBadge s={b.status} /><SourceTag s={b.source} />{b.fee > 0 && <span className={`pill ${b.paid ? 'ok' : 'warn'}`}><Icon n="money" /> {b.paid ? t('paid') : t('unpaid')} {money(b.fee)}</span>}</div>
      <div className="kvs">
        <div><span>{t('phone')}</span><a href={telLink(b.phone)}>{prettyPhone(b.phone)}</a></div>
        <div><span>WhatsApp</span><a href={waLink(b.whatsapp || b.phone)} target="_blank" rel="noreferrer">{prettyPhone(b.whatsapp || b.phone)}</a></div>
        <div><span>{t('refNo')}</span><b>{b.ref}</b></div>
        <div><span>{t('bookedAt')}</span><b>{fmtDate(ymd(new Date(b.createdAt)), me.lang, 'short')} {fmtTs(b.createdAt, me.lang)}</b></div>
        {b.note && <div className="wide"><span>{t('reason')}</span><b>{b.note}</b></div>}
      </div>
      {live && (
        <>
          <h3>{t('sendWa')}</h3>
          <Seg value={lang} onChange={setLang} options={[{ v: 'si', l: 'සිංහල' }, { v: 'en', l: 'English' }, { v: 'ta', l: 'தமிழ்' }]} />
          <div className="col gap-s">
            {['confirm', 'reminder', 'turn', 'delay', 'cancel'].map((ty) => (
              <a key={ty} className="wa-row" href={waLink(b.whatsapp || b.phone, waText(s, b, ty, lang))} target="_blank" rel="noreferrer" onClick={() => markWa(b.id, ty)}>
                <Icon n="whatsapp-logo" fill className="wa-c" /><span className="grow"><b>{t('wa.' + ty)}</b><small>{waText(s, b, ty, lang)}</small></span>{b.wa && b.wa[ty] ? <span className="pill ok"><Icon n="check" /> {fmtTs(b.wa[ty], me.lang)}</span> : <Icon n="paper-plane-tilt" />}
              </a>
            ))}
          </div>
        </>
      )}
      <h3>{t('actions')}</h3>
      <div className="grid2">
        {b.fee > 0 && <Btn kind="soft" icon="money" onClick={() => { setPaid(b.id, !b.paid); toast(b.paid ? t('unpaid') : t('paid')); }}>{b.paid ? t('markUnpaid') : t('markPaid')}</Btn>}
        <Btn kind="soft" icon="printer" onClick={() => openDoc({ type: 'ticket', bookingId: b.id })}>{t('printSlip')}</Btn>
        {b.status === 'booked' && <Btn kind="soft" icon="check-circle" onClick={() => act('arrived', t('checkedIn'))}>{t('act.checkin')}</Btn>}
        {b.status === 'arrived' && <Btn kind="soft" icon="arrow-u-up-left" onClick={() => act('booked')}>{t('act.undoCheckin')}</Btn>}
        {b.status === 'pharmacy' && <Btn kind="soft" icon="seal-check" onClick={() => act('done')}>{t('act.done')}</Btn>}
        {['booked', 'arrived'].includes(b.status) && <Btn kind="soft" icon="calendar-dots" onClick={() => setMoving(!moving)}>{t('reschedule')}</Btn>}
        {['booked', 'arrived'].includes(b.status) && <Btn kind="soft" icon="user-minus" onClick={() => act('noshow')}>{t('st.noshow')}</Btn>}
        {['booked', 'arrived'].includes(b.status) && <Btn kind="danger-soft" icon="x" onClick={async () => { if (await ask({ title: t('cancelQ'), text: t('cancelQText', { token: b.token }), ok: t('cancelBooking'), danger: true })) act('cancelled', t('cancelled')); }}>{t('cancelBooking')}</Btn>}
        {['cancelled', 'noshow'].includes(b.status) && b.date >= today() && <Btn kind="soft" icon="arrow-u-up-left" onClick={() => act('booked', t('restored'))}>{t('act.restore')}</Btn>}
      </div>
      {moving && (
        <div className="card inset">
          <DateStrip doc={doc} value={mv.date} onChange={(d) => setMv({ date: d, sessionId: defaultSession(s, doc.id, d) })} />
          <Chips value={mv.sessionId} onChange={(v) => setMv({ ...mv, sessionId: v })} options={sessionsOn(doc, mv.date).map((x) => ({ v: x.id, l: `${fmtTime(x.start, me.lang)} – ${fmtTime(x.end, me.lang)}` }))} />
          <Btn kind="primary" block icon="check" disabled={mv.date === b.date && mv.sessionId === b.sessionId} onClick={() => { if (moveBooking(b.id, mv.date, mv.sessionId)) { toast(t('moved')); onClose(); } else toast(t('err.full'), 'err'); }}>{t('moveHere')}</Btn>
        </div>
      )}
      {hist.length > 0 && (<><h3>{t('pastVisits')}</h3><div className="list">{hist.slice(0, 5).map((c) => <div key={c.id} className="li"><Icon n="clipboard-text" /><div className="grow"><b>{fmtDate(c.date, me.lang, 'short')}</b> {c.diagnosis}<div className="muted small">{docName(s, c.doctorId, me.lang)}</div></div></div>)}</div></>)}
    </Sheet>
  );
}

export function QueueRow({ b, ctx, onOpen, mode, onConsult }) {
  const s = useStore(); const me = useMe();
  const q = queueInfo(s, b);
  const waitingSt = b.status === 'booked' || b.status === 'arrived';
  const main = mode === 'doctor' ? ({
    booked: ['stethoscope', t('act.start'), () => onConsult(b)],
    arrived: ['stethoscope', t('act.start'), () => onConsult(b)],
    consulting: ['clipboard-text', t('openConsult'), () => onConsult(b)],
  }[b.status]) : {
    booked: ['check-circle', t('act.checkin'), () => { setStatus(b.id, 'arrived'); toast(t('checkedIn')); }],
    arrived: ['sign-in', t('act.sendIn'), () => { setStatus(b.id, 'consulting'); toast(t('calledN', { n: b.token }), 'info'); }],
    consulting: ['pill', t('act.toPharmacy'), () => { setStatus(b.id, 'pharmacy'); toast(t('st.pharmacy')); }],
    pharmacy: ['seal-check', t('act.done'), () => { setStatus(b.id, 'done'); toast(t('st.done')); }],
  }[b.status];
  return (
    <div className={`qrow st-${b.status}`}>
      <button type="button" className="qrow-main" onClick={() => onOpen(b)}>
        <span className="tok">{pad(b.token)}</span>
        <span className="grow">
          <b>{b.name}</b>
          <span className="qrow-meta">{b.dob && <span>{ageText(b.dob)}{b.gender ? ` ${b.gender}` : ''}</span>}<SourceTag s={b.source} />{b.fee > 0 && !b.paid && b.status !== 'cancelled' && <span className="unpaid">{t('unpaid')}</span>}</span>
        </span>
        <span className="col ta-r gap-xs"><StatusBadge s={b.status} />{waitingSt && q && q.est && <small className="muted">{fmtTime(q.est, me.lang)}</small>}</span>
      </button>
      {b.status !== 'cancelled' && b.status !== 'noshow' && b.status !== 'done' && (
        <div className="qrow-acts">
          <WaBtn b={b} />
          <a className="btn soft sq" href={telLink(b.phone)} aria-label={t('call')} title={t('call')}><Icon n="phone" /></a>
          {main && <Btn kind={b.status === 'arrived' || (mode === 'doctor' && b.status === 'consulting') ? 'primary' : 'soft'} className="grow" icon={main[0]} onClick={main[2]}>{main[1]}</Btn>}
          <IconBtn icon="dots-three-vertical" label={t('more')} onClick={() => onOpen(b)} />
        </div>
      )}
    </div>
  );
}

export function QueueBoard({ pick, set, lockDoctor, mode = 'reception', onConsult }) {
  const s = useStore(); const me = useMe(); useTick(15000);
  const [flt, setFlt] = useState('active'); const [q, setQ] = useState(''); const [open, setOpen] = useState(null); const [remind, setRemind] = useState(false);
  const ctx = sessionCtx(s, pick.doctorId, pick.date, pick.sessionId);
  const closed = s.closedDays[pick.date];
  if (!ctx) return <><SessionBar pick={pick} set={set} lockDoctor={lockDoctor} /><Empty icon="calendar-dots" title={t('noSessionDay')} text={t('noSessionDayHint')} /></>;
  const cnt = (...st) => ctx.list.filter((b) => st.includes(b.status)).length;
  const filters = { active: ['booked', 'arrived', 'consulting', 'pharmacy'], waiting: ['booked', 'arrived'], pharmacy: ['pharmacy'], done: ['done'], off: ['cancelled', 'noshow'] };
  const order = { consulting: 0, arrived: 1, booked: 2, pharmacy: 3, done: 4, noshow: 5, cancelled: 6 };
  let rows = ctx.list.filter((b) => filters[flt].includes(b.status) && (!q || b.name.toLowerCase().includes(q.toLowerCase()) || b.phone.includes(q) || String(b.token) === q));
  rows = [...rows].sort((a, b) => (flt === 'active' ? (a.status === 'consulting' ? -1 : b.status === 'consulting' ? 1 : a.status === 'pharmacy' && b.status !== 'pharmacy' ? 1 : b.status === 'pharmacy' && a.status !== 'pharmacy' ? -1 : a.token - b.token) : a.token - b.token));
  const next = ctx.waiting.find((b) => b.status === 'arrived') || ctx.waiting[0];
  const doNext = () => { const b = callNext(pick.doctorId, pick.date, pick.sessionId); if (b) { toast(t('calledN', { n: b.token }), 'info', 'megaphone'); if (onConsult) onConsult(b); } else toast(t('queueEmpty')); };
  const doAbsent = async () => { const who = ctx.current || next; if (!who) return; if (!(await ask({ title: t('absentQ', { n: pad(who.token) }), text: t('absentText', { name: who.name }), ok: t('absentNext') }))) return; const b = absentNext(pick.doctorId, pick.date, pick.sessionId); toast(b ? t('calledN', { n: b.token }) : t('queueEmpty'), 'info', 'megaphone'); if (b && onConsult) onConsult(b); };
  const off = ctx.st.status === 'cancelled';
  const openRow = s.bookings.find((x) => open && x.id === open.id);
  return (
    <>
      <SessionBar pick={pick} set={set} lockDoctor={lockDoctor} />
      {closed && <div className="banner"><Icon n="lock-key" fill /><div><b>{t('dayClosed')}</b><div>{t('dayClosedSub', { seen: closed.seen, noshow: closed.noshow })}</div></div></div>}
      {off && <div className="banner danger"><Icon n="calendar-x" fill /><div className="grow"><b>{t('docOffOn')}</b><div>{t('docOffHint')}</div></div><Btn size="sm" kind="soft" icon="arrow-u-up-left" onClick={() => { setDayOff(pick.doctorId, pick.date, false); toast(t('saved')); }}>{t('undo')}</Btn></div>}
      {ctx.isToday && !closed && !off && <DoctorStatus ctx={ctx} />}
      {!off && !closed && pick.date >= today() && ctx.st.status !== 'arrived' && <Btn kind="danger-soft" icon="calendar-x" onClick={async () => { if (await ask({ title: t('docOffQ'), text: t('docOffText', { date: fmtDate(pick.date, me.lang), n: ctx.waiting.length }), ok: t('docOff'), danger: true })) { setDayOff(pick.doctorId, pick.date, true); toast(t('docOffOn')); } }}>{t('docOff')}</Btn>}
      <div className="nowbar">
        <div className="nowbar-now"><span>{t('nowServing')}</span><b>{ctx.current ? pad(ctx.current.token) : '--'}</b>{ctx.current && <small>{ctx.current.name}</small>}</div>
        <div className="nowbar-stats">
          <div><b>{cnt('booked', 'arrived')}</b><span>{t('waiting')}</span></div>
          <div><b>{cnt('arrived')}</b><span>{t('here')}</span></div>
          <div><b>{cnt('done', 'pharmacy')}</b><span>{t('seen')}</span></div>
          <div><b>{ctx.left}</b><span>{t('numbersLeft')}</span></div>
        </div>
        {ctx.isToday && !closed && (
          <div className="nowbar-acts">
            <Btn kind="accent" className="grow" icon="megaphone" fillIcon onClick={doNext} disabled={!next && !ctx.current}>{next ? t('callNextN', { n: pad(next.token) }) : ctx.current ? t('finishCurrent') : t('queueEmpty')}</Btn>
            {mode === 'doctor' && ctx.current && <Btn kind="onDark" icon="clipboard-text" onClick={() => onConsult(ctx.current)}>{t('openConsult')}</Btn>}
            {mode !== 'doctor' && <Btn kind="onDark" icon="whatsapp-logo" fillIcon onClick={() => setRemind(true)}>{t('remindAll')}</Btn>}
            {(ctx.current || next) && <Btn kind="onDark" icon="user-minus" onClick={doAbsent}>{t('absentNext')}</Btn>}
          </div>
        )}
        {off && ctx.waiting.length > 0 && <div className="nowbar-acts"><Btn kind="onDark" icon="whatsapp-logo" fillIcon onClick={() => setRemind(true)}>{t('remindAll')}</Btn></div>}
      </div>
      <div className="search"><Icon n="magnifying-glass" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchQueue')} aria-label={t('searchQueue')} />{q && <IconBtn icon="x" label={t('clear')} onClick={() => setQ('')} />}</div>
      <Chips className="scroll" value={flt} onChange={setFlt} options={[{ v: 'active', l: t('flt.active'), n: cnt(...filters.active) }, { v: 'waiting', l: t('waiting'), n: cnt(...filters.waiting) }, { v: 'pharmacy', l: t('st.pharmacy'), n: cnt('pharmacy') }, { v: 'done', l: t('st.done'), n: cnt('done') }, { v: 'off', l: t('flt.off'), n: cnt(...filters.off) }]} />
      <div className="qlist">
        {rows.length ? rows.map((b) => <QueueRow key={b.id} b={b} ctx={ctx} mode={mode} onConsult={onConsult} onOpen={mode === 'doctor' && b.status === 'consulting' ? onConsult : setOpen} />) : <Empty icon="users-three" title={t('noBookings')} text={t('noBookingsHint')} />}
      </div>
      {openRow && <BookingSheet b={openRow} onClose={() => setOpen(null)} />}
      {remind && (
        <Sheet title={t('remindAll')} sub={t('remindHint')} onClose={() => setRemind(false)}>
          <div className="list">{ctx.waiting.map((b) => <div key={b.id} className="li"><span className="tok">{pad(b.token)}</span><div className="grow"><b>{b.name}</b><div className="muted small">{prettyPhone(b.whatsapp || b.phone)}</div></div><WaBtn b={b} label={t('send')} /></div>)}{ctx.waiting.length === 0 && <Empty icon="users-three" title={t('queueEmpty')} />}</div>
        </Sheet>
      )}
    </>
  );
}

// Quick booking at the counter. Phone first: returning patients are filled in automatically.
export function NewBooking({ pick, set, onDone }) {
  const s = useStore(); const me = useMe(); useTick();
  const blank = { phone: '', name: '', age: '', dob: '', gender: '', sameWa: true, whatsapp: '', source: 'walkin', paid: false, arrived: true, note: '', lang: 'si' };
  const [f, setF, bind, setAll] = useForm(blank);
  const [useDob, setUseDob] = useState(false);
  const [made, setMade] = useState(null);
  const ctx = sessionCtx(s, pick.doctorId, pick.date, pick.sessionId);
  const known = validPhone(f.phone) ? s.patients.filter((p) => p.phone === localPhone(f.phone)) : [];
  const fillFrom = (p) => { setAll((o) => ({ ...o, name: p.name, dob: p.dob || '', gender: p.gender || '', whatsapp: p.whatsapp || '', sameWa: !p.whatsapp || p.whatsapp === p.phone })); setUseDob(!!p.dob); };
  const save = () => {
    if (f.name.trim().length < 3) return toast(t('err.name'), 'err');
    if (!validPhone(f.phone)) return toast(t('err.phone'), 'err');
    const dob = useDob ? f.dob : f.age !== '' ? dobFromAge(f.age) : '';
    if (useDob ? !validDob(f.dob) : f.age === '' || Number(f.age) > 120) return toast(t('err.dob'), 'err');
    if (!ctx) return toast(t('err.session'), 'err');
    const r = createBooking({ doctorId: pick.doctorId, sessionId: pick.sessionId, date: pick.date, name: f.name, dob, gender: f.gender, phone: f.phone, whatsapp: f.sameWa ? f.phone : f.whatsapp, source: f.source, paid: f.paid, arrived: f.arrived && pick.date === today() && f.source === 'walkin', note: f.note, lang: f.lang });
    if (r.error) return toast(t('err.' + r.error), 'err');
    setMade(r.booking.id); setAll(blank); setUseDob(false); toast(t('booked'));
  };
  const madeB = made && s.bookings.find((b) => b.id === made);
  const mq = madeB && queueInfo(s, madeB);
  return (
    <>
      <SessionBar pick={pick} set={set} days={14} />
      {ctx ? <div className="row gap-s wrap"><span className="pill"><Icon n="ticket" /> {t('nextNo')}: <b>{pad(ctx.nextToken)}</b></span><span className="pill"><Icon n="users-three" /> {t('leftN', { n: ctx.left })}</span>{!ctx.open && <span className="pill danger">{t('closed')}</span>}</div> : <Empty icon="calendar-dots" title={t('noSessionDay')} />}
      {madeB && (
        <div className="made">
          <div className="made-no"><span>{t('no')}</span><b>{pad(madeB.token)}</b></div>
          <div className="grow"><b>{madeB.name}</b><div className="small">{docName(s, madeB.doctorId, me.lang)}, {fmtDate(madeB.date, me.lang, 'short')}{mq && mq.est ? `, ${fmtTime(mq.est, me.lang)}` : ''}</div>
            <div className="row gap-s wrap mt-s"><WaBtn b={madeB} type="confirm" label={t('wa.confirm')} /><Btn size="sm" kind="onDark" icon="printer" onClick={() => openDoc({ type: 'ticket', bookingId: madeB.id })}>{t('printSlip')}</Btn></div>
          </div>
          <IconBtn icon="x" label={t('close')} className="on-dark" onClick={() => setMade(null)} />
        </div>
      )}
      <div className="card form">
        <Field label={t('bookedVia')}><Seg value={f.source} onChange={(v) => setF('source', v)} options={[{ v: 'walkin', l: t('src.walkin'), icon: 'person-simple-walk' }, { v: 'phone', l: t('src.phone'), icon: 'phone-call' }, { v: 'whatsapp', l: 'WhatsApp', icon: 'whatsapp-logo' }]} /></Field>
        <Field label={t('phone')}><Input {...bind('phone')} inputMode="tel" placeholder="07X XXX XXXX" /></Field>
        {known.length > 0 && <div className="known"><span className="muted small">{t('knownPatients')}</span><Chips value="" onChange={(id) => fillFrom(known.find((p) => p.id === id))} options={known.map((p) => ({ v: p.id, l: p.name, icon: 'user' }))} /></div>}
        <Field label={t('fullName')}><Input {...bind('name')} placeholder={t('ph.name')} /></Field>
        <div className="row gap-s">
          {useDob ? <Field className="grow" label={t('dob')}><DobInput value={f.dob} onChange={(v) => setF('dob', v)} /></Field> : <Field className="w-age" label={t('ageYears')}><Input {...bind('age')} inputMode="numeric" placeholder="35" /></Field>}
          {!useDob && <Field className="grow" label={t('gender')}><Seg value={f.gender} onChange={(v) => setF('gender', v)} options={[{ v: 'M', l: t('male') }, { v: 'F', l: t('female') }]} /></Field>}
        </div>
        {useDob && <Field label={t('gender')}><Seg value={f.gender} onChange={(v) => setF('gender', v)} options={[{ v: 'M', l: t('male') }, { v: 'F', l: t('female') }]} /></Field>}
        <button type="button" className="link small ta-l" onClick={() => setUseDob(!useDob)}>{useDob ? t('useAge') : t('useDob')}</button>
        <label className="check"><input type="checkbox" checked={f.sameWa} onChange={(e) => setF('sameWa', e.target.checked)} /><Icon n="whatsapp-logo" fill className="wa-c" /><span>{t('sameWa')}</span></label>
        {!f.sameWa && <Field label={t('waNumber')}><Input {...bind('whatsapp')} inputMode="tel" placeholder="07X XXX XXXX" /></Field>}
        <Field label={t('msgLang')}><Seg value={f.lang} onChange={(v) => setF('lang', v)} options={[{ v: 'si', l: 'සිංහල' }, { v: 'en', l: 'English' }, { v: 'ta', l: 'தமிழ்' }]} /></Field>
        <div className="row gap wrap">
          {ctx && ctx.doc.fee > 0 && <label className="check"><input type="checkbox" checked={f.paid} onChange={(e) => setF('paid', e.target.checked)} /><span>{t('feePaid', { fee: money(ctx.doc.fee) })}</span></label>}
          {f.source === 'walkin' && pick.date === today() && <label className="check"><input type="checkbox" checked={f.arrived} onChange={(e) => setF('arrived', e.target.checked)} /><span>{t('alreadyHere')}</span></label>}
        </div>
        <Field label={t('reason')}><Input {...bind('note')} placeholder={t('ph.reason')} /></Field>
        <Btn kind="primary" block icon="ticket" disabled={!ctx || !ctx.open || ctx.left <= 0} onClick={save}>{ctx ? t('giveNo', { no: pad(ctx.nextToken) }) : t('book')}</Btn>
      </div>
    </>
  );
}

function CalendarTab({ pick, set }) {
  const s = useStore(); const me = useMe();
  const [month, setMonth] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const [sel, setSel] = useState(today());
  const first = month.getDay(); const n = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const counts = useMemo(() => { const m = {}; s.bookings.forEach((b) => { if (b.status !== 'cancelled') m[b.date] = (m[b.date] || 0) + 1; }); return m; }, [s.bookings]);
  const cells = [...Array(first).fill(null), ...Array.from({ length: n }, (_, i) => ymd(new Date(month.getFullYear(), month.getMonth(), i + 1)))];
  const wd = Array.from({ length: 7 }, (_, i) => fmtDate(new Date(2023, 0, 1 + i), me.lang, 'wd'));
  return (
    <>
      <div className="card cal">
        <div className="row"><IconBtn icon="caret-left" label={t('prev')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} /><b className="grow ta-c">{fmtDate(month, me.lang, 'month')}</b><IconBtn icon="caret-right" label={t('next')} onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} /></div>
        <div className="cal-grid head">{wd.map((x, i) => <span key={i}>{x}</span>)}</div>
        <div className="cal-grid">
          {cells.map((d, i) => d ? (
            <button type="button" key={d} className={`cal-d ${d === sel ? 'on' : ''} ${d === today() ? 'today' : ''} ${d < today() ? 'pastd' : ''}`} onClick={() => setSel(d)}>
              <span>{parseYmd(d).getDate()}</span>{counts[d] ? <b>{counts[d]}</b> : <i />}
            </button>
          ) : <span key={'e' + i} />)}
        </div>
      </div>
      <h2>{fmtDate(sel, me.lang)}</h2>
      <div className="col gap-s">
        {s.doctors.filter((d) => d.active).map((d) => {
          const onLeave = (d.leave || []).includes(sel);
          const list = (onLeave ? [] : sessionsOn(d, sel)).map((se) => sessionCtx(s, d.id, sel, se.id));
          return (
            <div key={d.id} className="card">
              <div className="row gap-s"><Avatar name={d.name.en} /><div className="grow"><b>{L(d.name)}</b><div className="muted small">{t('spec.' + d.spec)}</div></div>{onLeave && <span className="pill danger">{t('onLeave')}</span>}</div>
              {list.length === 0 && !onLeave && <div className="muted small">{t('noSessionDay')}</div>}
              {list.map((c) => (
                <div key={c.sess.id} className="cal-sess">
                  <div className="grow"><b>{fmtTime(c.sess.start, me.lang)} – {fmtTime(c.sess.end, me.lang)}</b><div className="meter"><i style={{ width: Math.min(100, (c.active.length / c.sess.max) * 100) + '%' }} /></div><div className="muted small">{t('bookedOf', { n: c.active.length, max: c.sess.max })}{c.st.status === 'cancelled' ? ` – ${t('ss.cancelled')}` : ''}</div></div>
                  <Btn size="sm" kind="soft" icon="list-checks" onClick={() => { set({ doctorId: d.id, date: sel }); set({ sessionId: c.sess.id }); go('/reception/queue'); }}>{t('tab.queue')}</Btn>
                  {sel >= today() && c.st.status !== 'cancelled' && c.st.status !== 'ended' && <Btn size="sm" kind="danger-soft" icon="x" onClick={async () => { if (await ask({ title: t('cancelSessionQ'), text: t('cancelSessionText', { n: c.waiting.length }), ok: t('cancelSession'), danger: true })) { setSession(d.id, sel, c.sess.id, { status: 'cancelled' }); toast(t('ss.cancelled')); } }} />}
                  {c.st.status === 'cancelled' && <Btn size="sm" kind="soft" icon="arrow-u-up-left" onClick={() => setSession(d.id, sel, c.sess.id, { status: 'scheduled' })} />}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </>
  );
}

export function PatientsTab({ onBook }) {
  const s = useStore(); const me = useMe();
  const [q, setQ] = useState(''); const [open, setOpen] = useState(null);
  const list = s.patients.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.phone.includes(q.replace(/\s/g, ''))).sort((a, b) => a.name.localeCompare(b.name)).slice(0, 60);
  const p = open && s.patients.find((x) => x.id === open);
  const visits = p ? s.bookings.filter((b) => b.patientId === p.id).sort((a, b) => (a.date > b.date ? -1 : 1)) : [];
  return (
    <>
      <div className="search"><Icon n="magnifying-glass" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchPatient')} aria-label={t('searchPatient')} /></div>
      <div className="muted small">{t('patientsN', { n: s.patients.length })}</div>
      <div className="list card flush">
        {list.map((x) => <button type="button" key={x.id} className="li" onClick={() => setOpen(x.id)}><Avatar name={x.name} /><div className="grow"><b>{x.name}</b><div className="muted small">{prettyPhone(x.phone)}{x.dob ? `, ${ageText(x.dob)}` : ''}</div></div>{x.allergies && <span className="pill danger"><Icon n="warning" /></span>}<Icon n="caret-right" /></button>)}
        {list.length === 0 && <Empty icon="address-book" title={t('noPatients')} />}
      </div>
      {p && (
        <Sheet title={p.name} sub={`${p.dob ? ageText(p.dob) : ''}${p.gender ? ', ' + t(p.gender === 'M' ? 'male' : 'female') : ''}`} onClose={() => setOpen(null)}>
          <div className="row gap-s wrap">
            <a className="btn soft" href={telLink(p.phone)}><Icon n="phone" /><span>{prettyPhone(p.phone)}</span></a>
            <a className="btn wa" href={waLink(p.whatsapp || p.phone)} target="_blank" rel="noreferrer"><Icon n="whatsapp-logo" fill /><span>WhatsApp</span></a>
          </div>
          {p.allergies && <div className="banner danger"><Icon n="warning" fill /><div><b>{t('allergies')}</b><div>{p.allergies}</div></div></div>}
          {me.staff && ['doctor', 'admin'].includes(me.staff.role) && <><h3>{t('medLog')}</h3><PatientLog patientId={p.id} /></>}
          <h3>{t('visits')} ({visits.length})</h3>
          <div className="list">
            {visits.map((b) => { const c = s.consults.find((x) => x.bookingId === b.id && x.rxMode !== 'draft'); return (
              <div key={b.id} className="li"><span className="tok">{pad(b.token)}</span><div className="grow"><b>{fmtDate(b.date, me.lang, 'short')}</b> {c ? c.diagnosis : ''}<div className="muted small">{docName(s, b.doctorId, me.lang)}</div></div>
                <div className="col gap-xs ta-r"><StatusBadge s={b.status} />{c && c.rx.length > 0 && <button type="button" className="link small" onClick={() => openDoc({ type: 'rx', consultId: c.id })}>{t('doc.rx')}</button>}</div></div>
            ); })}
            {visits.length === 0 && <div className="muted">{t('noPast')}</div>}
          </div>
        </Sheet>
      )}
    </>
  );
}

export function LogList({ limit = 80 }) {
  const s = useStore(); const me = useMe();
  const [f, setF] = useState('all');
  const rows = s.log.filter((l) => f === 'all' || l.role === f).slice(0, limit);
  return (
    <>
      <Chips className="scroll" value={f} onChange={setF} options={['all', 'patient', 'reception', 'doctor', 'pharmacy', 'admin'].map((v) => ({ v, l: v === 'all' ? t('all') : t('role.' + v) }))} />
      <div className="list card flush">
        {rows.map((l) => <div key={l.id} className="li log"><span className={`role-dot r-${l.role}`} /><div className="grow">{notifText(s, { k: l.k, p: { ...l.p, status: l.p.status ? tl(me.lang, (l.k === 'log.session' ? 'ss.' : 'st.') + l.p.status) : '', from: l.p.from ? tl(me.lang, 'st.' + l.p.from) : '', source: l.p.source ? tl(me.lang, 'src.' + l.p.source) : '', type: l.p.type ? tl(me.lang, 'wa.' + l.p.type) : '', total: l.p.total != null ? money(l.p.total) : '' } }, me.lang)}<div className="muted small">{l.who || t('role.' + l.role)}, {fmtDate(ymd(new Date(l.ts)), me.lang, 'short')} {fmtTs(l.ts, me.lang)}</div></div></div>)}
        {rows.length === 0 && <Empty icon="clock-clockwise" title={t('noLog')} />}
      </div>
    </>
  );
}

export function DaySummary({ date }) {
  const s = useStore();
  const d = daySummary(s, date);
  return (
    <div className="stats">
      <Stat n={d.seen} label={t('seen')} icon="check-circle" tone="ok" />
      <Stat n={d.waiting} label={t('waiting')} icon="hourglass-medium" />
      <Stat n={d.cancelled} label={t('st.cancelled')} icon="x-circle" />
      <Stat n={d.noshow} label={t('st.noshow')} icon="user-minus" />
      {d.feeIncome > 0 && <Stat n={money(d.feeIncome).replace('.00', '')} label={t('feeIncome')} icon="hand-coins" tone="wide" />}
      <Stat n={money(d.medIncome).replace('.00', '')} label={t('medIncome')} icon="pill" tone="wide" />
    </div>
  );
}

function MoreTab() {
  const s = useStore(); const me = useMe();
  const [sec, setSec] = useState('day');
  const closed = s.closedDays[today()];
  const d = daySummary(s, today());
  return (
    <>
      <Seg value={sec} onChange={setSec} options={[{ v: 'day', l: t('endOfDay'), icon: 'moon' }, { v: 'qr', l: 'QR', icon: 'qr-code' }, { v: 'log', l: t('log'), icon: 'clock-clockwise' }]} />
      {sec === 'day' && (
        <>
          <h2>{fmtDate(today(), me.lang)}</h2>
          <DaySummary date={today()} />
          <div className="card">
            <h3>{t('endOfDay')}</h3>
            <p className="muted">{t('endOfDayHint')}</p>
            {closed ? <><div className="banner ok"><Icon n="lock-key" fill /><div><b>{t('dayClosed')}</b><div>{t('closedBy', { who: closed.by, time: fmtTs(closed.at, me.lang) })}</div></div></div><Btn kind="ghost" icon="lock-key-open" onClick={() => reopenDay(today())}>{t('reopenDay')}</Btn></>
              : <Btn kind="primary" block icon="moon" onClick={async () => { if (await ask({ title: t('closeDayQ'), text: t('closeDayText', { n: d.waiting }), ok: t('closeDay') })) { closeDay(today()); toast(t('dayClosed')); } }}>{t('closeDay')}</Btn>}
          </div>
        </>
      )}
      {sec === 'qr' && <QrCards />}
      {sec === 'log' && <LogList />}
    </>
  );
}
export function QrCards() {
  return (
    <div className="col gap-s">
      <p className="muted">{t('qrIntro')}</p>
      {[['patient', 'device-mobile', 'qr.patientT', 'qr.patientS'], ['live', 'monitor', 'qr.liveT', 'qr.liveS'], ['staff', 'identification-badge', 'qr.staffT', 'qr.staffS']].map(([k, ic, a, b]) => (
        <button type="button" key={k} className="rolecard" onClick={() => openDoc({ type: 'qr', kind: k })}><span className="role-ic"><Icon n={ic} fill /></span><span className="grow"><b>{t(a)}</b><small>{t(b)}</small></span><Icon n="printer" /></button>
      ))}
      <Btn kind="soft" block icon="monitor" onClick={() => go('/live?tv=1')}>{t('openTv')}</Btn>
    </div>
  );
}

export function Reception({ tab = 'queue' }) {
  const s = useStore();
  const [pick, set] = usePick();
  const waitingToday = s.bookings.filter((b) => b.date === today() && ['booked', 'arrived'].includes(b.status)).length;
  const tabs = [
    { id: 'queue', to: '/reception/queue', icon: 'list-checks', label: t('tab.queue'), badge: waitingToday || null },
    { id: 'new', to: '/reception/new', icon: 'plus-circle', label: t('tab.new') },
    { id: 'calendar', to: '/reception/calendar', icon: 'calendar-dots', label: t('tab.calendar') },
    { id: 'patients', to: '/reception/patients', icon: 'address-book', label: t('tab.patients') },
    { id: 'more', to: '/reception/more', icon: 'squares-four', label: t('tab.more') },
  ];
  return (
    <Shell staff tabs={tabs} active={tab} sub={t('role.reception')}>
      <div className="page">
        {tab === 'queue' && <QueueBoard pick={pick} set={set} />}
        {tab === 'new' && <><h1>{t('newBooking')}</h1><NewBooking pick={pick} set={set} /></>}
        {tab === 'calendar' && <><h1>{t('tab.calendar')}</h1><CalendarTab pick={pick} set={set} /></>}
        {tab === 'patients' && <><h1>{t('tab.patients')}</h1><PatientsTab /></>}
        {tab === 'more' && <MoreTab />}
      </div>
    </Shell>
  );
}
