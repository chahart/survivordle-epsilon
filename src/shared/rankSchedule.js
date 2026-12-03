// Today's Matchup from the static schedule (rankSchedule.json, made by
// rankSchedule.mjs), falling back to the generated pair for missing days.
// Survivor only; Big Brother Rank still uses the generator.
import schedule from "./rankSchedule.json";
import { matchupFor } from "./rank";
import { show } from "./rankShow";

const byDate = new Map(schedule.matchups.map(m => [m.date, m]));

export const scheduleEntry = day => (show().id === "sv" ? byDate.get(day) : undefined);

export const todaysMatchup = (day, lists) => matchupFor(day, lists, scheduleEntry(day));
