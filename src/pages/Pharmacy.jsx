// Pharmacy counter: prescriptions sent by the doctor, billing, hand-over, and the medicine stock.
import React, { useState } from 'react';
import { useStore, useMe, update, dispense, setOrder, medStock, medFlag, medExpired, medNearExp, docName } from '../store.js';
import { medImg } from '../photos.js';
import { ImgPick } from './Doctor.jsx';
import { OrderBadge } from './Site.jsx';
import { t, tl } from '../i18n.js';
import { Icon, Btn, IconBtn, Sheet, Field, Input, Select, Seg, Chips, Empty, Stat, toast, ask, StatusBadge, Photo } from '../ui.jsx';
import { today, addDays, fmtDate, fmtTs, fmtTime, money, pad, uid, daysUntil, ymd, waLink, telLink, prettyPhone } from '../utils.js';
import { Shell } from '../App.jsx';
import { ageText } from './Patient.jsx';
import { openDoc, rxLine } from './Print.jsx';

const FORMS = ['tab', 'cap', 'syr', 'inh', 'crm', 'sach', 'inj'];

function DispCard({ x }) {
  const s = useStore(); const me = useMe();
  const b = s.bookings.find((q) => q.id === x.bookingId);
  const c = x.consultId ? s.consults.find((q) => q.id === x.consultId) : null;
  const p = b && s.patients.find((q) => q.id === b.patientId);
  const [items, setItems] = useState(() => x.items.map((i) => ({ ...i, k: uid('i') })));
  const [q, setQ] = useState('');
  const [fee, setFee] = useState(x.consultFee > 0);
  const [pct, setPct] = useState(x.charge ? Number(x.charge.pct) || 0 : 0); const [amt, setAmt] = useState(''); const [cash, setCash] = useState('');
  if (!b) return null;
  const hits = q.trim() ? s.meds.filter((m) => `${m.name} ${m.strength}`.toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
  const medTotal = items.reduce((a, i) => a + Number(i.qty || 0) * i.price, 0);
  const sub = medTotal + (fee ? x.consultFee : 0);
  const total = amt !== '' ? Number(amt) || 0 : Math.max(0, Math.round(sub * (1 + pct / 100)));
  const bal = cash !== '' ? Number(cash) - total : null;
  const patch = (k, pch) => setItems(items.map((i) => (i.k === k ? { ...i, ...pch } : i)));
  const give = async () => {
    const short = items.filter((i) => { const m = s.meds.find((z) => z.id === i.medId); return m && medStock(m) < Number(i.qty); });
    if (short.length && !(await ask({ title: t('shortQ'), text: t('shortText', { names: short.map((i) => i.name).join(', ') }), ok: t('giveAnyway') }))) return;
    if (!fee) update((d) => { const r = d.dispenses.find((z) => z.id === x.id); if (r) r.consultFee = 0; });
    dispense(x.id, items.map(({ k, ...i }) => ({ ...i, qty: Number(i.qty) || 0 })), undefined, { total, cash });
    toast(t('givenDone', { n: pad(b.token) }));
    openDoc({ type: 'receipt', dispId: x.id });
  };
  return (
    <div className="card disp">
      <div className="row gap-s">
        <span className="tok lg">{pad(b.token)}</span>
        <div className="grow"><b>{b.name}</b><div className="muted small">{b.dob ? ageText(b.dob) : ''}{b.gender ? ` ${b.gender}` : ''}, {docName(s, b.doctorId, me.lang)}</div></div>
      </div>
      <div className="row gap-s wrap"><span className={`pill ${x.mode === 'digital' ? 'ok' : 'warn'}`}><Icon n={x.mode === 'digital' ? 'paper-plane-tilt' : 'note-pencil'} /> {t('mode.' + x.mode)}</span>{b.paid && b.fee > 0 && <span className="pill ok"><Icon n="money" /> {t('feePaid', { fee: money(b.fee) })}</span>}</div>
      {p && p.allergies && <div className="banner danger sm"><Icon n="warning" fill /> {t('allergies')}: {p.allergies}</div>}
      {x.mode === 'handwritten' && items.length === 0 && <div className="muted small">{t('chitHint')}</div>}
      <div className="disp-items">
        {items.map((i) => {
          const m = s.meds.find((z) => z.id === i.medId); const st = m ? medStock(m) : null; const r = c && c.rx.find((z) => z.medId === i.medId && z.name === i.name);
          return (
            <div key={i.k} className="disp-i">
              <div className="grow"><b>{i.name}</b>{r && <div className="muted small">{rxLine(r, me.lang)}</div>}<div className="small">{money(i.price)} × {i.qty} = <b>{money(i.price * Number(i.qty || 0))}</b>{st != null && <span className={`pill xs ${st < Number(i.qty) ? 'danger' : ''}`}>{t('inStock', { n: st })}</span>}{!m && <span className="pill xs warn">{t('notInStock')}</span>}</div></div>
              <input className="input qty" inputMode="numeric" value={i.qty} onChange={(e) => patch(i.k, { qty: e.target.value })} aria-label={t('qty')} />
              <IconBtn icon="trash" label={t('remove')} onClick={() => setItems(items.filter((z) => z.k !== i.k))} />
            </div>
          );
        })}
      </div>
      <div className="search sm"><Icon n="plus" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('addMedBill')} aria-label={t('addMedBill')} /></div>
      {hits.length > 0 && <div className="medhits">{hits.map((m) => <button type="button" key={m.id} onClick={() => { setItems([...items, { k: uid('i'), medId: m.id, name: `${m.name} ${m.strength}`, qty: 1, price: m.price }]); setQ(''); }}><Icon n="pill" /><span className="grow"><b>{m.name}</b> {m.strength}</span><span className="pill">{t('inStock', { n: medStock(m) })}</span></button>)}</div>}
      <div className="bill">
        <div><span>{t('pos.sub')}</span><b>{money(sub)}</b></div>
        {x.consultFee > 0 && <label className="check"><input type="checkbox" checked={fee} onChange={(e) => setFee(e.target.checked)} /><span className="grow">{t('consultFee')}</span><b>{money(x.consultFee)}</b></label>}
        {x.charge && Number(x.charge.pct) !== 0 && <div className="docsays"><Icon n="stethoscope" /> {t('docSays')}: <b>{t('chg.' + x.charge.pct)}</b></div>}
        <Chips className="scroll tight" value={amt !== '' ? '' : String(pct)} onChange={(v) => { setPct(Number(v)); setAmt(''); }} options={[0, -25, -50, -100, 25].map((n) => ({ v: String(n), l: t('chg.' + n) }))} />
        <div className="pos-row"><label><span>{t('pos.total')}</span><input className="input big" inputMode="decimal" value={amt !== '' ? amt : total} onChange={(e) => setAmt(e.target.value)} /></label><label><span>{t('pos.cash')}</span><input className="input big" inputMode="decimal" value={cash} placeholder="0" onChange={(e) => setCash(e.target.value)} /></label></div>
        <div className="bill-total"><span>{bal != null ? t('pos.bal') : t('pos.total')}</span><b className={bal != null && bal < 0 ? 'c-danger' : ''}>{money(bal != null ? bal : total)}</b></div>
      </div>
      <Btn kind="primary" block icon="printer" fillIcon onClick={give}>{t('pos.give')}</Btn>
      {c && c.rx.length > 0 && <Btn kind="soft" size="sm" icon="prescription" onClick={() => openDoc({ type: 'rx', consultId: c.id })}>{t('doc.rx')}</Btn>}
    </div>
  );
}

