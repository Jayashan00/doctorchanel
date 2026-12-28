// Waiting-room screen (TV / tablet) and the page a patient lands on after scanning the QR at the door.
import React, { useEffect, useRef, useState } from 'react';
import { useStore, useMe, useTick, sessionsOn, sessionCtx } from '../store.js';
import { tl } from '../i18n.js';
import { Icon, QR, IconBtn, go } from '../ui.jsx';
import { today, fmtTime, fmtDate, pad, hmOf, appUrl, toMin } from '../utils.js';
import { SessionPill } from './Patient.jsx';

function chime() {
  try {
    const A = new (window.AudioContext || window.webkitAudioContext)();
    [880, 1175].forEach((f, i) => { const o = A.createOscillator(), g = A.createGain(); o.frequency.value = f; o.connect(g); g.connect(A.destination); g.gain.setValueAtTime(0.0001, A.currentTime + i * 0.28); g.gain.exponentialRampToValueAtTime(0.3, A.currentTime + i * 0.28 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, A.currentTime + i * 0.28 + 0.6); o.start(A.currentTime + i * 0.28); o.stop(A.currentTime + i * 0.28 + 0.65); });
  } catch { /* no audio */ }
}

export function LiveBoard({ q }) {
  const s = useStore(); const me = useMe(); useTick(10000);
  const tv = q.tv === '1';
  const [lang, setLang] = useState(me.lang);
  const [sound, setSound] = useState(false);
  useEffect(() => { if (!tv) { setLang(me.lang); return; } const order = ['si', 'en', 'ta']; const i = setInterval(() => setLang((l) => order[(order.indexOf(l) + 1) % 3]), 8000); return () => clearInterval(i); }, [tv, me.lang]);
  // One card per doctor: the session running now, otherwise the next one today.
  let live = [];
  s.doctors.filter((d) => d.active).forEach((d) => {
    const cs = sessionsOn(d, today()).map((se) => sessionCtx(s, d.id, today(), se.id));
    const pick = cs.find((c) => ['arrived', 'onway', 'break'].includes(c.st.status)) || cs.find((c) => !['ended', 'cancelled'].includes(c.st.status)) || cs[cs.length - 1];
    if (pick) live.push({ ...pick, later: cs.find((c) => c !== pick && c.st.status === 'scheduled' && toMin(c.sess.start) > toMin(pick.sess.start)) });
  });
  live.sort((a, b) => (a.current ? 0 : 1) - (b.current ? 0 : 1) || toMin(a.sess.start) - toMin(b.sess.start));
  live = live.slice(0, 3);
  const sig = live.map((c) => (c.current ? c.current.token : 0)).join(',');
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } if (sound) chime(); }, [sig]);
  const T = (k, p) => tl(lang, k, p);
  return (
    <div className="board">
      <header className="board-top">
        <div className="row gap-s">
          {!tv && <IconBtn icon="arrow-left" label="Back" className="on-dark" onClick={() => go('/')} />}
          <div><b className="board-clinic">{s.clinic.name[lang]}</b><div className="board-date">{fmtDate(today(), lang)}</div></div>
        </div>
        <div className="row gap-s">
          <IconBtn icon={sound ? 'speaker-high' : 'speaker-slash'} label="Sound" className="on-dark" onClick={() => { setSound(!sound); if (!sound) chime(); }} />
          {!tv && <IconBtn icon="monitor" label="TV mode" className="on-dark" onClick={() => go('/live?tv=1')} />}
          <div className="board-clock">{fmtTime(hmOf(Date.now()), lang)}</div>
        </div>
      </header>
      <div className={`board-grid n${Math.min(live.length, 3)}`}>
        {live.map((c) => (
          <section key={c.doc.id + c.sess.id} className={`bcard ${c.current ? 'live' : ''}`}>
            <div className="bcard-head">
              <div><h2>{c.doc.name[lang]}</h2><div className="bcard-sub">{T('spec.' + c.doc.spec)}, {T('room')} {c.doc.room}</div></div>
              <SessionPill st={c.st} lang={lang} />
            </div>
            <div className="bcard-now"><span>{T('nowServing')}</span>{c.current ? <b key={c.current.token}>{pad(c.current.token)}</b> : <em className="idle"><Icon n="hourglass-medium" /> {T(c.waiting.length ? 'board.wait' : 'noneWaiting')}</em>}</div>
            <div className="bcard-next">
              <span>{T('nextUp')}</span>
              <div className="bcard-toks">{c.waiting.slice(0, 5).map((b) => <i key={b.id} className={b.status === 'arrived' ? 'here' : ''}>{pad(b.token)}</i>)}{c.waiting.length === 0 && <em>{T('noneWaiting')}</em>}</div>
            </div>
            <div className="bcard-foot">
              <div><Icon n="users-three" /> {T('waitingN', { n: c.waiting.length })}</div>
              <div><Icon n="timer" /> {T('perPatient')}: {T('mins', { n: c.avg })}</div>
              <div><Icon n="clock" /> {fmtTime(c.sess.start, lang)} – {fmtTime(c.sess.end, lang)}</div>
              {c.later && <div><Icon n="calendar-dots" /> {T('board.later')}: {fmtTime(c.later.sess.start, lang)}</div>}
            </div>
          </section>
        ))}
        {live.length === 0 && <div className="bcard"><h2>{T('noSessionsToday')}</h2></div>}
      </div>
      <footer className="board-foot">
        <QR text={appUrl('#/scan')} size={96} />
        <div><b>{T('scanTitle')}</b><p>{T('scanText')}</p></div>
        <div className="board-phone"><Icon n="phone-call" fill /> {s.clinic.phone.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3')}</div>
      </footer>
    </div>
  );
}
