/* ECOFe app — interface, storage, simulation, deposits, map, demo.
   All calculations go through window.ECO (js/core.js). */
(() => {
'use strict';
const E = window.ECO, IT = window.ECO_IT || {};
const $ = s => document.querySelector(s);
const app = $('#app');

/* =========================================================
   Storage (swap this object for a server/database adapter)
   ========================================================= */
const KEY = 'ecofe.v2', OLD = 'ferrarago.v1';
let MEMO = null;
const store = {
  load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return MEMO; } },
  save(db) { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { MEMO = db; } },
  legacy() { try { return JSON.parse(localStorage.getItem(OLD) || 'null'); } catch (e) { return null; } }
};

const DEF = {
  whRate: 5, capWh: 50, genEff: 0.65, chargeEff: 0.9, mechW: 40, targetKmh: 18, minDepositWh: 5,
  co2: 0.16, expiry: 'never', levels: { bronze: 50, silver: 150, gold: 300, platinum: 500 },
  challengeBonus: 100, welcomeBonus: 50, chWh: 100, chDeposits: 2, chKm: 25,
  pointValue: 0.01, elecPrice: 0.25, transferLoss: 10,
  devices: { led: 30, sensor: 2, small: 10, usb: 15 },
  maxWalkKmh: 8, maxCycleKmh: 35, stride: 0.75, adminPin: '2026'
};
const SCHOOLS = ['Liceo delle Mura', 'Istituto Po di Volano', 'Liceo Diamanti', 'Istituto Castello', 'Collegio Ercole I', '—'];
const HOODS = ['Centro storico', 'Giardino', 'Arianuova', 'Barco', 'Doro', 'Krasnodar', 'Via Bologna', 'Pontelagoscuro', 'Porotto', '—'];
const COLORS = ['#2f6a4b', '#1f4d36', '#5b6fa8', '#c27a2c', '#c75b7a', '#7b8f3a', '#8a5a3b', '#3f8f8a'];
const CATS = {
  restaurant: { ic: 'utensils', c: '#a8553a' }, cafe: { ic: 'coffee', c: '#8a5a3b' }, clothing: { ic: 'shirt', c: '#5b6fa8' },
  supermarket: { ic: 'shopping-cart', c: '#7b8f3a' }, local: { ic: 'store', c: '#3f8f8a' }, surplus: { ic: 'croissant', c: '#c27a2c' },
  transport: { ic: 'bus', c: '#2f6a4b' }, bike: { ic: 'wrench', c: '#1f4d36' }
};
const STATIONS = [
  { id: 'ST-CAS', name: 'Castello Estense', addr: 'Largo Castello', lat: 44.8378, lng: 11.6192, hours: '07:00–22:00', slots: 8, slotsFree: 5, eff: 0.93, inv: 6 },
  { id: 'ST-FS', name: 'Stazione di Ferrara', addr: 'Piazzale della Stazione', lat: 44.8431, lng: 11.6063, hours: '00:00–24:00', slots: 12, slotsFree: 9, eff: 0.92, inv: 9 },
  { id: 'ST-TT', name: 'Piazza Trento e Trieste', addr: 'Piazza Trento e Trieste', lat: 44.8352, lng: 11.6209, hours: '07:00–23:00', slots: 6, slotsFree: 1, eff: 0.91, inv: 2 },
  { id: 'ST-MAS', name: 'Parco Massari', addr: 'Corso Porta Mare', lat: 44.8433, lng: 11.6254, hours: '08:00–20:00', slots: 6, slotsFree: 4, eff: 0.93, inv: 4 },
  { id: 'ST-UNI', name: 'Università di Ferrara', addr: 'Via Ludovico Ariosto', lat: 44.8404, lng: 11.6183, hours: '07:30–20:00', slots: 10, slotsFree: 7, eff: 0.92, inv: 7 },
  { id: 'ST-ANG', name: 'Mura · Porta degli Angeli', addr: 'Rampari di Belfiore', lat: 44.8517, lng: 11.6238, hours: '07:00–21:00', slots: 6, slotsFree: 6, eff: 0.9, inv: 3 },
  { id: 'ST-PAO', name: 'Mura · Porta Paola', addr: 'Piazza Travaglio', lat: 44.8305, lng: 11.6158, hours: '07:00–21:00', slots: 6, slotsFree: 2, eff: 0.9, inv: 0, maint: 'Charging module under maintenance' },
  { id: 'ST-BOL', name: 'Ciclabile Via Bologna', addr: 'Via Bologna', lat: 44.8236, lng: 11.6094, hours: '06:00–22:00', slots: 8, slotsFree: 6, eff: 0.91, inv: 4 }
];
const REWARDS = [
  { id: 'r1', biz: 'Caffè Sotto le Mura', cat: 'cafe', title: { en: 'Cappuccino + cornetto', it: 'Cappuccino + cornetto' }, cost: 100, stock: 30, addr: 'Corso Porta Mare', days: 45, cond: { en: 'One per visit. Not valid with other offers.', it: 'Uno per visita. Non cumulabile con altre offerte.' } },
  { id: 'r2', biz: 'Forno Pane Vivo', cat: 'surplus', title: { en: 'Surprise bag of today’s unsold bread', it: 'Sacchetto sorpresa di pane invenduto' }, cost: 150, stock: 5, addr: 'Via Garibaldi', days: 20, pickup: '18:30–19:30', cond: { en: 'Collect during the pick-up window on the day of redemption or the next day.', it: 'Ritiro nella fascia indicata, il giorno stesso o quello successivo.' } },
  { id: 'r3', biz: 'Linea urbana (bus)', cat: 'transport', title: { en: '24-hour city bus ticket', it: 'Biglietto bus urbano 24 ore' }, cost: 300, stock: 50, addr: 'Ferrara urban network', days: 60, cond: { en: 'Show the QR code to the driver before travelling. Simulated partnership.', it: 'Mostra il QR all’autista prima di salire. Partnership simulata.' } },
  { id: 'r4', biz: 'Ciclofficina Ruota Libera', cat: 'bike', title: { en: 'Free bike service and brake check', it: 'Revisione bici e controllo freni gratuiti' }, cost: 500, stock: 10, addr: 'Via Bologna', days: 60, cond: { en: 'Book 24 hours in advance. Parts not included.', it: 'Prenota 24 ore prima. Ricambi esclusi.' } },
  { id: 'r5', biz: 'Supermercato Km Zero', cat: 'supermarket', title: { en: '€5 off a €30 shop', it: '5 € di sconto su una spesa di 30 €' }, cost: 400, stock: 25, addr: 'Viale Cavour', days: 30, cond: { en: 'Minimum spend €30. Excludes alcohol and tobacco.', it: 'Spesa minima 30 €. Esclusi alcolici e tabacchi.' } },
  { id: 'r6', biz: 'Osteria del Cappellaccio', cat: 'restaurant', title: { en: '20% off dinner for two', it: '20% di sconto su una cena per due' }, cost: 600, stock: 8, addr: 'Via delle Volte', days: 40, cond: { en: 'Monday to Thursday. Booking required.', it: 'Dal lunedì al giovedì. Prenotazione obbligatoria.' } },
  { id: 'r7', biz: 'Sartoria Verde', cat: 'clothing', title: { en: '15% off sustainable clothing', it: '15% di sconto su abbigliamento sostenibile' }, cost: 450, stock: 15, addr: 'Via Mazzini', days: 50, cond: { en: 'On full-price items only.', it: 'Solo su articoli a prezzo pieno.' } },
  { id: 'r8', biz: 'Mercato Arianuova', cat: 'surplus', title: { en: 'Surprise box of seasonal vegetables', it: 'Cassetta sorpresa di verdura di stagione' }, cost: 350, stock: 6, addr: 'Viale Cavour', days: 25, pickup: '17:00–19:00', cond: { en: 'Contents vary with what is left that day.', it: 'Il contenuto dipende da ciò che resta quel giorno.' } },
  { id: 'r9', biz: 'Libreria Pagine al Sole', cat: 'local', title: { en: '10% off any book', it: '10% di sconto su un libro' }, cost: 250, stock: 20, addr: 'Via Saraceno', days: 60, cond: { en: 'One book per voucher.', it: 'Un libro per buono.' } }
];
const SAMPLES = [['Marco B.', 'Giardino', 'Liceo Diamanti', 2.1, '#5b6fa8'], ['Sofia R.', 'Centro storico', 'Liceo delle Mura', 1.8, '#c75b7a'], ['Luca P.', 'Arianuova', 'Istituto Po di Volano', 1.45, '#c27a2c'], ['Chiara M.', 'Doro', 'Istituto Castello', 1.2, '#3f8f8a'], ['Matteo G.', 'Via Bologna', 'Collegio Ercole I', 1.0, '#7b8f3a'], ['Elena F.', 'Krasnodar', 'Liceo Diamanti', 0.8, '#8a5a3b'], ['Davide T.', 'Barco', 'Istituto Po di Volano', 0.6, '#2f6a4b'], ['Anna L.', 'Giardino', 'Liceo delle Mura', 0.45, '#1f4d36'], ['Pietro C.', 'Porotto', 'Istituto Castello', 0.3, '#c27a2c']];
const WALLS = [[44.8519, 11.6241], [44.8503, 11.6318], [44.8481, 11.6380], [44.8430, 11.6404], [44.8372, 11.6393], [44.8323, 11.6350], [44.8293, 11.6268], [44.8283, 11.6190], [44.8301, 11.6128], [44.8337, 11.6083], [44.8382, 11.6064], [44.8424, 11.6082], [44.8470, 11.6122], [44.8504, 11.6180]];
const VOLANO = [[44.8268, 11.6000], [44.8283, 11.6110], [44.8290, 11.6220], [44.8300, 11.6330], [44.8318, 11.6440]];
const STREETS = [[[44.8378, 11.6197], [44.8519, 11.6241]], [[44.8372, 11.6205], [44.8372, 11.6390]], [[44.8378, 11.6190], [44.8431, 11.6063]], [[44.8427, 11.6214], [44.8455, 11.6390]], [[44.8352, 11.6209], [44.8305, 11.6158]], [[44.8305, 11.6158], [44.8236, 11.6094]]];

/* =========================================================
   Database: load, migrate, seed
   ========================================================= */
let DB = store.load();
const now = () => Date.now() + ((DB && DB.clockOffset) || 0);
const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let r = Math.imul(seed ^ seed >>> 15, 1 | seed); r = r + Math.imul(r ^ r >>> 7, 61 | r) ^ r; return ((r ^ r >>> 14) >>> 0) / 4294967296; };
const rid = (p, n = 6, r = Math.random) => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = p; for (let i = 0; i < n; i++) s += A[Math.floor(r() * A.length)]; return s; };
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

function fresh() {
  return { v: 2, lang: ((navigator.language || 'en').slice(0, 2) === 'it' ? 'it' : 'en'), session: null, clockOffset: 0, secret: rid('', 16), consent: false,
    settings: JSON.parse(JSON.stringify(DEF)), users: {}, bikes: {}, batteries: {}, rides: [], journeys: [], deposits: [], ledger: [], vouchers: [], issues: [],
    stations: [], rewards: [], rankHistory: {}, community: {}, lastMonth: null, seeded: false };
}
function seedWorld(db) {
  const t = Date.now(), r = rng(9091);
  db.stations = STATIONS.map(s => ({ ...s, collectedWh: 0, deposits: 0 }));
  db.stations.forEach(syncStation);
  for (const s of db.stations) for (let i = 0; i < s.inv; i++) { const b = newBattery('station:' + s.id, db.settings.capWh, r); b.health = 88 + Math.round(r() * 12); b.cycles = Math.round(r() * 180); db.batteries[b.id] = b; }
  db.rewards = REWARDS.map(x => ({ ...x, expires: t + x.days * 864e5 }));
  // sample citizens with deposits over the last four months
  SAMPLES.forEach(([name, hood, school, f, color], i) => {
    const u = { id: 'sample-' + i, name, email: '', hood, school, color, created: t - 200 * 864e5, sample: true, claims: {} };
    db.users[u.id] = u;
    const b = newBattery(u.id, db.settings.capWh, r); db.batteries[b.id] = b;
    for (let m = 3; m >= 0; m--) {
      const start = E.monthStart(E.romeTime(+E.monthKey(t).slice(0, 4), +E.monthKey(t).slice(5) - m, 15));
      const end = m === 0 ? t : E.nextMonthStart(start);
      const days = (end - start) / 864e5, n = Math.round(f * 1.6 * days / 3.4);
      for (let k = 0; k < n; k++) {
        const when = start + r() * (end - start - 36e5);
        const st = db.stations[Math.floor(r() * db.stations.length)];
        const before = E.r2(26 + r() * 22), tr = E.transfer(before, st.eff, (r() - 0.5) * 0.01), pts = E.pointsForWh(tr.delivered, db.settings.whRate);
        const id = E.txId(when, r);
        db.deposits.push({ id, uid: u.id, batteryId: b.id, stationId: st.id, t: when, before: tr.before, delivered: tr.delivered, lost: tr.lost, pts, rate: db.settings.whRate, meter: 'simulated', exchange: false, sample: true });
        db.ledger.push({ id: 'L-' + id, uid: u.id, t: when, kind: 'energy', pts, ref: id });
        db.journeys.push({ id: uid(), uid: u.id, type: 'cycle', start: when - 40 * 6e4, end: when - 5 * 6e4, dur: 35, km: E.r2(6 + r() * 6), steps: 0, source: 'sample' });
      }
    }
  });
  db.seeded = true;
}
function newBattery(owner, capWh, r = Math.random) {
  return { id: rid('ECOFE-BAT-', 6, r), owner, capWh, stored: 0, health: 100, cycles: 0, connected: false, deposited: false, maintenance: false, chargeSeq: 0, depositSeq: -1, registered: Date.now(), sim: true, history: [] };
}
function genDemo(db) {
  const t = now(), r = rng(31337);
  const u = { id: 'demo', name: 'Giulia', email: 'demo@ecofe.app', hash: '', hood: 'Giardino', school: 'Liceo delle Mura', color: '#2f6a4b', created: t - 120 * 864e5, claims: {}, demo: true, lastMonth: E.monthKey(t) };
  db.users.demo = u;
  const bike = { id: 'ECOFE-ATT-DEMO01', uid: 'demo', name: 'City bike', model: 'ECOFe universal hub generator (concept)', registered: t - 110 * 864e5, sim: true };
  db.bikes[bike.id] = bike; u.bikeId = bike.id;
  const b = newBattery('demo', db.settings.capWh, r); b.id = 'ECOFE-BAT-DEMO01'; b.health = 97.4; b.cycles = 23; b.connected = true; b.registered = t - 110 * 864e5;
  db.batteries[b.id] = b; u.batteryId = b.id;
  const ms = E.monthStart(t), ok = db.stations.filter(s => s.status !== 'unavailable');
  // past rides and deposits (last ~70 days)
  let stored = 0;
  for (let d = 70; d >= 0; d--) {
    const day = E.dayStart(t - d * 864e5);
    if (r() < 0.62) {
      const start = day + (8 + r() * 9) * 36e5; if (start > t - 2 * 36e5) continue;
      const kmh = 15 + r() * 5, dur = 20 + r() * 45, km = kmh * dur / 60, mech = 30 + r() * 20, pe = mech * db.settings.genEff, gen = pe * dur / 60;
      const c = E.charge(stored, gen, db.settings.chargeEff, E.effectiveCapacity(b.capWh, b.health));
      stored = c.stored; b.chargeSeq++;
      db.rides.push({ id: 'R-' + uid(), uid: 'demo', batteryId: b.id, bikeId: bike.id, start, end: start + dur * 6e4, simSec: dur * 60, km: E.r2(km), avgKmh: E.r2(kmh), mechWh: E.r2(mech * dur / 60), genWh: E.r2(gen), addedWh: E.r2(c.added), chargeLoss: E.r2(c.chargeLoss), rejected: E.r2(c.rejected), source: 'simulated', params: { mechW: E.r2(mech), genEff: db.settings.genEff, chargeEff: db.settings.chargeEff }, samples: [] });
      b.history.push({ t: start + dur * 6e4, kind: 'charge', wh: E.r2(c.added) });
      if (stored > 34 && d > 0) {
        const st = ok[Math.floor(r() * ok.length)], when = start + dur * 6e4 + 20 * 6e4, tr = E.transfer(stored, st.eff, (r() - 0.5) * 0.01), pts = E.pointsForWh(tr.delivered, db.settings.whRate), id = E.txId(when, r);
        db.deposits.push({ id, uid: 'demo', batteryId: b.id, stationId: st.id, t: when, before: tr.before, delivered: tr.delivered, lost: tr.lost, pts, rate: db.settings.whRate, meter: 'simulated', exchange: false });
        db.ledger.push({ id: 'L-' + id, uid: 'demo', t: when, kind: 'energy', pts, ref: id });
        b.history.push({ t: when, kind: 'deposit', wh: tr.delivered, ref: id }); b.depositSeq = b.chargeSeq; stored = 0;
      }
    }
  }
  b.stored = E.r2(Math.max(stored, 31.4)); if (b.depositSeq === b.chargeSeq) b.chargeSeq++;
  const v1 = REWARDS[0]; issueVoucher(db, u, db.rewards.find(x => x.id === v1.id), Math.max(ms + 36e5, t - 3 * 864e5));
  db.journeys.push({ id: uid(), uid: 'demo', type: 'walk', start: t - 2 * 864e5, end: t - 2 * 864e5 + 35 * 6e4, dur: 35, steps: 4200, km: 3.15, kmEst: true, source: 'manual' });
}
function migrateLegacy(db) {
  const old = store.legacy(); if (!old || !old.users) return 0;
  let n = 0;
  for (const o of Object.values(old.users)) {
    if (o.demo || db.users[o.id]) continue;
    const u = { id: o.id, name: o.name, email: o.email, hash: o.hash, hood: o.hood, school: '—', color: o.color || COLORS[0], created: o.created || Date.now(), claims: {}, lastMonth: E.monthKey(now()), legacy: true };
    db.users[u.id] = u; n++;
    for (const a of o.acts || []) db.journeys.push({ id: a.id || uid(), uid: u.id, type: a.type, start: a.start, end: a.end, dur: a.dur, steps: a.steps || 0, km: a.km || 0, kmEst: a.kmEst, source: a.source === 'manual' ? 'manual' : a.source === 'sim' ? 'simulated' : 'gps' });
    for (const v of o.vouchers || []) db.vouchers.push({ id: v.id, uid: u.id, code: v.code, sig: null, rid: v.rid, title: v.title, biz: v.biz, cat: 'local', cost: v.cost, t: v.t, exp: v.exp, used: v.used, usedAt: v.usedAt, addr: v.addr || '', legacy: true });
    const mk = (() => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); })();
    const bal = (o.ledger || []).filter(l => { const d = new Date(l.t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') === mk; }).reduce((a, l) => a + l.pts, 0);
    if (bal > 0) db.ledger.push({ id: 'L-legacy-' + u.id, uid: u.id, t: Date.now(), kind: 'promo', pts: bal, ref: 'legacy', label: 'legacy' });
  }
  return n;
}
let MIGRATED = 0;
if (!DB || DB.v !== 2) { const lang = DB && DB.lang; DB = fresh(); if (lang) DB.lang = lang; MIGRATED = migrateLegacy(DB); }
DB.settings = { ...JSON.parse(JSON.stringify(DEF)), ...DB.settings, levels: { ...DEF.levels, ...(DB.settings || {}).levels }, devices: { ...DEF.devices, ...(DB.settings || {}).devices } };
if (!DB.seeded) seedWorld(DB);
if (!DB.lastMonth) DB.lastMonth = E.monthKey(now());
if (!DB.v3) { const tt = DB.stations.find(s => s.id === 'ST-TT'); if (tt) tt.session = { uid: 'sample-3', since: Date.now(), last: Date.now(), fixed: true, deposits: [] }; for (const b of Object.values(DB.batteries)) if (!b.gps) { const s = b.owner.startsWith('station:') && DB.stations.find(x => 'station:' + x.id === b.owner); b.gps = s ? { lat: s.lat, lng: s.lng, t: Date.now() } : { lat: 44.832 + Math.random() * 0.016, lng: 11.608 + Math.random() * 0.026, t: Date.now() - Math.random() * 36e5 }; } DB.v3 = true; }
DB.stations.forEach(s => { if (s.session && !s.session.fixed && Date.now() - s.session.last > 15 * 60e3) s.session = null; });
const save = () => store.save(DB);
save();

/* =========================================================
   Helpers
   ========================================================= */
const S = () => DB.settings;
function t(k, en, v) { let s = DB.lang === 'it' && IT[k] ? IT[k] : en; if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]); return s; }
const loc = () => DB.lang === 'it' ? 'it-IT' : 'en-GB';
const nf = (n, d = 0) => Number(n || 0).toLocaleString(loc(), { maximumFractionDigits: d, minimumFractionDigits: d });
const TZ = { timeZone: 'Europe/Rome' };
const fD = (ts, o = { day: 'numeric', month: 'short' }) => new Date(ts).toLocaleDateString(loc(), { ...o, ...TZ });
const fT = ts => new Date(ts).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', ...TZ });
const fDT = ts => fD(ts, { day: 'numeric', month: 'short', year: 'numeric' }) + ' ' + fT(ts);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ic = (n, c = '') => `<i data-lucide="${n}" class="ic ${c}"></i>`;
const coin = () => `<span class="coin">${ic('zap')}</span>`;
const sum = (a, f) => a.reduce((x, y) => x + ((typeof f === 'string' ? y[f] : f(y)) || 0), 0);
const fWh = wh => wh >= 1000 ? nf(wh / 1000, 2) + ' kWh' : nf(wh, 1) + ' Wh';
const pad = n => String(n).padStart(2, '0');
const tl = x => typeof x === 'string' ? x : (x[DB.lang] || x.en);
const hav = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const monthName = mk => { const [y, m] = mk.split('-').map(Number); return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' }); };
async function sha(s) { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join(''); } catch (e) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ('00000000' + (h >>> 0).toString(16)).slice(-8) + 'fallback'; } }

/* =========================================================
   Domain selectors
   ========================================================= */
const me = () => DB.users[DB.session] || null;
const curMonth = () => E.monthKey(now());
const LV = () => [{ k: 'bronze', min: S().levels.bronze, c: '#b87a4b', ic: 'medal' }, { k: 'silver', min: S().levels.silver, c: '#8f9b98', ic: 'medal' }, { k: 'gold', min: S().levels.gold, c: '#d4a02c', ic: 'award' }, { k: 'platinum', min: S().levels.platinum, c: '#4f8f8b', ic: 'crown' }];
const lvName = k => ({ bronze: t('lv_b', 'Bronze'), silver: t('lv_s', 'Silver'), gold: t('lv_g', 'Gold'), platinum: t('lv_p', 'Platinum') }[k] || t('lv_none', 'Starter'));
const lvTag = wh => { const l = E.levelFor(wh, LV()).cur; return `<span class="lvl" style="background:${l ? l.c : '#9aa39f'}">${lvName(l && l.k)}</span>`; };
const deps = u => DB.deposits.filter(d => d.uid === u.id);
const depsM = (u, mk = curMonth()) => deps(u).filter(d => E.monthKey(d.t) === mk);
const myLedger = u => DB.ledger.filter(l => l.uid === u.id);
const balanceOf = u => E.balance(myLedger(u), S().expiry, now());
const bikeOf = u => DB.bikes[u.bikeId] || null;
const myBatts = u => Object.values(DB.batteries).filter(b => b.owner === u.id && !b.retired);
const activeBatt = u => { const b = DB.batteries[u.batteryId]; return b && b.owner === u.id && !b.retired ? b : null; };
const effCap = b => E.effectiveCapacity(b.capWh, b.health);
const bStored = b => (R.on && R.bid === b.id) ? R.st.stored : b.stored;
const bState = b => b ? E.batteryState({ ...b, stored: bStored(b) }, { charging: R.on && !R.paused && R.bid === b.id, minDeposit: S().minDepositWh }) : 'none';
const ridesOf = u => DB.rides.filter(r => r.uid === u.id);
const kmIn = (u, from = 0, to = Infinity) => sum(ridesOf(u).filter(r => r.start >= from && r.start < to), 'km') + sum(DB.journeys.filter(j => j.uid === u.id && j.type === 'cycle' && j.start >= from && j.start < to), 'km');
const kmAll = (u, from = 0, to = Infinity) => kmIn(u, from, to) + sum(DB.journeys.filter(j => j.uid === u.id && j.type === 'walk' && j.start >= from && j.start < to), 'km');
function syncStation(s) { const live = E.sessionLive(s, now()); if (s.session && !live) s.session = null; s.status = s.maint ? 'unavailable' : (live || s.slotsFree <= 1 ? 'busy' : 'available'); return s; }
const stationInv = s => Object.values(DB.batteries).filter(b => b.owner === 'station:' + s.id && !b.maintenance);
const stationWh = s => E.r2(sum(DB.deposits.filter(d => d.stationId === s.id), 'delivered'));
const rankOf = (u, mk = curMonth()) => { const r = E.ranking(DB, mk, 'user'); const i = r.findIndex(x => x.key === u.id); return { pos: i + 1, of: r.length, row: r[i] }; };
const userName = id => (DB.users[id] || {}).name || '—';
function community(mk) {
  const D = mk ? DB.deposits.filter(d => E.monthKey(d.t) === mk) : DB.deposits;
  const from = mk ? E.romeTime(+mk.slice(0, 4), +mk.slice(5), 1) : 0, to = mk ? E.nextMonthStart(from) : Infinity;
  const km = sum(DB.rides.filter(r => r.start >= from && r.start < to), 'km') + sum(DB.journeys.filter(j => j.start >= from && j.start < to), 'km');
  const active = new Set([...D.map(d => d.uid), ...DB.rides.filter(r => r.start >= from && r.start < to).map(r => r.uid)]);
  return { wh: E.r2(sum(D, 'delivered')), lost: E.r2(sum(D, 'lost')), deposits: D.length, km, co2: km * S().co2, active: active.size, businesses: new Set(DB.rewards.map(r => r.biz)).size, stations: DB.stations.length, pts: sum(D, 'pts') };
}

/* =========================================================
   UI state, sheets, toasts, icons
   ========================================================= */
const V = { view: 'home', authTab: 'login', eTab: 'ride', chart: 'gen', rTab: 'market', rCat: 'all', bTab: 'user', bMonth: null, sTab: 'phy', mTab: 'over', muniOk: false, loc: null, focus: null, hist: 'all', depFrom: null };
const R = { on: false };
let DEMO = null;

