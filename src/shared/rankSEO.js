// Per-page SEO for Survivor Rank. Shared by the client (useSEO in Rank.jsx) and
// middleware.js, so crawlers and link-preview bots that don't run JS see the same
// title, description and canonical as real browsers. Big Brother Rank is not here
// (it stays noindex until it launches). No dashes in titles: colons and pipes only.
const ORIGIN = "https://survivordle.com";

const PAGES = {
  home: {
    title: "Survivor Rankings: Rank Every Season and Winner | Survivordle",
    description: "Rank every Survivor season, winner and returnee head to head, then see how your list compares with other fans. Plus a new matchup to vote on every day.",
  },
  today: {
    title: "Today's Survivor Matchup: Who Do You Pick? | Survivordle",
    description: "One Survivor matchup a day. Pick a side, guess whether the crowd agrees, and see how everyone split.",
  },
  consensus: {
    title: "Best Survivor Seasons and Winners Ranked by Fans | Survivordle",
    description: "The fan-ranked list of the best Survivor seasons, winners and returnees, built from every ranking and daily vote on Survivordle. See the top 5 and the full lists.",
  },
  casts: {
    title: "Best Survivor Players by Season, Ranked by Fans | Survivordle",
    description: "Pick any Survivor season and see how fans rank its cast, built from every ranking on Survivordle.",
  },
  seasons: {
    title: "Rank Every Survivor Season Head to Head | Survivordle",
    description: "Pick your favorite Survivor season one matchup at a time and get a full ranking of every season, then compare it with the fan consensus.",
  },
  winners: {
    title: "Rank Every Survivor Winner Head to Head | Survivordle",
    description: "Pick the better Survivor winner one matchup at a time and get a full ranking of every Sole Survivor, then compare it with the fan consensus.",
  },
  returnees: {
    title: "Rank the Best Survivor Players Who Never Won | Survivordle",
    description: "Rank the best Survivor returnees who never won the game, one matchup at a time, then compare your list with the fan consensus.",
  },
  tiers: {
    title: "Survivor Tier Lists: Make Your Own | Survivordle",
    description: "Sort Survivor seasons, winners and players into S to F tiers, or try a ready-made tier list, and share your result.",
  },
};

// Returns { title, description, canonical } for a /rank* pathname. Unknown paths fall back to the Rank home.
export function getRankSEO(pathname) {
  const [, sub, arg] = pathname.replace(/\/+$/, "").match(/^\/rank(?:\/([^/]+))?(?:\/([^/]+))?/) || [];
  let key = "home";
  let path = "/rank";
  if (sub === "today") { key = "today"; path = "/rank/today"; }
  else if (sub === "consensus") {
    const cast = arg === "casts" || /^s\d+$/.test(arg || "");
    key = cast ? "casts" : "consensus";
    path = cast ? `/rank/consensus/${arg}` : "/rank/consensus";
  }
  else if (["seasons", "winners", "returnees"].includes(sub)) { key = sub; path = `/rank/${sub}`; }
  else if (sub === "tiers" || sub === "t") { key = "tiers"; path = "/rank/tiers"; }
  const p = PAGES[key];
  const seasonN = /^s(\d+)$/.exec(arg || "")?.[1];
  return {
    key,
    title: key === "casts" && seasonN ? `Survivor Season ${seasonN} Cast Ranked by Fans | Survivordle` : p.title,
    description: key === "casts" && seasonN ? `See how fans rank the cast of Survivor season ${seasonN}, built from every ranking on Survivordle.` : p.description,
    canonical: ORIGIN + path,
  };
}

// Breadcrumb trail as JSON-LD for a /rank* page (Home > Rank > page).
export function rankBreadcrumbs(pathname) {
  const seo = getRankSEO(pathname);
  const crumbs = [["Survivordle", ORIGIN + "/"], ["Rank", ORIGIN + "/rank"]];
  if (seo.key !== "home") crumbs.push([seo.title.split(" | ")[0], seo.canonical]);
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map(([name, item], i) => ({ "@type": "ListItem", position: i + 1, name, item })),
  };
}
