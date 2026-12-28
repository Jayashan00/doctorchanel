// Public site: photo hero with doctor search, doctor list and profiles, medicine pickup orders.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, useMe, useTick, sessionsOn, sessionCtx, nextDays, createOrder, setOrder, docName, soloDoctor } from '../store.js';
import { t, L } from '../i18n.js';
import { Icon, Btn, IconBtn, Field, Input, Area, Chips, Empty, Photo, DocFace, toast, ask, go } from '../ui.jsx';
import { today, addDays, fmtDate, fmtTime, money, pad, telLink, waLink, prettyPhone, parseYmd, readImage, toMin } from '../utils.js';
import { px, SERVICE, medImg } from '../photos.js';
import { Tracker, SessionPill, SignIn, myBookings } from './Patient.jsx';
import { MadeBy } from '../vendor.jsx';

const LANG_NAME = { si: 'සිංහල', en: 'English', ta: 'தமிழ்' };
const dayLabel = (d, lang) => (d === today() ? t('today') : d === addDays(today(), 1) ? t('tomorrow') : fmtDate(d, lang, 'short'));
const matches = (d, q) => !q || `${Object.values(d.name).join(' ')} ${t('spec.' + d.spec)} ${d.quals}`.toLowerCase().includes(q.trim().toLowerCase());

// Doctor name / speciality / date search, in the style people know from channelling sites.
export function SearchPanel({ init = {}, onChange, compact }) {
  const s = useStore();
  const [q, setQ] = useState(init.q || ''); const [spec, setSpec] = useState(init.spec || ''); const [date, setDate] = useState(init.date || ''); const [open, setOpen] = useState(false);
  const specs = [...new Set(s.doctors.filter((d) => d.active).map((d) => d.spec))];
  const sug = q.trim() ? s.doctors.filter((d) => d.active && matches(d, q)).slice(0, 5) : [];
  const push = (n) => { const v = { q, spec, date, ...n }; if (onChange) onChange(v); return v; };
  const submit = () => { const v = push({}); setOpen(false); go(`/doctors?q=${encodeURIComponent(v.q)}&spec=${v.spec}&date=${v.date}`); };
  return (
    <form className={`finder ${compact ? 'compact' : ''}`} onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <label className="finder-f name"><span>{t('f.name')}</span>
        <div className="finder-in"><Icon n="magnifying-glass" /><input value={q} placeholder={t('f.namePh')} onChange={(e) => { setQ(e.target.value); setOpen(true); push({ q: e.target.value }); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 180)} autoComplete="off" /></div>
        {open && sug.length > 0 && (
          <div className="suggest">{sug.map((d) => <button type="button" key={d.id} onMouseDown={(e) => { e.preventDefault(); go('/dr/' + d.id); }}><DocFace d={d} className="xs" /><span className="grow"><b>{L(d.name)}</b><small>{t('spec.' + d.spec)}</small></span><Icon n="caret-right" /></button>)}</div>
        )}
      </label>
      <label className="finder-f"><span>{t('f.spec')}</span>
        <select value={spec} onChange={(e) => { setSpec(e.target.value); push({ spec: e.target.value }); }}><option value="">{t('f.anySpec')}</option>{specs.map((x) => <option key={x} value={x}>{t('spec.' + x)}</option>)}</select>
      </label>
      <label className="finder-f"><span>{t('date')}</span>
        <input type="date" value={date} min={today()} onChange={(e) => { setDate(e.target.value); push({ date: e.target.value }); }} />
      </label>
      <button type="submit" className="finder-go"><Icon n="magnifying-glass" /> {t('f.search')}</button>
    </form>
  );
}

