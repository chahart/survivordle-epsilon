// Pre-generates Rank's daily matchups (Today's Matchup) into a static, hand-editable file.
// Usage: node rankSchedule.mjs [days]      (default 365: run it each Jan 1 with the other modes)
//
// Writes src/shared/rankSchedule.json:
//   { startDate, matchups: [{ date, num, kind, a, b, aName, bName }] }
//   kind: "returnees" | "seasons" | "winners" (rotates daily, same order as the site)
//   a / b: item ids (seasons "S20", winners and returnees their contestant / castaway id)
//   aName / bName: for reading only; the site ignores them.
//
// The file is the source of truth. Existing days are never changed (edit them by hand
// if you like: swap a/b ids, or even the kind), new days are only appended after the
// last one, so adding a season to contestants.json never reshuffles past matchups.
// If a day is missing or names an id that no longer exists, the site falls back to
// its generated matchup for that day.
//
// Rules for generated days: the newest season in the data is left out (it may be
// airing), nobody appears twice within 8 matchups of their kind, and no pair repeats.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  RANK_DAILY_START, dailyNumber, dailyKind, dailyPool, etToday, winnersOf, seasonItems, returneesOf,
} from "./src/shared/rank.js";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const CONTESTANTS_PATH = path.join(DIR, "public", "contestants.json");
const OUT_PATH = path.join(DIR, "src", "shared", "rankSchedule.json");
const DAYS = Number(process.argv[2]) || 365;
const RECENT = 8; // matchups of the same kind before an item can come back

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const shuffled = (arr, rand) => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};
const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
const pairKey = (x, y) => [x, y].sort().join("|");

const contestants = JSON.parse(fs.readFileSync(CONTESTANTS_PATH, "utf8"));
const lists = { winners: winnersOf(contestants), seasons: seasonItems(contestants), returnees: returneesOf(contestants) };
const byId = new Map(Object.values(lists).flat().map(w => [w.id, w]));

const existing = fs.existsSync(OUT_PATH) ? JSON.parse(fs.readFileSync(OUT_PATH, "utf8")) : null;
if (existing && existing.startDate !== RANK_DAILY_START) {
  console.error(`startDate in the file (${existing.startDate}) doesn't match RANK_DAILY_START (${RANK_DAILY_START}) in src/shared/rank.js. Fix one of them first.`);
  process.exit(1);
}
const matchups = existing ? existing.matchups : [];

// Flag hand edits that point at ids the data no longer has (the site will fall back for those days).
for (const m of matchups) {
  for (const id of [m.a, m.b]) if (!byId.has(id)) console.warn(`${m.date}: unknown id "${id}" (that day will use the generated matchup)`);
}

const recentOf = kind => matchups.filter(m => m.kind === kind).slice(-RECENT).flatMap(m => [m.a, m.b]);
const usedPairs = new Set(matchups.map(m => pairKey(m.a, m.b)));

const today = etToday();
const first = matchups.length ? addDays(matchups.at(-1).date, 1) : RANK_DAILY_START;
const last = addDays(today > RANK_DAILY_START ? today : RANK_DAILY_START, DAYS - 1);

// A finished season that has not been scheduled yet goes first, so new data shows up right away.
const topSeason = lists.seasons.at(-1);
const featured = topSeason.winner ? topSeason.season : null;
let added = 0;
for (let day = first; day <= last; day = addDays(day, 1)) {
  const num = dailyNumber(day);
  const kind = dailyKind(num);
  const pool = dailyPool(kind, lists);
  const rand = mulberry32(Math.imul(num, 0x9e3779b1));
  const recent = new Set(recentOf(kind));
  const fresh = pool.filter(w => !recent.has(w.id));
  let order = shuffled(fresh.length >= 2 ? fresh : pool, rand);
  const feat = featured && order.find(w => w.season === featured);
  if (feat && !matchups.some(m => m.kind === kind && [m.a, m.b].includes(feat.id))) order = [feat, ...order.filter(w => w !== feat)];
  let pick = null;
  for (let i = 0; i < order.length && !pick; i++) {
    for (let j = i + 1; j < order.length; j++) {
      if (!usedPairs.has(pairKey(order[i].id, order[j].id))) { pick = [order[i], order[j]]; break; }
    }
  }
  if (!pick) pick = [order[0], order[1]]; // every pair used: allow a repeat
  const [a, b] = pick;
  usedPairs.add(pairKey(a.id, b.id));
  matchups.push({ date: day, num, kind, a: a.id, b: b.id, aName: a.name, bName: b.name });
  added++;
}

fs.writeFileSync(OUT_PATH, JSON.stringify({ startDate: RANK_DAILY_START, matchups }, null, 2) + "\n");
console.log(`rankSchedule.json: ${matchups.length} days (${added} added), ${matchups[0]?.date} to ${matchups.at(-1)?.date}`);