function icons() { if (window.lucide) try { lucide.createIcons({ attrs: { 'stroke-width': 2 } }); } catch (e) { } }
function toast(m) { document.querySelector('.toast')?.remove(); const d = document.createElement('div'); d.className = 'toast'; d.setAttribute('role', 'status'); d.textContent = m; document.body.append(d); setTimeout(() => d.remove(), 3600); }
function sheet(h, opt = {}) { closeSheet(); const o = document.createElement('div'); o.className = 'ov'; o.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${h}</div>`; o.addEventListener('click', e => { if (e.target === o && !opt.sticky) closeSheet(); }); document.body.append(o); icons(); return o; }
function closeSheet() { const o = document.querySelector('.ov'); if (o) { o.remove(); if (SCAN.stream) stopScan(); } }
const sheetBody = h => { const s = document.querySelector('.sheet'); if (s) { s.innerHTML = '<div class="grab"></div>' + h; icons(); } };

/* =========================================================
   Components
   ========================================================= */
const logo = () => `<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" rx="12" fill="#1f4d36"/><circle cx="18.5" cy="22" r="11" fill="none" stroke="#f6f2e7" stroke-width="2.4"/><path d="M18.5 11v22M7.5 22h22M10.7 14.2l15.6 15.6M26.3 14.2 10.7 29.8" stroke="#f6f2e7" stroke-width="1.1" opacity=".45"/><path d="M21.5 12.5 13.5 24h5.2l-2.2 9.5 9-12.6h-5.3z" fill="#b8e62e" stroke="#1f4d36" stroke-width="1.3" stroke-linejoin="round"/><path d="M27.5 5.5c5.2-.2 7.3 2.7 7.3 7-4.4.1-7.4-2.3-7.3-7z" fill="#8fb08a"/><path d="M28.5 6.5l5.5 5.5" stroke="#1f4d36" stroke-width="1"/></svg>`;
const wordmark = () => `<span class="wm">ECO<span class="fe">Fe</span></span>`;
/* Brand images live in /assets. If one is missing, the drawn logo is shown instead. */
const appIcon = () => `<img class="appicon" src="assets/ecofe-icon-192.png" alt="ECOFe" width="40" height="40" data-fallback="icon">`;
const headerLogo = () => `<img class="hlogo lt" src="assets/ecofe-logo-header.png" alt="ECOFe" height="38" data-fallback="logo"><img class="hlogo dk" src="assets/ecofe-logo-header-dark.png" alt="ECOFe" height="38" data-fallback="drop">`;
document.addEventListener('error', e => { const el = e.target; if (el && el.tagName === 'IMG' && el.dataset && el.dataset.fallback === 'drop') { document.documentElement.classList.add('no-dark-logo'); el.remove(); return; } if (el && el.tagName === 'IMG' && el.dataset && el.dataset.fallback) { const sp = document.createElement('span'); sp.className = 'row'; sp.style.gap = '8px'; sp.innerHTML = el.dataset.fallback === 'icon' ? logo() : logo() + wordmark(); el.replaceWith(sp); } }, true);
const stateLabel = s => ({ none: t('bs_none', 'No battery'), empty: t('bs_empty', 'Empty'), charging: t('bs_charging', 'Charging'), partial: t('bs_partial', 'Partially charged'), full: t('bs_full', 'Fully charged'), disconnected: t('bs_disc', 'Disconnected'), ready: t('bs_ready', 'Ready for deposit'), deposited: t('bs_dep', 'Deposited'), maintenance: t('bs_maint', 'Needs maintenance'), stolen: t('bs_stolen', 'Locked: reported stolen') }[s]);
const stateIcon = s => ({ none: 'plus', empty: 'battery', charging: 'zap', full: 'battery-full', disconnected: 'unplug', ready: 'plug-zap', deposited: 'circle-check', maintenance: 'wrench', stolen: 'lock', partial: '' }[s]);
function battery(b, h = 190) {
  const st = bState(b), p = b ? E.clamp(bStored(b) / effCap(b), 0, 1) : 0, i = stateIcon(st);
  return `<div class="batt ${st}" style="--p:${st === 'deposited' ? 0.04 : p};--h:${h}px" role="img" aria-label="${stateLabel(st)} ${Math.round(p * 100)}%"><div class="cap"></div><div class="body"><div class="fill"></div><div class="seg4"></div><div class="mid">${i ? ic(i) : ''}<b>${b ? Math.round(p * 100) + '%' : '—'}</b></div></div></div>`;
}
const stateTag = st => `<span class="bstate st-${st}">${stateIcon(st) ? ic(stateIcon(st)) : ''}${stateLabel(st)}</span>`;
const simTag = () => `<span class="tag sim">${ic('flask-conical')}${t('simulated', 'Simulated')}</span>`;
const simNote = txt => `<div class="simnote">${ic('flask-conical')}<span>${txt}</span></div>`;

/* ---------- charts ---------- */
const CH = {}; let chartRO = null;
function chartBox(id, spec) { CH[id] = spec; return `<div class="fig ${spec.sm ? 'sm' : ''}" id="${id}"><svg></svg></div><div class="figcap" id="${id}-cap"></div>`; }
function mountCharts() { chartRO?.disconnect(); chartRO = new ResizeObserver(es => es.forEach(e => drawChart(e.target.id))); for (const id in CH) { const el = document.getElementById(id); if (el) chartRO.observe(el); else delete CH[id]; } }
function drawChart(id) {
  const spec = CH[id], box = document.getElementById(id); if (!spec || !box) return;
  const s = box.querySelector('svg'), W = s.clientWidth, H = s.clientHeight; if (!W || !H) return;
  const D = spec.data, n = D.length, top = 14, bot = 24, ch = H - top - bot, cw = W / Math.max(1, n);
  let mx = Math.max(spec.min || 1, ...D.map(d => d.v + (d.v2 || 0))); const mag = Math.pow(10, Math.floor(Math.log10(mx))); mx = Math.ceil(mx / mag * 2) / 2 * mag;
  if (spec.sel == null || spec.sel >= n) spec.sel = n - 1;
  let g = ''; for (let i = 0; i <= 2; i++) { const y = top + ch * i / 2; g += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-dasharray="${i === 2 ? '0' : '3 4'}"/>`; }
  g += `<text x="${W}" y="${top - 3}" text-anchor="end" font-size="12" fill="var(--muted)">${nf(mx, spec.dec ?? 0)} ${spec.unit || ''}</text>`;
  const every = Math.ceil(n / Math.max(1, Math.floor(W / 44)));
  if (spec.type === 'line') {
    const X = i => n === 1 ? W / 2 : 6 + i * (W - 12) / (n - 1), Y = v => top + ch - v / mx * ch;
    const pts = D.map((d, i) => X(i).toFixed(1) + ',' + Y(d.v).toFixed(1)).join(' ');
    g += `<polygon points="${X(0)},${top + ch} ${pts} ${X(n - 1)},${top + ch}" fill="${spec.color || 'var(--forest2)'}" opacity=".12"/><polyline points="${pts}" fill="none" stroke="${spec.color || 'var(--forest2)'}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>`;
    const sd = D[spec.sel]; g += `<line x1="${X(spec.sel)}" x2="${X(spec.sel)}" y1="${top}" y2="${top + ch}" stroke="var(--muted)" stroke-dasharray="2 3"/><circle cx="${X(spec.sel)}" cy="${Y(sd.v)}" r="5" fill="${spec.color || 'var(--forest2)'}" stroke="var(--card)" stroke-width="2"/>`;
    D.forEach((d, i) => { if (i % every === 0 || i === n - 1) g += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" font-size="12" fill="var(--muted)">${esc(d.l)}</text>`; g += `<rect data-act="csel" data-c="${id}" data-i="${i}" x="${X(i) - cw / 2}" y="0" width="${cw}" height="${H}" fill="transparent" style="cursor:pointer"/>`; });
  } else {
    const bw = Math.min(30, cw * 0.6);
    D.forEach((d, i) => {
      const x = i * cw + (cw - bw) / 2, sel = i === spec.sel; let y = top + ch, seg = '';
      [[d.v, spec.color || 'var(--forest2)'], [d.v2 || 0, spec.color2 || 'var(--lime)']].forEach(([v, c]) => { if (v <= 0) return; const hh = Math.max(2, v / mx * ch); y -= hh; seg += `<rect x="${x}" y="${y}" width="${bw}" height="${hh}" rx="${Math.min(4, hh / 2)}" fill="${c}"/>`; });
      if (!seg) seg = `<rect x="${x}" y="${top + ch - 3}" width="${bw}" height="3" fill="var(--line)"/>`;
      g += `<g class="grow" style="animation-delay:${i * 30}ms;opacity:${sel ? 1 : .78}">${seg}</g>`;
      if (i % every === 0 || sel) g += `<text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle" font-size="12" font-weight="${sel ? 800 : 500}" fill="${sel ? 'var(--ink)' : 'var(--muted)'}">${esc(d.l)}</text>`;
      g += `<rect data-act="csel" data-c="${id}" data-i="${i}" x="${i * cw}" y="0" width="${cw}" height="${H}" fill="transparent" style="cursor:pointer"/>`;
    });
  }
  s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.innerHTML = g;
  const cap = document.getElementById(id + '-cap'), d = D[spec.sel]; if (cap && d) cap.innerHTML = `<b>${esc(d.full || d.l)}</b> · ${spec.fmt ? spec.fmt(d) : nf(d.v, spec.dec ?? 0) + ' ' + (spec.unit || '')}`;
}

/* ---------- QR codes ---------- */
function qrSvg(text, cls = 'qr') {
  if (!window.qrcode) return `<div class="code">${esc(text)}</div>`;
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let p = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c} ${r}h1v1h-1z`;
  return `<svg class="${cls}" viewBox="-2 -2 ${n + 4} ${n + 4}" role="img" aria-label="QR code"><rect x="-2" y="-2" width="${n + 4}" height="${n + 4}" fill="#fff"/><path d="${p}" fill="#1e2320"/></svg>`;
}

/* =========================================================
   Render
   ========================================================= */
function render() {
  const u = me();
  if (MAP) { MAP.remove(); MAP = null; } if (BMAP) { BMAP.remove(); BMAP = null; }
  if (!u) { app.classList.remove('wide'); app.innerHTML = vAuth(); icons(); renderDemo(); return; }
  const views = { home: vHome, energy: vEnergy, stations: vStations, column: vColumn, rewards: vRewards, board: vBoard, community: vCommunity, science: vScience, muni: vMuni, profile: vProfile, history: vHistory, about: vAbout, decks: vDecks, deck: vDeck };
  app.classList.toggle('wide', V.view === 'deck');
  app.innerHTML = header(u) + `<main class="screen">${(views[V.view] || vHome)(u)}</main>` + nav();
  icons(); mountCharts();
  if (V.view === 'stations') initMap();
  if (V.view === 'energy' && V.eTab === 'battery') initBattMap();
  if (V.view === 'deck') initDeck();
  if (V.view === 'energy' && R.on) updRide();
  tick(); renderDemo();
}
function header(u) {
  const sim = DB.clockOffset ? `<button class="pill sm live" data-act="realtime" title="${t('sim_clock', 'Simulated date')}">${ic('calendar')}${fD(now())}</button>` : '';
  return `<header class="top"><button class="brand" data-act="nav" data-v="home" aria-label="ECOFe">${headerLogo()}</button>
  ${R.on ? `<button class="pill sm rec" data-act="nav" data-v="energy"><span class="dot"></span>${t('riding', 'Riding')}</button>` : mySession(u) ? `<button class="pill sm live" data-act="nav" data-v="column"><span class="dot"></span>${t('connected', 'Connected')}</button>` : sim}
  <button class="iconbtn" data-act="menu" aria-label="${t('menu', 'Menu')}">${ic('layout-grid')}</button>
  <button class="av" style="background:${u.color}" data-act="nav" data-v="profile" aria-label="${t('profile', 'Profile')}">${esc(u.name.slice(0, 1).toUpperCase())}</button></header>`;
}
function nav() {
  const it = [['home', 'house', t('n_home', 'Home')], ['energy', 'battery-charging', t('n_energy', 'My Energy')], ['stations', 'map-pinned', t('n_st', 'Stations')], ['rewards', 'gift', t('n_rew', 'Rewards')], ['board', 'trophy', t('n_board', 'Leaderboard')]];
  const u = me(), b = u && activeBatt(u), ready = b && ['ready', 'full'].includes(bState(b));
  const cur = V.view === 'column' ? 'stations' : V.view;
  return `<nav class="nav">${it.map(([v, i, l]) => `<button class="${cur === v ? 'on' : ''}" data-act="nav" data-v="${v}">${ic(i)}${l}${v === 'stations' && ready ? '<span class="badge"></span>' : ''}</button>`).join('')}</nav>`;
}
function menu() {
  const items = [['about', 'info', t('about', 'About ECOFe'), t('m_about', 'The project in one page')], ['decks', 'presentation', t('decks', 'Presentations'), t('m_decks', 'Our four Group 4 presentations')], ['profile', 'user', t('profile', 'Profile'), t('m_prof', 'Account, history, language')], ['community', 'lamp', t('pf', 'Powering Ferrara'), t('m_pf', 'What the city’s energy could run')], ['science', 'atom', t('sci', 'The Science Behind ECOFe'), t('m_sci', 'Physics, chemistry, biology, computing')], ['demo', 'presentation', t('demo', 'Live Demo'), t('m_demo', 'Guided 14-step presentation mode')], ['muni', 'landmark', t('muni', 'Municipality dashboard'), t('m_muni', 'Stations, batteries, rewards, settings')]];
  sheet(`<h2>${t('menu', 'Menu')}</h2><div style="margin-top:8px">${items.map(([v, i, l, d]) => `<button class="item" data-act="${v === 'demo' ? 'demostart' : 'navclose'}" data-v="${v}"><span class="bico">${ic(i)}</span><span class="mid"><span class="tt">${l}</span><span class="ds">${d}</span></span>${ic('chevron-right')}</button>`).join('')}
  <button class="item" data-act="lang"><span class="bico" style="background:var(--card2);color:var(--forest2)">${ic('globe')}</span><span class="mid"><span class="tt">${t('lang', 'Language')}</span><span class="ds">${DB.lang === 'it' ? 'Italiano' : 'English'}</span></span>${ic('chevron-right')}</button></div>`);
}

/* =========================================================
   Auth
   ========================================================= */
function castle() {
  const tower = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#b9573e"/><rect x="${x + w * .62}" y="${y}" width="${w * .38}" height="${h}" fill="#94402c"/><rect x="${x - 3}" y="${y - 6}" width="${w + 6}" height="8" fill="#a54b35"/><rect x="${x - 3}" y="${y - 14}" width="${w + 6}" height="8" fill="url(#mer)"/>`;
  return `<svg class="castle" viewBox="0 0 400 190" role="img" aria-label="${t('castle', 'Castello Estense with a cyclist charging a battery')}"><defs><pattern id="mer" width="11" height="8" patternUnits="userSpaceOnUse"><rect width="7" height="8" fill="#a54b35"/></pattern><linearGradient id="wa" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#6f9a7a"/><stop offset="1" stop-color="#2f6a4b"/></linearGradient></defs>
  <path d="M300 18l-14 26h12l-8 22 22-30h-12l8-18z" fill="#b8e62e" opacity=".9"/>
  <rect x="112" y="92" width="176" height="62" fill="#b9573e"/><rect x="112" y="84" width="176" height="8" fill="url(#mer)"/><rect x="178" y="48" width="44" height="106" fill="#c2604a"/><rect x="205" y="48" width="17" height="106" fill="#a54b35"/><path d="M174 48h52l-26-22z" fill="#8f3d2c"/>${tower(92, 66, 40, 88)}${tower(268, 66, 40, 88)}
  ${[130, 150, 240, 260].map(x => `<rect x="${x}" y="112" width="9" height="13" rx="4.5" fill="#2a1a14"/>`).join('')}<path d="M186 154a14 14 0 0 1 28 0z" fill="#2a1a14"/>
  ${[[136, 100], [264, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y - 34}" r="4" fill="#b8e62e"/><rect x="${x - 1}" y="${y - 30}" width="2" height="30" fill="#1e2320"/>`).join('')}
  <rect x="0" y="154" width="400" height="36" fill="url(#wa)"/>
  ${[[30, 128, 26], [62, 138, 18], [370, 130, 24]].map(([x, y, r]) => `<rect x="${x - 2}" y="${y}" width="4" height="${154 - y}" fill="#14301f"/><circle cx="${x}" cy="${y}" r="${r}" fill="#8fb08a"/>`).join('')}
  <g transform="translate(318 150)"><circle r="8" fill="none" stroke="#f6f2e7" stroke-width="2.4"/><circle cx="26" r="8" fill="none" stroke="#f6f2e7" stroke-width="2.4"/><path d="M0 0l9-13h12l5 13M9-13l6 13h11M21-13l-2-6" fill="none" stroke="#f6f2e7" stroke-width="2.4" stroke-linecap="round"/><rect x="4" y="-24" width="9" height="12" rx="2" fill="#b8e62e"/><circle cx="16" cy="-32" r="4.5" fill="#f6f2e7"/></g></svg>`;
}
function vAuth() {
  const L = V.authTab === 'login';
  return `<div class="auth"><section class="ahero"><div class="row sp"><div class="row" style="gap:10px">${appIcon()}${wordmark()}</div><button class="pill" data-act="lang">${ic('globe')}${DB.lang === 'it' ? 'Italiano' : 'English'}</button></div>
  <h1>${t('slogan', 'Powering the city, one ride at a time.')}</h1><p>${t('hero_p', 'Generate electricity as you cycle, deliver it to collection stations around Ferrara, and earn rewards from local businesses.')}</p>${castle()}</section>
  <div class="authbody"><div class="authcard">
  <button class="btn lime wide" data-act="demo">${ic('sparkles')}${t('try_demo', 'Try the demo account')}</button>
  <div class="or">${t('or', 'or use your own account')}</div>
  <div class="seg"><button class="${L ? 'on' : ''}" data-act="atab" data-v="login">${t('login', 'Log in')}</button><button class="${L ? '' : 'on'}" data-act="atab" data-v="signup">${t('signup', 'Create account')}</button></div>
  <form data-form="${L ? 'login' : 'signup'}" novalidate>
  ${L ? '' : `<label class="f" for="fn">${t('name', 'First name')}</label><input class="in" id="fn" name="name" autocomplete="given-name" maxlength="30">`}
  <label class="f" for="fe">${t('email', 'Email')}</label><input class="in" id="fe" name="email" type="email" autocomplete="email">
  <label class="f" for="fp">${t('pass', 'Password')}</label><input class="in" id="fp" name="pass" type="password" autocomplete="${L ? 'current-password' : 'new-password'}" placeholder="${L ? '' : t('pass_h', 'At least 8 characters')}">
  ${L ? '' : `<div class="fgrid"><div><label class="f" for="fh">${t('hood', 'Neighbourhood')}</label><select class="in" id="fh" name="hood">${HOODS.map(h => `<option>${h}</option>`).join('')}</select></div><div><label class="f" for="fs">${t('school', 'School')}</label><select class="in" id="fs" name="school">${SCHOOLS.map(h => `<option>${h}</option>`).join('')}</select></div></div>
  <label class="chk"><input type="checkbox" name="ok"><span>${t('agree', 'I understand ECOFe is a school prototype: my account and data are stored only in this browser.')}</span></label>`}
  <div class="err" id="aerr" role="alert"></div>
  <button class="btn wide" style="margin-top:14px">${L ? t('login', 'Log in') : t('signup', 'Create account')}</button></form>
  </div><p class="note">${t('auth_note', 'IB Group 4 Collaborative Sciences Project prototype. Stations, batteries, businesses and offers are simulated for demonstration.')}</p></div></div>`;
}

/* =========================================================
   Home
   ========================================================= */
function vHome(u) {
  const b = activeBatt(u), st = bState(b), mk = curMonth(), mine = deps(u), mWh = sum(depsM(u), 'delivered'), lWh = sum(mine, 'delivered');
  const bal = balanceOf(u), rk = rankOf(u), ms = E.monthStart(now()), km = kmIn(u, ms), co2 = kmAll(u, ms) * S().co2;
  const h = new Date(now()).toLocaleString('en-GB', { hour: 'numeric', hour12: false, ...TZ }) | 0;
  const greet = h < 12 ? t('gm', 'Good morning') : h < 18 ? t('ga', 'Good afternoon') : t('ge', 'Good evening');
  let cta;
  if (!bikeOf(u) || !b) cta = `<button class="btn lime" data-act="energytab" data-v="devices">${ic('plug-zap')}${t('setup', 'Set up My Energy')}</button>`;
  else if (st === 'ready' || st === 'full') cta = `<button class="btn lime" data-act="nav" data-v="stations">${ic('map-pinned')}${t('go_dep', 'Deposit at a station')}</button>`;
  else if (st === 'deposited') cta = `<button class="btn lime" data-act="reattach" data-id="${b.id}">${ic('plug-zap')}${t('reattach', 'Reattach to bike')}</button>`;
  else if (st === 'charging') cta = `<button class="btn lime" data-act="nav" data-v="energy">${ic('activity')}${t('view_ride', 'View live ride')}</button>`;
  else cta = `<button class="btn lime" data-act="energytab" data-v="ride">${ic('play')}${t('start_ride', 'Start a ride')}</button>`;
  CH.hc = homeChart(u);
  const stations = nearStations().slice(0, 3);
  const recs = DB.rewards.filter(r => r.stock > 0 && r.expires > now()).sort((a, c) => (a.cost <= bal.balance ? 0 : 1) - (c.cost <= bal.balance ? 0 : 1) || a.cost - c.cost).slice(0, 5);
  return `<div style="margin:8px 2px 0"><h1 style="font-size:27px">${greet}, ${esc(u.name)}</h1><p class="lead" style="margin-left:0">${fD(now(), { weekday: 'long', day: 'numeric', month: 'long' })}${u.demo ? ' · ' + t('demo_tag', 'demo account') : ''}</p></div>
  <section class="hero"><div class="bhero">${battery(b, 168)}<div class="info"><div class="sub" style="font-weight:700">${b ? esc(b.id) : t('no_batt', 'No battery connected')}</div><div style="margin-top:6px">${stateTag(st)}</div>
  <div class="whbig">${b ? nf(bStored(b), 1) : '0'}<small> / ${b ? nf(effCap(b), 1) : '—'} Wh</small></div><div class="sub" style="margin-top:4px">${t('stored_now', 'Stored energy, not yet delivered')}</div>
  <div class="btns" style="margin-top:12px">${cta}</div></div></div>${b ? `<div style="margin-top:10px">${simNote(t('tele_sim', 'Battery telemetry is simulated — no physical hardware is connected.'))}</div>` : ''}</section>
  <div class="strip"><button data-act="nav" data-v="rewards"><span class="k">${t('pts_avail', 'EcoPoints')}</span><span class="v">${nf(bal.balance)}</span></button><button data-act="nav" data-v="board"><span class="k">${t('rank', 'Monthly rank')}</span><span class="v">#${rk.pos}<small> / ${rk.of}</small></span></button><button data-act="nav" data-v="board"><span class="k">${t('reset_in', 'Resets in')}</span><span class="v" id="cd" style="font-size:16px">—</span></button></div>
  <div class="grid2">
   <div class="stat"><div class="k">${ic('zap')}${t('m_deliv', 'Delivered this month')}</div><div class="v">${fWh(mWh)}</div></div>
   <div class="stat"><div class="k">${ic('infinity')}${t('l_deliv', 'Lifetime delivered')}</div><div class="v">${fWh(lWh)}</div></div>
   <div class="stat"><div class="k">${ic('package')}${t('n_dep', 'Batteries deposited')}</div><div class="v">${nf(mine.length)}</div></div>
   <div class="stat"><div class="k">${ic('bike')}${t('km_m', 'Cycled this month')}</div><div class="v">${nf(km, 1)}<small>km</small></div></div>
   <div class="stat" style="grid-column:1/-1;flex-direction:row;align-items:center;justify-content:space-between"><div><div class="k">${ic('cloud')}${t('co2_m', 'CO₂ avoided this month')}</div><div class="v">${nf(co2, 1)}<small>kg</small></div></div><span class="sub" style="max-width:15em;text-align:right;font-size:12.5px">${t('co2_how', 'If these journeys replaced car trips at {g} g/km', { g: nf(S().co2 * 1000) })}</span></div>
  </div>
  <div class="card"><h3>${ic('chart-column')}${t('your_energy', 'Your energy')}</h3>
  <div class="chips" style="margin-top:12px">${[['gen', t('c_gen', 'Daily generation')], ['week', t('c_week', 'Weekly delivered')], ['month', t('c_month', 'Monthly delivered')], ['dep', t('c_dep', 'Deposits')], ['pts', t('c_pts', 'EcoPoints')]].map(([k, l]) => `<button class="chip ${V.chart === k ? 'on' : ''}" data-act="chart" data-v="${k}">${l}</button>`).join('')}</div>
  ${chartBox('hc', CH.hc)}</div>
  <div class="sec"><h2>${t('near', 'Collection stations')}</h2><button class="link" data-act="nav" data-v="stations">${t('map', 'Open map')}</button></div>
  <div class="card" style="padding-block:4px">${stations.map(stationRow).join('')}${V.loc ? '' : `<button class="btn ghost wide sm" style="margin:10px 0" data-act="locate">${ic('navigation')}${t('use_loc', 'Show distances from my location')}</button>`}</div>
  <div class="sec"><h2>${t('recs', 'Recommended rewards')}</h2><button class="link" data-act="nav" data-v="rewards">${t('all', 'See all')}</button></div>
  <div class="hs">${recs.map(r => rCard(u, r)).join('')}</div>
  <button class="tile" data-act="demostart"><span class="bico" style="background:var(--lime);color:var(--char)">${ic('presentation')}</span><span class="mid"><b>${t('demo', 'Live Demo')}</b><span class="sub">${t('demo_s', 'Walk through the whole ECOFe ecosystem in 14 steps')}</span></span>${ic('chevron-right')}</button>
  <button class="tile" data-act="nav" data-v="about"><span class="bico" style="background:#1f4d36">${ic('info')}</span><span class="mid"><b>${t('about', 'About ECOFe')}</b><span class="sub">${t('about_s', 'What the project is and why Ferrara')}</span></span>${ic('chevron-right')}</button>
  <button class="tile" data-act="nav" data-v="decks"><span class="bico" style="background:#c27a2c">${ic('presentation')}</span><span class="mid"><b>${t('decks', 'Presentations')}</b><span class="sub">${t('decks_s', 'Four sciences, physics, chemistry and biology')}</span></span>${ic('chevron-right')}</button>
  <button class="tile" data-act="nav" data-v="community"><span class="bico">${ic('lamp')}</span><span class="mid"><b>${t('pf', 'Powering Ferrara')}</b><span class="sub">${t('pf_s', '{w} collected by the community so far', { w: fWh(community().wh) })}</span></span>${ic('chevron-right')}</button>
  <button class="tile" data-act="nav" data-v="science"><span class="bico" style="background:#5b6fa8">${ic('atom')}</span><span class="mid"><b>${t('sci', 'The Science Behind ECOFe')}</b><span class="sub">${t('sci_s', 'Induction, batteries, health and data')}</span></span>${ic('chevron-right')}</button>
  <div class="foot"><b>${t('slogan', 'Powering the city, one ride at a time.')}</b>${t('foot', 'Prototype · all stations, batteries and offers are simulated')}</div>`;
}
function homeChart(u) {
  const nowT = now(), mine = deps(u), m = V.chart;
  const dayL = ts => new Date(ts).toLocaleDateString(loc(), { day: 'numeric', ...TZ });
  if (m === 'gen') { const D = []; for (let i = 13; i >= 0; i--) { const d0 = E.dayStart(nowT - i * 864e5), d1 = d0 + 864e5; D.push({ l: dayL(d0), full: fD(d0, { weekday: 'short', day: 'numeric', month: 'short' }), v: E.r2(sum(ridesOf(u).filter(r => r.start >= d0 && r.start < d1), 'genWh')) }); } return { type: 'bar', data: D, unit: 'Wh', dec: 0, min: 10, fmt: d => t('cap_gen', '{v} Wh generated (stored in battery, not yet rewarded)', { v: nf(d.v, 1) }) }; }
  if (m === 'week') { const D = []; for (let i = 7; i >= 0; i--) { const w0 = E.weekStart(nowT) - i * 7 * 864e5, w1 = w0 + 7 * 864e5; D.push({ l: dayL(w0), full: t('wk_of', 'Week of {d}', { d: fD(w0) }), v: E.r2(sum(mine.filter(d => d.t >= w0 && d.t < w1), 'delivered')) }); } return { type: 'bar', data: D, unit: 'Wh', min: 20, color: 'var(--lime)', fmt: d => t('cap_del', '{v} Wh delivered', { v: nf(d.v, 1) }) }; }
  if (m === 'month') { const D = []; for (let i = 5; i >= 0; i--) { const k = E.shiftMonth(curMonth(), -i); D.push({ l: monthName(k).slice(0, 3), full: monthName(k), v: E.r2(sum(mine.filter(d => E.monthKey(d.t) === k), 'delivered')) }); } return { type: 'bar', data: D, unit: 'Wh', min: 50, fmt: d => t('cap_del', '{v} Wh delivered', { v: nf(d.v, 1) }) }; }
  if (m === 'dep') { const L = mine.slice(-12); const D = L.map(d => ({ l: dayL(d.t), full: fDT(d.t) + ' · ' + (DB.stations.find(s => s.id === d.stationId) || {}).name, v: d.delivered, v2: d.lost })); return { type: 'bar', data: D.length ? D : [{ l: '—', v: 0 }], unit: 'Wh', min: 10, color2: 'var(--bad)', fmt: d => t('cap_dep', '{v} Wh delivered · {l} Wh lost in transfer', { v: nf(d.v, 1), l: nf(d.v2 || 0, 1) }) }; }
  const L = myLedger(u).filter(l => l.pts > 0).sort((a, c) => a.t - c.t), D = []; let acc = 0, j = 0;
  const startT = nowT - 29 * 864e5; for (; j < L.length && L[j].t < E.dayStart(startT); j++) acc += L[j].pts;
  for (let i = 29; i >= 0; i--) { const d1 = E.dayStart(nowT - i * 864e5) + 864e5; while (j < L.length && L[j].t < d1) acc += L[j++].pts; D.push({ l: dayL(d1 - 1), full: fD(d1 - 1), v: acc }); }
  return { type: 'line', data: D, unit: 'pts', min: 50, color: 'var(--forest2)', fmt: d => t('cap_pts', '{v} EcoPoints earned in total (energy + promotional)', { v: nf(d.v) }) };
}
function nearStations() { const L = [...DB.stations]; if (V.loc) L.sort((a, b) => hav(V.loc, [a.lat, a.lng]) - hav(V.loc, [b.lat, b.lng])); else L.sort((a, b) => ({ available: 0, busy: 1, unavailable: 2 }[a.status] - { available: 0, busy: 1, unavailable: 2 }[b.status])); return L; }
const stLabel = s => ({ available: t('s_av', 'Available'), busy: t('s_busy', 'Busy'), unavailable: t('s_un', 'Unavailable') }[s]);
function stationRow(s) { const live = E.sessionLive(s, now()), mine = live && me() && s.session.uid === me().id; return `<button class="item" data-act="station" data-id="${s.id}"><span class="sdot s-${s.status}"></span><span class="mid"><span class="tt">${esc(s.name)}</span><span class="ds">${s.maint ? stLabel('unavailable') : mine ? t('conn_you', 'Connected (you)') : live ? t('in_use_s', 'In use') : stLabel(s.status)} · ${t('slots_n', '{n} free slots', { n: s.slotsFree })} · ${t('inv_n', '{n} exchange batteries', { n: stationInv(s).length })}</span></span>${V.loc ? `<b class="pp">${nf(hav(V.loc, [s.lat, s.lng]), 1)} km</b>` : ''}${ic('chevron-right')}</button>`; }

/* =========================================================
   My Energy
   ========================================================= */
function vEnergy(u) {
  const tabs = [['ride', 'activity', t('e_ride', 'Ride')], ['battery', 'battery-charging', t('e_batt', 'Battery')], ['devices', 'bike', t('e_dev', 'Devices')], ['journeys', 'history', t('e_hist', 'History')]];
  const body = { ride: eRide, battery: eBattery, devices: eDevices, journeys: eJourneys }[V.eTab](u);
  return `<h1 class="pt">${t('n_energy', 'My Energy')}</h1><div class="seg four" style="margin-top:14px">${tabs.map(([k, i, l]) => `<button class="${V.eTab === k ? 'on' : ''}" data-act="etab" data-v="${k}">${ic(i)}${l}</button>`).join('')}</div>${body}`;
}
function needSetup(u) {
  const bk = bikeOf(u), b = activeBatt(u);
  if (bk && b) return '';
  return `<div class="card"><h3>${ic('plug-zap')}${t('setup', 'Set up My Energy')}</h3><p class="sub">${t('setup_p', 'Register your bicycle attachment and connect a battery to start generating electricity.')}</p>
  <div class="btns">${bk ? '' : `<button class="btn" data-act="regbike">${ic('bike')}${t('reg_bike', 'Register attachment')}</button>`}${b ? '' : `<button class="btn ${bk ? '' : 'ghost'}" data-act="regbatt">${ic('battery')}${t('reg_batt', 'Register battery')}</button>`}</div></div>`;
}
function eRide(u) {
  const b = activeBatt(u), s = S(), P = R.prm || { mechW: s.mechW, genEff: s.genEff, targetKmh: s.targetKmh, accel: 60, speedSource: 'sim' };
  if (!R.prm) R.prm = P;
  const setup = needSetup(u);
  const elec = E.electricalPower(P.mechW, P.genEff);
  const st = bState(b);
  const ctl = !R.on ? `<button class="btn lime wide" data-act="ride-start" ${setup || ['maintenance', 'full', 'deposited', 'none'].includes(st) ? 'disabled' : ''}>${ic('play')}${t('r_start', 'Start ride')}</button>`
    : `<div class="btns" style="margin-top:0">${R.paused ? `<button class="btn lime" data-act="ride-resume">${ic('play')}${t('r_resume', 'Resume')}</button>` : `<button class="btn ghost" data-act="ride-pause">${ic('pause')}${t('r_pause', 'Pause')}</button>`}<button class="btn" style="background:#f6f2e7;color:#1e2320" data-act="ride-end">${ic('square')}${t('r_end', 'End ride')}</button></div>`;
  const why = st === 'full' ? t('why_full', 'The battery is full. Deposit it at a station first.') : st === 'deposited' ? t('why_dep', 'This battery was deposited. Reattach it to the bike first.') : st === 'maintenance' ? t('why_maint', 'This battery needs maintenance and can’t be charged.') : '';
  const last = ridesOf(u).slice(-1)[0];
  return `${setup}
  <section class="live"><div class="simbar">${ic('flask-conical')}${t('sim_bar', 'SIMULATED GENERATION · not measured electricity')}</div>
  <div class="row sp"><div><div class="sub">${t('duration', 'Duration')}</div><div class="tm" id="rTime">00:00</div></div><div id="rBatt">${battery(b, 96)}</div></div>
  <div class="metrics"><div><b id="rSpd">0.0</b><span>km/h</span></div><div><b id="rKm">0.00</b><span>km</span></div><div><b id="rW" class="l">0</b><span>${t('w_now', 'W electrical')}</span></div><div><b id="rWh" class="l">0.0</b><span>${t('wh_gen', 'Wh generated')}</span></div><div><b id="rPct">${b ? Math.round(bStored(b) / effCap(b) * 100) : 0}%</b><span>${t('charge', 'battery')}</span></div><div><b id="rCo2">0</b><span>${t('g_co2', 'g CO₂ avoided')}</span></div></div>
  <div class="fig" id="rFig" style="margin-top:12px"><svg></svg></div><div class="sub" id="rNote" style="margin-top:8px;font-size:13px">${why || t('r_idle', 'Press Start. Power, energy and battery charge update live.')}</div>
  <div style="margin-top:14px">${ctl}</div>${!R.on && last ? `<button class="btn ghost wide sm" style="margin-top:10px" data-act="ride-summary" data-id="${last.id}">${ic('receipt')}${t('r_sum', 'View last ride summary')}</button>` : ''}</section>
  <div class="card"><h3>${ic('sliders-horizontal')}${t('sim_params', 'Simulation inputs')}</h3><p class="sub" style="margin:6px 0 0">${t('sim_params_p', 'Adjust these to explore the physics. Changes apply immediately, even mid-ride.')}</p>
  <div class="rng"><label for="pm">${t('mech', 'Mechanical power into generator')}</label><b id="pmv">${P.mechW} W</b></div><input type="range" id="pm" min="5" max="120" step="1" value="${P.mechW}" data-in="prm" data-k="mechW">
  <div class="rng"><label for="pe">${t('geneff', 'Generator efficiency')}</label><b id="pev">${Math.round(P.genEff * 100)}%</b></div><input type="range" id="pe" min="20" max="95" step="1" value="${Math.round(P.genEff * 100)}" data-in="prm" data-k="genEff">
  <div class="rng"><label for="ps">${t('tspeed', 'Target cycling speed')}</label><b id="psv">${P.targetKmh} km/h</b></div><input type="range" id="ps" min="8" max="30" step="1" value="${P.targetKmh}" data-in="prm" data-k="targetKmh">
  <label class="f">${t('accel', 'Time acceleration')}</label><div class="chips">${[1, 10, 60, 300].map(m => `<button class="chip ${P.accel === m ? 'on' : ''}" data-act="accel" data-v="${m}">×${m}</button>`).join('')}</div>
  <div class="formula" id="pform">P<sub>elec</sub> = ${P.mechW} W × ${nf(P.genEff, 2)} = <b>${nf(elec, 1)} W</b> · ${t('stored_rate', 'stored at')} × ${nf(S().chargeEff, 2)} = <b>${nf(elec * S().chargeEff, 1)} W</b></div>
  <p class="sub" style="margin:10px 0 0">${t('effort', 'Extra effort: at {v} km/h the generator adds about {f} N of resistance (F = P ÷ v). Generating electricity takes work from the rider — it is never free energy.', { v: P.targetKmh, f: nf(E.extraForce(P.mechW, P.targetKmh), 1) })}</p></div>
  <div class="card"><div class="row sp"><h3>${ic('cpu')}${t('telemetry', 'Telemetry frame')}</h3>${simTag()}</div><pre class="json" id="rJson">${esc(JSON.stringify(R.frame || sampleFrame(u), null, 2))}</pre>
  <p class="sub" style="margin:10px 0 0">${t('tele_p', 'The same frame format will carry readings from real hardware (ESP32 with voltage and current sensors). Power is always computed as P = V × I.')}</p>
  <button class="btn ghost wide sm" style="margin-top:10px" data-act="ble">${ic('bluetooth')}${t('ble', 'Connect real hardware (experimental)')}</button></div>`;
}
function sampleFrame(u) { const b = activeBatt(u); const soc = b ? bStored(b) / effCap(b) : 0, V0 = E.packVoltage(soc, false); return E.frame({ batteryId: b ? b.id : '—', deviceId: u.bikeId || '—', voltage: V0, current: 0, storedWh: b ? bStored(b) : 0, tempC: 21, chargePct: soc * 100, timestamp: now(), source: 'simulated' }); }
function eBattery(u) {
  const b = activeBatt(u); if (!b) return needSetup(u);
  const st = bState(b), P = R.prm || { mechW: S().mechW, genEff: S().genEff }, pe = E.electricalPower(P.mechW, P.genEff), ttf = E.timeToFull(bStored(b), effCap(b), pe, S().chargeEff);
  const hist = [...(b.history || [])].reverse().slice(0, 12);
  return `<section class="card"><div class="bhero">${battery(b, 200)}<div class="info"><div class="mono">${esc(b.id)}</div><div style="margin-top:6px">${stateTag(st)}</div><div class="whbig">${nf(bStored(b), 1)}<small> Wh</small></div><div class="sub">${t('of_cap', 'of {c} Wh usable ({m} Wh rated)', { c: nf(effCap(b), 1), m: nf(b.capWh) })}</div>
  <div class="btns">${b.deposited ? `<button class="btn sm" data-act="reattach" data-id="${b.id}">${ic('plug-zap')}${t('reattach', 'Reattach to bike')}</button>` : b.connected ? `<button class="btn ghost sm" data-act="bconn" data-id="${b.id}" ${R.on ? 'disabled' : ''}>${ic('unplug')}${t('disconnect', 'Disconnect')}</button>` : `<button class="btn sm" data-act="bconn" data-id="${b.id}">${ic('plug-zap')}${t('connect', 'Connect')}</button>`}</div></div></div>
  ${simNote(t('tele_sim', 'Battery telemetry is simulated — no physical hardware is connected.'))}</section>
  <div class="card"><h3>${ic('gauge')}${t('b_details', 'Battery details')}</h3>
  <div class="kv"><span>${t('charge_pct', 'Charge')}</span><b>${nf(bStored(b) / effCap(b) * 100, 1)}%</b></div>
  <div class="kv"><span>${t('rated', 'Maximum capacity')}</span><b>${nf(b.capWh)} Wh</b></div>
  <div class="kv"><span>${t('stored', 'Energy stored')}</span><b>${nf(bStored(b), 2)} Wh</b></div>
  <div class="kv"><span>${t('health', 'Health')}</span><b>${nf(b.health, 1)}%</b></div>
  <div class="kv"><span>${t('cycles', 'Charge cycles completed')}</span><b>${nf(b.cycles, 1)}</b></div>
  <div class="kv"><span>${t('est_gen', 'Estimated generation while cycling')}</span><b>${nf(pe, 1)} W</b></div>
  <div class="kv"><span>${t('ttf', 'Estimated time until full')}</span><b>${isFinite(ttf) ? (ttf < 1 / 60 ? t('full_now', 'full') : Math.floor(ttf) + ' h ' + pad(Math.round(ttf % 1 * 60)) + ' min') : '—'}</b></div>
  <div class="kv"><span>${t('registered', 'Registered')}</span><b>${fD(b.registered, { day: 'numeric', month: 'short', year: 'numeric' })}</b></div></div>
  <div class="card"><div class="row sp"><h3>${ic('shield')}${t('at_t', 'Anti-theft GPS')}</h3>${simTag()}</div>
  <div id="bmap" style="height:190px;border-radius:16px;margin-top:12px;background:var(--card2)"></div>
  <div class="kv" style="margin-top:6px"><span>${t('at_last', 'Last known position')}</span><b>${b.gps ? nf(b.gps.lat, 4) + ', ' + nf(b.gps.lng, 4) : '—'}</b></div><div class="kv"><span>${t('at_upd', 'Updated')}</span><b>${b.gps ? fDT(b.gps.t) : '—'}</b></div>
  <div class="kv"><span>${t('status', 'Status')}</span><b>${b.stolen ? `<span class="tag bad">${t('at_stolen', 'Reported stolen · locked')}</span>` : `<span class="tag">${ic('shield-check')}${t('at_on', 'Protected')}</span>`}</b></div>
  <p class="sub" style="margin:10px 0 0">${t('at_p', 'The battery’s GPS is used only to protect it from theft. It doesn’t record your journeys and has nothing to do with points: rewards come only from the energy a column measures.')}</p>
  ${b.seen ? `<ul class="errs ok"><li>${ic('map-pinned')}<span>${t('at_seen', 'Detected at the {s} column on {d}.', { s: esc((DB.stations.find(x => x.id === b.seen.stationId) || {}).name), d: fDT(b.seen.t) })}</span></li></ul>` : ''}
  <div class="btns">${b.stolen ? `<button class="btn" data-act="found" data-id="${b.id}">${ic('check')}${t('at_found', 'I’ve found it')}</button>` : `<button class="btn bad" data-act="stolen" data-id="${b.id}">${ic('siren')}${t('at_report', 'Report stolen')}</button>`}</div></div>
  <div class="card"><h3>${ic('qr-code')}${t('b_label', 'Battery label')}</h3><p class="sub" style="margin:6px 0 0">${t('b_label_p2', 'The column reads this ID automatically when you insert the battery.')}</p>${qrSvg('ECOFE-BAT:' + b.id)}<div class="code" style="font-size:16px">${esc(b.id)}</div></div>
  <div class="card"><h3>${ic('history')}${t('ch_hist', 'Charging history')}</h3><div class="list">${hist.length ? hist.map(h => `<div class="item" style="cursor:default"><span class="bico" style="background:${h.kind === 'deposit' ? 'var(--lime)' : 'var(--forest2)'};color:${h.kind === 'deposit' ? 'var(--char)' : '#fff'}">${ic(h.kind === 'deposit' ? 'package' : h.kind === 'register' ? 'plus' : 'zap')}</span><span class="mid"><span class="tt">${h.kind === 'deposit' ? t('h_dep', 'Deposited at a station') : h.kind === 'register' ? t('h_reg', 'Registered') : t('h_chg', 'Charged while cycling')}</span><span class="ds">${fDT(h.t)}</span></span><b class="pp">${h.wh != null ? (h.kind === 'deposit' ? '−' : '+') + nf(h.wh, 1) + ' Wh' : ''}</b></div>`).join('') : `<div class="empty">${t('no_hist', 'No charging history yet.')}</div>`}</div></div>
  <div class="btns"><button class="btn ghost" data-act="report" data-kind="battery">${ic('triangle-alert')}${t('report', 'Report a problem')}</button><button class="btn ghost" data-act="replace">${ic('repeat')}${t('replace', 'Register replacement')}</button></div>`;
}
function eDevices(u) {
  const bk = bikeOf(u), L = myBatts(u);
  return `<div class="card"><div class="row sp"><h3>${ic('bike')}${t('attach', 'Bicycle attachment')}</h3>${bk ? simTag() : ''}</div>
  ${bk ? `<div class="kv"><span>${t('dev_id', 'Device ID')}</span><b class="mono">${esc(bk.id)}</b></div><div class="kv"><span>${t('bike_name', 'Bicycle')}</span><b>${esc(bk.name)}</b></div><div class="kv"><span>${t('model', 'Model')}</span><b>${esc(bk.model)}</b></div><div class="kv"><span>${t('registered', 'Registered')}</span><b>${fD(bk.registered, { day: 'numeric', month: 'short', year: 'numeric' })}</b></div>
  <div class="btns"><button class="btn ghost sm" data-act="regbike">${ic('pencil')}${t('edit', 'Edit')}</button><button class="btn ghost sm" data-act="report" data-kind="device">${ic('triangle-alert')}${t('report', 'Report a problem')}</button></div>`
    : `<p class="sub">${t('no_bike', 'No attachment registered yet.')}</p><button class="btn wide" data-act="regbike">${ic('plus')}${t('reg_bike', 'Register attachment')}</button>`}</div>
  <div class="card"><h3>${ic('battery')}${t('batts', 'Your batteries')}</h3><div class="list">${L.length ? L.map(b => `<div class="item" style="cursor:default">${battery(b, 54)}<span class="mid"><span class="tt mono">${esc(b.id)}</span><span class="ds">${stateLabel(bState(b))} · ${nf(bStored(b), 1)} / ${nf(b.capWh)} Wh · ${t('health', 'Health')} ${nf(b.health, 0)}%</span></span>${u.batteryId === b.id ? `<span class="tag lime">${t('active', 'Active')}</span>` : `<button class="btn sm ghost" data-act="usebatt" data-id="${b.id}" ${R.on ? 'disabled' : ''}>${t('use', 'Use')}</button>`}</div>`).join('') : `<div class="empty">${t('no_batts', 'No batteries yet.')}</div>`}</div>
  <button class="btn ghost wide" style="margin-top:6px" data-act="regbatt">${ic('plus')}${t('reg_batt', 'Register battery')}</button></div>
  <div class="card"><h3>${ic('bluetooth')}${t('hw', 'Hardware connection')}</h3><p class="sub">${t('hw_p', 'No physical device is connected. ECOFe is ready to receive the same telemetry frames from an ESP32 over Bluetooth Low Energy or Wi-Fi once a prototype exists. Until then, every reading in the app is simulated and labelled.')}</p><button class="btn ghost wide sm" data-act="ble">${ic('bluetooth')}${t('ble', 'Connect real hardware (experimental)')}</button></div>`;
}
function eJourneys(u) {
  const items = [...ridesOf(u).map(r => ({ k: 'ride', t: r.start, r })), ...DB.journeys.filter(j => j.uid === u.id).map(j => ({ k: 'j', t: j.start, j }))].sort((a, b) => b.t - a.t).slice(0, 40);
  return `<div class="card"><h3>${ic('footprints')}${t('other_j', 'Log a walk or ride without the generator')}</h3><p class="sub" style="margin:6px 0 0">${t('other_j_p', 'Counts towards your distance and CO₂ statistics. Only verified energy deposits earn EcoPoints.')}</p>
  <form data-form="journey" novalidate><div class="fgrid"><div><label class="f" for="jt">${t('type', 'Type')}</label><select class="in" id="jt" name="type"><option value="walk">${t('walk', 'Walk')}</option><option value="cycle">${t('cycle', 'Bike ride')}</option></select></div><div><label class="f" for="js">${t('started', 'Started')}</label><input class="in" id="js" name="start" type="datetime-local" value="${dtLocal(now() - 45 * 6e4)}"></div>
  <div><label class="f" for="jd">${t('dur', 'Duration (min)')}</label><input class="in" id="jd" name="dur" type="number" min="1" max="300" value="30"></div><div><label class="f" for="jk">${t('dist', 'Distance (km)')}</label><input class="in" id="jk" name="km" type="number" step="0.1" min="0" placeholder="3.0"></div></div>
  <button class="btn wide" style="margin-top:12px">${ic('plus')}${t('add', 'Check & add')}</button></form></div>
  <div class="card"><h3>${ic('history')}${t('e_hist', 'History')}</h3><div class="list">${items.length ? items.map(x => x.k === 'ride' ? `<button class="item" data-act="ride-summary" data-id="${x.r.id}"><span class="bico">${ic('zap')}</span><span class="mid"><span class="tt">${t('gen_ride', 'Generator ride')} · ${nf(x.r.km, 1)} km</span><span class="ds">${fDT(x.r.start)} · ${nf(x.r.addedWh, 1)} Wh ${t('stored_l', 'stored')} · ${x.r.source === 'gps+sim' ? 'GPS + ' : ''}${t('simulated', 'Simulated')}</span></span>${ic('chevron-right')}</button>`
    : `<div class="item" style="cursor:default"><span class="bico" style="background:var(--sage)">${ic(x.j.type === 'walk' ? 'footprints' : 'bike')}</span><span class="mid"><span class="tt">${x.j.type === 'walk' ? t('walk', 'Walk') : t('cycle', 'Bike ride')} · ${nf(x.j.km, 1)} km</span><span class="ds">${fDT(x.j.start)} · ${nf(x.j.dur)} min · ${x.j.source === 'manual' ? t('self_rep', 'Self-reported') : x.j.source}</span></span><span class="tag mute">${t('stats_only', 'Stats only')}</span></div>`).join('') : `<div class="empty">${t('no_j', 'No journeys yet.')}</div>`}</div></div>`;
}
const dtLocal = ms => { const p = E.romeParts(ms); return p.y + '-' + pad(p.m) + '-' + pad(p.d) + 'T' + pad(p.h) + ':' + pad(p.mi); };
const parseLocal = v => { const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(v || ''); return m ? E.romeTime(+m[1], +m[2], +m[3], +m[4], +m[5]) : NaN; };

/* ---------- ride engine ---------- */
function startRide() {
  const u = me(), b = activeBatt(u), bk = bikeOf(u); if (!b || !bk) return toast(t('need_setup', 'Register an attachment and connect a battery first.'));
  const st = bState(b); if (['maintenance', 'full', 'deposited'].includes(st)) return toast(stateLabel(st));
  if (!b.connected) b.connected = true;
  Object.assign(R, { on: true, paused: false, bid: b.id, uid: u.id, start: now(), st: E.newRide(b.stored), samples: [{ s: 0, p: 0 }], last: performance.now(), frame: null, gpsKmh: 0 });
  b.charging = true;
  if (R.prm.speedSource === 'gps') startGps();
  R.iv = setInterval(rideLoop, 250); save(); render();
}
function rideLoop() {
  const n = performance.now(), dtR = Math.min(2, (n - R.last) / 1000); R.last = n;
  if (!R.on || R.paused) return;
  const b = DB.batteries[R.bid], accel = R.prm.speedSource === 'gps' ? 1 : R.prm.accel;
  let left = dtR * accel; const prm = { ...R.prm, chargeEff: S().chargeEff, capWh: b.capWh, health: b.health };
  R.st.gpsKmh = R.gpsKmh;
  while (left > 0) { const dt = Math.min(5, left); E.rideTick(R.st, prm, dt); left -= dt; }
  R.samples.push({ s: R.st.simSec, p: R.st.pe }); if (R.samples.length > 480) R.samples = R.samples.filter((_, i) => i % 2 === 0);
  const soc = R.st.stored / effCap(b), Vt = E.packVoltage(soc, R.st.pe > 0);
  R.frame = E.frame({ batteryId: b.id, deviceId: me().bikeId, voltage: Vt, current: R.st.pe * S().chargeEff / Vt, storedWh: R.st.stored, tempC: 21 + R.st.pe * 0.06, chargePct: soc * 100, timestamp: now(), source: 'simulated' });
  if (R.st.full && !R.fullNoted) { R.fullNoted = true; toast(t('now_full', 'Battery full — the generator has disengaged. Head to a station.')); }
  updRide();
}
function updRide() {
  if (V.view !== 'energy' || V.eTab !== 'ride' || !$('#rTime')) return;
  const st = R.st, b = DB.batteries[R.bid]; if (!st || !b) return;
  const sec = Math.floor(st.simSec), h = Math.floor(sec / 3600);
  $('#rTime').textContent = (h ? h + ':' : '') + pad(Math.floor(sec % 3600 / 60)) + ':' + pad(sec % 60);
  $('#rSpd').textContent = nf(st.kmh, 1); $('#rKm').textContent = nf(st.km, 2); $('#rW').textContent = nf(st.pe, 1); $('#rWh').textContent = nf(st.genWh, 2);
  $('#rPct').textContent = Math.round(st.stored / effCap(b) * 100) + '%'; $('#rCo2').textContent = nf(st.km * S().co2 * 1000);
  $('#rBatt').innerHTML = battery(b, 96);
  $('#rNote').textContent = R.paused ? t('paused', 'Paused — no generation while stopped.') : st.full ? t('full_note', 'Battery full. The battery management system stopped charging, so the generator no longer adds resistance.') : t('r_live', 'Stored {s} Wh · charging loss {l} Wh · time ×{a}', { s: nf(st.addedWh, 2), l: nf(st.chargeLoss, 2), a: R.prm.speedSource === 'gps' ? 1 : R.prm.accel });
  const j = $('#rJson'); if (j && R.frame) j.textContent = JSON.stringify(R.frame, null, 2);
  drawLive(); icons();
}
function drawLive() {
  const s = $('#rFig svg'); if (!s) return; const W = s.clientWidth, H = s.clientHeight; if (!W) return;
  const D = R.samples || [], mx = Math.max(10, ...D.map(d => d.p)) * 1.15, s0 = D.length ? D[0].s : 0, s1 = Math.max(s0 + 1, D.length ? D[D.length - 1].s : 1);
  const X = v => 4 + (v - s0) / (s1 - s0) * (W - 8), Y = p => H - 18 - p / mx * (H - 30);
  const pts = D.map(d => X(d.s).toFixed(1) + ',' + Y(d.p).toFixed(1)).join(' ');
  s.setAttribute('viewBox', `0 0 ${W} ${H}`);
  s.innerHTML = `<line x1="0" x2="${W}" y1="${H - 18}" y2="${H - 18}" stroke="rgba(255,255,255,.15)"/><text x="6" y="14" font-size="12" fill="#a9b5ad">${t('power_w', 'Electrical power (W)')} · max ${nf(mx / 1.15, 0)}</text>${D.length > 1 ? `<polygon points="${X(s0)},${H - 18} ${pts} ${X(D[D.length - 1].s)},${H - 18}" fill="#b8e62e" opacity=".15"/><polyline points="${pts}" fill="none" stroke="#b8e62e" stroke-width="2.4" stroke-linejoin="round"/>` : ''}<text x="${W - 6}" y="${H - 4}" text-anchor="end" font-size="11" fill="#a9b5ad">${t('sim_time', 'simulated time')}</text>`;
}
function endRide() {
  if (!R.on) return; clearInterval(R.iv); stopGps();
  const u = DB.users[R.uid], b = DB.batteries[R.bid], st = R.st;
  b.charging = false; b.stored = E.r2(st.stored);
  if (st.addedWh > 0.005) { b.chargeSeq = (b.chargeSeq || 0) + 1; E.wear(b, st.addedWh); b.history.push({ t: now(), kind: 'charge', wh: E.r2(st.addedWh) }); }
  const step = Math.max(1, Math.ceil(R.samples.length / 120));
  b.gps = { lat: 44.832 + Math.random() * 0.016, lng: 11.608 + Math.random() * 0.026, t: now() };
  const ride = { id: 'R-' + uid(), uid: u.id, batteryId: b.id, bikeId: u.bikeId, start: R.start, end: now(), simSec: Math.round(st.simSec), km: E.r2(st.km), avgKmh: st.simSec ? E.r2(st.km / (st.simSec / 3600)) : 0, mechWh: E.r2(st.mechWh), genWh: E.r2(st.genWh), addedWh: E.r2(st.addedWh), chargeLoss: E.r2(st.chargeLoss), rejected: E.r2(st.rejected), source: R.prm.speedSource === 'gps' ? 'gps+sim' : 'simulated', params: { mechW: R.prm.mechW, genEff: R.prm.genEff, chargeEff: S().chargeEff, accel: R.prm.accel }, samples: R.samples.filter((_, i) => i % step === 0).map(x => ({ s: Math.round(x.s), p: E.r2(x.p) })) };
  if (st.simSec >= 30) DB.rides.push(ride);
  Object.assign(R, { on: false, paused: false, fullNoted: false }); save(); render();
  if (st.simSec < 30) return toast(t('too_short', 'Ride shorter than 30 seconds — not saved.'));
  rideSummary(ride.id);
}
function rideSummary(id) {
  const r = DB.rides.find(x => x.id === id); if (!r) return; const b = DB.batteries[r.batteryId];
  const dur = r.simSec, h = Math.floor(dur / 3600), m = Math.round(dur % 3600 / 60);
  const pts = r.samples && r.samples.length > 1 ? r.samples : null;
  CH.rs = pts ? { type: 'line', data: pts.map(x => ({ l: Math.round(x.s / 60) + "'", full: Math.round(x.s / 60) + ' min', v: x.p })), unit: 'W', min: 5, color: 'var(--forest2)', sm: true, fmt: d => nf(d.v, 1) + ' W' } : null;
  sheet(`<div class="row sp"><h2>${t('r_sum_t', 'Ride summary')}</h2>${simTag()}</div><p class="sub" style="margin:4px 0 0">${fDT(r.start)}</p>
  ${CH.rs ? chartBox('rs', CH.rs) : ''}
  <div class="kv"><span>${t('duration', 'Duration')}</span><b>${h ? h + ' h ' : ''}${m} min</b></div><div class="kv"><span>${t('distance', 'Distance')}</span><b>${nf(r.km, 2)} km</b></div><div class="kv"><span>${t('avg_speed', 'Average speed')}</span><b>${nf(r.avgKmh, 1)} km/h</b></div>
  <div class="kv"><span>${t('mech_in', 'Mechanical work into generator')}</span><b>${nf(r.mechWh, 2)} Wh</b></div><div class="kv"><span>${t('elec_gen', 'Electricity generated')}</span><b>${nf(r.genWh, 2)} Wh</b></div><div class="kv"><span>${t('stored_bat', 'Stored in battery')}</span><b>${nf(r.addedWh, 2)} Wh</b></div><div class="kv"><span>${t('ch_loss', 'Charging loss')}</span><b>${nf(r.chargeLoss, 2)} Wh</b></div>${r.rejected > 0.01 ? `<div class="kv"><span>${t('rejected', 'Not stored (battery full)')}</span><b>${nf(r.rejected, 2)} Wh</b></div>` : ''}
  <div class="kv"><span>${t('co2_av', 'CO₂ avoided vs a car')}</span><b>${nf(r.km * S().co2 * 1000)} g</b></div>${b ? `<div class="kv"><span>${t('batt_now', 'Battery now')}</span><b>${nf(b.stored, 1)} / ${nf(effCap(b), 1)} Wh</b></div>` : ''}
  <div class="callout">${ic('info')}<span>${t('no_pts_yet', 'No EcoPoints yet. Points are awarded only after this energy is delivered and verified at a collection station.')}</span></div>
  <div class="btns"><button class="btn ghost" data-act="close">${t('close', 'Close')}</button><button class="btn" data-act="navclose" data-v="stations">${ic('map-pinned')}${t('find_st', 'Find a station')}</button></div>`);
  if (CH.rs) setTimeout(() => drawChart('rs'), 30);
}
let GPS = null;
function startGps() {
  if (!navigator.geolocation) { toast(t('no_geo', 'Location isn’t available. Using simulated speed.')); R.prm.speedSource = 'sim'; return; }
  let last = null;
  try {
    GPS = navigator.geolocation.watchPosition(p => {
      const c = p.coords; if (c.accuracy > 35) return; const pt = [c.latitude, c.longitude];
      if (c.speed != null && c.speed >= 0) R.gpsKmh = Math.min(S().maxCycleKmh, c.speed * 3.6);
      else if (last) { const d = hav(last.pt, pt), dt = (p.timestamp - last.t) / 36e5; if (dt > 0) R.gpsKmh = Math.min(S().maxCycleKmh, d / dt); }
      last = { pt, t: p.timestamp }; V.loc = pt;
    }, () => { toast(t('geo_block', 'Location is blocked here (Claude’s preview can’t use GPS). Switched to simulated speed.')); R.prm.speedSource = 'sim'; stopGps(); render(); }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  } catch (e) { R.prm.speedSource = 'sim'; }
}
function stopGps() { if (GPS != null) try { navigator.geolocation.clearWatch(GPS); } catch (e) { } GPS = null; }

/* =========================================================
   Stations & map
   ========================================================= */
let MAP = null;
function vStations(u) {
  const b = activeBatt(u), st = bState(b);
  const ms = mySession(u);
  return `<h1 class="pt">${t('n_st', 'Stations')}</h1><p class="lead">${t('st_lead2', 'Battery collection columns across Ferrara. At a column, scan its QR code to connect, insert your battery, and the column measures the energy and sends the points to the app.')}</p>
  ${ms ? `<button class="tile" data-act="nav" data-v="column" style="background:var(--limel)"><span class="bico" style="background:var(--lime);color:var(--char)">${ic('plug-zap')}</span><span class="mid"><b>${t('conn_to', 'Connected to {s}', { s: esc(ms.name) })}</b><span class="sub">${t('open_col', 'Open the column screen')}</span></span>${ic('chevron-right')}</button>` : `<button class="btn lime wide" style="margin-top:14px" data-act="col-scan">${ic('scan-line')}${t('scan_col', 'Scan a column’s QR code')}</button>`}
  ${b && (st === 'ready' || st === 'full') ? `<div class="card" style="display:flex;gap:12px;align-items:center;background:var(--limel);box-shadow:none">${battery(b, 60)}<div style="flex:1"><b>${t('ready_dep', '{w} Wh ready to deliver', { w: nf(b.stored, 1) })}</b><div class="sub">${t('ready_dep_s', '≈ {p} EcoPoints after verification', { p: nf(E.pointsForWh(b.stored * 0.92, S().whRate)) })}</div></div></div>` : ''}
  <div id="map" role="region" aria-label="${t('map_l', 'Map of collection stations in Ferrara')}"></div>
  <div class="legend"><span><i style="background:#3f9a4a"></i>${t('s_av', 'Available')}</span><span><i style="background:#e0a526"></i>${t('s_busy', 'Busy')}</span><span><i style="background:#c9502b"></i>${t('s_un', 'Unavailable')}</span><span><i style="background:#3d7bd9"></i>${t('you', 'You')}</span></div>
  <p class="sub" id="mapnote" hidden style="margin:8px 0 0">${t('tiles_off', 'Map tiles can’t load in this preview, so a simplified outline of the city walls is shown. On a hosted copy the full OpenStreetMap basemap appears.')}</p>
  ${simNote(t('st_demo', 'Demonstration locations only — these are not existing municipal infrastructure.'))}
  <div class="row sp" style="margin-top:16px"><h2 style="font-size:19px">${t('all_st', 'All stations')}</h2>${V.loc ? '' : `<button class="link" data-act="locate">${ic('navigation')} ${t('my_loc', 'My location')}</button>`}</div>
  <div class="card" style="padding-block:4px">${nearStations().map(stationRow).join('')}</div>`;
}
function initMap() {
  const el = $('#map'); if (!el) return;
  if (!window.L) { el.innerHTML = `<div class="empty" style="padding-top:120px">${ic('map')}<div>${t('map_off', 'The map library could not load. The station list below still works.')}</div></div>`; icons(); return; }
  MAP = L.map(el, { zoomControl: true, scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false }).setView(V.focus || [44.8392, 11.6205], V.focus ? 16 : 14);
  let errs = 0; const tiles = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(MAP);
  tiles.on('tileerror', () => { if (++errs === 3) $('#mapnote')?.removeAttribute('hidden'); });
  L.polygon(WALLS, { color: '#2f6a4b', weight: 3, fillColor: '#8fb08a', fillOpacity: 0.12, dashArray: '6 6' }).addTo(MAP).bindTooltip(t('walls', 'City walls (simplified outline)'));
  L.polyline(VOLANO, { color: '#5b8fb9', weight: 6, opacity: 0.55 }).addTo(MAP).bindTooltip('Po di Volano');
  STREETS.forEach(s => L.polyline(s, { color: '#7d8a83', weight: 2.5, opacity: 0.7 }).addTo(MAP));
  for (const s of DB.stations) {
    const m = L.marker([s.lat, s.lng], { title: s.name, keyboard: true, icon: L.divIcon({ className: '', html: `<div class="mk ${s.status}"><span>${stationInv(s).length}</span></div>`, iconSize: [30, 30], iconAnchor: [15, 30] }) }).addTo(MAP);
    m.on('click', () => showStation(s.id));
  }
  if (V.loc) L.marker(V.loc, { icon: L.divIcon({ className: '', html: '<div class="me-dot"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }) }).addTo(MAP);
  MAP.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
  const m = MAP, focus = V.focus, fit = () => { if (MAP !== m) return; m.invalidateSize({ animate: false }); if (!focus) m.fitBounds(L.latLngBounds(DB.stations.map(s => [s.lat, s.lng]).concat(V.loc ? [V.loc] : [])), { padding: [28, 28], animate: false }); };
  fit(); setTimeout(fit, 80); V.focus = null;
}
let BMAP = null;
function initBattMap() {
  const el = $('#bmap'), b = activeBatt(me()); if (!el || !b || !b.gps) return;
  if (!window.L) { el.innerHTML = `<div class="empty">${t('map_off', 'The map library could not load. The station list below still works.')}</div>`; return; }
  BMAP = L.map(el, { zoomControl: false, attributionControl: true, dragging: false, scrollWheelZoom: false, zoomAnimation: false, fadeAnimation: false }).setView([b.gps.lat, b.gps.lng], 15);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(BMAP);
  BMAP.attributionControl.setPrefix(false);
  L.polygon(WALLS, { color: '#2f6a4b', weight: 2, fillOpacity: 0.06, dashArray: '5 5' }).addTo(BMAP);
  L.circle([b.gps.lat, b.gps.lng], { radius: 60, color: b.stolen ? '#c9502b' : '#2f6a4b', weight: 1, fillOpacity: 0.15 }).addTo(BMAP);
  L.marker([b.gps.lat, b.gps.lng], { icon: L.divIcon({ className: '', html: `<div class="mk ${b.stolen ? 'unavailable' : 'available'}"><span>⚡</span></div>`, iconSize: [30, 30], iconAnchor: [15, 30] }) }).addTo(BMAP);
  setTimeout(() => BMAP && BMAP.invalidateSize({ animate: false }), 60);
}
function showStation(id) {
  const s = DB.stations.find(x => x.id === id); if (!s) return; const u = me(), inv = stationInv(s).length, live = E.sessionLive(s, now()), mine = live && s.session.uid === u.id, busy = live && !mine;
  const from = V.loc ? V.loc.join(',') : '', dir = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_bike&route=${encodeURIComponent(from + ';' + s.lat + ',' + s.lng)}`;
  sheet(`<div class="row sp"><h2>${esc(s.name)}</h2><span class="tag ${s.status === 'available' ? '' : s.status === 'busy' ? 'amber' : 'bad'}"><span class="sdot s-${s.status}" style="width:8px;height:8px;box-shadow:none"></span>${stLabel(s.status)}</span></div>
  <p class="sub" style="margin:4px 0 0">${esc(s.addr)}, Ferrara${V.loc ? ' · ' + nf(hav(V.loc, [s.lat, s.lng]), 2) + ' km ' + t('away', 'away') : ''}</p>
  ${s.maint ? `<ul class="errs"><li>${ic('wrench')}<span>${esc(s.maint)}</span></li></ul>` : ''}
  <div class="kv" style="margin-top:8px"><span>${t('hours', 'Opening hours')}</span><b>${s.hours}</b></div><div class="kv"><span>${t('slots', 'Free exchange slots')}</span><b>${s.slotsFree} / ${s.slots}</b></div><div class="kv"><span>${t('inv', 'Replacement batteries available')}</span><b>${inv}</b></div><div class="kv"><span>${t('collected', 'Energy collected')}</span><b>${fWh(stationWh(s))}</b></div><div class="kv"><span>${t('eff', 'Transfer efficiency')}</span><b>${Math.round(s.eff * 100)}%</b></div>
  <div class="card" style="box-shadow:none;background:var(--card2);margin-top:12px"><b>${t('how_col', 'How it works at the column')}</b>${[t('h1', 'Scan the QR code on the column to connect.'), t('h2', 'Insert your battery: the column takes it, extracts the energy and measures it.'), t('h3', 'Your EcoPoints appear in the app.'), t('h4', 'Tap Disconnect so the next person can connect.')].map((x, i) => `<div class="row" style="margin-top:8px;align-items:flex-start"><span class="coin" style="font-size:12px;font-weight:800">${i + 1}</span><span class="sub">${x}</span></div>`).join('')}</div>
  ${simNote(t('st_demo', 'Demonstration locations only — these are not existing municipal infrastructure.'))}
  <div class="btns">${mine ? `<button class="btn lime" data-act="navclose" data-v="column">${ic('plug-zap')}${t('open_col', 'Open the column screen')}</button>` : busy ? `<button class="btn ghost" disabled>${ic('user')}${t('in_use', 'In use by someone else')}</button>` : `<button class="btn lime" data-act="col-scan" data-id="${s.id}" ${s.status === 'unavailable' ? 'disabled' : ''}>${ic('scan-line')}${t('scan_conn', 'Scan QR to connect')}</button>`}</div>
  <a class="btn ghost wide" style="margin-top:10px" href="${dir}" target="_blank" rel="noopener">${ic('navigation')}${t('dirs', 'Directions (OpenStreetMap)')}</a>`);
}
function locate() {
  if (!navigator.geolocation) return toast(t('no_geo2', 'Location isn’t available in this browser.'));
  navigator.geolocation.getCurrentPosition(p => { V.loc = [p.coords.latitude, p.coords.longitude]; render(); toast(t('loc_ok', 'Distances now use your location.')); }, () => toast(t('geo_block2', 'Location is blocked. Claude’s preview can’t use location — open the hosted version on your phone.')), { enableHighAccuracy: true, timeout: 10000 });
}

