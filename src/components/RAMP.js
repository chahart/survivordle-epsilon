import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

function que() {
  window.ramp = window.ramp || {};
  window.ramp.que = window.ramp.que || [];
  return window.ramp.que;
}

// Tell Playwire a new "page" is showing so ads refresh. Called on every route
// change below. Call it yourself only when a view changes without a new URL
// (e.g. the daily poll flipping to its result), and never per tap inside a game.
// Safe before ramp.js has loaded: the queue runs once it does.
export function refreshAds() {
  que().push(() => window.ramp.spaNewPage?.(window.location.pathname));
}

const Ramp = ({ PUB_ID, WEBSITE_ID }) => {
  const { pathname } = useLocation();

  // Load ramp.js once. Skipped when a ramp.js tag is already on the page
  // (index.html can include one), so it never loads twice.
  useEffect(() => {
    if (!PUB_ID || !WEBSITE_ID) {
      console.log('Missing Publisher Id and Website Id');
      return;
    }
    que();
    window.ramp.passiveMode = true;
    if (document.querySelector('script[src*="cdn.intergient.com"][src*="ramp.js"]')) return;
    const script = document.createElement('script');
    script.src = `https://cdn.intergient.com/${PUB_ID}/${WEBSITE_ID}/ramp.js`;
    script.async = true;
    script.setAttribute('data-cfasync', 'false');
    document.body.appendChild(script);
  }, [PUB_ID, WEBSITE_ID]);

  // One page view per route, reported with the page being shown (the old
  // version ran this in the effect cleanup, which reported the previous path).
  useEffect(() => {
    refreshAds();
  }, [pathname]);

  return null;
};

export default Ramp;
