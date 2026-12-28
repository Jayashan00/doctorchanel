// Doctor: today's queue, consultation with prescription builder, tests, referrals, print templates.
import React, { useMemo, useState } from 'react';
import { useStore, useMe, update, getState, setStatus, finishConsult, saveConsultDraft, patientHistory, medStock, medFlag, docName } from '../store.js';
import { t, L } from '../i18n.js';
import { Icon, Btn, IconBtn, Field, Input, Select, Area, Seg, Chips, Empty, toast, ask, go, Avatar, Photo } from '../ui.jsx';
import { medImg } from '../photos.js';
import { today, addDays, fmtDate, fmtTs, money, pad, readImage, uid, ymd } from '../utils.js';
import { TESTS, REFER_TO, UNIT, PER_DAY } from '../seed.js';
import { Shell } from '../App.jsx';
import { ageText } from './Patient.jsx';
import { QueueBoard, PatientsTab, usePick } from './Reception.jsx';
import { Inventory } from './Pharmacy.jsx';
import { Reports } from './Admin.jsx';
import { openDoc, DocPaper } from './Print.jsx';

const FREQS = ['od', 'bd', 'tds', 'qid', 'mane', 'nocte', 'sos'];
const QUICK = ['fever', 'cough', 'cold', 'pain', 'head', 'gastric', 'wheeze', 'loose', 'bp', 'sugar', 'wound'];
const calcQty = (r, med) => (med && ['syr', 'inh', 'crm'].includes(med.form) ? 1 : r.freq === 'sos' ? Math.max(1, Math.ceil(Number(r.dose) * Number(r.days))) : Math.ceil(Number(r.dose || 0) * PER_DAY[r.freq] * Number(r.days || 0)));

function Stepper({ value, onChange, step = 1, min = 0.5, label }) {
  return (
    <div className="stepper" aria-label={label}>
      <button type="button" onClick={() => onChange(Math.max(min, Math.round((Number(value) - step) * 10) / 10))} aria-label="-"><Icon n="minus" /></button>
      <input value={value} inputMode="decimal" onChange={(e) => onChange(e.target.value)} aria-label={label} />
      <button type="button" onClick={() => onChange(Math.round((Number(value || 0) + step) * 10) / 10)} aria-label="+"><Icon n="plus" /></button>
    </div>
  );
}

