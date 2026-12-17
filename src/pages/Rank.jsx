import { Children, Component, cloneElement, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  winnersOf, seasonItems, newSession, syncSession, replay, choose, undo,
  currentRanking, moveItem, seasonsOf, isDone, toSortSession, playersOf,
  templateItems, returneesOf, bbLists, bbCast, estimatePicks, pickProgress, expandSession, MIN_VOTES, etToday,
} from "../shared/rank";
import { presetsFor, resolvePool, randomPool, MIN_POOL } from "../shared/rankPresets";
import { track, subjectOf } from "../shared/track";
import { BB_RANK_LAUNCHED, LAUNCHED } from "../shared/flags";
import useSEO from "../shared/useSEO";
import { getRankSEO } from "../shared/rankSEO";
import { SHOWS, show, setShow, rp, shareUrl } from "../shared/rankShow";
import TIER_TEMPLATES from "../shared/tierTemplates.json";
import {
  loadRankSession, saveRankSession, clearRankSession,
  getRankAnonId, getSubmittedSig, setSubmittedSig, loadPool, savePool,
} from "../shared/rankStorage";
import { submitRankRemote, fetchCastBoards } from "../shared/rankApi";
import { RANK_CSS, Matchup, RankList, Leaderboard, ShareButtons, TribeCompare, KeepPlaying, ConfirmButton } from "../components/RankParts";
import { useShareImage } from "../shared/useShareImage";
import RankBlind from "../components/RankBlind";
import { HeadToHeadArt, QuickSortArt, TierListArt, BlindArt } from "../components/RankMethodArt";
import RankTiers from "../components/RankTiers";
import RankToday, { TodayPeek } from "../components/RankToday";
import { TierGallery } from "../components/RankTierHub";
import AdSlot from "../components/AdSlot";
import RankConsensus from "../components/RankConsensus";

// "Players" on Survivor, "Houseguests" on Big Brother.
const playersWord = w => (show().id === "bb" && w === "Players" ? "Houseguests" : w);

const MIN_SUBMIT = MIN_POOL; // must match rank_submissions.sql

// Board settings, worded for the current show. Every subject gets the same screen:
// pick a pool (ask), see how many picks it takes (unit), start head-to-head.
// blind: offers Blind 5 / 10 under "More ways to rank".
const kinds = () => ({
  winners: {
    title: "Rank the Winners",
    ask: "Winners from which seasons?",
    unit: "winners",
    question: "Who's the better winner?",
    noun: `${show().name} winners`,
    headline: `${show().name} Winners`, // the big text on the share image
    line: w => `${w.name} (${show().short}${w.season})`,
    blind: true,
  },
  seasons: {
    title: "Rank the Seasons",
    ask: "Which seasons?",
    unit: "seasons",
    question: "Which season is better?",
    noun: `${show().name} seasons`,
    headline: `${show().name} Seasons`,
    line: w => (show().id === "bb" ? w.name : `${w.name} (S${w.season})`),
    blind: true,
  },
  returnees: {
    title: "Best Returnees to Never Win",
    ask: "Which returnees? (by the last season they played)",
    unit: "returnees",
    question: "Who's the better player?",
    noun: "returnees who never won",
    headline: `${show().name}: Best Never to Win`,
    line: w => w.name,
  },
});

// Shows a crash on the page (instead of a blank screen) and lets the user reset saved state.
class RankBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { console.error("Rank crashed:", error); }
  render() {
    if (!this.state.error) return this.props.children;
    const kind = window.location.pathname.slice(rp().length).split("/")[1];
    return (
      <div className="rk-note">
        <p>Something went wrong on this page.</p>
        {kind && (
          <button className="rk-btn" onClick={() => { clearRankSession(kind); window.location.assign(rp(`/${kind}`)); }}>
            Reset this ranking
          </button>
        )}
      </div>
    );
  }
}

// Hidden page: reached only by typing /rank or /bb/rank (BB redirects to /bb until BB_RANK_LAUNCHED).
// showId "bb" runs Rank on Big Brother data, which it loads itself (like the other BB modes).
export default function Rank({ contestants, show: showId = "sv" }) {
  setShow(showId); // before any child renders; see rankShow.js
  const [bb, setBb] = useState([]);
  useEffect(() => {
    if (showId !== "bb") return;
    let live = true;
    fetch("/bb_contestants.json").then(r => r.json()).then(d => { if (live) setBb(d); }).catch(() => {});
    return () => { live = false; };
  }, [showId]);
  return <RankBoundary><RankPage key={showId} contestants={showId === "bb" ? bb : contestants} /></RankBoundary>;
}

