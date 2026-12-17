import { loadStorage } from "../shared/storage";

export function AnnouncementModal({ onClose, onPlaySandwich }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">What's New</h2>

        <div className="modal-section-title">Introducing... Sandwich Mode! 🥪</div>
        <p className="modal-body">
          Two castaways from the same season: one placed above, one below. Can you name the castaway sandwiched between them in <strong>4 guesses</strong>? Each miss reveals a new hint: season, tribe, then age &amp; gender.
        </p>
        <p className="modal-body">
          Play daily, revisit past puzzles in the archive, or go unlimited for endless practice!
        </p>

        <button className="play-recall-btn" onClick={onPlaySandwich}>
          Play Sandwich →
        </button>
      </div>
    </div>
  );
}

export function BBAnnouncementModal({ onClose, onPlayBB }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">What's New</h2>

        <div className="modal-section-title">Introducing... Big Brotherdle! 👁</div>
        <p className="modal-body">
          A new daily game for Big Brother fans, in the same place as Survivordle. Guess the houseguest in 8 guesses! Match season, placement, comp wins, and more. Good luck!
        </p>
        <p className="modal-body">
          Play the daily puzzle, dive into the archive, or go unlimited for endless practice. Recall and Sandwich modes also available.
        </p>

        <button className="play-recall-btn" onClick={onPlayBB}>
          Play Big Brotherdle →
        </button>
      </div>
    </div>
  );
}

export function BBSeason28AnnouncementModal({ onClose, onPlayConnections }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal bb-modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">What's New</h2>

        <div className="modal-section-title">Season 28 houseguests added! 👁</div>
        <p className="modal-body">
          The full Big Brother 28 cast is now in the pool of possible answers for Big Brotherdle, Recall, and Sandwich!
        </p>
        <p className="modal-body">
          Also check out <strong> Connections Mode</strong>, a Connections-style puzzle game, and try building your own custom Survivor or Big Brother Connections puzzle to share with friends.
        </p>

        <button className="play-recall-btn" onClick={onPlayConnections}>
          Play Connections →
        </button>
      </div>
    </div>
  );
}

export function RankAnnouncementModal({ onClose, onPlayRank }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">What's New</h2>

        <div className="modal-section-title">Introducing... Rank! 🏆</div>
        <p className="modal-body">
          Rank every Survivor season, winner and returnee head to head, then see how your list stacks up against the whole tribe.
        </p>
        <p className="modal-body">
          There's a new matchup every <strong>day</strong>. Pick a side, guess whether the crowd agrees, and keep your streak going.
        </p>

        <button className="play-recall-btn" onClick={onPlayRank}>
          Try today's matchup →
        </button>
      </div>
    </div>
  );
}

export function CommunityAnnouncementModal({ onClose, onGoCustom, onGoCommunity }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">What's New</h2>

        <div className="modal-section-title">Your puzzles can now be featured! 🌐</div>
        <p className="modal-body">
          Custom Connections puzzles can now be featured on the site under the new{" "}
          <a
            className="modal-link"
            href="/connections/community"
            style={{ color: "#e8742a", textDecoration: "underline" }}
            onClick={e => { e.preventDefault(); onGoCommunity(); }}
          >
            <strong>Community</strong>
          </a>{" "}
          tab. Build a puzzle on the{" "}
          <a
            className="modal-link"
            href="/connections/custom"
            onClick={e => { e.preventDefault(); onGoCustom(); }}
          >
            Custom page
          </a>
          , choose to submit it for review, and add a description with your @handle or #tags to promote yourself.
        </p>
        <p className="modal-body">
          Not ready to share it publicly? Custom puzzles still work as private links you can send to friends.
        </p>
        <p className="modal-body">
          Note: puzzles created before this update aren't eligible for the Community page, but you can remake
          them and submit the new version.
        </p>

        <button className="play-recall-btn" onClick={onGoCustom}>
          Make a Puzzle →
        </button>
      </div>
    </div>
  );
}

