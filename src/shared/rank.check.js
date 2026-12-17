// Self-check for the consensus math and the daily schedule. Run: node src/shared/rank.check.js
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TIER_COLORS, inkOn, isSTier, defaultTiers } from "./rankTiers.js";
import { setShow, rp, show, otherShowPath } from "./rankShow.js";
import { winnersOf, RANK_DAILY_START, DAILY_KINDS, dailyKind, dailyNumber, matchupFor, estimatePicks, pickProgress, newSession, replay, choose, playersOf, expandSession, currentRanking } from "./rank.js";
import { presetsFor, resolvePool, randomPool, MIN_POOL } from "./rankPresets.js";
import { bradleyTerry, consensusRows, compareToConsensus, dailyMatchup, streakOf, withoutRanking, templateItems, seasonItems, returneesOf, bbLists, bbCast, barColors } from "./rank.js";

// Pairs from rankings: every item beats everything below it.
const pairsOf = rankings => rankings.flatMap(r => r.flatMap((hi, i) => r.slice(i + 1).map(lo => ({ hi, lo, n: 1 }))));

// 1 is above 2 above 3 in every ranking, so 1 wins.
const bt = bradleyTerry(pairsOf([[1, 2, 3], [1, 3, 2], [2, 1, 3]]));
assert.ok(bt.get(1) > bt.get(2) && bt.get(2) > bt.get(3));

// Partial-ranking bias: a casual fan ranks only 3 and 4 (4 last). Everyone else has
// 4 near the top. Position averaging would sink 4; head-to-head keeps it above 5.
const many = Array.from({ length: 6 }, () => [1, 4, 2, 5, 3]);
const bt2 = bradleyTerry(pairsOf([...many, [3, 4]]));
assert.ok(bt2.get(4) > bt2.get(5));

// One voter can't top the board: below 5 votes nothing shows.
assert.equal(consensusRows(pairsOf([[9, 8]]), [{ season: 9, votes: 1 }, { season: 8, votes: 1 }]).length, 0);
const rows = consensusRows(pairsOf(many), [1, 2, 3, 4, 5].map(season => ({ season, votes: 6 })));
assert.deepEqual(rows.map(r => r.season), [1, 4, 2, 5, 3]);

// Agreement: identical = 100, reversed = 0; hot/cold takes point the right way.
assert.equal(compareToConsensus([1, 2, 3, 4, 5], [1, 2, 3, 4, 5]).agreement, 100);
assert.equal(compareToConsensus([5, 4, 3, 2, 1], [1, 2, 3, 4, 5]).agreement, 0);
const c = compareToConsensus([5, 1, 2, 3, 4], [1, 2, 3, 4, 5]);
assert.equal(c.hot.season, 5);
assert.equal(c.hot.mine, 1);
assert.equal(c.hot.tribe, 5);
assert.equal(compareToConsensus([1, 2], [1, 2]), null);

// Daily: same day, same pair; two different items; consecutive days differ.
const items = n => Array.from({ length: n }, (_, i) => ({ id: `S${i + 1}`, season: i + 1 }));
const lists = { seasons: items(50), winners: items(50), returnees: items(50).map(r => ({ ...r, seasons: [r.season, r.season + 1] })) };
const d1 = dailyMatchup("2026-12-01", lists);
assert.deepEqual(dailyMatchup("2026-12-01", lists), d1);
assert.notEqual(d1.a.id, d1.b.id);
let prev = null;
for (let i = 0; i < 60; i++) {
  const m = dailyMatchup(new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10), lists);
  assert.notEqual(m.a.id, m.b.id);
  if (prev) assert.notEqual(`${m.kind}${m.a.id}${m.b.id}`, prev);
  // A newest season with no winner yet (still airing) never appears: not as a season/winner, not a returnee in it.
  const top = lists.seasons.at(-1);
  if (!top.winner) for (const w of [m.a, m.b]) assert.ok(m.kind === "returnees" ? !w.seasons.includes(top.season) : w.season !== top.season);
  prev = `${m.kind}${m.a.id}${m.b.id}`;
}

