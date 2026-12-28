// Owner / admin: overview, doctors and sessions, staff, clinic details, messages, QR codes, data.
import React, { useState } from 'react';
import { useStore, useMe, update, resetDemo, replaceState, getState, daySummary, medFlag, sessionsOn } from '../store.js';
import { t, L, WA_DEFAULT } from '../i18n.js';
import { Icon, Btn, IconBtn, Sheet, Field, Input, Select, Area, Seg, Chips, Empty, Stat, toast, ask, go, Avatar, DocFace } from '../ui.jsx';
import { today, addDays, fmtDate, fmtTime, money, uid, downloadFile, ymd } from '../utils.js';
import { SPECS } from '../seed.js';
import { Shell } from '../App.jsx';
import { DaySummary, LogList, QrCards } from './Reception.jsx';
import { SupportCard } from '../vendor.jsx';
import { TemplateSetup, ImgPick } from './Doctor.jsx';

const LANGS = [['si', 'සිංහල'], ['en', 'English'], ['ta', 'தமிழ்']];

export function Reports({ doctorId }) {
  const s = useStore(); const me = useMe();
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), i - 6));
  const mine = (b) => !doctorId || b.doctorId === doctorId;
  const per = days.map((d) => ({ d, n: s.bookings.filter((b) => b.date === d && mine(b) && ['done', 'pharmacy'].includes(b.status)).length, inc: daySummary(s, d).income }));
  const max = Math.max(1, ...per.map((x) => x.n));
  const recent = s.bookings.filter((b) => mine(b) && b.date >= addDays(today(), -30) && b.status !== 'cancelled');
  const src = ['online', 'walkin', 'phone', 'whatsapp'].map((k) => ({ k, n: recent.filter((b) => b.source === k).length }));
  const srcMax = Math.max(1, ...src.map((x) => x.n));
  const tops = {};
  s.dispenses.filter((x) => x.status === 'done').forEach((x) => x.items.forEach((i) => { tops[i.name] = (tops[i.name] || 0) + Number(i.qty); }));
  const top = Object.entries(tops).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const td = s.bookings.filter((b) => b.date === today() && mine(b));
  const waits = td.filter((b) => b.checkedInAt && b.startedAt).map((b) => (b.startedAt - b.checkedInAt) / 60000);
  const cons = td.filter((b) => b.startedAt && b.endedAt).map((b) => (b.endedAt - b.startedAt) / 60000);
  const avg = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
  const past30 = s.bookings.filter((b) => mine(b) && b.date < today() && b.date >= addDays(today(), -30));
  const nsRate = past30.length ? Math.round((past30.filter((b) => b.status === 'noshow').length / past30.length) * 100) : 0;
  return (
    <>
      <h2>{t('today')}</h2>
      <DaySummary date={today()} />
      <div className="stats"><Stat n={t('mins', { n: avg(waits) })} label={t('rep.avgWait')} icon="hourglass-medium" tone="wide" /><Stat n={t('mins', { n: avg(cons) })} label={t('rep.avgConsult')} icon="timer" tone="wide" /></div>
      <div className="card">
        <h2>{t('rep.week')}</h2>
        <div className="bars" role="img" aria-label={t('rep.week')}>
          {per.map((x) => <div key={x.d} className="barcol"><b>{x.n}</b><i style={{ height: Math.max(4, (x.n / max) * 100) + '%' }} className={x.d === today() ? 'now' : ''} /><span>{fmtDate(x.d, me.lang, 'wd')}</span></div>)}
        </div>
      </div>
      <div className="card">
        <h2>{t('rep.sources')}</h2>
        <div className="hbars">{src.map((x) => <div key={x.k} className="hbar"><span>{t('src.' + x.k)}</span><div><i style={{ width: (x.n / srcMax) * 100 + '%' }} /></div><b>{x.n}</b></div>)}</div>
        <p className="muted small">{t('rep.noshow', { n: nsRate })}</p>
      </div>
      <div className="card">
        <h2>{t('rep.topMeds')}</h2>
        {top.length ? <div className="list">{top.map(([n, q]) => <div key={n} className="li"><Icon n="pill" /><div className="grow">{n}</div><b>{q}</b></div>)}</div> : <div className="muted">{t('noSales')}</div>}
      </div>
    </>
  );
}