// One-doctor practice: no search needed, the doctor and the next free numbers are right on the home page.
function SoloPanel({ d }) {
  const s = useStore(); const me = useMe();
  const days = nextDays(s, d, 6);
  const first = nextDays(s, d, 14).find((x) => x.first);
  const now = sessionsOn(d, today()).map((se) => sessionCtx(s, d.id, today(), se.id)).find((c) => !['ended', 'cancelled'].includes(c.st.status));
  return (
    <div className="finder solo">
      <a href={'#/dr/' + d.id} className="solo-face"><DocFace d={d} /></a>
      <div className="solo-main">
        <h2>{L(d.name)}</h2>
        <div className="solo-spec">{t('spec.' + d.spec)}, {d.quals}</div>
        <div className="solo-meta"><span><Icon n="medal" /> {t('expN', { n: d.exp })}</span><span><Icon n="translate" /> {(d.langs || []).map((x) => LANG_NAME[x]).join(', ')}</span>{d.fee > 0 ? <span><Icon n="hand-coins" /> {money(d.fee).replace('.00', '')}</span> : <span><Icon n="hand-coins" /> {t('noChargeS')}</span>}</div>
        {now && <div className="solo-live"><SessionPill st={now.st} lang={me.lang} /><span>{t('nowServing')} <b>{now.current ? pad(now.current.token) : '–'}</b></span><span>{t('waitingN', { n: now.waiting.length })}</span></div>}
      </div>
      <div className="solo-book">
        <div className="avail">{days.map((x) => <a key={x.date} href={x.first ? `#/book/${d.id}?d=${x.date}&s=${x.first.sess.id}` : undefined} className={`avail-d ${x.first ? 'ok' : ''}`}><span>{x.date === today() ? t('today') : fmtDate(x.date, me.lang, 'wd')}</span><b>{parseYmd(x.date).getDate()}</b><small>{!x.open ? '–' : x.left > 0 ? x.left : t('full')}</small></a>)}</div>
        <button type="button" className="finder-go" disabled={!first} onClick={() => go(`/book/${d.id}?d=${first.date}&s=${first.first.sess.id}`)}><Icon n="calendar-plus" /> {t('bookNumber')}{first ? `: ${dayLabel(first.date, me.lang)}, ${fmtTime(first.first.sess.start, me.lang)}` : ''}</button>
      </div>
    </div>
  );
}

function Hero() {
  const s = useStore();
  const slides = (s.clinic.slides || []).filter(Boolean); const solo = soloDoctor(s);
  const [i, setI] = useState(0);
  useEffect(() => { if (slides.length < 2) return; const id = setInterval(() => setI((x) => (x + 1) % slides.length), 5500); return () => clearInterval(id); }, [slides.length]);
  const lines = [['hero.1', 'hero.1s'], ['hero.2', 'hero.2s'], ['hero.3', 'hero.3s'], ['hero.4', 'hero.4s']];
  const ln = lines[i % lines.length];
  return (
    <section className="hero2">
      <div className="hero2-media">
        {s.clinic.heroVideo ? <video src={s.clinic.heroVideo} autoPlay muted loop playsInline poster={slides[0]} /> : slides.map((src, k) => <img key={src} src={src} alt="" className={k === i ? 'on' : ''} loading={k === 0 ? 'eager' : 'lazy'} onError={(e) => { e.currentTarget.style.display = 'none'; }} />)}
      </div>
      <div className="hero2-shade" />
      <div className="hero2-text" key={i}>
        <h1>{t(ln[0])}</h1><p>{t(ln[1])}</p>
        <div className="row gap-s wrap"><a className="btn accent" href="#/doctors"><Icon n="calendar-plus" /><span>{solo ? t('bookNumber') : t('bookNow')}</span></a><a className="btn onDark" href="#/live"><Icon n="broadcast" /><span>{t('liveQueue')}</span></a></div>
      </div>
      {slides.length > 1 && !s.clinic.heroVideo && <div className="hero2-dots">{slides.map((_, k) => <button type="button" key={k} className={k === i ? 'on' : ''} onClick={() => setI(k)} aria-label={`${k + 1}`} />)}</div>}
    </section>
  );
}