// All three kinds come up.
assert.deepEqual(new Set([1, 2, 3].map(n => dailyMatchup(new Date(Date.parse(RANK_DAILY_START) + (n - 1) * 864e5).toISOString().slice(0, 10), lists).kind)), new Set(["seasons", "winners", "returnees"]));
// Days before launch (negative numbers) still get a kind.
assert.ok(DAILY_KINDS.includes(dailyKind(-7)));

// Schedule: a valid entry wins; a missing day, a stale date or an unknown id falls back.
const entry = { date: "2027-02-01", kind: "seasons", a: "S20", b: "S16" };
const fromFile = matchupFor("2027-02-01", lists, entry);
assert.deepEqual([fromFile.kind, fromFile.a.id, fromFile.b.id, fromFile.num], ["seasons", "S20", "S16", dailyNumber("2027-02-01")]);
assert.deepEqual(matchupFor("2027-02-01", lists, undefined), dailyMatchup("2027-02-01", lists));
assert.deepEqual(matchupFor("2027-02-02", lists, entry), dailyMatchup("2027-02-02", lists));
assert.deepEqual(matchupFor("2027-02-01", lists, { ...entry, b: "S999" }), dailyMatchup("2027-02-01", lists));

// The shipped schedule: starts at launch, one entry per day, no gaps.
const shipped = JSON.parse(readFileSync(new URL("./rankSchedule.json", import.meta.url), "utf8"));
assert.equal(shipped.startDate, RANK_DAILY_START);
// (num 0 is the pinned preview day before launch; it's not part of the count)
shipped.matchups.filter(m => m.num >= 1).forEach((m, i) => {
  assert.equal(m.num, i + 1);
  assert.equal(dailyNumber(m.date), i + 1);
  assert.ok(DAILY_KINDS.includes(m.kind)); // hand edits may break the rotation (day 1 is a pinned returnees matchup)
  assert.notEqual(m.a, m.b);
});

// Pick estimates track the engine's measured averages (within ~5%).
for (const [n, avg] of [[11, 26.2], [20, 62.8], [50, 219.2]]) assert.ok(Math.abs(estimatePicks(n) - avg) / avg < 0.05, `estimatePicks(${n})`);
assert.equal(estimatePicks(1), 0);

// Streak: counts back from today, or from yesterday if today isn't voted yet.
assert.equal(streakOf({ 3: 1, 4: 1, 5: 1 }, 5), 3);
assert.equal(streakOf({ 3: 1, 4: 1 }, 5), 2);
assert.equal(streakOf({ 2: 1, 4: 1, 5: 1 }, 5), 2);
assert.equal(streakOf({}, 5), 0);

// Removing your own ranking takes back exactly what it added.
const others = pairsOf([[1, 2, 3]]);
const board = [1, 2, 3].map(season => ({ season, votes: 1 }));
const [p2, b2] = withoutRanking([...others, ...pairsOf([[3, 2, 1]])], board.map(r => ({ ...r, votes: 2 })), [3, 2, 1]);
assert.deepEqual(p2, others);
assert.deepEqual(b2, board);

// Every id in the curated tier templates exists in the real data (catches typos).
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));
const real = read("../../public/contestants.json");
for (const t of read("./tierTemplates.json")) {
  assert.match(t.slug, /^[a-z0-9-]{1,40}$/, `bad slug ${t.slug}`); // must match rank_tier_lists.sql
  assert.equal(templateItems(t, real, seasonItems(real)).length, t.items.length, `unknown id in template ${t.slug}`);
}

// Returnees board: 2+ seasons, never won, one item per person, unique consensus keys.
const ret = returneesOf(real);
const winnerIds = new Set(real.filter(c => c.placement === 1).map(c => c.castaway_id));
assert.ok(ret.length >= 10);
assert.ok(ret.every(w => !winnerIds.has(w.id) && real.filter(c => c.castaway_id === w.id).length >= 2));
assert.equal(new Set(ret.map(w => w.season)).size, ret.length);

