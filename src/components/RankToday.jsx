import { useEffect, useRef, useState } from "react";
import { etToday, streakOf, dailyKind, dailyPool, newSession, shuffledIds, isDone, estimatePicks } from "../shared/rank";
import { todaysMatchup, scheduleEntry } from "../shared/rankSchedule";
import { track } from "../shared/track";
import {
  getRankAnonId, loadDailyVotes, saveDailyVote, loadPredictions, savePrediction, loadRankSession, saveRankSession,
} from "../shared/rankStorage";
import { fetchRankDaily, fetchRankLeaderboard, voteRankDaily } from "../shared/rankApi";
import { msUntilMidnightET } from "../shared/gameLogic";
import { refreshAds } from "./RAMP";
import { Bar, KeepPlaying, Matchup } from "./RankParts";
import { barColors } from "../shared/rank";
import { show, rp, shareUrl } from "../shared/rankShow";

// Today's Matchup: one 1v1 a day, the same for everyone. Vote, then see how the
// community split. A daily reason to come back; each vote also feeds the consensus.
// Hooks after voting (all local, no accounts):
//   1. streak + last-7-days dots + "Tomorrow: Winners" teaser (a reason to return)
//   2. predict the crowd before the reveal, with a running "crowd reader" record
//   3. a 5-item mini-rank of today's subject that can grow into a full ranking

const QUESTION = {
  seasons: "Which season is better?",
  winners: "Who played the better winning game?",
  returnees: "Who's the better all-time player?",
};
const label = (kind, w) => (kind === "winners" ? `${w.name} (${show().short}${w.season})` : w.name);

// Ticks once a minute; reloads at midnight ET so a page left open gets the new matchup (same as the Daily).
function useMsLeft() {
  const [ms, setMs] = useState(msUntilMidnightET);
  useEffect(() => {
    const tick = setInterval(() => setMs(msUntilMidnightET()), 60000);
    const reload = setTimeout(() => window.location.reload(), msUntilMidnightET());
    return () => { clearInterval(tick); clearTimeout(reload); };
  }, []);
  return ms;
}

const KIND_WORD = { seasons: "Seasons", winners: "Winners", returnees: "Returnees" };
const addDay = day => new Date(Date.parse(day) + 864e5).toISOString().slice(0, 10);

// "Tomorrow: Winners · 6h 12m" (the subject only; the pair stays a surprise).
function Countdown({ day, num }) {
  const mins = Math.ceil(useMsLeft() / 60000);
  const next = scheduleEntry(addDay(day))?.kind || dailyKind(num + 1);
  return <div className="rk-note">Tomorrow: <b>{KIND_WORD[next]}</b> · in {Math.floor(mins / 60)}h {mins % 60}m</div>;
}

// Streak plus the last 7 days as dots (today last).
function Streak({ votes, num, streak }) {
  return (
    <div className="rk-streak">
      {streak > 0 ? <>🔥 <b>{streak}-day streak</b></> : <>Start a streak today</>}
      <span className="rk-dots" aria-hidden="true">
        {[6, 5, 4, 3, 2, 1, 0].map(i => <i key={i} className={votes[num - i] != null ? "on" : ""} />)}
      </span>
    </div>
  );
}