export function DoctorCard({ d, date }) {
  const s = useStore(); const me = useMe();
  const days = nextDays(s, d, 5);
  const pick = (date && nextDays(s, d, 14).find((x) => x.date === date && x.first)) || nextDays(s, d, 14).find((x) => x.first);
  return (
    <article className="dcard">
      <a href={'#/dr/' + d.id} className="dcard-photo"><DocFace d={d} />{days[0].open && <span className="live-tag"><i /> {t('today')}</span>}</a>
      <div className="dcard-body">
        <a href={'#/dr/' + d.id}><h3>{L(d.name)}</h3></a>
        <div className="doc-spec">{t('spec.' + d.spec)}</div>
        <div className="muted small">{d.quals}</div>
        <div className="dcard-meta"><span><Icon n="medal" /> {t('expN', { n: d.exp })}</span><span><Icon n="translate" /> {(d.langs || []).map((x) => LANG_NAME[x]).join(', ')}</span></div>
        <div className="avail">{days.map((x) => <a key={x.date} href={x.first ? `#/book/${d.id}?d=${x.date}&s=${x.first.sess.id}` : undefined} className={`avail-d ${x.first ? 'ok' : ''}`}><span>{x.date === today() ? t('today') : fmtDate(x.date, me.lang, 'wd')}</span><b>{parseYmd(x.date).getDate()}</b><small>{!x.open ? '–' : x.left > 0 ? x.left : t('full')}</small></a>)}</div>
        <div className="dcard-foot">
          <div>{d.fee > 0 && <b className="price">{money(d.fee).replace('.00', '')}</b>}{pick && <div className="muted small">{dayLabel(pick.date, me.lang)}, {fmtTime(pick.first.sess.start, me.lang)}</div>}</div>
          <Btn kind="primary" icon="calendar-plus" disabled={!pick} onClick={() => go(`/book/${d.id}?d=${pick.date}&s=${pick.first.sess.id}`)}>{t('book')}</Btn>
        </div>
      </div>
    </article>
  );
}

