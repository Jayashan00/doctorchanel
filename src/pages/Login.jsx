import React, { useState } from 'react';
import { useStore, useMe, setMe } from '../store.js';
import { t } from '../i18n.js';
import { Icon, Btn, Seg, Sheet, Field, Input, go, toast, Avatar } from '../ui.jsx';
import { Brand, LangSwitch, staffHome } from '../App.jsx';
import { MadeByLine } from '../vendor.jsx';
import { SignIn } from './Patient.jsx';

const ROLE_ICON = { reception: 'headset', doctor: 'stethoscope', pharmacy: 'pill', admin: 'gear' };

export function Login({ q }) {
  const s = useStore(); const me = useMe();
  const [mode, setMode] = useState(q.staff ? 'staff' : 'patient');
  const [pinFor, setPinFor] = useState(null); const [pin, setPin] = useState('');
  const enter = (u) => { setMe({ staff: { id: u.id, role: u.role, name: u.name, doctorId: u.doctorId || null } }); toast(t('welcome', { name: u.name })); go(q.next && (u.role === q.next || u.role === 'admin') ? '/' + q.next : staffHome(u.role)); };
  const tryPin = () => { if (pin === pinFor.pin) enter(pinFor); else toast(t('err.pin'), 'err'); };
  return (
    <div className="login">
      <div className="login-top"><Brand /><LangSwitch /></div>
      <div className="login-box">
        <h1>{t('signIn')}</h1>
        <Seg value={mode} onChange={setMode} options={[{ v: 'patient', l: t('role.patient'), icon: 'user' }, { v: 'staff', l: t('staff'), icon: 'identification-badge' }]} />
        {mode === 'patient' ? (
          <>
            <p className="muted">{t('signInHint')}</p>
            <SignIn onDone={() => go('/my')} />
            <Btn kind="ghost" block icon="house" onClick={() => go('/')}>{t('continueGuest')}</Btn>
          </>
        ) : (
          <>
            <p className="muted">{s.demo ? t('staffDemoHint') : t('staffPickHint')}</p>
            <div className="col gap-s">
              {s.staff.map((u) => (
                <button type="button" key={u.id} className="rolecard" onClick={() => (s.demo ? enter(u) : (setPin(''), setPinFor(u)))}>
                  <span className={`role-ic r-${u.role}`}><Icon n={ROLE_ICON[u.role]} fill /></span>
                  <span className="grow"><b>{u.name}</b><small>{t('role.' + u.role)} – {t('roleDesc.' + u.role)}</small></span>
                  <Icon n="caret-right" />
                </button>
              ))}
            </div>
            {me.staff && <Btn kind="soft" block icon="arrow-left" onClick={() => go(staffHome(me.staff.role))}>{t('backTo', { name: me.staff.name })}</Btn>}
          </>
        )}
      </div>
      <MadeByLine />
      {pinFor && (
        <Sheet title={pinFor.name} sub={t('enterPin')} onClose={() => setPinFor(null)} footer={<Btn kind="primary" block icon="lock-key" onClick={tryPin}>{t('signIn')}</Btn>}>
          <Field label="PIN"><Input autoFocus type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && tryPin()} placeholder="••••" /></Field>
        </Sheet>
      )}
    </div>
  );
}
