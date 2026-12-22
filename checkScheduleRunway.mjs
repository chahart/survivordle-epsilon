// Fails (exit 1) when any game has less than MIN_DAYS of scheduled answers left.
// Usage: node checkScheduleRunway.mjs      (TODAY=YYYY-MM-DD overrides today, for testing)
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const MIN_DAYS = 60;
const DAY = 864e5;
const read = p => JSON.parse(fs.readFileSync(fileURLToPath(new URL(p, import.meta.url)), "utf8"));
const today = process.env.TODAY ? Date.parse(process.env.TODAY) : Date.parse(new Date().toISOString().slice(0, 10));

const survivor = read("./src/shared/yearSchedules.json");
const bbTails = read("./src/shared/bbSchedules.json");
const bbHistLen = {
  classic: read("./src/shared/bbPuzzleHistory.json").length,
  recall: read("./src/shared/bbRecallPuzzleHistory.json").length,
  sandwich: read("./src/shared/bbSandwichSchedule.json").puzzles.length,
};
const bbStart = { classic: Date.UTC(2026, 6, 9), recall: Date.UTC(2026, 6, 9), sandwich: Date.UTC(2026, 6, 10) };

const lastDay = {};
for (const g of Object.keys(survivor)) lastDay[`Survivor ${g}`] = Date.UTC(Math.max(...Object.keys(survivor[g])), 11, 31);
for (const g of Object.keys(bbTails)) lastDay[`Big Brother ${g}`] = bbStart[g] + (bbHistLen[g] + bbTails[g].length - 1) * DAY;

let low = false;
for (const [name, end] of Object.entries(lastDay)) {
  const left = Math.round((end - today) / DAY);
  console.log(`${name}: scheduled through ${new Date(end).toISOString().slice(0, 10)} (${left} days left)`);
  if (left < MIN_DAYS) low = true;
}
if (low) {
  console.error(`\nSchedule runway is under ${MIN_DAYS} days. Extend it:\n  Survivor: node genYearSchedule.mjs all <next year>\n  Big Brother: raise "horizon" in bbScheduleConfig.json, then node genBBSchedule.mjs\nThen run the check scripts and commit.`);
  process.exit(1);
}
