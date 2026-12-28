# Suwaya - clinic, dispensary and channelling app (front end)

A mobile-first web app for Sri Lankan doctors who run their own dispensary, channel centre or small hospital.
Everything works in Sinhala, English and Tamil. "Suwaya" and the sample clinic are placeholders: change the
name, logo, doctors and messages in **Admin > Clinic / Settings**.

## One doctor or several

The demo is set up as a **single-doctor practice**, which is how the product is sold. With one active doctor the
home page shows that doctor, the next free numbers and a Book button directly: there is no doctor search or list,
and staff screens hide the doctor picker. If a second doctor is ever added in **Admin > Doctors**, the search panel,
doctor list and filters appear automatically. For each new client: change the doctor, clinic name, photos and
letterhead in Admin, then deploy a separate copy on Vercel.

## Dispensary mode (no channelling fee)

The demo doctor's fee is 0, so the app behaves as an ordinary dispensary: no booking or consultation charge is shown
anywhere and the bill is for medicine only. The doctor can tick symptoms, optionally add pressure and other readings,
and tell the pharmacy to charge a patient less, more or nothing. The pharmacy screen works as a small POS (adjust the
amount, cash given, balance) and prints an 80 mm bill. The doctor sees each patient's medicine as soon as it is given,
marked "as prescribed" or "changed". If you set a fee above 0 in Admin > Doctors, the fee and paid/unpaid fields return.

## Photos

The demo doctors, hero pictures and medicine thumbnails are free stock photos that load from Pexels' servers
(`src/photos.js` lists every picture and its photographer). They are placeholders: upload the real doctor's
photo in **Admin > Doctors**, your own clinic pictures or a video link in **Admin > Clinic**, and medicine pack
photos in **Stock**. If a picture cannot load, the app shows the doctor's initials or an icon instead.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production build in dist/
```

## Put it on Vercel

1. Push this folder to a GitHub repository (or run `npx vercel` inside it).
2. In Vercel choose **Add New > Project**, pick the repository. Vercel detects Vite; `vercel.json` already sets
   the build command (`npm run build`) and output folder (`dist`).
3. Deploy. The app uses hash links (`/#/live`), so no rewrite rules are needed.

`npm run build:single` makes one self-contained file (`dist-single/index.html`) you can open or send directly.

## Who sees what

| Link | Who | What |
| --- | --- | --- |
| `/#/` | Patients | Photo home page with doctor search, doctor profiles, booking, live ticket, medicine pickup orders, records |
| `/#/live` | Waiting room TV / anyone | Number with the doctor now, next numbers, doctor status. `/#/live?tv=1` rotates the three languages |
| `/#/login?staff=1` | Staff | Pick a name (demo: one tap, no PIN) |
| `/#/reception` | Reception | Queue, walk-in / phone / WhatsApp bookings, WhatsApp reminders, calendar, end of day, QR posters |
| `/#/doctor` | Doctor | Queue, consultation, prescription builder, tests, referral, certificate, letterhead |
| `/#/pharmacy` | Pharmacist | Prescriptions to give, medicine pickup orders, bill, "medicine given", stock with batches and expiry |
| `/#/admin` | Owner | Doctors and session times, staff and PINs, clinic details, WhatsApp texts, backup |
| `/#/scan` | QR code target | Sends a signed-in patient to their ticket and staff to their dashboard |

Demo sign-ins: patient `0770000001` / `1234`. Staff PINs are shown in Admin > Staff.

## Important: what "real time" means in this version

This is the complete **front end**. Clinic data is kept in the browser (localStorage) and every open tab of the
same browser updates instantly (BroadcastChannel). That is enough to demonstrate the whole flow on one device:
open the patient app, reception, doctor and pharmacy in four tabs and watch them follow each other.

For several phones and computers to share one live queue you need a small backend. The app is prepared for it:
all reads and writes go through `src/store.js`. Replace `load()` / `persist()` with calls to your database
(Supabase, Firebase or your own API) and call `replaceState(serverState)` when the server pushes a change.
Before real patients use it, also move sign-in to the server (phone OTP for patients, proper staff accounts):
the demo keeps passwords and PINs in the browser, which is fine for a demo only.

## WhatsApp

Reminders use free `wa.me` links: staff tap the green button, WhatsApp opens with the message written in the
patient's language, and they press send. Texts are editable in Admin > Settings > WhatsApp messages. Fully
automatic sending would need the paid WhatsApp Business API.

## Where things are

```
src/i18n.js          every text in English, Sinhala, Tamil  (npm run check:i18n verifies nothing is missing)
src/store.js         shared state, queue and waiting-time maths, all actions
src/seed.js          sample clinic, doctors, medicines, lab tests
src/photos.js        stock photo list (replace or upload your own)
src/pages/           Site (home, doctors, medicine orders), Patient, Live, Login, Reception, Doctor, Pharmacy, Admin, Print (documents)
src/styles.css       design system
src/assets/          fonts (Figtree, Bricolage Grotesque, Noto Sans Sinhala/Tamil - SIL OFL) and Phosphor Icons (MIT)
```

Demo data refreshes every day while demo mode is on. Use **Admin > Settings > Data > Start with real patients**
to clear the samples and keep your doctors, staff, medicines and settings.

## Developer credit

The "System by Nodemor.io" strip (public home page footer, sign-in page, and Admin > Settings > System support) comes from `src/vendor.jsx`. Change the phone numbers, email or website there. The logo files are `src/assets/nodemor-light.png` (for dark backgrounds) and `src/assets/nodemor-dark.png` (for light backgrounds).