export function Home() {
  const s = useStore(); const me = useMe(); useTick();
  const c = s.clinic; const solo = soloDoctor(s);
  const mine = myBookings(s, me.phone).filter((b) => b.date >= today() && ['booked', 'arrived', 'consulting', 'pharmacy'].includes(b.status)).sort((a, b) => (a.date + pad(a.token) < b.date + pad(b.token) ? -1 : 1));
  const live = [];
  s.doctors.forEach((d) => sessionsOn(d, today()).forEach((se) => { const x = sessionCtx(s, d.id, today(), se.id); if (!['ended', 'cancelled'].includes(x.st.status)) live.push(x); }));
  live.sort((a, b) => (a.current ? 0 : 1) - (b.current ? 0 : 1) || toMin(a.sess.start) - toMin(b.sess.start));
  const services = [['book', '/doctors', 'svc.book', 'svc.bookS'], ['medicine', '/medicine', 'svc.med', 'svc.medS'], ['lab', '/records', 'svc.lab', 'svc.labS'], ['pharmacy', '/live', 'svc.live', 'svc.liveS']];
  return (
    <div className="site">
      <Hero />
      <div className="finder-wrap">{solo ? <SoloPanel d={solo} /> : <SearchPanel />}</div>
      <div className="site-body">
        {mine.length > 0 && <section><h2 className="sec-t">{t('heroMine')}</h2><div className="grid-2">{mine.slice(0, 2).map((b) => <Tracker key={b.id} b={b} />)}</div></section>}
        {!solo && live.length > 0 && (
          <section>
            <div className="sec-head"><h2 className="sec-t">{t('todayLive')}</h2><a className="link" href="#/live">{t('liveBoard')}</a></div>
            <div className="hscroll wide">
              {live.map((x) => (
                <a key={x.doc.id + x.sess.id} className="nowcard" href={`#/book/${x.doc.id}?d=${today()}&s=${x.sess.id}`}>
                  <DocFace d={x.doc} className="sm" />
                  <div className="grow"><b>{L(x.doc.name)}</b><div className="muted small">{fmtTime(x.sess.start, me.lang)} – {fmtTime(x.sess.end, me.lang)}</div><SessionPill st={x.st} lang={me.lang} /></div>
                  <div className="nowcard-n"><span>{t('nowServing')}</span><b>{x.current ? pad(x.current.token) : '–'}</b><small>{t('leftN', { n: x.left })}</small></div>
                </a>
              ))}
            </div>
          </section>
        )}
        <section>
          <h2 className="sec-t">{t('svc.title')}</h2>
          <div className="svc-grid">{services.map(([k, to, a, b]) => <a key={k} className="svc" href={'#' + to}><Photo src={px(SERVICE[k], 640, 420)} alt=""><Icon n="first-aid" fill /></Photo><div><b>{t(a)}</b><span>{t(b)}</span></div></a>)}</div>
        </section>
        {!solo && <section>
          <div className="sec-head"><h2 className="sec-t">{t('ourDoctors')}</h2><a className="link" href="#/doctors">{t('seeAllDoctors')}</a></div>
          <div className="dgrid">{s.doctors.filter((d) => d.active).slice(0, 3).map((d) => <DoctorCard key={d.id} d={d} />)}</div>
        </section>}
        <section className="steps">
          <h2 className="sec-t">{t('how.title')}</h2>
          <ol>{['how.1', 'how.2', 'how.3', 'how.4'].map((k, i) => <li key={k}><b>{i + 1}</b><span>{t(k)}</span></li>)}</ol>
        </section>
        <section className="contact">
          <div className="grow"><h2 className="sec-t">{L(c.name)}</h2><p>{L(c.address)}</p><p className="muted small">{['know.1', 'know.2'].map((k) => t(k)).join(' ')}</p></div>
          <div className="contact-btns">
            <a className="btn primary" href={telLink(c.phone)}><Icon n="phone-call" fill /><span>{prettyPhone(c.phone)}</span></a>
            <a className="btn wa" href={waLink(c.whatsapp, t('waHello', { clinic: L(c.name) }))} target="_blank" rel="noreferrer"><Icon n="whatsapp-logo" fill /><span>WhatsApp</span></a>
            <a className="btn soft" href={c.mapUrl} target="_blank" rel="noreferrer"><Icon n="map-pin" fill /><span>{t('directions')}</span></a>
          </div>
        </section>
        <footer className="foot"><span>{t('photoNote')}</span><a className="link" href="#/login?staff=1">{t('staffLogin')}</a></footer>
        <MadeBy />
      </div>
    </div>
  );
}