// Every default tier gets the same dark letter (the green B used to flip to white).
for (const c of TIER_COLORS) assert.equal(inkOn(c), "#1a1a1a", `ink on ${c}`);
assert.equal(inkOn("#101040"), "#ffffff"); // very dark custom colors still get white

// Big Brother: one winner per season, unique keys on every board, returnees never won.
const bbReal = read("../../public/bb_contestants.json");
const bbl = bbLists(bbReal);
const nSeasons = new Set(bbReal.map(c => c.season)).size;
assert.equal(bbl.seasons.length, nSeasons);
assert.equal(bbl.winners.length, nSeasons);
const bbWinnerIds = new Set(bbReal.filter(c => c.placement === 1).map(c => c.houseguest_id));
assert.ok(bbl.returnees.length >= 10 && bbl.returnees.every(w => !bbWinnerIds.has(w.id)));
for (const board of [bbl.winners, bbl.seasons, bbl.returnees]) assert.equal(new Set(board.map(w => w.season)).size, board.length);
for (let n = 1; n <= nSeasons; n++) {
  const cast = bbCast(bbReal, n);
  assert.ok(cast.length >= 8 && new Set(cast.map(w => w.season)).size === cast.length, `BB${n} cast keys`);
  assert.ok(cast.every(w => barColors(w)[0] !== "#888"), `BB${n} finish colors`);
}
assert.ok(bbl.seasons.every(s => barColors(s)[0] !== "#888"));

// Show switch: routes and the flame tier follow the show.
setShow("bb");
assert.equal(rp("/winners"), "/bb/rank/winners");
assert.equal(show().db, "bb_");
assert.ok(isSTier({ name: "B" }) && !isSTier({ name: "S" }));
assert.equal(defaultTiers().find(t => t.name === "B").color, "#5aaedd"); // BB's B tier is BB blue
setShow("sv");
assert.equal(rp("/winners"), "/rank/winners");
assert.ok(isSTier({ name: "S" }) && !isSTier({ name: "B" }));
assert.equal(defaultTiers().find(t => t.name === "B").color, "#4aaa4a"); // Survivor unchanged

// Show switch keeps you on the same page when the other show has it.
assert.equal(otherShowPath("/"), "/bb");
assert.equal(otherShowPath("/bb"), "/");
assert.equal(otherShowPath("/recall/archive"), "/bb/recall/archive");
assert.equal(otherShowPath("/bb/rank/winners"), "/rank/winners");
assert.equal(otherShowPath("/connections/custom"), "/bb");
assert.equal(otherShowPath("/about"), "/bb");
assert.equal(otherShowPath("/rankings"), "/bb"); // prefix lookalike isn't a pair
// Before Big Brother Rank launches, /rank has no BB twin.
assert.equal(otherShowPath("/rank/seasons", false), "/bb");
assert.equal(otherShowPath("/recall", false), "/bb/recall");

// Pick progress: a fresh session's estimate is close to estimatePicks; it counts
// down as picks are made and ends exactly at the number of picks taken.
{
  const ids11 = Array.from({ length: 11 }, (_, i) => `x${i}`);
  let s = newSession(ids11, ids11, 7);
  const first = pickProgress(s);
  assert.equal(first.picks, 0);
  assert.ok(Math.abs(first.total - estimatePicks(11)) <= 4, `fresh estimate ${first.total}`);
  const truth = new Map(ids11.map((id, i) => [id, i]));
  for (let st = replay(s); !st.done; st = replay(s)) s = choose(s, truth.get(st.cur) < truth.get(st.other) ? "w" : "l");
  const end = pickProgress(s);
  assert.ok(end.done);
  assert.equal(end.total, end.picks);
}

// Expanding a finished mini-rank: the first answers still hold, the new items get
// placed, and the final order is right.
{
  const all = Array.from({ length: 12 }, (_, i) => `y${i}`);
  const truth = new Map(all.map((id, i) => [id, i]));
  const answer = s => { for (let st = replay(s); !st.done; st = replay(s)) s = choose(s, truth.get(st.cur) < truth.get(st.other) ? "w" : "l"); return s; };
  let s = answer(newSession(all, all.slice(0, 5), 3));
  assert.deepEqual(currentRanking(s), all.slice(0, 5));
  const before = s.choices.length;
  s = expandSession(s, all);
  assert.equal(replay(s).done, false);
  assert.ok(!s.excluded.length);
  s = answer(s);
  assert.deepEqual(currentRanking(s), all);
  assert.ok(s.choices.length > before);
  assert.equal(expandSession(s, all), s); // nothing new: unchanged
}