/* =========================================================
   Column session: scan the column's QR → connect → insert the battery →
   the column extracts and measures the energy → points arrive → disconnect
   ========================================================= */
const ERR = c => ({ station_missing: t('e_st', 'Choose a collection station.'), station_down: t('e_stdown', 'This station is unavailable.'), station_full: t('e_stfull', 'This station has no free slots.'), station_busy: t('e_busy', 'Someone else is connected to this column. Wait until they disconnect.'), not_connected: t('e_nc', 'Connect to this column first by scanning its QR code.'), battery_unknown: t('e_bunk', 'No registered battery has this ID.'), battery_owner: t('e_bown', 'This battery isn’t registered to your account.'), battery_stolen: t('e_stolen', 'This battery is reported stolen. The column has locked it and alerted the operator.'), battery_maint: t('e_bmaint', 'This battery needs maintenance before it can be deposited.'), battery_charging: t('e_bchg', 'End your ride before depositing.'), battery_already: t('e_bdup', 'This energy has already been deposited. Charge the battery on a new ride first.'), battery_low: t('e_blow', 'At least {m} Wh is needed for a deposit.', { m: S().minDepositWh }), tx_reused: t('e_tx', 'This transaction ID has already been used.'), meter_invalid: t('e_meter', 'The meter reading must be above 0 and no more than the energy stored.') }[c] || c);
const mySession = u => u && DB.stations.find(s => E.sessionLive(s, now()) && s.session.uid === u.id) || null;
let COL = { phase: 'idle' };
const randGps = () => [44.832 + Math.random() * 0.016, 11.608 + Math.random() * 0.026];
function connectTo(stationId) {
  const u = me(), errs = E.connect(DB, stationId, u.id, now());
  DB.stations.forEach(syncStation);
  if (errs.length) { save(); return sheet(`<h2>${t('conn_fail', 'Can’t connect')}</h2><ul class="errs">${errs.map(c => `<li>${ic('circle-alert')}<span>${ERR(c)}</span></li>`).join('')}</ul><div class="btns"><button class="btn" data-act="close">${t('ok', 'OK')}</button></div>`); }
  COL = { phase: 'idle' }; save(); closeSheet(); V.view = 'column'; render(); scrollTo({ top: 0 });
  toast(t('conn_ok', 'Connected to {s}.', { s: DB.stations.find(x => x.id === stationId).name }));
}
function scanColumn(simId) {
  openScan(raw => { const m = /^ECOFE-ST:([A-Z0-9-]+)$/i.exec(String(raw).trim()); if (!m) return toast(t('not_col', 'That QR code isn’t an ECOFe column.')); connectTo(m[1].toUpperCase()); }, simId || (nearStations().find(s => s.status !== 'unavailable' && !E.sessionLive(s, now())) || {}).id);
}
function colInsert(bid) {
  const u = me(), s = mySession(u), b = DB.batteries[bid]; if (!s || !b || COL.phase === 'measuring') return;
  if (R.on && R.bid === bid) return toast(t('end_first', 'End your ride first.'));
  s.session.last = now();
  const errs = E.checkDeposit(DB, { uid: u.id, batteryId: bid, stationId: s.id }, S());
  if (errs.includes('battery_stolen')) { b.gps = { lat: s.lat, lng: s.lng, t: now() }; b.seen = { stationId: s.id, t: now() }; }
  if (errs.length) { COL = { phase: 'refused', bid, errs }; save(); return render(); }
  COL = { phase: 'measuring', bid, tr: E.transfer(b.stored, s.eff, (Math.random() - 0.5) * 0.01), rankBefore: rankOf(u).pos, t0: performance.now() };
  render(); requestAnimationFrame(colAnim);
}
const COL_MS = 3400;
function colAnim() {
  if (COL.phase !== 'measuring') return;
  const p = Math.min(1, (performance.now() - COL.t0) / COL_MS), e = 1 - Math.pow(1 - p, 2), b = DB.batteries[COL.bid];
  const m = $('#colMeter'), bar = $('#colBar'), bt = $('#colBatt');
  if (m) m.textContent = nf(COL.tr.delivered * e, 2);
  if (bar) bar.style.width = (e * 100) + '%';
  if (bt) bt.style.setProperty('--p', Math.max(0, (1 - e) * b.stored / effCap(b)));
  if (p < 1) requestAnimationFrame(colAnim); else colFinish();
}
function colFinish() {
  if (COL.phase !== 'measuring') return;
  const u = me(), s = mySession(u); if (!s) { COL = { phase: 'idle' }; return render(); }
  try {
    const r = E.deposit(DB, { uid: u.id, batteryId: COL.bid, stationId: s.id, meterWh: COL.tr.delivered, meterSource: 'simulated' }, S(), now());
    const b = DB.batteries[COL.bid]; b.gps = { lat: s.lat, lng: s.lng, t: now() };
    COL = { phase: 'done', bid: COL.bid, receipt: r, rankBefore: COL.rankBefore }; DB.community = { ...community(), updated: now() };
  } catch (e) { COL = { phase: 'refused', bid: COL.bid, errs: e.codes || [e.message] }; }
  save(); render();
}
function colTakeBack() { const b = DB.batteries[COL.bid]; if (b && b.deposited) { b.deposited = false; b.connected = true; me().batteryId = b.id; } COL = { phase: 'idle' }; save(); }
function colSwap() {
  const u = me(), s = mySession(u), old = DB.batteries[COL.bid], nb = s && stationInv(s)[0]; if (!nb || !old) return;
  old.owner = 'station:' + s.id; old.deposited = false; old.connected = false;
  myBatts(u).forEach(b => b.connected = false);
  nb.owner = u.id; nb.connected = true; nb.deposited = false; nb.stored = 0; nb.history = nb.history || []; nb.history.push({ t: now(), kind: 'register', ref: s.id }); nb.gps = { lat: s.lat, lng: s.lng, t: now() };
  u.batteryId = nb.id; const dd = DB.deposits.find(x => x.id === COL.receipt.id); if (dd) dd.exchange = true;
  COL = { phase: 'idle', swapped: nb.id }; save();
}
function colDisconnect() {
  const u = me(), s = mySession(u); if (!s || COL.phase === 'measuring') return;
  if (COL.phase === 'done') colTakeBack();
  const done = E.disconnect(DB, s.id, u.id); DB.stations.forEach(syncStation); COL = { phase: 'idle' }; save();
  const D_ = DB.deposits.filter(d => done && (done.deposits || []).includes(d.id));
  V.view = 'stations'; render(); scrollTo({ top: 0 });
  sheet(`<div class="burst">${ic('unplug')}</div><h2 style="text-align:center">${t('disc_t', 'Disconnected')}</h2><p class="sub" style="text-align:center">${t('disc_p', '{s} is free for the next person.', { s: esc(s.name) })}</p>
  <div class="receipt"><div class="kv"><span>${t('sess_b', 'Batteries deposited')}</span><b>${D_.length}</b></div><div class="kv"><span>${t('delivered', 'Successfully delivered')}</span><b>${nf(sum(D_, 'delivered'), 2)} Wh</b></div><div class="kv"><span>${t('earned', 'EcoPoints earned')}</span><b>${nf(sum(D_, 'pts'))}</b></div></div>
  <div class="btns"><button class="btn" data-act="close">${t('ok', 'OK')}</button></div>`);
}
function columnArt(phase, b) {
  const p = b ? E.clamp(bStored(b) / effCap(b), 0, 1) : 0, inS = phase === 'measuring' || phase === 'done';
  return `<svg viewBox="0 0 300 190" role="img" aria-label="${t('col_art', 'Collection column with a battery slot and an energy meter')}" style="display:block;width:100%;height:auto">
  <defs><linearGradient id="cg" x1="0" x2="1"><stop offset="0" stop-color="#2f6a4b"/><stop offset="1" stop-color="#1f4d36"/></linearGradient></defs>
  <rect x="96" y="8" width="108" height="176" rx="18" fill="url(#cg)"/><rect x="108" y="22" width="84" height="44" rx="8" fill="#0f1a14"/>
  <text x="150" y="40" text-anchor="middle" font-size="9" fill="#a9b5ad" font-family="JetBrains Mono,monospace">${t('meter', 'Measurement')}</text>
  <text x="150" y="58" text-anchor="middle" font-size="15" font-weight="700" fill="#b8e62e" font-family="JetBrains Mono,monospace"><tspan id="colMeter">${phase === 'done' ? nf(COL.receipt.delivered, 2) : '0.00'}</tspan> Wh</text>
  <rect x="116" y="78" width="68" height="8" rx="4" fill="rgba(255,255,255,.12)"/><rect x="132" y="92" width="36" height="36" rx="4" fill="#fff"/>${'<path d="M136 96h8v8h-8zM156 96h8v8h-8zM136 116h8v8h-8zM148 108h4v4h-4zM156 116h4v4h-4z" fill="#1e2320"/>'}
  <rect x="120" y="138" width="60" height="38" rx="6" fill="#0f1a14"/>
  ${inS ? `<g class="slidein"><rect x="127" y="132" width="46" height="40" rx="5" fill="#33403a"/><rect x="131" y="136" width="38" height="32" rx="3" fill="#121614"/><rect id="colBattR" x="131" y="${136 + 32 * (1 - (phase === 'done' ? 0 : p))}" width="38" height="${32 * (phase === 'done' ? 0 : p)}" fill="#b8e62e"/></g>` : `<text x="150" y="161" text-anchor="middle" font-size="9" fill="#a9b5ad">${t('slot', 'battery slot')}</text>`}
  <path d="M90 100h-30" stroke="#b8e62e" stroke-width="3" stroke-dasharray="4 5" opacity="${phase === 'measuring' ? 1 : .25}"><animate attributeName="stroke-dashoffset" from="18" to="0" dur=".6s" repeatCount="indefinite"/></path>
  <g transform="translate(16 76)"><rect width="40" height="48" rx="7" fill="var(--card2)" stroke="var(--line)"/><rect x="7" y="8" width="26" height="7" rx="2" fill="var(--sage)"/><rect x="7" y="20" width="26" height="7" rx="2" fill="var(--sage)"/><rect x="7" y="32" width="26" height="7" rx="2" fill="#b8e62e"/></g>
  <path d="M210 100h30" stroke="#b8e62e" stroke-width="3" stroke-dasharray="4 5" opacity="${phase === 'done' ? 1 : .25}"/>
  <g transform="translate(246 78)"><rect width="36" height="44" rx="8" fill="var(--card2)" stroke="var(--line)"/><path d="M18 12v20M10 24l8 8 8-8" stroke="var(--forest2)" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></g>
  <text x="35" y="140" text-anchor="middle" font-size="10" fill="var(--muted)">${t('grid', 'city storage')}</text><text x="264" y="140" text-anchor="middle" font-size="10" fill="var(--muted)">${t('app_pts', 'points → app')}</text></svg>`;
}
function vColumn(u) {
  const s = mySession(u);
  if (!s) return `<h1 class="pt">${t('col', 'Column')}</h1><div class="card empty">${ic('unplug')}<div>${t('not_conn', 'You’re not connected to a column. Scan the QR code on a column to connect.')}</div><button class="btn wide" style="margin-top:14px" data-act="col-scan">${ic('scan-line')}${t('scan_col', 'Scan a column’s QR code')}</button></div>`;
  const sess = s.session, depsS = DB.deposits.filter(d => (sess.deposits || []).includes(d.id)), b = COL.bid ? DB.batteries[COL.bid] : null, inv = stationInv(s).length;
  const stepsL = [[t('cs1', 'Connected by QR code'), true], [t('cs2', 'Insert your battery'), COL.phase !== 'idle'], [t('cs3', 'The column extracts and measures the energy'), COL.phase === 'done'], [t('cs4', 'Points loaded into the app'), COL.phase === 'done'], [t('cs5', 'Disconnect so the next person can connect'), false]];
  let body = '';
  if (COL.phase === 'idle' || COL.phase === 'refused') {
    const L = myBatts(u);
    body = `${COL.phase === 'refused' ? `<div class="card"><h3>${ic('circle-alert')}${t('refused', 'The column refused this battery')}</h3><ul class="errs">${COL.errs.map(c => `<li>${ic('circle-alert')}<span>${ERR(c)}</span></li>`).join('')}</ul><p class="sub" style="margin:10px 0 0">${t('no_pts', 'No points were given.')}</p></div>` : ''}
    ${COL.swapped ? `<ul class="errs ok"><li>${ic('repeat')}<span>${t('exch_done', 'Replacement battery {id} is now connected to your bike.', { id: `<span class="mono">${esc(COL.swapped)}</span>` })}</span></li></ul>` : ''}
    <div class="card"><h3>${ic('battery')}${t('ins_t', 'Insert a battery into the column')}</h3><p class="sub" style="margin:6px 0 0">${t('ins_p', 'The column reads the battery’s ID, takes it, extracts the stored energy and measures exactly how much arrives.')}</p>
    <div class="list">${L.length ? L.map(x => `<div class="item" style="cursor:default">${battery(x, 54)}<span class="mid"><span class="tt mono">${esc(x.id)}</span><span class="ds">${stateLabel(bState(x))} · ${nf(bStored(x), 1)} Wh</span></span><button class="btn sm ${['ready', 'full'].includes(bState(x)) ? 'lime' : 'ghost'}" data-act="col-insert" data-id="${x.id}">${t('insert', 'Insert')}</button></div>`).join('') : `<div class="empty">${t('no_batts', 'No batteries yet.')}</div>`}</div></div>`;
  } else if (COL.phase === 'measuring') {
    body = `<div class="card"><h3>${ic('gauge')}${t('measuring', 'Extracting and measuring…')}</h3><div class="row" style="gap:14px;margin-top:10px"><div class="batt partial" id="colBatt" style="--p:${b.stored / effCap(b)};--h:90px"><div class="cap"></div><div class="body"><div class="fill"></div><div class="seg4"></div></div></div><div style="flex:1"><div class="sub">${t('before', 'Stored before deposit')}: ${nf(COL.tr.before, 2)} Wh</div><div class="bar" style="height:12px;margin-top:10px"><i id="colBar" style="width:0;transition:none"></i></div><p class="sub" style="margin:8px 0 0">${t('meas_p', 'The column’s meter counts the energy that actually arrives.')}</p></div></div>${simNote(t('m_sim_p', 'Simulated: station efficiency {e}% with ±0.5% meter noise.', { e: Math.round(s.eff * 100) }))}</div>`;
  } else {
    const r = COL.receipt, rk = rankOf(u).pos;
    body = `<div class="card"><div class="burst"><b>+${nf(r.pts)}</b></div><p style="text-align:center;margin:0;font-weight:800">${t('pts_loaded', 'EcoPoints loaded into the app')}</p>
    <div class="receipt"><div class="row sp"><b>${t('receipt', 'Digital receipt')}</b>${simTag()}</div><div class="kv"><span>${t('tx', 'Transaction ID')}</span><b class="mono">${r.id}</b></div><div class="kv"><span>${t('bid', 'Battery ID')}</span><b class="mono">${r.batteryId}</b></div><div class="kv"><span>${t('d1', 'Station')}</span><b>${esc(s.name)}</b></div><div class="kv"><span>${t('when', 'Date and time')}</span><b>${fDT(r.t)}</b></div><div class="kv"><span>${t('before', 'Stored before deposit')}</span><b>${nf(r.before, 2)} Wh</b></div><div class="kv"><span>${t('delivered', 'Successfully delivered')}</span><b>${nf(r.delivered, 2)} Wh</b></div><div class="kv"><span>${t('lost', 'Lost during transfer')}</span><b>${nf(r.lost, 2)} Wh</b></div><div class="kv"><span>${t('earned', 'EcoPoints earned')}</span><b>${nf(r.pts)}</b></div></div>
    <ul class="errs ok"><li>${ic('trophy')}<span>${rk < COL.rankBefore ? t('rank_up', 'You moved from #{a} to #{b} on the monthly leaderboard.', { a: COL.rankBefore, b: rk }) : t('rank_same', 'You are #{b} on the monthly leaderboard.', { b: rk })}</span></li></ul>
    <div class="btns"><button class="btn ghost" data-act="col-take">${ic('battery')}${t('take_back', 'Take back my battery (empty)')}</button>${inv ? `<button class="btn" data-act="col-swap">${ic('repeat')}${t('take', 'Take replacement')}</button>` : ''}</div></div>`;
  }
  return `<div class="row sp" style="margin-top:6px"><h1 class="pt">${esc(s.name)}</h1><span class="pill sm live"><span class="dot"></span>${t('connected', 'Connected')}</span></div>
  <p class="lead">${t('conn_since', 'Connected since {t} · {n} replacement batteries here', { t: fT(sess.since), n: inv })}</p>
  <div class="card" style="padding:10px">${columnArt(COL.phase, b)}</div>
  <div class="card" style="padding-block:6px">${stepsL.map(([l, ok], i) => `<div class="item" style="cursor:default;padding:9px 0"><span class="bico" style="width:30px;height:30px;border-radius:50%;background:${ok ? 'var(--lime)' : 'var(--card2)'};color:${ok ? 'var(--char)' : 'var(--muted)'}">${ok ? ic('check') : `<b style="font-size:13px">${i + 1}</b>`}</span><span class="mid"><span class="tt" style="font-size:14px">${l}</span></span></div>`).join('')}</div>
  ${body}
  ${depsS.length > 1 ? `<p class="sub" style="margin:12px 2px 0">${t('sess_sum', 'This session: {n} batteries · {w} Wh · {p} points', { n: depsS.length, w: nf(sum(depsS, 'delivered'), 1), p: nf(sum(depsS, 'pts')) })}</p>` : ''}
  <button class="btn bad wide" style="margin-top:16px" data-act="col-disc" ${COL.phase === 'measuring' ? 'disabled' : ''}>${ic('unplug')}${t('disconnect_col', 'Disconnect from column')}</button>
  <p class="sub" style="margin:10px 2px 0;font-size:13px">${t('auto_disc', 'If you forget, you’re disconnected automatically after 15 minutes without activity.')}</p>`;
}

