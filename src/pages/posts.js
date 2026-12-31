// All blog posts live here. Add new posts to the top of the array.
export const POSTS = [
  {
    slug: "survivor-rankings-are-terrible",
    title: "Your Survivor Rankings are Terrible. So are Mine.",
    date: "2027-01-01",
    dateDisplay: "January 1, 2027",
    description: "The impossible task of a consensus on Survivordle's Rank Mode",
    readTime: "5 min read",
    image: "/rank-thumbnail.png",
    originalUrl: "", // Fantasy Tribes link; also becomes the canonical URL
  },
  {
    slug: "best-first-guess",
    title: "The Best First Guesses in Survivordle are Related.",
    date: "2026-03-31",
    dateDisplay: "March 31, 2026",
    description: "The math behind the best possible first guess in Survivordle, and why the top two openers in the entire dataset happen to be brothers.",
    readTime: "12 min read",
  },
  {
    slug: "how-i-built-survivordle",
    title: "How I Built Survivordle: A Daily Survivor Castaway Guessing Game",
    date: "2026-03-24",
    dateDisplay: "March 24, 2026",
    description: "How a Sunday night thought, 'is there a daily Survivor game?', turned into a site with over 200,000 games played and visitors from over 100 countries.",
    readTime: "8 min read",
  },
];

export function getPost(slug) {
  return POSTS.find(p => p.slug === slug) || null;
}