// Presets: newest first, "all" last, every other preset counts (>= MIN_POOL).
{
  const contestants = JSON.parse(readFileSync(new URL("../../public/contestants.json", import.meta.url), "utf8"));
  const seasons = seasonItems(contestants);
  const sp = presetsFor("seasons", seasons);
  assert.equal(sp[0].key, "41-now");
  assert.equal(sp.at(-1).key, "all");
  assert.equal(sp.at(-1).ids.length, seasons.length);
  for (const p of sp.slice(0, -1)) assert.ok(p.ids.length >= MIN_POOL, p.key);
  const rp2 = presetsFor("returnees", returneesOf(contestants));
  assert.ok(rp2.some(p => p.key === "3x"));
  for (const p of rp2.slice(0, -1)) assert.ok(p.ids.length >= MIN_POOL, p.key);
  // Random 10 sits just before "all" for seasons, winners and returnees (not casts), and survives a reload.
  for (const p of [sp, presetsFor("winners", winnersOf(contestants)), rp2]) assert.equal(p.at(-2).key, "random");
  const r1 = randomPool(seasons);
  assert.equal(r1.length, 10);
  assert.equal(new Set(r1).size, 10);
  assert.ok(r1.every(id => seasons.some(s => s.id === id)));
  assert.deepEqual(resolvePool({ preset: "random", ids: r1 }, sp, seasons), { preset: "random", ids: r1 });
  assert.ok(!presetsFor("s50", playersOf(contestants, 50)).some(p => p.key === "random"));
  // Season 1's jury is only 9, so no jury preset; season 50's (14) gets one.
  assert.deepEqual(presetsFor("s1", playersOf(contestants, 1)).map(p => p.key), ["all"]);
  assert.deepEqual(presetsFor("s50", playersOf(contestants, 50)).map(p => p.key), ["all", "jury"]);
  // Saved choices: a stale preset falls back to the default; custom drops unknown ids.
  assert.equal(resolvePool({ preset: "gone" }, sp, seasons).preset, "41-now");
  assert.deepEqual(resolvePool({ preset: "custom", ids: ["S1", "S999"] }, sp, seasons), { preset: "custom", ids: ["S1"] });
  assert.equal(resolvePool(null, sp, seasons).ids.length, sp[0].ids.length);
}

console.log("rank checks passed");

// SEO: every Rank page has its own title and description, with no em or en dashes, and a canonical on survivordle.com.
{
  const { getRankSEO, rankBreadcrumbs } = await import("./rankSEO.js");
  const paths = ["/rank", "/rank/today", "/rank/consensus", "/rank/consensus/casts", "/rank/consensus/s47", "/rank/seasons", "/rank/winners", "/rank/returnees", "/rank/tiers", "/rank/t/some-list", "/rank/nonsense"];
  const seen = new Map();
  for (const p of paths) {
    const s = getRankSEO(p);
    assert.ok(!/[\u2013\u2014]/.test(s.title + s.description), p);
    assert.ok(s.title.length <= 70 && s.description.length <= 170, `${p} length`);
    assert.ok(s.canonical.startsWith("https://survivordle.com/rank"), p);
    seen.set(s.canonical, s.title);
    assert.equal(rankBreadcrumbs(p).itemListElement[0].position, 1);
  }
  assert.equal(getRankSEO("/rank/nonsense").canonical, "https://survivordle.com/rank"); // unknown paths fall back to the Rank home
  assert.equal(new Set(seen.values()).size, seen.size); // no two pages share a title
  assert.equal(getRankSEO("/rank/consensus/").canonical, "https://survivordle.com/rank/consensus"); // trailing slash
}