function RxQueue() {
  const s = useStore();
  const list = s.dispenses.filter((x) => x.status === 'pending').sort((a, b) => a.createdAt - b.createdAt);
  return list.length ? <div className="col gap">{list.map((x) => <DispCard key={x.id} x={x} />)}</div> : <Empty icon="pill" title={t('noRx')} text={t('noRxHint')} />;
}

function Sales() {
  const s = useStore(); const me = useMe();
  const [date, setDate] = useState(today());
  const list = s.dispenses.filter((x) => x.status === 'done' && x.doneAt && ymd(new Date(x.doneAt)) === date).sort((a, b) => b.doneAt - a.doneAt);
  const med = list.reduce((a, x) => a + x.items.reduce((q, i) => q + i.qty * i.price, 0), 0);
  const tot = list.reduce((a, x) => a + (x.total || 0), 0);
  return (
    <>
      <Field label={t('date')}><Input type="date" value={date} max={today()} onChange={(e) => e.target.value && setDate(e.target.value)} /></Field>
      <div className="stats"><Stat n={list.length} label={t('billsN')} icon="receipt" /><Stat n={money(med).replace('.00', '')} label={t('medIncome')} icon="pill" tone="wide" /><Stat n={money(tot).replace('.00', '')} label={t('total')} icon="hand-coins" tone="wide ok" /></div>
      <div className="list card flush">
        {list.map((x) => { const b = s.bookings.find((q) => q.id === x.bookingId); return (
          <button type="button" key={x.id} className="li" onClick={() => openDoc({ type: 'receipt', dispId: x.id })}><span className="tok">{b ? pad(b.token) : '-'}</span><div className="grow"><b>{b ? b.name : ''}</b><div className="muted small">{fmtTs(x.doneAt, me.lang)}, {t('itemsN', { n: x.items.length })}</div></div><b>{money(x.total)}</b><Icon n="printer" /></button>
        ); })}
        {list.length === 0 && <Empty icon="receipt" title={t('noSales')} />}
      </div>
    </>
  );
}