// Front page stand-in while the consensus is still too thin to show.
export function TodayPeek({ navigate }) {
  const [day] = useState(etToday);
  const [split, setSplit] = useState(undefined);
  useEffect(() => {
    let live = true;
    fetchRankDaily(day).then(s => { if (live) setSplit(s); });
    return () => { live = false; };
  }, [day]);
  const total = split ? [...split.values()].reduce((a, b) => a + b, 0) : 0;
  return (
    <div className="rk-note">
      The consensus fills in as people rank.{" "}
      {total > 0 && <><b>{total} vote{total === 1 ? "" : "s"}</b> on today's matchup so far. </>}
      <button className="rk-link" onClick={() => navigate(rp("/today"))}>Add yours</button>
    </div>
  );
}

// inline: shown at the top of the Rank front page (no page header or Keep playing).
export default function RankToday({ lists, navigate, inline = false }) {
  const [day] = useState(etToday);
  const m = todaysMatchup(day, lists);
  const [votes, setVotes] = useState(loadDailyVotes);
  const [split, setSplit] = useState(undefined); // undefined = not loaded, null = failed
  const [tribe, setTribe] = useState(null);       // consensus rows for today's kind
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const mine = m ? votes[m.num] : null;
  const kind = m?.kind;

  // Already voted (e.g. came back later): load the split.
  useEffect(() => {
    if (mine == null || split !== undefined) return;
    let live = true;
    fetchRankDaily(day).then(s => { if (live) setSplit(s); });
    return () => { live = false; };
  }, [mine, split, day]);

  // Where today's pair sits on the full consensus, shown under the split.
  useEffect(() => {
    if (mine == null || !kind) return;
    let live = true;
    fetchRankLeaderboard(kind).then(d => { if (live && d) setTribe(d.rows); });
    return () => { live = false; };
  }, [mine, kind]);

  // Seen but not yet voted (compare with rank_poll_vote for the vote rate).
  const unvoted = !!m && mine == null;
  useEffect(() => {
    if (unvoted) track("rank_poll_view", { day, num: m.num, kind, show: show().id, inline });
  }, [unvoted]); // eslint-disable-line react-hooks/exhaustive-deps -- once per page view

  // Results stay hidden until you predict (or skip), but only right after voting:
  // someone coming back later just sees the result.
  const [predicting, setPredicting] = useState(false);
  const [preds, setPreds] = useState(loadPredictions);
  const pred = m ? preds[m.num] : undefined;

  // Your own vote always counts, even if it hasn't reached the server.
  const myIdx = m && mine != null ? (mine === m.a.season ? 0 : 1) : 0;
  const counts = m && mine != null && split ? [m.a, m.b].map((w, i) => Math.max(split.get(w.season) || 0, i === myIdx ? 1 : 0)) : null;
  const total = counts ? counts[0] + counts[1] : 0;
  const pct = i => (total ? Math.round((counts[i] / total) * 100) : 0);
  // Did you call it? "Most agree" = your side has at least half the votes.
  const calledIt = pred && counts && !predicting ? (pct(myIdx) >= 50) === pred.yes : null;

  // Record today's outcome once, the first time the split is seen after predicting.
  useEffect(() => {
    if (calledIt == null || pred.right != null) return;
    savePrediction(m.num, { ...pred, right: calledIt });
    track("rank_poll_predict", { day, num: m.num, kind, predicted: pred.yes ? "agree" : "minority", correct: calledIt, show: show().id });
  }, [calledIt]); // eslint-disable-line react-hooks/exhaustive-deps -- once per outcome

  if (!m) return null;

  async function vote(code) {
    const [pick, other] = code === "w" ? [m.a, m.b] : [m.b, m.a];
    saveDailyVote(m.num, pick.season);
    setVotes(loadDailyVotes());
    setPredicting(true);
    track("rank_poll_vote", { day, num: m.num, kind: m.kind, show: show().id });
    await voteRankDaily(getRankAnonId(), day, m.kind, pick.season, other.season);
    setSplit(await fetchRankDaily(day));
  }

  // yes: predicts most people agree; null: skipped.
  function predict(yes) {
    if (yes != null) {
      savePrediction(m.num, { yes, right: null });
      setPreds(loadPredictions());
    }
    setPredicting(false);
    refreshAds(); // the result is a new view on the same URL
  }

  const streak = streakOf(votes, m.num);
  const numLabel = m.num >= 1 ? `#${m.num}` : "Preview"; // before launch day the numbers are negative
  const head = inline ? (
    <div className="rk-hrow">
      <div className="rk-h2">Today's Matchup · {numLabel}</div>
      <button className="rk-link" onClick={() => navigate(rp("/today"))}>Open</button>
    </div>
  ) : (
    <>
      <button className="rk-backbtn" onClick={() => navigate(rp())}>Rank</button>
      <h1>Today's Matchup</h1>
      <div className="rk-sub">{numLabel} · one vote a day, then see how everyone split</div>
    </>
  );

  if (mine == null) {
    return (
      <>
        {head}
        <Streak votes={votes} num={m.num} streak={streak} />
        <Matchup cur={m.a} other={m.b} flip={false} question={QUESTION[m.kind]} onChoose={vote} unsure={false} keys={false} />
      </>
    );
  }

  const picked = myIdx ? m.b : m.a;

  if (predicting) {
    return (
      <>
        {head}
        <div className="rk-q">{QUESTION[m.kind]}</div>
        <div className="rk-predict">
          <div className="rk-note">
            You picked <span className="rk-swatch" style={{ background: barColors(picked)[0] }} /><b>{label(m.kind, picked)}</b>.
          </div>
          <div className="q">Will most people agree with you?</div>
          <div className="rk-row">
            <button className="rk-btn primary" onClick={() => predict(true)}>Yes</button>
            <button className="rk-btn primary" onClick={() => predict(false)}>No</button>
          </div>
          <div className="rk-row">
            <button className="rk-link" onClick={() => predict(null)}>Skip, show me</button>
          </div>
        </div>
      </>
    );
  }

  const tribePos = w => {
    const i = tribe ? tribe.findIndex(r => r.season === w.season) : -1;
    return i < 0 ? null : i + 1;
  };
  const [posA, posB] = [tribePos(m.a), tribePos(m.b)];
  // Crowd-reader record: every called prediction, with today's counted even before it's saved.
  const record = Object.entries(preds).map(([n, p]) => (+n === m.num && calledIt != null ? calledIt : p.right)).filter(r => r != null);
  const reads = record.filter(Boolean).length;

  // Hook 3: today's two plus three more of the same subject (the same three for
  // everyone that day), as a quick head-to-head. If you already have a ranking of
  // this subject, resume that instead of starting over.
  const existing = loadRankSession(m.kind);
  function miniRank() {
    track("rank_poll_next", { day, num: m.num, kind: m.kind, action: existing ? "resume" : "mini_rank", show: show().id });
    if (existing) { navigate(rp(`/${m.kind}`)); return; }
    const others = dailyPool(m.kind, lists).map(w => w.id).filter(id => id !== m.a.id && id !== m.b.id);
    const ids = [m.a.id, m.b.id, ...shuffledIds(others, Math.imul(m.num, 0x9e3779b1)).slice(0, 3)];
    track("rank_start", { subject: m.kind, method: "h2h", preset: "poll_mini", pool_size: ids.length, est_picks: estimatePicks(ids.length), resumed: false, show: show().id });
    saveRankSession(m.kind, { ...newSession(lists[m.kind].map(w => w.id), ids), startedAt: Date.now() });
    navigate(rp(`/${m.kind}/play`));
  }
  const word = m.kind === "returnees" ? "returnees" : m.kind;

  async function share() {
    const text = [
      `${show().title} ${numLabel} 🗳️`,
      `${QUESTION[m.kind]}`,
      `I picked ${label(m.kind, picked)}, with ${pct(myIdx)}% of players`,
      streak > 1 ? `🔥 ${streak}-day streak` : null,
      "",
      shareUrl("/today"),
    ].filter(x => x != null).join("\n");
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
    track("rank_share", { surface: "poll", format: "text", outcome: "copied", day, num: m.num, show: show().id });
    track("rank_poll_next", { day, num: m.num, kind: m.kind, action: "share", show: show().id });
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      {head}
      <div className="rk-q">{QUESTION[m.kind]}</div>
      {split === undefined && <div className="rk-note">Counting votes…</div>}
      {split === null && <div className="rk-note">Results unavailable right now. Your vote is saved.</div>}
      {counts && (
        <div className="rk-split">
          {[m.a, m.b].map((w, i) => (
            <div key={w.id} className={`side${i === myIdx ? " mine" : ""}`}>
              <i style={{ width: `${pct(i)}%` }} />
              <Bar w={w} />
              <span>{label(m.kind, w)}{i === myIdx ? " · your pick" : ""}</span>
              <span>{pct(i)}%</span>
            </div>
          ))}
        </div>
      )}
      {counts && <div className="rk-note">{total} vote{total === 1 ? "" : "s"} so far</div>}
      {calledIt != null && (
        <div className={`rk-read ${calledIt ? "yes" : "no"}`}>
          {calledIt ? "✓ You read the crowd" : "✗ The crowd surprised you"} · crowd reader {reads}/{record.length}
        </div>
      )}
      {posA && posB && (
        <div className="rk-note">
          On the full consensus, the {show().crowd} has {m.a.name} at <b>#{posA}</b> and {m.b.name} at <b>#{posB}</b>.
        </div>
      )}
      <Streak votes={votes} num={m.num} streak={streak} />
      <Countdown day={day} num={m.num} />
      <div className="rk-row">
        <button className="rk-btn primary big" onClick={miniRank}>
          {existing ? `${isDone(existing) ? "See" : "Resume"} your ${word} ranking` : "Rank these 2 + 3 more"}
        </button>
      </div>
      <div className="rk-row">
        <button className="rk-btn" onClick={share}>{copied ? "Copied!" : "Share"}</button>
        <button className="rk-btn" onClick={() => { track("rank_poll_next", { day, num: m.num, kind: m.kind, action: "full_rank", show: show().id }); navigate(rp(`/${m.kind}`)); }}>
          Rank all the {word}
        </button>
      </div>
      {!inline && <KeepPlaying skip={[rp("/today"), rp(`/${m.kind}`)]} />}
    </>
  );
}