function Overview() {
  const s = useStore();
  const alerts = s.meds.filter((m) => medFlag(m) !== 'ok').length;
  const links = [['/reception', 'headset', 'role.reception', 'roleDesc.reception'], ['/doctor', 'stethoscope', 'role.doctor', 'roleDesc.doctor'], ['/pharmacy', 'pill', 'role.pharmacy', 'roleDesc.pharmacy'], ['/live', 'monitor', 'liveBoard', 'qr.liveS'], ['/', 'device-mobile', 'patientApp', 'qr.patientS']];
  return (
    <>
      <h1>{L(s.clinic.name)}</h1>
      <DaySummary date={today()} />
      {alerts > 0 && <a className="banner warn" href="#/pharmacy/stock"><Icon n="warning" fill /><div>{t('stockAlerts', { n: alerts })}</div><Icon n="caret-right" /></a>}
      <h2>{t('portals')}</h2>
      <div className="col gap-s">{links.map(([to, ic, a, b]) => <a key={to} className="rolecard" href={'#' + to}><span className="role-ic"><Icon n={ic} fill /></span><span className="grow"><b>{t(a)}</b><small>{t(b)}</small></span><Icon n="caret-right" /></a>)}</div>
    </>
  );
}

function DoctorSheet({ id, onClose }) {
  const s = useStore();
  const d0 = s.doctors.find((d) => d.id === id);
  const [f, setF] = useState(() => (d0 ? JSON.parse(JSON.stringify(d0)) : { id: uid('d'), name: { en: 'Dr. ', si: 'වෛද්‍ය ', ta: 'வைத்தியர் ' }, spec: 'gp', photo: '', gender: 'M', exp: 5, langs: ['si', 'en'], bio: { en: '', si: '', ta: '' }, quals: 'MBBS', slmc: '', fee: 1500, avgMin: 6, room: '1', active: true, signature: '', stamp: '', sessions: [{ id: uid('s'), days: [1, 2, 3, 4, 5, 6], start: '16:30', end: '20:00', max: 30 }], leave: [] }));
  const [leave, setLeave] = useState('');
  const me = useMe();
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const setS = (i, p) => setF((o) => ({ ...o, sessions: o.sessions.map((x, j) => (j === i ? { ...x, ...p } : x)) }));
  const wd = Array.from({ length: 7 }, (_, i) => fmtDate(new Date(2023, 0, 1 + i), me.lang, 'wd'));
  const save = () => {
    if (f.name.en.trim().length < 4) return toast(t('err.name'), 'err');
    const clean = { ...f, fee: Number(f.fee) || 0, avgMin: Math.max(1, Number(f.avgMin) || 5), name: { en: f.name.en, si: f.name.si.trim().length > 6 ? f.name.si : f.name.en, ta: f.name.ta.trim().length > 9 ? f.name.ta : f.name.en }, sessions: f.sessions.map((x) => ({ ...x, max: Math.max(1, Number(x.max) || 20) })) };
    update((d) => { const i = d.doctors.findIndex((x) => x.id === f.id); if (i >= 0) d.doctors[i] = clean; else d.doctors.push(clean); });
    toast(t('saved')); onClose();
  };
  return (
    <Sheet full title={d0 ? L(d0.name) : t('adm.addDoctor')} onClose={onClose} footer={<Btn kind="primary" block icon="check" onClick={save}>{t('save')}</Btn>}>
      <div className="form">
        <ImgPick label={t('adm.photo')} hint={t('adm.photoHint')} value={f.photo} size={480} onChange={(v) => set('photo', v)} />
        {LANGS.map(([l, n]) => <Field key={l} label={`${t('adm.docName')} (${n})`}><Input value={f.name[l]} onChange={(e) => set('name', { ...f.name, [l]: e.target.value })} /></Field>)}
        <div className="row gap-s"><Field className="grow" label={t('adm.spec')}><Select value={f.spec} onChange={(e) => set('spec', e.target.value)}>{SPECS.map((x) => <option key={x} value={x}>{t('spec.' + x)}</option>)}</Select></Field><Field className="w-age" label={t('room')}><Input value={f.room} onChange={(e) => set('room', e.target.value)} /></Field></div>
        <div className="row gap-s"><Field className="grow" label={t('quals')}><Input value={f.quals} onChange={(e) => set('quals', e.target.value)} /></Field><Field className="w-lbl" label={t('slmc')}><Input value={f.slmc} onChange={(e) => set('slmc', e.target.value)} /></Field></div>
        <div className="row gap-s"><Field className="grow" label={t('adm.fee')}><Input inputMode="numeric" value={f.fee} onChange={(e) => set('fee', e.target.value)} /></Field><Field className="grow" label={t('adm.avgMin')} hint={t('adm.avgHint')}><Input inputMode="numeric" value={f.avgMin} onChange={(e) => set('avgMin', e.target.value)} /></Field></div>
        <div className="row gap-s"><Field className="w-lbl" label={t('adm.exp')}><Input inputMode="numeric" value={f.exp ?? ''} onChange={(e) => set('exp', Number(e.target.value.replace(/\D/g, '')) || 0)} /></Field><Field className="grow" label={t('gender')}><Seg value={f.gender} onChange={(v) => set('gender', v)} options={[{ v: 'M', l: t('male') }, { v: 'F', l: t('female') }]} /></Field></div>
        <Field label={t('speaks')}><div className="chips">{LANGS.map(([l, n]) => <button type="button" key={l} className={`chip ${(f.langs || []).includes(l) ? 'on' : ''}`} onClick={() => set('langs', (f.langs || []).includes(l) ? f.langs.filter((x) => x !== l) : [...(f.langs || []), l])}>{n}</button>)}</div></Field>
        {LANGS.map(([l, n]) => <Field key={'b' + l} label={`${t('about')} (${n})`}><Area value={(f.bio || {})[l] || ''} onChange={(e) => set('bio', { ...(f.bio || {}), [l]: e.target.value })} /></Field>)}
        <label className="check"><input type="checkbox" checked={f.active} onChange={(e) => set('active', e.target.checked)} /><span>{t('adm.active')}</span></label>
        <h3>{t('adm.sessions')}</h3>
        {f.sessions.map((x, i) => (
          <div key={x.id} className="card inset">
            <div className="days">{wd.map((n, k) => <button type="button" key={k} className={x.days.includes(k) ? 'on' : ''} onClick={() => setS(i, { days: x.days.includes(k) ? x.days.filter((y) => y !== k) : [...x.days, k].sort() })}>{n}</button>)}</div>
            <div className="row gap-s"><Field className="grow" label={t('adm.from')}><Input type="time" value={x.start} onChange={(e) => setS(i, { start: e.target.value })} /></Field><Field className="grow" label={t('adm.to')}><Input type="time" value={x.end} onChange={(e) => setS(i, { end: e.target.value })} /></Field><Field className="w-age" label={t('adm.max')}><Input inputMode="numeric" value={x.max} onChange={(e) => setS(i, { max: e.target.value })} /></Field><IconBtn icon="trash" label={t('remove')} onClick={() => set('sessions', f.sessions.filter((_, j) => j !== i))} /></div>
          </div>
        ))}
        <Btn kind="soft" icon="plus" onClick={() => set('sessions', [...f.sessions, { id: uid('s'), days: [1, 2, 3, 4, 5], start: '06:30', end: '08:30', max: 20 }])}>{t('adm.addSession')}</Btn>
        <h3>{t('adm.leave')}</h3>
        <div className="row gap-s"><Input className="grow" type="date" min={today()} value={leave} onChange={(e) => setLeave(e.target.value)} /><Btn kind="soft" icon="plus" onClick={() => { if (leave && !f.leave.includes(leave)) { set('leave', [...(f.leave || []), leave].sort()); setLeave(''); } }}>{t('add')}</Btn></div>
        <div className="chips">{(f.leave || []).filter((x) => x >= today()).map((x) => <button type="button" key={x} className="chip on" onClick={() => set('leave', f.leave.filter((y) => y !== x))}>{fmtDate(x, me.lang, 'short')} <Icon n="x" /></button>)}</div>
      </div>
    </Sheet>
  );
}

