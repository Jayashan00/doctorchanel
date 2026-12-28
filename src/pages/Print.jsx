// Printable documents on the clinic letterhead: prescription, lab request, referral letter,
// medical certificate, invoice, token slip and QR posters. One viewer, three languages.
import React, { useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { useStore, useMe, sessionCtx, queueInfo } from '../store.js';
import { t, tl } from '../i18n.js';
import { Icon, Btn, IconBtn, QR } from '../ui.jsx';
import { fmtDate, fmtTime, fmtTs, ageOf, money, pad, waLink, appUrl, prettyPhone, today, ymd } from '../utils.js';

let cur = null;
const subs = new Set();
export const openDoc = (d) => { cur = d; subs.forEach((f) => f()); };
const DOC_TITLE = { rx: 'doc.rx', lab: 'doc.lab', referral: 'doc.referral', cert: 'doc.cert', invoice: 'doc.invoice', receipt: 'doc.receipt', ticket: 'ticketTitle', qr: 'qrPoster' };

const ageStr = (dob, lang) => { const a = ageOf(dob); if (!a) return '-'; return a.y >= 2 ? tl(lang, 'ageY', { y: a.y }) : tl(lang, 'ageM', { m: a.y * 12 + a.m }); };

function Letterhead({ s, doc, lang }) {
  const c = s.clinic, tp = s.tpl;
  const others = ['si', 'en', 'ta'].filter((x) => x !== lang);
  return (
    <header className="lh" style={{ '--acc': tp.accent || '#0E4F5C' }}>
      <div className="lh-l">
        {tp.showLogo && (c.logo ? <img className="lh-logo" src={c.logo} alt="" /> : <span className="lh-logo ph-mark"><Icon n="first-aid" fill /></span>)}
        <div>
          <div className="lh-name">{c.name[lang]}</div>
          <div className="lh-alt">{others.map((x) => c.name[x]).join('  |  ')}</div>
          <div className="lh-addr">{c.address[lang]}</div>
          <div className="lh-addr">{tl(lang, 'tel')}: {prettyPhone(c.phone)}{c.whatsapp ? `   WhatsApp: ${prettyPhone(c.whatsapp)}` : ''}</div>
        </div>
      </div>
      {doc && (
        <div className="lh-r">
          <b>{doc.name[lang]}</b>
          <span>{doc.quals}</span>
          <span>{tl(lang, 'spec.' + doc.spec)}</span>
          <span>{tl(lang, 'slmc')}: {doc.slmc}</span>
        </div>
      )}
      {(tp.extra || []).filter((x) => x.label || x.value).length > 0 && <div className="lh-extra">{tp.extra.filter((x) => x.label || x.value).map((x, i) => <span key={i}><b>{x.label}</b> {x.value}</span>)}</div>}
    </header>
  );
}
function PatientStrip({ p, b, date, lang }) {
  return (
    <div className="pstrip">
      <div><span>{tl(lang, 'patient')}</span><b>{p.name}</b></div>
      <div><span>{tl(lang, 'age')}</span><b>{ageStr(p.dob, lang)}{p.gender ? ` / ${tl(lang, p.gender === 'M' ? 'male' : 'female')}` : ''}</b></div>
      <div><span>{tl(lang, 'date')}</span><b>{fmtDate(date, lang, 'full')}</b></div>
      {b && <div><span>{tl(lang, 'no')}</span><b>{pad(b.token)} ({b.ref})</b></div>}
    </div>
  );
}
function SignBlock({ s, doc, lang }) {
  const tp = s.tpl;
  return (
    <div className="signrow">
      <div className="stampbox">{tp.showStamp && (doc.stamp ? <img src={doc.stamp} alt="" /> : <span>{tl(lang, 'sealHere')}</span>)}</div>
      <div className="signbox">
        {tp.showSign && doc.signature ? <img src={doc.signature} alt="" /> : <div className="sign-gap" />}
        <div className="sign-line" />
        <b>{doc.name[lang]}</b><span>{doc.quals}</span><span>{tl(lang, 'slmc')}: {doc.slmc}</span>
      </div>
    </div>
  );
}

export function rxLine(r, lang) {
  const per = `${r.dose}${r.unit ? ' ' + tl(lang, 'unit.' + r.unit) : ''} × ${tl(lang, 'freq.' + r.freq)}`;
  return `${per}, ${tl(lang, 'daysN', { n: r.days })}${r.meal ? ` (${tl(lang, 'meal.' + r.meal)})` : ''}`;
}

export function DocPaper({ d, lang }) {
  const s = useStore();
  if (d.type === 'qr') return <QrPoster s={s} kind={d.kind} lang={lang} />;
  const consult = d.consult || s.consults.find((x) => x.id === d.consultId) || null;
  const disp = d.dispId ? s.dispenses.find((x) => x.id === d.dispId) : null;
  const b = d.booking || s.bookings.find((x) => x.id === (d.bookingId || (consult && consult.bookingId) || (disp && disp.bookingId))) || null;
  const doc = s.doctors.find((x) => x.id === (consult ? consult.doctorId : b ? b.doctorId : d.doctorId)) || s.doctors[0];
  const p = d.patient || (b && s.patients.find((x) => x.id === b.patientId)) || (b ? { name: b.name, dob: b.dob, gender: b.gender } : { name: '' });
  const date = consult ? consult.date : b ? b.date : today();
  const T = (k, q) => tl(lang, k, q);
  const foot = <footer className="paper-foot">{s.tpl.footer[lang]}</footer>;

  if (d.type === 'ticket') {
    const q = queueInfo(s, b); const c = q.ctx;
    return (
      <div className="paper slip-paper" lang={lang}>
        <div className="tk-clinic">{s.clinic.name[lang]}</div>
        <div className="tk-l">{T('yourNo')}</div>
        <div className="tk-no">{pad(b.token)}</div>
        <div className="tk-row"><b>{doc.name[lang]}</b></div>
        <div className="tk-row">{fmtDate(b.date, lang)}</div>
        <div className="tk-row">{fmtTime(c.sess.start, lang)} – {fmtTime(c.sess.end, lang)}, {T('room')} {doc.room}</div>
        <div className="tk-row">{b.name}</div>
        {q.est && <div className="tk-row">{T('yourTime')}: <b>{fmtTime(q.est, lang)}</b></div>}
        <div className="tk-qr"><QR text={appUrl('#/scan')} size={110} /><span>{T('qrHint')}</span></div>
      </div>
    );
  }
  if (d.type === 'receipt' && disp) {
    const sub = disp.items.reduce((a, i) => a + i.qty * i.price, 0) + (disp.consultFee || 0);
    const total = disp.total != null ? disp.total : sub; const at = disp.doneAt || Date.now();
    return (
      <div className="paper slip-paper rcpt" lang={lang}>
        <div className="tk-clinic">{s.clinic.name[lang]}</div>
        <div className="tk-row">{s.clinic.address[lang]}</div>
        <div className="tk-row">{T('tel')}: {prettyPhone(s.clinic.phone)}</div>
        <div className="rc-line" />
        <div className="rc-two"><span>{fmtDate(ymd(new Date(at)), lang, 'med')} {fmtTs(at, lang)}</span><span>{T('no')} {b ? pad(b.token) : ''}</span></div>
        <div className="rc-two"><b>{p.name}</b><span>{b ? b.ref : ''}</span></div>
        <div className="rc-line" />
        {disp.items.map((i, n) => <div key={n} className="rc-item"><span>{i.name}</span><span>{i.qty} x {money(i.price).replace('Rs. ', '')}</span><b>{money(i.qty * i.price).replace('Rs. ', '')}</b></div>)}
        <div className="rc-line" />
        <div className="rc-two"><span>{T('pos.sub')}</span><span>{money(sub)}</span></div>
        {total !== sub && <div className="rc-two"><span>{T('pos.disc')}</span><span>{total < sub ? '-' : '+'} {money(Math.abs(sub - total))}</span></div>}
        <div className="rc-two rc-total"><b>{T('total')}</b><b>{money(total)}</b></div>
        {disp.cash != null && <><div className="rc-two"><span>{T('pos.cash')}</span><span>{money(disp.cash)}</span></div><div className="rc-two"><span>{T('pos.bal')}</span><span>{money(disp.cash - total)}</span></div></>}
        <div className="rc-line" />
        <div className="tk-row">{T('ref.thanks')}</div>
      </div>
    );
  }
  if (d.type === 'invoice') {
    const items = disp ? disp.items : [];
    const medTotal = items.reduce((a, i) => a + i.qty * i.price, 0);
    return (
      <div className="paper" lang={lang}>
        <Letterhead s={s} doc={doc} lang={lang} />
        <h1 className="paper-title">{T('doc.invoice')}</h1>
        <PatientStrip p={p} b={b} date={date} lang={lang} />
        <table className="ptable">
          <thead><tr><th>#</th><th>{T('item')}</th><th className="num">{T('qty')}</th><th className="num">{T('price')}</th><th className="num">{T('amount')}</th></tr></thead>
          <tbody>
            {items.map((i, n) => <tr key={n}><td>{n + 1}</td><td>{i.name}</td><td className="num">{i.qty}</td><td className="num">{money(i.price)}</td><td className="num">{money(i.qty * i.price)}</td></tr>)}
            {disp && disp.consultFee > 0 && <tr><td>{items.length + 1}</td><td>{T('consultFee')}</td><td className="num">1</td><td className="num">{money(disp.consultFee)}</td><td className="num">{money(disp.consultFee)}</td></tr>}
          </tbody>
          <tfoot><tr><td colSpan={4}>{T('total')}</td><td className="num">{money(medTotal + ((disp && disp.consultFee) || 0))}</td></tr></tfoot>
        </table>
        {disp && disp.status === 'done' && <div className="paid-mark"><Icon n="seal-check" fill /> {T('paid')}</div>}
        {foot}
      </div>
    );
  }
  const c = consult || { rx: [], tests: [], vitals: {} };
  return (
    <div className="paper" lang={lang}>
      <Letterhead s={s} doc={doc} lang={lang} />
      <PatientStrip p={p} b={b} date={date} lang={lang} />
      {d.type === 'rx' && (
        <>
          {p.allergies && <div className="allergy"><Icon n="warning" fill /> {T('allergies')}: {p.allergies}</div>}
          {c.diagnosis && <div className="dx"><span>{T('diagnosis')}</span> {c.diagnosis}</div>}
          <div className="rx-mark">℞</div>
          <ol className="rx-list">
            {c.rx.map((r) => <li key={r.id}><b>{r.name}</b><span>{rxLine(r, lang)}</span>{r.note && <em>{r.note}</em>}<i>{T('qty')}: {r.qty}</i></li>)}
            {c.rx.length === 0 && <li className="blank"><span>&nbsp;</span></li>}
          </ol>
          {c.advice && <div className="advice"><b>{T('advice')}</b><p>{c.advice}</p></div>}
          {c.tests.length > 0 && <div className="advice"><b>{T('tests')}</b><p>{c.tests.join(', ')}</p></div>}
          {c.nextVisit && <div className="advice"><b>{T('nextVisit')}</b><p>{fmtDate(c.nextVisit, lang)}</p></div>}
        </>
      )}
      {d.type === 'lab' && (
        <>
          <h1 className="paper-title">{T('doc.lab')}</h1>
          {c.diagnosis && <div className="dx"><span>{T('clinicalDetails')}</span> {c.diagnosis}{c.complaint ? ` – ${c.complaint}` : ''}</div>}
          <ul className="lab-list">{c.tests.map((x) => <li key={x}><span className="box" /> {x}</li>)}</ul>
          <p className="muted-p">{T('labNote')}</p>
        </>
      )}
      {d.type === 'referral' && (
        <>
          <h1 className="paper-title">{T('doc.referral')}</h1>
          <p><b>{T('to')}:</b> {c.referral && c.referral.to}</p>
          <p>{T('ref.dear')}</p>
          <p>{T('ref.intro', { name: p.name, age: ageStr(p.dob, lang) })}</p>
          <table className="kv">
            <tbody>
              {c.complaint && <tr><th>{T('complaint')}</th><td>{c.complaint}</td></tr>}
              {Object.values(c.vitals || {}).some(Boolean) && <tr><th>{T('vitals')}</th><td>{[['bp', 'BP', 'mmHg'], ['pulse', T('pulse'), '/min'], ['temp', T('temp'), '°C'], ['weight', T('weight'), 'kg'], ['spo2', 'SpO₂', '%'], ['sugar', T('sugar'), 'mg/dL']].filter(([k]) => c.vitals[k]).map(([k, l, u]) => `${l} ${c.vitals[k]} ${u}`).join(',  ')}</td></tr>}
              {c.diagnosis && <tr><th>{T('diagnosis')}</th><td>{c.diagnosis}</td></tr>}
              {c.rx.length > 0 && <tr><th>{T('treatment')}</th><td>{c.rx.map((r) => r.name).join(', ')}</td></tr>}
              {p.allergies && <tr><th>{T('allergies')}</th><td>{p.allergies}</td></tr>}
              <tr><th>{T('reasonRef')}</th><td>{c.referral && c.referral.reason}</td></tr>
            </tbody>
          </table>
          <p>{T('ref.thanks')}</p>
        </>
      )}
      {d.type === 'cert' && (
        <>
          <h1 className="paper-title">{T('doc.cert')}</h1>
          <p className="cert-p">{T('cert.body', { name: p.name, age: ageStr(p.dob, lang), date: fmtDate(date, lang, 'full'), dx: (c.cert && c.cert.reason) || c.diagnosis || '', days: c.cert ? c.cert.days : '', from: fmtDate((c.cert && c.cert.from) || date, lang, 'full') })}</p>
        </>
      )}
      <SignBlock s={s} doc={doc} lang={lang} />
      {foot}
    </div>
  );
}

function QrPoster({ s, kind, lang }) {
  const T = (k, q) => tl(lang, k, q);
  const map = { patient: ['#/scan', 'qr.patientT', 'qr.patientS'], live: ['#/live', 'qr.liveT', 'qr.liveS'], staff: ['#/login?staff=1', 'qr.staffT', 'qr.staffS'] }[kind || 'patient'];
  return (
    <div className="paper poster" lang={lang}>
      <div className="poster-clinic">{s.clinic.name[lang]}</div>
      <h1>{T(map[1])}</h1>
      <QR text={appUrl(map[0])} size={300} />
      <p className="poster-sub">{T(map[2])}</p>
      {kind !== 'staff' && <ol className="poster-steps"><li>{T('qr.s1')}</li><li>{T('qr.s2')}</li><li>{T('qr.s3')}</li></ol>}
      <div className="poster-url">{appUrl(map[0])}</div>
    </div>
  );
}

export function rxShareText(s, consult, lang) {
  const doc = s.doctors.find((x) => x.id === consult.doctorId);
  const lines = [s.clinic.name[lang], doc.name[lang], fmtDate(consult.date, lang, 'full'), '', ...consult.rx.map((r, i) => `${i + 1}. ${r.name} - ${rxLine(r, lang)}`)];
  if (consult.advice) lines.push('', consult.advice);
  if (consult.tests.length) lines.push('', `${tl(lang, 'tests')}: ${consult.tests.join(', ')}`);
  if (consult.nextVisit) lines.push('', `${tl(lang, 'nextVisit')}: ${fmtDate(consult.nextVisit, lang)}`);
  return lines.join('\n');
}

export function DocViewer() {
  const d = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => cur);
  const s = useStore(); const me = useMe();
  const [lang, setLang] = useState(null);
  if (!d) return null;
  const L2 = lang || d.lang || me.lang;
  const consult = d.consultId ? s.consults.find((x) => x.id === d.consultId) : null;
  const b = consult ? s.bookings.find((x) => x.id === consult.bookingId) : null;
  const close = () => { setLang(null); openDoc(null); };
  return createPortal(
    <div className="doc-bg">
      <div className="doc-bar no-print">
        <IconBtn icon="x" label={t('close')} onClick={close} />
        <b className="grow">{t(DOC_TITLE[d.type])}</b>
        <div className="lang">{[['si', 'සිං'], ['en', 'EN'], ['ta', 'த']].map(([v, l]) => <button type="button" key={v} className={L2 === v ? 'on' : ''} onClick={() => setLang(v)}>{l}</button>)}</div>
        {d.type === 'rx' && consult && b && me.staff && <a className="btn wa sm" href={waLink(b.whatsapp || b.phone, rxShareText(s, consult, L2))} target="_blank" rel="noreferrer"><Icon n="whatsapp-logo" fill /></a>}
        <Btn kind="primary" size="sm" icon="printer" onClick={() => window.print()}>{t('print')}</Btn>
      </div>
      <div className="doc-scroll"><DocPaper d={d} lang={L2} /></div>
    </div>, document.body);
}
