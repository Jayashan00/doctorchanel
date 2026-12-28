// A patient's medicine history: what was prescribed, what the pharmacy actually gave, and the visits
// the doctor ticked as important (shown first on every later visit).
import React from 'react';
import { useStore, useMe, patientHistory } from '../store.js';
import { t } from '../i18n.js';
import { Icon, Btn } from '../ui.jsx';
import { fmtDate, money } from '../utils.js';
import { openDoc, rxLine } from './Print.jsx';

const VIT = [['bp', 'BP'], ['pulse', 'pulse'], ['temp', 'temp'], ['weight', 'weight'], ['spo2', 'SpO₂'], ['sugar', 'sugar']];

function Visit({ c, onRepeat }) {
  const s = useStore(); const me = useMe();
  const x = s.dispenses.find((q) => q.consultId === c.id && q.status === 'done');
  const vit = VIT.filter(([k]) => c.vitals && c.vitals[k]).map(([k, l]) => `${l === 'BP' || l === 'SpO₂' ? l : t(l)} ${c.vitals[k]}`).join(', ');
  const title = [c.diagnosis, c.complaint].filter(Boolean).join(' / ');
  return (
    <div className={`visit ${c.pin ? 'pin' : ''}`}>
      <div className="row gap-s"><b className="grow">{c.pin && <Icon n="push-pin" fill />} {fmtDate(c.date, me.lang, 'full')}</b>
        {x && (x.mode !== 'digital' ? <span className="pill warn">{t('mode.handwritten')}</span> : x.match === false ? <span className="pill danger"><Icon n="warning" /> {t('changed')}</span> : <span className="pill ok"><Icon n="check-circle" fill /> {t('matched')}</span>)}</div>
      {title && <div className="visit-dx">{title}</div>}
      {c.pinNote && <div className="pin-note"><Icon n="note-pencil" /> {c.pinNote}</div>}
      {vit && <div className="muted small"><Icon n="heartbeat" /> {vit}</div>}
      {c.rx.length > 0 && <ul className="rec-rx">{c.rx.map((r) => <li key={r.id}><Icon n="pill" /><span><b>{r.name}</b> <span className="muted">{rxLine(r, me.lang)}, {t('qty')} {r.qty}</span></span></li>)}</ul>}
      {x && (x.match === false || x.mode !== 'digital') && x.items.length > 0 && <div className="small c-danger"><b>{t('given')}:</b> {x.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</div>}
      {c.advice && <div className="muted small">{c.advice}</div>}
      {c.tests.length > 0 && <div className="muted small"><Icon n="flask" /> {c.tests.join(', ')}</div>}
      <div className="row gap-s wrap">
        {x && <span className="pill"><Icon n="receipt" /> {money(x.total || 0)}</span>}
        {c.rx.length > 0 && <Btn size="sm" kind="soft" icon="prescription" onClick={() => openDoc({ type: 'rx', consultId: c.id })}>{t('doc.rx')}</Btn>}
        {onRepeat && c.rx.length > 0 && <Btn size="sm" kind="soft" icon="copy" onClick={() => onRepeat(c.rx)}>{t('repeatRx')}</Btn>}
      </div>
    </div>
  );
}

export function PatientLog({ patientId, except, onRepeat }) {
  const s = useStore();
  const all = patientHistory(s, patientId).filter((c) => c.bookingId !== except && c.rxMode !== 'draft');
  if (!all.length) return <div className="muted small">{t('noLogYet')}</div>;
  const pins = all.filter((c) => c.pin); const rest = all.filter((c) => !c.pin);
  return (
    <div className="col gap-s">
      {pins.length > 0 && <><h3><Icon n="push-pin" fill /> {t('pinned')}</h3>{pins.map((c) => <Visit key={c.id} c={c} onRepeat={onRepeat} />)}</>}
      {rest.length > 0 && <details className="logmore" open={pins.length === 0}><summary><Icon n="clock-clockwise" /> {t('allVisits')} ({rest.length})</summary><div className="col gap-s">{rest.map((c) => <Visit key={c.id} c={c} onRepeat={onRepeat} />)}</div></details>}
    </div>
  );
}
