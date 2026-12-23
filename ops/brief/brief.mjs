// Weekly brief email. See README.md in this folder.
//   node ops/brief/brief.mjs --dry-run            build out/preview.html, send and save nothing
//   node ops/brief/brief.mjs --week 2026-12-14    report a past week (game counts only are historical)
// Never print numbers here: GitHub Actions logs for this repo are public.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { fetchRankRaw, fetchRankDaily } from "../../src/shared/rankApi.js";
import { consensusRows, seasonItems, winnersOf, returneesOf, matchupFor, barColors, RANK_DAILY_START } from "../../src/shared/rank.js";
import { addDays, lastMonday, mean, unusual, trimHistory, trends } from "./stats.mjs";
import { playsChart, matchupChart, barChart } from "./charts.mjs";

// Add dates as they are announced. `to: null` = still airing.
const AIRING = [{ name: "Survivor 52", from: "2027-02-24", to: null }];

const at = p => fileURLToPath(new URL(p, import.meta.url));
const json = p => JSON.parse(readFileSync(at(p), "utf8"));
if (existsSync(at("../../.env"))) process.loadEnvFile(at("../../.env"));
const dry = process.argv.includes("--dry-run");
const weekArg = process.argv[process.argv.indexOf("--week") + 1];
const past = process.argv.includes("--week");
const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Chicago" });
const start = past ? weekArg : lastMonday(today);
const end = addDays(start, 6);
const out = at("out/");
mkdirSync(out, { recursive: true });