function MedSheet({ id, onClose }) {
  const s = useStore(); const me = useMe();
  const isNew = id === 'new';
  const m0 = s.meds.find((x) => x.id === id);
  const [f, setF] = useState(() => (m0 ? { name: m0.name, strength: m0.strength, form: m0.form, price: m0.price, reorder: m0.reorder, cat: m0.cat || '', img: m0.img || '' } : { name: '', strength: '', form: 'tab', price: '', reorder: 50, cat: '', img: '' }));
  const [nb, setNb] = useState({ no: '', exp: addDays(today(), 365), qty: '', cost: '' });
  const set = (k, v) => setF((o) => ({ ...o, [k]: v }));
  const save = () => {
    if (!f.name.trim()) return toast(t('err.medName'), 'err');
    update((d) => {
      if (isNew) { const batches = Number(nb.qty) > 0 ? [{ id: uid('bt'), no: nb.no || '-', exp: nb.exp, qty: Number(nb.qty), cost: Number(nb.cost) || 0 }] : []; d.meds.push({ id: uid('m'), ...f, price: Number(f.price) || 0, reorder: Number(f.reorder) || 0, batches }); }
      else Object.assign(d.meds.find((x) => x.id === id), { ...f, price: Number(f.price) || 0, reorder: Number(f.reorder) || 0 });
    });
    toast(t('saved')); onClose();
  };
  const addBatch = () => {
    if (!(Number(nb.qty) > 0) || !nb.exp) return toast(t('err.batch'), 'err');
    update((d) => { d.meds.find((x) => x.id === id).batches.push({ id: uid('bt'), no: nb.no || '-', exp: nb.exp, qty: Number(nb.qty), cost: Number(nb.cost) || 0 }); });
    setNb({ no: '', exp: addDays(today(), 365), qty: '', cost: '' }); toast(t('stockAdded'));
  };
  return (
    <Sheet title={isNew ? t('inv.add') : `${m0.name} ${m0.strength}`} sub={isNew ? null : t('inStock', { n: medStock(m0) })} onClose={onClose} footer={<Btn kind="primary" block icon="check" onClick={save}>{t('save')}</Btn>}>
      <div className="form">
        <ImgPick label={t('inv.img')} hint={t('inv.imgHint')} value={f.img || (m0 ? medImg(m0) : '')} size={360} onChange={(v) => set('img', v)} />
        <div className="row gap-s"><Field className="grow" label={t('inv.name')}><Input value={f.name} onChange={(e) => set('name', e.target.value)} placeholder="Paracetamol" /></Field><Field className="w-lbl" label={t('inv.strength')}><Input value={f.strength} onChange={(e) => set('strength', e.target.value)} placeholder="500 mg" /></Field></div>
        <div className="row gap-s"><Field className="grow" label={t('inv.form')}><Select value={f.form} onChange={(e) => set('form', e.target.value)}>{FORMS.map((x) => <option key={x} value={x}>{t('form.' + x)}</option>)}</Select></Field><Field className="grow" label={t('inv.cat')}><Input value={f.cat} onChange={(e) => set('cat', e.target.value)} /></Field></div>
        <div className="row gap-s"><Field className="grow" label={t('inv.price')}><Input inputMode="decimal" value={f.price} onChange={(e) => set('price', e.target.value)} placeholder="0.00" /></Field><Field className="grow" label={t('inv.reorder')}><Input inputMode="numeric" value={f.reorder} onChange={(e) => set('reorder', e.target.value)} /></Field></div>
      </div>
      {!isNew && (
        <>
          <h3>{t('inv.batches')}</h3>
          <div className="list">
            {[...m0.batches].sort((a, b) => (a.exp < b.exp ? -1 : 1)).map((bt) => { const dd = daysUntil(bt.exp); return (
              <div key={bt.id} className="li"><Icon n="package" /><div className="grow"><b>{bt.qty}</b> <span className="muted small">{t('inv.batchNo')} {bt.no}</span><div className={`small ${dd < 0 ? 'c-danger' : dd <= 90 ? 'c-warn' : 'muted'}`}>{t('inv.exp')}: {fmtDate(bt.exp, me.lang, 'med')} {dd < 0 ? `(${t('inv.expired')})` : dd <= 90 ? `(${t('inDays', { n: dd })})` : ''}</div></div>
                <IconBtn icon="trash" label={t('inv.writeOff')} onClick={async () => { if (await ask({ title: t('inv.writeOffQ'), text: `${m0.name} ${m0.strength}, ${t('inv.batchNo')} ${bt.no}, ${bt.qty}`, ok: t('inv.writeOff'), danger: true })) update((d) => { const mm = d.meds.find((x) => x.id === id); mm.batches = mm.batches.filter((x) => x.id !== bt.id); }); }} /></div>
            ); })}
            {m0.batches.length === 0 && <div className="muted">{t('inv.noBatches')}</div>}
          </div>
        </>
      )}
      <h3>{t('inv.addStock')}</h3>
      <div className="form card inset">
        <div className="row gap-s"><Field className="grow" label={t('qty')}><Input inputMode="numeric" value={nb.qty} onChange={(e) => setNb({ ...nb, qty: e.target.value })} placeholder="100" /></Field><Field className="grow" label={t('inv.batchNo')}><Input value={nb.no} onChange={(e) => setNb({ ...nb, no: e.target.value })} placeholder="BN1234" /></Field></div>
        <div className="row gap-s"><Field className="grow" label={t('inv.exp')}><Input type="date" value={nb.exp} onChange={(e) => setNb({ ...nb, exp: e.target.value })} /></Field><Field className="grow" label={t('inv.cost')}><Input inputMode="decimal" value={nb.cost} onChange={(e) => setNb({ ...nb, cost: e.target.value })} placeholder="0.00" /></Field></div>
        {!isNew && <Btn kind="soft" block icon="plus" onClick={addBatch}>{t('inv.addStock')}</Btn>}
      </div>
      {!isNew && <Btn kind="ghost" block icon="trash" onClick={async () => { if (await ask({ title: t('inv.deleteQ'), text: `${m0.name} ${m0.strength}`, ok: t('remove'), danger: true })) { onClose(); update((d) => { d.meds = d.meds.filter((x) => x.id !== id); }); } }}>{t('inv.delete')}</Btn>}
    </Sheet>
  );
}

