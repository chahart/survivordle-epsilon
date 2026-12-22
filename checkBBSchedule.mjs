// Sanity checks for the BB schedules. Usage: node checkBBSchedule.mjs
import assert from "node:assert/strict";
import { loadInputs, buildTail, poolFor } from "./genBBSchedule.mjs";

const inputs = loadInputs();
const { contestants, history, cfg, tails } = inputs;
const ids = new Set(contestants.map(c => c.id));
const FROZEN_LEN = { classic: 176, recall: 176, sandwich: 175 };

for (const g of Object.keys(FROZEN_LEN)) {
  assert.equal(history[g].length, FROZEN_LEN[g], `${g} history length`);
  assert(history[g].every(id => ids.has(id)), `${g} history has unknown id`);
  const pool = new Set(poolFor(g, contestants).map(c => c.id));
  const seq = [...history[g], ...tails[g]];
  assert.equal(tails[g].length, 365, `${g} tail length`);
  assert(tails[g].every(id => pool.has(id)), `${g} tail has an id outside the pool`);
  // cooldown: every repeat is at least cooldownDays apart, across the frozen/generated seam too
  // (the frozen history itself predates the rule, so only check pairs that involve the tail)
  const last = new Map();
  seq.forEach((id, i) => {
    if (i >= history[g].length && last.has(id)) assert(i - last.get(id) >= cfg.cooldownDays, `${g}: ${id} repeats after ${i - last.get(id)} days`);
    last.set(id, i);
  });
  // wrap-around (tail replays from the start) is also over the cooldown
  assert(tails[g].length >= cfg.cooldownDays, `${g} wrap gap`);
  const uniq = new Set(tails[g]).size;
  console.log(`${g}: ok (${tails[g].length} generated days, ${uniq} distinct, pool ${pool.size})`);
}

// A season finishing mid-2027: days before finale+embargo must not move, it must get a fair share.
for (const g of Object.keys(FROZEN_LEN)) {
  const fake = Array.from({ length: 16 }, (_, i) => ({ id: `FAKE_${i}`, season: 99, placedBefore: `a${i}`, placedAfter: `b${i}`, placement: i + 1 }));
  const withS = { ...inputs, contestants: [...contestants, ...fake], cfg: { ...cfg, finales: { 99: "2027-10-01" } } };
  const a = buildTail(g, inputs), b = buildTail(g, withS);
  const start = { classic: Date.UTC(2026, 6, 9), recall: Date.UTC(2026, 6, 9), sandwich: Date.UTC(2026, 6, 10) }[g];
  const d = (Date.UTC(2027, 9, 8) - start) / 864e5 - history[g].length;
  assert.deepEqual(b.slice(0, d), a.slice(0, d), `${g}: days before the embargo ended changed`);
  const n = b.filter(id => id.startsWith("FAKE_")).length;
  assert(n > 0, `${g}: new season never appeared`);
  console.log(`${g}: season 99 (16 players) appears ${n} times in the last ${b.length - d} days, nothing before day ${d} moved`);
}
console.log("all checks passed");
