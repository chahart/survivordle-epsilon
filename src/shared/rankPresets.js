// Ready-made pools for a subject screen ("Which seasons?"). Pure: no React, no storage.
// Each preset is { key, label, ids }. The first one is the default (newest first) and
// "all" is always last. Except "all", every preset has at least MIN_POOL items, the
// smallest ranking the consensus accepts, so a preset always counts toward it.

export const MIN_POOL = 10; // must match MIN_SUBMIT in Rank.jsx and rank_submissions.sql

// "Random 10": n items picked at random. The preset carries a first sample; the chip rerolls with randomPool on each tap.
export const randomPool = (items, n = MIN_POOL) => {
  const ids = items.map(w => w.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.slice(0, n);
};

// Slots Random 10 in just before "all" (a subject needs at least MIN_POOL items for it).
const withRandom = (presets, items) => (items.length < MIN_POOL ? presets : [...presets.slice(0, -1), { key: "random", label: "Random 10", ids: randomPool(items) }, presets.at(-1)]);

const keep = presets => presets.filter(p => p.key === "all" || p.ids.length >= MIN_POOL);

// Season ranges, newest first: [first, last]. The newest range (null) runs to the
// newest season in the data, so it grows as seasons are added.
const RANGES = { sv: [[41, null], [31, 40], [21, 30], [1, 20]], bb: [[21, null], [11, 20], [1, 10]] };

function rangePresets(items, showId, seasonOf, label) {
  const latest = Math.max(...items.map(seasonOf));
  return RANGES[showId === "bb" ? "bb" : "sv"].map(([a, b]) => {
    const hi = b ?? latest;
    return { key: `${a}-${b ?? "now"}`, label: label(a, hi), ids: items.filter(w => seasonOf(w) >= a && seasonOf(w) <= hi).map(w => w.id) };
  });
}

// kind: "seasons" | "winners" | "returnees" | "s<N>" (a season's cast).
// items: that subject's items (the same objects the board ranks).
export function presetsFor(kind, items, showId = "sv") {
  const all = { key: "all", label: `All ${items.length}`, ids: items.map(w => w.id) };
  const short = showId === "bb" ? "BB" : "";

  if (kind === "seasons" || kind === "winners") {
    const ranges = rangePresets(items, showId, w => w.season, (a, b) => (a >= 41 ? `${b >= 51 ? "New & Open era" : "New era"} · ${a}–${b}` : `${short}${a}–${b}`));
    return withRandom(keep([...ranges, all]), items);
  }

  if (kind === "returnees") {
    const lastOf = w => Math.max(...w.seasons);
    const ranges = rangePresets(items, showId, lastOf, (a, b) => `${short || "S"}${a}–${b}`); // by last season played
    const veterans = { key: "3x", label: "Played 3+ times", ids: items.filter(w => w.seasons.length >= 3).map(w => w.id) };
    return withRandom(keep([...ranges, veterans, all]), items);
  }

  // A season's cast: everyone, or only the jury and finalists (shorter).
  const jury = { key: "jury", label: "Jury & finalists", ids: items.filter(w => w.finish && w.finish !== "Non-Jury").map(w => w.id) };
  const everyone = { ...all, key: "all", label: `Everyone (${items.length})` };
  return keep(jury.ids.length < items.length ? [everyone, jury] : [everyone]);
}

// The saved choice ({ preset, ids }) resolved against today's presets. A preset key
// that no longer exists falls back to the default; custom ids drop unknown items.
export function resolvePool(saved, presets, items) {
  // custom and random are remembered by their ids (random keeps the same 10 until it is rerolled)
  if ((saved?.preset === "custom" || saved?.preset === "random") && Array.isArray(saved.ids)) {
    const known = new Set(items.map(w => w.id));
    return { preset: saved.preset, ids: saved.ids.filter(id => known.has(id)) };
  }
  const p = presets.find(x => x.key === saved?.preset) || presets[0];
  return { preset: p.key, ids: p.ids };
}