function Orders() {
  const s = useStore(); const me = useMe();
  const [big, setBig] = useState(null);
  const list = (s.orders || []).filter((o) => ['new', 'ready'].includes(o.status)).sort((a, b) => (a.pickDate + a.pickTime < b.pickDate + b.pickTime ? -1 : 1));
  const done = (s.orders || []).filter((o) => !['new', 'ready'].includes(o.status)).slice(0, 8);
  const row = (o, open) => (
    <div key={o.id} className="card order">
      <div className="row gap-s"><div className="grow"><b>{o.name}</b><div className="muted small">{o.ref}, <a className="link" href={telLink(o.phone)}>{prettyPhone(o.phone)}</a></div></div><OrderBadge s={o.status} /></div>
      <span className="pill warn"><Icon n="clock" /> {t('ord.pickup')}: {o.pickDate === today() ? t('today') : fmtDate(o.pickDate, me.lang, 'short')}, {fmtTime(o.pickTime, me.lang)}</span>
      {o.items.map((i, n) => { const m = s.meds.find((x) => x.id === i.medId); return <div key={n} className="disp-i"><Photo src={medImg(m)} className="thumb"><Icon n="pill" /></Photo><div className="grow"><b>{i.name}</b><div className="small">{m ? <span className={`pill xs ${medStock(m) < i.qty ? 'danger' : ''}`}>{t('inStock', { n: medStock(m) })}</span> : <span className="pill xs warn">{t('notInStock')}</span>}</div></div><b>× {i.qty}</b></div>; })}
      {o.photo && <button type="button" className="rxphoto" onClick={() => setBig(o.photo)}><img src={o.photo} alt="" /><span><Icon n="magnifying-glass-plus" /> {t('ord.photo')}</span></button>}
      {o.note && <div className="banner sm"><Icon n="note-pencil" /> {o.note}</div>}
      {open && o.status === 'new' && <Btn kind="primary" block icon="package" onClick={() => { setOrder(o.id, 'ready'); toast(t('os.ready')); }}>{t('ord.ready')}</Btn>}
      {open && o.status === 'ready' && <div className="row gap-s"><a className="btn wa grow" href={waLink(o.phone, tl(o.lang, 'waOrderReady', { name: o.name, clinic: s.clinic.name[o.lang] || s.clinic.name.en, ref: o.ref }))} target="_blank" rel="noreferrer"><Icon n="whatsapp-logo" fill /><span>{t('ord.tell')}</span></a><Btn kind="primary" className="grow" icon="seal-check" onClick={() => { setOrder(o.id, 'collected'); toast(t('os.collected')); }}>{t('ord.collected')}</Btn></div>}
      {open && <Btn kind="ghost" size="sm" icon="x" onClick={async () => { if (await ask({ title: t('med.cancelQ'), text: `${o.ref}, ${o.name}`, ok: t('med.cancel'), danger: true })) setOrder(o.id, 'cancelled'); }}>{t('med.cancel')}</Btn>}
      {!open && o.total > 0 && <div className="muted small">{t('total')}: {money(o.total)}</div>}
    </div>
  );
  return (
    <>
      {list.length ? <div className="col gap">{list.map((o) => row(o, true))}</div> : <Empty icon="package" title={t('ord.none')} text={t('ord.noneHint')} />}
      {done.length > 0 && <><h2>{t('past')}</h2><div className="col gap-s">{done.map((o) => row(o, false))}</div></>}
      {big && <Sheet title={t('ord.photo')} onClose={() => setBig(null)}><img src={big} alt="" style={{ width: '100%', borderRadius: 10 }} /></Sheet>}
    </>
  );
}

