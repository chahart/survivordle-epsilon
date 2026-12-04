import { useState } from "react";
import { renderRankImage, shareOrDownloadImage } from "./rankImage";
import { track, subjectOf } from "./track";
import { show } from "./rankShow";

// Makes and shares the image: count = top N, or 0 for the whole list.
// busy is the count being made, or null. from: where on the page it was tapped.
export function useShareImage({ ranking, byId, cfg, kind, blind, from }) {
  const [busy, setBusy] = useState(null);
  async function shareImage(count) {
    setBusy(count);
    try {
      const ids = count ? ranking.slice(0, count) : ranking;
      const unit = cfg.unit ? ` ${cfg.unit}` : "";
      const kicker = blind ? `My blind ranking · ${ids.length}${unit}`
        : count ? `My top ${ids.length}${unit}`
        : `My ranking · all ${ids.length}${unit}`;
      const light = !!document.querySelector(".light");
      const blob = await renderRankImage(ids, byId, { headline: cfg.headline || cfg.noun, kicker, light });
      const outcome = await shareOrDownloadImage(blob, count ? `survivor-${kind}-top-${ids.length}.png` : `survivor-${kind}-${blind ? "blind-" : ""}ranking.png`);
      if (outcome) track("rank_share", { surface: blind ? "blind" : "ranking", format: "image", outcome, ...subjectOf(kind), size: ids.length, show: show().id, ...(from && { from }) });
    } finally {
      setBusy(null);
    }
  }
  return [busy, shareImage];
}
