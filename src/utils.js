// Small helpers: dates, phones, WhatsApp links, money.
export const pad = (n) => String(n).padStart(2, '0');
export const ymd = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => ymd();
export const parseYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s, n) => { const d = parseYmd(s); d.setDate(d.getDate() + n); return ymd(d); };
export const toMin = (hm) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const fromMin = (m) => `${pad(Math.floor((((m % 1440) + 1440) % 1440) / 60))}:${pad(((m % 60) + 60) % 60)}`;
export const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
export const hmOf = (ts) => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

const AMPM = { en: ['AM', 'PM'], si: ['පෙ.ව.', 'ප.ව.'], ta: ['மு.ப.', 'பி.ப.'] };

// "16:30" -> "4:30 PM" / "ප.ව. 4:30" / "பி.ப. 4:30"
export function fmtTime(hm, lang = 'en') {
  if (!hm) return '';
  const [h, m] = hm.split(':').map(Number);
  const ap = AMPM[lang] || AMPM.en;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const core = `${h12}:${pad(m)}`;
  return lang === 'en' ? `${core} ${ap[h < 12 ? 0 : 1]}` : `${ap[h < 12 ? 0 : 1]} ${core}`;
}
export const fmtTs = (ts, lang) => fmtTime(hmOf(ts), lang);

const MON = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  si: ['ජනවාරි', 'පෙබරවාරි', 'මාර්තු', 'අප්‍රේල්', 'මැයි', 'ජූනි', 'ජූලි', 'අගෝස්තු', 'සැප්තැම්බර්', 'ඔක්තෝබර්', 'නොවැම්බර්', 'දෙසැම්බර්'],
  ta: ['ஜனவரி', 'பெப்ரவரி', 'மார்ச்', 'ஏப்ரல்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆகஸ்ட்', 'செப்டம்பர்', 'ஒக்டோபர்', 'நவம்பர்', 'டிசம்பர்'],
};
const MON_S = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  si: ['ජන', 'පෙබ', 'මාර්', 'අප්‍රේ', 'මැයි', 'ජූනි', 'ජූලි', 'අගෝ', 'සැප්', 'ඔක්', 'නොවැ', 'දෙසැ'],
  ta: ['ஜன', 'பெப்', 'மார்', 'ஏப்', 'மே', 'ஜூன்', 'ஜூலை', 'ஆக', 'செப்', 'ஒக்', 'நவ', 'டிச'],
};
const WD = {
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  si: ['ඉරිදා', 'සඳුදා', 'අඟහරුවාදා', 'බදාදා', 'බ්‍රහස්පතින්දා', 'සිකුරාදා', 'සෙනසුරාදා'],
  ta: ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி'],
};
const WD_S = { en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], si: ['ඉරි', 'සඳු', 'අඟ', 'බදා', 'බ්‍රහ', 'සිකු', 'සෙන'], ta: ['ஞா', 'தி', 'செ', 'பு', 'வி', 'வெ', 'ச'] };

// Dates written the way each language writes them (no dependence on the phone's locale data).
export function fmtDate(s, lang = 'en', style = 'long') {
  if (!s) return '';
  const d = typeof s === 'string' ? parseYmd(s) : new Date(s);
  const L = MON[lang] ? lang : 'en';
  const day = d.getDate(), m = d.getMonth(), y = d.getFullYear(), w = d.getDay();
  if (style === 'wd') return WD_S[L][w];
  if (style === 'mon') return MON_S[L][m];
  if (style === 'month') return L === 'si' ? `${y} ${MON[L][m]}` : `${MON[L][m]} ${y}`;
  if (style === 'med') return L === 'si' ? `${y} ${MON_S[L][m]} ${day}` : `${day} ${MON_S[L][m]} ${y}`;
  if (style === 'short') return L === 'si' ? `${MON_S[L][m]} ${day}` : `${day} ${MON_S[L][m]}`;
  if (style === 'full') return L === 'si' ? `${y} ${MON[L][m]} ${day}` : `${day} ${MON[L][m]} ${y}`;
  return L === 'si' ? `${MON[L][m]} ${day}, ${WD[L][w]}` : L === 'ta' ? `${day} ${MON[L][m]}, ${WD[L][w]}` : `${WD[L][w]}, ${day} ${MON[L][m]}`;
}

// Age from date of birth -> { y, m }
export function ageOf(dob) {
  if (!dob) return null;
  const b = parseYmd(dob), n = new Date();
  let y = n.getFullYear() - b.getFullYear(), m = n.getMonth() - b.getMonth();
  if (n.getDate() < b.getDate()) m--;
  if (m < 0) { y--; m += 12; }
  return { y: Math.max(0, y), m: Math.max(0, m) };
}
export const dobFromAge = (years) => { const d = new Date(); d.setFullYear(d.getFullYear() - Number(years || 0)); return ymd(d); };

// Sri Lankan numbers: keep what the user typed for display, normalise for links.
export const digits = (p) => String(p || '').replace(/\D/g, '');
export function localPhone(p) { // -> 0771234567
  let d = digits(p);
  if (d.startsWith('0094')) d = d.slice(4); else if (d.startsWith('94') && d.length >= 11) d = d.slice(2);
  if (d.length === 9) d = '0' + d;
  return d;
}
export const intlPhone = (p) => '94' + localPhone(p).replace(/^0/, '');
export const validPhone = (p) => /^0\d{9}$/.test(localPhone(p));
export const prettyPhone = (p) => { const d = localPhone(p); return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d; };
export const waLink = (phone, text) => `https://wa.me/${intlPhone(phone)}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
export const telLink = (p) => `tel:+${intlPhone(p)}`;

export const money = (n) => 'Rs. ' + Number(n || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fill = (tpl, p = {}) => String(tpl).replace(/\{(\w+)\}/g, (_, k) => (p[k] ?? ''));
export const daysUntil = (dateStr) => Math.round((parseYmd(dateStr) - parseYmd(today())) / 86400000);
export const appUrl = (hash = '') => { try { return location.origin + location.pathname + hash; } catch { return hash; } };

export function readImage(file, maxSize = 420) {
  // Resize an uploaded image (logo, signature, stamp) and return a data URL.
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onerror = rej;
    fr.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, maxSize / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(maxSize > 500 ? c.toDataURL('image/jpeg', 0.82) : c.toDataURL('image/png'));
      };
      img.onerror = rej;
      img.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

export function downloadFile(name, text, type = 'text/plain') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