function RankPage({ contestants }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Keep the page out of search results while it's under wraps (until LAUNCHED;
  // Big Brother Rank until BB_RANK_LAUNCHED).
  const indexable = show().id === "bb" ? BB_RANK_LAUNCHED : LAUNCHED;
  const todayPage = pathname === rp("/today");
  // Survivor has per-page SEO (rankSEO.js, shared with middleware.js); Big Brother stays noindex for now.
  const seo = show().id === "bb" ? null : getRankSEO(pathname);
  useSEO({
    title: seo ? seo.title : todayPage ? `${show().title}: Today's Matchup` : `${show().title}: Rank Every ${show().name} Season, Winner and Returnee`,
    description: seo ? seo.description : todayPage
      ? `One ${show().name} matchup a day. Pick a side, guess whether the crowd agrees, and see how everyone split.`
      : `Rank ${show().name} seasons, winners and returnees head to head, then see how your list compares with everyone else's.`,
    canonical: seo ? seo.canonical : `https://survivordle.com${pathname}`,
    image: seo ? "https://survivordle.com/rank-thumbnail.png" : undefined,
  });
  useEffect(() => {
    if (indexable) return;
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    return () => meta.remove();
  }, [indexable]);

  const bb = show().id === "bb";
  const lists = useMemo(
    () => (bb ? bbLists(contestants) : { winners: winnersOf(contestants), seasons: seasonItems(contestants), returnees: returneesOf(contestants) }),
    [bb, contestants],
  );
  const templates = bb ? [] : TIER_TEMPLATES; // curated tier lists are Survivor-only for now
  const KINDS = kinds();

  const [kind, step, arg] = pathname.slice(rp().length).split("/").filter(Boolean);
  // "s50" = the individual players of season 50 (ranked by 1v1 or drag-and-drop).
  const sn = /^s(\d+)$/.exec(kind || "")?.[1];
  const players = useMemo(() => (sn ? (bb ? bbCast : playersOf)(contestants, +sn) : []), [bb, sn, contestants]);
  const cfg = sn
    ? {
      title: bb ? "Rank the Houseguests" : "Rank the Cast",
      sub: players[0]?.label, // "Survivor: Pearl Islands", "Survivor 47"
      ask: "Who's in?",
      unit: playersWord("Players").toLowerCase(),
      question: "Who's the better player?",
      noun: `${players[0]?.label} ${playersWord("Players").toLowerCase()}`,
      headline: players[0]?.label,
      line: w => w.name,
    }
    : KINDS[kind];

  return (
    <>
      <style>{RANK_CSS}</style>
      <div className="rk" style={{ "--rk-accent": show().accent, "--rk-deep": show().deep }}>
        {["", "today", "consensus"].includes(kind || "") && !step && <RankTabs active={kind || ""} navigate={navigate} />}
        {cfg && (sn ? players : lists[kind]).length
          ? <Board key={kind} kind={kind} cfg={cfg} items={sn ? players : lists[kind]} step={step} arg={arg} navigate={navigate} />
          : kind === "boards" || (kind === "consensus" && lists.seasons.length)
            ? <ConsensusRoute old={kind === "boards"} step={step} lists={lists} contestants={contestants} navigate={navigate} />
          : kind === "players"
            ? <PlayerSeasons navigate={navigate} seasons={lists.seasons} hot={airingOf(lists)?.season} />
            : kind === "tiers" && lists.seasons.length
              ? <TierGallery lists={lists} contestants={contestants} templates={templates} navigate={navigate} />
            : kind === "t" && lists.seasons.length
              ? <TemplateTiers key={step} slug={step} templates={templates} contestants={contestants} seasons={lists.seasons} navigate={navigate} />
              : kind === "today" && lists.seasons.length
                ? <RankToday lists={lists} navigate={navigate} />
                : <RankHome navigate={navigate} lists={lists} />}
        <p className="rk-note" style={{ marginTop: 24 }}>
          Want a ranking or tier list we don't have yet? Email{" "}
          <a className="modal-link" href="mailto:survivordlegame@gmail.com">survivordlegame@gmail.com</a> with the
          list you'd like added and, if you can, the players or seasons it should include.
        </p>
      </div>
    </>
  );
}

// A curated tier list from tierTemplates.json, at /rank/t/<slug>.
function TemplateTiers({ slug, templates, contestants, seasons, navigate }) {
  const tpl = templates.find(t => t.slug === slug);
  const items = useMemo(() => (tpl ? templateItems(tpl, contestants, seasons) : []), [tpl, contestants, seasons]);
  const byId = useMemo(() => new Map(items.map(w => [w.id, w])), [items]);
  if (!items.length) return <Redirect to={rp()} navigate={navigate} />;
  return <RankTiers kind={`t-${slug}`} cfg={{ noun: tpl.noun }} items={items} byId={byId} navigate={navigate} base={rp("/tiers")} title={tpl.title} blurb={tpl.blurb} />;
}

// One line under a subject tile: where you are with it.
function subjectStatus(kind, count, unit) {
  const session = loadRankSession(kind);
  // A finished ranking looks like an unstarted one: no check mark, since there are many ways to rank again.
  // Tapping the tile still opens your finished board.
  if (!session || isDone(session)) return { text: `${count} ${unit}` };
  const p = pickProgress(session);
  return { text: `Resume · ${p.pct}% done`, go: true };
}

