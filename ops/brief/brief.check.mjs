// node ops/brief/brief.check.mjs
import assert from "node:assert/strict";
import { lastMonday, unusual, trimHistory, trends } from "./stats.mjs";

assert.equal(lastMonday("2026-12-21"), "2026-12-14"); // a Monday reports the week just ended
assert.equal(lastMonday("2026-12-27"), "2026-12-14"); // Sunday: current week isn't finished
assert.equal(unusual(50, [100, 110, 90, 105]), "down");
assert.equal(unusual(95, [100, 110, 90, 105]), null);
assert.equal(unusual(50, [100, 110, 90]), null); // too little history
assert.equal(unusual(70, [80, 81, 79, 80], { points: true }), "down");
assert.deepEqual(trimHistory([0, 0, 5, 0, 7]), [5, 0, 7]);
const items = [...Array(12)].map((_, i) => ({ rank: i + 1, traits: { half: i < 6 ? "first" : "second" } }));
assert.equal(trends(items, "x")[0].gap, 6);
console.log("ok");