function RxBuilder({ rx, setRx, allergies }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const hits = q.trim().length >= 1 ? s.meds.filter((m) => `${m.name} ${m.strength} ${m.cat}`.toLowerCase().includes(q.toLowerCase())).slice(0, 7) : [];
  const add = (m) => {
    const r = { id: uid('r'), medId: m ? m.id : null, name: m ? `${m.name} ${m.strength}` : q.trim(), unit: m ? UNIT[m.form] || 'tab' : 'tab', dose: m && m.form === 'syr' ? 5 : 1, freq: 'bd', days: 3, meal: 'after', note: '' };
    r.qty = calcQty(r, m);
    setRx([...rx, r]); setQ('');
  };
  const patch = (id, p) => setRx(rx.map((r) => { if (r.id !== id) return r; const n = { ...r, ...p }; if (!('qty' in p)) n.qty = calcQty(n, s.meds.find((m) => m.id === n.medId)); return n; }));
  return (
    <div className="rxb">
      <div className="search"><Icon n="magnifying-glass" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchMed')} aria-label={t('searchMed')} /></div>
      {q.trim() && (
        <div className="medhits">
          {hits.map((m) => { const st = medStock(m); const fl = medFlag(m); return (
            <button type="button" key={m.id} onClick={() => add(m)}><Photo src={medImg(m)} className="thumb"><Icon n="pill" /></Photo><span className="grow"><b>{m.name}</b> {m.strength}<small>{t('form.' + m.form)}{m.cat ? `, ${m.cat}` : ''}</small></span><span className={`pill ${fl === 'out' ? 'danger' : fl === 'low' ? 'warn' : 'ok'}`}>{fl === 'out' ? t('inv.out') : t('inStock', { n: st })}</span></button>
          ); })}
          <button type="button" onClick={() => add(null)}><Icon n="pencil-simple" /><span className="grow">{t('addWritten', { name: q.trim() })}</span></button>
        </div>
      )}
      {rx.length === 0 && !q && <div className="muted small pad-s">{t('rxEmpty')}</div>}
      {rx.map((r, i) => {
        const m = s.meds.find((x) => x.id === r.medId); const st = m ? medStock(m) : null;
        const clash = allergies && allergies.split(/[,;]/).some((a) => a.trim() && r.name.toLowerCase().includes(a.trim().toLowerCase().slice(0, 5)));
        return (
          <div key={r.id} className="rxitem">
            <div className="row gap-s"><span className="rx-i">{i + 1}</span><b className="grow">{r.name}</b>{st != null && <span className={`pill ${st < r.qty ? 'danger' : 'ok'}`}>{st < r.qty ? t('shortBy', { n: st }) : t('inStock', { n: st })}</span>}<IconBtn icon="trash" label={t('remove')} onClick={() => setRx(rx.filter((x) => x.id !== r.id))} /></div>
            {clash && <div className="banner danger sm"><Icon n="warning" fill /> {t('allergyClash', { a: allergies })}</div>}
            <div className="rx-grid">
              <label><span>{t('dose')} ({t('unit.' + r.unit)})</span><Stepper value={r.dose} step={r.unit === 'ml' ? 2.5 : 0.5} onChange={(v) => patch(r.id, { dose: v })} label={t('dose')} /></label>
              <label><span>{t('days')}</span><Stepper value={r.days} min={1} onChange={(v) => patch(r.id, { days: v })} label={t('days')} /></label>
              <label><span>{t('qty')}</span><input className="input sm" inputMode="numeric" value={r.qty} onChange={(e) => patch(r.id, { qty: e.target.value })} /></label>
            </div>
            <Chips className="scroll tight" value={r.freq} onChange={(v) => patch(r.id, { freq: v })} options={FREQS.map((f) => ({ v: f, l: t('freq.' + f) }))} />
            <div className="row gap-s">
              <Seg className="grow" value={r.meal} onChange={(v) => patch(r.id, { meal: v })} options={[{ v: 'before', l: t('meal.before') }, { v: 'after', l: t('meal.after') }, { v: '', l: t('meal.any') }]} />
            </div>
            <Input className="sm" value={r.note} onChange={(e) => patch(r.id, { note: e.target.value })} placeholder={t('ph.rxNote')} />
          </div>
        );
      })}
    </div>
  );
}