// /rank: today's matchup first (the daily habit), then "What do you want to rank?"
// as four tiles, then the consensus as a reward to browse. Tier lists, quick sort
// and blind live one level down, under each subject's "More ways to rank".
function RankHome({ navigate, lists }) {
  // Winners are masked ("Winner of …") so the front page doesn't name anyone.
  const maps = useMemo(() => {
    const seasonName = new Map(lists.seasons.map(s => [s.season, s.name]));
    return {
      winners: new Map(lists.winners.map(w => [w.season, { ...w, name: `Winner of ${seasonName.get(w.season)}`, sub: `Season ${w.season}` }])),
      seasons: new Map(lists.seasons.map(s => [s.season, s])),
    };
  }, [lists]);
  const [peek, setPeek] = useState("seasons");
  const KINDS = kinds();
  const airing = airingOf(lists);
  const subjects = [
    { kind: "seasons", title: "Seasons", status: subjectStatus("seasons", lists.seasons.length, KINDS.seasons.unit) },
    { kind: "winners", title: "Winners", status: subjectStatus("winners", lists.winners.length, KINDS.winners.unit) },
    { kind: "returnees", title: "Returnees", status: { text: "Best to never win" } },
    { kind: "players", title: show().id === "bb" ? "A season's houseguests" : "A season's cast", status: { text: "Pick a season" } },
  ];
  return (
    <>
      {/* Show switch: only once Big Brother Rank is public (or you're already on it). */}
      {(BB_RANK_LAUNCHED || show().id === "bb") && (
        <div className="rk-row">
          <div className="rk-seg" role="group" aria-label="Show">
            {Object.values(SHOWS).map(s => (
              <button key={s.id} className={s.id === show().id ? "on" : ""} aria-pressed={s.id === show().id} onClick={() => navigate(s.base)}>{s.name}</button>
            ))}
          </div>
        </div>
      )}
      <h1>Rank</h1>
      <div className="rk-sub">The community's {show().name} rankings. Heavy spoilers ahead.</div>
      {lists.seasons.length > 0 && <RankToday lists={lists} navigate={navigate} inline />}

      <div className="rk-h2">What do you want to rank?</div>
      <div className="rk-subjects">
        {airing && (
          <button className="rk-subject new" onClick={() => navigate(rp(`/s${airing.season}`))}>
            <span className="t">{airing.name}</span>
            <span className="d go">New season: rank the cast</span>
          </button>
        )}
        {subjects.map(s => (
          <button key={s.kind} className="rk-subject" onClick={() => navigate(rp(`/${s.kind}`))}>
            <span className="t">{s.title}</span>
            <span className={`d${s.status.go ? " go" : ""}`}>{s.status.text}</span>
          </button>
        ))}
      </div>

      <AdSlot id="rank-home-mid" />

      <div className="rk-h2">The {show().crowd}'s top 5</div>
      <div className="rk-row">
        <div className="rk-seg">
          <button className={peek === "seasons" ? "on" : ""} onClick={() => setPeek("seasons")}>Seasons</button>
          <button className={peek === "winners" ? "on" : ""} onClick={() => setPeek("winners")}>Winners</button>
        </div>
      </div>
      <Leaderboard key={peek} kind={peek} bySeason={maps[peek]} top={5} empty={<TodayPeek navigate={navigate} />} />
      <div className="rk-row">
        <button className="rk-link" onClick={() => navigate(rp("/consensus"))}>Full consensus →</button>
      </div>
      <KeepPlaying skip={[rp("/today"), rp("/seasons"), rp("/winners")]} />
    </>
  );
}

// "20 Heroes vs. Villains"; numbered seasons (41+) have no name, so "Season 47".
function SeasonLabel({ season, name }) {
  return /^\d+$/.test(name || "") ? <b>Season {season}</b> : <><b>{season}</b> {name}</>;
}

// The newest season while it has no winner yet (just cast or still airing), and for Survivor 51 until
// the end of 2026 (matches the site-wide popup); null otherwise.
const airingOf = lists => {
  const last = lists.seasons.at(-1);
  const promo = show().id === "sv" && last?.season === 51 && etToday() <= "2026-12-31";
  return last && (promo || !lists.winners.some(w => w.season === last.season)) ? last : null;
};

// Newest season first; to(n) is where a season's chip goes.
// marks (optional): Map(season -> rankings) labels each chip as having a fan ranking or not.
function SeasonChips({ seasons, to, navigate, marks, hot }) {
  return (
    <div className="rk-chips">
      {[...seasons].reverse().map(x => (
        <button key={x.season} className={`rk-chip${x.season === hot ? " new" : ""}${marks && !(marks.get(x.season) >= MIN_VOTES) ? " none" : ""}`} onClick={() => navigate(to(x.season))}>
          <SeasonLabel season={x.season} name={x.seasonName} />{x.season === hot && <small> NEW</small>}
          {marks && <small className="mk">{marks.get(x.season) >= MIN_VOTES ? "✓ Fan ranking" : "No ranking yet"}</small>}
        </button>
      ))}
    </div>
  );
}

function PlayerSeasons({ navigate, seasons, hot }) {
  return (
    <>
      <button className="rk-backbtn" onClick={() => navigate(rp())}>Rank</button>
      <h1>{playersWord("Players")}</h1>
      <div className="rk-sub">Pick a season to rank its cast.</div>
      <SeasonChips seasons={seasons} to={n => rp(`/s${n}`)} navigate={navigate} hot={hot} />
    </>
  );
}

// Where "Full board" links go: the consensus page, or one season's cast board.
const CAST_SUB = /^(casts|s\d+)$/; // the sub-pages under /consensus (and the old /boards)
const consensusPath = kind => (/^s\d+$/.test(kind) ? `/consensus/${kind}` : "/consensus");

