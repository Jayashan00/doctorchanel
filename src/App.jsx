import React, { useEffect, useRef, useState } from 'react';
import { useStore, useMe, setMe, myChannels, markRead, notifText, getState, soloDoctor } from './store.js';
import { setLang, t, L } from './i18n.js';
import { Icon, IconBtn, Btn, Sheet, Overlays, useRoute, go, toast, Empty, Avatar } from './ui.jsx';
import { fmtTs } from './utils.js';
import { Book, Ticket, MyBookings, Records, Profile } from './pages/Patient.jsx';
import { Home, Doctors, DoctorPage, Medicine } from './pages/Site.jsx';
import { LiveBoard } from './pages/Live.jsx';
import { Login } from './pages/Login.jsx';
import { Reception } from './pages/Reception.jsx';
import { Doctor } from './pages/Doctor.jsx';
import { Pharmacy } from './pages/Pharmacy.jsx';
import { Admin } from './pages/Admin.jsx';
import { DocViewer } from './pages/Print.jsx';

export function LangSwitch({ big }) {
  const me = useMe();
  const opts = [['si', 'සිං', 'සිංහල'], ['en', 'EN', 'English'], ['ta', 'த', 'தமிழ்']];
  return (
    <div className={`lang ${big ? 'big' : ''}`} role="group" aria-label="Language">
      {opts.map(([v, s, f]) => <button type="button" key={v} className={me.lang === v ? 'on' : ''} onClick={() => setMe({ lang: v })} lang={v}>{big ? f : s}</button>)}
    </div>
  );
}

function Bell() {
  const s = useStore(); const me = useMe();
  const [open, setOpen] = useState(false);
  const ch = myChannels(me);
  const list = s.notifs.filter((n) => ch.includes(n.to)).slice(0, 40);
  const unread = list.filter((n) => !n.read).length;
  if (!ch.length) return null;
  return (
    <>
      <IconBtn icon="bell" label={t('notifications')} badge={unread || null} fill={unread > 0} onClick={() => setOpen(true)} />
      {open && (
        <Sheet title={t('notifications')} onClose={() => { setOpen(false); markRead(ch); }}>
          {list.length === 0 ? <Empty icon="bell" title={t('noNotifs')} /> : (
            <div className="list">{list.map((n) => (
              <div key={n.id} className={`li notif ${n.read ? '' : 'unread'}`}><Icon n={NOTIF_ICON[n.k] || 'bell-ringing'} fill /><div className="grow">{notifText(s, n, me.lang)}<div className="muted small">{fmtTs(n.ts, me.lang)}</div></div></div>
            ))}</div>
          )}
        </Sheet>
      )}
    </>
  );
}
const NOTIF_ICON = { 'n.docArrived': 'stethoscope', 'n.docOnWay': 'car-profile', 'n.yourTurn': 'megaphone', 'n.next': 'megaphone', 'n.soon': 'clock-countdown', 'n.rxNew': 'pill', 'n.rxChit': 'note-pencil', 'n.goPharmacy': 'pill', 'n.lowStock': 'warning', 'n.confirmed': 'check-circle', 'n.cancelled': 'x-circle', 'n.cancelledByPatient': 'x-circle', 'n.dispensed': 'seal-check', 'n.newBooking': 'calendar-plus' };

// Pops a toast (and a short vibration on phones) the moment something happens for this person or role.
function LiveToasts() {
  const s = useStore(); const me = useMe();
  const seen = useRef(Date.now());
  useEffect(() => {
    const ch = myChannels(me);
    const fresh = s.notifs.filter((n) => ch.includes(n.to) && n.ts > seen.current);
    if (fresh.length) {
      seen.current = Math.max(...fresh.map((n) => n.ts));
      fresh.slice(0, 2).forEach((n) => toast(notifText(s, n, me.lang), 'info', NOTIF_ICON[n.k]));
      try { if (fresh.some((n) => ['n.yourTurn', 'n.next'].includes(n.k)) && navigator.vibrate) navigator.vibrate([200, 100, 200]); } catch { /* ignore */ }
    }
  }, [s.rev]);
  return null;
}

export function Brand({ sub }) {
  const s = useStore();
  return (
    <a className="brand" href="#/" aria-label={L(s.clinic.name)}>
      {s.clinic.logo ? <img src={s.clinic.logo} alt="" /> : <span className="brand-mark"><Icon n="first-aid" fill /></span>}
      <span className="brand-txt"><b>{L(s.clinic.name)}</b>{sub && <small>{sub}</small>}</span>
    </a>
  );
}