/* ---------- QR scanning (camera, photo, or a simulated scan for the demo) ---------- */
const SCAN = { stream: null, timer: null };
function loadScript(src) { return new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); }); }
async function decodeImage(src) {
  if ('BarcodeDetector' in window) { try { const r = await new BarcodeDetector({ formats: ['qr_code'] }).detect(src); if (r[0]) return r[0].rawValue; } catch (e) { } }
  await loadScript('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js');
  const c = document.createElement('canvas'), w = src.videoWidth || src.naturalWidth || src.width, h = src.videoHeight || src.naturalHeight || src.height; if (!w) return null;
  c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(src, 0, 0, w, h);
  const r = window.jsQR && jsQR(x.getImageData(0, 0, w, h).data, w, h); return r ? r.data : null;
}
function openScan(cb, simId) {
  SCAN.cb = cb; const sim = simId && DB.stations.find(s => s.id === simId);
  sheet(`<div class="row sp"><h2>${t('scan', 'Scan QR code')}</h2><button class="iconbtn" data-act="scan-close" aria-label="${t('close', 'Close')}">${ic('x')}</button></div><video id="scanv" playsinline muted style="width:100%;border-radius:16px;background:#000;margin-top:12px;display:none"></video><p class="sub" id="scanmsg">${t('scan_p', 'Point the camera at the QR code, or upload a photo of it.')}</p>
  <label class="btn ghost wide" style="margin-top:10px">${ic('image')}${t('photo', 'Upload or take a photo')}<input type="file" accept="image/*" capture="environment" data-in="scanfile" hidden></label>
  ${sim ? `<button class="btn lime wide" style="margin-top:10px" data-act="scan-sim" data-v="ECOFE-ST:${sim.id}">${ic('flask-conical')}${t('scan_sim', 'Simulate scanning {s} (demo)', { s: esc(sim.name) })}</button>` : ''}`, { sticky: true });
  if (navigator.mediaDevices?.getUserMedia) navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(st => {
    SCAN.stream = st; const v = $('#scanv'); if (!v) return stopScan(); v.srcObject = st; v.style.display = 'block'; v.play();
    SCAN.timer = setInterval(async () => { const r = await decodeImage(v).catch(() => null); if (r) scanned(r); }, 500);
  }).catch(() => { const m = $('#scanmsg'); if (m) m.textContent = t('cam_off2', 'The camera isn’t available here (Claude’s preview blocks it). Upload a photo, or use the simulated scan.'); });
}
function stopScan() { clearInterval(SCAN.timer); SCAN.stream?.getTracks().forEach(x => x.stop()); SCAN.stream = null; }
function scanned(raw) { stopScan(); const cb = SCAN.cb; closeSheet(); cb && cb(String(raw)); }