// /rank/consensus (and the old /rank/boards, which redirects here).
function ConsensusRoute({ old, step, lists, contestants, navigate }) {
  const sub = CAST_SUB.test(step || "") ? step : "";
  if (old) return <Redirect to={rp(sub ? `/consensus/${sub}` : "/consensus")} navigate={navigate} />;
  return sub
    ? <CastBoards sub={sub} lists={lists} contestants={contestants} navigate={navigate} />
    : <RankConsensus lists={lists} contestants={contestants} navigate={navigate} />;
}

// Play | Today | Consensus, shown at the top of the three main Rank pages.
function RankTabs({ active, navigate }) {
  const tabs = [["", "Play"], ["today", "Today"], ["consensus", "Consensus"]];
  return (
    <div className="rk-row">
      <div className="rk-seg fill" role="group" aria-label="Rank sections">
        {tabs.map(([k, label]) => (
          <button key={k} className={active === k ? "on" : ""} aria-pressed={active === k} onClick={() => active !== k && navigate(rp(k && `/${k}`))}>{label}</button>
        ))}
      </div>
    </div>
  );
}

// /rank/consensus/casts (season chooser) and /rank/consensus/s<N> (one season's cast).
function CastBoards({ sub, lists, contestants, navigate }) {
  const bb = show().id === "bb";
  const sn = /^s(\d+)$/.exec(sub || "")?.[1];
  const items = useMemo(() => (sn ? (bb ? bbCast : playersOf)(contestants, +sn) : []), [bb, sn, contestants]);
  const bySeason = useMemo(() => new Map(items.map(w => [w.season, w])), [items]);
  const [marks, setMarks] = useState(null); // which casts have a board (chooser only)
  useEffect(() => {
    if (sn) return;
    let live = true;
    fetchCastBoards().then(m => { if (live) setMarks(m); });
    return () => { live = false; };
  }, [sn]);
  useEffect(() => {
    if (sn) track("rank_board_view", { ...subjectOf(`s${sn}`), show: show().id });
  }, [sn]);
  return (
    <>
      <button className="rk-backbtn" onClick={() => navigate(rp(sn ? "/consensus/casts" : "/consensus"))}>{sn ? "All cast boards" : "Consensus"}</button>
      <h1>Cast boards</h1>
      <div className="rk-sub">Built from every ranking and daily vote. Updates every few minutes.</div>
      {!sn ? (
        <>
          <div className="rk-note">Pick a season to see how the {show().crowd} ranks its cast.</div>
          <SeasonChips seasons={lists.seasons} to={n => rp(`/consensus/s${n}`)} navigate={navigate} marks={marks} hot={airingOf(lists)?.season} />
        </>
      ) : (
        <>
          <div className="rk-h2">Best Players of {items[0]?.label}</div>
          <div style={{ color: "var(--text3)", fontSize: 12, margin: "-4px 0 8px" }}>Ranked by fans · {shareUrl(`/consensus/s${sn}`)}</div>
          <Leaderboard key={sn} kind={`s${sn}`} bySeason={bySeason} />
          <div className="rk-row">
            <button className="rk-btn primary" onClick={() => navigate(rp(`/s${sn}`))}>Rank your own</button>
          </div>
          <AdSlot id="rank-boards-bottom" />
        </>
      )}
    </>
  );
}