export function Doctors({ q }) {
  const s = useStore(); const me = useMe(); useTick();
  const [f, setF] = useState({ q: q.q || '', spec: q.spec || '', date: q.date || '' });
  const [sort, setSort] = useState('soon'); const [only, setOnly] = useState('');
  let list = s.doctors.filter((d) => d.active && matches(d, f.q) && (!f.spec || d.spec === f.spec));
  const info = new Map(list.map((d) => [d.id, nextDays(s, d, 14)]));
  if (f.date) list = list.filter((d) => info.get(d.id).some((x) => x.date === f.date && x.first));
  if (only === 'today') list = list.filter((d) => info.get(d.id)[0].first);
  if (only === 'F') list = list.filter((d) => d.gender === 'F');
  if (['si', 'ta', 'en'].includes(only)) list = list.filter((d) => (d.langs || []).includes(only));
  const soon = (d) => { const i = info.get(d.id).findIndex((x) => x.first); return i < 0 ? 99 : i; };
  list = [...list].sort((a, b) => (sort === 'fee' ? a.fee - b.fee : sort === 'exp' ? b.exp - a.exp : soon(a) - soon(b)));
  return (
    <div className="site">
      <div className="finder-wrap flat"><SearchPanel init={f} onChange={setF} compact /></div>
      <div className="site-body">
        <div className="res-head"><div className="sec-head"><h1>{t('resultsN', { n: list.length })}</h1>
          <label className="sortby"><Icon n="sort-ascending" /><select value={sort} onChange={(e) => setSort(e.target.value)}><option value="soon">{t('sort.soon')}</option><option value="fee">{t('sort.fee')}</option><option value="exp">{t('sort.exp')}</option></select></label>
        </div>
        <Chips className="scroll" value={only} onChange={(v) => setOnly(only === v ? '' : v)} options={[{ v: 'today', l: t('flt.today'), icon: 'clock' }, { v: 'F', l: t('flt.female'), icon: 'gender-female' }, { v: 'si', l: 'සිංහල' }, { v: 'ta', l: 'தமிழ்' }, { v: 'en', l: 'English' }]} /></div>
        {list.length ? <div className="dgrid">{list.map((d) => <DoctorCard key={d.id} d={d} date={f.date} />)}</div> : <Empty icon="magnifying-glass" title={t('noDoctors')} text={t('noDoctorsHint')} />}
      </div>
    </div>
  );
}

export function DoctorPage({ id }) {
  const s = useStore(); const me = useMe(); useTick();
  const d = s.doctors.find((x) => x.id === id);
  if (!d) return <div className="page"><Empty icon="stethoscope" title={t('notFound')}><Btn kind="primary" onClick={() => go('/doctors')}>{t('ourDoctors')}</Btn></Empty></div>;
  const days = nextDays(s, d, 10).filter((x) => x.open);
  const wd = [1, 2, 3, 4, 5, 6, 0];
  return (
    <div className="site">
      <div className="site-body">
        <div className="back-row"><IconBtn icon="arrow-left" label={t('back')} onClick={() => go(soloDoctor(s) ? '/' : '/doctors')} /><span className="muted">{soloDoctor(s) ? t('tab.home') : t('ourDoctors')}</span></div>
        <section className="prof">
          <DocFace d={d} className="big" />
          <div className="prof-main">
            <h1>{L(d.name)}</h1>
            <div className="doc-spec">{t('spec.' + d.spec)}</div>
            <div className="muted">{d.quals}</div>
            <div className="prof-facts">
              <div><Icon n="medal" /><b>{t('expN', { n: d.exp })}</b><span>{t('experience')}</span></div>
              <div><Icon n="translate" /><b>{(d.langs || []).map((x) => LANG_NAME[x]).join(', ')}</b><span>{t('speaks')}</span></div>
              <div><Icon n="identification-card" /><b>{d.slmc}</b><span>{t('slmc')}</span></div>
              <div><Icon n="hand-coins" /><b>{d.fee > 0 ? money(d.fee).replace('.00', '') : t('noChargeS')}</b><span>{t('fee')}</span></div>
            </div>
          </div>
        </section>
        {d.bio && <section className="card"><h2>{t('about')}</h2><p>{L(d.bio)}</p></section>}
        <section className="card">
          <h2>{t('nextAvail')}</h2>
          {days.length === 0 && <p className="muted">{t('noSessions')}</p>}
          {days.slice(0, 6).map((x) => sessionsOn(d, x.date).map((se) => { const c = sessionCtx(s, d.id, x.date, se.id); if (!c.open) return null; return (
            <div key={x.date + se.id} className="slot">
              <div className="slot-d"><span>{x.date === today() ? t('today') : fmtDate(x.date, me.lang, 'wd')}</span><b>{parseYmd(x.date).getDate()}</b><span>{fmtDate(x.date, me.lang, 'mon')}</span></div>
              <div className="grow"><b>{fmtTime(se.start, me.lang)} – {fmtTime(se.end, me.lang)}</b><div className="meter"><i style={{ width: Math.min(100, (c.active.length / se.max) * 100) + '%' }} /></div><div className="muted small">{c.left > 0 ? t('sessLine', { no: c.nextToken, time: fmtTime(`${pad(Math.floor(c.estAt(c.waiting.length) / 60) % 24)}:${pad(c.estAt(c.waiting.length) % 60)}`, me.lang) }) : t('full')}</div>{x.date === today() && <SessionPill st={c.st} lang={me.lang} />}</div>
              <Btn kind="primary" size="sm" disabled={c.left <= 0} onClick={() => go(`/book/${d.id}?d=${x.date}&s=${se.id}`)}>{t('book')}</Btn>
            </div>
          ); }))}
        </section>
        <section className="card">
          <h2>{t('weekly')}</h2>
          <div className="week">{wd.map((k) => { const ss = d.sessions.filter((x) => x.days.includes(k)); return <div key={k} className={ss.length ? '' : 'off'}><b>{fmtDate(new Date(2023, 0, 1 + k), me.lang, 'wd')}</b>{ss.length ? ss.map((x) => <span key={x.id}>{fmtTime(x.start, me.lang)} – {fmtTime(x.end, me.lang)}</span>) : <span>–</span>}</div>; })}</div>
          <p className="muted small"><Icon n="door-open" /> {t('room')} {d.room}</p>
        </section>
      </div>
    </div>
  );
}

