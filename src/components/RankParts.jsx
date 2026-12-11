import { useLocation } from "react-router-dom";
import { MoreTiles } from "./ResultCard";
import { getMoreTiles, rankVotedToday } from "../shared/upNext";
import { useEffect, useMemo, useRef, useState } from "react";
import { fetchRankLeaderboard, fetchRankRaw } from "../shared/rankApi";
import { subOf, barColors, compareToConsensus, consensusRows, withoutRanking, moveItem } from "../shared/rank";
import { getSubmittedSig, getSubmittedAt } from "../shared/rankStorage";
import { show, rp, shareUrl, cap } from "../shared/rankShow";
import { useShareImage } from "../shared/useShareImage";

// Text-only on purpose (no contestant photos). Tribe colors are just an accent.
// A season shows one stripe per starting tribe, the winner's tribe on top.
export function Bar({ w }) {
  const cols = barColors(w);
  const step = 100 / cols.length;
  const bg = `linear-gradient(to bottom, ${cols.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(", ")})`;
  return <span className="rk-bar" style={{ background: bg }} />;
}

export const RANK_CSS = `
  .rk { --rk-accent: #e8742a; max-width: 640px; margin: 0 auto; padding: 8px 4px 40px; color: var(--text); } /* swap this one variable to re-theme (e.g. BB) */
  .rk h1 { font-family: 'Bebas Neue', sans-serif; font-size: 44px; letter-spacing: 2px; text-align: center; margin: 12px 0 4px; color: var(--rk-accent); }
  .rk h1::after { content: ''; display: block; width: 56px; height: 4px; border-radius: 2px; background: var(--rk-accent); margin: 8px auto 0; }
  .rk .rk-sub { text-align: center; color: var(--text3); font-size: 14px; margin-bottom: 18px; }
  .rk-btn { padding: 10px 16px; font-size: 15px; font-weight: 600; border-radius: 8px; border: 1px solid var(--border);
    background: var(--bg3); color: var(--text); cursor: pointer; font-family: inherit; }
  @media (hover: hover) { .rk-btn:hover { background: var(--bg2); border-color: var(--rk-accent); } }
  .rk-btn.primary { background: var(--rk-accent); color: #1a1a1a; border-color: var(--rk-accent); }
  @media (hover: hover) { .rk-btn.primary:hover { filter: brightness(1.08); } }
  .rk-btn.small { padding: 5px 10px; font-size: 13px; font-weight: 500; }
  .rk-btn:disabled { opacity: .4; cursor: default; }
  .rk-row { display: flex; gap: 10px; justify-content: center; flex-wrap: wrap; margin: 10px 0; }
  .rk-q { text-align: center; font-size: 20px; font-weight: 600; margin: 8px 0 14px; }
  .rk-vs { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .rk-pick { position: relative; overflow: hidden; text-align: left; padding: 22px 16px 22px 24px; border-radius: 12px; border: 1px solid var(--border);
    background: var(--bg2); color: var(--text); cursor: pointer; font-family: inherit;
    min-height: 120px; transition: transform .08s, background .12s; }
  @media (hover: hover) { .rk-pick:hover { background: var(--bg3); border-color: var(--rk-accent); } }
  .rk-pick:active { transform: scale(.98); }
  .rk-pick .nm { font-size: 20px; font-weight: 600; line-height: 1.2; }
  .rk-pick .se { font-size: 13px; color: var(--text3); margin-top: 6px; }
  .rk-pick .se.top { margin: 0 0 6px; }
  .rk-list { list-style: none; border: 1px solid var(--rk-accent); border-radius: 10px; overflow: hidden; }
  .rk-item { display: flex; align-items: center; gap: 10px; padding: 9px 12px; border-bottom: 1px solid var(--border2);
    position: relative; padding-left: 18px; background: var(--bg2); font-size: 15px; }
  .rk-bar { position: absolute; left: 0; top: 0; bottom: 0; width: 6px; }
  .rk-item:last-child { border-bottom: none; }
  .rk-item .pos { width: 28px; text-align: right; color: var(--rk-accent); font-weight: 700; font-variant-numeric: tabular-nums; }
  .rk-item .nm { flex: 1; font-weight: 600; }
  .rk-item .se { color: var(--text3); font-size: 12px; }
  .rk-item .sc { color: var(--rk-accent); font-weight: 600; font-size: 13px; font-variant-numeric: tabular-nums; }
  .rk-item .mv { display: flex; gap: 4px; }
  .rk-h2 { font-family: 'Bebas Neue', sans-serif; font-size: 26px; letter-spacing: 1.5px; margin: 26px 0 8px; color: var(--rk-accent); }
  .rk-label { color: var(--text3); font-size: 11px; font-weight: 700; letter-spacing: 1.2px; text-transform: uppercase; margin: 14px 0 6px; }
  .rk-link { background: none; border: none; color: var(--rk-accent); font-size: 12px; text-decoration: underline;
    cursor: pointer; font-family: inherit; padding: 2px; }
  .rk-chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 6px; margin: 10px 0 16px; }
  .rk-chip { text-align: left; padding: 7px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg2);
    color: var(--text3); font-size: 13px; cursor: pointer; font-family: inherit; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rk-chip b { color: var(--text2); margin-right: 3px; }
  @media (hover: hover) { .rk-chip:hover { border-color: var(--rk-accent); } }
  .rk-chip.on { border-color: var(--rk-accent); box-shadow: inset 0 0 0 1px var(--rk-accent); color: var(--text); font-weight: 700; }
  .rk-chip.on b { color: var(--rk-accent); }
  .rk-big { display: block; width: 100%; text-align: left; padding: 22px 18px; margin: 12px 0; border-radius: 12px;
    border: 1px solid var(--border); background: var(--bg2); color: var(--text); cursor: pointer; font-family: inherit; }
  .rk-big { border-left: 6px solid var(--rk-accent); }
  @media (hover: hover) { .rk-big:hover { background: var(--bg3); border-color: var(--rk-accent); } }
  .rk-big .t { font-family: 'Bebas Neue', sans-serif; font-size: 32px; letter-spacing: 1.5px; color: var(--rk-accent); }
  .rk-big .d { color: var(--text3); font-size: 14px; margin-top: 2px; }
  .rk-static { cursor: default; min-height: 0; }
  @media (hover: hover) { .rk-static:hover { background: var(--bg2); border-color: var(--border); } }
  .rk-static:active { transform: none; }
  .rk-flip { perspective: 900px; }
  .rk-flip-in { display: grid; transform-style: preserve-3d; transition: transform .5s cubic-bezier(.3, .7, .2, 1); }
  .rk-flip-in.open { transform: rotateY(180deg); }
  .rk-flip-in > * { grid-area: 1 / 1; backface-visibility: hidden; -webkit-backface-visibility: hidden; }
  .rk-flip-in > .front { transform: rotateY(180deg); }
  .rk-back { display: flex; align-items: center; justify-content: center; background: var(--rk-accent); border-color: var(--rk-accent);
    color: #1a1a1a; font-family: 'Bebas Neue', sans-serif; font-size: 64px; }
  @media (hover: hover) { .rk-back:hover { background: var(--rk-accent); border-color: var(--rk-accent); } }
  @media (prefers-reduced-motion: reduce) { .rk-flip-in { transition: none; } }
  .rk-slot { flex: 1; text-align: left; background: none; border: 1px dashed var(--border); border-radius: 6px; padding: 6px 10px;
    color: var(--text3); font-family: inherit; font-size: 14px; cursor: pointer; }
  @media (hover: hover) { .rk-slot:hover:not(:disabled) { border-color: var(--rk-accent); color: var(--text); } }
  .rk-slot:disabled { cursor: default; opacity: .5; }
  .rk-tent { outline: 2px solid var(--rk-accent); outline-offset: -2px; }
  .rk-grip { cursor: grab; touch-action: none; user-select: none; color: var(--text3); font-size: 20px; padding: 0 4px; }
  .rk-drag { background: var(--bg3); outline: 2px solid var(--rk-accent); outline-offset: -2px; }
  .rk-seg { display: inline-flex; border: 1px solid var(--border); border-radius: 8px; overflow: hidden; }
  .rk-seg button { padding: 9px 18px; border: none; background: var(--bg3); color: var(--text); cursor: pointer; font-family: inherit; font-size: 15px; font-weight: 600; }
  .rk-seg button.on { background: var(--rk-accent); color: #1a1a1a; }
  .rk-note { color: var(--text3); font-size: 13px; text-align: center; margin: 10px 0; }
  /* ---- Tier list menus: one uniform tile, any number of lists ---- */
  .rk-hrow { display: flex; align-items: baseline; justify-content: space-between; margin: 26px 0 8px; }
  .rk-hrow .rk-h2 { margin: 0; }
  .rk-strip { display: flex; gap: 10px; overflow-x: auto; scroll-snap-type: x mandatory; padding: 2px 2px 12px; scrollbar-width: thin; }
  .rk-tile { flex: 0 0 148px; height: 108px; scroll-snap-align: start; display: flex; flex-direction: column; justify-content: space-between; gap: 4px;
    text-align: left; padding: 11px 12px; border-radius: 12px; border: 1px solid var(--border); border-top: 4px solid var(--rk-accent);
    background: var(--bg2); color: var(--text); cursor: pointer; font-family: inherit; box-shadow: 0 3px 0 var(--border2);
    transition: transform .14s var(--rk-out), box-shadow .14s var(--rk-out), background .12s; }
  @media (hover: hover) { .rk-tile:hover { background: var(--bg3); transform: translateY(-2px); box-shadow: 0 5px 0 var(--border2); } }
  .rk-tile:active { transform: translateY(2px) scale(.98, .96); box-shadow: 0 1px 0 var(--border2); }
  .rk-tile .k { font-size: 10px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--text3);
    white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .rk-tile .t { flex: 1; font-family: 'Bebas Neue', sans-serif; font-size: 22px; letter-spacing: 1px; line-height: 1.05; color: var(--rk-accent);
    display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
  .rk-tile .p { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--text3); font-variant-numeric: tabular-nums; }
  .rk-tile .bar { flex: 1; height: 4px; border-radius: 2px; background: var(--bg3); overflow: hidden; }
  .rk-tile .bar i { display: block; height: 100%; background: var(--rk-accent); }
  .rk-tile.more { border-style: dashed; border-top: 4px dashed var(--rk-accent); background: none; justify-content: center; }
  .rk-tile.more .t { flex: 0; }
  .rk-tilegrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; margin-bottom: 8px; }
  .rk-tilegrid .rk-tile { flex: none; }
  .rk-chip small { color: var(--rk-accent); font-weight: 700; }
  .rk-chip.none small { color: var(--text3); font-weight: 400; }
  .rk-chip.none { opacity: .7; }
  .rk-chip small.mk { display: block; font-size: 11px; margin-top: 2px; }
  .rk-tribe { padding: 16px; border-radius: 12px; border: 1px solid var(--rk-accent); background: var(--bg2); text-align: center; }
  .rk-tribe .pct { font-family: 'Bebas Neue', sans-serif; font-size: 56px; line-height: 1; color: var(--rk-accent); }
  .rk-tribe .rk-note { margin: 4px 0 10px; }
  .rk-tribe .take { font-size: 15px; margin: 6px 0; }
  .rk-split { display: grid; gap: 8px; margin: 14px 0; }
  .rk-split .side { position: relative; overflow: hidden; display: flex; justify-content: space-between; gap: 10px; padding: 12px 14px;
    border-radius: 10px; border: 1px solid var(--border); background: var(--bg2); font-weight: 600; }
  .rk-split .side.mine { border-color: var(--rk-accent); }
  .rk-split .side i { position: absolute; inset: 0 auto 0 0; background: var(--rk-accent); opacity: .22; transition: width .5s var(--rk-out, ease); }
  .rk-split .side span { position: relative; }

  /* ---- Motion and feel. Everything interactive is under 300ms; the most-used
     actions (picking a matchup, placing a name) get the least animation. ---- */
  .rk { --rk-out: cubic-bezier(.2, .8, .2, 1); --rk-spring: cubic-bezier(.34, 1.56, .64, 1); --rk-deep: #b3541a; }
  /* Depth: buttons and cards sit on a ledge and press down into it (squash on press). */
  .rk-btn { box-shadow: 0 2px 0 var(--border2); transition: transform .12s var(--rk-out), box-shadow .12s var(--rk-out), background .12s, border-color .12s, filter .12s; }
  .rk-btn.primary { box-shadow: 0 2px 0 var(--rk-deep); }
  .rk-btn:active:not(:disabled) { transform: translateY(2px) scale(.97, .94); box-shadow: 0 0 0 transparent; }
  .rk-btn.big { padding: 14px 28px; font-size: 17px; min-width: 220px; }
  .rk-btn.small { min-height: 32px; min-width: 32px; }
  .rk-pop { animation: rk-pop .26s var(--rk-spring); }
  .rk-big, .rk-pick { box-shadow: 0 3px 0 var(--border2); transition: transform .14s var(--rk-out), box-shadow .14s var(--rk-out), background .12s, border-color .12s, opacity .14s; }
  /* Lifts only where hover exists; on touch they'd stick after a tap (iOS). */
  @media (hover: hover) { .rk-big:hover, .rk-pick:not(.rk-static):hover { transform: translateY(-2px); box-shadow: 0 5px 0 var(--border2); } }
  .rk-big:active, .rk-pick:not(.rk-static):active { transform: translateY(2px) scale(.985, .96); box-shadow: 0 1px 0 var(--border2); }
  /* Hit areas reach past what you can see. */
  .rk-link, .rk-grip { position: relative; }
  /* Back: a real button, same spot (top left) on every Rank screen. 44px tall for
     thumbs (Fitts), a pressable ledge like every other button here (consistency),
     and the arrow in the accent so it's found at a glance. */
  .rk-backbtn { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 16px 0 12px; margin: 2px 0 8px;
    border-radius: 10px; border: 1px solid var(--border); background: var(--bg2); color: var(--text); cursor: pointer;
    font-family: inherit; font-size: 14px; font-weight: 600; box-shadow: 0 2px 0 var(--border2);
    transition: transform .12s var(--rk-out), box-shadow .12s var(--rk-out), background .12s, border-color .12s; }
  .rk-backbtn::before { content: '←'; color: var(--rk-accent); font-size: 18px; font-weight: 700; line-height: 1; }
  @media (hover: hover) { .rk-backbtn:hover { background: var(--bg3); border-color: var(--rk-accent); } }
  .rk-backbtn:active { transform: translateY(2px) scale(.97, .94); box-shadow: 0 0 0 transparent; }
  .rk-backbtn:focus-visible { outline: 2px solid var(--rk-accent); outline-offset: 2px; }
  .rk-link::after, .rk-grip::after { content: ''; position: absolute; inset: -9px; }
  /* Front page and board home: a few big chunks instead of a long scroll. */
  .rk-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; margin: 14px 0; }
  .rk-cards .rk-big { margin: 0; height: 100%; }
  .rk-cards .rk-big .t { font-size: 28px; }
  /* Matchup: the pair arrives together, the pick pops and the other one steps back. */
  .rk-vs .rk-pick { animation: rk-rise .18s var(--rk-out) backwards; }
  .rk-vs .rk-pick.won { animation: rk-win .2s var(--rk-spring) forwards; border-color: var(--rk-accent); background: var(--bg3); }
  .rk-vs .rk-pick.lost { opacity: .3; transform: scale(.97); }
  .rk-prog { height: 6px; border-radius: 3px; background: var(--bg3); overflow: hidden; margin: 6px 0 4px; }
  .rk-prog i { display: block; height: 100%; border-radius: 3px; background: var(--rk-accent); transition: width .28s var(--rk-out); }
  /* Lists rise in once, top first; a dragged row lifts off the page. */
  .rk-list.enter .rk-item { animation: rk-rise .28s var(--rk-out) backwards; animation-delay: calc(min(var(--i), 14) * 22ms); }
  .rk-item { transition: background .12s; }
  .rk-drag { position: relative; z-index: 1; box-shadow: 0 6px 18px var(--shadow); }
  .rk-skel { height: 40px; background: linear-gradient(90deg, var(--bg2) 25%, var(--bg3) 50%, var(--bg2) 75%); background-size: 200% 100%; animation: rk-shimmer 1.1s linear infinite; }
  .rk-deal { animation: rk-deal .24s var(--rk-out); }

  /* ---- Tier lists ---- */
  .rk-tiers { display: grid; gap: 6px; user-select: none; -webkit-user-select: none; margin: 12px 0; }
  .rk-tier { display: flex; min-height: 58px; border-radius: 10px; overflow: hidden; background: var(--bg2); border: 1px solid var(--border2);
    transition: border-color .12s, background .12s, transform .12s var(--rk-out); }
  .rk-tier .lab { flex: 0 0 68px; display: flex; align-items: center; justify-content: center; border: none; padding: 4px;
    font-family: 'Bebas Neue', sans-serif; font-size: 30px; letter-spacing: 1px; line-height: 1; cursor: inherit; overflow-wrap: anywhere; text-align: center; }
  .rk-tier .its, .rk-tray { flex: 1; display: flex; flex-wrap: wrap; gap: 6px; padding: 8px; align-content: flex-start; }
  .rk-tray { min-height: 58px; border-radius: 10px; border: 1px dashed var(--border); user-select: none; -webkit-user-select: none; }
  .rk-tray .rk-note { margin: auto; }
  .rk-tiers.aiming .rk-tier { cursor: pointer; border-color: var(--border); }
  .rk-tier.over, .rk-tray.over { border-color: var(--rk-accent); background: var(--bg3); transform: scale(1.01); }
  @media (hover: hover) { .rk-tiers.aiming .rk-tier:hover { border-color: var(--rk-accent); background: var(--bg3); transform: scale(1.01); } }
  .rk-tiers.aiming .lab { animation: rk-nudge .3s var(--rk-out); }
  .rk-tchip { position: relative; overflow: hidden; padding: 7px 10px 7px 14px; border-radius: 7px; border: 1px solid var(--border); background: var(--bg3);
    color: var(--text); font-family: inherit; font-size: 14px; font-weight: 600; cursor: pointer; box-shadow: 0 2px 0 var(--border2);
    transition: transform .12s var(--rk-out), box-shadow .12s, border-color .12s, opacity .12s; }
  .rk-tchip::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 5px; background: var(--c, #888); }
  .rk-tchip small { color: var(--text3); font-weight: 500; font-size: 11px; margin-left: 6px; }
  @media (hover: hover) { .rk-tchip:hover { border-color: var(--rk-accent); } }
  .rk-tchip:active { transform: scale(.96, .93); }
  .rk-tchip.sel { border-color: var(--rk-accent); box-shadow: 0 0 0 2px var(--rk-accent); transform: translateY(-2px) scale(1.04); }
  .rk-tchip.land { animation: rk-land .26s var(--rk-spring); }
  .rk-tchip.lifted { opacity: .3; }
  .rk-ghost { position: fixed; z-index: 50; pointer-events: none; transform: translate(-50%, -50%) rotate(-4deg) scale(1.08); box-shadow: 0 10px 24px var(--shadow); border-color: var(--rk-accent); }
  .rk-tbtns { display: flex; gap: 8px; justify-content: center; flex-wrap: wrap; margin: 14px 0; }
  .rk-tbtns { --logo: 58px; }
  .rk-tbtns button { min-width: 52px; min-height: 52px; padding: 6px 12px; border: none; border-radius: 10px; cursor: pointer;
    font-family: 'Bebas Neue', sans-serif; font-size: 26px; letter-spacing: 1px; box-shadow: 0 3px 0 rgba(0, 0, 0, .35);
    transition: transform .12s var(--rk-out), box-shadow .12s; }
  @media (hover: hover) { .rk-tbtns button:hover { transform: translateY(-2px); box-shadow: 0 5px 0 rgba(0, 0, 0, .35); } }
  .rk-tbtns button:active { transform: translateY(3px) scale(.96, .92); box-shadow: none; }
  /* Docked under the sticky nav (54px), not at the bottom: the mobile anchor ad lives there. */
  .rk-dock { position: fixed; left: 50%; top: 62px; z-index: 40; transform: translateX(-50%); width: min(600px, calc(100vw - 16px));
    padding: 10px 10px 2px; border-radius: 14px; border: 1px solid var(--rk-accent); background: var(--bg2); box-shadow: 0 10px 30px var(--shadow);
    animation: rk-dock .2s var(--rk-out); }
  .rk-dock .who { text-align: center; font-weight: 700; font-size: 15px; }
  .rk-dock .rk-tbtns { margin: 8px 0; }
  .rk-tedit { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 10px 12px; margin: 8px 0; border-radius: 10px;
    background: var(--bg2); border: 1px solid var(--border2); border-left: 8px solid var(--c); }
  .rk-tedit > input { width: 110px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); background: var(--bg3); color: var(--text);
    font-family: inherit; font-size: 16px; font-weight: 700; }
  .rk-tedit > input:focus { outline: none; border-color: var(--rk-accent); }
  .rk-tedit .sw { display: flex; gap: 6px; align-items: center; flex: 1; flex-wrap: wrap; }
  .rk-tedit .sw button { position: relative; width: 24px; height: 24px; border-radius: 50%; border: 2px solid transparent; cursor: pointer; padding: 0; transition: transform .12s var(--rk-spring); }
  .rk-tedit .sw button::after { content: ''; position: absolute; inset: -5px; }
  @media (hover: hover) { .rk-tedit .sw button:hover { transform: scale(1.15); } }
  .rk-tedit .sw button.on { border-color: var(--text); transform: scale(1.15); }
  .rk-tedit .sw input { width: 30px; height: 28px; padding: 0; border: none; background: none; cursor: pointer; }
  .rk-tedit .mv { display: flex; gap: 4px; }

  @keyframes rk-rise { from { opacity: 0; transform: translateY(8px); } }
  @keyframes rk-win { 40% { transform: scale(1.06, 1.03); } to { transform: scale(1.03); } }
  @keyframes rk-pop { 0% { transform: scale(.92, .88); } 60% { transform: scale(1.06, 1.08); } }
  @keyframes rk-land { 0% { transform: translate(-8px, -12px) rotate(-5deg) scale(1.12); } 55% { transform: translate(1px, 2px) rotate(1deg) scale(.95, .9); } }
  @keyframes rk-deal { from { opacity: 0; transform: translate(28px, -10px) rotate(4deg); } }
  @keyframes rk-nudge { 40% { transform: scale(1.08); } }
  @keyframes rk-dock { from { opacity: 0; transform: translate(-50%, -16px); } }
  @keyframes rk-shimmer { to { background-position: -200% 0; } }
  @media (prefers-reduced-motion: reduce) {
    .rk *, .rk *::before, .rk *::after { animation: none !important; transition: none !important; }
  }
  @media (max-width: 480px) {
    .rk-vs { grid-template-columns: 1fr; }
    .rk-pick { min-height: 90px; padding: 16px 14px 16px 22px; }
    .rk-item .se { display: none; }
    .rk-tier .lab { flex-basis: 54px; font-size: 26px; --logo: 54px; }
    .rk-btn.big { width: 100%; }
  }

  /* ---- Site-matched sizing (Nov 2026). Brings Rank down to the scale of the rest
     of the site: 14px body, small caps section labels, 36-44px controls.
     Delete this block to revert. ---- */
  .rk { padding: 4px 0 40px; }
  .rk h1 { font-size: 34px; margin: 8px 0 2px; }
  .rk h1::after { width: 40px; height: 3px; margin-top: 6px; }
  .rk .rk-sub { font-size: 13px; margin-bottom: 14px; }
  .rk-h2 { font: 600 11px 'DM Sans', sans-serif; letter-spacing: 1.4px; text-transform: uppercase; color: var(--text2);
    display: flex; align-items: center; gap: 8px; margin: 22px 0 10px; }
  .rk-h2::before { content: ''; width: 6px; height: 6px; border-radius: 50%; background: var(--rk-accent); }
  .rk-hrow { align-items: center; margin: 22px 0 10px; }
  .rk-link { font-size: 12.5px; font-weight: 600; text-decoration: none; }
  .rk-link:hover { text-decoration: underline; }
  .rk-q { font-size: 17px; margin: 6px 0 12px; }
  .rk-note { font-size: 12.5px; }

  .rk-btn { min-height: 40px; padding: 0 16px; font-size: 14px; border-radius: 10px; border-color: var(--border2); background: var(--bg2); }
  .rk-btn.primary { color: #fff; }
  .rk-btn.big { min-height: 48px; padding: 0 24px; font-size: 15px; min-width: 200px; }
  .rk-btn.small { min-height: 32px; padding: 0 10px; font-size: 12.5px; }
  .rk-backbtn { min-height: 36px; padding: 0 12px 0 10px; font-size: 13px; border-color: var(--border2); margin: 0 0 6px; }
  .rk-backbtn::before { font-size: 15px; }

  .rk-seg { gap: 2px; padding: 3px; border-radius: 11px; background: var(--bg2); border: 1px solid var(--border2); }
  .rk-seg button { min-height: 36px; padding: 0 16px; border-radius: 8px; background: none; color: var(--text2); font-size: 13px; }
  .rk-seg button:hover { color: var(--text); }
  .rk-seg button.on { background: var(--rk-accent); color: #fff; }

  .rk-big { padding: 14px 16px; margin: 10px 0; border-left-width: 3px; border-color: var(--border2); border-left-color: var(--rk-accent); }
  .rk-big .t, .rk-cards .rk-big .t { font: 600 15px 'DM Sans', sans-serif; letter-spacing: 0; color: var(--text); }
  .rk-big .d { font-size: 12.5px; }
  .rk-cards { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 8px; margin: 10px 0; }

  .rk-vs { gap: 8px; }
  .rk-pick { min-height: 96px; padding: 14px 14px 14px 20px; border-color: var(--border2); }
  .rk-pick .nm { font-size: 16px; }
  .rk-pick .se { font-size: 12.5px; margin-top: 4px; }
  .rk-back { font-size: 48px; }

  .rk-list { border-color: var(--border2); border-radius: 12px; }
  .rk-item { font-size: 14px; padding: 8px 12px 8px 18px; }
  .rk-item .pos { width: 24px; }
  .rk-split .side { padding: 10px 12px; font-size: 14px; border-color: var(--border2); }
  .rk-tribe { border-color: var(--border2); }
  .rk-tribe .pct { font-size: 44px; }
  .rk-tribe .take { font-size: 14px; }

  .rk-tile { flex-basis: 136px; height: 96px; border-color: var(--border2); border-top-width: 3px; box-shadow: none; }
  .rk-tile:hover { box-shadow: none; }
  .rk-tile .t { font-size: 18px; }
  .rk-tilegrid { grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); gap: 8px; }

  .rk-tier { min-height: 52px; }
  .rk-tier .lab { flex-basis: 56px; font-size: 24px; }
  .rk-tray { min-height: 52px; }
  .rk-tchip { font-size: 13px; padding: 6px 9px 6px 13px; }
  .rk-tbtns button { min-width: 44px; min-height: 44px; font-size: 22px; }
  .rk-dock .who { font-size: 14px; }

  /* Tier gallery: casts as a dense grid of rows */
  .rk-tilegrid { grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); }
  .rk-casts { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 6px; margin-bottom: 6px; }
  .rk-cast { display: grid; grid-template-columns: 34px 1fr; grid-template-rows: auto auto; column-gap: 10px; row-gap: 2px; align-items: center;
    text-align: left; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border2); background: var(--bg2);
    color: var(--text); cursor: pointer; font-family: inherit; transition: border-color .12s, background .12s, transform .12s var(--rk-out); }
  @media (hover: hover) { .rk-cast:hover { border-color: var(--rk-accent); background: var(--bg3); } }
  .rk-cast:active { transform: scale(.98); }
  .rk-cast .n { grid-row: 1 / span 2; display: flex; align-items: center; justify-content: center; height: 34px; border-radius: 8px;
    font: 400 20px/1 'Bebas Neue', sans-serif; color: var(--rk-accent); background: color-mix(in srgb, var(--rk-accent) 14%, transparent); }
  .rk-cast .t { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .rk-cast .p { display: flex; align-items: center; gap: 6px; font-size: 11px; color: var(--text3); font-variant-numeric: tabular-nums; }
  .rk-cast .bar { flex: 1; height: 3px; border-radius: 2px; background: var(--bg3); overflow: hidden; }
  .rk-cast .bar i { display: block; height: 100%; background: var(--rk-accent); }

  @media (max-width: 480px) {
    .rk-casts { grid-template-columns: 1fr 1fr; }
    .rk h1 { font-size: 30px; }
    .rk-pick { min-height: 76px; padding: 12px 12px 12px 18px; }
    .rk-tier .lab { flex-basis: 48px; font-size: 22px; }
    .rk-btn.big { min-width: 0; }
  }

  /* ---- Rank home and subject screens (launch, Dec 2026) ---- */
  .rk-subjects { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0 0 6px; }
  .rk-subject { display: flex; flex-direction: column; justify-content: center; gap: 3px; min-height: 72px; padding: 12px 14px; text-align: left;
    border-radius: 12px; border: 1px solid var(--border2); border-top: 3px solid var(--rk-accent); background: var(--bg2); color: var(--text);
    cursor: pointer; font-family: inherit; touch-action: manipulation; transition: transform .12s var(--rk-out), border-color .12s; }
  .rk-subject:active { transform: scale(.97); }
  @media (hover: hover) { .rk-subject:hover { border-color: var(--rk-accent); } }
  .rk-subject.new { grid-column: 1 / -1; min-height: 0; border-color: var(--rk-accent); box-shadow: inset 0 0 0 1px var(--rk-accent); }
  .rk-chip.new { border-color: var(--rk-accent); }
  .rk-subject .t { font-size: 15px; font-weight: 700; }
  .rk-subject .d { font-size: 12px; color: var(--text3); }
  .rk-subject .d.go { color: var(--rk-accent); font-weight: 600; }

  .rk-ask { text-align: center; font-size: 14px; font-weight: 600; margin: 6px 0 10px; }
  .rk-presets { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-bottom: 14px; }
  .rk-preset { min-height: 40px; padding: 0 14px; border-radius: 999px; border: 1px solid var(--border2); background: var(--bg2); color: var(--text2);
    font: 600 13px 'DM Sans', sans-serif; cursor: pointer; touch-action: manipulation; transition: background .12s, border-color .12s, color .12s; }
  .rk-preset.on { background: var(--rk-accent); border-color: var(--rk-accent); color: #fff; }
  .rk-count { text-align: center; padding: 10px 12px; border-radius: 10px; background: var(--bg2); border: 1px solid var(--border2);
    font-size: 14px; color: var(--text2); font-variant-numeric: tabular-nums; }
  .rk-count b { color: var(--text); }
  .rk-startbar.sticky { position: sticky; top: 54px; z-index: 5; padding: 8px 0 2px; background: var(--bg); }
  .rk-picker { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 6px; margin: 6px 0 16px; }
  .rk-picker .rk-chip { min-height: 40px; }

  .rk-more { margin: 18px 0 4px; border: 1px solid var(--border2); border-radius: 12px; background: var(--bg2); }
  .rk-more > summary { list-style: none; display: flex; align-items: center; justify-content: space-between; min-height: 46px; padding: 0 14px;
    font-size: 14px; font-weight: 600; cursor: pointer; }
  .rk-more > summary::-webkit-details-marker { display: none; }
  .rk-more > summary::after { content: '▾'; color: var(--rk-accent); transition: transform .15s var(--rk-out); }
  .rk-more[open] > summary::after { transform: rotate(180deg); }
  .rk-more .rk-cards { margin: 0; padding: 0 10px 4px; }
  .rk-more .rk-big:disabled { opacity: .45; cursor: default; }
  .rk-seg.fill { display: flex; width: 100%; }
  .rk-seg.fill button { flex: 1; padding: 0 6px; }

  /* ---- Play, results and the daily poll (launch) ---- */
  .rk-armed { border-color: #c0504a !important; color: #ec8a84 !important; }
  /* Play: back and progress share one row so the cards sit higher, clear of the
     bottom of the screen (anchor ad + floating video zone). */
  .rk-playhead { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-bottom: 4px; }
  .rk-playhead .rk-backbtn { margin: 0; }
  .rk-pct { font-size: 13px; font-weight: 700; color: var(--rk-accent); font-variant-numeric: tabular-nums; }
  .rk-vs .rk-pick { touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
  .rk-playfoot { display: flex; justify-content: space-between; gap: 8px; margin-top: 14px; }
  .rk-playfoot .rk-btn { flex: 1; }

  .rk-done { text-align: center; font-size: 13px; font-weight: 600; color: var(--rk-accent); margin: 6px 0 14px; }
  /* Results: one list, the whole ranking visible. The top 3 are taller rows at the
     head of the same list, so the eye runs straight on from #3 to #4. */
  .rk-listhead { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin: 6px 0 8px; min-height: 32px; }
  .rk-listhead .rk-done { margin: 0; }
  .rk-btn.small.on { border-color: var(--rk-accent); color: var(--rk-accent); }
  .rk-listacts { display: flex; gap: 6px; flex-shrink: 0; }
  .rk-list.podium .rk-item.top { padding: 12px 14px 12px 22px; gap: 12px; }
  .rk-list.podium .rk-item.top .rk-bar { width: 8px; }
  .rk-list.podium .rk-item.top .pos { font: 400 30px/1 'Bebas Neue', sans-serif; width: 26px; text-align: center; }
  .rk-list.podium .rk-item.top1 { background: color-mix(in srgb, var(--rk-accent) 10%, var(--bg2)); }
  .rk-list.podium .rk-item.top3 { border-bottom: 2px solid var(--border); }
  .rk-item .stack { flex: 1; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .rk-item .stack .nm { font-size: 16px; font-weight: 700; }
  .rk-item .stack .se { display: block; font-size: 12px; }
  .rk-list.podium .rk-item.top1 .stack .nm { font-size: 18px; }
  .rk-showall { display: block; width: 100%; margin-top: 6px; }
  .rk-editnote { margin: 0 0 8px; }
  /* Editable lists: a 44px drag handle, tap-to-pick rows. */
  .rk-grip { display: inline-flex; align-items: center; justify-content: center; min-width: 40px; min-height: 44px; margin: -8px 0 -8px -8px; }
  .rk-item.tap { cursor: pointer; -webkit-tap-highlight-color: transparent; }
  .rk-item.rk-sel { background: var(--bg3); outline: 2px solid var(--rk-accent); outline-offset: -2px; }
  .rk-list.moving .rk-item:not(.rk-sel) .pos { color: var(--text3); }
  .rk-item .mv .rk-btn.small { min-width: 40px; min-height: 36px; }
  .rk-grow { margin: 14px 0; padding: 14px; border-radius: 12px; border: 1px dashed var(--rk-accent); background: var(--bg2); text-align: center; }
  .rk-grow .rk-note { margin: 0 0 10px; }

  /* Subject screen: every way to rank as a card with a drawing, two across. */
  .rk-methods { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 0 0 6px; }
  .rk-method { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; padding: 10px 10px 12px; text-align: left;
    border-radius: 12px; border: 1px solid var(--border2); background: var(--bg2); color: var(--text); font-family: inherit; cursor: pointer;
    box-shadow: 0 2px 0 var(--border2); touch-action: manipulation; -webkit-tap-highlight-color: transparent;
    transition: transform .12s var(--rk-out), border-color .12s, box-shadow .12s; }
  button.rk-method:active:not(:disabled) { transform: translateY(2px) scale(.98); box-shadow: none; }
  @media (hover: hover) { button.rk-method:hover:not(:disabled) { border-color: var(--rk-accent); } }
  .rk-method:disabled { opacity: .45; cursor: default; }
  .rk-method .art { display: flex; align-items: center; justify-content: center; width: 100%; height: 72px; margin-bottom: 6px;
    border-radius: 8px; background: color-mix(in srgb, var(--rk-accent) 9%, var(--bg3)); }
  .rk-method .art svg { height: 60px; width: auto; max-width: 100%; }
  .rk-method .tag { font-size: 10px; font-weight: 700; letter-spacing: .7px; text-transform: uppercase; color: var(--rk-accent); }
  .rk-method .t { font-size: 15px; font-weight: 700; }
  .rk-method .d { font-size: 12.5px; line-height: 1.35; color: var(--text3); }
  .rk-method .pair { display: flex; gap: 6px; width: 100%; margin-top: auto; padding-top: 8px; }
  .rk-method .pair .rk-btn { flex: 1; padding: 0 6px; min-height: 38px; }
  /* Odd count: the first card spans the row, drawing on the left. */
  .rk-method.wide { grid-column: 1 / -1; display: grid; grid-template-columns: 128px 1fr; column-gap: 12px; row-gap: 2px; align-content: center; }
  .rk-method.wide .art { grid-row: 1 / span 4; height: 84px; margin: 0; }
  .rk-method.wide .pair { grid-column: 2; }
  .rk-count { display: flex; align-items: center; justify-content: center; gap: 4px; flex-wrap: wrap; }
  .rk-countdone { margin-left: 8px; }
  /* .page's overflow-x: hidden makes it a scroll box, which stops position: sticky
     (the count bar while picking Custom). clip hides overflow the same way without
     that. Rank pages only; browsers without :has or clip keep the old behavior. */
  .page:has(.rk) { overflow-x: clip; }

  .rk-dots { display: inline-flex; gap: 5px; vertical-align: middle; margin-left: 8px; }
  .rk-dots i { width: 8px; height: 8px; border-radius: 50%; background: var(--bg3); border: 1px solid var(--border2); }
  .rk-dots i.on { background: var(--rk-accent); border-color: var(--rk-accent); }
  .rk-streak { display: flex; align-items: center; justify-content: center; gap: 4px; font-size: 13px; color: var(--text2); margin: 8px 0; }
  .rk-predict { text-align: center; margin: 14px 0; padding: 14px; border-radius: 12px; background: var(--bg2); border: 1px solid var(--border2); }
  .rk-predict .q { font-size: 15px; font-weight: 700; margin-bottom: 10px; }
  .rk-predict .rk-row { margin: 0; }
  .rk-predict .rk-btn { min-width: 96px; }
  /* Tribe colors ride along with names everywhere: the stripe on poll result rows,
     a swatch where a name sits inline in text. */
  .rk-split .side { padding-left: 18px; }
  .rk-split .side .rk-bar { position: absolute; z-index: 1; } /* beats ".rk-split .side span { position: relative }" */
  .rk-swatch { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin: 0 5px 0 3px; vertical-align: -1px; }
  .rk-read { text-align: center; font-size: 13.5px; font-weight: 600; margin: 8px 0; }
  .rk-read.yes { color: #4aaa4a; }
  .rk-read.no { color: var(--text2); }

  @media (max-width: 480px) {
    .rk-pick { min-height: 104px; padding: 16px 14px 16px 20px; }
    .rk-pick .nm { font-size: 17px; }
  }
`;