function Board({ kind, cfg, items, step, arg, navigate }) {
  const byId = useMemo(() => new Map(items.map(w => [w.id, w])), [items]);
  const bySeason = useMemo(() => new Map(items.map(w => [w.season, w])), [items]);
  const ids = useMemo(() => items.map(w => w.id), [items]);
  const presets = useMemo(() => presetsFor(kind, items, show().id), [kind, items]);

  const [session, setSession] = useState(() => loadRankSession(kind));
  // The pool to rank, remembered per subject so a refresh or back swipe keeps it.
  const [pool, setPoolState] = useState(() => resolvePool(loadPool(kind), presets, items));
  const setPool = next => { savePool(kind, next); setPoolState(next); };

  // Pick up items added by a data update (new seasons) without losing progress.
  const activeSession = useMemo(() => (session ? syncSession(session, ids) : session), [session, ids]);
  useEffect(() => {
    if (activeSession && activeSession !== session) saveRankSession(kind, activeSession);
  }, [activeSession, session, kind]);

  function update(next) {
    saveRankSession(kind, next);
    setSession(next);
  }

  // Callers confirm first (ConfirmButton): there's no way back to head-to-head.
  function toSort() {
    update(toSortSession(activeSession, ids));
    navigate(`${base}/results`);
  }

  // method: "h2h" (head-to-head) or "quick_sort" (drag the pool into order).
  function start(method) {
    const picked = new Set(pool.ids);
    const poolIds = ids.filter(id => picked.has(id)); // in list order: season order, A–Z, or finish order
    track("rank_start", {
      ...subjectOf(kind), method, preset: pool.preset, pool_size: poolIds.length,
      est_picks: method === "h2h" ? estimatePicks(poolIds.length) : 0, resumed: false, show: show().id,
    });
    const s = { ...newSession(ids, poolIds), startedAt: Date.now() }; // startedAt: for rank_complete's duration
    if (method === "quick_sort") {
      update({ ...s, mode: "sort", manual: poolIds });
      navigate(`${base}/results`);
    } else {
      update(s);
      navigate(`${base}/play`);
    }
  }

  function resume() {
    const p = pickProgress(activeSession);
    track("rank_start", {
      ...subjectOf(kind), method: "h2h", pool_size: activeSession.order.length, est_picks: p.total,
      picks_done: p.picks, resumed: true, show: show().id,
    });
    navigate(`${base}/play`);
  }

  // Confirmed in the UI (ConfirmButton) before this runs.
  function startOver() {
    clearRankSession(kind);
    setSession(null);
  }

  // A finished head-to-head that doesn't cover the whole chosen pool (the poll's
  // 5-item mini-rank, or a short custom pick) can grow: earlier answers are kept.
  const missing = activeSession ? pool.ids.filter(id => !activeSession.order.includes(id)) : [];
  const grow = activeSession && activeSession.mode !== "sort" && missing.length && isDone(activeSession)
    ? {
      note: activeSession.order.length < MIN_SUBMIT
        ? `Rankings of ${MIN_SUBMIT} or more go into the ${show().crowd}'s board.`
        : `Keep going with ${presets.find(p => p.key === pool.preset)?.label || "your picks"}?`,
      label: `Add ${missing.length} more ${cfg.unit}`,
      go: () => {
        track("rank_start", { ...subjectOf(kind), method: "h2h", preset: pool.preset, pool_size: activeSession.order.length + missing.length, resumed: true, grow: true, show: show().id });
        update(expandSession(activeSession, missing));
        navigate(`${base}/play`);
      },
    }
    : null;

  const base = rp(`/${kind}`);
  if (step === "setup") return <Redirect to={base} navigate={navigate} />; // old address: setup now lives on the subject screen
  if (step === "tiers") {
    return <RankTiers kind={kind} cfg={cfg} items={items} byId={byId} navigate={navigate} base={base} />;
  }
  if (step === "blind") {
    return <RankBlind kind={kind} cfg={cfg} items={items} byId={byId} n={arg === "10" ? 10 : 5} navigate={navigate} base={base} />;
  }
  if (step === "play" || step === "results") {
    if (!activeSession) return <Redirect to={base} navigate={navigate} />;
    return step === "play"
      ? <Play kind={kind} cfg={cfg} session={activeSession} byId={byId} update={update} navigate={navigate} base={base} />
      : <Results kind={kind} cfg={cfg} session={activeSession} byId={byId} bySeason={bySeason} update={update} navigate={navigate} base={base} grow={grow} />;
  }
  // Items added by a data update since the last visit (a new season's winner).
  const added = activeSession && session ? activeSession.order.length - session.order.length : 0;
  return (
    <Subject
      kind={kind} cfg={cfg} items={items} session={activeSession} added={added} bySeason={bySeason}
      presets={presets} pool={pool} setPool={setPool} start={start} resume={resume} startOver={startOver}
      navigate={navigate} base={base} toSort={toSort}
    />
  );
}

function Redirect({ to, navigate }) {
  useEffect(() => { navigate(to, { replace: true }); }, [to, navigate]);
  return null;
}

// Two columns of method cards; with an odd number the first spans the row, so a
// phone never shows a lone half-width card.
function MethodCards({ children }) {
  const kids = Children.toArray(children);
  return (
    <div className="rk-methods">
      {kids.map((k, i) => (i === 0 && kids.length % 2 ? cloneElement(k, { className: `${k.props.className} wide` }) : k))}
    </div>
  );
}

