// Extends the Big Brother Classic/Recall/Sandwich schedules day by day.
// Usage: node genBBSchedule.mjs [--force]      Writes src/shared/bbSchedules.json
// Rules: history files are frozen and never touched; each day is a seeded random pick
// from everyone eligible who has not been the answer in the last cooldownDays days.
// A season after baselineSeason becomes eligible finale + embargoDays (bbScheduleConfig.json).
// Re-running never changes today or earlier (guard below; --force overrides).
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const DAY = 864e5;
const GAMES = {
  classic:  { seed: 20260709, start: Date.UTC(2026, 6, 9) },
  recall:   { seed: 20260710, start: Date.UTC(2026, 6, 9) },
  sandwich: { seed: 20260711, start: Date.UTC(2026, 6, 10) },
};
const here = p => fileURLToPath(new URL(p, import.meta.url));
const read = p => JSON.parse(fs.readFileSync(here(p), "utf8"));
const OUT = "./src/shared/bbSchedules.json";

export const loadInputs = () => ({
  contestants: read("./public/bb_contestants.json"),
  cfg: read("./bbScheduleConfig.json"),
  history: {
    classic: read("./src/shared/bbPuzzleHistory.json"),
    recall: read("./src/shared/bbRecallPuzzleHistory.json"),
    sandwich: read("./src/shared/bbSandwichSchedule.json").puzzles,
  },
  tails: fs.existsSync(here(OUT)) ? read(OUT) : {},
});

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const norm = s => (s || "").toLowerCase().trim();
const pairKey = c => `${norm(c.placedBefore)}|${norm(c.placedAfter)}`;

export function poolFor(game, contestants) {
  if (game !== "sandwich") return contestants;
  const counts = {};
  for (const c of contestants) if (c.placedBefore && c.placedAfter) counts[pairKey(c)] = (counts[pairKey(c)] || 0) + 1;
  return contestants.filter(c => c.placedBefore && c.placedAfter && counts[pairKey(c)] === 1);
}

// UTC ms from which this houseguest may be an answer
const eligibleFrom = (c, cfg) =>
  c.season <= cfg.baselineSeason ? -Infinity
    : cfg.finales[c.season] ? Date.parse(cfg.finales[c.season]) + cfg.embargoDays * DAY : Infinity;

// Returns the generated tail: puzzles after the frozen history, up to cfg.horizon.
export function buildTail(game, { contestants, cfg, history }) {
  const { seed, start } = GAMES[game];
  const pool = poolFor(game, contestants).sort((a, b) => (a.id < b.id ? -1 : 1));
  const seq = [...history[game]];
  const end = Date.parse(cfg.horizon);
  for (let i = seq.length; start + i * DAY <= end; i++) {
    const date = start + i * DAY;
    const recent = new Set(seq.slice(-cfg.cooldownDays));
    const eligible = pool.filter(c => eligibleFrom(c, cfg) <= date && !recent.has(c.id));
    if (!eligible.length) throw new Error(`${game}: nobody eligible on puzzle #${i + 1}`);
    const rand = mulberry32(seed + i);
    rand();
    seq.push(eligible[Math.floor(rand() * eligible.length)].id);
  }
  return seq.slice(history[game].length);
}

function main() {
  const inputs = loadInputs();
  const et = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }).split("-").map(Number);
  const todayUTC = Date.UTC(et[0], et[1] - 1, et[2]);
  const out = {};
  for (const g of Object.keys(GAMES)) {
    const next = buildTail(g, inputs), old = inputs.tails[g];
    const frozen = (todayUTC - GAMES[g].start) / DAY + 1 - inputs.history[g].length; // tail index of tomorrow
    if (old && !process.argv.includes("--force")) {
      for (let i = 0; i <= Math.min(frozen, old.length - 1); i++) {
        if (old[i] !== next[i]) throw new Error(`${g}: tail day ${i} (today/tomorrow or earlier) would change; fix the input or pass --force`);
      }
    }
    out[g] = next;
    console.log(`${g}: ${next.length} days generated${old ? ` (${next.filter((x, i) => x !== old[i]).length} changed)` : ""}`);
  }
  fs.writeFileSync(here(OUT), JSON.stringify(out, null, 1));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
