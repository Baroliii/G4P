// Run with:  node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const ECO = require('../js/core.js');

const SET = { whRate: 5, minDepositWh: 5 };
const near = (a, b, tol = 1e-6) => assert.ok(Math.abs(a - b) <= tol, `${a} ≉ ${b}`);
function db() {
  return {
    users: { u1: { id: 'u1', school: 'A', hood: 'Giardino' }, u2: { id: 'u2', school: 'B', hood: 'Doro' } },
    batteries: { B1: { id: 'B1', owner: 'u1', capWh: 50, health: 100, stored: 40, chargeSeq: 1, connected: true } },
    stations: [{ id: 'S1', eff: 0.92, status: 'available', slotsFree: 3, collectedWh: 0, session: { uid: 'u1', since: 0, last: Date.now() } }],
    deposits: [], ledger: []
  };
}

test('electrical power = mechanical power × efficiency', () => {
  assert.equal(ECO.electricalPower(40, 0.65), 26);
  assert.equal(ECO.electricalPower(-5, 0.5), 0);
  assert.equal(ECO.powerFromVI(12.5, 2), 25);
});

test('energy (Wh) = power × time, and variable power is integrated', () => {
  near(ECO.trapezoidWh(20, 20, 3600), 20);                        // 20 W for 1 h
  const ramp = [{ t: 0, p: 0 }, { t: 3600e3, p: 40 }];              // 0 → 40 W linearly over 1 h
  near(ECO.integrate(ramp), 20);
  const st = ECO.newRide(0), prm = { mechW: 40, genEff: 0.5, chargeEff: 1, capWh: 1000, health: 100, targetKmh: 18 };
  for (let i = 0; i < 3600; i++) ECO.rideTick(st, prm, 1);
  assert.ok(st.genWh > 15 && st.genWh < 25, 'about 20 Wh in an hour at ~20 W');
});

test('stored energy accounts for charging efficiency and never exceeds capacity', () => {
  const c = ECO.charge(0, 10, 0.9, 50);
  near(c.added, 9); near(c.chargeLoss, 1); near(c.added + c.chargeLoss + c.rejected, 10);
  const f = ECO.charge(48, 10, 0.9, 50);
  near(f.stored, 50); near(f.added, 2); assert.ok(f.full);
  near(f.added + f.chargeLoss + f.rejected, 10);                    // conservation of energy
  const st = ECO.newRide(0), prm = { mechW: 100, genEff: 0.9, chargeEff: 0.9, capWh: 50, health: 90, targetKmh: 18 };
  for (let i = 0; i < 2000; i++) ECO.rideTick(st, prm, 30);
  assert.ok(st.stored <= 45 + 1e-9, 'capped at 50 Wh × 90 % health');
  assert.equal(st.mechW, 0, 'generator disengages when full');
});

test('reward conversion: 1 Wh delivered = 5 EcoPoints', () => {
  assert.equal(ECO.pointsForWh(10, 5), 50);
  assert.equal(ECO.pointsForWh(25, 5), 125);
  assert.equal(ECO.pointsForWh(50, 5), 250);
  assert.equal(ECO.pointsForWh(100, 5), 500);
  assert.equal(ECO.pointsForWh(9.99, 5), 49);
});

test('a deposit awards points only for verified delivered energy', () => {
  const d = db(); const r = ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, Date.now(), () => 0.5);
  assert.equal(r.before, 40); near(r.delivered, 36.8); near(r.lost, 3.2, 1e-9);
  assert.equal(r.pts, ECO.pointsForWh(36.8, 5));
  assert.equal(d.batteries.B1.stored, 0);
  assert.equal(d.ledger.length, 1); assert.equal(d.ledger[0].pts, r.pts);
  assert.ok(r.delivered <= r.before);
});

test('duplicate deposits, duplicate rewards and reused transaction IDs are refused', () => {
  const d = db(); const t = Date.now();
  const r = ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, t);
  assert.throws(() => ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, t), /battery_already/);
  d.batteries.B1.stored = 30; d.batteries.B1.deposited = false;          // energy appears without a new ride
  assert.throws(() => ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, t), /battery_already/);
  d.batteries.B1.chargeSeq++;                                            // a genuine new charge
  assert.throws(() => ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1', txId: r.id }, SET, t), /tx_reused/);
  assert.throws(() => ECO.deposit(d, { uid: 'u2', batteryId: 'B1', stationId: 'S1' }, SET, t), /battery_owner/);
  assert.equal(d.ledger.length, 1, 'still only one reward');
  ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, t);
  assert.equal(d.ledger.length, 2);
});

test('small, overfilled or unavailable deposits are refused', () => {
  const d = db(); d.batteries.B1.stored = 3;
  assert.throws(() => ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, Date.now()), /battery_low/);
  d.batteries.B1.stored = 20;
  assert.throws(() => ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1', meterWh: 25 }, SET, Date.now()), /meter_invalid/);
  d.stations[0].status = 'unavailable';
  assert.throws(() => ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, Date.now()), /station_down/);
});