// /rank/<kind>: the same screen for every subject. Pick a pool (preset chips, or
// Custom), then pick how to rank from cards that show every method at once; the
// consensus board closes the page.
function Subject({ kind, cfg, items, session, added, bySeason, presets, pool, setPool, start, resume, startOver, navigate, base, toSort }) {
  const [custom, setCustom] = useState(pool.preset === "custom");
  const done = session ? isDone(session) : false;
  const prog = session && !done ? pickProgress(session) : null;
  const n = pool.ids.length;
  const label = cfg.blind ? w => <SeasonLabel season={w.season} name={w.seasonName} /> : w => w.name;

  return (
    <>
      <button className="rk-backbtn" onClick={() => navigate(rp())}>Rank</button>
      <h1>{cfg.title}</h1>
      {cfg.sub && <div className="rk-sub">{cfg.sub}</div>}
      {added > 0 && <div className="rk-note"><b>{added} new since your last visit.</b> Resume to place {added === 1 ? "it" : "them"} in your ranking.</div>}

      {session ? (
        <>
          <div className="rk-count">
            {done ? <><b>Your ranking is done.</b> Fine-tune it or share it.</> : <>In progress · <b>{prog.pct}% done</b></>}
          </div>
          <div className="rk-row">
            <button className="rk-btn primary big" onClick={done ? () => navigate(`${base}/results`) : resume}>
              {done ? "View my ranking" : "Resume"}
            </button>
          </div>
          <div className="rk-row">
            {!done && <button className="rk-btn small" onClick={() => navigate(`${base}/results`)}>My board so far</button>}
            <ConfirmButton label="Start a new one" confirmLabel="Tap again to erase it" onConfirm={startOver} />
          </div>
        </>
      ) : (
        <>
          <div className="rk-ask">{cfg.ask}</div>
          <div className="rk-presets" role="group" aria-label={cfg.ask}>
            {presets.map(p => (
              <button key={p.key} className={`rk-preset${pool.preset === p.key ? " on" : ""}`} aria-pressed={pool.preset === p.key}
                onClick={() => { setCustom(false); setPool({ preset: p.key, ids: p.key === "random" ? randomPool(items) : p.ids }); }}>
                {p.label}
              </button>
            ))}
            <button className={`rk-preset${pool.preset === "custom" ? " on" : ""}`} aria-pressed={pool.preset === "custom"} aria-expanded={custom}
              onClick={() => { setCustom(c => !c); if (pool.preset !== "custom") setPool({ preset: "custom", ids: pool.ids }); }}>
              Custom…
            </button>
          </div>
          {/* While choosing by hand, the count stays pinned under the nav. */}
          <div className={`rk-startbar${custom ? " sticky" : ""}`}>
            <div className="rk-count">
              {/* No pick count here on purpose: "about 220 picks" scares people off before they start. */}
              <b>{n} {cfg.unit}</b> selected{n < 2 && " · pick at least 2"}
              {custom && <button className="rk-btn small rk-countdone" onClick={() => setCustom(false)}>Done</button>}
            </div>
          </div>
          {n > 0 && n < MIN_POOL && <div className="rk-note">Fewer than {MIN_POOL} won't count toward the {show().crowd}'s ranking.</div>}
          {custom && <ItemPicker items={items} ids={pool.ids} label={label} onChange={ids => setPool({ preset: "custom", ids })} />}
        </>
      )}

      {/* Every way to rank, side by side, so people pick the one that fits their
          time: head-to-head is the most precise but the longest. One tap starts. */}
      <div className="rk-h2">{session ? "Other ways to rank" : "How do you want to rank?"}</div>
      <MethodCards>
        {!session && (
          <button className="rk-method" disabled={n < 2} onClick={() => start("h2h")}>
            <span className="art"><HeadToHeadArt /></span>
            <span className="tag">Most accurate</span>
            <span className="t">Head-to-head</span>
            <span className="d">Pick the better of two, again and again. Takes longest; stop anytime, it saves.</span>
          </button>
        )}
        {!session && (
          <button className="rk-method" disabled={n < 2} onClick={() => start("quick_sort")}>
            <span className="art"><QuickSortArt /></span>
            <span className="tag">Fastest</span>
            <span className="t">Quick sort</span>
            <span className="d">Drag these {n} into order yourself.</span>
          </button>
        )}
        {/* Mid head-to-head: finish by dragging instead. One way only, so it asks twice. */}
        {session && !done && session.mode !== "sort" && (
          <ConfirmButton className="rk-method" onConfirm={toSort}
            label={<><span className="art"><QuickSortArt /></span><span className="tag">Fastest</span><span className="t">Quick sort</span><span className="d">Drag the rest into order yourself.</span></>}
            confirmLabel={<><span className="art"><QuickSortArt /></span><span className="tag">Can't undo</span><span className="t">Tap again to switch</span><span className="d">You can't go back to head-to-head.</span></>} />
        )}
        <button className="rk-method" onClick={() => navigate(`${base}/tiers`)}>
          <span className="art"><TierListArt /></span>
          <span className="tag">Quick · rough order</span>
          <span className="t">Tier list</span>
          <span className="d">Drop all {items.length} {cfg.unit} into S to F tiers.</span>
        </button>
        {cfg.blind && (
          <div className="rk-method" role="group" aria-label="Blind ranking">
            <span className="art"><BlindArt /></span>
            <span className="tag">A game · luck counts</span>
            <span className="t">Blind</span>
            <span className="d">Place each one without seeing what's next.</span>
            <span className="pair">
              <button className="rk-btn small" onClick={() => navigate(`${base}/blind/5`)}>Blind 5</button>
              <button className="rk-btn small" onClick={() => navigate(`${base}/blind/10`)}>Blind 10</button>
            </span>
          </div>
        )}
      </MethodCards>
      <div className="rk-row">
        <button className="rk-link" onClick={() => navigate(rp("/tiers"))}>Browse every tier list →</button>
      </div>

      <div className="rk-hrow">
        <div className="rk-h2">The {show().crowd}'s board</div>
        <button className="rk-link" onClick={() => navigate(rp(consensusPath(kind)))}>Full board →</button>
      </div>
      <Leaderboard kind={kind} bySeason={bySeason} top={5} />
      <AdSlot id="rank-subject-bottom" />
    </>
  );
}

// Custom pool: every item as a toggle chip, compact enough for 3 across on a phone.
function ItemPicker({ items, ids, label, onChange }) {
  const on = new Set(ids);
  const toggle = id => onChange(items.filter(w => (w.id === id) !== on.has(w.id)).map(w => w.id));
  return (
    <>
      <div className="rk-row">
        <button className="rk-btn small" onClick={() => onChange(items.map(w => w.id))}>All</button>
        <button className="rk-btn small" onClick={() => onChange([])}>None</button>
      </div>
      <div className="rk-picker">
        {items.map(w => (
          <button key={w.id} className={`rk-chip${on.has(w.id) ? " on" : ""}`} aria-pressed={on.has(w.id)} onClick={() => toggle(w.id)}>
            {label(w)}
          </button>
        ))}
      </div>
    </>
  );
}

