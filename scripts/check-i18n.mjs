// Fails if any text key used in the code is missing, or is empty in English, Sinhala or Tamil.
import fs from 'node:fs';
import path from 'node:path';
import { KEYS } from '../src/i18n.js';

const files = [];
const walk = (d) => fs.readdirSync(d).forEach((f) => { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(jsx?|mjs)$/.test(f)) files.push(p); });
walk('src');
const src = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const used = new Set();
for (const m of src.matchAll(/\b(?:t|T|tl)\((?:[a-zA-Z0-9_.]+, )?'([a-zA-Z0-9_.]+)'(?!\s*\+)/g)) used.add(m[1]);
for (const m of src.matchAll(/'((?:n|log|know|qr|doc|ref|cert|nv|tpl|adm|roleDesc|role|trk|rep|inv|err|act|st|ss|ssBtn|src|wa|freq|meal|unit|form|mode|spec|tab|flt|ph|hero|svc|board|dx|chg|pos|how|os|med|ord|sort|f)\.[a-zA-Z0-9]+)'/g)) used.add(m[1]);
['gm', 'ga', 'ge', 'male', 'female', 'qrPoster', 'ticketTitle', 'waOrderReady', 'os.new', 'os.ready', 'os.collected', 'os.cancelled', 'chg.0', 'chg.-25', 'chg.-50', 'chg.-100', 'chg.25', 'dx.fever', 'dx.cough', 'dx.cold', 'dx.pain', 'dx.head', 'dx.gastric', 'dx.wheeze', 'dx.loose', 'dx.bp', 'dx.sugar', 'dx.wound'].forEach((k) => used.add(k));
const prefixes = { st: ['booked', 'arrived', 'consulting', 'pharmacy', 'done', 'cancelled', 'noshow'], src: ['walkin', 'phone', 'whatsapp', 'online'], ss: ['scheduled', 'onway', 'arrived', 'break', 'ended', 'cancelled'], freq: ['od', 'bd', 'tds', 'qid', 'mane', 'nocte', 'sos'], form: ['tab', 'cap', 'syr', 'inh', 'crm', 'sach', 'inj'], unit: ['tab', 'cap', 'ml', 'puff', 'app', 'sach'], role: ['patient', 'reception', 'doctor', 'pharmacy', 'admin'], err: ['closed', 'full', 'dup', 'unknown'], inv: ['low', 'out', 'near', 'expired'] };
Object.entries(prefixes).forEach(([p, l]) => l.forEach((x) => used.add(`${p}.${x}`)));
let bad = 0;
for (const k of used) { if (!KEYS[k]) { console.log('MISSING', k); bad++; } }
for (const [k, v] of Object.entries(KEYS)) {
  if (v.length !== 3 || v.some((x) => !x || !x.trim())) { console.log('INCOMPLETE', k); bad++; }
  const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
  if (ph(v[0]) !== ph(v[1]) || ph(v[0]) !== ph(v[2])) { console.log('PLACEHOLDER MISMATCH', k); bad++; }
  if (!used.has(k)) console.log('unused', k);
}
console.log(`${Object.keys(KEYS).length} keys x 3 languages, ${bad} problems`);
process.exit(bad ? 1 : 0);
