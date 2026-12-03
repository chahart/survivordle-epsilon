// Launch switches. Flip LAUNCHED to true on launch day: the new look (nav, footer,
// result cards) goes live for everyone and /rank opens without the password.
// Until then the new look shows only on devices that entered the Rank password.
//
// Launch-day checklist (Wed Dec 9), all in one deploy:
//   1. LAUNCHED = true below. This also drops the noindex tag on /rank pages.
//   2. public/sitemap.xml: add /rank, /rank/today, /rank/seasons, /rank/winners,
//      /rank/returnees and /rank/boards (not before: crawlers would hit the password).
//   3. Supabase: rank_consensus_cache.sql has been run (done Dec 2; job id 1).
//   4. After deploy: open survivordle.com/rank on a phone without the password, vote,
//      and paste survivordle.com/rank/today into a chat to check the link preview.
//   5. Jan 1 each year: `node rankSchedule.mjs` (with the other modes' refresh).
import { isRankUnlocked } from "./rankStorage";

export const LAUNCHED = false;

// Big Brother Rank (/bb/rank) stays behind the password after launch until this is true.
export const BB_RANK_LAUNCHED = false;

export const isNewLook = () => LAUNCHED || isRankUnlocked();