// Head-to-head. Mobile layout: back + percent on one row, then the question and two
// tall full-width cards, then Undo / See my board. Everything sits in the page flow
// (no fixed bars) so nothing tappable lands on the bottom anchor ad. Percent, not
// a pick count: "pick 12 of ~220" reads as a chore.
function Play({ kind, cfg, session, byId, update, navigate, base }) {
  const state = useMemo(() => replay(session), [session]);
  const done = isDone(session);

  // Analytics: rank_complete when the last pick lands here; rank_abandon once if the
  // page is hidden or left mid-ranking (reason: hidden | closed | board | left).
  const startedDone = useRef(done);
  const finished = useRef(false);
  const exitReason = useRef("left");
  const latest = useRef({ session, state });
  useEffect(() => { latest.current = { session, state }; });

  useEffect(() => {
    if (!done) return;
    if (!startedDone.current && !finished.current) {
      finished.current = true;
      track("rank_complete", {
        ...subjectOf(kind), method: "h2h", pool_size: session.order.length, picks: session.choices.length,
        seconds: session.startedAt ? Math.round((Date.now() - session.startedAt) / 1000) : null, show: show().id,
      });
    }
    navigate(`${base}/results`, { replace: true });
  }, [done, navigate, base, kind, session]);

  useEffect(() => {
    let sent = false;
    const send = reason => {
      const { session: s, state: st } = latest.current;
      if (sent || finished.current || st.done) return;
      sent = true;
      const picks = s.choices.length;
      const total = picks + st.left;
      track("rank_abandon", {
        ...subjectOf(kind), method: "h2h", picks_done: picks, est_total: total, pct: Math.floor((100 * picks) / total),
        reason, show: show().id,
      }, { beacon: true });
    };
    const onVisibility = () => { if (document.visibilityState === "hidden") send("hidden"); };
    const onPageHide = () => send("closed");
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      send(exitReason.current);
    };
  }, [kind]);

  if (done) return null;
  const cur = byId.get(state.cur);
  const other = byId.get(state.other);
  if (!cur || !other) return null;

  const picks = session.choices.length;
  const pct = Math.min(99, Math.floor((100 * picks) / (picks + state.left)));
  const placed = state.ranked.length;
  const toBoard = () => { exitReason.current = "board"; navigate(`${base}/results`); };
  return (
    <>
      <div className="rk-playhead">
        <button className="rk-backbtn" onClick={() => navigate(base)}>Back</button>
        <span className="rk-pct">{pct}% done</span>
      </div>
      <div className="rk-prog" role="progressbar" aria-label="Progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <i style={{ width: `${pct}%` }} />
      </div>
      <Matchup
        key={`${cur.id}|${other.id}|${session.choices.length}`}
        cur={cur}
        other={other}
        flip={state.flip}
        question={cfg.question}
        onChoose={code => update(choose(session, code))}
      />
      <div className="rk-playfoot">
        <button className="rk-btn" disabled={!session.choices.length} onClick={() => update(undo(session))}>↶ Undo</button>
        <button className="rk-btn" onClick={toBoard}>See my board</button>
      </div>
      {session.order.length >= MIN_SUBMIT && (
        <div className="rk-note">
          {placed < MIN_SUBMIT
            ? <><b>{MIN_SUBMIT - placed} more</b> placed and you can compare with the {show().crowd}</>
            : <button className="rk-link" onClick={toBoard}>Compare with the {show().crowd} now →</button>}
        </div>
      )}
    </>
  );
}

// Lists longer than this open on the top 10 with a "Show all" button.
const LONG_LIST = 25;