function Doctors() {
  const s = useStore(); const me = useMe();
  const [open, setOpen] = useState(null);
  return (
    <>
      <div className="row"><h1 className="grow">{t('adm.doctors')}</h1><Btn kind="primary" icon="plus" onClick={() => setOpen('new')}>{t('add')}</Btn></div>
      <div className="col gap-s">
        {s.doctors.map((d) => (
          <button type="button" key={d.id} className="card doc tap" onClick={() => setOpen(d.id)}>
            <div className="row gap"><DocFace d={d} className="sm" /><div className="grow ta-l"><h3>{L(d.name)}</h3><div className="doc-spec">{t('spec.' + d.spec)}</div><div className="muted small">{d.sessions.map((x) => `${fmtTime(x.start, me.lang)} – ${fmtTime(x.end, me.lang)}`).join(', ')}</div></div>{!d.active && <span className="pill danger">{t('adm.inactive')}</span>}<Icon n="pencil-simple" /></div>
          </button>
        ))}
      </div>
      {open && <DoctorSheet id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

function Staff() {
  const s = useStore();
  const [ed, setEd] = useState(null);
  const save = () => {
    if (!ed.name.trim() || String(ed.pin).length < 4) return toast(t('err.staff'), 'err');
    update((d) => { const i = d.staff.findIndex((x) => x.id === ed.id); if (i >= 0) d.staff[i] = ed; else d.staff.push(ed); });
    toast(t('saved')); setEd(null);
  };
  return (
    <>
      <div className="row"><h1 className="grow">{t('adm.staff')}</h1><Btn kind="primary" icon="plus" onClick={() => setEd({ id: uid('u'), role: 'reception', name: '', pin: '', doctorId: '' })}>{t('add')}</Btn></div>
      <div className="list card flush">{s.staff.map((u) => <button type="button" key={u.id} className="li" onClick={() => setEd({ ...u })}><Avatar name={u.name} /><div className="grow"><b>{u.name}</b><div className="muted small">{t('role.' + u.role)}</div></div><span className="pill">PIN {u.pin}</span><Icon n="pencil-simple" /></button>)}</div>
      <div className="card">
        <label className="check"><input type="checkbox" checked={!s.demo} onChange={(e) => update((d) => { d.demo = !e.target.checked; })} /><span><b>{t('adm.pinOn')}</b><br /><span className="muted small">{t('adm.pinOnHint')}</span></span></label>
      </div>
      {ed && (
        <Sheet title={ed.name || t('adm.addStaff')} onClose={() => setEd(null)} footer={<><Btn kind="ghost" icon="trash" onClick={() => { if (s.staff.filter((x) => x.role === 'admin' && x.id !== ed.id).length === 0 && ed.role === 'admin') return toast(t('err.lastAdmin'), 'err'); update((d) => { d.staff = d.staff.filter((x) => x.id !== ed.id); }); setEd(null); }}>{t('remove')}</Btn><Btn kind="primary" icon="check" onClick={save}>{t('save')}</Btn></>}>
          <div className="form">
            <Field label={t('fullName')}><Input value={ed.name} onChange={(e) => setEd({ ...ed, name: e.target.value })} /></Field>
            <Field label={t('adm.role')}><Select value={ed.role} onChange={(e) => setEd({ ...ed, role: e.target.value })}>{['reception', 'doctor', 'pharmacy', 'admin'].map((r) => <option key={r} value={r}>{t('role.' + r)}</option>)}</Select></Field>
            {ed.role === 'doctor' && <Field label={t('doctor')}><Select value={ed.doctorId || ''} onChange={(e) => setEd({ ...ed, doctorId: e.target.value })}><option value="">-</option>{s.doctors.map((d) => <option key={d.id} value={d.id}>{L(d.name)}</option>)}</Select></Field>}
            <Field label="PIN" hint={t('adm.pinHint')}><Input inputMode="numeric" value={ed.pin} onChange={(e) => setEd({ ...ed, pin: e.target.value.replace(/\D/g, '').slice(0, 6) })} /></Field>
          </div>
        </Sheet>
      )}
    </>
  );
}

function Clinic() {
  const s = useStore();
  const c = s.clinic;
  const set = (fn) => update((d) => { fn(d.clinic); });
  return (
    <>
      <h1>{t('adm.clinic')}</h1>
      <div className="card form">
        <ImgPick label={t('tpl.logo')} hint={t('tpl.logoHint')} value={c.logo} onChange={(v) => set((x) => { x.logo = v; })} />
        {LANGS.map(([l, n]) => <Field key={l} label={`${t('adm.clinicName')} (${n})`}><Input value={c.name[l]} onChange={(e) => set((x) => { x.name[l] = e.target.value; })} /></Field>)}
        {LANGS.map(([l, n]) => <Field key={l} label={`${t('adm.address')} (${n})`}><Input value={c.address[l]} onChange={(e) => set((x) => { x.address[l] = e.target.value; })} /></Field>)}
        <div className="row gap-s"><Field className="grow" label={t('phone')}><Input inputMode="tel" value={c.phone} onChange={(e) => set((x) => { x.phone = e.target.value; })} /></Field><Field className="grow" label={t('waNumber')}><Input inputMode="tel" value={c.whatsapp} onChange={(e) => set((x) => { x.whatsapp = e.target.value; })} /></Field></div>
        <Field label={t('adm.map')}><Input value={c.mapUrl} onChange={(e) => set((x) => { x.mapUrl = e.target.value; })} /></Field>
        <Field label={t('adm.regNo')}><Input value={c.regNo} onChange={(e) => set((x) => { x.regNo = e.target.value; })} /></Field>
      </div>
      <div className="card form">
        <h2>{t('adm.slides')}</h2>
        <p className="muted small">{t('adm.slidesHint')}</p>
        {[0, 1, 2, 3].map((i) => <ImgPick key={i} label={t('adm.slide', { n: i + 1 })} hint="" size={1280} value={(c.slides || [])[i] || ''} onChange={(v) => set((x) => { x.slides = [...(x.slides || [])]; x.slides[i] = v; })} />)}
        <Field label={t('adm.heroVideo')} hint={t('adm.heroVideoHint')}><Input value={c.heroVideo || ''} placeholder="https://.../clinic.mp4" onChange={(e) => set((x) => { x.heroVideo = e.target.value.trim(); })} /></Field>
      </div>
    </>
  );
}

function Messages() {
  const s = useStore();
  const [ty, setTy] = useState('confirm');
  const val = (l) => (s.wa && s.wa[ty] && s.wa[ty][l]) || WA_DEFAULT[ty][l];
  const put = (l, v) => update((d) => { d.wa = d.wa || {}; d.wa[ty] = { ...WA_DEFAULT[ty], ...(d.wa[ty] || {}), [l]: v }; });
  return (
    <>
      <p className="muted">{t('adm.waHint')}</p>
      <Chips className="scroll" value={ty} onChange={setTy} options={['confirm', 'reminder', 'turn', 'delay', 'cancel'].map((v) => ({ v, l: t('wa.' + v) }))} />
      <div className="card form">
        {LANGS.map(([l, n]) => <Field key={l} label={n}><Area rows={4} value={val(l)} onChange={(e) => put(l, e.target.value)} /></Field>)}
        <div className="muted small">{t('adm.waVars')}: {'{name} {token} {doctor} {date} {time} {ahead} {now} {eta} {clinic} {phone} {link}'}</div>
        <Btn kind="ghost" icon="arrow-u-up-left" onClick={() => update((d) => { if (d.wa) delete d.wa[ty]; })}>{t('adm.resetMsg')}</Btn>
      </div>
    </>
  );
}

function Data() {
  const s = useStore();
  const imp = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const fr = new FileReader();
    fr.onload = () => { try { const d = JSON.parse(fr.result); if (!d.doctors || !d.bookings) throw new Error('x'); replaceState({ ...d, v: 3, demo: false }); toast(t('adm.imported')); } catch { toast(t('err.import'), 'err'); } };
    fr.readAsText(f); e.target.value = '';
  };
  return (
    <div className="col gap-s">
      <div className="card">
        <h3>{t('adm.backup')}</h3><p className="muted small">{t('adm.backupHint')}</p>
        <div className="row gap-s wrap"><Btn kind="soft" icon="download-simple" onClick={() => downloadFile(`suwaya-backup-${today()}.json`, JSON.stringify(getState(), null, 1), 'application/json')}>{t('adm.export')}</Btn><label className="btn soft"><Icon n="upload-simple" /><span>{t('adm.import')}</span><input type="file" accept="application/json" hidden onChange={imp} /></label></div>
      </div>
      <div className="card">
        <h3>{t('adm.demo')}</h3><p className="muted small">{t('adm.demoHint')}</p>
        <div className="row gap-s wrap">
          <Btn kind="soft" icon="arrows-clockwise" onClick={async () => { if (await ask({ title: t('adm.resetQ'), text: t('adm.resetText'), ok: t('adm.reset') })) { resetDemo(); toast(t('adm.resetDone')); } }}>{t('adm.reset')}</Btn>
          <Btn kind="danger-soft" icon="rocket-launch" onClick={async () => { if (await ask({ title: t('adm.goLiveQ'), text: t('adm.goLiveText'), ok: t('adm.goLive'), danger: true })) { update((d) => { Object.assign(d, { demo: false, patients: [], bookings: [], consults: [], dispenses: [], accounts: {}, sessionState: {}, closedDays: {}, notifs: [], log: [], orders: [] }); }); toast(t('adm.goLiveDone')); } }}>{t('adm.goLive')}</Btn>
        </div>
        <p className="muted small">{s.demo ? t('adm.demoOn') : t('adm.demoOff')}</p>
      </div>
    </div>
  );
}

function Tools() {
  const s = useStore();
  const [sec, setSec] = useState('msg');
  const [doc, setDoc] = useState(s.doctors[0].id);
  return (
    <>
      <h1>{t('tab.tools')}</h1>
      <Chips className="scroll" value={sec} onChange={setSec} options={[{ v: 'msg', l: t('adm.messages'), icon: 'whatsapp-logo' }, { v: 'tpl', l: t('tab.template'), icon: 'signature' }, { v: 'qr', l: 'QR', icon: 'qr-code' }, { v: 'rep', l: t('tab.reports'), icon: 'chart-bar' }, { v: 'log', l: t('log'), icon: 'clock-clockwise' }, { v: 'data', l: t('adm.data'), icon: 'database' }, { v: 'help', l: t('by.support'), icon: 'headset' }]} />
      {sec === 'msg' && <Messages />}
      {sec === 'tpl' && <><Chips className="scroll" value={doc} onChange={setDoc} options={s.doctors.map((d) => ({ v: d.id, l: L(d.name) }))} /><TemplateSetup key={doc} doctorId={doc} /></>}
      {sec === 'qr' && <QrCards />}
      {sec === 'rep' && <Reports />}
      {sec === 'log' && <LogList limit={200} />}
      {sec === 'data' && <Data />}
      {sec === 'help' && <SupportCard />}
    </>
  );
}

export function Admin({ tab = 'home' }) {
  const tabs = [
    { id: 'home', to: '/admin/home', icon: 'squares-four', label: t('tab.overview') },
    { id: 'doctors', to: '/admin/doctors', icon: 'stethoscope', label: t('adm.doctors') },
    { id: 'staff', to: '/admin/staff', icon: 'users-three', label: t('adm.staff') },
    { id: 'clinic', to: '/admin/clinic', icon: 'hospital', label: t('adm.clinic') },
    { id: 'tools', to: '/admin/tools', icon: 'gear', label: t('tab.tools') },
  ];
  return (
    <Shell staff tabs={tabs} active={tab} sub={t('role.admin')}>
      <div className="page">
        {tab === 'home' && <Overview />}
        {tab === 'doctors' && <Doctors />}
        {tab === 'staff' && <Staff />}
        {tab === 'clinic' && <Clinic />}
        {tab === 'tools' && <Tools />}
      </div>
    </Shell>
  );
}
