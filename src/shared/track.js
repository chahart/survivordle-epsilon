// Analytics events (GA4 via the gtag snippet in index.html). Never throws, and does
// nothing when gtag is missing (ad and tracker blockers). Event names and params are
// listed in the Rank launch plan; keep params flat and small.
//
// beacon: send with navigator.sendBeacon so the event survives the page closing
// (use it for exit events such as rank_abandon).
export function track(name, params = {}, { beacon = false } = {}) {
  try {
    window.gtag?.("event", name, beacon ? { ...params, transport_type: "beacon" } : params);
  } catch { /* analytics must never break the page */ }
}

// "s50" (a season's cast) -> { subject: "cast", season: 50 }; other kinds pass through.
export function subjectOf(kind) {
  const cast = /^s(\d+)$/.exec(kind || "");
  return cast ? { subject: "cast", season: +cast[1] } : { subject: kind };
}