// Results: the whole ranking leads (top 3 as bigger rows at its head, editable
// behind "Edit order"), then share it, then you vs the tribe, then what's next.
// Quick sort is the exception: dragging the list IS the activity, so it leads.
function Results({ kind, cfg, session, byId, bySeason, update, navigate, base, grow }) {
  const done = isDone(session);
  const sort = session.mode === "sort";
  const ranking = useMemo(() => currentRanking(session), [session]);
  const [sentSig, setSentSig] = useState(() => getSubmittedSig(kind));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [sharing, shareImage] = useShareImage({ ranking, byId, cfg, kind, from: "header" });
  const mySig = seasonsOf(ranking, byId).join(",");
  const prog = useMemo(() => (done ? null : pickProgress(session)), [done, session]);

  async function submitNow() {
    setBusy(true);
    setFailed(false);
    if (await submitRankRemote(getRankAnonId(), kind, seasonsOf(ranking, byId))) {
      setSubmittedSig(kind, mySig);
      setSentSig(mySig);
      track("rank_complete", {
        ...subjectOf(kind), method: "quick_sort", pool_size: ranking.length, picks: 0,
        seconds: session.startedAt ? Math.round((Date.now() - session.startedAt) / 1000) : null, show: show().id,
      });
    } else setFailed(true);
    setBusy(false);
  }

  // Send the ranking to the consensus once it's big enough. Debounced so
  // reordering doesn't fire a request per click; skipped if unchanged.
  useEffect(() => {
    const seasons = seasonsOf(ranking, byId);
    if (seasons.length < MIN_SUBMIT) return;
    if (session.mode === "sort") return; // quick sort is only sent when the user presses the button
    const sig = seasons.join(",");
    if (sig === getSubmittedSig(kind)) return;
    const t = setTimeout(async () => {
      if (await submitRankRemote(getRankAnonId(), kind, seasons)) setSubmittedSig(kind, sig);
    }, 1500);
    return () => clearTimeout(t);
  }, [ranking, byId, kind, session.mode]);

  const move = (from, to) => update({ ...session, manual: moveItem(ranking, from, to) });
  const list = ranking.length === 0
    ? <div className="rk-note">Nothing ranked yet.</div>
    : <RankList ids={ranking} byId={byId} drag onMove={done ? move : null} />;
  const back = <button className="rk-backbtn" onClick={() => navigate(base)}>Back</button>;
  const board = (
    <div className="rk-row">
      <button className="rk-btn" onClick={() => navigate(rp(consensusPath(kind)))}>See the {show().crowd}'s full board</button>
    </div>
  );

  if (sort) {
    return (
      <>
        {back}
        <h1>Quick Sort</h1>
        <div className="rk-sub">Drag the ⠿ handles, or tap one and then tap where it goes. Submit when it looks right.</div>
        {list}
        <div className="rk-row">
          <button key={sentSig === mySig} className={`rk-btn primary big${sentSig === mySig ? " rk-pop" : ""}`} disabled={busy || sentSig === mySig} onClick={submitNow}>
            {sentSig === mySig ? "Submitted ✓" : busy ? "Submitting…" : `Submit to the ${show().crowd}`}
          </button>
        </div>
        {failed && <div className="rk-note">Couldn't submit. Try again.</div>}
        {ranking.length >= MIN_SUBMIT && sentSig === mySig && <TribeCompare kind={kind} seasons={seasonsOf(ranking, byId)} bySeason={bySeason} cfg={cfg} />}
        {ranking.length >= 2 && <ShareButtons ranking={ranking} byId={byId} cfg={cfg} kind={kind} primary={sentSig === mySig} />}
        <KeepPlaying skip={[base]} />
        <AdSlot id="rank-results-mid" />
        {board}
      </>
    );
  }

  // Casts (~16-24) show in full; long lists (seasons, winners) show the top 10
  // until asked. Editing always shows everything, since any row may need to move.
  const capped = ranking.length > LONG_LIST && !showAll && !editing;
  // Shown above the list and, while editing, again below it (the top one scrolls away).
  const editBtn = (
    <button className={`rk-btn small${editing ? " on" : ""}`} aria-pressed={editing} onClick={() => setEditing(e => !e)}>
      {editing ? "Done" : "Edit order"}
    </button>
  );
  const shownIds = capped ? ranking.slice(0, 10) : ranking;
  return (
    <>
      {back}
      <h1>{done ? "Your Ranking" : "Your Board So Far"}</h1>
      {!done && (
        <>
          <div className="rk-sub">{prog.pct}% done. Pick up where you left off any time.</div>
          <div className="rk-row">
            <button className="rk-btn primary big" onClick={() => navigate(`${base}/play`)}>Keep ranking</button>
          </div>
        </>
      )}
      {ranking.length === 0 ? <div className="rk-note">Nothing ranked yet.</div> : (
        <>
          <div className="rk-listhead">
            <span className="rk-done">{done ? `✓ All ${ranking.length} ${cfg.unit} ranked` : `${ranking.length} ${cfg.unit} placed so far`}</span>
            {done && ranking.length > 1 && (
              <span className="rk-listacts">
                {!editing && (
                  <button className="rk-btn small" disabled={sharing !== null} onClick={() => shareImage(ranking.length > 10 ? 10 : 0)}>
                    {sharing !== null ? "Making…" : "Share"}
                  </button>
                )}
                {editBtn}
              </span>
            )}
          </div>
          {editing && <div className="rk-note rk-editnote">Drag the ⠿ handles, or tap one and then tap where it goes.</div>}
          <RankList ids={shownIds} byId={byId} podium drag={editing} onMove={editing ? move : null} />
          {editing && <div className="rk-row">{editBtn}</div>}
          {capped && (
            <button className="rk-btn rk-showall" onClick={() => setShowAll(true)}>Show all {ranking.length}</button>
          )}
        </>
      )}
      {ranking.length >= 2 && <ShareButtons ranking={ranking} byId={byId} cfg={cfg} kind={kind} primary={done} />}
      {ranking.length >= MIN_SUBMIT && <TribeCompare kind={kind} seasons={seasonsOf(ranking, byId)} bySeason={bySeason} cfg={cfg} />}
      {grow && (
        <div className="rk-grow">
          <div className="rk-note">{grow.note}</div>
          <button className="rk-btn primary" onClick={grow.go}>{grow.label}</button>
        </div>
      )}
      <KeepPlaying skip={[base]} />
      <AdSlot id="rank-results-mid" />
      {board}
    </>
  );
}
