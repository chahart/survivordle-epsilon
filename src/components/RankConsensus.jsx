import { useEffect, useMemo, useState } from "react";
import { fetchRankLeaderboard } from "../shared/rankApi";
import { TRIBE_HEX, subOf } from "../shared/rank";
import { rp, shareUrl } from "../shared/rankShow";
import { Bar } from "./RankParts";

// /rank/consensus: the crowd's top 5 for each list. "Show all" expands a list, and
// tapping a row opens its card (score, age, starting tribe). Casts live one level down.
// Rough draft: styles are local, the rest reuses Rank's list look (rk-list / rk-item).

const SECTIONS = [
  { kind: "seasons", title: "Best Survivor Seasons" },
  { kind: "winners", title: "Best Survivor Winners" },
  { kind: "returnees", title: "Best Players Who Never Won" },
];

const CSS = `
  .rk-cx .rk-item { cursor: pointer; flex-wrap: wrap; }
  .rk-cx .rk-item .chev { color: var(--text3); font-size: 12px; transition: transform .15s; }
  .rk-cx .rk-item.open .chev { transform: rotate(90deg); }
  .rk-cx .rk-det { flex-basis: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 8px 14px; padding: 8px 0 4px 38px; font-size: 13px; }
  .rk-cx .rk-det small { display: block; color: var(--text3); font-size: 11px; text-transform: uppercase; letter-spacing: .5px; }
  .rk-cx .rk-cxsub { color: var(--text3); font-size: 12px; margin: -4px 0 8px; }
  .rk-cx .rk-det b { font-size: 15px; }
`;

function useBoard(kind) {
  const [data, setData] = useState(undefined); // undefined = loading, null = failed
  useEffect(() => {
    let live = true;
    fetchRankLeaderboard(kind).then(d => { if (live) setData(d); });
    return () => { live = false; };
  }, [kind]);
  return data;
}

const Tribe = ({ name, color }) => (
  <span><span className="rk-swatch" style={{ background: TRIBE_HEX[color] || "#888" }} />{name}</span>
);

// The detail fields for one row. Winners are contestant rows already; a returnee's
// item id is the castaway id, so use their latest appearance; a season lists its starting tribes.
function details(kind, w, contestants) {
  if (kind === "seasons") {
    const cast = contestants.filter(c => c.season === w.season);
    const tribes = [...new Map(cast.map(c => [c.startingTribe, c.tribe_color])).entries()].filter(([n]) => n);
    return [
      ["Starting tribes", tribes.map(([n, c], i) => <span key={n}>{i > 0 && " · "}<Tribe name={n} color={c} /></span>)],
      ["Cast", `${cast.length} players`],
    ];
  }
  const c = kind === "winners" ? w : contestants.filter(x => x.castaway_id === w.id).sort((a, b) => b.season - a.season)[0];
  if (!c) return [];
  return [
    ["Age", c.age ? `${c.age}${kind === "returnees" ? ` (S${c.season})` : ""}` : "-"],
    ["Starting tribe", c.startingTribe ? <Tribe name={c.startingTribe} color={c.tribe_color} /> : "-"],
  ];
}

function Section({ kind, title, items, contestants }) {
  const data = useBoard(kind);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);
  const bySeason = useMemo(() => new Map(items.map(w => [w.season, w])), [items]);
  const rows = data ? data.rows.filter(r => bySeason.has(r.season)) : [];
  const shown = all ? rows : rows.slice(0, 5);

  return (
    <>
      <div className="rk-h2">{title}</div>
      <div className="rk-cxsub">Ranked by fans, {all ? "full list" : "top 5"} · {shareUrl("/consensus")}</div>
      {data === undefined && <ol className="rk-list">{Array.from({ length: 5 }, (_, i) => <li key={i} className="rk-item rk-skel" />)}</ol>}
      {data === null && <div className="rk-note">Leaderboard unavailable right now.</div>}
      {data && !rows.length && (
        <div className="rk-note">{data.total ? `Not enough rankings yet (${data.total} so far).` : "No rankings yet. Be the first!"}</div>
      )}
      {rows.length > 0 && (
        <ol className="rk-list">
          {shown.map((r, i) => {
            const w = bySeason.get(r.season);
            const isOpen = open === w.id;
            const toggle = () => setOpen(isOpen ? null : w.id);
            return (
              <li key={w.id} className={`rk-item${isOpen ? " open" : ""}`} onClick={toggle}
                role="button" tabIndex={0} aria-expanded={isOpen}
                onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}>
                <Bar w={w} />
                <span className="pos">{i + 1}</span>
                <span className="nm">{w.name}<br /><span className="se">{subOf(w)}</span></span>
                <span className="sc">{Math.round(r.score * 100)}</span>
                <span className="chev" aria-hidden="true">▶</span>
                {isOpen && (
                  <div className="rk-det">
                    <div><small>Consensus score</small><b>{Math.round(r.score * 100)}</b></div>
                    {details(kind, w, contestants).map(([k, v]) => <div key={k}><small>{k}</small><b>{v}</b></div>)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {rows.length > 5 && (
        <div className="rk-row">
          <button className="rk-btn small" onClick={() => { setAll(a => !a); setOpen(null); }}>{all ? "Show top 5" : `Show all ${rows.length}`}</button>
        </div>
      )}
    </>
  );
}

export default function RankConsensus({ lists, contestants, navigate }) {
  return (
    <div className="rk-cx">
      <style>{CSS}</style>
      <h1>Consensus</h1>
      <div className="rk-sub">Built from every ranking and daily vote. Updates every few minutes. Score = chance to beat an average pick.</div>
      {SECTIONS.map(s => <Section key={s.kind} {...s} items={lists[s.kind]} contestants={contestants} />)}
      <div className="rk-row">
        <button className="rk-btn" onClick={() => navigate(rp("/consensus/casts"))}>Cast boards (per season) →</button>
      </div>
    </div>
  );
}