/* =========================================================
   Rewards
   ========================================================= */
const lvMin = k => (LV().find(l => l.k === k) || { min: 0 }).min;
function rCard(u, r) {
  const c = CATS[r.cat] || CATS.local, bal = balanceOf(u).balance, exp = r.expires < now();
  return `<article class="rc"><div class="top2" style="background:linear-gradient(135deg,${c.c},color-mix(in srgb,${c.c} 55%,#1e2320))">${ic(c.ic, 'bgi')}<div class="row wrap" style="gap:6px"><span class="tag">${ic('flask-conical')}${t('sim_offer', 'Simulated offer')}</span>${r.pickup ? `<span class="tag">${ic('clock')}${r.pickup}</span>` : ''}${r.stock <= 6 ? `<span class="tag">${t('left', '{n} left', { n: r.stock })}</span>` : ''}</div></div>
  <div class="bd"><div class="biz">${esc(r.biz)} · ${esc(r.addr)}</div><div class="tt">${esc(tl(r.title))}</div><div class="sub" style="font-size:12.5px">${t('until', 'Offer ends {d}', { d: fD(r.expires, { day: 'numeric', month: 'short', year: 'numeric' }) })}</div>
  <div class="ft"><span class="cost">${coin()}${nf(r.cost)}</span><button class="btn sm ${bal >= r.cost && r.stock > 0 && !exp ? '' : 'ghost'}" data-act="redeem" data-id="${r.id}" ${r.stock > 0 && !exp ? '' : 'disabled'}>${r.stock <= 0 ? t('sold', 'Sold out') : exp ? t('ended', 'Ended') : bal >= r.cost ? t('redeem', 'Redeem') : t('more', '{n} more', { n: nf(r.cost - bal) })}</button></div></div></article>`;
}
function vRewards(u) {
  const mine = V.rTab === 'mine', bal = balanceOf(u); let body = '';
  if (!mine) {
    const L = DB.rewards.filter(r => V.rCat === 'all' || r.cat === V.rCat).sort((a, b) => a.cost - b.cost);
    const cats = [['all', t('cat_all', 'All'), 'store'], ['surplus', t('cat_surplus', 'Surprise bags'), 'croissant'], ['cafe', t('cat_cafe', 'Cafés'), 'coffee'], ['restaurant', t('cat_rest', 'Restaurants'), 'utensils'], ['supermarket', t('cat_super', 'Supermarkets'), 'shopping-cart'], ['clothing', t('cat_cloth', 'Clothing'), 'shirt'], ['transport', t('cat_bus', 'Public transport'), 'bus'], ['bike', t('cat_bike', 'Bike repair'), 'wrench'], ['local', t('cat_local', 'Local shops'), 'store']];
    body = `<div class="card" style="display:flex;gap:12px;align-items:center;background:var(--limel);box-shadow:none">${coin()}<div style="flex:1"><b>${t('you_have', 'You have {n} EcoPoints', { n: nf(bal.balance) })}</b><div class="sub">${S().expiry === 'never' ? t('exp_never', 'Unspent points don’t expire in this prototype.') : t('exp_soon', '{n} points expire within 7 days.', { n: nf(bal.soon) })}</div></div></div>
    <div class="chips" style="margin-top:14px">${cats.map(([k, l, i]) => `<button class="chip ${V.rCat === k ? 'on' : ''}" data-act="rcat" data-v="${k}">${ic(i)}${l}</button>`).join('')}</div>
    <div style="display:grid;gap:14px;margin-top:8px">${L.length ? L.map(r => rCard(u, r)).join('') : `<div class="empty">${t('none', 'No offers in this category.')}</div>`}</div>
    <div class="card"><h3>${ic('hand-coins')}${t('fund', 'Who pays for rewards?')}</h3><p class="sub" style="margin:6px 0 0">${t('fund_p', 'The electricity a bike generates is worth only a few cents. Reward value would come from proposed municipal funding for clean mobility and from partner businesses who gain customers — not from selling the electricity. All offers and partnerships shown here are simulated.')}</p></div>`;
  } else {
    const vs = DB.vouchers.filter(v => v.uid === u.id).sort((a, b) => b.t - a.t);
    body = vs.length ? vs.map(v => { const st = vStatus(v), c = CATS[v.cat] || CATS.local; return `<button class="ticket ${st === 'active' ? '' : 'off'}" data-act="voucher" data-id="${v.id}"><div class="l" style="background:${c.c}">${ic(c.ic)}</div><div class="r"><div class="row sp"><span class="sub" style="font-weight:700">${esc(v.biz)}</span><span class="tag ${st === 'active' ? 'lime' : 'mute'}">${vLabel(st)}</span></div><div style="font-weight:800;margin-top:2px">${esc(tl(v.title))}</div><div class="sub">${st === 'active' ? t('valid', 'Valid until {d}', { d: fD(v.exp, { day: 'numeric', month: 'short' }) }) : fD(v.usedAt || v.exp)}</div></div></button>`; }).join('') : `<div class="card empty">${ic('ticket')}<div>${t('no_v', 'No vouchers yet. Redeem an offer to get one.')}</div></div>`;
  }
  return `<h1 class="pt">${t('n_rew', 'Rewards')}</h1><div class="seg" style="margin-top:14px"><button class="${mine ? '' : 'on'}" data-act="rtab" data-v="market">${ic('store')}${t('market', 'Marketplace')}</button><button class="${mine ? 'on' : ''}" data-act="rtab" data-v="mine">${ic('ticket')}${t('my_v', 'My vouchers')}</button></div>${body}`;
}
const vStatus = v => v.used ? 'used' : v.exp < now() ? 'expired' : 'active';
const vLabel = s => ({ active: t('active', 'Active'), used: t('used', 'Used'), expired: t('expired', 'Expired') }[s]);
async function issueVoucher(db, u, r, when = now()) {
  const code = rid('ECO-', 4) + '-' + rid('', 4);
  const v = { id: 'V-' + uid(), uid: u.id, code, sig: null, rid: r.id, title: r.title, biz: r.biz, cat: r.cat, cost: r.cost, addr: r.addr, cond: r.cond, pickup: r.pickup || null, t: when, exp: Math.min(r.expires, when + (r.pickup ? 2 : 30) * 864e5), used: false };
  db.vouchers.push(v); db.ledger.push({ id: 'L-' + v.id, uid: u.id, t: when, kind: 'redeem', pts: -r.cost, ref: v.id });
  v.sig = (await sha(code + '|' + u.id + '|' + db.secret)).slice(0, 10); save();
  return v;
}
const vPayload = v => `ECOFE-V1|${v.code}|${v.uid}|${v.sig || 'legacy'}`;
function showVoucher(v) {
  const st = vStatus(v);
  sheet(`<h2>${esc(tl(v.title))}</h2><p class="sub" style="margin:4px 0 0">${esc(v.biz)} · ${esc(v.addr || '')}</p>
  ${st === 'active' ? qrSvg(vPayload(v)) : ''}<div class="code">${esc(v.code)}</div>
  <div class="kv"><span>${t('status', 'Status')}</span><b>${vLabel(st)}</b></div>${v.pickup ? `<div class="kv"><span>${t('pickup', 'Pick-up window')}</span><b>${v.pickup}</b></div>` : ''}<div class="kv"><span>${t('valid_u', 'Valid until')}</span><b>${fDT(v.exp)}</b></div><div class="kv"><span>${t('cost', 'Cost')}</span><b>${nf(v.cost)} EcoPoints</b></div>${v.cond ? `<div class="kv"><span>${t('cond', 'Conditions')}</span><b style="font-weight:600;max-width:60%">${esc(tl(v.cond))}</b></div>` : ''}
  <p class="note">${t('v_how', 'The QR code carries the voucher code and a signature. The partner checks it in the operator dashboard, which marks it as used so it can’t be redeemed twice. Simulated offer.')}</p>
  <div class="btns"><button class="btn ghost" data-act="close">${t('close', 'Close')}</button></div>`);
}

/* =========================================================
   Leaderboard
   ========================================================= */
