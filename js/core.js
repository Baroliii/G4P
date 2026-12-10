/* ECOFe core logic — pure functions, no DOM.
   Used by the app (window.ECO) and by the Node tests (require('./core.js')).
   Every energy, reward and reset calculation in the app goes through this file,
   so the numbers are consistent everywhere. */
(function (root) {
  'use strict';
  const ECO = {};
  const TZ = 'Europe/Rome';
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const r2 = x => Math.round(x * 100) / 100;
  const p2 = n => String(n).padStart(2, '0');
  ECO.clamp = clamp; ECO.r2 = r2;

  /* ---------- Europe/Rome calendar ---------- */
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  function romeParts(t) {
    const o = {};
    for (const p of fmt.formatToParts(new Date(t))) if (p.type !== 'literal') o[p.type] = +p.value;
    return { y: o.year, m: o.month, d: o.day, h: o.hour % 24, mi: o.minute, s: o.second };
  }
  ECO.romeParts = romeParts;
  function romeOffset(t) { const p = romeParts(t); return Date.UTC(p.y, p.m - 1, p.d, p.h, p.mi, p.s) - Math.floor(t / 1000) * 1000; }
  /** UTC milliseconds of a wall-clock time in Rome (month 1–12; day/month overflow allowed). */
  ECO.romeTime = (y, m, d, h = 0, mi = 0) => { const g = Date.UTC(y, m - 1, d, h, mi); let t = g - romeOffset(g); t = g - romeOffset(t); return t; };
  ECO.monthKey = t => { const p = romeParts(t); return p.y + '-' + p2(p.m); };
  ECO.dayKey = t => { const p = romeParts(t); return p.y + '-' + p2(p.m) + '-' + p2(p.d); };
  ECO.monthStart = t => { const p = romeParts(t); return ECO.romeTime(p.y, p.m, 1); };
  ECO.nextMonthStart = t => { const p = romeParts(t); return ECO.romeTime(p.y, p.m + 1, 1); };
  ECO.weekStart = t => { const p = romeParts(t); const dow = new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay(); return ECO.romeTime(p.y, p.m, p.d - ((dow + 6) % 7)); };
  ECO.dayStart = t => { const p = romeParts(t); return ECO.romeTime(p.y, p.m, p.d); };
  ECO.shiftMonth = (key, n) => { const [y, m] = key.split('-').map(Number); const d = new Date(Date.UTC(y, m - 1 + n, 1)); return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1); };

  /* ---------- physics ---------- */
  /** Electrical power (W) = mechanical power (W) × generator efficiency (0–1). */
  ECO.electricalPower = (mechW, eff) => Math.max(0, mechW) * clamp(eff, 0, 1);
  /** Power (W) = voltage (V) × current (A). */
  ECO.powerFromVI = (v, i) => v * i;
  /** Energy (Wh) for one time step, integrating power with the trapezoidal rule. */
  ECO.trapezoidWh = (p0, p1, dtSec) => ((p0 + p1) / 2) * Math.max(0, dtSec) / 3600;
  /** Energy (Wh) from a list of {t (ms), p (W)} samples. */
  ECO.integrate = samples => { let e = 0; for (let i = 1; i < samples.length; i++) e += ECO.trapezoidWh(samples[i - 1].p, samples[i].p, (samples[i].t - samples[i - 1].t) / 1000); return e; };
  ECO.effectiveCapacity = (capWh, healthPct) => capWh * clamp(healthPct, 0, 100) / 100;
  /** Extra force at the wheel (N) needed to supply the generator: F = P / v. */
  ECO.extraForce = (mechW, kmh) => kmh > 0.5 ? mechW / (kmh / 3.6) : 0;

  /**
   * Store generated electricity in a battery.
   * input = added + chargeLoss + rejected (energy is conserved; nothing is created).
   * The stored total can never exceed the effective capacity.
   */
  ECO.charge = (storedWh, inputWh, chargeEff, effCapWh) => {
    inputWh = Math.max(0, inputWh); chargeEff = clamp(chargeEff, 0, 1);
    const usable = inputWh * chargeEff, room = Math.max(0, effCapWh - storedWh);
    const added = Math.min(usable, room), frac = usable > 0 ? added / usable : 0;
    return { stored: Math.min(effCapWh, storedWh + added), added, chargeLoss: inputWh * (1 - chargeEff) * frac, rejected: inputWh * (1 - frac), full: storedWh + added >= effCapWh - 1e-9 };
  };

  /** One simulation step of a ride. st is mutated and returned. */
  ECO.rideTick = (st, prm, dtSec) => {
    st.simSec += dtSec;
    const wobble = 1 + 0.12 * Math.sin(st.simSec / 85) + 0.05 * Math.sin(st.simSec / 13);
    st.kmh = prm.speedSource === 'gps' ? (st.gpsKmh || 0) : prm.targetKmh * wobble;
    const effCap = ECO.effectiveCapacity(prm.capWh, prm.health);
    const full = st.stored >= effCap - 1e-6;
    const ratio = prm.targetKmh > 0 ? clamp(st.kmh / prm.targetKmh, 0, 1.5) : 0;
    st.mechW = full ? 0 : prm.mechW * ratio;          // the battery management system disengages the generator when full
    const pe = ECO.electricalPower(st.mechW, prm.genEff);
    const genWh = ECO.trapezoidWh(st.pe, pe, dtSec);
    const c = ECO.charge(st.stored, genWh, prm.chargeEff, effCap);
    st.pe = pe; st.genWh += genWh; st.stored = c.stored; st.addedWh += c.added; st.chargeLoss += c.chargeLoss; st.rejected += c.rejected;
    st.mechWh += ((st.prevMech || 0) + st.mechW) / 2 * dtSec / 3600; st.prevMech = st.mechW;
    st.km += st.kmh * dtSec / 3600; st.full = c.full;
    return st;
  };
  ECO.newRide = stored => ({ simSec: 0, kmh: 0, mechW: 0, pe: 0, genWh: 0, mechWh: 0, stored, addedWh: 0, chargeLoss: 0, rejected: 0, km: 0, full: false });
  /** Hours until full at the current electrical power. */
  ECO.timeToFull = (storedWh, effCapWh, elecW, chargeEff) => { const p = elecW * chargeEff; return p > 0 ? Math.max(0, effCapWh - storedWh) / p : Infinity; };

  /* ---------- battery ---------- */
  /** Equivalent full cycles and health after adding energy. ~0.025 % health per full cycle (≈80 % after 800 cycles). */
  ECO.wear = (b, addedWh) => { const cyc = addedWh / Math.max(1, b.capWh); b.cycles = (b.cycles || 0) + cyc; b.health = clamp((b.health ?? 100) - cyc * 0.025, 0, 100); return b; };
  ECO.batteryState = (b, opt = {}) => {
    if (!b) return 'none';
    if (b.stolen) return 'stolen';
    if (b.maintenance) return 'maintenance';
    if (b.deposited) return 'deposited';
    if (opt.charging) return 'charging';
    if (!b.connected) return 'disconnected';
    const pct = b.stored / ECO.effectiveCapacity(b.capWh, b.health);
    if (pct >= 0.99) return 'full';
    if (b.stored >= (opt.minDeposit ?? 5)) return 'ready';
    if (pct < 0.01) return 'empty';
    return 'partial';
  };
  ECO.packVoltage = (soc, charging) => r2(12.0 + 1.6 * clamp(soc, 0, 1) + (charging ? 0.25 : 0)); // illustrative 4-cell LiFePO4 pack

  /* ---------- deposits ---------- */
  /** Station transfer: delivered energy can never exceed what the battery held. */
  ECO.transfer = (storedWh, stationEff, noise = 0) => {
    const delivered = r2(clamp(storedWh * clamp(stationEff, 0, 1) * (1 + noise), 0, storedWh));
    return { before: r2(storedWh), delivered, lost: r2(storedWh - delivered) };
  };
  /** EcoPoints for verified delivered energy: floor(Wh × rate). 1 Wh × 5 = 5 points. */
  ECO.pointsForWh = (wh, rate) => Math.floor(Math.round(Math.max(0, wh) * 1000) / 1000 * rate + 1e-9);
  ECO.txId = (t, rand = Math.random) => { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 6; i++) s += A[Math.floor(rand() * A.length)]; return 'ECOFE-TX-' + ECO.dayKey(t).replace(/-/g, '') + '-' + s; };

  /** Returns a list of reasons a deposit must be refused (empty list = allowed). */
  ECO.checkDeposit = (db, req, set) => {
    const E = [], b = db.batteries[req.batteryId], s = db.stations.find(x => x.id === req.stationId);
    if (!s) E.push('station_missing'); else { if (s.status === 'unavailable') E.push('station_down'); if (s.slotsFree < 1) E.push('station_full'); if (!s.session || s.session.uid !== req.uid) E.push('not_connected'); }
    if (!b) { E.push('battery_unknown'); return E; }
    if (b.stolen) E.push('battery_stolen');
    if (b.owner !== req.uid) E.push('battery_owner');
    if (b.maintenance) E.push('battery_maint');
    if (b.charging) E.push('battery_charging');
    if (b.deposited || b.depositSeq === b.chargeSeq) E.push('battery_already');
    if (b.stored < set.minDepositWh) E.push('battery_low');
    if (req.txId && db.deposits.some(d => d.id === req.txId)) E.push('tx_reused');
    if (req.meterWh != null && !(req.meterWh > 0 && req.meterWh <= b.stored + 1e-9)) E.push('meter_invalid');
    return E;
  };
  /** Performs a verified deposit, mutating db. Throws if any check fails. */
  ECO.deposit = (db, req, set, now, rand = Math.random) => {
    const E = ECO.checkDeposit(db, req, set); if (E.length) { const e = new Error(E.join(',')); e.codes = E; throw e; }
    const b = db.batteries[req.batteryId], s = db.stations.find(x => x.id === req.stationId);
    let tx = req.txId || ECO.txId(now, rand); while (db.deposits.some(d => d.id === tx)) tx = ECO.txId(now, rand);
    const tr = req.meterWh != null ? { before: r2(b.stored), delivered: r2(req.meterWh), lost: r2(b.stored - req.meterWh) } : ECO.transfer(b.stored, s.eff, (rand() - 0.5) * 0.01);
    const pts = ECO.pointsForWh(tr.delivered, set.whRate);
    const d = { id: tx, uid: req.uid, batteryId: b.id, stationId: s.id, t: now, before: tr.before, delivered: tr.delivered, lost: tr.lost, pts, rate: set.whRate, meter: req.meterSource || (req.meterWh != null ? 'operator' : 'simulated'), exchange: false };
    db.deposits.push(d);
    db.ledger.push({ id: 'L-' + tx, uid: req.uid, t: now, kind: 'energy', pts, ref: tx });
    b.stored = 0; b.deposited = true; b.depositSeq = b.chargeSeq; b.connected = false;
    (b.history = b.history || []).push({ t: now, kind: 'deposit', wh: tr.delivered, ref: tx });
    s.collectedWh = r2((s.collectedWh || 0) + tr.delivered); s.deposits = (s.deposits || 0) + 1;
    if (s.session) { s.session.last = now; (s.session.deposits = s.session.deposits || []).push(tx); }
    return d;
  };

  /* ---------- station connection (scan the QR on the column, deposit, disconnect) ---------- */
  ECO.SESSION_TIMEOUT = 15 * 60e3;
  ECO.sessionLive = (s, now) => !!(s && s.session && (s.session.fixed || now - s.session.last < ECO.SESSION_TIMEOUT));
  /** Connect a user to a column. One user per column, one column per user. Returns a list of refusal codes. */
  ECO.connect = (db, stationId, uid, now) => {
    const s = db.stations.find(x => x.id === stationId);
    if (!s) return ['station_missing'];
    if (s.status === 'unavailable') return ['station_down'];
    if (ECO.sessionLive(s, now) && s.session.uid !== uid) return ['station_busy'];
    for (const o of db.stations) if (o !== s && o.session && o.session.uid === uid) o.session = null;
    s.session = { uid, since: now, last: now, deposits: [] };
    return [];
  };
  ECO.disconnect = (db, stationId, uid) => {
    const s = db.stations.find(x => x.id === stationId);
    if (!s || !s.session || s.session.uid !== uid) return null;
    const done = s.session; s.session = null; return done;
  };

  /* ---------- EcoPoints balance with an expiry policy (first in, first out) ---------- */
  ECO.expiryOf = (t, policy) => {
    if (policy === 'month') return ECO.nextMonthStart(t);
    const m = { m3: 3, m6: 6, m12: 12 }[policy]; if (!m) return Infinity;
    const p = romeParts(t); return ECO.romeTime(p.y, p.m + m, p.d, p.h, p.mi);
  };
  ECO.balance = (entries, policy, now) => {
    const lots = [];
    for (const e of [...entries].sort((a, b) => a.t - b.t)) {
      if (e.t > now) continue;
      if (e.pts > 0) lots.push({ t: e.t, left: e.pts, exp: ECO.expiryOf(e.t, policy) });
      else { let need = -e.pts; for (const l of lots) { if (!need) break; if (l.exp <= e.t || l.left <= 0) continue; const k = Math.min(l.left, need); l.left -= k; need -= k; } }
    }
    const live = lots.filter(l => l.exp > now);
    return { balance: live.reduce((a, l) => a + l.left, 0), soon: live.filter(l => l.exp - now < 7 * 864e5).reduce((a, l) => a + l.left, 0) };
  };

  /* ---------- rankings ---------- */
  ECO.levelFor = (wh, lv) => { let cur = null, next = null; for (const l of lv) { if (wh >= l.min) cur = l; else { next = l; break; } } return { cur, next }; };
  /** Monthly ranking by verified Wh delivered (not by points balance). group: 'user' | 'school' | 'hood'. */
  ECO.ranking = (db, mk, group = 'user') => {
    const map = {};
    for (const d of db.deposits) {
      if (ECO.monthKey(d.t) !== mk) continue;
      const u = db.users[d.uid]; if (!u) continue;
      const k = group === 'user' ? u.id : (group === 'school' ? u.school : u.hood) || '—';
      const r = map[k] = map[k] || { key: k, wh: 0, deposits: 0, members: new Set() };
      r.wh += d.delivered; r.deposits++; r.members.add(u.id);
    }
    if (group === 'user') for (const u of Object.values(db.users)) if (!map[u.id] && !u.sample) map[u.id] = { key: u.id, wh: 0, deposits: 0, members: new Set([u.id]) };
    return Object.values(map).map(r => ({ ...r, wh: r2(r.wh), members: r.members.size })).sort((a, b) => b.wh - a.wh || b.deposits - a.deposits || String(a.key).localeCompare(String(b.key)));
  };

  /* ---------- community equivalents ---------- */
  /** Operating time (h) = available energy (Wh) × (1 − losses) / device power (W). Theoretical only. */
  ECO.deviceHours = (wh, powerW, lossPct) => powerW > 0 ? Math.max(0, wh) * (1 - clamp(lossPct, 0, 100) / 100) / powerW : 0;

  /* ---------- telemetry (shared by the simulator and future hardware) ---------- */
  ECO.TELEMETRY_FIELDS = ['batteryId', 'deviceId', 'voltage', 'current', 'power', 'storedWh', 'tempC', 'chargePct', 'timestamp', 'source'];
  ECO.frame = f => ({ batteryId: f.batteryId, deviceId: f.deviceId, voltage: r2(f.voltage), current: Math.round(f.current * 1000) / 1000, power: r2(f.voltage * f.current), storedWh: r2(f.storedWh), tempC: Math.round(f.tempC * 10) / 10, chargePct: Math.round(f.chargePct * 10) / 10, timestamp: new Date(f.timestamp).toISOString(), source: f.source });
  ECO.validateFrame = f => {
    const E = [];
    for (const k of ECO.TELEMETRY_FIELDS) if (f[k] === undefined || f[k] === null) E.push('missing ' + k);
    if (!['simulated', 'hardware'].includes(f.source)) E.push('source must be simulated or hardware');
    if (!(f.voltage >= 0 && f.voltage <= 60)) E.push('voltage out of range');
    if (!(f.current >= -20 && f.current <= 20)) E.push('current out of range');
    if (!(f.chargePct >= 0 && f.chargePct <= 100)) E.push('charge out of range');
    if (!(f.tempC > -30 && f.tempC < 80)) E.push('temperature out of range');
    if (Math.abs(f.power - f.voltage * f.current) > Math.max(0.05, Math.abs(f.power) * 0.02)) E.push('power ≠ V × I');
    if (isNaN(Date.parse(f.timestamp))) E.push('bad timestamp');
    return E;
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = ECO; else root.ECO = ECO;
})(typeof self !== 'undefined' ? self : this);