const ORDER_ICON = { new: 'hourglass-medium', ready: 'package', collected: 'seal-check', cancelled: 'x-circle' };
export const OrderBadge = ({ s }) => <span className={`badge os-${s}`}><Icon n={ORDER_ICON[s]} /> {t('os.' + s)}</span>;

// Patients book their medicine: repeat an old prescription, type a list, or attach a photo of the chit.
export function Medicine() {
  const s = useStore(); const me = useMe();
  const [items, setItems] = useState([]); const [name, setName] = useState(''); const [photo, setPhoto] = useState(''); const [note, setNote] = useState('');
  const [day, setDay] = useState(today()); const [time, setTime] = useState('17:00');
  if (!me.phone) return <div className="page"><h1>{t('med.title')}</h1><p className="muted">{t('med.signin')}</p><SignIn /></div>;
  const people = s.patients.filter((p) => p.phone === me.phone);
  const ids = new Set(people.map((p) => p.id));
  const past = s.consults.filter((c) => ids.has(c.patientId) && c.rx.length && c.rxMode !== 'draft').sort((a, b) => b.ts - a.ts).slice(0, 4);
  const orders = (s.orders || []).filter((o) => o.phone === me.phone);
  const hits = name.trim().length > 1 ? s.meds.filter((m) => `${m.name} ${m.strength}`.toLowerCase().includes(name.toLowerCase())).slice(0, 5) : [];
  const add = (it) => { setItems((x) => [...x, { k: Math.random(), qty: 10, ...it }]); setName(''); };
  const send = () => {
    if (!items.length && !photo) return toast(t('med.err'), 'err');
    createOrder({ phone: me.phone, name: people[0] ? people[0].name : me.phone, items: items.map(({ k, ...i }) => ({ ...i, qty: Number(i.qty) || 1 })), photo, note, pickDate: day, pickTime: time, lang: me.lang });
    setItems([]); setPhoto(''); setNote(''); toast(t('med.sent'));
  };
  return (
    <div className="page">
      <div className="med-hero"><Photo src={px(SERVICE.pharmacy, 900, 380)} alt=""><Icon n="pill" fill /></Photo><div><h1>{t('med.title')}</h1><p>{t('med.sub')}</p></div></div>
      {orders.length > 0 && <section><h2 className="sec-t">{t('med.mine')}</h2>{orders.slice(0, 4).map((o) => (
        <div key={o.id} className="card order">
          <div className="row gap-s"><b className="grow">{o.ref}</b><OrderBadge s={o.status} /></div>
          <div className="muted small">{o.items.map((i) => `${i.name} × ${i.qty}`).join(', ') || t('med.photoOnly')}</div>
          <div className="row gap-s wrap"><span className="pill"><Icon n="clock" /> {dayLabel(o.pickDate, me.lang)}, {fmtTime(o.pickTime, me.lang)}</span>{o.status === 'new' && <Btn size="sm" kind="ghost" icon="x" onClick={async () => { if (await ask({ title: t('med.cancelQ'), text: o.ref, ok: t('med.cancel'), danger: true })) setOrder(o.id, 'cancelled', { role: 'patient', who: o.name }); }}>{t('med.cancel')}</Btn>}</div>
          {o.status === 'ready' && <div className="banner ok"><Icon n="package" fill /><div>{t('med.readyMsg')}</div></div>}
        </div>
      ))}</section>}
      <div className="card form">
        <h2>{t('med.new')}</h2>
        {past.length > 0 && <div className="col gap-s"><span className="field-label">{t('med.repeat')}</span>{past.map((c) => <button type="button" key={c.id} className="repeat" onClick={() => { setItems((x) => [...x, ...c.rx.map((r) => ({ k: Math.random(), name: r.name, medId: r.medId, qty: r.qty }))]); toast(t('rxRepeated')); }}><Icon n="prescription" /><span className="grow"><b>{fmtDate(c.date, me.lang, 'full')}, {docName(s, c.doctorId, me.lang)}</b><small>{c.rx.map((r) => r.name).join(', ')}</small></span><Icon n="plus-circle" /></button>)}</div>}
        <Field label={t('med.add')}>
          <div className="search"><Icon n="pill" /><input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('med.addPh')} onKeyDown={(e) => { if (e.key === 'Enter' && name.trim()) add({ name: name.trim() }); }} />{name.trim() && <IconBtn icon="plus" label={t('add')} onClick={() => add({ name: name.trim() })} />}</div>
          {hits.length > 0 && <div className="medhits">{hits.map((m) => <button type="button" key={m.id} onClick={() => add({ name: `${m.name} ${m.strength}`, medId: m.id })}><Photo src={medImg(m)} className="thumb"><Icon n="pill" /></Photo><span className="grow"><b>{m.name}</b> {m.strength}<small>{t('form.' + m.form)}</small></span><Icon n="plus" /></button>)}</div>}
        </Field>
        {items.map((i) => <div key={i.k} className="disp-i"><Icon n="pill" /><b className="grow">{i.name}</b><input className="input qty" inputMode="numeric" value={i.qty} aria-label={t('qty')} onChange={(e) => setItems(items.map((x) => (x.k === i.k ? { ...x, qty: e.target.value } : x)))} /><IconBtn icon="trash" label={t('remove')} onClick={() => setItems(items.filter((x) => x.k !== i.k))} /></div>)}
        <div className="imgpick"><div className="imgpick-prev">{photo ? <img src={photo} alt="" /> : <Icon n="camera" />}</div><div className="grow"><b>{t('med.photo')}</b><div className="muted small">{t('med.photoHint')}</div><label className="btn soft sm mt-s"><Icon n="camera" /><span>{photo ? t('med.photoChange') : t('upload')}</span><input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; if (f) { try { setPhoto(await readImage(f, 900)); } catch { toast(t('err.image'), 'err'); } } e.target.value = ''; }} /></label></div></div>
        <Field label={t('med.when')}><Chips value={day} onChange={setDay} options={[0, 1, 2].map((n) => ({ v: addDays(today(), n), l: dayLabel(addDays(today(), n), me.lang) }))} /><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></Field>
        <Field label={t('med.note')}><Area value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('med.notePh')} /></Field>
        <Btn kind="primary" block icon="paper-plane-tilt" fillIcon onClick={send}>{t('med.send')}</Btn>
        <p className="muted small">{t('med.payNote')}</p>
      </div>
    </div>
  );
}