// App frame: top bar, content, bottom tabs on phones (side rail on wide screens).
export function Shell({ tabs, active, sub, children, staff }) {
  const me = useMe();
  const [menu, setMenu] = useState(false);
  return (
    <div className={`app ${staff ? 'staff' : 'site-app'}`}>
      <header className="topbar no-print">
        <Brand sub={sub} />
        <div className="topbar-right">
          <LangSwitch />
          <Bell />
          {staff ? <IconBtn icon="user-circle" label={me.staff ? me.staff.name : ''} onClick={() => setMenu(true)} /> : null}
        </div>
      </header>
      <nav className="tabbar no-print" aria-label="Main">
        {tabs.map((x) => (
          <a key={x.id} href={'#' + x.to} className={`tab ${active === x.id ? 'on' : ''}`} aria-current={active === x.id ? 'page' : undefined}>
            <span className="tab-ic"><Icon n={x.icon} fill={active === x.id} />{x.badge ? <b className="dot">{x.badge}</b> : null}</span><span>{x.label}</span>
          </a>
        ))}
      </nav>
      <main className="content">{children}</main>
      {menu && me.staff && (
        <Sheet title={me.staff.name} sub={t('role.' + me.staff.role)} onClose={() => setMenu(false)}>
          <div className="col gap">
            <Btn icon="arrows-clockwise" kind="soft" block onClick={() => { setMenu(false); go('/login?staff=1'); }}>{t('switchRole')}</Btn>
            <Btn icon="monitor" kind="soft" block onClick={() => { setMenu(false); go('/live'); }}>{t('liveBoard')}</Btn>
            <Btn icon="house" kind="soft" block onClick={() => { setMenu(false); go('/'); }}>{t('patientApp')}</Btn>
            <Btn icon="sign-out" kind="ghost" block onClick={() => { setMenu(false); setMe({ staff: null }); go('/login?staff=1'); }}>{t('signOut')}</Btn>
          </div>
        </Sheet>
      )}
    </div>
  );
}

const PATIENT_TABS = () => [
  { id: 'home', to: '/', icon: 'house', label: t('tab.home') },
  soloDoctor(getState()) ? { id: 'doctors', to: '/dr/' + soloDoctor(getState()).id, icon: 'calendar-plus', label: t('tab.book') } : { id: 'doctors', to: '/doctors', icon: 'stethoscope', label: t('tab.doctors') },
  { id: 'my', to: '/my', icon: 'ticket', label: t('tab.myS') },
  { id: 'medicine', to: '/medicine', icon: 'pill', label: t('tab.med') },
  { id: 'me', to: '/me', icon: 'user-circle', label: t('tab.me') },
];
const STAFF_HOME = { reception: '/reception', doctor: '/doctor', pharmacy: '/pharmacy', admin: '/admin' };
export const staffHome = (role) => STAFF_HOME[role] || '/';

function Guard({ role, children }) {
  const me = useMe();
  const ok = me.staff && (me.staff.role === role || me.staff.role === 'admin');
  useEffect(() => { if (!ok) go('/login?staff=1&next=' + role); }, [ok]);
  return ok ? children : null;
}

export default function App() {
  const me = useMe(); const r = useRoute(); const st = useStore(); const solo = soloDoctor(st);
  setLang(me.lang);
  useEffect(() => { document.documentElement.lang = me.lang; document.title = L(getState().clinic.name); }, [me.lang]);
  const p = r.parts[0] || 'home';
  useEffect(() => { if (p === 'scan') go(me.staff ? staffHome(me.staff.role) : me.phone ? '/my' : '/'); }, [p]);
  let page;
  const patient = (id, el) => <Shell tabs={PATIENT_TABS()} active={id}>{el}</Shell>;
  if (p === 'home') page = patient('home', <Home />);
  else if (p === 'doctors' || (p === 'book' && !r.parts[1])) page = patient('doctors', solo ? <DoctorPage id={solo.id} /> : <Doctors key={JSON.stringify(r.q)} q={r.q} />);
  else if (p === 'dr') page = patient('doctors', <DoctorPage id={r.parts[1]} />);
  else if (p === 'medicine') page = patient('medicine', <Medicine />);
  else if (p === 'book') page = patient('doctors', <Book key={r.path + (r.q.d || '') + (r.q.s || '') + (r.q.re || '')} doctorId={r.parts[1]} q={r.q} />);
  else if (p === 'ticket') page = patient('my', <Ticket id={r.parts[1]} />);
  else if (p === 'my') page = patient('my', <MyBookings />);
  else if (p === 'records') page = patient('me', <Records />);
  else if (p === 'me') page = patient('me', <Profile />);
  else if (p === 'live') page = <LiveBoard q={r.q} />;
  else if (p === 'login') page = <Login q={r.q} />;
  else if (p === 'reception') page = <Guard role="reception"><Reception tab={r.parts[1]} q={r.q} /></Guard>;
  else if (p === 'doctor') page = <Guard role="doctor"><Doctor tab={r.parts[1]} sub={r.parts[2]} /></Guard>;
  else if (p === 'pharmacy') page = <Guard role="pharmacy"><Pharmacy tab={r.parts[1]} /></Guard>;
  else if (p === 'admin') page = <Guard role="admin"><Admin tab={r.parts[1]} /></Guard>;
  else page = patient('home', <Home />);
  return (
    <div key={me.lang} className={`lang-${me.lang}`}>
      {page}
      <DocViewer />
      <Overlays />
      <LiveToasts />
    </div>
  );
}