function Consult({ bookingId }) {
  const s = useStore(); const me = useMe();
  const b = s.bookings.find((x) => x.id === bookingId);
  const p = b && s.patients.find((x) => x.id === b.patientId);
  const ex = s.consults.find((x) => x.bookingId === bookingId);
  const [c, setC] = useState(() => ({ vitals: {}, complaint: (b && b.note) || '', diagnosis: '', advice: '', rx: [], tests: [], referral: null, cert: null, nextVisit: '', charge: { pct: 0, amount: '' }, ...(ex ? JSON.parse(JSON.stringify(ex)) : {}), allergies: (p && p.allergies) || '' }));
  const [moreTests, setMoreTests] = useState(false); const [custom, setCustom] = useState('');
  const [showVit, setShowVit] = useState(() => !!(ex && Object.values(ex.vitals || {}).some(Boolean))); const [showNotes, setShowNotes] = useState(() => !!(ex && (ex.diagnosis || ex.advice)));
  if (!b || !p) return <div className="page"><Empty icon="clipboard-text" title={t('notFound')}><Btn kind="primary" onClick={() => go('/doctor/today')}>{t('back')}</Btn></Empty></div>;
  const set = (k, v) => setC((o) => ({ ...o, [k]: v }));
  const vit = (k, v) => setC((o) => ({ ...o, vitals: { ...o.vitals, [k]: v } }));
  const hist = patientHistory(s, p.id).filter((x) => x.bookingId !== bookingId && x.rxMode !== 'draft');
  const last = hist.find((h) => Object.values(h.vitals || {}).some(Boolean));
  const data = () => ({ vitals: c.vitals, complaint: c.complaint, diagnosis: c.diagnosis, advice: c.advice, rx: c.rx.map((r) => ({ ...r, dose: Number(r.dose) || 1, days: Number(r.days) || 1, qty: Number(r.qty) || 0 })), charge: c.charge, tests: c.tests, referral: c.referral && (c.referral.to || c.referral.reason) ? c.referral : null, cert: c.cert && c.cert.days ? c.cert : null, nextVisit: c.nextVisit, allergies: c.allergies });
  const print = (type) => {
    const d = data(); delete d.allergies;
    saveConsultDraft(bookingId, d);
    update((dd) => { const pp = dd.patients.find((x) => x.id === p.id); if (pp) pp.allergies = c.allergies; });
    const saved = getState().consults.find((x) => x.bookingId === bookingId);
    openDoc({ type, consultId: saved.id });
  };
  const finish = async (mode) => {
    if (mode === 'pharmacy' && c.rx.length === 0) return toast(t('err.noRx'), 'err');
    finishConsult(bookingId, data(), mode);
    toast(mode === 'none' ? t('consultDone') : mode === 'pharmacy' ? t('sentPharmacy') : t('chitGiven'));
    go('/doctor/today');
  };
  const toggleTest = (x) => set('tests', c.tests.includes(x) ? c.tests.filter((y) => y !== x) : [...c.tests, x]);
  const testList = moreTests ? TESTS : TESTS.slice(0, 10);
  const done = ['pharmacy', 'done'].includes(b.status);
  return (
    <div className="page consult">
      <div className="pt-head">
        <IconBtn icon="arrow-left" label={t('back')} onClick={() => go('/doctor/today')} />
        <span className="tok lg">{pad(b.token)}</span>
        <div className="grow"><b>{p.name}</b><div className="muted small">{p.dob ? ageText(p.dob) : ''}{p.gender ? `, ${t(p.gender === 'M' ? 'male' : 'female')}` : ''}{hist.length ? `, ${t('visitsN', { n: hist.length })}` : `, ${t('firstVisit')}`}</div></div>
      </div>
      {done && <div className="banner"><Icon n="info" fill /> <div>{t('consultClosed')}</div></div>}
      <div className={`card allergy-card ${c.allergies ? 'has' : ''}`}>
        <Field label={<><Icon n="warning" fill /> {t('allergies')}</>}><Input value={c.allergies} onChange={(e) => set('allergies', e.target.value)} placeholder={t('ph.allergies')} /></Field>
      </div>

      {hist.length > 0 && (
        <details className="card hist">
          <summary><Icon n="clock-clockwise" /> {t('pastVisits')} ({hist.length})</summary>
          {hist.slice(0, 6).map((h) => (
            <div key={h.id} className="hist-i">
              <div className="row gap-s"><b className="grow">{fmtDate(h.date, me.lang, 'full')}</b>{h.rx.length > 0 && <Btn size="sm" kind="soft" icon="copy" onClick={() => { set('rx', [...c.rx, ...h.rx.map((r) => ({ ...r, id: uid('r') }))]); toast(t('rxRepeated')); }}>{t('repeatRx')}</Btn>}</div>
              <div>{h.diagnosis}{h.complaint ? ` (${h.complaint})` : ''}</div>
              {h.rx.length > 0 && <div className="muted small">{h.rx.map((r) => r.name).join(', ')}</div>}
              {h.tests.length > 0 && <div className="muted small"><Icon n="flask" /> {h.tests.join(', ')}</div>}
            </div>
          ))}
        </details>
      )}

      <div className="card form">
        <h2><Icon n="notepad" /> {t('quick')}</h2>
        <div className="chips">{QUICK.map((k) => { const w = t('dx.' + k); const on = (c.complaint || '').split(', ').includes(w); return <button type="button" key={k} className={`chip ${on ? 'on' : ''}`} onClick={() => set('complaint', on ? c.complaint.split(', ').filter((x) => x !== w).join(', ') : [c.complaint, w].filter(Boolean).join(', '))}>{on && <Icon n="check" />}{w}</button>; })}</div>
        {last && <div className="banner sm"><Icon n="clock-clockwise" /> <span>{t('lastVitals')} ({fmtDate(last.date, me.lang, 'short')}): {[['bp', 'BP'], ['pulse', t('pulse')], ['weight', t('weight')], ['sugar', t('sugar')]].filter(([k]) => last.vitals[k]).map(([k, l]) => `${l} ${last.vitals[k]}`).join(', ')}</span></div>}
        <label className="check head"><input type="checkbox" checked={showVit} onChange={(e) => setShowVit(e.target.checked)} /><Icon n="heartbeat" /><b>{t('addVitals')}</b></label>
        {showVit && <div className="vitals">
          {[['bp', 'BP', '120/80', 'mmHg'], ['pulse', t('pulse'), '72', '/min'], ['temp', t('temp'), '37.0', '°C'], ['weight', t('weight'), '60', 'kg'], ['spo2', 'SpO₂', '98', '%'], ['sugar', t('sugar'), '110', 'mg/dL']].map(([k, l, ph, u]) => (
            <label key={k}><span>{l} <small>{u}</small></span><input className="input" value={c.vitals[k] || ''} onChange={(e) => vit(k, e.target.value)} placeholder={ph} inputMode={k === 'bp' ? 'text' : 'decimal'} /></label>
          ))}
        </div>}
        <label className="check head"><input type="checkbox" checked={showNotes} onChange={(e) => setShowNotes(e.target.checked)} /><Icon n="note-pencil" /><b>{t('addNotes')}</b></label>
        {showNotes && <>
          <Field label={t('complaint')}><Area value={c.complaint} onChange={(e) => set('complaint', e.target.value)} placeholder={t('ph.complaint')} /></Field>
          <Field label={t('diagnosis')}><Input value={c.diagnosis} onChange={(e) => set('diagnosis', e.target.value)} placeholder={t('ph.diagnosis')} /></Field>
          <Field label={t('advice')}><Area value={c.advice} onChange={(e) => set('advice', e.target.value)} placeholder={t('ph.advice')} /></Field>
        </>}
      </div>

      <div className="card">
        <h2><Icon n="prescription" /> {t('doc.rx')}</h2>
        <RxBuilder rx={c.rx} setRx={(v) => set('rx', v)} allergies={c.allergies} />
      </div>

      <div className="card">
        <h2><Icon n="flask" /> {t('tests')}</h2>
        <div className="chips">
          {[...testList, ...c.tests.filter((x) => !testList.includes(x))].map((x) => <button type="button" key={x} className={`chip ${c.tests.includes(x) ? 'on' : ''}`} onClick={() => toggleTest(x)}>{c.tests.includes(x) && <Icon n="check" />}{x}</button>)}
          <button type="button" className="chip dashed" onClick={() => setMoreTests(!moreTests)}>{moreTests ? t('less') : t('moreTests')}</button>
        </div>
        <div className="row gap-s mt-s"><Input className="grow" value={custom} onChange={(e) => setCustom(e.target.value)} placeholder={t('ph.otherTest')} onKeyDown={(e) => { if (e.key === 'Enter' && custom.trim()) { toggleTest(custom.trim()); setCustom(''); } }} /><Btn kind="soft" icon="plus" onClick={() => { if (custom.trim()) { toggleTest(custom.trim()); setCustom(''); } }}>{t('add')}</Btn></div>
      </div>

      <div className="card form">
        <label className="check head"><input type="checkbox" checked={!!c.referral} onChange={(e) => set('referral', e.target.checked ? { to: REFER_TO[0], reason: '' } : null)} /><Icon n="hospital" /><b>{t('referTitle')}</b></label>
        {c.referral && (
          <>
            <Field label={t('to')}><Select value={REFER_TO.includes(c.referral.to) ? c.referral.to : '_'} onChange={(e) => set('referral', { ...c.referral, to: e.target.value === '_' ? '' : e.target.value })}>{REFER_TO.map((x) => <option key={x}>{x}</option>)}<option value="_">{t('otherPlace')}</option></Select></Field>
            {!REFER_TO.includes(c.referral.to) && <Field label={t('otherPlace')}><Input value={c.referral.to} onChange={(e) => set('referral', { ...c.referral, to: e.target.value })} /></Field>}
            <Field label={t('reasonRef')}><Area value={c.referral.reason} onChange={(e) => set('referral', { ...c.referral, reason: e.target.value })} placeholder={t('ph.refReason')} /></Field>
          </>
        )}
        <label className="check head"><input type="checkbox" checked={!!c.cert} onChange={(e) => set('cert', e.target.checked ? { days: 2, from: b.date, reason: '' } : null)} /><Icon n="seal-check" /><b>{t('doc.cert')}</b></label>
        {c.cert && <div className="row gap-s"><Field className="w-age" label={t('restDays')}><Input inputMode="numeric" value={c.cert.days} onChange={(e) => set('cert', { ...c.cert, days: e.target.value })} /></Field><Field className="grow" label={t('fromDate')}><Input type="date" value={c.cert.from} onChange={(e) => set('cert', { ...c.cert, from: e.target.value })} /></Field></div>}
        <Field label={t('nextVisit')}>
          <Chips value={c.nextVisit} onChange={(v) => set('nextVisit', c.nextVisit === v ? '' : v)} options={[[3, 'nv.3d'], [7, 'nv.1w'], [14, 'nv.2w'], [30, 'nv.1m']].map(([n, k]) => ({ v: addDays(b.date, n), l: t(k) }))} />
          <Input type="date" value={c.nextVisit} onChange={(e) => set('nextVisit', e.target.value)} />
        </Field>
      </div>

      <div className="card">
        <h2><Icon n="printer" /> {t('printDocs')}</h2>
        <div className="grid2">
          <Btn kind="soft" icon="prescription" onClick={() => print('rx')}>{t('doc.rx')}</Btn>
          <Btn kind="soft" icon="flask" disabled={!c.tests.length} onClick={() => print('lab')}>{t('doc.lab')}</Btn>
          <Btn kind="soft" icon="hospital" disabled={!c.referral} onClick={() => print('referral')}>{t('doc.referral')}</Btn>
          <Btn kind="soft" icon="seal-check" disabled={!c.cert} onClick={() => print('cert')}>{t('doc.cert')}</Btn>
        </div>
      </div>

      {!done && (
        <div className="finish">
          <div className="chg"><span className="field-label"><Icon n="hand-coins" /> {t('charge')}</span><Chips className="scroll tight" value={String(c.charge.pct)} onChange={(v) => set('charge', { pct: Number(v), amount: '' })} options={[0, -25, -50, -100, 25].map((n) => ({ v: String(n), l: t('chg.' + n) }))} /></div>
          <Btn kind="primary" block icon="paper-plane-tilt" fillIcon onClick={() => finish('pharmacy')}>{t('sendPharmacy')}</Btn>
          <div className="row gap-s">
            <Btn kind="soft" className="grow" icon="note-pencil" onClick={() => finish('handwritten')}>{t('handwritten')}</Btn>
            <Btn kind="soft" className="grow" icon="check" onClick={() => finish('none')}>{t('noMedicine')}</Btn>
          </div>
        </div>
      )}
      {done && <Btn kind="primary" block icon="floppy-disk" onClick={() => { const d = data(); delete d.allergies; saveConsultDraft(bookingId, d); toast(t('saved')); }}>{t('save')}</Btn>}
    </div>
  );
}