export function WinnerLine({ w }) {
  return (
    <>
      <span className="nm">{w.name}</span>
      <span className="se">{subOf(w)}</span>
    </>
  );
}

// Text card for one season / winner (shared by matchups and Blind ranking).
export function CardBody({ w }) {
  return (
    <>
      <Bar w={w} />
      {w.winner === undefined ? (
        <>
          <div className="nm">{w.name}</div>
          <div className="se">{w.card || `Season ${w.season} · ${w.seasonName}`}</div>
        </>
      ) : (
        <>
          <div className="se top">Season {w.season}</div>
          <div className="nm">{w.name}</div>
          {w.winner && <div className="se">Winner: {w.winner}</div>}
        </>
      )}
    </>
  );
}

// Remount it per pair (key) so the pick state resets and the new pair animates in.
export function Matchup({ cur, other, flip, question, onChoose, unsure = true, keys = true }) {
  const [picked, setPicked] = useState(null);
  // The pick pops and the other card steps back for a beat before the next pair arrives.
  const pick = code => {
    if (picked) return;
    setPicked(code);
    setTimeout(() => onChoose(code), 150);
  };
  const pickRef = useRef(pick);
  useEffect(() => { pickRef.current = pick; });
  // Left / right arrow keys pick the card on that side.
  useEffect(() => {
    if (!keys) return; // the daily vote is one-shot: a stray arrow key must not cast it
    const onKey = e => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      pickRef.current((e.key === "ArrowLeft") === flip ? "w" : "l");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flip, keys]);
  const side = (w, code) => (
    <button className={`rk-pick${picked ? (picked === code ? " won" : " lost") : ""}`} onClick={() => pick(code)}>
      <CardBody w={w} />
    </button>
  );
  // Which side each one lands on is random (seeded by the engine).
  return (
    <>
      <div className="rk-q">{question}</div>
      <div className="rk-vs">
        {flip ? side(cur, "w") : side(other, "l")}
        {flip ? side(other, "l") : side(cur, "w")}
      </div>
      {unsure && (
        <div className="rk-row" style={{ marginTop: 14 }}>
          <button className="rk-btn small" disabled={!!picked} onClick={() => onChoose("?")}>I don't know</button>
        </div>
      )}
    </>
  );
}

