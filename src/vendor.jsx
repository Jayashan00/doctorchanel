// Who built and supports this system. Shown on the public site footer, the sign-in page and admin settings.
import React from 'react';
import { t } from './i18n.js';
import { Icon } from './ui.jsx';
import { telLink, waLink, prettyPhone } from './utils.js';
import logoLight from './assets/nodemor-light.png';
import logoDark from './assets/nodemor-dark.png';

export const VENDOR = {
  name: 'Nodemor.io',
  site: 'https://nodemor.io',
  phones: ['0719247009', '0772700994'],
  email: 'nodemorsolutions@gmail.com',
};

const Logo = ({ dark }) => (
  <a className="mb-logo" href={VENDOR.site} target="_blank" rel="noreferrer" aria-label={VENDOR.name}>
    <img src={dark ? logoDark : logoLight} alt={VENDOR.name} width="440" height="117" />
  </a>
);

// Dark strip at the foot of the public site.
export function MadeBy() {
  return (
    <aside className="madeby">
      <div className="mb-who"><small>{t('by.label')}</small><Logo /></div>
      <div className="mb-links">
        {VENDOR.phones.map((p) => <a key={p} href={telLink(p)}><Icon n="phone" fill /><span>{prettyPhone(p)}</span></a>)}
        <a href={`mailto:${VENDOR.email}`}><Icon n="envelope-simple" fill /><span>{VENDOR.email}</span></a>
      </div>
    </aside>
  );
}

// One quiet line under the sign-in box.
export function MadeByLine() {
  return (
    <div className="madeby-line"><small>{t('by.label')}</small><Logo dark /><small>{VENDOR.phones.map(prettyPhone).join(' / ')}</small></div>
  );
}

// Support card for the clinic's own staff (admin settings).
export function SupportCard() {
  return (
    <div className="card support">
      <Logo dark />
      <div><b>{t('by.support')}</b><p className="muted small">{t('by.supportHint')}</p></div>
      <div className="support-btns">
        {VENDOR.phones.map((p) => <a key={p} className="btn soft" href={telLink(p)}><Icon n="phone" fill /><span>{prettyPhone(p)}</span></a>)}
        <a className="btn wa" href={waLink(VENDOR.phones[0], '')} target="_blank" rel="noreferrer"><Icon n="whatsapp-logo" fill /><span>WhatsApp</span></a>
        <a className="btn soft" href={`mailto:${VENDOR.email}`}><Icon n="envelope-simple" fill /><span>{VENDOR.email}</span></a>
      </div>
    </div>
  );
}