const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const num = v => (v == null ? "unavailable" : Math.round(v).toLocaleString("en-US"));
const shortDay = d => new Date(`${d}T12:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const problems = [];

// ---- game totals from Supabase ----
const KEY = readFileSync(at("../../src/shared/supabase.js"), "utf8").match(/eyJ[\w.-]+/)[0]; // the site's public key
async function rpc(name, body) {
  const res = await fetch(`https://ctznxbrgcijyjtnfesfp.supabase.co/rest/v1/rpc/${name}`, {
    method: "POST", headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${name} ${res.status} ${await res.text()}`);
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}
let db = null;
if (!process.env.BRIEF_KEY) problems.push("Game totals unavailable: BRIEF_KEY is not set yet.");
else {
  try { db = await rpc("weekly_brief", { p_key: process.env.BRIEF_KEY, p_from: addDays(start, -56), p_to: end }); }
  catch (e) { problems.push("Game totals unavailable: the database call failed."); console.error(e.message.slice(0, 300)); }
}

const flags = [];
const weeks = [...Array(9)].map((_, i) => addDays(start, (i - 8) * 7)); // 8 past weeks, then this one
const inWeek = (d, w) => d >= w && d <= addDays(w, 6);
const sum = (rows, k) => rows.reduce((s, r) => s + Number(r[k] || 0), 0);
let baselineWeeks = 0;

function metric(label, series, opts) {
  const now = series.at(-1), hist = trimHistory(series.slice(0, -1));
  baselineWeeks = Math.max(baselineWeeks, hist.length);
  const flag = unusual(now, hist, opts);
  if (flag) flags.push(`${label} is ${flag}: ${num(now)}${opts?.points ? "%" : ""}, past weeks ${num(Math.min(...hist))} to ${num(Math.max(...hist))}.`);
  return { now, prev: hist.at(-1) ?? null, avg4: mean(hist.slice(-4)) };
}
const change = (now, ref) => (now == null || !ref ? "-" : `${now >= ref ? "+" : ""}${Math.round(100 * (now - ref) / ref)}%`);

let gamesHtml = "<p>Unavailable.</p>", highlights = "", trendLine = "";
const images = [];
const chart = (name, fn) => {
  try { fn(out + name); images.push(name); return `<p><img src="cid:${name}" alt="${name.replace(".png", "")} chart" width="100%" style="max-width:540px"></p>`; }
  catch (e) { problems.push(`${name} could not be drawn.`); console.error(e.message.slice(0, 300)); return ""; }
};

let playsImg = "";
if (db) {
  const P = db.plays;
  const rows = (show, game) => P.filter(r => r.show === show && (!game || r.game === game));
  const weekly = (list, f) => weeks.map(w => f(list.filter(r => inWeek(r.d, w))));
  const count = l => sum(l, "plays");
  const kind = r => (/unlimited/.test(r.mode) ? "unlimited" : /archive/.test(r.mode) ? "archive" : r.mode === "custom" ? "custom" : "daily");
  let table = "";
  for (const show of ["Survivor", "Big Brother"]) {
    const total = metric(`${show} plays`, weekly(rows(show), count));
    trendLine += `<li><b>${show}</b>: ${num(total.now)} plays, ${change(total.now, total.prev)} vs last week, ${change(total.now, total.avg4)} vs 4-week average</li>`;
    for (const game of ["Classic", "Recall", "Sandwich", "Connections"]) {
      const list = rows(show, game);
      if (!list.length) continue;
      const m = metric(`${show} ${game} plays`, weekly(list, count));
      const rate = weekly(list, l => (count(l) ? (game === "Recall" ? sum(l, "score") / count(l) : 100 * sum(l, "wins") / count(l)) : null));
      const r = metric(`${show} ${game} ${game === "Recall" ? "average score" : "win rate"}`, rate, { points: true });
      const now = list.filter(x => inWeek(x.d, start));
      const split = ["daily", "unlimited", "archive", "custom"].map(k => [k, count(now.filter(x => kind(x) === k))]).filter(x => x[1])
        .map(([k, n]) => `${k} ${num(n)}`).join(", ");
      table += `<tr><td>${show === "Survivor" ? "S" : "BB"} ${game}</td><td align="right">${num(m.now)}</td><td align="right">${change(m.now, m.avg4)}</td>
<td align="right">${r.now == null ? "-" : num(r.now) + (game === "Recall" ? " pts" : "%")}</td></tr>
<tr><td colspan="4" style="color:#777;font-size:12px">${split || "no plays"}</td></tr>`;
    }
  }
  gamesHtml = `<table cellpadding="4" style="border-collapse:collapse;width:100%;max-width:540px"><tr><th align="left">Game</th><th align="right">Plays</th><th align="right">vs 4wk</th><th align="right">Win / score</th></tr>${table}</table>`;

  const c = db.liveConnections;
  if (c?.plays) highlights += `<li><b>Live Connections puzzle</b> (${shortDay(addDays(end, -4))} to ${shortDay(addDays(end, 1))}): ${num(c.plays)} plays, ${Math.round(100 * c.wins / c.plays)}% solved, ${(c.mistakes / c.plays).toFixed(1)} mistakes avg, ${Math.round(100 * c.hints / c.plays)}% used a hint</li>`;

  for (const show of ["Survivor", "Big Brother"]) {
    const d = db.daily.filter(r => r.show === show && r.plays >= 20).sort((a, b) => b.win_pct - a.win_pct);
    if (d.length < 2) continue;
    const line = r => `${esc(r.puzzle)} (${r.win_pct}% solved)`;
    const fg = db.firstGuess.find(r => r.show === show);
    highlights += `<li><b>${show}</b>: easiest ${line(d[0])}; hardest ${line(d.at(-1))}${fg ? `; top first guess ${esc(fg.first_guess)}` : ""}</li>`;
  }
  playsImg = chart("plays.png", path => playsChart(path, [...Array(14)].map((_, i) => {
    const d = addDays(end, i - 13);
    return { label: d.slice(5).replace("-", "/"), values: ["Survivor", "Big Brother"].map(s => count(P.filter(r => r.show === s && r.d === d))) };
  })));
}

// ---- Rank (Survivor) ----
const contestants = json("../../public/contestants.json");
const lists = { winners: winnersOf(contestants), seasons: seasonItems(contestants), returnees: returneesOf(contestants) };
let rankText = "", rankImgs = "", snapshot = null;

if (db) {
  const w = weeks.map(wk => db.rankWeeks.find(r => r.week === wk));
  const voters = metric("Rank poll voters", w.map(r => (r ? Number(r.voters) : 0)));
  const now = w.at(-1);
  const rankPast = trimHistory(w.slice(0, -1).map(r => (r ? Number(r.voters) : 0))).length;
  if (rankPast < 8) rankText += `<li>Rank baseline is weak: only ${rankPast} earlier weeks.</li>`;
  rankText += `<li>${num(voters.now)} poll voters (${change(voters.now, voters.prev)} vs last week)${now ? `, ${(now.votes / now.voters).toFixed(1)} votes each, ${num(now.repeat_voters)} voted more than once` : ""}</li>`;
  rankText += `<li>Boards saved or updated: ${db.boards.map(b => `${b.kind} ${num(b.n)}`).join(", ") || "none"}</li>`;
}

const schedule = new Map(json("../../src/shared/rankSchedule.json").matchups.map(m => [m.date, m]));
const matchups = [];
for (let i = 0; i < 7; i++) {
  const day = addDays(start, i);
  if (day < RANK_DAILY_START) continue;
  const m = matchupFor(day, lists, schedule.get(day));
  const votes = await fetchRankDaily(day);
  if (!m || !votes) { problems.push(`Matchup for ${day} unavailable.`); continue; }
  const side = x => ({ name: x.name, colors: barColors(x), votes: votes.get(x.season) || 0 });
  matchups.push({ day: shortDay(day), a: side(m.a), b: side(m.b) });
}
if (matchups.length) rankImgs += chart("matchups.png", p => matchupChart(p, matchups));

const boards = {};
for (const kind of ["seasons", "winners"]) {
  const raw = await fetchRankRaw(kind);
  if (!raw?.board.length) { problems.push(`${kind} consensus unavailable.`); continue; }
  const rows = consensusRows(raw.pairs, raw.board);
  boards[kind] = { total: raw.total, order: rows.map(r => r.season) };
}
const byKey = kind => new Map(lists[kind].map(x => [x.season, x]));
const label = (kind, s) => `${byKey(kind).get(s)?.name ?? "Season"}${kind === "winners" ? ` (S${s})` : ""}`;

if (boards.seasons && boards.winners) {
  snapshot = { seasons: boards.seasons.order, winners: boards.winners.order };
  for (const kind of ["seasons", "winners"]) {
    rankText += `<li>Top 5 ${kind}: ${boards[kind].order.slice(0, 5).map(s => esc(label(kind, s))).join(", ")} <span style="color:#777">(${num(boards[kind].total)} rankings)</span></li>`;
  }

  const prev = db?.previous?.data;
  if (prev && !past) {
    const moves = ["seasons", "winners"].flatMap(kind => boards[kind].order.map((s, i) => {
      const was = prev[kind]?.indexOf(s) ?? -1;
      return was < 0 ? null : { label: label(kind, s), value: was - i, note: `#${was + 1} → #${i + 1}`, colors: barColors(byKey(kind).get(s)) };
    })).filter(m => m?.value).sort((a, b) => Math.abs(b.value) - Math.abs(a.value)).slice(0, 8).sort((a, b) => b.value - a.value);
    if (moves.length) rankImgs += chart("movers.png", p => barChart(p, "RISERS AND FALLERS", `Fan ranking since the week of ${shortDay(db.previous.week)}`, moves, { diverge: true }));
    else rankText += "<li>No ranking positions changed since the last brief.</li>";
  } else rankText += "<li>Risers and fallers start once there is an earlier saved week.</li>";

  // Trends between season/winner traits and fan rank.
  const bySeason = new Map();
  for (const c of contestants) bySeason.set(c.season, [...(bySeason.get(c.season) || []), c]);
  const median = f => [...bySeason.values()].map(f).sort((a, b) => a - b)[bySeason.size >> 1];
  const age = cast => mean(cast.map(c => c.age));
  const women = cast => cast.filter(c => c.gender === "Female").length / cast.length;
  const returning = cast => cast.filter(c => c.returnee).length / cast.length;
  const mid = { age: median(age), size: median(c => c.length), women: median(women) };
  const split = (v, m, hi, lo) => (v > m ? hi : lo);
  const winnerOf = s => bySeason.get(s).find(c => c.placement === 1);
  const winAge = lists.winners.map(c => c.age).sort((a, b) => a - b)[lists.winners.length >> 1];
  const traits = {
    seasons: s => {
      const cast = bySeason.get(s), win = winnerOf(s);
      return {
        "average cast age": split(age(cast), mid.age, "Older casts", "Younger casts"),
        "cast size": split(cast.length, mid.size, "Big casts", "Smaller casts"),
        "share of women": split(women(cast), mid.women, "More women", "Fewer women"),
        "returning players": returning(cast) > 0.5 ? "Mostly returnees" : returning(cast) > 0 ? "A few returnees" : "All newcomers",
        "the winner's gender": win && `${win.gender} winner`,
      };
    },
    winners: s => {
      const win = winnerOf(s);
      return {
        "gender": win.gender,
        "age": split(win.age, winAge, "Older winners", "Younger winners"),
        "experience": win.returnee ? "Returning players" : "First-timers",
        "tribe color": win.tribe_color,
      };
    },
  };
  const found = Object.entries(traits).flatMap(([kind, f]) =>
    trends(boards[kind].order.map((s, i) => ({ rank: i + 1, traits: f(s) })), kind)).sort((a, b) => b.gap - a.gap);

  // How far each winner's fan rank sits from their season's.
  const sRank = new Map(boards.seasons.order.map((s, i) => [s, i + 1]));
  const gaps = boards.winners.order.map((s, i) => ({ s, w: i + 1, season: sRank.get(s) })).filter(g => g.season)
    .sort((a, b) => Math.abs(b.season - b.w) - Math.abs(a.season - a.w)).slice(0, 8);

  const top = found.slice(0, 3);
  const pick = Math.floor(Date.parse(start) / (7 * 864e5)) % (top.length + 1); // one chart a week, rotating
  if (pick < top.length) {
    const t = top[pick];
    rankImgs += chart("trend.png", p => barChart(p, `${t.subject.toUpperCase()} BY ${t.name.toUpperCase()}`,
      "Average fan rank, shorter bar = liked more", t.rows.map(r => ({ label: r.label, value: r.avg, note: `avg #${r.avg.toFixed(0)} · n=${r.n}` }))));
  } else {
    rankImgs += chart("trend.png", p => barChart(p, "WINNER VS SEASON", "Green: winner ranks higher than their season",
      gaps.map(g => ({ label: label("winners", g.s), value: g.season - g.w, note: `#${g.w} / season #${g.season}`, colors: barColors(byKey("winners").get(g.s)) })), { diverge: true }));
  }
  rankText += `<li>Biggest trends (a pattern, not a cause): ${top.map(t => `${t.subject}, ${esc(t.name)}: ${esc(t.rows[0].label)} avg #${t.rows[0].avg.toFixed(0)} vs ${esc(t.rows.at(-1).label)} #${t.rows.at(-1).avg.toFixed(0)}`).join("; ")}</li>`;
}