// The doctor sees every patient's medicine the moment it is handed over, and whether it matched the prescription.
function GivenToday() {
  const s = useStore(); const me = useMe();
  const list = s.dispenses.filter((x) => x.status === 'done' && x.doneAt && ymd(new Date(x.doneAt)) === today()).sort((a, b) => b.doneAt - a.doneAt);
  if (!list.length) return null;
  return (
    <div className="card">
      <h2><Icon n="seal-check" /> {t('givenToday')}</h2>
      <div className="list">{list.slice(0, 12).map((x) => { const b = s.bookings.find((q) => q.id === x.bookingId); return (
        <div key={x.id} className="li"><span className="tok">{b ? pad(b.token) : '-'}</span><div className="grow"><b>{b ? b.name : ''}</b><div className="muted small">{fmtTs(x.doneAt, me.lang)}, {money(x.total || 0)}</div>{x.match === false && <div className="small c-danger">{(x.diff || []).join('; ')}</div>}</div>
          {x.mode !== 'digital' ? <span className="pill warn"><Icon n="note-pencil" /> {t('mode.handwritten')}</span> : x.match === false ? <span className="pill danger"><Icon n="warning" /> {t('changed')}</span> : <span className="pill ok"><Icon n="check-circle" fill /> {t('matched')}</span>}</div>
      ); })}</div>
    </div>
  );
}

