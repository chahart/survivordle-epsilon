// Draws a ranking to a PNG (canvas, text only, no photos) that looks like the
// results screen: the top 3 as tall rows (#1 tinted), the rest as compact rows.
// A 1080x1350 (4:5) card, which shows uncropped in the X and Instagram feeds and
// works in Stories. Lists over 12 put #4 onward in two columns; only very long
// ones (40+) grow taller than 1350.

import { subOf, barColors } from "./rank";
import { inkOn, isSTier, S_LOGO, FLAME_NUDGE, S_DROP } from "./rankTiers";

import { show, shareUrl } from "./rankShow";
const W = 1080;
const PAD = 56;
const HEAD_H = 200; // used by the tier image
const FOOT_H = 110;
const CARD_H = 1350;

function fit(ctx, text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
  return t + "…";
}

const sans = (weight, px) => `${weight} ${px}px 'DM Sans', Arial, sans-serif`;
const bebas = px => `${px}px 'Bebas Neue', Impact, sans-serif`;

// Tribe stripes, one band per color (a season shows each starting tribe).
function stripes(ctx, w, x, y, wd, h) {
  const cols = barColors(w);
  cols.forEach((col, k) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y + (k * h) / cols.length, wd, h / cols.length);
  });
}

// headline: what was ranked ("Survivor: Micronesia"), big. kicker: whose list and
// how much of it ("My top 10 players"), under it.
export async function renderRankImage(ids, byId, { headline = "My Ranking", kicker = "", light = false } = {}) {
  try { await document.fonts.load("64px 'Bebas Neue'"); await document.fonts.load("600 28px 'DM Sans'"); } catch { /* fall back to system fonts */ }

  const list = ids.map(id => byId.get(id)).filter(Boolean);
  const c = {
    bg: light ? "#f5f0e8" : "#1a1a1a",
    row: light ? "#ebe4d6" : "#222222",
    line: light ? "#d8cfbd" : "#303030",
    rule: light ? "#c9bfab" : "#3c3c3c",
    text: light ? "#1a1a1a" : "#f0ede6",
    dim: light ? "#6b6558" : "#8c8c8c",
  };
  const accent = show().accent;

  // ---- Layout first, so the canvas height is known.
  const top = list.slice(0, 3);
  const rest = list.slice(3);
  const cols = list.length > 12 ? 2 : 1;
  const perCol = Math.ceil(rest.length / cols);
  const LIST_Y = 236;
  const TOP_H = 112;
  const GAP = rest.length ? 16 : 0;
  const restY0 = LIST_Y + top.length * TOP_H + GAP;
  const avail = CARD_H - FOOT_H - restY0;
  const maxRow = cols === 1 ? 80 : 64;
  const rowH = perCol ? Math.max(46, Math.min(maxRow, Math.floor(avail / perCol))) : 0;
  const H = Math.max(CARD_H, restY0 + perCol * rowH + FOOT_H);
  // Center the list in any space left over (short lists).
  const slack = Math.max(0, H - FOOT_H - (restY0 + perCol * rowH));
  const dy = Math.floor(slack / 2);

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  // ---- Header: the subject as the headline, shrunk to fit long season names.
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = accent;
  let hs = 100;
  ctx.font = bebas(hs);
  while (hs > 56 && ctx.measureText(headline.toUpperCase()).width > W - 2 * PAD) ctx.font = bebas(--hs);
  ctx.fillText(fit(ctx, headline.toUpperCase(), W - 2 * PAD), W / 2, 124);
  ctx.fillStyle = accent;
  ctx.fillRect(W / 2 - 32, 146, 64, 5);
  if (kicker) {
    ctx.fillStyle = c.text;
    ctx.font = sans(600, 30);
    ctx.fillText(fit(ctx, kicker, W - 2 * PAD), W / 2, 196);
  }

  const x0 = PAD;
  const x1 = W - PAD;

  // ---- Top 3: tall rows, name over subtitle, #1 tinted.
  top.forEach((w, i) => {
    const y = LIST_Y + dy + i * TOP_H;
    ctx.fillStyle = c.row;
    ctx.fillRect(x0, y, x1 - x0, TOP_H);
    if (i === 0) {
      ctx.globalAlpha = light ? 0.14 : 0.12;
      ctx.fillStyle = accent;
      ctx.fillRect(x0, y, x1 - x0, TOP_H);
      ctx.globalAlpha = 1;
    }
    stripes(ctx, w, x0, y, 12, TOP_H);
    ctx.fillStyle = c.line;
    ctx.fillRect(x0, y + TOP_H - 1, x1 - x0, 1);

    const mid = y + TOP_H / 2;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    ctx.fillStyle = accent;
    ctx.font = bebas(68);
    ctx.fillText(String(i + 1), x0 + 66, mid + 4);

    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = c.text;
    ctx.font = sans(700, i === 0 ? 42 : 38);
    ctx.fillText(fit(ctx, w.name, x1 - 28 - (x0 + 120)), x0 + 120, mid + 2);
    ctx.fillStyle = c.dim;
    ctx.font = sans(500, 25);
    ctx.fillText(fit(ctx, subOf(w), x1 - 28 - (x0 + 120)), x0 + 120, mid + 36);
  });
  if (rest.length) {
    ctx.fillStyle = c.rule;
    ctx.fillRect(x0, LIST_Y + dy + top.length * TOP_H + GAP / 2 - 1, x1 - x0, 2);
  }

  // ---- #4 onward: compact rows, one or two columns, filled down then across.
  const colGap = 16;
  const colW = cols === 1 ? x1 - x0 : (x1 - x0 - colGap) / 2;
  const nameSize = Math.round(Math.min(cols === 1 ? 34 : 27, rowH * 0.5));
  const subSize = Math.round(nameSize * 0.76);
  rest.forEach((w, j) => {
    const col = Math.floor(j / perCol);
    const r = j % perCol;
    const cx = x0 + col * (colW + colGap);
    const cx1 = cx + colW;
    const y = restY0 + dy + r * rowH;
    ctx.fillStyle = c.row;
    ctx.fillRect(cx, y, colW, rowH);
    stripes(ctx, w, cx, y, 8, rowH);
    ctx.fillStyle = c.line;
    ctx.fillRect(cx, y + rowH - 1, colW, 1);

    const mid = y + rowH / 2;
    ctx.textBaseline = "middle";
    ctx.textAlign = "right";
    ctx.fillStyle = accent;
    ctx.font = sans(700, nameSize - 2);
    const numW = cols === 1 ? 70 : 62;
    ctx.fillText(String(j + 4), cx + numW, mid);

    // The name wins: if it and the subtitle don't both fit, the subtitle goes.
    const nx = cx + numW + 20;
    const room = cx1 - 18 - nx;
    ctx.font = sans(500, subSize);
    const sub = subOf(w);
    const subW = ctx.measureText(sub).width;
    ctx.font = sans(600, nameSize);
    const showSub = ctx.measureText(w.name).width + 16 + subW <= room;
    if (showSub) {
      ctx.fillStyle = c.dim;
      ctx.font = sans(500, subSize);
      ctx.fillText(sub, cx1 - 18, mid);
    }

    ctx.textAlign = "left";
    ctx.fillStyle = c.text;
    ctx.font = sans(600, nameSize);
    ctx.fillText(fit(ctx, w.name, showSub ? room - subW - 16 : room), nx, mid);
  });

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = accent;
  ctx.font = sans(600, 30);
  ctx.fillText(shareUrl(), W / 2, H - 46);

  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}

