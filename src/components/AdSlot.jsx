// In-content ad placeholder. Renders nothing until IN_CONTENT_ADS is on, so pages
// never show an empty box. When on, it reserves the unit's height up front (no
// layout shift when the ad fills) and keeps a gap from nearby buttons, because ads
// next to tap targets cause accidental clicks.
// Rules: never inside a game or ranking in progress; only between finished blocks
// (under a subject grid, after a result's next steps, after a board's top 10).
// Hooking a unit up: give Playwire the slot's `id` as the selector in ramp.addUnits.

export const IN_CONTENT_ADS = false; // flip on once the Playwire in-content units are set up

export default function AdSlot({ id, height = 250 }) {
  if (!IN_CONTENT_ADS) return null;
  return (
    <aside className="ad-slot" aria-label="Advertisement">
      <style>{AD_CSS}</style>
      <span className="ad-slot-label">Advertisement</span>
      <div id={id} style={{ minHeight: height }} />
    </aside>
  );
}

const AD_CSS = `
  .ad-slot { margin: 28px auto; text-align: center; }
  .ad-slot-label { display: block; margin-bottom: 6px; font: 500 10.5px 'DM Sans', sans-serif; letter-spacing: 1.2px; text-transform: uppercase; color: var(--text3); }
`;
