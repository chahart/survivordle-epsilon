// Builds one calendar year of daily answers for Classic, Recall and Sandwich.
// Usage: node genYearSchedule.mjs <classic|recall|sandwich|all> <year> [--force]
// Writes src/shared/yearSchedules.json. Rules:
//  - 2026 is frozen in the *History/sandwichSchedule json files and never touched.
//  - A year can't reuse any answer from the year before it.
//  - Seasons after scheduleConfig.baselineSeason wait for finale + embargoDays,
//    then take their fair share of the remaining days (swapped into random slots).
//  - Re-running never changes today or earlier (guard below; --force overrides).
import fs from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

const DAY = 864e5;
const FROZEN_YEAR = 2026;
const SEEDS = { classic: 20260223, recall: 20260514, sandwich: 20260623 };
const SANDWICH_EXCLUDED = new Set([22, 23, 27, 38, 40]); // season 7 is allowed from 2027
const here = p => fileURLToPath(new URL(p, import.meta.url));
const read = p => JSON.parse(fs.readFileSync(here(p), "utf8"));
const OUT = "./src/shared/yearSchedules.json";

export const loadInputs = () => ({
  contestants: read("./public/contestants.json"),
  cfg: read("./scheduleConfig.json"),
  history: {
    classic: read("./src/shared/puzzleHistory.json"),
    recall: read("./src/shared/recallHistory.json"),
    sandwich: read("./src/shared/sandwichSchedule.json").puzzles,
  },
  schedules: fs.existsSync(here(OUT)) ? read(OUT) : { classic: {}, recall: {}, sandwich: {} },
});

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(arr, seed) {
  const a = [...arr], rand = mulberry32(seed);
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const norm = s => (s || "").toLowerCase().trim();
const pairKey = c => `${norm(c.placedBefore)}|${norm(c.placedAfter)}`;

export function poolFor(game, contestants) {
  if (game !== "sandwich") return contestants;
  const counts = {};
  for (const c of contestants) if (c.placedBefore && c.placedAfter) counts[pairKey(c)] = (counts[pairKey(c)] || 0) + 1;
  return contestants.filter(c =>
    c.placedBefore && c.placedAfter && counts[pairKey(c)] === 1 && !SANDWICH_EXCLUDED.has(c.season));
}

// 0-based day of `year` from which this castaway may be an answer (Infinity = not yet)
function eligibleDay(c, year, cfg) {
  if (c.season <= cfg.baselineSeason) return 0;
  const finale = cfg.finales[c.season];
  if (!finale) return Infinity;
  return Math.max(0, (Date.parse(finale) + cfg.embargoDays * DAY - Date.UTC(year, 0, 1)) / DAY);
}

export function buildYear(game, year, { contestants, cfg, history, schedules }) {
  const N = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / DAY;
  const prev = year - 1 === FROZEN_YEAR ? history[game] : schedules[game][year - 1];
  if (!prev) throw new Error(`${game}: need ${year - 1} before ${year}`);
  const locked = new Set(prev);
  const pool = poolFor(game, contestants).filter(c => !locked.has(c.id));
  const day = c => eligibleDay(c, year, cfg);

  const base = shuffle(pool.filter(c => day(c) === 0).map(c => c.id), SEEDS[game] + year);
  if (base.length < N) throw new Error(`${game} ${year}: only ${base.length} eligible answers for ${N} days`);
  const out = base.slice(0, N);

  // Seasons that unlock mid-year: each takes (remaining days x its share of the pool) slots.
  let P = base.length;
  const seasons = [...new Set(pool.filter(c => day(c) > 0 && day(c) < N).map(c => c.season))]
    .sort((a, b) => day(pool.find(c => c.season === a)) - day(pool.find(c => c.season === b)));
  for (const s of seasons) {
    const S = pool.filter(c => c.season === s).map(c => c.id);
    const d = day(pool.find(c => c.season === s));
    P += S.length;
    const m = Math.min(S.length, Math.round((N - d) * S.length / P));
    const people = shuffle(S, SEEDS[game] + year * 100 + s);
    const slots = shuffle(Array.from({ length: N - d }, (_, i) => d + i), SEEDS[game] + year * 1000 + s);
    for (let i = 0; i < m; i++) out[slots[i]] = people[i];
  }
  return out;
}

function main() {
  const [gameArg, yearArg, ...flags] = process.argv.slice(2);
  const year = Number(yearArg);
  const games = gameArg === "all" ? Object.keys(SEEDS) : [gameArg];
  if (!games.every(g => SEEDS[g]) || !year) throw new Error("usage: node genYearSchedule.mjs <classic|recall|sandwich|all> <year> [--force]");
  const inputs = loadInputs();
  const etToday = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" }).split("-").map(Number);
  const frozenThrough = (Date.UTC(etToday[0], etToday[1] - 1, etToday[2]) - Date.UTC(year, 0, 1)) / DAY + 1; // today + tomorrow

  for (const g of games) {
    const next = buildYear(g, year, inputs);
    const old = inputs.schedules[g][year];
    if (old && !flags.includes("--force")) {
      for (let i = 0; i <= Math.min(frozenThrough, old.length - 1); i++) {
        if (old[i] !== next[i]) throw new Error(`${g} ${year}: day ${i} (today/past) would change; fix the input or pass --force`);
      }
    }
    inputs.schedules[g][year] = next;
    console.log(`${g} ${year}: ${next.length} days written${old ? ` (${next.filter((x, i) => x !== old[i]).length} changed)` : ""}`);
  }
  fs.writeFileSync(here(OUT), JSON.stringify(inputs.schedules, null, 1));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