export function Inventory() {
  const s = useStore(); const me = useMe();
  const [q, setQ] = useState(''); const [flt, setFlt] = useState('all'); const [open, setOpen] = useState(null);
  const flags = s.meds.map((m) => ({ m, f: medFlag(m), st: medStock(m), near: medNearExp(m), expd: medExpired(m) }));
  const cnt = { all: flags.length, low: flags.filter((x) => x.f === 'low' || x.st <= x.m.reorder && x.st > 0).length, out: flags.filter((x) => x.st <= 0).length, near: flags.filter((x) => x.near.length).length, expired: flags.filter((x) => x.expd.length).length };
  const match = { all: () => true, low: (x) => x.st > 0 && x.st <= x.m.reorder, out: (x) => x.st <= 0, near: (x) => x.near.length > 0, expired: (x) => x.expd.length > 0 };
  const rows = flags.filter((x) => match[flt](x) && (!q || `${x.m.name} ${x.m.strength} ${x.m.cat}`.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => a.m.name.localeCompare(b.m.name));
  const value = s.meds.reduce((a, m) => a + m.batches.filter((b) => b.exp >= today()).reduce((x, b) => x + b.qty * (b.cost || 0), 0), 0);
  return (
    <>
      <div className="stats"><Stat n={cnt.low} label={t('inv.low')} icon="warning" tone={cnt.low ? 'warn' : ''} /><Stat n={cnt.out} label={t('inv.out')} icon="x-circle" tone={cnt.out ? 'danger' : ''} /><Stat n={cnt.near} label={t('inv.near')} icon="clock-countdown" tone={cnt.near ? 'warn' : ''} /><Stat n={cnt.expired} label={t('inv.expired')} icon="trash" tone={cnt.expired ? 'danger' : ''} /></div>
      <div className="row gap-s"><div className="search grow"><Icon n="magnifying-glass" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('searchMed')} aria-label={t('searchMed')} /></div><Btn kind="primary" icon="plus" onClick={() => setOpen('new')}>{t('add')}</Btn></div>
      <Chips className="scroll" value={flt} onChange={setFlt} options={['all', 'low', 'out', 'near', 'expired'].map((v) => ({ v, l: v === 'all' ? t('all') : t('inv.' + v), n: cnt[v] }))} />
      <div className="muted small">{t('inv.value')}: <b>{money(value)}</b></div>
      <div className="list card flush">
        {rows.map(({ m, f, st, near, expd }) => {
          const nextExp = [...m.batches].filter((b) => b.qty > 0 && b.exp >= today()).sort((a, b) => (a.exp < b.exp ? -1 : 1))[0];
          return (
            <button type="button" key={m.id} className="li med" onClick={() => setOpen(m.id)}>
              <Photo src={medImg(m)} className={`thumb f-${f}`}><Icon n="pill" fill /></Photo>
              <div className="grow"><b>{m.name}</b> <span className="muted">{m.strength}</span>
                <div className="muted small">{t('form.' + m.form)}, {money(m.price)}{nextExp ? `, ${t('inv.exp')} ${fmtDate(nextExp.exp, me.lang, 'med')}` : ''}</div>
                <div className="row gap-xs wrap">{st <= 0 ? <span className="pill xs danger">{t('inv.out')}</span> : st <= m.reorder ? <span className="pill xs warn">{t('inv.low')}</span> : null}{near.length > 0 && <span className="pill xs warn">{t('inv.near')}: {t('inDays', { n: daysUntil(near[0].exp) })}</span>}{expd.length > 0 && <span className="pill xs danger">{t('inv.expired')}: {expd.reduce((a, b) => a + b.qty, 0)}</span>}</div>
              </div>
              <div className="ta-r"><b className="stockn">{st}</b><div className="muted small">{t('inv.min')} {m.reorder}</div></div>
            </button>
          );
        })}
        {rows.length === 0 && <Empty icon="package" title={t('inv.none')} />}
      </div>
      {open && <MedSheet id={open} onClose={() => setOpen(null)} />}
    </>
  );
}