test('monthly reset follows Europe/Rome, including the new-year and DST edges', () => {
  assert.equal(ECO.monthKey(Date.parse('2026-11-30T23:30:00Z')), '2026-12');   // 00:30 on 1 Dec in Rome
  assert.equal(ECO.monthKey(Date.parse('2026-11-30T22:59:00Z')), '2026-11');
  assert.equal(new Date(ECO.nextMonthStart(Date.parse('2026-12-09T10:00:00Z'))).toISOString(), '2026-12-31T23:00:00.000Z');
  assert.equal(new Date(ECO.romeTime(2027, 4, 1)).toISOString(), '2027-03-31T22:00:00.000Z'); // summer time (UTC+2)
  assert.equal(ECO.shiftMonth('2026-12', 1), '2027-01');
});

test('rankings use Wh delivered in the current month, not points', () => {
  const d = db(); const dec = Date.parse('2026-12-05T10:00:00Z'), nov = Date.parse('2026-11-20T10:00:00Z');
  d.deposits.push({ uid: 'u1', t: dec, delivered: 20 }, { uid: 'u2', t: dec, delivered: 35 }, { uid: 'u1', t: nov, delivered: 500 });
  const r = ECO.ranking(d, '2026-12');
  assert.deepEqual(r.map(x => x.key), ['u2', 'u1']);
  assert.equal(ECO.ranking(d, '2027-01').every(x => x.wh === 0), true, 'a new month starts at zero');
  assert.equal(ECO.ranking(d, '2026-12', 'school')[0].key, 'B');
});

test('points expiry policy (first in, first out)', () => {
  const t0 = Date.parse('2026-10-10T10:00:00Z');
  const L = [{ t: t0, pts: 100 }, { t: t0 + 864e5, pts: -30 }, { t: Date.parse('2026-12-02T10:00:00Z'), pts: 50 }];
  const now = Date.parse('2026-12-09T10:00:00Z');
  assert.equal(ECO.balance(L, 'never', now).balance, 120);
  assert.equal(ECO.balance(L, 'month', now).balance, 50);
  assert.equal(ECO.balance(L, 'm3', now).balance, 120);
  assert.equal(ECO.balance(L, 'm3', Date.parse('2027-01-11T10:00:00Z')).balance, 50);
});

test('theoretical device operating time = energy × (1 − losses) / power', () => {
  near(ECO.deviceHours(1000, 25, 10), 36);
  assert.equal(ECO.deviceHours(100, 0, 10), 0);
});

test('telemetry frames: power = V × I and ranges are checked', () => {
  const f = ECO.frame({ batteryId: 'B1', deviceId: 'D1', voltage: 13.2, current: 1.5, storedWh: 10, tempC: 24, chargePct: 20, timestamp: Date.now(), source: 'simulated' });
  assert.equal(f.power, 19.8);
  assert.deepEqual(ECO.validateFrame(f), []);
  assert.ok(ECO.validateFrame({ ...f, power: 50 }).length > 0);
  assert.ok(ECO.validateFrame({ ...f, source: 'magic' }).length > 0);
});

test('connecting to a column: one user at a time, then disconnect frees it', () => {
  const d = db(); d.stations[0].session = null; const t = Date.now();
  assert.deepEqual(ECO.connect(d, 'S1', 'u1', t), []);
  assert.deepEqual(ECO.connect(d, 'S1', 'u2', t), ['station_busy']);
  assert.equal(ECO.disconnect(d, 'S1', 'u2'), null, 'only the connected user can disconnect');
  assert.ok(ECO.disconnect(d, 'S1', 'u1'));
  assert.deepEqual(ECO.connect(d, 'S1', 'u2', t), [], 'free again for the next person');
  d.stations[0].session.last = t - ECO.SESSION_TIMEOUT - 1;
  assert.deepEqual(ECO.connect(d, 'S1', 'u1', t), [], 'an abandoned session times out');
});

test('points only after the column has measured a battery, and only while connected', () => {
  const d = db(); d.stations[0].session = null;
  assert.throws(() => ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, Date.now()), /not_connected/);
  assert.equal(d.ledger.length, 0);
  ECO.connect(d, 'S1', 'u1', Date.now());
  const r = ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, Date.now());
  assert.deepEqual(d.stations[0].session.deposits, [r.id]);
});

test('a battery reported stolen is refused by every column', () => {
  const d = db(); d.batteries.B1.stolen = true;
  assert.throws(() => ECO.deposit(d, { uid: 'u1', batteryId: 'B1', stationId: 'S1' }, SET, Date.now()), /battery_stolen/);
  assert.equal(d.ledger.length, 0);
});