// A ranked list. With onMove it's editable two ways, both touch-first:
//  - drag the ⠿ handle (44px, the only part that captures touch, so swiping the
//    rest of the list still scrolls the page). Rows reorder live, but the move is
//    saved once, on drop.
//  - tap a row to pick it up, then tap the row whose place it should take; or use
//    the ↑ ↓ that appear on the picked row. Works one-handed and without dragging.
// podium: the first three rows are taller, with the subtitle on its own line.
export function RankList({ ids, byId, onMove, scores, drag, podium }) {
  const dragRef = useRef(null);            // { id, from } while a handle is held
  const [live, setLive] = useState(null);  // order shown during a drag
  const [dragId, setDragId] = useState(null); // the row being dragged (for its lifted look)
  const [sel, setSel] = useState(null);    // id picked up by a tap
  // Rows rise in once. The class comes off afterwards so reordering doesn't replay it.
  const [enter, setEnter] = useState(true);
  useEffect(() => {
    const t = setTimeout(() => setEnter(false), 700);
    return () => clearTimeout(t);
  }, []);

  const shown = live || ids;
  const onDrag = e => {
    const d = dragRef.current;
    if (!d) return;
    const rows = [...e.currentTarget.closest("ol").children];
    let t = rows.findIndex(li => e.clientY < li.getBoundingClientRect().bottom);
    if (t < 0) t = rows.length - 1;
    const cur = shown.indexOf(d.id);
    if (t !== cur) setLive(moveItem(shown, cur, t));
    if (e.clientY < 70) window.scrollBy(0, -12);
    else if (e.clientY > window.innerHeight - 70) window.scrollBy(0, 12);
  };
  const endDrag = () => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    const to = shown.indexOf(d.id);
    setLive(null);
    setDragId(null);
    if (to !== d.from) onMove(d.from, to);
  };
  const tapRow = i => {
    const id = shown[i];
    if (sel == null) setSel(id);
    else if (sel === id) setSel(null);
    else { onMove(shown.indexOf(sel), i); setSel(null); }
  };
  const step = (i, d) => onMove(i, i + d); // the picked row stays picked (sel is an id)

  return (
    <ol className={`rk-list${enter ? " enter" : ""}${sel ? " moving" : ""}${podium ? " podium" : ""}`}>
      {shown.map((id, i) => {
        const w = byId.get(id);
        if (!w) return null;
        const picked = sel === id;
        const dragged = dragId === id;
        const top = podium && i < 3;
        return (
          <li
            key={id}
            className={`rk-item${top ? ` top top${i + 1}` : ""}${onMove ? " tap" : ""}${picked ? " rk-sel" : ""}${dragged ? " rk-drag" : ""}`}
            style={{ "--i": i }}
            {...(onMove && {
              role: "button", tabIndex: 0, "aria-pressed": picked,
              "aria-label": picked ? `${w.name}, picked up. Tap another row to move it there.` : undefined,
              onClick: () => tapRow(i),
              onKeyDown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tapRow(i); } },
            })}
          >
            <Bar w={w} />
            {drag && onMove && (
              <span
                className="rk-grip" aria-hidden="true"
                onClick={e => e.stopPropagation()}
                onPointerDown={e => { setSel(null); setDragId(id); dragRef.current = { id, from: i }; e.currentTarget.setPointerCapture(e.pointerId); }}
                onPointerMove={onDrag}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
              >⠿</span>
            )}
            <span className="pos">{i + 1}</span>
            {top
              ? <span className="stack"><span className="nm">{w.name}</span><span className="se">{subOf(w)}</span></span>
              : <WinnerLine w={w} />}
            {scores && <span className="sc">{scores[i]}</span>}
            {picked && (
              <span className="mv" onClick={e => e.stopPropagation()}>
                <button className="rk-btn small" disabled={i === 0} onClick={() => step(i, -1)} aria-label="Move up">↑</button>
                <button className="rk-btn small" disabled={i === shown.length - 1} onClick={() => step(i, 1)} aria-label="Move down">↓</button>
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

// fetcher(kind) result: undefined while loading, null if it failed.
// Callers remount (key) on a new kind, so there's no reset here.
function useFetched(fetcher, kind) {
  const [data, setData] = useState(undefined);
  useEffect(() => {
    let live = true;
    fetcher(kind).then(d => { if (live) setData(d); });
    return () => { live = false; };
  }, [fetcher, kind]);
  return data;
}

// `empty` replaces the "not enough rankings" note (e.g. with today's vote count).
export function Leaderboard({ kind, bySeason, top, empty }) {
  const data = useFetched(fetchRankLeaderboard, kind);
  const [all, setAll] = useState(false);

  if (data === undefined) {
    return (
      <ol className="rk-list" aria-label="Loading the consensus">
        {Array.from({ length: top || 10 }, (_, i) => <li key={i} className="rk-item rk-skel" />)}
      </ol>
    );
  }
  if (data === null) return <div className="rk-note">Leaderboard unavailable right now.</div>;
  const rows = data.rows.filter(r => bySeason.has(r.season));
  if (!rows.length) {
    if (empty) return empty;
    return <div className="rk-note">{data.total ? `Not enough rankings yet (${data.total} so far). Add yours!` : "No rankings yet. Be the first!"}</div>;
  }

  const shown = all ? rows : rows.slice(0, top || 10);
  const ids = shown.map(r => bySeason.get(r.season).id);
  const lookup = new Map(shown.map(r => [bySeason.get(r.season).id, bySeason.get(r.season)]));
  const scores = shown.map(r => `${Math.round(r.score * 100)}`);

  return (
    <>
      <RankList ids={ids} byId={lookup} scores={scores} />
      {!top && <div className="rk-note">Score = chance to beat an average pick, from {data.total} ranking{data.total === 1 ? "" : "s"}</div>}
      {!top && rows.length > 10 && (
        <div className="rk-row">
          <button className="rk-btn small" onClick={() => setAll(a => !a)}>{all ? "Show top 10" : `Show all ${rows.length}`}</button>
        </div>
      )}
    </>
  );
}

// "You vs the Tribe": how a ranking lines up with the consensus, plus the
// biggest disagreements each way. Shareable, because hot takes get replies.
export function TribeCompare({ kind, seasons, bySeason, cfg }) {
  const raw = useFetched(fetchRankRaw, kind);
  const [copied, setCopied] = useState(false);
  const sig = seasons.join(",");
  const cmp = useMemo(() => {
    if (!raw) return null;
    const mine = sig.split(",").map(Number);
    // Leave your own (already submitted) ranking out of the tribe you're compared with,
    // but only once the server's consensus includes it (it's cached for up to 10 min).
    const counted = getSubmittedSig(kind) && (raw.refreshedAt == null || getSubmittedAt(kind) <= raw.refreshedAt);
    const [pairs, board] = counted ? withoutRanking(raw.pairs, raw.board, mine) : [raw.pairs, raw.board];
    return compareToConsensus(mine, consensusRows(pairs, board).map(r => r.season));
  }, [raw, sig, kind]);
  if (!cmp) return null;
  const nm = s => bySeason.get(s)?.name || `#${s}`;
  const crowd = show().crowd;
  const take = t => `${nm(t.season)} at #${t.mine} (the ${crowd} has it #${t.tribe})`;

  async function copy() {
    const text = [
      `My ${cfg.noun} ranking agrees ${cmp.agreement}% with the ${crowd} ${show().emoji}`,
      cmp.hot && `🔥 Hottest take: ${take(cmp.hot)}`,
      cmp.cold && `🧊 Coldest take: ${take(cmp.cold)}`,
      "",
      shareUrl(),
    ].filter(x => x != null).join("\n");
    try { await navigator.clipboard.writeText(text); } catch { /* ignore */ }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <>
      <div className="rk-h2">You vs the {cap(crowd)}</div>
      <div className="rk-tribe">
        <div className="pct">{cmp.agreement}%</div>
        <div className="rk-note">agreement with the consensus, across {cmp.n} you both ranked</div>
        {cmp.hot && <div className="take"><b style={{ color: "#e05040" }}>Hottest take:</b> {take(cmp.hot)}</div>}
        {cmp.cold && <div className="take"><b style={{ color: "#5aaedd" }}>Coldest take:</b> {take(cmp.cold)}</div>}
      </div>
      <div className="rk-row">
        <button className="rk-btn" onClick={copy}>{copied ? "Copied!" : "Copy my takes"}</button>
      </div>
    </>
  );
}

// Image sharing for a finished (or partial) ranking: one primary button (your top
// 10, or the whole list when it's short) and the full list as a secondary option.
// primary: false when another button on the screen is the main action.
export function ShareButtons({ ranking, byId, cfg, kind, blind, primary = true }) {
  const [busy, shareImage] = useShareImage({ ranking, byId, cfg, kind, blind });
  const sizes = ranking.length > 10 ? [10, 0] : [0];

  return (
    <div className="rk-row">
      {sizes.map((c, i) => (
        <button key={c} className={`rk-btn${i === 0 && primary ? " primary big" : ""}`} disabled={busy !== null} onClick={() => shareImage(c)}>
          {busy === c ? "Making image…" : c ? `Share my top ${c}` : sizes.length > 1 ? "Full list image" : "Share image"}
        </button>
      ))}
    </div>
  );
}

// A destructive action without a browser confirm() pop-up: the first tap arms it
// ("Tap again to …"), a second tap within 4s does it. Stays where the thumb is.
export function ConfirmButton({ className = "rk-btn small", label, confirmLabel, onConfirm, disabled }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button className={`${className}${armed ? " rk-armed" : ""}`} disabled={disabled} aria-live="polite"
      onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}>
      {armed ? confirmLabel : label}
    </button>
  );
}

// No dead ends: a row of next things to do, minus the page you're on.
export function KeepPlaying({ skip = [] }) {
  const { pathname } = useLocation();
  const id = show().id;
  const rank = [
    { to: rp("/today"), name: "Today's Matchup", blurb: "One vote a day", done: rankVotedToday(id) },
    { to: rp("/seasons"), name: "Rank the seasons", blurb: "Head to head" },
    { to: rp("/winners"), name: "Rank the winners", blurb: "Head to head" },
  ].map(t => ({ ...t, show: id, kind: "rank" }));
  const tiles = [...rank, ...getMoreTiles(id, pathname).filter(t => t.kind !== "rank")].filter(t => !skip.includes(t.to));
  return <MoreTiles tiles={tiles} />;
}
