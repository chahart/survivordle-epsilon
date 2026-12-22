import tails from "./bbSchedules.json";

// Answer id for puzzle #N: frozen history first, then the generated tail (genBBSchedule.mjs).
// shortcut: past the end of the tail it wraps (gap = tail length, still over the cooldown), regenerate before then.
export function bbScheduledId(game, history, puzzleNum) {
  const i = puzzleNum - 1;
  if (i >= 0 && i < history.length) return history[i];
  const t = tails[game];
  return t[(((i - history.length) % t.length) + t.length) % t.length]; // positive modulo: pre-launch days still resolve
}
