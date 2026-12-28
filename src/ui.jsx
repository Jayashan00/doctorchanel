// Shared building blocks used by every role.
import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import qrcode from 'qrcode-generator';
import { t } from './i18n.js';

export const Icon = ({ n, fill, className = '', style }) => <i className={`${fill ? 'ph-fill' : 'ph'} ph-${n} ${className}`} style={style} aria-hidden="true" />;

export function Btn({ icon, fillIcon, children, kind = '', size = '', block, className = '', ...r }) {
  return (
    <button type="button" className={`btn ${kind} ${size} ${block ? 'block' : ''} ${className}`} {...r}>
      {icon && <Icon n={icon} fill={fillIcon} />}{children != null && children !== '' && <span>{children}</span>}
    </button>
  );
}
export const IconBtn = ({ icon, label, fill, className = '', badge, ...r }) => (
  <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...r}><Icon n={icon} fill={fill} />{badge ? <b className="dot">{badge}</b> : null}</button>
);

export function Sheet({ title, sub, onClose, children, footer, full }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose && onClose();
    document.addEventListener('keydown', k);
    document.body.classList.add('no-scroll');
    return () => { document.removeEventListener('keydown', k); if (document.querySelectorAll('.sheet-bg').length <= 1) document.body.classList.remove('no-scroll'); };
  }, []);
  return createPortal(
    <div className="sheet-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose && onClose()}>
      <div className={`sheet ${full ? 'full' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <div className="grow"><div className="sheet-title">{title}</div>{sub && <div className="muted small">{sub}</div>}</div>
          {onClose && <IconBtn icon="x" label={t('close')} onClick={onClose} />}
        </div>
        <div className="sheet-body">{children}</div>
        {footer && <div className="sheet-foot">{footer}</div>}
      </div>
    </div>, document.body);
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className="field-label">{label}</span>}
      {children}
      {error ? <span className="field-err"><Icon n="warning-circle" /> {error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}
export const Input = React.forwardRef(({ className = '', ...r }, ref) => <input ref={ref} className={`input ${className}`} {...r} />);
export const Select = ({ className = '', children, ...r }) => <select className={`input ${className}`} {...r}>{children}</select>;
export const Area = ({ className = '', ...r }) => <textarea className={`input area ${className}`} rows={2} {...r} />;

export function Seg({ value, onChange, options, className = '' }) {
  return (
    <div className={`seg ${className}`} role="tablist">
      {options.map((o) => (
        <button type="button" key={o.v} role="tab" aria-selected={value === o.v} className={value === o.v ? 'on' : ''} onClick={() => onChange(o.v)}>
          {o.icon && <Icon n={o.icon} fill={value === o.v} />}<span>{o.l}</span>{o.n != null && <b>{o.n}</b>}
        </button>
      ))}
    </div>
  );
}
export function Chips({ value, onChange, options, className = '' }) {
  return (
    <div className={`chips ${className}`}>
      {options.map((o) => (
        <button type="button" key={o.v} className={`chip ${value === o.v ? 'on' : ''}`} onClick={() => onChange(o.v)}>{o.icon && <Icon n={o.icon} />}{o.l}{o.n != null && <b>{o.n}</b>}</button>
      ))}
    </div>
  );
}
export const StatusBadge = ({ s }) => <span className={`badge st-${s}`}>{t('st.' + s)}</span>;
const SRC_ICON = { walkin: 'person-simple-walk', phone: 'phone-call', whatsapp: 'whatsapp-logo', online: 'device-mobile' };
export const SourceTag = ({ s }) => <span className={`src src-${s}`} title={t('src.' + s)}><Icon n={SRC_ICON[s] || 'globe'} /> {t('src.' + s)}</span>;

export function Empty({ icon = 'tray', title, text, children }) {
  return <div className="empty"><Icon n={icon} /><div className="empty-t">{title}</div>{text && <div className="muted">{text}</div>}{children}</div>;
}
export const Stat = ({ n, label, icon, tone = '' }) => <div className={`stat ${tone}`}>{icon && <Icon n={icon} />}<div className="stat-n">{n}</div><div className="stat-l">{label}</div></div>;

export function QR({ text, size = 168 }) {
  const svg = useMemo(() => {
    const q = qrcode(0, 'M'); q.addData(text); q.make();
    const n = q.getModuleCount(); let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
    return { n, d };
  }, [text]);
  return <svg className="qr" width={size} height={size} viewBox={`-2 -2 ${svg.n + 4} ${svg.n + 4}`} role="img" aria-label="QR"><rect x="-2" y="-2" width={svg.n + 4} height={svg.n + 4} fill="#fff" /><path d={svg.d} fill="#10262b" /></svg>;
}

// ---- Toasts and confirm dialogs (no browser pop-ups) ----
let toasts = [], asking = null;
const tSubs = new Set();
const tEmit = () => tSubs.forEach((f) => f());
export function toast(msg, kind = 'ok', icon) {
  const id = Math.random();
  toasts = [...toasts, { id, msg, kind, icon }].slice(-2); tEmit();
  setTimeout(() => { toasts = toasts.filter((x) => x.id !== id); tEmit(); }, 3200);
}
export const ask = (opts) => new Promise((res) => { asking = { ...opts, res }; tEmit(); });
let snap = { toasts, asking };
const getSnap = () => { if (snap.toasts !== toasts || snap.asking !== asking) snap = { toasts, asking }; return snap; };
export function Overlays() {
  const s = useSyncExternalStore((f) => { tSubs.add(f); return () => tSubs.delete(f); }, getSnap);
  const done = (v) => { const a = asking; asking = null; tEmit(); a && a.res(v); };
  return (
    <>
      <div className="toasts" aria-live="polite">{s.toasts.map((x) => <div key={x.id} className={`toast ${x.kind}`}><Icon n={x.icon || (x.kind === 'err' ? 'warning-circle' : x.kind === 'info' ? 'bell-ringing' : 'check-circle')} fill />{x.msg}</div>)}</div>
      {s.asking && (
        <Sheet title={s.asking.title} onClose={() => done(false)} footer={<><Btn kind="ghost" onClick={() => done(false)}>{s.asking.no || t('back')}</Btn><Btn kind={s.asking.danger ? 'danger' : 'primary'} onClick={() => done(true)}>{s.asking.ok || t('confirm')}</Btn></>}>
          <p className="ask-text">{s.asking.text}</p>
        </Sheet>
      )}
    </>
  );
}

// ---- Tiny hash router: #/path/part?x=1 ----
const parse = () => { const h = (typeof location !== 'undefined' ? location.hash : '').replace(/^#/, '') || '/'; const [path, qs] = h.split('?'); return { path, parts: path.split('/').filter(Boolean), q: Object.fromEntries(new URLSearchParams(qs || '')) }; };
let route = parse();
const rSubs = new Set();
if (typeof window !== 'undefined') window.addEventListener('hashchange', () => { route = parse(); rSubs.forEach((f) => f()); window.scrollTo(0, 0); });
export const useRoute = () => useSyncExternalStore((f) => { rSubs.add(f); return () => rSubs.delete(f); }, () => route);
export const go = (path) => { if (location.hash === '#' + path) return; location.hash = path; };
export const back = (fallback = '/') => { if (history.length > 1) history.back(); else go(fallback); };

export function useForm(init) {
  const [v, setV] = useState(init);
  const set = (k, val) => setV((o) => ({ ...o, [k]: val }));
  const bind = (k) => ({ value: v[k] ?? '', onChange: (e) => set(k, e.target.value) });
  return [v, set, bind, setV];
}
export const initials = (name = '') => name.replace(/^(Dr\.?|වෛද්‍ය|வைத்தியர்)\s*/i, '').split(/\s+/).slice(0, 2).map((x) => x[0] || '').join('').toUpperCase();
export const Avatar = ({ name, tone = '' }) => <span className={`avatar ${tone}`}>{initials(name)}</span>;

// A photo that falls back to initials / an icon if the picture is missing or cannot load.
export function Photo({ src, alt = '', className = '', children }) {
  const [bad, setBad] = useState(false);
  if (!src || bad) return <span className={`photo fallback ${className}`}>{children}</span>;
  return <img className={`photo ${className}`} src={src} alt={alt} loading="lazy" onError={() => setBad(true)} />;
}
export const DocFace = ({ d, className = '' }) => <Photo src={d.photo} alt={d.name.en} className={`face ${className}`}>{initials(d.name.en)}</Photo>;
