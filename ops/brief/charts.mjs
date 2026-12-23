// Phone-sized PNG charts in the visuals_created style: SVG screenshotted by headless Chrome/Edge.
import { writeFileSync, rmSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import assert from "node:assert/strict";

const W = 1080;
export const ORANGE = "#e8742a", BLUE = "#5aaedd";
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const text = (x, y, s, attr = "") => `<text x="${x}" y="${y}" ${attr}>${esc(s)}</text>`;
const rect = (x, y, w, h, fill) => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${h}" rx="6" fill="${fill}"/>`;
const stripe = (x, y, colors, h = 36) => colors.map((c, i) => rect(x, y + i * h / colors.length, 12, h / colors.length, c)).join("");

function save(path, title, sub, height, body) {
  const html = `<!doctype html><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=DM+Sans&display=swap" rel="stylesheet">
<style>body{margin:0;background:#0a0a0a}text{font-family:'DM Sans',sans-serif;fill:#eee;font-size:30px}
.h{font-family:'Bebas Neue';font-size:70px;fill:${ORANGE}}.sub{font-size:26px;fill:#999}.url{font-family:'Bebas Neue';font-size:36px;fill:${ORANGE}}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}">
${text(40, 90, title, 'class="h"')}${text(40, 135, sub, 'class="sub"')}${body}
${text(W - 40, height - 30, "SURVIVORDLE.COM", 'class="url" text-anchor="end"')}</svg>`;
  const browser = [process.env.BROWSER_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/google-chrome"].find(p => p && existsSync(p));
  assert.ok(browser, "set BROWSER_PATH to a Chrome or Edge executable");
  const page = `${path}.html`;
  writeFileSync(page, html);
  rmSync(path, { force: true });
  execFileSync(browser, ["--headless", "--disable-gpu", "--hide-scrollbars", "--virtual-time-budget=10000",
    ...(process.env.CI ? ["--no-sandbox"] : []), `--window-size=${W},${height}`, `--screenshot=${path}`, pathToFileURL(page).href], { stdio: "ignore" });
  rmSync(page);
  assert.ok(existsSync(path), "the browser did not write the image");
  return path;
}

/** days: [{ label, values: [survivor, bb] }] */
export function playsChart(path, days) {
  const max = Math.max(1, ...days.flatMap(d => d.values));
  const step = 1000 / days.length, base = 640;
  let body = rect(40, 160, 24, 24, ORANGE) + text(74, 182, "Survivor") + rect(240, 160, 24, 24, BLUE) + text(274, 182, "Big Brother");
  body += text(W - 40, 182, `peak ${max.toLocaleString("en-US")}`, 'class="sub" text-anchor="end"');
  days.forEach((d, i) => {
    const x = 40 + i * step;
    d.values.forEach((v, j) => {
      const h = v / max * 400;
      body += rect(x + j * step * 0.4 + 4, base - h, step * 0.38, h, [ORANGE, BLUE][j]);
    });
    body += text(x + step * 0.42, base + 32, d.label, 'class="sub" text-anchor="middle" style="font-size:20px"');
  });
  return save(path, "PLAYS PER DAY", "Finished games, last 14 days", 740, body);
}

/** matchups: [{ day, a: { name, colors, votes }, b }] */
export function matchupChart(path, matchups) {
  let body = "";
  matchups.forEach((m, i) => {
    const y = 180 + i * 130, total = m.a.votes + m.b.votes, wa = total ? m.a.votes / total * 1000 : 500;
    const pct = v => (total ? `${Math.round(100 * v / total)}%` : "no votes");
    body += stripe(40, y, m.a.colors) + text(64, y + 29, `${m.a.name}  ${pct(m.a.votes)}`);
    body += stripe(1028, y, m.b.colors) + text(1016, y + 29, `${pct(m.b.votes)}  ${m.b.name}`, 'text-anchor="end"');
    body += rect(40, y + 48, wa - 3, 32, ORANGE) + rect(40 + wa + 3, y + 48, 997 - wa, 32, "#555");
    body += text(540, y + 112, `${m.day} · ${total} votes`, 'class="sub" text-anchor="middle" style="font-size:20px"');
  });
  return save(path, "DAILY MATCHUPS", "How Survivordle players split", 250 + matchups.length * 130, body);
}

/** bars: [{ label, value, note, colors? }]; longer bar = bigger value. */
export function barChart(path, title, sub, bars, { max, diverge = false } = {}) {
  const top = max ?? Math.max(1, ...bars.map(b => Math.abs(b.value)));
  let body = "";
  bars.forEach((b, i) => {
    const y = 180 + i * 90;
    const x0 = diverge ? 600 : 420, span = diverge ? 180 : 500, w = Math.abs(b.value) / top * span;
    body += (b.colors ? stripe(40, y, b.colors, 44) : "") + text(64, y + 33, b.label);
    body += rect(diverge && b.value < 0 ? x0 - w : x0, y, w, 44, diverge ? (b.value < 0 ? "#e0533f" : "#4cae50") : ORANGE);
    body += text(1040, y + 33, b.note, 'class="sub" text-anchor="end"');
  });
  return save(path, title, sub, 250 + bars.length * 90, body);
}
