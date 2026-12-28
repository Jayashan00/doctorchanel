// Demo data. Everything here can be edited from the Admin portal.
import { today, addDays, nowMin, fromMin, uid } from './utils.js';
import { px, HERO } from './photos.js';

export const TESTS = ['FBC (Full Blood Count)', 'ESR', 'CRP', 'FBS (Fasting Blood Sugar)', 'PPBS', 'HbA1c', 'Lipid Profile', 'UFR (Urine Full Report)', 'Urine Culture & ABST', 'Serum Creatinine', 'Blood Urea', 'Serum Electrolytes', 'SGOT / SGPT', 'TSH', 'Dengue NS1 Antigen', 'Dengue IgM / IgG', 'Blood Picture', 'Stool Full Report', 'ECG', 'Chest X-Ray', 'X-Ray (other)', 'Ultrasound Scan - Abdomen', 'Echocardiogram'];
export const REFER_TO = ['OPD - Government Hospital', 'National Hospital of Sri Lanka, Colombo', 'Colombo South Teaching Hospital, Kalubowila', 'Lady Ridgeway Hospital for Children', 'Base Hospital', 'District General Hospital', 'Medical Clinic', 'Surgical Clinic', 'ETU / Emergency Unit', 'Private Laboratory', 'Radiology Unit'];
export const SPECS = ['gp', 'paed', 'diab', 'derm', 'gyn', 'ent', 'eye', 'ortho', 'cardio', 'dental', 'ayur', 'psych'];

export const UNIT = { tab: 'tab', cap: 'cap', syr: 'ml', inh: 'puff', crm: 'app', sach: 'sach', inj: 'ml' };
export const PER_DAY = { od: 1, bd: 2, tds: 3, qid: 4, mane: 1, nocte: 1, sos: 1 };
const P = (id, name, dob, gender, phone, extra = {}) => ({ id, name, dob, gender, phone, whatsapp: phone, allergies: '', ...extra });

