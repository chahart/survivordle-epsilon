import bbPuzzleHistory from "./bbPuzzleHistory.json";
import { bbScheduledId } from "./bbSchedule";

// Flip to true before the production launch deploy to show the countdown page
export const BB_PRELAUNCH = false;
export const BB_LAUNCH = new Date("2026-07-09T04:00:00Z"); // Wed Jul 8 11pm CT (UTC-5)
export const BB_START_DATE = new Date(2026, 6, 9); // Jul 9 2026 = puzzle #1
export const BB_MAX_GUESSES = 8;

export const BB_THRESHOLDS = { season: 2, placement: 3, compWins: 2, age: 5 };

export const BB_COLUMNS = [
  { full: "Season",    short: "Season"   },
  { full: "Placement", short: "Place"    },
  { full: "Gender",    short: "Gender"   },
  { full: "Comp Wins", short: "Comps"    },
  { full: "Returnee",  short: "Returnee" },
  { full: "Age",       short: "Age"      },
];

function compareNumeric(g, a, t) {
  if (g == null || a == null) return { status: "wrong", hint: null };
  if (g === a) return { status: "correct", hint: null };
  return { status: Math.abs(g - a) <= t ? "close" : "wrong", hint: g < a ? "↑" : "↓" };
}

function compareText(g, a) {
  return g === a ? { status: "correct", hint: null } : { status: "wrong", hint: null };
}

export function evaluateBBGuess(guess, answer) {
  return [
    { label: "Season",    displayMain: `S${guess.season}`,            displaySub: guess.seasonName, ...compareNumeric(guess.season,    answer.season,    BB_THRESHOLDS.season) },
    { label: "Placement", displayMain: `#${guess.placement}`,         displaySub: null,             ...compareNumeric(guess.placement, answer.placement, BB_THRESHOLDS.placement) },
    { label: "Gender",    displayMain: guess.gender,                   displaySub: null,             ...compareText(guess.gender,       answer.gender) },
    { label: "Comp Wins", displayMain: String(guess.COMP_wins ?? "?"), displaySub: null,             ...compareNumeric(guess.COMP_wins, answer.COMP_wins, BB_THRESHOLDS.compWins) },
    { label: "Returnee",  displayMain: guess.returnee ? "Yes" : "No",  displaySub: null,             ...compareText(guess.returnee,     answer.returnee) },
    { label: "Age",       displayMain: guess.age ?? "?",               displaySub: null,             ...compareNumeric(guess.age,       answer.age,       BB_THRESHOLDS.age) },
  ];
}

export function getBBPuzzleNumber() {
  const etDateStr = new Date().toLocaleDateString("en-CA", { timeZone: "America/New_York" });
  const [y, m, d] = etDateStr.split("-").map(Number);
  const todayUTC = Date.UTC(y, m - 1, d);
  const startUTC = Date.UTC(BB_START_DATE.getFullYear(), BB_START_DATE.getMonth(), BB_START_DATE.getDate());
  return Math.floor((todayUTC - startUTC) / 86400000) + 1;
}

export function getBBAnswerForPuzzle(houseguests, puzzleNum) {
  const id = bbScheduledId("classic", bbPuzzleHistory, puzzleNum);
  return houseguests.find(c => c.id === id);
}

export function getDailyBBAnswer(houseguests) {
  return getBBAnswerForPuzzle(houseguests, getBBPuzzleNumber());
}

export function getRandomBBAnswer(houseguests) {
  return houseguests[Math.floor(Math.random() * houseguests.length)];
}

export function getDateForBBPuzzle(puzzleNum) {
  const d = new Date(BB_START_DATE);
  d.setDate(BB_START_DATE.getDate() + puzzleNum - 1);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
