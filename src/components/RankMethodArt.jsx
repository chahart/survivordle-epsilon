// Small drawings for the "How do you want to rank?" cards. Inline SVG, so they
// take the show's accent (--rk-accent) and follow light/dark through the page's
// color variables. Decorative only (aria-hidden): each card says what it is in text.

const A = "var(--rk-accent)";
const CARD = "var(--bg2)";
const LINE = "var(--border)";
const INK = "var(--text3)";

function Svg({ children }) {
  return (
    <svg viewBox="0 0 120 64" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

// Two cards face off; the left one is picked.
export function HeadToHeadArt() {
  return (
    <Svg>
      <rect x="6" y="8" width="44" height="48" rx="7" fill={CARD} stroke={A} strokeWidth="2.5" />
      <rect x="6" y="8" width="5" height="48" rx="2" fill={A} />
      <rect x="17" y="22" width="26" height="5" rx="2.5" fill="var(--text)" opacity=".85" />
      <rect x="17" y="31" width="18" height="4" rx="2" fill={INK} />
      <circle cx="40" cy="46" r="6" fill={A} />
      <path d="M37 46l2 2 4-4" stroke="#fff" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <text x="60" y="37" textAnchor="middle" fontFamily="'Bebas Neue', Impact, sans-serif" fontSize="15" fill={INK}>VS</text>
      <g opacity=".55">
        <rect x="70" y="8" width="44" height="48" rx="7" fill={CARD} stroke={LINE} strokeWidth="1.5" />
        <rect x="70" y="8" width="5" height="48" rx="2" fill={INK} />
        <rect x="81" y="22" width="26" height="5" rx="2.5" fill="var(--text)" opacity=".85" />
        <rect x="81" y="31" width="18" height="4" rx="2" fill={INK} />
      </g>
    </Svg>
  );
}

// A list with one row lifted out and being dragged up.
export function QuickSortArt() {
  const row = (y, w) => (
    <g key={y}>
      <rect x="22" y={y} width="78" height="10" rx="3" fill={CARD} stroke={LINE} strokeWidth="1" />
      <rect x="22" y={y} width="3" height="10" rx="1.5" fill={INK} />
      <rect x="40" y={y + 3.5} width={w} height="3" rx="1.5" fill={INK} />
      {[0, 1].map(i => <circle key={i} cx={30 + i * 3.5} cy={y + 5} r="1" fill={INK} />)}
    </g>
  );
  return (
    <Svg>
      {row(6, 34)}
      {row(20, 28)}
      {row(48, 30)}
      {/* lifted row */}
      <rect x="30" y="35" width="80" height="11" rx="3" fill="var(--shadow, #000)" opacity=".25" />
      <rect x="27" y="32" width="80" height="11" rx="3" fill={CARD} stroke={A} strokeWidth="2" />
      <rect x="27" y="32" width="3.5" height="11" rx="1.5" fill={A} />
      <rect x="45" y="36" width="32" height="3" rx="1.5" fill="var(--text)" opacity=".85" />
      {[0, 1].map(i => <circle key={i} cx={35 + i * 3.5} cy={37.5} r="1.1" fill={A} />)}
      <path d="M12 46 V14" stroke={A} strokeWidth="2.2" strokeLinecap="round" />
      <path d="M7 19l5-6 5 6" stroke={A} strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

// S / A / B rows with names dropped in.
export function TierListArt() {
  const tiers = [
    { l: "S", c: A, chips: [22, 16] },
    { l: "A", c: "#f2c46d", chips: [14, 20, 12] },
    { l: "B", c: "#5fb35f", chips: [18] },
  ];
  return (
    <Svg>
      {tiers.map((t, i) => {
        const y = 5 + i * 19;
        let x = 30;
        return (
          <g key={t.l}>
            <rect x="8" y={y} width="104" height="16" rx="3" fill={CARD} stroke={LINE} strokeWidth="1" />
            <rect x="8" y={y} width="18" height="16" rx="3" fill={t.c} />
            <text x="17" y={y + 12.5} textAnchor="middle" fontFamily="'Bebas Neue', Impact, sans-serif" fontSize="13" fill="#1a1a1a">{t.l}</text>
            {t.chips.map((w, k) => {
              const el = <rect key={k} x={x} y={y + 4} width={w} height="8" rx="2" fill="var(--bg3)" stroke={LINE} strokeWidth=".8" />;
              x += w + 4;
              return el;
            })}
          </g>
        );
      })}
      {/* a chip on its way into S */}
      <rect x="80" y="2" width="22" height="9" rx="2" fill={CARD} stroke={A} strokeWidth="1.6" transform="rotate(-8 91 6)" />
    </Svg>
  );
}

// A face-down card with the next pick unknown, and numbered slots to fill.
export function BlindArt() {
  return (
    <Svg>
      <rect x="14" y="12" width="34" height="44" rx="6" fill="var(--bg3)" stroke={LINE} strokeWidth="1.2" transform="rotate(-10 31 34)" />
      <rect x="20" y="9" width="34" height="44" rx="6" fill={A} />
      <rect x="23" y="12" width="28" height="38" rx="4" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1" strokeDasharray="3 2" />
      <text x="37" y="40" textAnchor="middle" fontFamily="'Bebas Neue', Impact, sans-serif" fontSize="26" fill="#fff">?</text>
      {[0, 1, 2, 3, 4].map(i => (
        <g key={i}>
          <text x="70" y={13 + i * 10} textAnchor="end" fontFamily="'DM Sans', Arial, sans-serif" fontSize="7" fontWeight="700" fill={A}>{i + 1}</text>
          <rect x="74" y={6 + i * 10} width="38" height="8" rx="2" fill={i === 1 ? CARD : "none"} stroke={i === 1 ? INK : LINE} strokeWidth="1" strokeDasharray={i === 1 ? "0" : "2 2"} />
          {i === 1 && <rect x="78" y={9 + i * 10} width="20" height="2.5" rx="1.2" fill={INK} />}
        </g>
      ))}
    </Svg>
  );
}
