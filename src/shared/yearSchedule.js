import years from "./yearSchedules.json";

const DAY = 864e5;

// Answer id for puzzle #N. `history` is the frozen 2026 run; later days come from
// that year's schedule (built by genYearSchedule.mjs). startUTC = Date.UTC of puzzle #1.
export function scheduledId(game, history, startUTC, puzzleNum) {
  const i = puzzleNum - 1;
  if (i < history.length) return history[i];
  const d = new Date(startUTC + i * DAY);
  const y = d.getUTCFullYear();
  const g = years[game];
  // shortcut: a year with no schedule yet reuses the latest one, regenerate before Jan 1
  const sched = g[y] ?? g[Math.max(...Object.keys(g))];
  const doy = Math.round((Date.UTC(y, d.getUTCMonth(), d.getUTCDate()) - Date.UTC(y, 0, 1)) / DAY);
  return sched[doy % sched.length];
}