function vBoard(u) {
  const mk = V.bMonth || curMonth(), months = []; for (let i = 0; i < 6; i++) months.push(E.shiftMonth(curMonth(), -i));
  const snap = mk !== curMonth() && DB.rankHistory[mk] ? DB.rankHistory[mk][V.bTab] : null;
  const rows = snap || E.ranking(DB, mk, V.bTab).map(r => ({ ...r, name: V.bTab === 'user' ? userName(r.key) : r.key, color: V.bTab === 'user' ? (DB.users[r.key] || {}).color : null }));
  const myKey = V.bTab === 'user' ? u.id : V.bTab === 'school' ? u.school : u.hood;
  const row = r => `<div class="lb ${r.key === myKey ? 'me' : ''} ${rows.indexOf(r) < 3 ? 'top' : ''}"><span class="n">${rows.indexOf(r) + 1}</span><span class="av" style="background:${r.color || (V.bTab === 'school' ? '#5b6fa8' : '#3f8f8a')}">${V.bTab === 'user' ? esc((r.name || '?').slice(0, 1)) : ic(V.bTab === 'school' ? 'school' : 'users')}</span><span class="mid"><b>${esc(r.name)}${r.key === u.id ? ' (' + t('you', 'You') + ')' : ''}</b><span class="sub" style="display:block">${t('dep_n', '{n} deposits', { n: r.deposits })}${V.bTab !== 'user' ? ' · ' + t('mem_n', '{n} members', { n: r.members }) : ''} ${V.bTab === 'user' ? lvTag(r.wh) : ''}</span></span><span class="wh"><b>${fWh(r.wh)}</b><span>${t('delivered_s', 'delivered')}</span></span></div>`;
  const wk = E.weekStart(now()), wkKey = E.dayKey(wk), wd = DB.deposits.filter(d => d.uid === u.id && d.t >= wk);
  const ch = [{ id: 'wh', ic: 'zap', goal: S().chWh, v: sum(wd, 'delivered'), n: t('ch_wh', 'Deliver {n} Wh this week', { n: S().chWh }), f: x => nf(x, 0) + ' Wh' }, { id: 'dep', ic: 'package', goal: S().chDeposits, v: wd.length, n: t('ch_dep', 'Make {n} deposits this week', { n: S().chDeposits }), f: x => nf(x) }, { id: 'km', ic: 'bike', goal: S().chKm, v: kmIn(u, wk), n: t('ch_km', 'Cycle {n} km this week', { n: S().chKm }), f: x => nf(x, 1) + ' km' }];
  const L = deps(u), lw = sum(L, 'delivered'), months_ = [...new Set(L.map(d => E.monthKey(d.t)))];
  const badges = [['first', 'package', t('bd1', 'First deposit'), L.length >= 1], ['wh100', 'zap', t('bd2', '100 Wh delivered'), lw >= 100], ['kwh', 'battery-full', t('bd3', '1 kWh club'), lw >= 1000], ['ten', 'repeat', t('bd4', '10 deposits'), L.length >= 10], ['gold', 'award', t('bd5', 'Gold month'), months_.some(m => sum(depsM(u, m), 'delivered') >= S().levels.gold)], ['km', 'bike', t('bd6', '100 km cycled'), kmIn(u) >= 100]];
  const mine = rows.find(r => r.key === myKey);
  return `<h1 class="pt">${t('n_board', 'Leaderboard')}</h1><p class="lead">${t('b_lead', 'Ranked by verified electricity delivered this month — not by points balance.')}</p>
  <div class="card" style="display:flex;align-items:center;gap:12px;background:var(--char);color:#eef2ea"><span class="bico" style="background:var(--lime);color:var(--char)">${ic('timer')}</span><div style="flex:1"><div class="sub" style="color:#a9b5ad">${t('reset_t', 'Monthly reset (Europe/Rome)')}</div><b id="cd" style="font-size:18px;font-variant-numeric:tabular-nums">—</b></div></div>
  <div class="seg" style="margin-top:14px">${[['user', 'user', t('b_ind', 'Individual')], ['school', 'school', t('b_sch', 'Schools')], ['hood', 'users', t('b_com', 'Community')]].map(([k, i, l]) => `<button class="${V.bTab === k ? 'on' : ''}" data-act="btab" data-v="${k}">${ic(i)}${l}</button>`).join('')}</div>
  <div class="chips" style="margin-top:10px">${months.map(m => `<button class="chip ${mk === m ? 'on' : ''}" data-act="bmonth" data-v="${m}">${m === curMonth() ? t('this_month', 'This month') : monthName(m)}</button>`).join('')}</div>
  ${mine ? `<div class="card" style="background:var(--limel);box-shadow:none;display:flex;gap:12px;align-items:center"><b style="font-size:30px;letter-spacing:-.03em">#${rows.indexOf(mine) + 1}</b><div><b>${V.bTab === 'user' ? t('your_pos', 'Your position') : esc(mine.name)}</b><div class="sub">${fWh(mine.wh)} · ${t('dep_n', '{n} deposits', { n: mine.deposits })}</div></div></div>` : ''}
  <div class="card" style="padding-block:4px">${rows.length ? rows.slice(0, 25).map(row).join('') : `<div class="empty">${t('no_rank', 'No deposits yet this month. The first battery takes the lead.')}</div>`}</div>
  <p class="sub" style="margin:10px 2px 0">${t('b_sample', 'Other citizens and schools are sample data for the demonstration.')}</p>
  <div class="sec"><h2>${t('goals_t', 'Weekly goals')}</h2><span class="tag mute">${t('no_bonus', 'No bonus points')}</span></div>
  <div class="card" style="padding-block:6px">${ch.map(c => { const done = c.v >= c.goal; return `<div class="item" style="cursor:default"><span class="bico" style="background:${done ? 'var(--lime)' : 'var(--forest2)'};color:${done ? 'var(--char)' : '#fff'}">${ic(done ? 'check' : c.ic)}</span><span class="mid"><span class="tt">${c.n}</span><span class="ds">${c.f(Math.min(c.v, c.goal))} / ${c.f(c.goal)}</span><div class="bar" style="margin-top:6px"><i style="width:${Math.min(100, c.v / c.goal * 100)}%"></i></div></span>${done ? `<span class="tag lime">${ic('check')}${t('reached', 'Reached')}</span>` : ''}</div>`; }).join('')}<p class="sub" style="margin:8px 0">${t('goals_p', 'Goals are just for motivation. EcoPoints come only from energy measured at a column.')}</p></div>
  <div class="sec"><h2>${t('badges', 'Achievement badges')}</h2></div><div class="badges">${badges.map(([k, i, l, g]) => `<div class="badge ${g ? 'got' : ''}"><div class="md">${ic(i)}</div>${l}</div>`).join('')}</div>
  <div class="card"><h3>${ic('award')}${t('levels', 'Monthly levels')}</h3>${LV().map(l => `<div class="kv"><span><span class="lvl" style="background:${l.c}">${lvName(l.k)}</span></span><b>${nf(l.min)} Wh</b></div>`).join('')}</div>`;
}

/* =========================================================
   Powering Ferrara
   ========================================================= */
function vCommunity() {
  V.cScope = V.cScope || 'all'; const c = community(V.cScope === 'month' ? curMonth() : null), s = S();
  const devs = [['led', 'lamp', t('dv_led', 'LED streetlight')], ['sensor', 'wind', t('dv_sensor', 'Air-quality sensor')], ['small', 'smartphone', t('dv_small', 'Small electronic device')], ['usb', 'usb', t('dv_usb', 'Public USB charging point')]];
  const hrs = devs.map(([k]) => E.deviceHours(c.wh, s.devices[k], s.transferLoss)), mxh = Math.max(...hrs, 1);
  const D = []; for (let i = 5; i >= 0; i--) { const k = E.shiftMonth(curMonth(), -i); D.push({ l: monthName(k).slice(0, 3), full: monthName(k), v: community(k).wh }); }
  CH.cm = { type: 'bar', data: D, unit: 'Wh', min: 100, color: 'var(--forest2)', fmt: d => fWh(d.v) + ' ' + t('collected_l', 'collected') };
  const fmtH = h => h >= 48 ? nf(h / 24, 1) + ' ' + t('days', 'days') : nf(h, 1) + ' h';
  return `<button class="back" data-act="nav" data-v="home">${ic('chevron-left')}${t('n_home', 'Home')}</button><h1 class="pt">${t('pf', 'Powering Ferrara')}</h1><p class="lead">${t('pf_lead', 'What every ECOFe rider has delivered together.')}</p>
  <div class="seg" style="margin-top:12px"><button class="${V.cScope === 'all' ? 'on' : ''}" data-act="cscope" data-v="all">${t('all_time', 'All time')}</button><button class="${V.cScope === 'month' ? 'on' : ''}" data-act="cscope" data-v="month">${t('this_month', 'This month')}</button></div>
  <section class="hero"><div class="sub" style="font-weight:700">${t('tot_coll', 'Total energy collected')}</div><div class="whbig" style="font-size:48px">${nf(c.wh / 1000, 2)}<small> kWh</small></div><div class="sub">${nf(c.wh, 0)} Wh · ${t('lost_tr', '{l} Wh lost in transfers', { l: nf(c.lost, 0) })}</div></section>
  <div class="grid2"><div class="stat"><div class="k">${ic('package')}${t('n_dep', 'Batteries deposited')}</div><div class="v">${nf(c.deposits)}</div></div><div class="stat"><div class="k">${ic('route')}${t('sus_km', 'Sustainable km')}</div><div class="v">${nf(c.km, 0)}</div></div><div class="stat"><div class="k">${ic('bike')}${t('active_c', 'Active cyclists')}</div><div class="v">${nf(c.active)}</div></div><div class="stat"><div class="k">${ic('store')}${t('biz', 'Businesses')}</div><div class="v">${nf(c.businesses)}</div></div><div class="stat"><div class="k">${ic('map-pinned')}${t('n_st', 'Stations')}</div><div class="v">${nf(c.stations)}</div></div><div class="stat"><div class="k">${ic('cloud')}${t('co2_av2', 'CO₂ avoided')}</div><div class="v">${nf(c.co2, 0)}<small>kg</small></div></div></div>
  <div class="card"><h3>${ic('lamp')}${t('could_run', 'What this energy could run')}</h3><p class="sub" style="margin:6px 0 0">${t('could_p', 'Operating time = energy × (1 − losses) ÷ device power. Change the power ratings to match real equipment.')}</p>
  ${devs.map(([k, i, l], j) => `<div style="margin-top:14px"><div class="row sp"><span class="row" style="gap:8px;font-weight:700">${ic(i)}${l}</span><b>${fmtH(hrs[j])}</b></div><div class="bar" style="height:12px;margin-top:6px"><i style="width:${hrs[j] / mxh * 100}%"></i></div><div class="row" style="margin-top:6px;gap:8px"><label class="sub" for="dv-${k}" style="flex:1">${t('power_r', 'Power rating (W)')}</label><input class="in" id="dv-${k}" type="number" min="0.1" step="0.1" value="${s.devices[k]}" data-in="dev" data-k="${k}" style="width:110px;min-height:40px"></div></div>`).join('')}
  <div class="rng"><label for="tloss">${t('tloss', 'Transfer and conversion losses')}</label><b id="tlv">${s.transferLoss}%</b></div><input type="range" id="tloss" min="0" max="40" value="${s.transferLoss}" data-in="tloss">
  ${simNote(t('theory', 'Theoretical energy equivalents — not evidence that real municipal infrastructure is being powered.'))}</div>
  <div class="card"><h3>${ic('chart-column')}${t('comm_hist', 'Monthly community energy')}</h3>${chartBox('cm', CH.cm)}</div>
  <p class="sub" style="margin:12px 2px 0">${t('comm_note', 'Includes sample citizens created for the demonstration.')}</p>`;
}

/* =========================================================
   Science
   ========================================================= */
function acc(items) { return `<div class="card" style="padding-block:6px">${items.map(([q, a]) => `<details class="acc"><summary>${q}</summary><p>${a}</p></details>`).join('')}</div>`; }
function vScience() {
  const tabs = [['phy', 'magnet', t('phy', 'Physics')], ['chem', 'flask-conical', t('chem', 'Chemistry')], ['bio', 'heart-pulse', t('bio', 'Biology')], ['cs', 'cpu', t('cs', 'Computing')]];
  const body = { phy: sPhy, chem: sChem, bio: sBio, cs: sCS }[V.sTab]();
  return `<button class="back" data-act="nav" data-v="home">${ic('chevron-left')}${t('n_home', 'Home')}</button><h1 class="pt">${t('sci', 'The Science Behind ECOFe')}</h1>
  <div class="callout">${ic('info')}<span>${t('no_free', 'Generating electricity takes extra mechanical work from the cyclist. ECOFe converts some of the rider’s effort into stored energy — it never creates free energy.')}</span></div>
  <div class="seg four" style="margin-top:14px">${tabs.map(([k, i, l]) => `<button class="${V.sTab === k ? 'on' : ''}" data-act="stab" data-v="${k}">${ic(i)}${l}</button>`).join('')}</div>${body}`;
}
function sPhy() {
  const s = S(), P = V.phy = V.phy || { mech: 40, eff: 65, v: 18 }, pe = P.mech * P.eff / 100, F = E.extraForce(P.mech, P.v), dur = 1.6 - P.v / 25;
  const ec = s.chargeEff, es = 0.92, stages = [[t('fl_mech', 'Rider’s mechanical work'), 100], [t('fl_elec', 'Electricity generated'), P.eff], [t('fl_store', 'Stored in battery'), P.eff * ec], [t('fl_del', 'Delivered to station'), P.eff * ec * es]];
  return `<div class="card"><h3>${ic('magnet')}${t('ind', 'Electromagnetic induction')}</h3><p class="sub" style="margin:6px 0 0">${t('ind_p', 'Inside the hub generator, magnets turn past copper coils. The changing magnetic flux through each coil induces a voltage.')}</p>
  <div class="sci"><svg viewBox="0 0 320 130" role="img" aria-label="${t('ind_a', 'Magnet moving through a coil, with a meter needle swinging')}"><style>.mg{animation:mg ${dur.toFixed(2)}s ease-in-out infinite alternate}.nd{transform-origin:270px 92px;animation:nd ${dur.toFixed(2)}s ease-in-out infinite alternate}@keyframes mg{from{transform:translateX(-40px)}to{transform:translateX(40px)}}@keyframes nd{from{transform:rotate(-${Math.min(60, P.v * 2.6)}deg)}to{transform:rotate(${Math.min(60, P.v * 2.6)}deg)}}</style>
  ${Array.from({ length: 8 }, (_, i) => `<ellipse cx="${88 + i * 12}" cy="65" rx="6" ry="30" fill="none" stroke="#c27a2c" stroke-width="3"/>`).join('')}
  <g class="mg"><rect x="100" y="55" width="30" height="20" rx="3" fill="#c9502b"/><rect x="130" y="55" width="30" height="20" rx="3" fill="#5b6fa8"/><text x="115" y="69" font-size="11" fill="#fff" text-anchor="middle" font-weight="700">N</text><text x="145" y="69" font-size="11" fill="#fff" text-anchor="middle" font-weight="700">S</text></g>
  <path d="M182 65h40v27h20" fill="none" stroke="var(--muted)" stroke-width="2"/><path d="M82 65h-30v45h190" fill="none" stroke="var(--muted)" stroke-width="2"/>
  <circle cx="270" cy="92" r="30" fill="var(--card)" stroke="var(--line)" stroke-width="2"/><line class="nd" x1="270" y1="92" x2="270" y2="68" stroke="var(--bad)" stroke-width="3" stroke-linecap="round"/><text x="270" y="112" font-size="10" fill="var(--muted)" text-anchor="middle">EMF</text></svg></div>
  <div class="formula">ε = −N · <b>dΦ/dt</b></div><p class="sub" style="margin:8px 0 0">${t('far_p', 'Faraday’s law: the faster the flux changes (faster pedalling, stronger magnets, more turns N), the larger the induced EMF. The minus sign is Lenz’s law — the induced current opposes the motion, which is why the rider feels extra resistance.')}</p></div>
  <div class="card"><h3>${ic('zap')}${t('gen_calc', 'Generator calculator')}</h3>
  <div class="rng"><label for="sp1">${t('mech', 'Mechanical power into generator')}</label><b>${P.mech} W</b></div><input type="range" id="sp1" min="5" max="150" value="${P.mech}" data-in="phy" data-k="mech">
  <div class="rng"><label for="sp2">${t('geneff', 'Generator efficiency')}</label><b>${P.eff}%</b></div><input type="range" id="sp2" min="20" max="95" value="${P.eff}" data-in="phy" data-k="eff">
  <div class="rng"><label for="sp3">${t('speed', 'Cycling speed')}</label><b>${P.v} km/h</b></div><input type="range" id="sp3" min="5" max="35" value="${P.v}" data-in="phy" data-k="v">
  <div class="grid3" style="margin-top:14px"><div class="stat" style="box-shadow:none;background:var(--card2)"><div class="k">${t('p_elec', 'Electrical')}</div><div class="v" style="font-size:19px">${nf(pe, 1)}<small>W</small></div></div><div class="stat" style="box-shadow:none;background:var(--card2)"><div class="k">${t('heat', 'Lost as heat')}</div><div class="v" style="font-size:19px">${nf(P.mech - pe, 1)}<small>W</small></div></div><div class="stat" style="box-shadow:none;background:var(--card2)"><div class="k">${t('force', 'Extra force')}</div><div class="v" style="font-size:19px">${nf(F, 1)}<small>N</small></div></div></div>
  <div class="formula">P<sub>elec</sub> = P<sub>mech</sub> × η = ${P.mech} × ${nf(P.eff / 100, 2)} = <b>${nf(pe, 1)} W</b></div>
  <div class="formula">E = P × t → ${t('in30', 'in 30 min')}: ${nf(pe, 1)} W × 0.5 h = <b>${nf(pe * 0.5, 1)} Wh</b></div>
  <div class="formula">F = P ÷ v = ${P.mech} W ÷ ${nf(P.v / 3.6, 2)} m/s = <b>${nf(F, 1)} N</b></div>
  <p class="sub" style="margin:8px 0 0">${t('cap_fill', 'A {c} Wh battery would fill in about {h} hours of riding at this output.', { c: s.capWh, h: nf(s.capWh / Math.max(0.1, pe * s.chargeEff), 1) })}</p></div>
  <div class="card"><h3>${ic('route')}${t('cons', 'Energy conservation along the chain')}</h3><p class="sub" style="margin:6px 0 0">${t('cons_p', 'Each conversion loses some energy as heat. The total is always conserved.')}</p>
  ${stages.map(([l, v]) => `<div class="hbar"><span>${l}</span><div class="bar"><i style="width:${v}%"></i></div><b>${nf(v, 0)}%</b></div>`).join('')}
  <div class="formula">η<sub>total</sub> = η<sub>gen</sub> × η<sub>charge</sub> × η<sub>station</sub> = ${nf(P.eff / 100, 2)} × ${nf(ec, 2)} × ${nf(es, 2)} = <b>${nf(P.eff / 100 * ec * es, 2)}</b></div></div>
  ${acc([[t('q1', 'Mechanical-to-electrical conversion'), t('a1', 'Pedalling turns the wheel; the hub generator turns that rotation into alternating current, which a rectifier converts to direct current to charge the battery.')], [t('q2', 'Electrical power'), t('a2', 'Power is the rate of energy transfer: P = V × I. A 12.8 V pack charging at 1.5 A receives about 19 W.')], [t('q3', 'Generator efficiency'), t('a3', 'Real small generators convert roughly 50–80% of the mechanical input into electricity. The rest is lost to coil resistance (I²R heating), friction and magnetic losses.')], [t('q4', 'Why riding feels harder'), t('a4', 'The induced current creates a magnetic force opposing the rotation (Lenz’s law). The rider must supply that extra work — about F = P ÷ v at the wheel.')], [t('q5', 'Energy conservation'), t('a5', 'Energy is neither created nor destroyed. Every watt-hour delivered to a station was first supplied by the rider’s muscles, which in turn came from food.')]])}`;
}
function sChem() {
  V.chg = V.chg ?? true; const n = V.cyc = V.cyc ?? 300, cap = Math.max(0, 100 - n * 0.025);
  const D = []; for (let c = 0; c <= 2000; c += 200) D.push({ l: String(c), full: t('after_c', 'After {n} cycles', { n: c }), v: Math.max(0, 100 - c * 0.025) });
  CH.deg = { type: 'line', data: D, unit: '%', min: 100, sm: true, color: 'var(--forest2)', fmt: d => nf(d.v, 1) + '% ' + t('of_orig', 'of original capacity') };
  return `<div class="card"><h3>${ic('battery-charging')}${t('liion', 'How the battery stores energy')}</h3><p class="sub" style="margin:6px 0 0">${t('liion_p', 'A lithium iron phosphate (LiFePO₄) cell moves lithium ions between two electrodes. Electrons travel through the outside circuit.')}</p>
  <div class="seg" style="margin-top:10px"><button class="${V.chg ? 'on' : ''}" data-act="chg" data-v="1">${t('charging', 'Charging')}</button><button class="${V.chg ? '' : 'on'}" data-act="chg" data-v="0">${t('discharging', 'Discharging')}</button></div>
  <div class="sci"><svg viewBox="0 0 320 140" role="img" aria-label="${t('ion_a', 'Lithium ions moving between electrodes')}"><style>.ion{animation:ion 2.4s linear infinite ${V.chg ? 'reverse' : 'normal'}}@keyframes ion{from{transform:translateX(0)}to{transform:translateX(150px)}}</style>
  <rect x="40" y="20" width="60" height="100" rx="6" fill="#33403a"/><text x="70" y="134" font-size="11" text-anchor="middle" fill="var(--muted)">${t('anode', 'Graphite anode')}</text><rect x="220" y="20" width="60" height="100" rx="6" fill="#7b8f3a"/><text x="250" y="134" font-size="11" text-anchor="middle" fill="var(--muted)">LiFePO₄</text>
  <rect x="155" y="20" width="10" height="100" fill="var(--line)"/>${[30, 50, 70, 90, 110].map((y, i) => `<circle class="ion" style="animation-delay:-${i * 0.45}s" cx="${105}" cy="${y}" r="6" fill="#b8e62e"/><text class="ion" style="animation-delay:-${i * 0.45}s" x="105" y="${y + 3}" font-size="7" text-anchor="middle" fill="#1e2320">Li⁺</text>`).join('')}
  <path d="M70 20V8h180v12" fill="none" stroke="var(--muted)" stroke-width="2"/><text x="160" y="6" font-size="10" text-anchor="middle" fill="var(--muted)">e⁻ ${V.chg ? '←' : '→'}</text></svg></div>
  <div class="formula">${V.chg ? 'LiFePO₄ → FePO₄ + Li⁺ + e⁻' : 'FePO₄ + Li⁺ + e⁻ → LiFePO₄'}</div><div class="formula">${V.chg ? 'C₆ + Li⁺ + e⁻ → LiC₆' : 'LiC₆ → C₆ + Li⁺ + e⁻'}</div>
  <p class="sub" style="margin:8px 0 0">${t('fe_p', 'The “Fe” in ECOFe: iron in the LiFePO₄ cathode, and FE, the province code of Ferrara.')}</p></div>
  <div class="card"><h3>${ic('battery-warning')}${t('deg', 'Battery degradation')}</h3>${chartBox('deg', CH.deg)}
  <div class="rng"><label for="cyc">${t('cycles', 'Charge cycles completed')}</label><b>${n}</b></div><input type="range" id="cyc" min="0" max="2000" step="50" value="${n}" data-in="cyc">
  <p class="sub" style="margin:6px 0 0">${t('deg_p', 'Illustrative model: about {c}% of capacity remains after {n} cycles. Side reactions slowly consume lithium and thicken the electrode surface layer.', { c: nf(cap, 1), n })}</p></div>
  <div class="card"><h3>${ic('fuel')}${t('comb', 'What a car burns instead')}</h3><div class="formula">2 C₈H₁₈ + 25 O₂ → 16 CO₂ + 18 H₂O</div><div class="formula">N₂ + O₂ → 2 NO <span class="sub">(${t('hot', 'in the hot engine')})</span> · 2 NO + O₂ → 2 NO₂</div>
  <p class="sub" style="margin:8px 0 0">${t('comb_p', 'Complete combustion of petrol releases carbon dioxide. Incomplete combustion also produces carbon monoxide, unburnt hydrocarbons and soot particles, while the high temperature forms nitrogen oxides.')}</p></div>
  ${acc([[t('c1', 'Rechargeable batteries'), t('ca1', 'In a rechargeable cell the electrode reactions are reversible, so applying a voltage pushes the ions back and restores the stored chemical energy.')], [t('c2', 'Charging and discharging'), t('ca2', 'Charging stores energy as chemical potential (the reactions above run forwards); discharging releases it as an electric current.')], [t('c3', 'Atmospheric pollutants'), t('ca3', 'NOx, particulate matter (PM₂.₅, PM₁₀), CO and volatile organic compounds from traffic worsen air quality in the Po Valley, one of Europe’s most polluted regions.')], [t('c4', 'Recycling and environmental impact'), t('ca4', 'Lithium, iron, phosphate, copper and aluminium can be recovered. Mining and manufacturing have environmental costs, so long battery life, collection by the stations and recycling matter.')]])}`;
}
function sBio() {
  const m = V.bmin = V.bmin ?? 90, km = m / 60 * 15, co2y = km * 52 * S().co2;
  return `<div class="card"><h3>${ic('heart-pulse')}${t('act', 'Your weekly activity')}</h3>
  <div class="rng"><label for="bm">${t('min_wk', 'Minutes cycling per week')}</label><b>${m} min</b></div><input type="range" id="bm" min="0" max="400" step="10" value="${m}" data-in="bmin">
  <div class="hbar"><span>${t('who', 'WHO guideline')}</span><div class="bar"><i style="width:${Math.min(100, m / 150 * 100)}%"></i></div><b>${Math.round(m / 150 * 100)}%</b></div>
  <p class="sub" style="margin:8px 0 0">${t('who_p', 'The World Health Organization recommends 150–300 minutes of moderate activity a week for adults. At 15 km/h, {m} minutes is about {k} km, which avoids roughly {c} kg of CO₂ a year if it replaces car trips.', { m, k: nf(km, 0), c: nf(co2y, 0) })}</p></div>
  <div class="card"><h3>${ic('sun')}${t('ozone', 'Ground-level ozone and photosynthesis')}</h3><div class="formula">NO₂ + ${t('light', 'sunlight')} → NO + O · O + O₂ → O₃</div><p class="sub" style="margin:8px 0 0">${t('oz_p', 'Traffic NO₂ splits in summer sunlight; the free oxygen atom forms ozone, which irritates airways and damages plant leaves.')}</p>
  <div class="formula">6 CO₂ + 6 H₂O → C₆H₁₂O₆ + 6 O₂</div><p class="sub" style="margin:8px 0 0">${t('ph_p', 'Plants remove CO₂ by photosynthesis, but ozone damage to leaves reduces it — cleaner air helps Ferrara’s parks and the walls’ tree-lined ramparts.')}</p></div>
  ${acc([[t('b1', 'Cardiovascular health'), t('ba1', 'Regular cycling strengthens the heart muscle, lowers resting heart rate and blood pressure, and reduces the risk of heart disease and stroke.')], [t('b2', 'Respiratory health'), t('ba2', 'Aerobic exercise improves lung capacity and oxygen uptake. Fewer cars also means less polluted air for everyone to breathe.')], [t('b3', 'Wider benefits of activity'), t('ba3', 'Physical activity improves insulin sensitivity, bone density, sleep and mood, and lowers the risk of type 2 diabetes.')], [t('b4', 'Particulate matter and nitrogen oxides'), t('ba4', 'PM₂.₅ particles reach deep into the lungs and bloodstream, causing inflammation; NO₂ inflames the airways and worsens asthma.')], [t('b5', 'Biodiversity and ecosystems'), t('ba5', 'Lower NOx reduces acid and nitrogen deposition that harm soils, waterways and pollinators, protecting urban and agricultural ecosystems around Ferrara.')]])}`;
}
function sCS() {
  const f = R.frame || sampleFrame(me()), errs = E.validateFrame(f);
  const tables = [['users', Object.keys(DB.users).length], ['bikes', Object.keys(DB.bikes).length], ['batteries', Object.keys(DB.batteries).length], ['rides', DB.rides.length], ['deposits', DB.deposits.length], ['stations', DB.stations.length], ['ledger', DB.ledger.length], ['vouchers', DB.vouchers.length], ['rankHistory', Object.keys(DB.rankHistory).length]];
  const flow = [['bike', t('f1', 'Generator attachment'), t('f1s', 'dynamo + rectifier')], ['cpu', 'ESP32', t('f2s', 'reads voltage and current sensors')], ['bluetooth', 'BLE / Wi-Fi', t('f3s', 'sends telemetry frames')], ['smartphone', t('f4', 'ECOFe app'), t('f4s', 'integrates power, shows the battery')], ['qr-code', t('f5', 'Collection station'), t('f5s2', 'QR code connects you · measures the energy it extracts')], ['database', t('f6', 'Database'), t('f6s', 'deposits, points, rankings')], ['landmark', t('f7', 'Municipality'), t('f7s', 'monitors and allocates energy')]];
  return `<div class="card"><h3>${ic('route')}${t('arch', 'Digital infrastructure')}</h3><div class="flow">${flow.map(([i, a, b], k) => `${k ? `<div class="arrow">${ic('chevron-down')}</div>` : ''}<div>${ic(i)}<span><b>${a}</b><span>${b}</span></span></div>`).join('')}</div></div>
  <div class="card"><div class="row sp"><h3>${ic('cpu')}${t('telemetry', 'Telemetry frame')}</h3>${simTag()}</div><pre class="json">${esc(JSON.stringify(f, null, 2))}</pre><ul class="errs ${errs.length ? '' : 'ok'}">${errs.length ? errs.map(e => `<li>${ic('circle-alert')}${esc(e)}</li>`).join('') : `<li>${ic('shield-check')}${t('frame_ok', 'Frame valid: all fields present, ranges checked, power = V × I.')}</li>`}</ul></div>
  <div class="card"><h3>${ic('sigma')}${t('algo', 'Energy tracking algorithm')}</h3><div class="formula">E += (P<sub>prev</sub> + P<sub>now</sub>) ÷ 2 × Δt ÷ 3600</div><p class="sub" style="margin:8px 0 0">${t('algo_p', 'Power changes continuously, so the app integrates it with the trapezoidal rule every step, then caps stored energy at the usable capacity.')}</p><div class="formula">${t('pts_f', 'points')} = ⌊ Wh<sub>delivered</sub> × ${S().whRate} ⌋</div></div>
  <div class="card"><h3>${ic('shield-check')}${t('fraud', 'Fraud prevention')}</h3><ul style="margin:8px 0 0;padding-left:18px" class="sub">${['not_connected', 'station_busy', 'battery_owner', 'battery_stolen', 'battery_already', 'tx_reused', 'battery_low'].map(c => `<li style="margin:5px 0">${ERR(c)}</li>`).join('')}<li style="margin:5px 0">${t('fr_qr', 'Voucher QR codes carry a SHA-256 signature; a voucher can be marked used only once.')}</li></ul></div>
  <div class="card"><h3>${ic('database')}${t('db', 'Database tables (live)')}</h3>${tables.map(([k, n]) => `<div class="kv"><span class="mono">${k}</span><b>${nf(n)}</b></div>`).join('')}<p class="sub" style="margin:8px 0 0">${t('db_p', 'Stored in this browser for the prototype. The storage layer is one small adapter so it can be replaced by a server database.')}</p></div>
  ${acc([[t('k1', 'Battery telemetry and data collection'), t('ka1', 'Sensors sample voltage and current several times a second; the microcontroller averages them and sends a frame with the battery ID, temperature and charge.')], [t('k2', 'QR code authentication'), t('ka2b', 'Each column has a QR code that opens a one-person connection to it. Each voucher encodes its code, owner and a hash signature that only the server can produce.')], [t('k4', 'GPS for anti-theft only'), t('ka4', 'The battery’s GPS reports its position only so a stolen battery can be found and locked. Journeys aren’t tracked and points never depend on location.')], [t('k3', 'Reward calculation'), t('ka3', 'Points come only from verified deposits (energy) or clearly labelled promotions, recorded in a ledger. The balance is computed from the ledger, applying the expiry policy first in, first out.')]])}`;
}

/* =========================================================
   Municipality & station operators
   ========================================================= */
function vMuni() {
  if (!V.muniOk) return `<button class="back" data-act="nav" data-v="home">${ic('chevron-left')}${t('n_home', 'Home')}</button><h1 class="pt">${t('muni', 'Municipality dashboard')}</h1><div class="card"><p class="sub">${t('pin_p', 'For the Comune and station operators. Demo PIN: {p}.', { p: S().adminPin })}</p><form data-form="pin" class="row"><input class="in" name="pin" inputmode="numeric" autocomplete="off" aria-label="PIN"><button class="btn">${t('open', 'Open')}</button></form><div class="err" id="perr"></div></div>`;
  const tabs = [['over', t('m_over', 'Overview')], ['stations', t('n_st', 'Stations')], ['batt', t('m_batt', 'Batteries')], ['dep', t('m_ver', 'Verification')], ['cost', t('m_cost', 'Costs')], ['alloc', t('m_alloc', 'Allocation')], ['set', t('m_set', 'Settings')]];
  const body = { over: mOver, stations: mStations, batt: mBatt, dep: mDep, cost: mCost, alloc: mAlloc, set: mSet }[V.mTab]();
  return `<button class="back" data-act="nav" data-v="home">${ic('chevron-left')}${t('n_home', 'Home')}</button><div class="row sp"><h1 class="pt">${t('muni', 'Municipality dashboard')}</h1>${simTag()}</div>
  <div class="chips" style="margin-top:12px">${tabs.map(([k, l]) => `<button class="chip ${V.mTab === k ? 'on' : ''}" data-act="mtab" data-v="${k}">${l}</button>`).join('')}</div>${body}`;
}
function alerts() {
  const A = [];
  for (const s of DB.stations) { if (s.maint) A.push(['wrench', `${s.name}: ${s.maint}`, 'st-fix', s.id]); else if (s.slotsFree <= 1) A.push(['triangle-alert', t('al_slots', '{s}: only {n} free slot(s)', { s: s.name, n: s.slotsFree }), null]); if (stationInv(s).length <= 1 && !s.maint) A.push(['battery-warning', t('al_inv', '{s}: {n} replacement batteries left', { s: s.name, n: stationInv(s).length }), 'st-restock', s.id]); }
  for (const b of Object.values(DB.batteries)) if (b.maintenance || b.health < 75) A.push(['battery-warning', t('al_b', 'Battery {id} needs service (health {h}%)', { id: b.id, h: nf(b.health, 0) }), 'b-fix', b.id]);
  for (const b of Object.values(DB.batteries)) if (b.stolen) A.push(['siren', b.seen ? t('al_seen', 'Stolen battery {id} detected at {s}', { id: b.id, s: (DB.stations.find(x => x.id === b.seen.stationId) || {}).name }) : t('al_stolen', 'Battery {id} reported stolen', { id: b.id }), null]);
  for (const i of DB.issues.filter(x => x.status === 'open' && x.kind !== 'stolen')) A.push(['circle-alert', `${t('rep_l', 'Report')}: ${esc(i.kindLabel)} — ${esc(i.target)}`, 'i-fix', i.id]);
  return A;
}
function mOver() {
  const c = community(), cm = community(curMonth()), A = alerts();
  const byS = DB.stations.map(s => [s.name, stationWh(s)]), mx = Math.max(1, ...byS.map(x => x[1]));
  const D = []; for (let i = 5; i >= 0; i--) { const k = E.shiftMonth(curMonth(), -i); D.push({ l: monthName(k).slice(0, 3), full: monthName(k), v: community(k).wh }); } CH.mh = { type: 'bar', data: D, unit: 'Wh', min: 100, fmt: d => fWh(d.v) };
  const eff = c.wh / Math.max(1, c.wh + c.lost) * 100;
  return `<div class="grid2"><div class="stat"><div class="k">${ic('zap')}${t('tot_coll', 'Total energy collected')}</div><div class="v">${nf(c.wh / 1000, 2)}<small>kWh</small></div></div><div class="stat"><div class="k">${ic('calendar')}${t('this_month', 'This month')}</div><div class="v">${fWh(cm.wh)}</div></div><div class="stat"><div class="k">${ic('gauge')}${t('eff_avg', 'Transfer efficiency')}</div><div class="v">${nf(eff, 1)}%</div></div><div class="stat"><div class="k">${ic('users')}${t('active_c', 'Active cyclists')}</div><div class="v">${nf(cm.active)}</div></div><div class="stat"><div class="k">${ic('package')}${t('dep_month', 'Deposits this month')}</div><div class="v">${nf(cm.deposits)}</div></div><div class="stat"><div class="k">${ic('scale')}${t('avg_dep', 'Average deposit')}</div><div class="v">${nf(cm.deposits ? cm.wh / cm.deposits : 0, 1)}<small>Wh</small></div></div></div>
  <div class="card"><h3>${ic('triangle-alert')}${t('alerts', 'Maintenance alerts')} (${A.length})</h3>${A.length ? A.map(([i, txt, act, id]) => `<div class="item" style="cursor:default"><span class="bico" style="background:var(--amberl);color:light-dark(#7a5a0c,#f0cf7a)">${ic(i)}</span><span class="mid"><span class="tt" style="font-size:14px;font-weight:600">${txt}</span></span>${act ? `<button class="btn sm ghost" data-act="${act}" data-id="${id}">${act === 'st-restock' ? t('restock', 'Restock') : t('resolve', 'Resolve')}</button>` : ''}</div>`).join('') : `<div class="empty">${t('no_alerts', 'No alerts.')}</div>`}</div>
  <div class="card"><h3>${ic('map-pinned')}${t('by_st', 'Electricity collected by station')}</h3>${byS.map(([n, w]) => `<div class="hbar"><span style="font-size:12.5px">${esc(n)}</span><div class="bar"><i style="width:${w / mx * 100}%"></i></div><b>${fWh(w)}</b></div>`).join('')}</div>
  <div class="card"><h3>${ic('chart-column')}${t('hist_e', 'Historical energy')}</h3>${chartBox('mh', CH.mh)}</div>`;
}
function mStations() {
  return DB.stations.map(s => `<div class="card"><div class="row sp"><h3><span class="sdot s-${s.status}"></span>${esc(s.name)}</h3><span class="tag mono">${s.id}</span></div>
  <div class="kv"><span>${t('slots', 'Free exchange slots')}</span><b><button class="pill sm" data-act="slot" data-id="${s.id}" data-d="-1">−</button> ${s.slotsFree} / ${s.slots} <button class="pill sm" data-act="slot" data-id="${s.id}" data-d="1">+</button></b></div>
  <div class="kv"><span>${t('inv', 'Replacement batteries available')}</span><b>${stationInv(s).length}</b></div><div class="kv"><span>${t('collected', 'Energy collected')}</span><b>${fWh(stationWh(s))}</b></div><div class="kv"><span>${t('deps', 'Deposits')}</span><b>${DB.deposits.filter(d => d.stationId === s.id).length}</b></div>
  <div class="kv"><span>${t('eff', 'Transfer efficiency')}</span><b><input class="in" type="number" min="50" max="99" value="${Math.round(s.eff * 100)}" data-in="steff" data-id="${s.id}" style="width:90px;min-height:38px;text-align:right" aria-label="${t('eff', 'Transfer efficiency')}"> %</b></div>
  <div class="kv"><span>${t('session', 'Connection')}</span><b>${E.sessionLive(s, now()) ? `${esc(userName(s.session.uid))} · ${t('since', 'since')} ${fT(s.session.since)} <button class="pill sm" data-act="st-kick" data-id="${s.id}">${t('kick', 'Disconnect')}</button>` : t('free', 'Free')}</b></div>
  <div class="btns">${s.maint ? `<button class="btn sm" data-act="st-fix" data-id="${s.id}">${ic('check')}${t('back_on', 'Back in service')}</button>` : `<button class="btn sm ghost" data-act="st-down" data-id="${s.id}">${ic('wrench')}${t('take_down', 'Mark for maintenance')}</button>`}<button class="btn sm ghost" data-act="st-restock" data-id="${s.id}">${ic('plus')}${t('restock', 'Restock')}</button><button class="btn sm ghost" data-act="st-qr" data-id="${s.id}">${ic('qr-code')}${t('col_qr', 'Column QR code')}</button></div></div>`).join('');
}
function mBatt() {
  V.bf = V.bf || 'all'; const all = Object.values(DB.batteries).filter(b => !b.retired);
  const L = all.filter(b => V.bf === 'all' || (V.bf === 'users' && !b.owner.startsWith('station:')) || (V.bf === 'stations' && b.owner.startsWith('station:')) || (V.bf === 'maint' && (b.maintenance || b.health < 75)) || (V.bf === 'stolen' && b.stolen));
  const owner = b => b.owner.startsWith('station:') ? (DB.stations.find(s => 'station:' + s.id === b.owner) || {}).name : userName(b.owner);
  return `<div class="grid2"><div class="stat"><div class="k">${t('total', 'Total')}</div><div class="v">${all.length}</div></div><div class="stat"><div class="k">${t('at_st', 'At stations')}</div><div class="v">${all.filter(b => b.owner.startsWith('station:')).length}</div></div><div class="stat"><div class="k">${t('with_users', 'With riders')}</div><div class="v">${all.filter(b => !b.owner.startsWith('station:')).length}</div></div><div class="stat"><div class="k">${t('need_serv', 'Need service')}</div><div class="v">${all.filter(b => b.maintenance || b.health < 75).length}</div></div></div>
  <div class="chips" style="margin-top:14px">${[['all', t('cat_all', 'All')], ['users', t('with_users', 'With riders')], ['stations', t('at_st', 'At stations')], ['maint', t('need_serv', 'Need service')], ['stolen', t('stolen_s', 'Stolen')]].map(([k, l]) => `<button class="chip ${V.bf === k ? 'on' : ''}" data-act="bf" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="card" style="padding-block:4px">${L.slice(0, 60).map(b => `<div class="item" style="cursor:default">${battery(b, 46)}<span class="mid"><span class="tt mono" style="font-size:13px">${b.id}</span><span class="ds">${b.stolen ? `<span class="tag bad">${t('stolen_s', 'Stolen')}</span> ` : ''}${esc(owner(b))} · ${nf(b.stored, 1)}/${b.capWh} Wh · ${t('health', 'Health')} ${nf(b.health, 0)}% · ${nf(b.cycles, 0)} ${t('cyc_s', 'cycles')}${b.gps ? ` · GPS ${nf(b.gps.lat, 3)}, ${nf(b.gps.lng, 3)}` : ''}</span></span>${b.maintenance ? `<button class="btn sm ghost" data-act="b-fix" data-id="${b.id}">${t('resolve', 'Resolve')}</button>` : `<button class="btn sm ghost" data-act="b-flag" data-id="${b.id}" aria-label="${t('flag', 'Flag for service')}">${ic('wrench')}</button>`}</div>`).join('')}</div>`;
}
function mDep() {
  const recent = [...DB.deposits].sort((a, b) => b.t - a.t).slice(0, 15);
  return `<div class="card"><h3>${ic('receipt')}${t('verify_tx', 'Verify a deposit')}</h3><form data-form="txcheck" class="row" style="margin-top:10px"><input class="in mono" name="tx" placeholder="ECOFE-TX-…" aria-label="${t('tx', 'Transaction ID')}" style="text-transform:uppercase"><button class="btn">${t('check', 'Check')}</button></form><div id="txres"></div></div>
  <div class="card"><h3>${ic('ticket')}${t('verify_v', 'Validate a voucher')}</h3><p class="sub" style="margin:6px 0 0">${t('verify_v_p', 'Scan the customer’s QR or type the code.')}</p><form data-form="vcheck" class="row" style="margin-top:10px"><input class="in mono" name="code" id="vcode" placeholder="ECO-XXXX-XXXX" aria-label="${t('code', 'Voucher code')}"><button class="btn">${t('check', 'Check')}</button></form><button class="btn ghost wide sm" style="margin-top:10px" data-act="vscan">${ic('scan-line')}${t('scan_v', 'Scan voucher QR')}</button><div id="vres"></div></div>
  <div class="card"><h3>${ic('list')}${t('recent', 'Recent deposits')}</h3>${recent.map(d => { const loss = d.lost / Math.max(0.01, d.before) * 100; return `<div class="item" style="cursor:default"><span class="mid"><span class="tt mono" style="font-size:12.5px">${d.id}</span><span class="ds">${esc(userName(d.uid))} · ${fDT(d.t)} · ${nf(d.delivered, 1)} Wh · ${d.pts} pts</span></span>${loss > 15 ? `<span class="tag bad">${t('anomaly', 'High loss')}</span>` : `<span class="tag">${ic('check')}${t('ok', 'OK')}</span>`}</div>`; }).join('')}</div>`;
}
function mCost() {
  const s = S(), L = DB.ledger, en = sum(L.filter(l => l.kind === 'energy'), 'pts'), pr = sum(L.filter(l => l.kind === 'promo'), 'pts'), red = -sum(L.filter(l => l.kind === 'redeem'), 'pts'), wh = community().wh;
  const out = Math.max(0, en + pr - red), costKwh = s.whRate * 1000 * s.pointValue;
  return `<div class="grid2"><div class="stat"><div class="k">${t('pts_energy', 'Energy points issued')}</div><div class="v">${nf(en)}</div></div><div class="stat"><div class="k">${t('pts_promo', 'Promotional points')}</div><div class="v">${nf(pr)}</div></div><div class="stat"><div class="k">${t('pts_red', 'Points redeemed')}</div><div class="v">${nf(red)}</div></div><div class="stat"><div class="k">${t('pts_out', 'Outstanding points')}</div><div class="v">${nf(out)}</div></div></div>
  <div class="card"><h3>${ic('euro')}${t('prog_cost', 'Reward programme cost')}</h3><div class="kv"><span>${t('pt_val', 'Value of one point to partners')}</span><b>€${nf(s.pointValue, 3)}</b></div><div class="kv"><span>${t('cost_red', 'Cost of redemptions so far')}</span><b>€${nf(red * s.pointValue, 2)}</b></div><div class="kv"><span>${t('liab', 'Liability for outstanding points')}</span><b>€${nf(out * s.pointValue, 2)}</b></div><div class="kv"><span>${t('cost_kwh', 'Reward cost per kWh delivered')}</span><b>€${nf(costKwh, 2)}</b></div><div class="kv"><span>${t('mkt_kwh', 'Market value of electricity (assumption)')}</span><b>€${nf(s.elecPrice, 2)}/kWh</b></div><div class="kv"><span>${t('mkt_all', 'Market value of all energy collected')}</span><b>€${nf(wh / 1000 * s.elecPrice, 2)}</b></div>
  <p class="sub" style="margin:10px 0 0">${t('cost_p', 'Rewards cost about {x}× the market value of the electricity. That gap is intentional: the programme pays for healthier, cleaner travel and local trade. It would be funded by the municipality’s mobility budget and by partner businesses, not by selling electricity.', { x: nf(costKwh / s.elecPrice, 0) })}</p></div>`;
}
function mAlloc() {
  const s = S(), c = community(), avail = c.wh * (1 - s.transferLoss / 100); V.al = V.al || { led: 40, sensor: 20, small: 20, usb: 20 };
  const tot = Object.values(V.al).reduce((a, b) => a + b, 0) || 1, devs = [['led', t('dv_led', 'LED streetlight')], ['sensor', t('dv_sensor', 'Air-quality sensor')], ['small', t('dv_small', 'Small electronic device')], ['usb', t('dv_usb', 'Public USB charging point')]];
  return `<div class="card"><h3>${ic('sliders-horizontal')}${t('alloc_t', 'Simulate energy allocation')}</h3><p class="sub" style="margin:6px 0 0">${t('alloc_p', '{w} available after {l}% losses. Share it between infrastructure types.', { w: fWh(avail), l: s.transferLoss })}</p>
  ${devs.map(([k, l]) => { const wh = avail * V.al[k] / tot, h = E.deviceHours(wh, s.devices[k], 0); return `<div class="rng"><label for="al-${k}">${l} · ${s.devices[k]} W</label><b>${Math.round(V.al[k] / tot * 100)}%</b></div><input type="range" id="al-${k}" min="0" max="100" value="${V.al[k]}" data-in="alloc" data-k="${k}"><p class="sub" style="margin:0">${t('alloc_r', '{w} → one device for {h} h, or 10 devices for {h10} h', { w: fWh(wh), h: nf(h, 1), h10: nf(h / 10, 1) })}</p>`; }).join('')}
  ${simNote(t('theory', 'Theoretical energy equivalents — not evidence that real municipal infrastructure is being powered.'))}</div>`;
}
function mSet() {
  const s = S(), num = (k, l, st = 1, v = s[k]) => `<div><label class="f" for="s_${k}">${l}</label><input class="in" id="s_${k}" name="${k}" type="number" step="${st}" min="0" value="${v}"></div>`;
  return `<form data-form="settings" class="card"><h3>${ic('zap')}${t('s_rew', 'Rewards')}</h3><div class="fgrid">${num('whRate', t('s_whrate', 'EcoPoints per Wh delivered'), 0.1)}${num('minDepositWh', t('s_min', 'Minimum deposit (Wh)'), 0.5)}${num('pointValue', t('s_ptval', 'Value per point (€)'), 0.001)}${num('elecPrice', t('s_elec', 'Electricity price (€/kWh)'), 0.01)}</div>
  <label class="f" for="s_expiry">${t('s_exp', 'Points expiry policy')}</label><select class="in" id="s_expiry" name="expiry">${[['never', t('ex_never', 'Never expire (prototype default)')], ['month', t('ex_month', 'Expire at each monthly reset')], ['m3', t('ex_m3', 'Expire after 3 months')], ['m6', t('ex_m6', 'Expire after 6 months')], ['m12', t('ex_m12', 'Expire after 12 months')]].map(([k, l]) => `<option value="${k}" ${s.expiry === k ? 'selected' : ''}>${l}</option>`).join('')}</select>
  <h3 style="margin-top:20px">${ic('battery')}${t('s_phys', 'Physics and batteries')}</h3><div class="fgrid">${num('capWh', t('s_cap', 'Default battery capacity (Wh)'), 1)}${num('mechW', t('s_mech', 'Default mechanical input (W)'), 1)}${num('genEff', t('s_geneff', 'Generator efficiency (0–1)'), 0.01)}${num('chargeEff', t('s_chg', 'Charging efficiency (0–1)'), 0.01)}${num('targetKmh', t('s_kmh', 'Default speed (km/h)'), 1)}${num('co2', t('s_co2', 'kg CO₂ per car-km'), 0.005)}${num('transferLoss', t('s_tl', 'Infrastructure losses (%)'), 1)}</div>
  <h3 style="margin-top:20px">${ic('award')}${t('s_lv', 'Monthly levels (Wh delivered)')}</h3><div class="fgrid">${['bronze', 'silver', 'gold', 'platinum'].map(k => num('lv_' + k, lvName(k), 10, s.levels[k])).join('')}</div>
  <h3 style="margin-top:20px">${ic('target')}${t('s_ch', 'Weekly challenge targets')}</h3><div class="fgrid">${num('chWh', 'Wh', 10)}${num('chDeposits', t('deps', 'Deposits'), 1)}${num('chKm', 'km', 1)}</div>
  <p class="note">${t('s_note', 'New rates apply from now on. Deposits already made keep the points they earned.')}</p>
  <div class="btns"><button type="button" class="btn line" data-act="defaults">${t('defaults', 'Restore defaults')}</button><button class="btn">${ic('check')}${t('save', 'Save')}</button></div></form>
  <div class="card"><h3>${ic('calendar')}${t('clock', 'Demonstration clock')}</h3><p class="sub" style="margin:6px 0 0">${t('clock_p', 'Jump to the first day of next month to show the monthly reset. Return to real time afterwards.')}</p><div class="btns"><button class="btn ghost" data-act="simreset">${ic('fast-forward')}${t('sim_reset', 'Simulate monthly reset')}</button>${DB.clockOffset ? `<button class="btn ghost" data-act="realtime">${ic('rotate-ccw')}${t('real', 'Return to real time')}</button>` : ''}</div></div>`;
}

/* =========================================================
   Profile & history
   ========================================================= */
function vProfile(u) {
  const months = [...new Set(deps(u).map(d => E.monthKey(d.t)))].filter(m => m !== curMonth()).sort().reverse();
  return `<div class="card"><div class="prof"><span class="av" style="background:${u.color}">${esc(u.name.slice(0, 1).toUpperCase())}</span><div style="flex:1"><h2 style="font-size:22px">${esc(u.name)}</h2><div class="sub">${esc(u.email)}</div><div class="sub">${esc(u.hood)} · ${esc(u.school || '—')}</div></div></div><button class="btn ghost wide" style="margin-top:14px" data-act="edit">${ic('pencil')}${t('personalise', 'Personalise profile')}</button></div>
  <div class="card" style="padding-block:4px">
  <button class="item" data-act="nav" data-v="history"><span class="bico">${ic('history')}</span><span class="mid"><span class="tt">${t('act_hist', 'Activity history')}</span><span class="ds">${t('act_hist_s', 'Deposits, rides, points and vouchers')}</span></span>${ic('chevron-right')}</button>
  <button class="item" data-act="lang"><span class="bico">${ic('globe')}</span><span class="mid"><span class="tt">${t('lang', 'Language')}</span><span class="ds">${DB.lang === 'it' ? 'Italiano' : 'English'}</span></span>${ic('chevron-right')}</button>
  <button class="item" data-act="nav" data-v="muni"><span class="bico">${ic('landmark')}</span><span class="mid"><span class="tt">${t('muni', 'Municipality dashboard')}</span><span class="ds">${t('m_muni', 'Stations, batteries, rewards, settings')}</span></span>${ic('chevron-right')}</button>
  ${u.demo ? `<button class="item" data-act="resetdemo"><span class="bico">${ic('rotate-ccw')}</span><span class="mid"><span class="tt">${t('rdemo', 'Reset demo data')}</span><span class="ds">${t('rdemo_s', 'Restore the sample world and Giulia’s account')}</span></span>${ic('chevron-right')}</button>` : ''}
  <button class="item" data-act="logout"><span class="bico" style="background:var(--badl);color:var(--bad)">${ic('log-out')}</span><span class="mid"><span class="tt">${t('logout', 'Log out')}</span></span></button></div>
  <div class="sec"><h2>${t('past', 'Past months')}</h2></div><div class="card" style="padding-block:4px">${months.length ? months.map(m => { const r = rankOf(u, m), wh = sum(depsM(u, m), 'delivered'); return `<div class="item" style="cursor:default"><span class="bico">${ic('calendar')}</span><span class="mid"><span class="tt">${monthName(m)}</span><span class="ds">${fWh(wh)} · #${r.pos} ${t('of', 'of')} ${r.of} ${lvTag(wh)}</span></span></div>`; }).join('') : `<div class="empty">${t('no_past', 'Monthly summaries appear here after your first reset.')}</div>`}</div>
  <p class="note">${t('privacy', 'Your data is stored only in this browser. Clearing site data removes it. A public launch would need a secure server, data-protection review and real partner agreements.')}</p>`;
}
function vHistory(u) {
  const ev = [...deps(u).map(d => ({ t: d.t, i: 'package', a: t('h_dep2', 'Battery deposited'), b: `${(DB.stations.find(s => s.id === d.stationId) || {}).name} · ${nf(d.delivered, 2)} Wh · <span class="mono">${d.id}</span>`, p: '+' + d.pts, k: 'dep', id: d.id })),
  ...myLedger(u).filter(l => l.kind === 'promo').map(l => ({ t: l.t, i: 'sparkles', a: l.label === 'legacy' ? t('h_legacy', 'Points carried over from FerraraGo') : l.label === 'welcome' ? t('h_welcome', 'Welcome bonus') : t('h_ch', 'Weekly challenge'), b: t('promo', 'Promotional bonus'), p: '+' + l.pts, k: 'pts' })),
  ...DB.vouchers.filter(v => v.uid === u.id).map(v => ({ t: v.t, i: 'ticket', a: tl(v.title), b: esc(v.biz), p: '−' + v.cost, neg: true, k: 'pts' })),
  ...ridesOf(u).map(r => ({ t: r.start, i: 'zap', a: t('gen_ride', 'Generator ride'), b: `${nf(r.km, 1)} km · ${nf(r.addedWh, 1)} Wh ${t('stored_l', 'stored')}`, p: '', k: 'ride', id: r.id }))].filter(e => V.hist === 'all' || e.k === V.hist).sort((a, b) => b.t - a.t).slice(0, 80);
  return `<button class="back" data-act="nav" data-v="profile">${ic('chevron-left')}${t('profile', 'Profile')}</button><h1 class="pt">${t('act_hist', 'Activity history')}</h1>
  <div class="chips" style="margin-top:12px">${[['all', t('cat_all', 'All')], ['dep', t('deps', 'Deposits')], ['ride', t('rides', 'Rides')], ['pts', t('points', 'Points')]].map(([k, l]) => `<button class="chip ${V.hist === k ? 'on' : ''}" data-act="hist" data-v="${k}">${l}</button>`).join('')}</div>
  <div class="card" style="padding-block:4px">${ev.length ? ev.map(e => `<${e.k === 'ride' || e.k === 'dep' ? 'button' : 'div'} class="item" ${e.k === 'ride' ? `data-act="ride-summary" data-id="${e.id}"` : e.k === 'dep' ? `data-act="receipt" data-id="${e.id}"` : 'style="cursor:default"'}><span class="bico">${ic(e.i)}</span><span class="mid"><span class="tt">${esc(e.a)}</span><span class="ds">${fDT(e.t)} · ${e.b}</span></span><b class="pp ${e.neg ? 'neg' : ''}">${e.p}</b></${e.k === 'ride' || e.k === 'dep' ? 'button' : 'div'}>`).join('') : `<div class="empty">${t('nothing', 'Nothing here yet.')}</div>`}</div>`;
}
function showReceipt(id) {
  const r = DB.deposits.find(d => d.id === id); if (!r) return; const s = DB.stations.find(x => x.id === r.stationId);
  sheet(`<div class="row sp"><h2>${t('receipt', 'Digital receipt')}</h2>${r.meter === 'simulated' ? simTag() : ''}</div><div class="receipt"><div class="kv"><span>${t('tx', 'Transaction ID')}</span><b class="mono">${r.id}</b></div><div class="kv"><span>${t('bid', 'Battery ID')}</span><b class="mono">${r.batteryId}</b></div><div class="kv"><span>${t('d1', 'Station')}</span><b>${esc(s ? s.name : '—')}</b></div><div class="kv"><span>${t('when', 'Date and time')}</span><b>${fDT(r.t)}</b></div><div class="kv"><span>${t('before', 'Stored before deposit')}</span><b>${nf(r.before, 2)} Wh</b></div><div class="kv"><span>${t('delivered', 'Successfully delivered')}</span><b>${nf(r.delivered, 2)} Wh</b></div><div class="kv"><span>${t('lost', 'Lost during transfer')}</span><b>${nf(r.lost, 2)} Wh</b></div><div class="kv"><span>${t('earned', 'EcoPoints earned')}</span><b>${nf(r.pts)}</b></div></div><div class="btns"><button class="btn ghost" data-act="close">${t('close', 'Close')}</button></div>`);
}

/* =========================================================
   About ECOFe & presentations
   ========================================================= */
const ABOUT = [
  'Our project, Ferrara Recharged, proposes an innovative approach to sustainable transportation by combining electricity generation, digital technology and economic incentives to encourage citizens to cycle rather than rely on motor vehicles.',
  'The system consists of a universal bicycle attachment that converts mechanical energy into electrical energy through electromagnetic induction, storing it in a removable rechargeable battery. Citizens can deposit and exchange their batteries at designated collection stations throughout Ferrara. The electricity collected could contribute to powering small-scale municipal infrastructure, such as LED streetlights, environmental monitoring sensors and charging stations.',
  'To encourage participation, users would receive reward points proportional to the amount of electricity deposited, which could be exchanged for discounts, vouchers from local businesses and public transportation benefits. A dedicated mobile application would record the number of batteries deposited, the amount of electricity delivered and the rewards earned. A monthly leaderboard based on individual energy contributions would further encourage participation and friendly competition.',
  'From an environmental perspective, reducing motor vehicle use could decrease greenhouse gas emissions, fossil fuel consumption and atmospheric pollutants, including nitrogen oxides and particulate matter. This would contribute to mitigating climate change, improving air quality and protecting biodiversity and ecosystems. Furthermore, reduced exposure to harmful pollutants and increased physical activity could improve respiratory and cardiovascular health.',
  'The project would also support local businesses and promote environmental awareness and community engagement. However, its feasibility depends on energy generation efficiency, battery sustainability, installation costs and financial partnerships.',
  'Ferrara’s flat landscape and established cycling culture make it particularly suitable for this initiative. Ultimately, Ferrara Recharged aims to create a continuous cycle in which sustainable transportation generates electricity, electricity generates rewards, and rewards encourage further sustainable transportation.'
];
function cycleArt() {
  const nodes = [[160, 38, 'bike', t('cy1', 'Sustainable transport')], [268, 198, 'zap', t('cy2', 'Electricity')], [52, 198, 'gift', t('cy3', 'Rewards')]];
  return `<svg viewBox="0 -26 320 290" role="img" aria-label="${t('cy_a', 'A loop: sustainable transport generates electricity, electricity generates rewards, rewards encourage more sustainable transport')}" style="display:block;width:100%;max-width:380px;margin:0 auto">
  <defs><marker id="ah" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="14" markerHeight="14" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 0L10 5L0 10z" fill="#7fb21a"/></marker></defs>
  <circle cx="160" cy="140" r="96" fill="none" stroke="var(--sagel)" stroke-width="16"/>
  <path d="M196 52 A96 96 0 0 1 250 160" fill="none" stroke="#b8e62e" stroke-width="5" stroke-linecap="round" marker-end="url(#ah)"><animate attributeName="stroke-dasharray" values="0 400;400 0" dur="2.4s" fill="freeze"/></path>
  <path d="M226 222 A96 96 0 0 1 94 222" fill="none" stroke="#b8e62e" stroke-width="5" stroke-linecap="round" marker-end="url(#ah)"/>
  <path d="M70 160 A96 96 0 0 1 124 52" fill="none" stroke="#b8e62e" stroke-width="5" stroke-linecap="round" marker-end="url(#ah)"/>
  <text x="160" y="136" text-anchor="middle" font-size="15" font-weight="800" fill="var(--ink)">Ferrara</text><text x="160" y="154" text-anchor="middle" font-size="11" fill="var(--muted)">${t('cy_c', 'a continuous cycle')}</text>
  ${nodes.map(([x, y, i, l]) => `<circle cx="${x}" cy="${y}" r="27" fill="#1f4d36"/><foreignObject x="${x - 12}" y="${y - 12}" width="24" height="24"><div xmlns="http://www.w3.org/1999/xhtml" style="color:#b8e62e;display:grid;place-items:center;width:24px;height:24px">${ic(i)}</div></foreignObject><text x="${x}" y="${y + (y < 100 ? -36 : 44)}" text-anchor="middle" font-size="12.5" font-weight="700" fill="var(--ink)">${l}</text>`).join('')}</svg>`;
}
function vAbout() {
  return `<button class="back" data-act="nav" data-v="home">${ic('chevron-left')}${t('n_home', 'Home')}</button>
  <section class="hero" style="text-align:center;padding:26px 20px"><img src="assets/ecofe-icon-512.png" alt="" width="84" height="84" data-fallback="icon" style="display:block;margin:0 auto;border-radius:22%;box-shadow:0 0 0 3px rgba(246,242,231,.25)"><h1 style="font-size:40px;margin-top:14px">ECOFe</h1><p style="margin:6px 0 0;font-size:17px;font-weight:600;color:var(--lime)">Powering the city, one ride at a time.</p></section>
  <article class="card about"><p class="first">${esc(ABOUT[0])}</p>${ABOUT.slice(1, 5).map(x => `<p>${esc(x)}</p>`).join('')}</article>
  <div class="card">${cycleArt()}</div>
  <article class="card about"><p>${esc(ABOUT[5])}</p></article>
  <div class="btns"><button class="btn" data-act="nav" data-v="decks">${ic('presentation')}${t('decks', 'Presentations')}</button><button class="btn lime" data-act="demostart">${ic('play')}${t('demo', 'Live Demo')}</button></div>`;
}
const DECKS = () => window.ECO_DECKS || [];
const slideSrc = (d, n) => `assets/presentations/${d.folder}/${String(n).padStart(2, '0')}.jpg`;
function vDecks() {
  return `<button class="back" data-act="nav" data-v="home">${ic('chevron-left')}${t('n_home', 'Home')}</button><h1 class="pt">${t('decks', 'Presentations')}</h1><p class="lead">${t('decks_lead', 'Our Group 4 presentations. Open one and scroll through the slides.')}</p>
  ${DECKS().map((d, i) => `<button class="deckcard" data-act="deck" data-id="${d.id}"><img src="${slideSrc(d, 1)}" alt="" loading="lazy" width="1600" height="900"><span class="dk"><span class="tag" style="background:${d.color};color:#fff">${ic(d.icon)}${esc(tl(d.subject))}</span><b>${esc(tl(d.title))}</b><span class="sub">${esc(tl(d.desc))}</span><span class="sub" style="font-weight:700;margin-top:4px">${t('n_slides', '{n} slides', { n: d.slides })}</span></span></button>`).join('')}`;
}
function vDeck() {
  const L = DECKS(), i = Math.max(0, L.findIndex(d => d.id === V.deckId)), d = L[i]; if (!d) return vDecks();
  const nx = L[i + 1], pv = L[i - 1];
  return `<button class="back" data-act="nav" data-v="decks">${ic('chevron-left')}${t('decks', 'Presentations')}</button>
  <div class="row sp"><div><span class="tag" style="background:${d.color};color:#fff">${ic(d.icon)}${esc(tl(d.subject))}</span><h1 class="pt" style="margin-top:8px">${esc(tl(d.title))}</h1></div></div>
  <div class="deckbar"><span class="pill sm" id="slideN">1 / ${d.slides}</span></div>
  ${Array.from({ length: d.slides }, (_, k) => `<figure class="slide" data-n="${k + 1}"><img src="${slideSrc(d, k + 1)}" alt="${t('slide_n', 'Slide {n}', { n: k + 1 })}" ${k > 1 ? 'loading="lazy"' : ''} width="1600" height="900"></figure>`).join('')}
  <div class="btns" style="margin-top:18px">${pv ? `<button class="btn ghost" data-act="deck" data-id="${pv.id}">${ic('chevron-left')}${esc(tl(pv.subject))}</button>` : ''}${nx ? `<button class="btn" data-act="deck" data-id="${nx.id}">${esc(tl(nx.subject))}${ic('chevron-right')}</button>` : `<button class="btn" data-act="nav" data-v="decks">${t('all_decks', 'All presentations')}</button>`}</div>`;
}
let DECK_IO = null;
function initDeck() {
  DECK_IO?.disconnect(); const n = $('#slideN'), d = DECKS().find(x => x.id === V.deckId); if (!n || !d) return;
  DECK_IO = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) n.textContent = e.target.dataset.n + ' / ' + d.slides; }, { rootMargin: '-45% 0px -45% 0px' });
  document.querySelectorAll('.slide').forEach(f => DECK_IO.observe(f));
}

/* =========================================================
   Live Demo (14 steps)
   ========================================================= */
const STEPS = () => [
  [t('ds1', 'Connect a simulated bicycle attachment'), t('dd1', 'Registers the ECOFe hub generator for this bike.'), t('da1', 'Connect attachment'), () => { const u = me(); if (!bikeOf(u)) { const b = { id: rid('ECOFE-ATT-'), uid: u.id, name: 'Demo bike', model: 'ECOFe universal hub generator (concept)', registered: now(), sim: true }; DB.bikes[b.id] = b; u.bikeId = b.id; } V.view = 'energy'; V.eTab = 'devices'; }],
  [t('ds2', 'Connect an empty simulated battery'), t('dd2', 'A new {c} Wh battery is registered and attached, at 0%.', { c: S().capWh }), t('da2', 'Connect battery'), () => { const u = me(); myBatts(u).forEach(b => b.connected = false); const b = newBattery(u.id, S().capWh); b.connected = true; b.history.push({ t: now(), kind: 'register' }); DB.batteries[b.id] = b; u.batteryId = b.id; V.view = 'energy'; V.eTab = 'battery'; }],
  [t('ds3', 'Start a cycling session'), t('dd3', 'Time runs 300× faster so a two-hour ride takes about half a minute.'), t('da3', 'Start ride'), () => { V.view = 'energy'; V.eTab = 'ride'; R.prm = R.prm || { mechW: S().mechW, genEff: S().genEff, targetKmh: S().targetKmh, speedSource: 'sim' }; R.prm.accel = 300; R.prm.speedSource = 'sim'; render(); startRide(); }],
  [t('ds4', 'Simulate electricity generation'), t('dd4', 'Watch electrical power (W) on the live graph. Try the sliders to change mechanical input or efficiency.'), t('next', 'Continue'), () => { }],
  [t('ds5', 'Watch the battery charge'), t('dd5', 'Stored energy rises as Wh = ∫P dt, minus charging losses, and stops at full capacity.'), t('next', 'Continue'), () => { }],
  [t('ds6', 'Finish the cycling session'), t('dd6', 'Ends the ride and shows the summary. No points yet.'), t('da6', 'End ride'), () => { if (R.on) endRide(); }],
  [t('ds7', 'Locate a collection station'), t('dd7', 'Finds an available station on the Ferrara map.'), t('da7', 'Find station'), () => { const s = nearStations().find(x => x.status !== 'unavailable' && !E.sessionLive(x, now())) || DB.stations[0]; V.focus = [s.lat, s.lng]; V.view = 'stations'; render(); setTimeout(() => showStation(s.id), 300); DEMO.station = s.id; }],
  [t('ds8b', 'Scan the column’s QR code'), t('dd8b', 'Your phone connects to the column. Only one person can be connected at a time.'), t('da8b', 'Scan QR'), () => { closeSheet(); connectTo(DEMO.station || DB.stations[0].id); }],
  [t('ds9b', 'Insert the battery'), t('dd9b', 'The column takes the battery, extracts the energy and measures how much arrives.'), t('da9b', 'Insert battery'), () => { V.view = 'column'; colInsert(me().batteryId); }],
  [t('ds10b', 'Points arrive — then disconnect'), t('dd10b', 'EcoPoints for the measured energy are loaded into the app. Disconnecting frees the column for the next person.'), t('da10b', 'Disconnect'), () => { if (COL.phase === 'measuring') colFinish(); colDisconnect(); }],
  [t('ds11', 'Move up the monthly leaderboard'), t('dd11', 'Rankings use Wh delivered this month.'), t('da11', 'Open leaderboard'), () => { closeSheet(); D = null; V.view = 'board'; V.bTab = 'user'; V.bMonth = null; }],
  [t('ds12', 'Redeem a local business voucher'), t('dd12', 'Spends EcoPoints on a simulated offer and creates a signed QR voucher.'), t('da12', 'Redeem'), () => { V.view = 'rewards'; V.rTab = 'market'; render(); const u = me(), bal = balanceOf(u).balance, r = DB.rewards.filter(x => x.stock > 0 && x.expires > now() && x.cost <= bal).sort((a, b) => a.cost - b.cost)[0]; if (r) redeemSheet(r.id); else toast(t('no_aff', 'Not enough points for an offer yet.')); }],
  [t('ds13', 'View the community contribution'), t('dd13', 'Powering Ferrara now includes your delivered energy.'), t('da13', 'Open Powering Ferrara'), () => { closeSheet(); V.view = 'community'; V.cScope = 'all'; }],
  [t('ds14', 'Simulate a monthly leaderboard reset'), t('dd14', 'Moves the clock to 00:01 on the 1st (Europe/Rome). Rankings restart; points, badges and lifetime totals stay.'), t('da14', 'Simulate reset'), () => { closeSheet(); V.view = 'board'; V.bMonth = null; simReset(); }]
];
function renderDemo() {
  document.querySelector('.demo')?.remove(); app.classList.toggle('has-demo', !!DEMO); document.body.classList.toggle('has-demo', !!DEMO); if (!DEMO || !me()) return;
  const S_ = STEPS(), done = DEMO.i >= S_.length, st = S_[Math.min(DEMO.i, S_.length - 1)];
  const d = document.createElement('div'); d.className = 'demo'; d.setAttribute('role', 'region'); d.setAttribute('aria-label', t('demo', 'Live Demo'));
  const extra = DEMO.i === 4 && R.on ? ' · ' + t('dd5b', 'Battery at {p}%', { p: Math.round(R.st.stored / effCap(DB.batteries[R.bid]) * 100) }) : '';
  d.innerHTML = done ? `<div class="row sp"><div><span class="n">${t('demo', 'Live Demo')} · ${t('sim_data', 'simulated data')}</span><br><b>${t('demo_done', 'Demo complete')}</b><p>${t('demo_done_p', 'Return to real time before using the app normally.')}</p></div><div class="row">${DB.clockOffset ? `<button class="btn sm lime" data-act="realtime">${t('real', 'Return to real time')}</button>` : ''}<button class="btn sm ghost" data-act="demoexit">${t('exit', 'Exit')}</button></div></div>`
    : `<div class="row sp" style="align-items:flex-start"><div style="flex:1"><span class="n">${t('demo', 'Live Demo')} · ${t('step', 'step')} ${DEMO.i + 1}/14 · ${t('sim_data', 'simulated data')}</span><br><b>${st[0]}</b><p id="demod">${st[1]}${extra}</p></div><button class="iconbtn" style="background:transparent;border-color:rgba(255,255,255,.2);color:#eef2ea" data-act="demoexit" aria-label="${t('exit', 'Exit')}">${ic('x')}</button></div>
    <div class="row" style="margin-top:8px">${DEMO.i ? `<button class="btn sm ghost" data-act="demoskip">${t('skip', 'Skip')}</button>` : ''}<button class="btn sm lime" style="flex:1" data-act="demonext">${st[2]}${ic('arrow-right')}</button></div><div class="prog"><i style="width:${DEMO.i / 14 * 100}%"></i></div>`;
  document.body.append(d); icons();
}
function demoNext() { const S_ = STEPS(); if (DEMO.i >= S_.length) return; try { S_[DEMO.i][3](); } catch (e) { console.warn(e); toast(t('demo_err', 'That step couldn’t run — try Skip.')); } DEMO.i++; save(); if (!document.querySelector('.ov')) render(); else renderDemo(); }
function simReset() { const t1 = E.nextMonthStart(now()) + 60e3; DB.clockOffset += t1 - now(); save(); checkMonth(true); }

/* =========================================================
   Monthly reset
   ========================================================= */
function checkMonth(force) {
  const mk = curMonth();
  if (DB.lastMonth && DB.lastMonth !== mk) {
    const prev = DB.lastMonth;
    DB.rankHistory[prev] = Object.fromEntries(['user', 'school', 'hood'].map(g => [g, E.ranking(DB, prev, g).slice(0, 50).map(r => ({ ...r, name: g === 'user' ? userName(r.key) : r.key, color: g === 'user' ? (DB.users[r.key] || {}).color : null }))]));
    DB.lastMonth = mk; save();
  }
  const u = me(); if (!u) return;
  if (!u.lastMonth) u.lastMonth = mk;
  if (u.lastMonth !== mk) {
    const prev = u.lastMonth; u.lastMonth = mk; save(); const wh = sum(depsM(u, prev), 'delivered'), r = rankOf(u, prev);
    sheet(`<div class="burst">${ic('sprout')}</div><h2 style="text-align:center">${t('nm_t', 'New month — the leaderboard has reset')}</h2><p class="sub" style="text-align:center">${t('nm_p', 'In {m} you delivered {w} and finished #{r}. Monthly rankings and counters are back to zero. Your lifetime contribution, badges, history, vouchers and {pts} unspent EcoPoints are kept.', { m: monthName(prev), w: fWh(wh), r: r.pos, pts: nf(balanceOf(u).balance) })}</p>${DB.clockOffset ? simNote(t('nm_sim', 'This reset was simulated by moving the demonstration clock.')) : ''}<div class="btns"><button class="btn" data-act="close">${t('ok', 'OK')}</button></div>`);
    if (force) render();
  }
}
function tick() {
  for (const el of document.querySelectorAll('#cd')) { const s = Math.max(0, Math.floor((E.nextMonthStart(now()) - now()) / 1000)); el.textContent = `${Math.floor(s / 86400)}${t('d', 'd')} ${pad(Math.floor(s % 86400 / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`; }
  const dd = $('#demod'); if (dd && DEMO && DEMO.i === 4 && R.on) { const b = DB.batteries[R.bid]; dd.textContent = STEPS()[4][1] + ' · ' + t('dd5b', 'Battery at {p}%', { p: Math.round(R.st.stored / effCap(b) * 100) }); }
}
setInterval(() => { tick(); if (me() && (me().lastMonth !== curMonth() || DB.lastMonth !== curMonth())) checkMonth(true); }, 1000);

/* =========================================================
   Actions
   ========================================================= */
function go(v) { V.view = v; closeSheet(); render(); scrollTo({ top: 0 }); }
function redeemSheet(id) {
  const u = me(), r = DB.rewards.find(x => x.id === id); if (!r) return; const bal = balanceOf(u).balance;
  if (bal < r.cost) return toast(t('need_pts', 'You need {n} more EcoPoints.', { n: nf(r.cost - bal) }));
  const c = CATS[r.cat] || CATS.local;
  sheet(`<div class="bico" style="background:${c.c};margin-bottom:12px">${ic(c.ic)}</div><h2>${esc(tl(r.title))}</h2><p class="sub" style="margin:4px 0 0">${esc(r.biz)} · ${esc(r.addr)}</p>
  <div class="kv" style="margin-top:10px"><span>${t('cost', 'Cost')}</span><b>${nf(r.cost)} EcoPoints</b></div><div class="kv"><span>${t('after', 'Balance after')}</span><b>${nf(bal - r.cost)}</b></div><div class="kv"><span>${t('avail', 'Availability')}</span><b>${t('left', '{n} left', { n: r.stock })}</b></div>${r.pickup ? `<div class="kv"><span>${t('pickup', 'Pick-up window')}</span><b>${r.pickup}</b></div>` : ''}<div class="kv"><span>${t('until2', 'Offer ends')}</span><b>${fD(r.expires, { day: 'numeric', month: 'short', year: 'numeric' })}</b></div><div class="kv"><span>${t('cond', 'Conditions')}</span><b style="font-weight:600;max-width:60%">${esc(tl(r.cond || ''))}</b></div>
  ${simNote(t('sim_offer_p', 'Simulated offer — no real partnership exists.'))}<div class="btns"><button class="btn ghost" data-act="close">${t('cancel', 'Cancel')}</button><button class="btn lime" data-act="redeemok" data-id="${r.id}">${t('confirm', 'Confirm')}</button></div>`);
}
function regBattSheet(replace) {
  sheet(`<h2>${replace ? t('replace', 'Register replacement') : t('reg_batt', 'Register battery')}</h2><form data-form="regbatt" data-replace="${replace ? 1 : ''}"><label class="f" for="rbid">${t('bid', 'Battery ID')}</label><input class="in mono" id="rbid" name="id" value="${rid('ECOFE-BAT-')}" style="text-transform:uppercase"><label class="f" for="rbc">${t('rated', 'Maximum capacity')} (Wh)</label><input class="in" id="rbc" name="cap" type="number" min="5" max="2000" value="${S().capWh}">
  ${replace ? `<p class="sub">${t('replace_p', 'The current battery will be retired from your account and the new one connected.')}</p>` : ''}${simNote(t('reg_sim', 'Registers a simulated battery. Real batteries would be registered by scanning their label.'))}<div class="btns"><button type="button" class="btn ghost" data-act="close">${t('cancel', 'Cancel')}</button><button class="btn">${t('register', 'Register')}</button></div></form>`);
}
const ACT = {
  nav: el => go(el.dataset.v), navclose: el => go(el.dataset.v), close: closeSheet, menu,
  lang: () => { DB.lang = DB.lang === 'it' ? 'en' : 'it'; document.documentElement.lang = DB.lang; save(); closeSheet(); render(); },
  atab: el => { V.authTab = el.dataset.v; render(); },
  demo: () => { if (!DB.users.demo) genDemo(DB); DB.session = 'demo'; save(); V.view = 'home'; render(); checkMonth(); if (MIGRATED) toast(t('migrated', '{n} FerraraGo account(s) carried over to ECOFe.', { n: MIGRATED })); },
  logout: () => { if (R.on) endRide(); DB.session = null; V.muniOk = false; V.authTab = 'login'; DEMO = null; save(); go('home'); },
  chart: el => { V.chart = el.dataset.v; render(); },
  csel: el => { const s = CH[el.dataset.c]; if (s) { s.sel = +el.dataset.i; drawChart(el.dataset.c); } },
  etab: el => { V.eTab = el.dataset.v; render(); }, energytab: el => { V.eTab = el.dataset.v; go('energy'); },
  regbike: () => { const u = me(), b = bikeOf(u); sheet(`<h2>${t('reg_bike', 'Register attachment')}</h2><form data-form="regbike"><label class="f" for="bn">${t('bike_name', 'Bicycle')}</label><input class="in" id="bn" name="name" value="${esc(b ? b.name : 'City bike')}" maxlength="30"><label class="f" for="bid2">${t('dev_id', 'Device ID')}</label><input class="in mono" id="bid2" name="id" value="${esc(b ? b.id : rid('ECOFE-ATT-'))}" ${b ? 'readonly' : ''} style="text-transform:uppercase">${simNote(t('att_sim', 'Registers a simulated attachment. The physical device is a concept for a future prototype.'))}<div class="btns"><button type="button" class="btn ghost" data-act="close">${t('cancel', 'Cancel')}</button><button class="btn">${t('save', 'Save')}</button></div></form>`); },
  regbatt: () => regBattSheet(false), replace: () => { if (R.on) return toast(t('end_first', 'End your ride first.')); regBattSheet(true); },
  usebatt: el => { const u = me(); myBatts(u).forEach(b => b.connected = false); u.batteryId = el.dataset.id; DB.batteries[el.dataset.id].connected = !DB.batteries[el.dataset.id].deposited; save(); render(); },
  bconn: el => { const b = DB.batteries[el.dataset.id]; b.connected = !b.connected; save(); render(); },
  reattach: el => { const b = DB.batteries[el.dataset.id]; b.deposited = false; b.connected = true; save(); render(); toast(t('reattached', 'Battery reattached and ready to charge.')); },
  report: el => { const u = me(), b = activeBatt(u), k = el.dataset.kind; sheet(`<h2>${t('report', 'Report a problem')}</h2><form data-form="report" data-kind="${k}"><label class="f" for="rk">${t('issue', 'What’s wrong?')}</label><select class="in" id="rk" name="kind">${[['nocharge', t('i1', 'Won’t charge')], ['damage', t('i2', 'Physical damage')], ['heat', t('i3', 'Overheating')], ['notfound', t('i4', 'Not detected')], ['other', t('i5', 'Other')]].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select><label class="f" for="rt">${t('details', 'Details')}</label><textarea class="in" id="rt" name="text" maxlength="300"></textarea><p class="sub">${k === 'battery' && b ? t('rep_b', 'Battery {id} will be marked as needing maintenance until an operator resolves it.', { id: b.id }) : t('rep_d', 'Sent to the municipality’s maintenance list.')}</p><div class="btns"><button type="button" class="btn ghost" data-act="close">${t('cancel', 'Cancel')}</button><button class="btn">${t('send', 'Send report')}</button></div></form>`); },
  'ride-start': startRide, 'ride-pause': () => { R.paused = true; R.st.pe = 0; render(); }, 'ride-resume': () => { R.paused = false; R.last = performance.now(); render(); }, 'ride-end': endRide, 'ride-summary': el => rideSummary(el.dataset.id),
  accel: el => { R.prm.accel = +el.dataset.v; render(); },
  ble: async () => {
    if (!navigator.bluetooth) return sheet(`<h2>${t('ble_t', 'Hardware connection')}</h2><p class="sub">${t('ble_no', 'Web Bluetooth isn’t available in this browser or preview. A future ECOFe prototype (ESP32 + sensors) would connect here and send the same telemetry frames shown in the app. No hardware is connected.')}</p><div class="btns"><button class="btn" data-act="close">${t('ok', 'OK')}</button></div>`);
    try { await navigator.bluetooth.requestDevice({ filters: [{ namePrefix: 'ECOFe' }], optionalServices: ['0000ec0f-0000-1000-8000-00805f9b34fb'] }); toast(t('ble_found', 'Device found — telemetry parsing for real hardware is not implemented in this prototype.')); } catch (e) { toast(t('ble_none', 'No ECOFe hardware found. All readings stay simulated.')); }
  },
  station: el => showStation(el.dataset.id), locate,
  'col-scan': el => scanColumn(el.dataset.id), 'col-insert': el => colInsert(el.dataset.id), 'col-take': () => { colTakeBack(); render(); toast(t('took_back', 'Battery back on your bike, empty and ready to charge.')); }, 'col-swap': () => { colSwap(); render(); }, 'col-disc': colDisconnect,
  'scan-sim': el => scanned(el.dataset.v), 'scan-close': () => { stopScan(); closeSheet(); },
  stolen: el => sheet(`<h2>${t('at_q', 'Report this battery stolen?')}</h2><p class="sub">${t('at_qp', 'It will be locked: no column will accept it, and if someone inserts it the column keeps it and alerts the operator.')}</p><div class="btns"><button class="btn ghost" data-act="close">${t('cancel', 'Cancel')}</button><button class="btn bad" data-act="stolenok" data-id="${el.dataset.id}">${t('at_report', 'Report stolen')}</button></div>`),
  stolenok: el => { const b = DB.batteries[el.dataset.id]; if (R.on && R.bid === b.id) endRide(); b.stolen = true; b.connected = false; b.stolenAt = now(); DB.issues.push({ id: 'I-' + uid(), uid: me().id, batteryId: b.id, target: b.id, kind: 'stolen', kindLabel: t('stolen_s', 'Stolen'), text: '', t: now(), status: 'open' }); save(); closeSheet(); render(); },
  found: el => { const b = DB.batteries[el.dataset.id]; b.stolen = false; b.seen = null; b.connected = true; DB.issues.filter(i => i.batteryId === b.id && i.kind === 'stolen').forEach(i => i.status = 'resolved'); save(); render(); toast(t('at_ok', 'Battery unlocked.')); },
  'st-kick': el => { const s = DB.stations.find(x => x.id === el.dataset.id); s.session = null; syncStation(s); save(); render(); },
  'st-qr': el => { const s = DB.stations.find(x => x.id === el.dataset.id); sheet(`<h2>${esc(s.name)}</h2><p class="sub" style="margin:4px 0 0">${t('qr_p', 'Print this code on the column, or show it on a second screen and scan it with a phone during the presentation.')}</p>${qrSvg('ECOFE-ST:' + s.id).replace('class="qr"', 'class="qr" style="width:260px;height:260px"')}<div class="code" style="font-size:16px">ECOFE-ST:${s.id}</div><div class="btns"><button class="btn" data-act="close">${t('close', 'Close')}</button></div>`); },
  deck: el => { V.deckId = el.dataset.id; go('deck'); },
  vscan: () => openScan((id, raw) => { const i = $('#vcode'); if (i) { i.value = raw; i.form.requestSubmit(); } }),
  receipt: el => showReceipt(el.dataset.id),
  rtab: el => { V.rTab = el.dataset.v; render(); }, rcat: el => { V.rCat = el.dataset.v; render(); },
  redeem: el => redeemSheet(el.dataset.id),
  redeemok: async el => { const u = me(), r = DB.rewards.find(x => x.id === el.dataset.id); if (!r || r.stock < 1 || balanceOf(u).balance < r.cost) return closeSheet(); el.disabled = true; r.stock--; const v = await issueVoucher(DB, u, r); V.rTab = 'mine'; render(); showVoucher(v); },
  voucher: el => { const v = DB.vouchers.find(x => x.id === el.dataset.id); if (v) showVoucher(v); },
  btab: el => { V.bTab = el.dataset.v; render(); }, bmonth: el => { V.bMonth = el.dataset.v === curMonth() ? null : el.dataset.v; render(); },
  cscope: el => { V.cScope = el.dataset.v; render(); }, stab: el => { V.sTab = el.dataset.v; render(); }, chg: el => { V.chg = el.dataset.v === '1'; render(); },
  mtab: el => { V.mTab = el.dataset.v; render(); }, bf: el => { V.bf = el.dataset.v; render(); },
  slot: el => { const s = DB.stations.find(x => x.id === el.dataset.id); s.slotsFree = E.clamp(s.slotsFree + +el.dataset.d, 0, s.slots); syncStation(s); save(); render(); },
  'st-down': el => { const s = DB.stations.find(x => x.id === el.dataset.id); s.maint = t('maint_def', 'Scheduled maintenance'); syncStation(s); save(); render(); },
  'st-fix': el => { const s = DB.stations.find(x => x.id === el.dataset.id); s.maint = null; syncStation(s); save(); render(); },
  'st-restock': el => { const s = DB.stations.find(x => x.id === el.dataset.id); for (let i = 0; i < 3; i++) { const b = newBattery('station:' + s.id, S().capWh); DB.batteries[b.id] = b; } save(); render(); toast(t('restocked', '3 batteries added to {s}.', { s: s.name })); },
  'b-fix': el => { const b = DB.batteries[el.dataset.id]; b.maintenance = false; if (b.health < 75) b.health = 100; DB.issues.filter(i => i.batteryId === b.id).forEach(i => i.status = 'resolved'); save(); render(); },
  'b-flag': el => { DB.batteries[el.dataset.id].maintenance = true; save(); render(); },
  'i-fix': el => { const i = DB.issues.find(x => x.id === el.dataset.id); if (i) { i.status = 'resolved'; if (i.batteryId && DB.batteries[i.batteryId]) DB.batteries[i.batteryId].maintenance = false; } save(); render(); },
  defaults: () => { DB.settings = JSON.parse(JSON.stringify(DEF)); save(); render(); toast(t('def_ok', 'Default settings restored.')); },
  simreset: () => { closeSheet(); V.view = 'board'; V.bMonth = null; simReset(); }, realtime: () => { DB.clockOffset = 0; const mk = curMonth(); DB.lastMonth = mk; Object.values(DB.users).forEach(x => { if (!x.sample) x.lastMonth = mk; }); save(); go(V.view); toast(t('real_ok', 'Back to the real date.')); },
  edit: () => { const u = me(); sheet(`<h2>${t('personalise', 'Personalise profile')}</h2><form data-form="profile"><label class="f" for="pn">${t('name', 'First name')}</label><input class="in" id="pn" name="name" value="${esc(u.name)}" maxlength="30"><div class="fgrid"><div><label class="f" for="ph">${t('hood', 'Neighbourhood')}</label><select class="in" id="ph" name="hood">${HOODS.map(h => `<option ${h === u.hood ? 'selected' : ''}>${h}</option>`).join('')}</select></div><div><label class="f" for="psc">${t('school', 'School')}</label><select class="in" id="psc" name="school">${SCHOOLS.map(h => `<option ${h === u.school ? 'selected' : ''}>${h}</option>`).join('')}</select></div></div><label class="f">${t('colour', 'Avatar colour')}</label><div class="colors">${COLORS.map(c => `<button type="button" class="${c === u.color ? 'on' : ''}" style="background:${c}" data-act="color" data-v="${c}" aria-label="${c}"></button>`).join('')}</div><input type="hidden" name="color" value="${u.color}"><div class="btns"><button type="button" class="btn ghost" data-act="close">${t('cancel', 'Cancel')}</button><button class="btn">${t('save', 'Save')}</button></div></form>`); },
  color: el => { document.querySelectorAll('.colors button').forEach(b => b.classList.toggle('on', b === el)); document.querySelector('[name=color]').value = el.dataset.v; },
  hist: el => { V.hist = el.dataset.v; render(); },
  resetdemo: () => { if (R.on) endRide(); const keep = { lang: DB.lang, users: Object.fromEntries(Object.entries(DB.users).filter(([k, u]) => !u.sample && !u.demo)) }; const old = DB; DB = fresh(); DB.lang = keep.lang; seedWorld(DB); for (const [k, u] of Object.entries(keep.users)) { DB.users[k] = u; } for (const k of ['bikes', 'rides', 'journeys', 'vouchers', 'issues']) DB[k] = Array.isArray(old[k]) ? old[k].filter(x => keep.users[x.uid]) : Object.fromEntries(Object.entries(old[k]).filter(([_, x]) => keep.users[x.uid])); for (const b of Object.values(old.batteries)) if (keep.users[b.owner]) DB.batteries[b.id] = b; DB.deposits.push(...old.deposits.filter(d => keep.users[d.uid])); DB.ledger.push(...old.ledger.filter(l => keep.users[l.uid])); genDemo(DB); DB.session = 'demo'; DEMO = null; save(); go('home'); toast(t('demo_r', 'Demo data restored.')); },
  demostart: () => { closeSheet(); if (!me()) return; DEMO = { i: 0 }; V.view = 'home'; render(); toast(t('demo_on', 'Live Demo started. Follow the panel at the bottom.')); },
  demonext: demoNext, demoskip: () => { DEMO.i++; renderDemo(); }, demoexit: () => { DEMO = null; renderDemo(); render(); }
};
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el || el.disabled) return; const f = ACT[el.dataset.act]; if (f) { if (el.tagName !== 'A') e.preventDefault(); f(el, e); } });
document.addEventListener('input', e => {
  const el = e.target, k = el.dataset.k, v = +el.value;
  if (el.dataset.in === 'prm' && R.prm) { R.prm[k] = k === 'genEff' ? v / 100 : v; const lbl = { mechW: ['#pmv', v + ' W'], genEff: ['#pev', v + '%'], targetKmh: ['#psv', v + ' km/h'] }[k]; $(lbl[0]).textContent = lbl[1]; const pe = E.electricalPower(R.prm.mechW, R.prm.genEff); $('#pform').innerHTML = `P<sub>elec</sub> = ${R.prm.mechW} W × ${nf(R.prm.genEff, 2)} = <b>${nf(pe, 1)} W</b> · ${t('stored_rate', 'stored at')} × ${nf(S().chargeEff, 2)} = <b>${nf(pe * S().chargeEff, 1)} W</b>`; }
  if (el.dataset.in === 'phy') { V.phy[k] = v; debounce(render); }
  if (el.dataset.in === 'cyc') { V.cyc = v; debounce(render); }
  if (el.dataset.in === 'bmin') { V.bmin = v; debounce(render); }
  if (el.dataset.in === 'tloss') { S().transferLoss = v; save(); debounce(render); }
  if (el.dataset.in === 'alloc') { V.al[k] = v; debounce(render); }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.in === 'dev' && +el.value > 0) { S().devices[el.dataset.k] = +el.value; save(); render(); }
  if (el.dataset.in === 'steff') { const s = DB.stations.find(x => x.id === el.dataset.id); s.eff = E.clamp(+el.value / 100, 0.5, 0.99); save(); toast(t('saved', 'Saved.')); }
  if (el.dataset.in === 'scanfile' && el.files[0]) { const img = new Image(); img.onload = async () => { const r = await decodeImage(img).catch(() => null); URL.revokeObjectURL(img.src); if (r) scanned(r); else { const m = $('#scanmsg'); if (m) m.textContent = t('no_qr', 'No QR code found in that photo. Try again closer, or type the ID.'); } }; img.src = URL.createObjectURL(el.files[0]); }
});
let DT = null; function debounce(f) { clearTimeout(DT); DT = setTimeout(() => { const y = scrollY, a = document.activeElement && document.activeElement.id; f(); scrollTo(0, y); if (a) document.getElementById(a)?.focus(); }, 120); }
document.addEventListener('submit', async e => {
  const f = e.target, k = f.dataset.form; if (!k) return; e.preventDefault(); const fd = Object.fromEntries(new FormData(f)); const u = me();
  if (k === 'login' || k === 'signup') {
    const er = $('#aerr'), em = (fd.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) return er.textContent = t('e_email', 'Enter a valid email address.');
    if ((fd.pass || '').length < 8) return er.textContent = t('e_pass', 'The password needs at least 8 characters.');
    const ex = Object.values(DB.users).find(x => x.email === em && !x.sample), h = await sha('fg:' + fd.pass);
    if (k === 'login') { if (!ex || ex.demo || ex.hash !== h) return er.textContent = t('e_login', 'Email or password not recognised.'); DB.session = ex.id; }
    else {
      if (!(fd.name || '').trim()) return er.textContent = t('e_name', 'Enter your first name.'); if (ex) return er.textContent = t('e_exists', 'An account with this email already exists. Log in instead.'); if (!fd.ok) return er.textContent = t('e_ok', 'Please tick the box to continue.');
      const nu = { id: uid(), name: fd.name.trim().slice(0, 30), email: em, hash: h, hood: fd.hood, school: fd.school, color: COLORS[0], created: now(), claims: {}, lastMonth: curMonth() };
      DB.users[nu.id] = nu; DB.session = nu.id;
    }
    save(); V.view = 'home'; render(); checkMonth(); if (MIGRATED && k === 'login') toast(t('migrated', '{n} FerraraGo account(s) carried over to ECOFe.', { n: MIGRATED })); return;
  }
  if (k === 'regbike') { const id = (fd.id || '').trim().toUpperCase() || rid('ECOFE-ATT-'); const b = DB.bikes[u.bikeId] || { id, uid: u.id, model: 'ECOFe universal hub generator (concept)', registered: now(), sim: true }; if (!DB.bikes[b.id] && Object.values(DB.bikes).some(x => x.id === id)) return toast(t('e_dupid', 'That ID is already registered.')); b.name = (fd.name || 'Bike').slice(0, 30); DB.bikes[b.id] = b; u.bikeId = b.id; save(); closeSheet(); render(); toast(t('bike_ok', 'Attachment registered.')); }
  if (k === 'regbatt') {
    const id = (fd.id || '').trim().toUpperCase(); if (!/^[A-Z0-9-]{6,30}$/.test(id)) return toast(t('e_bid', 'Use 6–30 letters, digits or dashes.')); if (DB.batteries[id]) return toast(t('e_dupid', 'That ID is already registered.'));
    const cap = E.clamp(+fd.cap || S().capWh, 5, 2000); if (f.dataset.replace) { const old = activeBatt(u); if (old) { old.retired = true; old.connected = false; } }
    myBatts(u).forEach(b => b.connected = false); const b = newBattery(u.id, cap); b.id = id; b.connected = true; b.history.push({ t: now(), kind: 'register' }); DB.batteries[id] = b; u.batteryId = id; save(); closeSheet(); render(); toast(t('batt_ok', 'Battery {id} connected.', { id }));
  }
  if (k === 'report') { const b = activeBatt(u), isB = f.dataset.kind === 'battery' && b, labels = { nocharge: t('i1', 'Won’t charge'), damage: t('i2', 'Physical damage'), heat: t('i3', 'Overheating'), notfound: t('i4', 'Not detected'), other: t('i5', 'Other') }; DB.issues.push({ id: 'I-' + uid(), uid: u.id, batteryId: isB ? b.id : null, target: isB ? b.id : (u.bikeId || '—'), kind: fd.kind, kindLabel: labels[fd.kind], text: (fd.text || '').slice(0, 300), t: now(), status: 'open' }); if (isB) b.maintenance = true; save(); closeSheet(); render(); toast(t('rep_ok', 'Report sent to the maintenance team.')); }
  if (k === 'journey') {
    const st = parseLocal(fd.start), dur = +fd.dur, km = +fd.km, type = fd.type, end = st + dur * 6e4, Er = [];
    if (isNaN(st)) Er.push(t('e_start', 'Choose when the journey started.'));
    if (!(dur >= 1 && dur <= 300)) Er.push(t('v_dur', 'Duration must be between 1 and 300 minutes.'));
    if (!(km > 0)) Er.push(t('v_km', 'Enter the distance.'));
    if (end > now() + 12e4) Er.push(t('v_future', 'A journey can’t end in the future.'));
    const v = km / (dur / 60); if (type === 'walk' && v > S().maxWalkKmh) Er.push(t('v_wfast', '{v} km/h is too fast for walking.', { v: nf(v, 1) })); if (type === 'cycle' && v > S().maxCycleKmh) Er.push(t('v_cfast', '{v} km/h is above the {m} km/h cycling limit.', { v: nf(v, 1), m: S().maxCycleKmh }));
    const ov = [...DB.journeys.filter(j => j.uid === u.id), ...ridesOf(u)].find(j => st < j.end && j.start < end); if (ov) Er.push(t('v_dup', 'This overlaps a journey you already recorded.'));
    if (Er.length) return sheet(`<h2>${t('j_no', 'Journey not added')}</h2><ul class="errs">${Er.map(x => `<li>${ic('circle-alert')}<span>${x}</span></li>`).join('')}</ul><div class="btns"><button class="btn" data-act="close">${t('ok', 'OK')}</button></div>`);
    DB.journeys.push({ id: uid(), uid: u.id, type, start: st, end, dur, km: E.r2(km), steps: type === 'walk' ? Math.round(km * 1000 / S().stride) : 0, source: 'manual' }); save(); render(); toast(t('j_ok', 'Journey added to your statistics.'));
  }
  if (k === 'profile') { u.name = (fd.name || u.name).trim().slice(0, 30) || u.name; u.hood = fd.hood; u.school = fd.school; u.color = fd.color; save(); closeSheet(); render(); }
  if (k === 'pin') { if (fd.pin === S().adminPin) { V.muniOk = true; render(); } else $('#perr').textContent = t('e_pin', 'Incorrect PIN.'); }
  if (k === 'settings') {
    const s = S(), n = x => Math.max(0, +fd[x] || 0), lv = { bronze: n('lv_bronze'), silver: n('lv_silver'), gold: n('lv_gold'), platinum: n('lv_platinum') };
    if (!(lv.bronze < lv.silver && lv.silver < lv.gold && lv.gold < lv.platinum)) return toast(t('e_lv', 'Each level must need more energy than the one before.'));
    if (!(n('whRate') > 0)) return toast(t('e_rate', 'The conversion rate must be greater than zero.'));
    Object.assign(s, { whRate: n('whRate'), minDepositWh: n('minDepositWh'), pointValue: n('pointValue'), elecPrice: n('elecPrice'), expiry: fd.expiry, capWh: E.clamp(n('capWh'), 5, 2000), mechW: n('mechW'), genEff: E.clamp(n('genEff'), 0.05, 1), chargeEff: E.clamp(n('chargeEff'), 0.05, 1), targetKmh: E.clamp(n('targetKmh'), 1, 40), co2: n('co2'), transferLoss: E.clamp(n('transferLoss'), 0, 90), levels: lv, chWh: n('chWh') || 1, chDeposits: n('chDeposits') || 1, chKm: n('chKm') || 1 });
    if (!R.on) R.prm = null; save(); render(); toast(t('saved', 'Saved.'));
  }
  if (k === 'txcheck') {
    const id = (fd.tx || '').trim().toUpperCase(), d = DB.deposits.find(x => x.id === id), out = $('#txres');
    if (!d) { out.innerHTML = `<ul class="errs"><li>${ic('circle-alert')}${t('tx_nf', 'No deposit with this transaction ID.')}</li></ul>`; return icons(); }
    const checks = [[t('ck1', 'Transaction ID is unique'), DB.deposits.filter(x => x.id === id).length === 1], [t('ck2', 'Delivered ≤ stored before deposit'), d.delivered <= d.before + 1e-9], [t('ck3', 'Points = ⌊Wh × rate⌋'), d.pts === E.pointsForWh(d.delivered, d.rate)], [t('ck4', 'Battery is registered'), !!DB.batteries[d.batteryId]], [t('ck5', 'Station exists'), !!DB.stations.find(s => s.id === d.stationId)], [t('ck6', 'Exactly one reward recorded'), DB.ledger.filter(l => l.ref === id).length === 1]];
    out.innerHTML = `<div class="kv" style="margin-top:10px"><span>${esc(userName(d.uid))}</span><b>${nf(d.delivered, 2)} Wh · ${d.pts} pts</b></div><ul class="errs ${checks.every(c => c[1]) ? 'ok' : ''}">${checks.map(([l, ok]) => `<li>${ic(ok ? 'check' : 'x')}<span>${l}</span></li>`).join('')}</ul>`; icons();
  }
  if (k === 'vcheck') {
    const raw = (fd.code || '').trim(), parts = raw.split('|'), code = (parts[0] === 'ECOFE-V1' ? parts[1] : raw).toUpperCase(), v = DB.vouchers.find(x => x.code === code), out = $('#vres');
    if (!v) { out.innerHTML = `<ul class="errs"><li>${ic('circle-alert')}${t('v_nf', 'No voucher with this code.')}</li></ul>`; return icons(); }
    let sigOk = null; if (parts[0] === 'ECOFE-V1') sigOk = v.sig ? parts[3] === (await sha(v.code + '|' + v.uid + '|' + DB.secret)).slice(0, 10) && parts[2] === v.uid : true;
    const st = vStatus(v);
    out.innerHTML = `<div class="kv" style="margin-top:10px"><span>${esc(v.biz)}</span><b>${esc(tl(v.title))}</b></div><div class="kv"><span>${t('status', 'Status')}</span><b>${vLabel(st)}</b></div><div class="kv"><span>${t('holder', 'Holder')}</span><b>${esc(userName(v.uid))}</b></div>${sigOk !== null ? `<ul class="errs ${sigOk ? 'ok' : ''}"><li>${ic(sigOk ? 'shield-check' : 'x')}${sigOk ? t('sig_ok', 'QR signature verified') : t('sig_bad', 'QR signature invalid — possible forgery')}</li></ul>` : ''}${st === 'active' && sigOk !== false ? `<button class="btn lime wide" style="margin-top:10px" data-act="markused" data-id="${v.id}">${ic('check')}${t('mark', 'Mark as used')}</button>` : ''}`; icons();
  }
});
ACT.markused = el => { const v = DB.vouchers.find(x => x.id === el.dataset.id); if (v && !v.used) { v.used = true; v.usedAt = now(); save(); $('#vres').innerHTML = `<ul class="errs ok"><li>${ic('check')}${t('marked', 'Voucher marked as used.')}</li></ul>`; icons(); } };
addEventListener('keydown', e => { if (e.key === 'Escape') { stopScan(); closeSheet(); } });
addEventListener('pagehide', save);

/* ---------- start ---------- */
document.documentElement.lang = DB.lang;
render(); checkMonth();
window.ECOFE = { DB: () => DB, now, community, R }; // for debugging and tests
})();