const SWATCH = ['#1554A8', '#0E4F5C', '#7A1F3D', '#2F6B3A', '#3B3B3B'];
export function ImgPick({ label, value, onChange, hint, size = 420 }) {
  return (
    <div className="imgpick">
      <div className="imgpick-prev">{value ? <img src={value} alt="" /> : <Icon n="image" />}</div>
      <div className="grow"><b>{label}</b><div className="muted small">{hint}</div>
        <div className="row gap-s mt-s">
          <label className="btn soft sm"><Icon n="upload-simple" /><span>{t('upload')}</span><input type="file" accept="image/*" hidden onChange={async (e) => { const f = e.target.files[0]; if (f) { try { onChange(await readImage(f, size)); toast(t('saved')); } catch { toast(t('err.image'), 'err'); } } e.target.value = ''; }} /></label>
          {value && <Btn size="sm" kind="ghost" icon="trash" onClick={() => onChange('')}>{t('remove')}</Btn>}
        </div>
      </div>
    </div>
  );
}

// Letterhead, signature and seal: set once, used on every printed document.
export function TemplateSetup({ doctorId }) {
  const s = useStore(); const me = useMe();
  const [lang, setLang] = useState(me.lang);
  const doc = s.doctors.find((d) => d.id === doctorId) || s.doctors[0];
  const tp = s.tpl;
  const setTpl = (fn) => update((d) => { fn(d.tpl); });
  const setDoc = (k, v) => update((d) => { d.doctors.find((x) => x.id === doc.id)[k] = v; });
  const sample = useMemo(() => ({ type: 'rx', patient: { name: 'Kasun Jayawardena', dob: '1990-03-14', gender: 'M', allergies: '' }, consult: { doctorId: doc.id, date: today(), diagnosis: 'Viral fever', advice: '', tests: [], vitals: {}, nextVisit: addDays(today(), 3), rx: [{ id: 'a', name: 'Paracetamol 500 mg', unit: 'tab', dose: 2, freq: 'tds', days: 3, meal: 'after', qty: 18, note: '' }, { id: 'b', name: 'Cetirizine 10 mg', unit: 'tab', dose: 1, freq: 'nocte', days: 3, meal: 'after', qty: 3, note: '' }] } }), [doc.id]);
  return (
    <>
      <div className="card form">
        <h2>{t('tpl.images')}</h2>
        <ImgPick label={t('tpl.logo')} hint={t('tpl.logoHint')} value={s.clinic.logo} onChange={(v) => update((d) => { d.clinic.logo = v; })} />
        <ImgPick label={t('tpl.sign')} hint={t('tpl.signHint')} value={doc.signature} onChange={(v) => setDoc('signature', v)} />
        <ImgPick label={t('tpl.stamp')} hint={t('tpl.stampHint')} value={doc.stamp} onChange={(v) => setDoc('stamp', v)} />
        <div className="row gap wrap">
          {[['showLogo', 'tpl.logo'], ['showSign', 'tpl.sign'], ['showStamp', 'tpl.stamp']].map(([k, l]) => <label key={k} className="check"><input type="checkbox" checked={!!tp[k]} onChange={(e) => setTpl((x) => { x[k] = e.target.checked; })} /><span>{t(l)}</span></label>)}
        </div>
        <Field label={t('tpl.colour')}><div className="swatches">{SWATCH.map((c) => <button type="button" key={c} className={tp.accent === c ? 'on' : ''} style={{ background: c }} onClick={() => setTpl((x) => { x.accent = c; })} aria-label={c} />)}</div></Field>
      </div>
      <div className="card form">
        <h2>{t('tpl.doctor')}</h2>
        <div className="row gap-s"><Field className="grow" label={t('quals')}><Input value={doc.quals} onChange={(e) => setDoc('quals', e.target.value)} /></Field><Field className="w-age" label={t('slmc')}><Input value={doc.slmc} onChange={(e) => setDoc('slmc', e.target.value)} /></Field></div>
        <h2>{t('tpl.extra')}</h2>
        <p className="muted small">{t('tpl.extraHint')}</p>
        {(tp.extra || []).map((x, i) => (
          <div key={i} className="row gap-s"><Input className="w-lbl" value={x.label} placeholder={t('tpl.label')} onChange={(e) => setTpl((q) => { q.extra[i].label = e.target.value; })} /><Input className="grow" value={x.value} placeholder={t('tpl.value')} onChange={(e) => setTpl((q) => { q.extra[i].value = e.target.value; })} /><IconBtn icon="trash" label={t('remove')} onClick={() => setTpl((q) => { q.extra.splice(i, 1); })} /></div>
        ))}
        <Btn kind="soft" icon="plus" onClick={() => setTpl((q) => { q.extra = [...(q.extra || []), { label: '', value: '' }]; })}>{t('tpl.addField')}</Btn>
        <h2>{t('tpl.footer')}</h2>
        {['si', 'en', 'ta'].map((l) => <Field key={l} label={{ si: 'සිංහල', en: 'English', ta: 'தமிழ்' }[l]}><Area value={tp.footer[l]} onChange={(e) => setTpl((q) => { q.footer[l] = e.target.value; })} /></Field>)}
      </div>
      <div className="row gap-s"><h2 className="grow">{t('tpl.preview')}</h2><Seg value={lang} onChange={setLang} options={[{ v: 'si', l: 'සිං' }, { v: 'en', l: 'EN' }, { v: 'ta', l: 'த' }]} /></div>
      <div className="preview"><DocPaper d={sample} lang={lang} /></div>
      <Btn kind="primary" block icon="printer" onClick={() => openDoc({ ...sample, lang })}>{t('tpl.test')}</Btn>
    </>
  );
}

