// Server-side text for /rank/consensus, for crawlers that don't run JS. The page itself
// loads its lists in the browser; this puts the same top 5 into the HTML (middleware.js
// sends it to bots only, so real visitors pay no extra Supabase calls). Same data and
// order as RankConsensus.jsx: fetchRankLeaderboard rows, filtered to known items.
import { fetchRankLeaderboard } from "./rankApi.js";
import { seasonItems, winnersOf, returneesOf } from "./rank.js";

const LISTS = [
  { kind: "seasons", heading: "Best Survivor seasons, ranked by fans", of: seasonItems, line: w => (/^Survivor \d+$/.test(w.name) ? w.name : `Season ${w.season}: ${w.name}`) },
  { kind: "winners", heading: "Best Survivor winners, ranked by fans", of: winnersOf, line: w => `${w.name} (Season ${w.season}, ${w.seasonName})` },
  { kind: "returnees", heading: "Best Survivor players who never won, ranked by fans", of: returneesOf, line: w => w.name },
];

const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// loadContestants: () => Promise<contestants array>. Returns { html, itemList } or null
// when there is nothing to show yet (no rankings, or a request failed).
export async function consensusPrerender(loadContestants, top = 5) {
  try {
    const contestants = await loadContestants();
    const sections = [];
    for (const l of LISTS) {
      const items = l.of(contestants);
      const bySeason = new Map(items.map(w => [w.season, w]));
      const data = await fetchRankLeaderboard(l.kind);
      const rows = (data?.rows || []).filter(r => bySeason.has(r.season)).slice(0, top);
      if (rows.length) sections.push({ heading: l.heading, lines: rows.map(r => l.line(bySeason.get(r.season))) });
    }
    if (!sections.length) return null;
    const html = [
      "<h1>Best Survivor Seasons and Winners Ranked by Fans</h1>",
      "<p>The Survivordle community's rankings, built from every ranking and daily vote.</p>",
      ...sections.map(s => `<h2>${esc(s.heading)}</h2><ol>${s.lines.map(t => `<li>${esc(t)}</li>`).join("")}</ol>`),
      '<p><a href="/rank">Rank them yourself</a></p>',
    ].join("");
    const first = sections[0];
    const itemList = {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: first.heading,
      itemListOrder: "https://schema.org/ItemListOrderAscending",
      itemListElement: first.lines.map((name, i) => ({ "@type": "ListItem", position: i + 1, name })),
    };
    return { html, itemList };
  } catch {
    return null;
  }
}