// ---- to-do and verdict ----
const todo = [];
// The puzzle dated tomorrow or later is the next one out (same file the site reads).
const dates = json("../../src/shared/connectionsSchedule.json").puzzles.map(p => p.date).sort();
const queued = dates.some(d => d > today && d <= addDays(today, 7));
todo.push(queued ? `Connections: the next puzzle is queued. Scheduled through ${shortDay(dates.at(-1))}.`
  : `Connections: NO puzzle queued for this week. Last scheduled: ${shortDay(dates.at(-1))}.`);
const runway = spawnSync(process.execPath, [at("../../checkScheduleRunway.mjs")], { encoding: "utf8" });
const tight = [...runway.stdout.matchAll(/^(.+?): scheduled through .*\((-?\d+) days left\)/gm)].sort((a, b) => a[2] - b[2])[0];
if (!tight) todo.push("Schedule runway: unavailable.");
else todo.push(`Schedule runway: ${runway.status ? "LOW, " : ""}shortest is ${tight[1]} with ${tight[2]} days.`);
todo.push(db ? `Community puzzles waiting for review: ${db.pendingPuzzles}.` : "Community puzzles: unavailable.");
if (flags.length) todo.push("Check the flagged numbers below; try one game on that mode to confirm it still logs.");

const airing = AIRING.filter(s => s.from <= end && (!s.to || s.to >= start)).map(s => s.name);
const verdict = !db ? "partial report" : flags.length || runway.status || !queued ? "look at this" : "normal week";
const subject = `Survivordle week of ${shortDay(start)}: ${verdict}`;
const notes = [
  ...flags,
  ...(flags.length && airing.length ? [`Likely cause (a guess): ${airing.join(", ")} airing.`] : []),
  ...(db && baselineWeeks < 8 ? [`Baseline is weak: only ${baselineWeeks} earlier weeks of data.`] : []),
  ...problems,
];
const ul = items => `<ul>${items.map(i => `<li>${i}</li>`).join("")}</ul>`;
const body = `<div style="font-family:Arial,sans-serif;font-size:14px;max-width:560px">
<h2>${verdict[0].toUpperCase() + verdict.slice(1)}</h2>
<p>${shortDay(start)} to ${shortDay(end)} · ${airing.length ? `${airing.join(", ")} airing` : "no season airing"}</p>
${ul(todo.map(esc))}${notes.length ? `<h3>Unusual and missing</h3>${ul(notes.map(esc))}` : ""}
<h3>Trend</h3>${trendLine ? `<ul>${trendLine}</ul>` : "<p>Unavailable.</p>"}${playsImg}
<h3>Games</h3>${gamesHtml}${highlights ? `<ul>${highlights}</ul>` : ""}
<h3>Rank</h3><ul>${rankText}</ul>${rankImgs}
</div>`;

writeFileSync(out + "preview.html", `<!doctype html><meta charset="utf-8"><title>${esc(subject)}</title>${body.replaceAll("cid:", "")}`);

if (dry || !process.env.RESEND_API_KEY || !process.env.BRIEF_TO) {
  console.log(`Not sent (${dry ? "dry run" : "RESEND_API_KEY or BRIEF_TO missing"}). Preview: ${out}preview.html`);
  if (!dry && process.env.CI) process.exit(1); // a scheduled run that sends nothing must alert
} else {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Survivordle brief <onboarding@resend.dev>", to: process.env.BRIEF_TO, subject, html: body,
      attachments: images.map(f => ({ filename: f, content: readFileSync(out + f).toString("base64"), content_id: f })),
    }),
  });
  // Resend's message can quote your address, so it stays out of the public Actions log.
  if (!res.ok) throw new Error(`Resend ${res.status}${process.env.CI ? "" : ` ${await res.text()}`}`);
  console.log("Sent.");
  if (db && snapshot && !past) await rpc("brief_save", { p_key: process.env.BRIEF_KEY, p_week: start, p_data: snapshot });
  if (!db) process.exit(1); // sent, but mark the run failed so GitHub emails about it
}