export function Doctor({ tab = 'today', sub }) {
  const s = useStore(); const me = useMe();
  const myDoc = me.staff && me.staff.doctorId;
  const [pick, set] = usePick(myDoc);
  const atPharm = s.dispenses.filter((x) => x.status === 'pending').length;
  const low = s.meds.filter((m) => medFlag(m) !== 'ok').length;
  const tabs = [
    { id: 'today', to: '/doctor/today', icon: 'stethoscope', label: t('tab.today') },
    { id: 'patients', to: '/doctor/patients', icon: 'address-book', label: t('tab.patients') },
    { id: 'stock', to: '/doctor/stock', icon: 'package', label: t('tab.stock'), badge: low || null },
    { id: 'reports', to: '/doctor/reports', icon: 'chart-bar', label: t('tab.reports') },
    { id: 'setup', to: '/doctor/setup', icon: 'signature', label: t('tab.template') },
  ];
  const consult = (b) => { if (['booked', 'arrived'].includes(b.status)) setStatus(b.id, 'consulting'); go('/doctor/consult/' + b.id); };
  return (
    <Shell staff tabs={tabs} active={tab === 'consult' ? 'today' : tab} sub={myDoc ? docName(s, myDoc, me.lang) : t('role.doctor')}>
      {tab === 'consult' ? <Consult key={sub} bookingId={sub} /> : (
        <div className="page">
          {tab === 'today' && (<>
            <QueueBoard pick={pick} set={set} lockDoctor={!!myDoc} mode="doctor" onConsult={consult} />
            {atPharm > 0 && <div className="banner"><Icon n="pill" fill /><div>{t('atPharmacyN', { n: atPharm })}</div></div>}
            <GivenToday />
          </>)}
          {tab === 'patients' && <><h1>{t('tab.patients')}</h1><PatientsTab /></>}
          {tab === 'stock' && <><h1>{t('tab.stock')}</h1><Inventory /></>}
          {tab === 'reports' && <><h1>{t('tab.reports')}</h1><Reports doctorId={myDoc} /></>}
          {tab === 'setup' && <><h1>{t('tab.template')}</h1><TemplateSetup doctorId={myDoc || pick.doctorId} /></>}
        </div>
      )}
    </Shell>
  );
}