export function Pharmacy({ tab = 'rx' }) {
  const s = useStore();
  const pend = s.dispenses.filter((x) => x.status === 'pending').length;
  const alerts = s.meds.filter((m) => medFlag(m) !== 'ok').length;
  const tabs = [
    { id: 'rx', to: '/pharmacy/rx', icon: 'prescription', label: t('tab.rx'), badge: pend || null },
    { id: 'orders', to: '/pharmacy/orders', icon: 'shopping-bag', label: t('tab.orders'), badge: (s.orders || []).filter((o) => o.status === 'new').length || null },
    { id: 'stock', to: '/pharmacy/stock', icon: 'package', label: t('tab.stock'), badge: alerts || null },
    { id: 'sales', to: '/pharmacy/sales', icon: 'receipt', label: t('tab.sales') },
  ];
  return (
    <Shell staff tabs={tabs} active={tab} sub={t('role.pharmacy')}>
      <div className="page">
        {tab === 'rx' && <><h1>{t('rxQueue')}</h1><RxQueue /></>}
        {tab === 'orders' && <><h1>{t('ord.title')}</h1><Orders /></>}
        {tab === 'stock' && <><h1>{t('tab.stock')}</h1><Inventory /></>}
        {tab === 'sales' && <><h1>{t('tab.sales')}</h1><Sales /></>}
      </div>
    </Shell>
  );
}
