// Pure maths for the weekly brief. Checked by brief.check.mjs.
const DAY = 864e5;
export const addDays = (d, n) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
/** Monday of the last full Monday-Sunday week before `today` (YYYY-MM-DD). */
export const lastMonday = today => addDays(today, -((new Date(today).getUTCDay() + 6) % 7) - 7);

export const mean = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
const median = a => {
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** "up" / "down" when `now` is outside the range of past weeks AND far from their median:
 *  15% for counts, 5 points for rates. null when normal or fewer than 4 past weeks. */
export function unusual(now, past, { points = false } = {}) {
  if (now == null || past.length < 4) return null;
  const mid = median(past);
  const far = points ? Math.abs(now - mid) > 5 : mid >= 20 && Math.abs(now - mid) > mid * 0.15;
  if (!far) return null;
  if (now > Math.max(...past)) return "up";
  return now < Math.min(...past) ? "down" : null;
}

/** Past weekly values, oldest first, from the first week that had any data. */
export function trimHistory(values) {
  const i = values.findIndex(v => v != null && v !== 0);
  return i < 0 ? [] : values.slice(i).filter(v => v != null);
}

/** Every season/winner trait split into groups, biggest fan-rank gap first.
 *  items: [{ rank, traits: { name: group } }]. Lower avg = fans rank it higher. */
export function trends(items, subject) {
  const names = new Set(items.flatMap(i => Object.keys(i.traits)));
  return [...names].map(name => {
    const groups = new Map();
    for (const i of items) {
      const g = i.traits[name];
      if (g != null) groups.set(g, [...(groups.get(g) || []), i.rank]);
    }
    const rows = [...groups].filter(([, r]) => r.length >= 5)
      .map(([label, r]) => ({ label, avg: mean(r), n: r.length })).sort((a, b) => a.avg - b.avg);
    return { subject, name, rows, gap: rows.length > 1 ? rows.at(-1).avg - rows[0].avg : 0 };
  }).filter(t => t.rows.length > 1).sort((a, b) => b.gap - a.gap);
}