export function makeSeed() {
  const t = today();
  const now = Date.now();
  // The first doctor always has a session running "now", so the live queue is alive whenever the demo is opened.
  const liveStart = Math.max(0, Math.min(19 * 60 + 30, Math.round((nowMin() - 50) / 30) * 30));
  const liveEnd = Math.min(liveStart + 270, 23 * 60 + 45);
  const other = liveStart < 12 * 60 ? { id: 's2', days: [0, 1, 2, 3, 4, 5, 6], start: '16:30', end: '20:30', max: 45 } : { id: 's2', days: [0, 1, 2, 3, 4, 5, 6], start: '06:30', end: '09:00', max: 30 };
  const allDays = [0, 1, 2, 3, 4, 5, 6];

  const doctors = [
    { id: 'd1', name: { en: 'Dr. Nimal Perera', si: 'වෛද්‍ය නිමල් පෙරේරා', ta: 'வைத்தியர் நிமல் பெரேரா' }, photo: px(6762876, 480, 560), gender: 'M', exp: 22, langs: ['si', 'en'], bio: { en: 'Family doctor for adults and children, with 22 years in general practice after serving in government hospitals. Looks after fever, diabetes, blood pressure, asthma and minor injuries.', si: 'රජයේ රෝහල්වල සේවයෙන් පසු වසර 22ක් පවුල් වෛද්‍ය සේවයේ යෙදී සිටින, වැඩිහිටියන් සහ දරුවන් සඳහා වන පවුල් වෛද්‍යවරයෙකි. උණ, දියවැඩියාව, අධි රුධිර පීඩනය, ඇදුම සහ සුළු තුවාල සඳහා ප්‍රතිකාර කරයි.', ta: 'அரச வைத்தியசாலைகளில் பணியாற்றிய பின் 22 ஆண்டுகள் குடும்ப மருத்துவத்தில் அனுபவம் பெற்ற, பெரியவர்களுக்கும் குழந்தைகளுக்குமான குடும்ப வைத்தியர். காய்ச்சல், நீரிழிவு, இரத்த அழுத்தம், ஆஸ்துமா மற்றும் சிறு காயங்களுக்கு சிகிச்சை அளிக்கிறார்.' }, spec: 'gp', quals: 'MBBS (Colombo), DFM', slmc: '21458', fee: 0, avgMin: 6, room: '1', active: true, signature: '', stamp: '',
      sessions: [{ id: 's1', days: allDays, start: fromMin(liveStart), end: fromMin(liveEnd), max: 40 }, other], leave: [] },
    { id: 'd2', name: { en: 'Dr. Fathima Rizwan', si: 'වෛද්‍ය ෆාතිමා රිස්වාන්', ta: 'வைத்தியர் பாத்திமா ரிஸ்வான்' }, photo: px(38250861, 480, 560), gender: 'F', exp: 14, langs: ['ta', 'en', 'si'], bio: { en: 'Children\'s doctor for newborns to teenagers: growth and vaccination advice, fever, wheezing, allergies and feeding problems.', si: 'අලුත උපන් බිළිඳුන්ගේ සිට යෞවනයන් දක්වා ළමා රෝග වෛද්‍යවරියකි: වර්ධනය සහ එන්නත් උපදෙස්, උණ, හතිය, අසාත්මිකතා සහ ආහාර ගැටලු.', ta: 'பிறந்த குழந்தைகள் முதல் பதின்ம வயதினர் வரையான சிறுவர் நல வைத்தியர்: வளர்ச்சி மற்றும் தடுப்பூசி ஆலோசனை, காய்ச்சல், மூச்சிரைப்பு, ஒவ்வாமை மற்றும் உணவுப் பிரச்சினைகள்.' }, spec: 'paed', quals: 'MBBS, DCH, MD (Paediatrics)', slmc: '30217', fee: 2000, avgMin: 8, room: '2', active: true, signature: '', stamp: '',
      sessions: [{ id: 's1', days: [1, 2, 3, 4, 5, 6], start: '17:00', end: '20:00', max: 25 }], leave: [] },
    { id: 'd3', name: { en: 'Dr. S. Kumaran', si: 'වෛද්‍ය එස්. කුමාරන්', ta: 'வைத்தியர் எஸ். குமரன்' }, photo: px(38618417, 480, 560), gender: 'M', exp: 18, langs: ['ta', 'en', 'si'], bio: { en: 'Physician for diabetes, blood pressure, cholesterol and thyroid conditions, with long-term follow-up and medication reviews.', si: 'දියවැඩියාව, රුධිර පීඩනය, කොලෙස්ටරෝල් සහ තයිරොයිඩ් රෝග සඳහා දිගුකාලීන පසු විපරම් සහ ඖෂධ සමාලෝචන සිදු කරන කායික රෝග වෛද්‍යවරයෙකි.', ta: 'நீரிழிவு, இரத்த அழுத்தம், கொலஸ்ட்ரோல் மற்றும் தைரொய்ட் நோய்களுக்கான வைத்தியர்; நீண்டகாலப் பின்தொடர்தல் மற்றும் மருந்து மீளாய்வுகளை மேற்கொள்கிறார்.' }, spec: 'diab', quals: 'MBBS, MD (Medicine)', slmc: '18842', fee: 2500, avgMin: 10, room: '2', active: true, signature: '', stamp: '',
      sessions: [{ id: 's1', days: [0, 2, 4, 6], start: '18:00', end: '20:30', max: 15 }], leave: [] },
    { id: 'd4', name: { en: 'Dr. Anoma Wijesinghe', si: 'වෛද්‍ය අනෝමා විජේසිංහ', ta: 'வைத்தியர் அனோமா விஜேசிங்க' }, photo: px(32254665, 480, 560), gender: 'F', exp: 11, langs: ['si', 'en'], spec: 'derm', quals: 'MBBS, MD (Dermatology)', slmc: '33104', fee: 2500, avgMin: 9, room: '3', active: true, signature: '', stamp: '',
      bio: { en: 'Skin, hair and nail conditions in adults and children: eczema, acne, fungal infections, allergic rashes and psoriasis.', si: 'වැඩිහිටියන්ගේ සහ දරුවන්ගේ සම, හිසකෙස් සහ නිය රෝග: දද, කුරුලෑ, දිලීර ආසාදන, අසාත්මික කුෂ්ඨ සහ සොරියාසිස්.', ta: 'பெரியவர்கள் மற்றும் குழந்தைகளின் தோல், முடி மற்றும் நக நோய்கள்: கரப்பான், முகப்பரு, பூஞ்சைத் தொற்று, ஒவ்வாமைத் தடிப்பு மற்றும் சொரியாசிஸ்.' },
      sessions: [{ id: 's1', days: [1, 3, 6], start: '16:00', end: '18:30', max: 16 }], leave: [] },
    { id: 'd5', name: { en: 'Dr. Mahesh Gunawardena', si: 'වෛද්‍ය මහේෂ් ගුණවර්ධන', ta: 'வைத்தியர் மகேஷ் குணவர்தன' }, photo: px(38618414, 480, 560), gender: 'M', exp: 9, langs: ['si', 'en', 'ta'], spec: 'ent', quals: 'MBBS, DLO', slmc: '36790', fee: 2200, avgMin: 8, room: '3', active: true, signature: '', stamp: '',
      bio: { en: 'Ear, nose and throat problems: ear infections and wax, sinusitis, tonsillitis, hearing checks and snoring.', si: 'කන, නාසය සහ උගුර ආශ්‍රිත රෝග: කන් ආසාදන සහ කලාඳුරු, පීනස, ටොන්සිල් ප්‍රදාහය, ශ්‍රවණ පරීක්ෂා සහ ගෙරවීම.', ta: 'காது, மூக்கு, தொண்டைப் பிரச்சினைகள்: காது தொற்று மற்றும் குறும்பி, சைனஸ், டான்சில் அழற்சி, கேட்டல் பரிசோதனை மற்றும் குறட்டை.' },
      sessions: [{ id: 's1', days: [0, 2, 4, 5], start: '17:30', end: '20:00', max: 18 }], leave: [] },
  ];
  doctors.length = 1; // sold per doctor: the demo is a single-doctor practice

  const patients = [
    P('p1', 'Kasun Jayawardena', '1990-03-14', 'M', '0770000001', { allergies: 'Penicillin' }),
    P('p2', 'Nirmala Fernando', '1962-08-02', 'F', '0710000002'),
    P('p3', 'Mohamed Rizwan', '1978-11-21', 'M', '0750000003'),
    P('p4', 'Tharushi Silva', '2001-01-30', 'F', '0760000004'),
    P('p5', 'Sivapriya Nadarajah', '1985-06-11', 'F', '0770000005'),
    P('p6', 'Anura Bandara', '1955-12-05', 'M', '0720000006', { allergies: 'Aspirin' }),
    P('p7', 'Dilani Wickramasinghe', '1994-09-17', 'F', '0780000007'),
    P('p8', 'Mohamed Farook', '1970-04-09', 'M', '0740000008'),
    P('p9', 'Sanduni Perera', '2019-07-22', 'F', '0710000009'),
    P('p10', 'Kandasamy Rajendran', '1949-02-18', 'M', '0770000010'),
    P('p11', 'Chamari Herath', '1988-10-03', 'F', '0760000011'),
    P('p12', 'Ruwan Gunasekara', '1975-05-27', 'M', '0720000012'),
    P('p13', 'Ayesha Nazeer', '1998-12-12', 'F', '0750000013'),
    P('p14', 'Lakshmi Sivakumar', '1967-03-08', 'F', '0770000014'),
    P('p15', 'Sahan Jayawardena', '2017-05-19', 'M', '0770000001'),
  ];
  const pat = (id) => patients.find((p) => p.id === id);

  const B = (n, pid, status, source, extra = {}) => {
    const p = pat(pid);
    return { id: 'b' + n, ref: 'SW' + (1000 + n), token: n, doctorId: 'd1', sessionId: 's1', date: t, patientId: pid, name: p.name, dob: p.dob, gender: p.gender, phone: p.phone, whatsapp: p.whatsapp,
      source, status, paid: true, fee: 0, note: '', lang: 'si', createdAt: now - 86400000 + n * 600000, by: source === 'online' ? 'patient' : 'reception', wa: {}, ...extra };
  };
  const m = 60000;
  const bookings = [
    B(1, 'p2', 'done', 'walkin', { paid: true, checkedInAt: now - 62 * m, startedAt: now - 48 * m, endedAt: now - 42 * m, doneAt: now - 37 * m }),
    B(2, 'p3', 'done', 'phone', { paid: true, lang: 'ta', checkedInAt: now - 60 * m, startedAt: now - 42 * m, endedAt: now - 35 * m, doneAt: now - 30 * m }),
    B(3, 'p4', 'done', 'online', { paid: true, lang: 'en', checkedInAt: now - 55 * m, startedAt: now - 35 * m, endedAt: now - 29 * m, doneAt: now - 24 * m }),
    B(4, 'p6', 'done', 'walkin', { paid: true, checkedInAt: now - 50 * m, startedAt: now - 29 * m, endedAt: now - 21 * m, doneAt: now - 15 * m }),
    B(5, 'p5', 'pharmacy', 'whatsapp', { lang: 'ta', checkedInAt: now - 40 * m, startedAt: now - 21 * m, endedAt: now - 14 * m }),
    B(6, 'p7', 'pharmacy', 'online', { paid: true, checkedInAt: now - 38 * m, startedAt: now - 14 * m, endedAt: now - 8 * m }),
    B(7, 'p8', 'consulting', 'phone', { lang: 'ta', checkedInAt: now - 30 * m, startedAt: now - 3 * m }),
    B(8, 'p9', 'arrived', 'walkin', { checkedInAt: now - 22 * m, paid: true }),
    B(9, 'p10', 'arrived', 'phone', { lang: 'ta', checkedInAt: now - 15 * m }),
    B(10, 'p11', 'arrived', 'online', { checkedInAt: now - 6 * m, paid: true }),
    B(11, 'p12', 'booked', 'whatsapp', {}),
    B(12, 'p1', 'booked', 'online', { lang: 'en', note: 'Fever and cough for 3 days' }),
    B(13, 'p13', 'cancelled', 'online', { lang: 'en', cancelledAt: now - 120 * m }),
    B(14, 'p14', 'booked', 'phone', { lang: 'ta' }),
    B(15, 'p15', 'booked', 'online', { lang: 'en' }),
  ];
  // A past visit (records) and a few future bookings (calendar).
  const past = addDays(t, -21);
  bookings.push({ ...B(101, 'p1', 'done', 'online', { paid: true, lang: 'en' }), id: 'b101', token: 9, date: past, startedAt: now - 21 * 86400000, endedAt: now - 21 * 86400000 + 7 * m, doneAt: now - 21 * 86400000 + 15 * m });
  bookings.push({ ...B(102, 'p8', 'done', 'walkin', { lang: 'ta' }), id: 'b102', token: 4, date: addDays(t, -30), startedAt: now - 30 * 86400000, endedAt: now - 30 * 86400000 + 6 * m, doneAt: now - 30 * 86400000 + 12 * m });
  const tm = addDays(t, 1);
  [['p2', 'phone'], ['p6', 'walkin'], ['p11', 'online'], ['p3', 'whatsapp']].forEach(([pid, src], i) => bookings.push({ ...B(200 + i, pid, 'booked', src), token: i + 1, date: tm }));
  const d2day = [1, 2, 3, 4, 5, 6].includes(new Date().getDay()) ? t : tm;
  if (doctors.length > 1) [['p9', 'online'], ['p4', 'phone'], ['p13', 'online']].forEach(([pid, src], i) => bookings.push({ ...B(300 + i, pid, 'booked', src), doctorId: 'd2', token: i + 1, date: d2day, fee: 2000 }));

  const M = (id, name, strength, form, price, reorder, batches, cat = '') => ({ id, name, strength, form, price, reorder, cat, batches: batches.map(([qty, days, no], i) => ({ id: id + 'b' + i, no: no || `BN${String(Math.abs(days) * 7 + i * 13 + 1000).slice(0, 4)}`, exp: addDays(t, days), qty, cost: Math.round(price * 0.7 * 100) / 100 })) });
  const meds = [
    M('m1', 'Paracetamol', '500 mg', 'tab', 3, 300, [[820, 400], [500, 620]], 'Analgesic'),
    M('m2', 'Amoxicillin', '500 mg', 'cap', 18, 150, [[240, 210], [100, 45]], 'Antibiotic'),
    M('m3', 'Amoxicillin Syrup', '125 mg/5 ml', 'syr', 420, 10, [[6, 150]], 'Antibiotic'),
    M('m4', 'Co-amoxiclav', '625 mg', 'tab', 95, 60, [[84, 300]], 'Antibiotic'),
    M('m5', 'Cetirizine', '10 mg', 'tab', 6, 100, [[360, 500]], 'Antihistamine'),
    M('m6', 'Chlorpheniramine', '4 mg', 'tab', 2, 200, [[150, 20], [400, 380]], 'Antihistamine'),
    M('m7', 'Omeprazole', '20 mg', 'cap', 12, 120, [[310, 330]], 'Gastric'),
    M('m8', 'Domperidone', '10 mg', 'tab', 8, 80, [[40, 260]], 'Gastric'),
    M('m9', 'Metformin', '500 mg', 'tab', 5, 300, [[1200, 540]], 'Diabetes'),
    M('m10', 'Gliclazide', '80 mg', 'tab', 9, 150, [[420, 410]], 'Diabetes'),
    M('m11', 'Losartan', '50 mg', 'tab', 14, 200, [[640, 470]], 'Blood pressure'),
    M('m12', 'Amlodipine', '5 mg', 'tab', 7, 200, [[180, 290]], 'Blood pressure'),
    M('m13', 'Atorvastatin', '20 mg', 'tab', 22, 150, [[390, 350]], 'Cholesterol'),
    M('m14', 'Aspirin', '75 mg', 'tab', 3, 150, [[0, 200]], 'Cardiac'),
    M('m15', 'Salbutamol', '2 mg', 'tab', 2, 150, [[520, 600]], 'Respiratory'),
    M('m16', 'Salbutamol Inhaler', '100 mcg', 'inh', 950, 6, [[9, 240]], 'Respiratory'),
    M('m17', 'Prednisolone', '5 mg', 'tab', 4, 150, [[260, 75]], 'Steroid'),
    M('m18', 'Diclofenac Sodium', '50 mg', 'tab', 6, 150, [[330, 430]], 'Analgesic'),
    M('m19', 'Jeevani (ORS)', 'Sachet', 'sach', 45, 40, [[28, 190]], 'Rehydration'),
    M('m20', 'Vitamin C', '100 mg', 'tab', 2, 300, [[900, 280]], 'Vitamin'),
    M('m21', 'Famotidine', '20 mg', 'tab', 6, 120, [[200, -12], [150, 340]], 'Gastric'),
    M('m22', 'Paracetamol Syrup', '120 mg/5 ml', 'syr', 280, 12, [[22, 310]], 'Analgesic'),
    M('m23', 'Cough Syrup (Linctus)', '100 ml', 'syr', 350, 12, [[15, 60]], 'Respiratory'),
    M('m24', 'Betamethasone Cream', '15 g', 'crm', 260, 10, [[18, 365]], 'Skin'),
    M('m25', 'Clotrimazole Cream', '15 g', 'crm', 240, 10, [[4, 220]], 'Skin'),
    M('m26', 'Cefuroxime', '250 mg', 'tab', 85, 60, [[96, 330]], 'Antibiotic'),
  ];

  const rx = (medId, dose, freq, days, meal = 'after') => {
    const md = meds.find((x) => x.id === medId);
    const per = { od: 1, bd: 2, tds: 3, qid: 4, mane: 1, nocte: 1, sos: 1 }[freq];
    return { id: uid('r'), medId, name: `${md.name} ${md.strength}`, unit: UNIT[md.form] || 'tab', dose, freq, days, meal, qty: ['syr', 'inh', 'crm'].includes(md.form) ? 1 : dose * per * days, note: '' };
  };
  const C = (id, bookingId, pid, date, extra) => ({ id, bookingId, patientId: pid, doctorId: 'd1', date, ts: now, vitals: {}, complaint: '', diagnosis: '', advice: '', rx: [], tests: [], referral: null, cert: null, nextVisit: '', rxMode: 'pharmacy', ...extra });
  const consults = [
    C('c1', 'b1', 'p2', t, { complaint: 'Knee pain', diagnosis: 'Osteoarthritis', vitals: { bp: '130/80', pulse: '76', weight: '64' }, rx: [rx('m18', 1, 'bd', 5), rx('m7', 1, 'mane', 5, 'before')] }),
    C('c2', 'b2', 'p3', t, { complaint: 'Routine review', diagnosis: 'Type 2 diabetes mellitus', vitals: { bp: '140/90', pulse: '80', weight: '78' }, rx: [rx('m9', 1, 'bd', 30), rx('m11', 1, 'mane', 30)], tests: ['FBS (Fasting Blood Sugar)', 'HbA1c'] }),
    C('c3', 'b3', 'p4', t, { complaint: 'Runny nose, sneezing', diagnosis: 'Allergic rhinitis', rx: [rx('m5', 1, 'nocte', 5)] }),
    C('c4', 'b4', 'p6', t, { complaint: 'Chest tightness on exertion', diagnosis: 'For cardiology assessment', vitals: { bp: '150/95', pulse: '88' }, rx: [rx('m12', 1, 'mane', 14)], tests: ['ECG', 'Lipid Profile'], referral: { to: 'National Hospital of Sri Lanka, Colombo', reason: 'Exertional chest tightness with raised blood pressure. Kindly assess and manage.' } }),
    C('c5', 'b5', 'p5', t, { complaint: 'Sore throat and fever, 2 days', diagnosis: 'Acute tonsillitis', vitals: { temp: '38.2', pulse: '92' }, rx: [rx('m2', 1, 'tds', 5), rx('m1', 2, 'tds', 3), rx('m20', 1, 'bd', 5)] }),
    C('c6', 'b6', 'p7', t, { complaint: 'Gastritis symptoms', diagnosis: 'Dyspepsia', rxMode: 'handwritten' }),
    C('c101', 'b101', 'p1', past, { ts: now - 21 * 86400000, complaint: 'Fever, body aches', diagnosis: 'Viral fever', vitals: { temp: '38.6', bp: '120/80', pulse: '90', weight: '71' }, advice: 'Drink plenty of fluids. Return if fever continues beyond 3 days.', rx: [rx('m1', 2, 'tds', 3), rx('m19', 1, 'tds', 2), rx('m5', 1, 'nocte', 3)], tests: ['FBC (Full Blood Count)', 'Dengue NS1 Antigen'], nextVisit: addDays(past, 3) }),
    C('c102', 'b102', 'p8', addDays(t, -30), { ts: now - 30 * 86400000, complaint: 'Pressure check', diagnosis: 'Hypertension', vitals: { bp: '150/95', pulse: '84', weight: '82' }, rx: [rx('m11', 1, 'mane', 30), rx('m12', 1, 'nocte', 30)], pin: true, pinNote: 'Blood pressure patient since 2021. Monthly review. Avoid Diclofenac (gastric pain).' }),
  ];
  const Dp = (id, bookingId, consultId, mode, status, items, extra = {}) => ({ id, bookingId, consultId, mode, status, items, consultFee: 0, createdAt: now - 20 * m, ...extra });
  const itemsOf = (cid) => consults.find((c) => c.id === cid).rx.map((r) => ({ medId: r.medId, name: r.name, qty: r.qty, price: meds.find((x) => x.id === r.medId).price }));
  const tot = (it) => it.reduce((s, i) => s + i.qty * i.price, 0);
  const dispenses = ['c1', 'c2', 'c3', 'c4'].map((cid, i) => { const it = itemsOf(cid); return Dp('x' + (i + 1), 'b' + (i + 1), cid, 'digital', 'done', it, { total: tot(it), match: true, doneAt: now - (37 - i * 6) * m }); });
  dispenses.push(Dp('x5', 'b5', 'c5', 'digital', 'pending', itemsOf('c5')));
  dispenses.push(Dp('x6', 'b6', 'c6', 'handwritten', 'pending', []));
  dispenses.push(Dp('x101', 'b101', 'c101', 'digital', 'done', itemsOf('c101'), { total: tot(itemsOf('c101')), match: true, doneAt: now - 21 * 86400000 + 15 * m, createdAt: now - 21 * 86400000 }));

  dispenses.push(Dp('x102', 'b102', 'c102', 'digital', 'done', itemsOf('c102'), { total: tot(itemsOf('c102')), match: true, doneAt: now - 30 * 86400000 + 12 * m, createdAt: now - 30 * 86400000 }));
  return {
    v: 7, rev: 1, demo: true, seedDate: t, orders: [],
    clinic: {
      name: { en: 'Dr. Nimal Perera Dispensary', si: 'වෛද්‍ය නිමල් පෙරේරා බෙහෙත් ශාලාව', ta: 'வைத்தியர் நிமல் பெரேரா மருந்தகம்' },
      address: { en: 'No. 45, Temple Road, Maharagama', si: 'අංක 45, පන්සල පාර, මහරගම', ta: 'இல. 45, கோவில் வீதி, மகரகம' },
      phone: '0110000045', whatsapp: '0770000045', email: 'hello@suwaya.example', regNo: 'PHSRC/GP/0000', logo: '', mapUrl: 'https://maps.google.com/?q=Maharagama', heroVideo: '', slides: HERO.map((id) => px(id, 1400, 800)),
    },
    doctors, patients, bookings, consults, dispenses, meds,
    accounts: { '0770000001': { password: '1234' } },
    staff: [
      { id: 'u1', role: 'reception', name: 'Sachini (Reception)', pin: '1111' },
      { id: 'u2', role: 'doctor', name: 'Dr. Nimal Perera', pin: '2222', doctorId: 'd1' },
      { id: 'u3', role: 'pharmacy', name: 'Rizna (Pharmacist)', pin: '3333' },
      { id: 'u4', role: 'admin', name: 'Clinic Owner', pin: '0000' },
    ],
    sessionState: { [`d1|${t}|s1`]: { status: 'arrived', arrivedAt: now - 50 * m } },
    closedDays: {},
    notifs: [
      { id: 'n1', to: 'p:0770000001', ts: now - 50 * m, k: 'n.docArrived', p: { doctor: 'd1' }, read: false },
      { id: 'n2', to: 'r:pharmacy', ts: now - 8 * m, k: 'n.rxNew', p: { token: 5, name: 'Sivapriya Nadarajah' }, read: false },
      { id: 'n3', to: 'r:reception', ts: now - 6 * m, k: 'n.newBooking', p: { token: 15, name: 'Sahan Jayawardena' }, read: false },
    ],
    log: [
      { id: 'l1', ts: now - 50 * m, role: 'reception', who: 'Sachini (Reception)', k: 'log.session', p: { doctor: 'd1', status: 'arrived' } },
      { id: 'l2', ts: now - 14 * m, role: 'doctor', who: 'Dr. Nimal Perera', k: 'log.toPharmacy', p: { token: 5, name: 'Sivapriya Nadarajah' } },
      { id: 'l3', ts: now - 6 * m, role: 'patient', who: 'Kasun Jayawardena', k: 'log.booked', p: { token: 15, name: 'Sahan Jayawardena', source: 'online' } },
    ],
    tpl: { footer: { en: 'Get well soon. Please bring this prescription on your next visit.', si: 'ඉක්මන් සුවය ප්‍රාර්ථනා කරමු. මීළඟ වාරයේ මෙම බෙහෙත් වට්ටෝරුව රැගෙන එන්න.', ta: 'விரைவில் குணமடைய வாழ்த்துகிறோம். அடுத்த முறை இந்த மருந்துச் சீட்டைக் கொண்டு வாருங்கள்.' }, showLogo: true, showSign: true, showStamp: true, accent: '#1554A8', extra: [] },
    wa: null, // WhatsApp message templates; null = use built-in defaults (see i18n)
  };
}