// Uses the native share sheet with the image when the device supports it,
// otherwise downloads the PNG.
// Returns "shared" (share sheet), "downloaded" (fallback), or false (cancelled / no image).
export async function shareOrDownloadImage(blob, filename) {
  if (!blob) return false;
  const file = new File([blob], filename, { type: "image/png" });
  try {
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return "shared";
    }
  } catch (e) {
    if (e && e.name === "AbortError") return false; // user closed the sheet
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return "downloaded";
}

// Tier list as a PNG: one row per tier (colored label, then the names as wrapped pills).
// Unplaced items are left out.
export async function renderTierImage(tiers, byId, { title = "My Tier List", subtitle = "", light = false } = {}) {
  try { await document.fonts.load("64px 'Bebas Neue'"); await document.fonts.load("600 24px 'DM Sans'"); } catch { /* fall back to system fonts */ }

  const LAB = 150, PILL_H = 46, GAP = 8, ROW_PAD = 12;
  const c = {
    bg: light ? "#f5f0e8" : "#1a1a1a",
    row: light ? "#ebe4d6" : "#222222",
    pill: light ? "#f5f0e8" : "#2e2e2e",
    text: light ? "#1a1a1a" : "#f0ede6",
    dim: light ? "#6b6558" : "#888888",
  };
  const PILL_FONT = "600 24px 'DM Sans', Arial, sans-serif";
  const maxW = W - 2 * PAD - LAB - 2 * ROW_PAD;

  // Lay the pills out first (needs a context to measure text), so the canvas height is known.
  const measure = document.createElement("canvas").getContext("2d");
  measure.font = PILL_FONT;
  const rows = tiers.map(t => {
    const pills = [];
    let x = 0, line = 0;
    for (const w of t.items.map(id => byId.get(id)).filter(Boolean)) {
      const text = fit(measure, w.name, maxW - 40);
      const pw = measure.measureText(text).width + 34;
      if (x && x + pw > maxW) { x = 0; line++; }
      pills.push({ text, x, line, pw, col: barColors(w)[0] });
      x += pw + GAP;
    }
    return { t, pills, h: 2 * ROW_PAD + (line + 1) * PILL_H + line * GAP };
  });

  // Flame-S mark for the S tier; falls back to the plain letter if it doesn't load.
  const logo = rows.some(r => isSTier(r.t))
    ? await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = S_LOGO; })
    : null;

  const H = HEAD_H + rows.reduce((s, r) => s + r.h + 6, 0) + FOOT_H;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = c.bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = "center";
  ctx.fillStyle = show().accent;
  ctx.font = "88px 'Bebas Neue', Impact, sans-serif";
  ctx.fillText(title.toUpperCase(), W / 2, 112);
  ctx.fillStyle = c.dim;
  ctx.font = "500 26px 'DM Sans', Arial, sans-serif";
  ctx.fillText(subtitle, W / 2, 156);

  let y = HEAD_H;
  ctx.textBaseline = "middle";
  for (const { t, pills, h } of rows) {
    ctx.fillStyle = c.row;
    ctx.fillRect(PAD, y, W - 2 * PAD, h);
    ctx.fillStyle = t.color;
    ctx.fillRect(PAD, y, LAB, h);
    let ty = y + h / 2 + 3;
    if (logo && isSTier(t)) {
      const s = Math.min(h * 1.4, LAB * 1.2); // the flame is ~64% of the image's height
      ctx.save();
      ctx.beginPath();
      ctx.rect(PAD, y, LAB, h);
      ctx.clip();
      ctx.drawImage(logo, PAD + (LAB - s) / 2 + s * FLAME_NUDGE.x, y + (h - s) / 2 + s * FLAME_NUDGE.y, s, s);
      ctx.restore();
      ty += s * S_DROP; // into the flame's round body
    }
    // Same letter for every tier; on the flame it takes the tier's color.
    ctx.fillStyle = logo && isSTier(t) ? t.color : inkOn(t.color);
    ctx.textAlign = "center";
    ctx.font = "56px 'Bebas Neue', Impact, sans-serif";
    ctx.fillText(fit(ctx, (t.name || "?").toUpperCase(), LAB - 16), PAD + LAB / 2, ty);

    ctx.textAlign = "left";
    ctx.font = PILL_FONT;
    for (const p of pills) {
      const px = PAD + LAB + ROW_PAD + p.x;
      const py = y + ROW_PAD + p.line * (PILL_H + GAP);
      ctx.fillStyle = c.pill;
      ctx.fillRect(px, py, p.pw, PILL_H);
      ctx.fillStyle = p.col;
      ctx.fillRect(px, py, 6, PILL_H);
      ctx.fillStyle = c.text;
      ctx.fillText(p.text, px + 20, py + PILL_H / 2 + 1);
    }
    y += h + 6;
  }

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = show().accent;
  ctx.font = "600 28px 'DM Sans', Arial, sans-serif";
  ctx.fillText(shareUrl(), W / 2, H - 46);

  return new Promise(resolve => canvas.toBlob(resolve, "image/png"));
}
