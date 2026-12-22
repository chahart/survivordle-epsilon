// Sanity checks for the yearly schedules. Usage: node checkYearSchedule.mjs
// Exits non-zero on the first failure.
import assert from "node:assert/strict";
import { loadInputs, buildYear, poolFor } from "./genYearSchedule.mjs";

const inputs = loadInputs();
const { contestants, history, schedules } = inputs;
const ids = new Set(contestants.map(c => c.id));
const daysIn = y => (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1)) / 864e5;

// 2026 history: frozen lengths, no repeats, all real castaways
const FROZEN_LEN = { classic: 312, recall: 232, sandwich: 192 };
for (const g of Object.keys(FROZEN_LEN)) {
  assert.equal(history[g].length, FROZEN_LEN[g], `${g} history length`);
  assert.equal(new Set(history[g]).size, history[g].length, `${g} history repeats`);
  assert(history[g].every(id => ids.has(id)), `${g} history has unknown id`);
}

// Written years + 4 simulated years (no new seasons): full length, no repeats, no overlap with prior year
for (const g of Object.keys(FROZEN_LEN)) {
  const sim = { ...inputs, schedules: { ...schedules, [g]: { ...schedules[g] } } };
  const pool = new Set(poolFor(g, contestants).map(c => c.id));
  for (let y = 2027; y <= 2031; y++) {
    const s = sim.schedules[g][y] ?? (sim.schedules[g][y] = buildYear(g, y, sim));
    const prev = y === 2027 ? history[g] : sim.schedules[g][y - 1];
    assert.equal(s.length, daysIn(y), `${g} ${y} length`);
    assert.equal(new Set(s).size, s.length, `${g} ${y} repeats`);
    assert(s.every(id => pool.has(id)), `${g} ${y} has an id outside the pool`);
    assert(!s.some(id => new Set(prev).has(id)), `${g} ${y} reuses ${y - 1}`);
    console.log(`${g} ${y}: ok (${pool.size - prev.length} candidates for ${s.length} days)`);
  }
}

// Mid-year season: finale Jun 1 2027 + 7 days. Earlier days must not move, share must be fair.
for (const g of Object.keys(FROZEN_LEN)) {
  const fake = Array.from({ length: 20 }, (_, i) => ({
    id: `FAKE_${i}`, season: 99, placedBefore: `a${i}`, placedAfter: `b${i}`, placement: i + 1,
  }));
  const withS = { ...inputs, contestants: [...contestants, ...fake], cfg: { ...inputs.cfg, finales: { 99: "2027-06-01" } } };
  const a = buildYear(g, 2027, inputs), b = buildYear(g, 2027, withS);
  const d = (Date.UTC(2027, 5, 8) - Date.UTC(2027, 0, 1)) / 864e5;
  assert.deepEqual(b.slice(0, d), a.slice(0, d), `${g}: days before embargo end changed`);
  const n = b.filter(id => id.startsWith("FAKE_")).length;
  assert(n > 0 && n <= 20, `${g}: injected ${n}`);
  assert.equal(new Set(b).size, b.length, `${g}: repeats after injection`);
  console.log(`${g}: season 99 injected ${n}/20 into ${365 - d} remaining days, nothing before day ${d} moved`);
}
console.log("all checks passed");