export function HowToPlayModal({ onClose }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">How to Play</h2>

        <p className="modal-body">
          Each day, a new Survivor castaway is chosen as the answer. You have <strong>8 guesses</strong> to identify them.
          Because many players have appeared in multiple seasons, you are guessing a <strong>specific castaway + season appearance</strong>, not just the person.
        </p>

        <div className="modal-section-title">After each guess, each column turns:</div>
        <div className="modal-legend">
          <div className="modal-legend-row"><span className="modal-dot correct" />Exact match</div>
          <div className="modal-legend-row"><span className="modal-dot close" />Close but not exact (see thresholds below)</div>
          <div className="modal-legend-row"><span className="modal-dot wrong" />No match</div>
        </div>

        <div className="modal-section-title">Arrow direction on 🟧 close cells:</div>
        <p className="modal-body">
          <strong>↑ the answer did worse</strong> than your guess (e.g. you guessed 4th place, answer placed lower)<br/>
          <strong>↓ the answer did better</strong> than your guess (e.g. you guessed 9th place, answer placed higher)
        </p>

        <div className="modal-section-title">Column guide:</div>
        <div className="modal-cols">
          <div className="modal-col-row"><span className="modal-col-name">Season</span><span className="modal-col-desc">Season number. 🟧 if within ±2 seasons.</span></div>
          <div className="modal-col-row"><span className="modal-col-name">Placement</span><span className="modal-col-desc">Finishing position (1 = winner). 🟧 if within ±3 places.</span></div>
          <div className="modal-col-row"><span className="modal-col-name">Gender</span><span className="modal-col-desc">Exact match only.</span></div>
          <div className="modal-col-row"><span className="modal-col-name">Tribe Color</span><span className="modal-col-desc">Starting tribe color. 🟩 exact match only, no 🟧. Colors sourced from the <a href="https://survivor.fandom.com/wiki/Tribe#Tribe_Colors_Per_Season" target="_blank" rel="noopener noreferrer" className="modal-link">Survivor Wiki</a>.</span></div>
          <div className="modal-col-row"><span className="modal-col-name">Returnee</span><span className="modal-col-desc">Has this person played more than once? Yes or No, even if this is technically their first.</span></div>
          <div className="modal-col-row"><span className="modal-col-name">Age</span><span className="modal-col-desc">Age when the season aired. 🟧 if within ±5 years.</span></div>
        </div>

        <div className="modal-section-title">Hints (available after your first guess):</div>
        <p className="modal-body">
          <strong>Reveal Outcome</strong>: shows whether the answer was a pre-jury boot, juror, finalist, or winner, plus the episode and day they were eliminated.<br/><br/>
          <strong>Reveal Voted-Out Neighbors</strong>: shows the names of the castaways eliminated just before and after the answer.
        </p>

        <div className="stats-divider" />
        <p className="modal-body" style={{ fontSize: "11px", color: "var(--text4)" }}>
          Survivordle collects anonymous gameplay data (castaway guessed, number of guesses, win/loss, and hint usage) to improve the game. No personal information is collected.
        </p>

        <div className="stats-divider" />
        <div className="modal-support">
          <div className="modal-support-bmc">
          </div>
          <p className="modal-contact">
            Questions or feedback?{" "}
            <a className="modal-link" href="mailto:survivordlegame@gmail.com">survivordlegame@gmail.com</a>
          </p>
        </div>
      </div>
    </div>
  );
}

export function StatsModal({ onClose, onShare, copied, gameOver }) {
  const s = loadStorage();
  const stats = s.stats || { played: 0, wins: 0, currentStreak: 0, maxStreak: 0, dist: {} };
  const pct = stats.played > 0 ? Math.round((stats.wins / stats.played) * 100) : 0;
  const maxVal = Math.max(...Object.values(stats.dist), 1);
  const bestGuess = Object.entries(stats.dist).sort((a, b) => b[1] - a[1])[0]?.[0];

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">My Stats</h2>

        <div className="stats-grid">
          <div className="stats-grid-item">
            <span className="stats-grid-num">{stats.played}</span>
            <span className="stats-grid-label">Played</span>
          </div>
          <div className="stats-grid-item">
            <span className="stats-grid-num">{pct}%</span>
            <span className="stats-grid-label">Solved</span>
          </div>
          <div className="stats-grid-item">
            <span className="stats-grid-num">{stats.currentStreak}</span>
            <span className="stats-grid-label">Current Streak</span>
          </div>
          <div className="stats-grid-item">
            <span className="stats-grid-num">{stats.maxStreak}</span>
            <span className="stats-grid-label">Max Streak</span>
          </div>
        </div>

        {stats.wins > 0 && (
          <>
            <div className="stats-divider" />
            <div className="modal-section-title">Guess Distribution</div>
            {[1,2,3,4,5,6,7,8].map(n => {
              const count = stats.dist[n] || 0;
              const pctBar = Math.round((count / maxVal) * 100);
              return (
                <div key={n} className="stat-row">
                  <span className="stat-label">{n}</span>
                  <div className="stat-bar-wrap">
                    <div
                      className={`stat-bar${String(n) === String(bestGuess) ? " best" : ""}`}
                      style={{ width: count > 0 ? `${Math.max(pctBar, 8)}%` : "0%" }}
                    >
                      {count > 0 && <span className="stat-bar-count">{count}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {gameOver && onShare && (
          <>
            <div className="stats-divider" />
            <div style={{ textAlign: "center" }}>
              <button className="share-btn" onClick={onShare}>
                {copied ? "✓ Copied!" : "📋 Share Result"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function Season51Modal({ onClose, onRankCast }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>✕</button>
        <h2 className="modal-title">What's New</h2>

        <div className="modal-section-title">Survivor 51 is on the site 🔥</div>
        <p className="modal-body">
          All 21 castaways, results and the Season 51 Winner are now in the game data. Look for them across Rank, the Archive and the guess lists.
        </p>
        <p className="modal-body">
          In Rank, you can tier list the Survivor 51 cast, and the winners ranking now includes the Season 51 Winner.
        </p>

        <button className="play-recall-btn" onClick={onRankCast}>
          Rank the Survivor 51 cast →
        </button>
      </div>
    </div>
  );
}
