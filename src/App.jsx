import { useState, useEffect } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import CSS, { POLISH_CSS, TAB_CSS, SUBTAB_CSS, PRIVACY_CSS, STATS_PAGE_CSS, ABOUT_CSS, FOOTER_CSS, RECALL_CSS, SANDWICH_CSS, CONNECTIONS_CSS } from "./shared/styles";
import NavBar from "./components/NavBar";
import BBNavBar from "./components/BBNavBar";
import RankNavBar from "./components/RankNavBar";
import { isNewLook, BB_RANK_LAUNCHED } from "./shared/flags";
import Footer from "./components/Footer";
import Ramp from "./components/RAMP";
import Daily from "./pages/Daily";
import Archive from "./pages/Archive";
import Unlimited from "./pages/Unlimited";
import Privacy from "./pages/Privacy";
import About from "./pages/About";
import Stats from "./pages/Stats";
import HowToPlay from "./pages/HowToPlay";
import FAQ from "./pages/FAQ";
import Blog from "./pages/Blog";
import BlogPost from "./pages/BlogPost";
import Recall from "./pages/Recall";
import Sandwich from "./pages/Sandwich";
import Connections from "./pages/Connections";
import ConnectionsFAQ from "./pages/ConnectionsFAQ";
import Rank from "./pages/Rank";
import BB from "./pages/BB";
import BBRecall from "./pages/BBRecall";
import BBSandwich from "./pages/BBSandwich";
import BBHowToPlay from "./pages/BBHowToPlay";
import BBFAQ from "./pages/BBFAQ";
import { AnnouncementModal, BBAnnouncementModal, RankAnnouncementModal, Season51Modal, BBSeason28AnnouncementModal, CommunityAnnouncementModal } from "./components/Modals";

const BANNER_KEY = "survivordle_announcement_sandwich_jun23";
const BANNER_START  = new Date("2026-06-23T14:00:00Z");
const BANNER_EXPIRY = new Date("2026-06-24T14:00:00Z");

const BB_BANNER_KEY = "survivordle_announcement_bb_promo_jul08";
const BB_BANNER_START  = new Date("2026-07-08T12:00:00Z"); // Wed Jul 8, 8am ET
const BB_BANNER_EXPIRY = new Date("2026-07-15T12:00:00Z"); // one week later

// No expiry — this stays live indefinitely, dismissed once per visitor via localStorage.
const RANK_BANNER_KEY = "survivordle_announcement_rank_launch";

// Shown only on /bb pages, once per visitor.
const BB_S28_BANNER_KEY = "survivordle_announcement_bb_season28";
const BB_S28_BANNER_START = new Date("2026-10-02T00:00:00Z");

// Community puzzles announcement: shown once per device, on any page, for all of October (ET).
const COMMUNITY_BANNER_KEY = "survivordle_announcement_community_oct";
const COMMUNITY_BANNER_START  = new Date("2026-10-01T04:00:00Z"); // Oct 1, 12am ET
const COMMUNITY_BANNER_EXPIRY = new Date("2026-11-01T04:00:00Z"); // end of Oct 31 ET

// Survivor 51 data announcement: once per device, Survivor pages (Rank included), through Dec 31 ET.
const S51_BANNER_KEY = "survivordle_announcement_s51_data";
const S51_BANNER_EXPIRY = new Date("2027-01-01T05:00:00Z");

const PUB_ID =import.meta.env.VITE_PLAYWIRE_PUB_ID;
const WEBSITE_ID = import.meta.env.VITE_PLAYWIRE_WEBSITE_ID;

export default function App() {
  const [contestants,      setContestants]      = useState([]);
  const [loading,          setLoading]          = useState(true);
  const [lightMode,        setLightMode]        = useState(false);
  const [colorblind,       setColorblind]       = useState(false);
  const [showAnnouncement, setShowAnnouncement] = useState(false);
  const [showBBAnnouncement, setShowBBAnnouncement] = useState(false);
  const [showRankAnnouncement, setShowRankAnnouncement] = useState(false);
  const [showS51Announcement, setShowS51Announcement] = useState(false);
  const [showBBS28Announcement, setShowBBS28Announcement] = useState(false);
  const [showCommunityAnnouncement, setShowCommunityAnnouncement] = useState(false);
  const newLook = isNewLook();
  const navigate = useNavigate();
  const location = useLocation();
  const isBB = location.pathname === "/bb" || location.pathname.startsWith("/bb/");
  // Rank pages stay popup-free: launch traffic arrives there from shared links, and a
  // promo for another mode would be the first thing they see. Not dismissed, so the
  // popup still shows on the rest of the site.
  const isRank = /^\/(bb\/)?rank(\/|$)/.test(location.pathname);

  useEffect(() => {
    let link = document.querySelector('link[rel="icon"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "icon");
      document.head.appendChild(link);
    }
    if (isBB) {
      link.setAttribute("type", "image/svg+xml");
      link.setAttribute(
        "href",
        "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%F0%9F%91%81%3C/text%3E%3C/svg%3E"
      );
    } else {
      link.setAttribute("type", "image/png");
      link.setAttribute("href", "/favicon-32x32.png");
    }
  }, [isBB]);

  useEffect(() => {
    fetch("/contestants.json")
      .then(r => r.json())
      .then(data => { setContestants(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (loading) return;
    const now = new Date();
    if (!localStorage.getItem(BANNER_KEY) && now >= BANNER_START && now < BANNER_EXPIRY) {
      const timer = setTimeout(() => setShowAnnouncement(true), 500);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  useEffect(() => {
    if (loading || isBB) return;
    const now = new Date();
    if (!localStorage.getItem(BB_BANNER_KEY) && now >= BB_BANNER_START && now < BB_BANNER_EXPIRY) {
      const timer = setTimeout(() => setShowBBAnnouncement(true), 500);
      return () => clearTimeout(timer);
    }
  }, [loading, isBB]);

  useEffect(() => {
    if (loading) return;
    if (!localStorage.getItem(RANK_BANNER_KEY)) {
      const timer = setTimeout(() => setShowRankAnnouncement(true), 500);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  useEffect(() => {
    if (loading || isBB) return;
    if (!localStorage.getItem(S51_BANNER_KEY) && new Date() < S51_BANNER_EXPIRY) {
      const timer = setTimeout(() => setShowS51Announcement(true), 500);
      return () => clearTimeout(timer);
    }
  }, [loading, isBB]);

  useEffect(() => {
    if (loading || !isBB) return;
    const now = new Date();
    if (!localStorage.getItem(BB_S28_BANNER_KEY) && now >= BB_S28_BANNER_START) {
      const timer = setTimeout(() => setShowBBS28Announcement(true), 500);
      return () => clearTimeout(timer);
    }
  }, [loading, isBB]);

  useEffect(() => {
    if (loading) return;
    const now = new Date();
    if (!localStorage.getItem(COMMUNITY_BANNER_KEY) && now >= COMMUNITY_BANNER_START && now < COMMUNITY_BANNER_EXPIRY) {
      const timer = setTimeout(() => setShowCommunityAnnouncement(true), 500);
      return () => clearTimeout(timer);
    }
  }, [loading]);

  function dismissCommunityAnnouncement() {
    localStorage.setItem(COMMUNITY_BANNER_KEY, "1");
    setShowCommunityAnnouncement(false);
  }

  function goToCustom() {
    dismissCommunityAnnouncement();
    navigate("/connections/custom");
  }

  function goToCommunity() {
    dismissCommunityAnnouncement();
    navigate("/connections/community");
  }

  function dismissAnnouncement() {
    localStorage.setItem(BANNER_KEY, "1");
    setShowAnnouncement(false);
  }

  function goToSandwich() {
    dismissAnnouncement();
    navigate("/sandwich");
  }

  function dismissBBAnnouncement() {
    localStorage.setItem(BB_BANNER_KEY, "1");
    setShowBBAnnouncement(false);
  }

  function goToBB() {
    dismissBBAnnouncement();
    navigate("/bb");
  }

  function dismissS51Announcement() {
    localStorage.setItem(S51_BANNER_KEY, "1");
    setShowS51Announcement(false);
  }

  function goToS51Cast() {
    dismissS51Announcement();
    navigate("/rank/s51");
  }

  function dismissRankAnnouncement() {
    localStorage.setItem(RANK_BANNER_KEY, "1");
    setShowRankAnnouncement(false);
  }

  function goToRank() {
    dismissRankAnnouncement();
    navigate("/rank/today");
  }

  function dismissBBS28Announcement() {
    localStorage.setItem(BB_S28_BANNER_KEY, "1");
    setShowBBS28Announcement(false);
  }

  function goToConnectionsFromBB() {
    dismissBBS28Announcement();
    navigate("/connections");
  }

  if (loading) return (
    <>
      <style>{CSS}</style>
      <style>{TAB_CSS}{SUBTAB_CSS}{PRIVACY_CSS}{STATS_PAGE_CSS}{ABOUT_CSS}{FOOTER_CSS}{RECALL_CSS}{SANDWICH_CSS}{CONNECTIONS_CSS}{POLISH_CSS}</style>
      <div className="page"><div className="loading">🔥 Loading the tribe…</div></div>
    </>
  );

  return (
    <>
      <style>{CSS}</style>
      <style>{TAB_CSS}{SUBTAB_CSS}{PRIVACY_CSS}{STATS_PAGE_CSS}{ABOUT_CSS}{FOOTER_CSS}{RECALL_CSS}{SANDWICH_CSS}{CONNECTIONS_CSS}{POLISH_CSS}</style>
      <style>{lightMode ? "body{background:#f5f0e8}" : "body{background:#0a0a0a}"}</style>
      {/* New look: room under the footer so the last links can scroll clear of the mobile anchor ad. */}
      {newLook && <style>{".site-shell{padding-bottom:calc(96px + env(safe-area-inset-bottom))}"}</style>}
      <div className={`site-shell ${lightMode ? "light" : ""}${isBB ? " bb-theme" : ""}`}>

        <Ramp PUB_ID={PUB_ID} WEBSITE_ID={WEBSITE_ID} />

        {newLook ? (
          <RankNavBar
            isBB={isBB}
            lightMode={lightMode}
            onToggleLight={() => setLightMode(m => !m)}
            colorblind={colorblind}
            onToggleColorblind={() => setColorblind(m => !m)}
          />
        ) : isBB ? (
          <BBNavBar
            lightMode={lightMode}
            onToggleLight={() => setLightMode(m => !m)}
            colorblind={colorblind}
            onToggleColorblind={() => setColorblind(m => !m)}
          />
        ) : (
          <NavBar
            lightMode={lightMode}
            onToggleLight={() => setLightMode(m => !m)}
            colorblind={colorblind}
            onToggleColorblind={() => setColorblind(m => !m)}
          />
        )}

        <div className="page">
          <Routes>
            <Route path="/"            element={<Daily     contestants={contestants} colorblind={colorblind} />} />
            <Route path="/archive"     element={<Archive   contestants={contestants} colorblind={colorblind} />} />
            <Route path="/unlimited"   element={<Unlimited contestants={contestants} colorblind={colorblind} />} />
            <Route path="/stats"       element={<Stats show="sv" />} />
            <Route path="/privacy"     element={<Privacy />} />
            <Route path="/about"       element={<About />} />
            <Route path="/how-to-play" element={<HowToPlay />} />
            <Route path="/faq"         element={<FAQ />} />
            <Route path="/blog"        element={<Blog />} />
            <Route path="/blog/:slug"  element={<BlogPost />} />
            <Route path="/recall"             element={<Recall contestants={contestants} />} />
            <Route path="/recall/archive"   element={<Recall contestants={contestants} />} />
            <Route path="/recall/unlimited" element={<Recall contestants={contestants} />} />
            <Route path="/recall/stats" element={<Navigate to="/stats?tab=recall" replace />} />
            <Route path="/sandwich"           element={<Sandwich contestants={contestants} colorblind={colorblind} />} />
            <Route path="/sandwich/archive"   element={<Sandwich contestants={contestants} colorblind={colorblind} />} />
            <Route path="/sandwich/unlimited" element={<Sandwich contestants={contestants} colorblind={colorblind} />} />
            <Route path="/sandwich/stats" element={<Navigate to="/stats?tab=sandwich" replace />} />
            <Route path="/connections"               element={<Connections colorblind={colorblind} />} />
            <Route path="/connections/archive"       element={<Connections colorblind={colorblind} />} />
            <Route path="/connections/custom"        element={<Connections colorblind={colorblind} />} />
            <Route path="/connections/custom/:code"  element={<Connections colorblind={colorblind} />} />
            <Route path="/connections/community"     element={<Connections colorblind={colorblind} />} />
            <Route path="/connections/stats" element={<Navigate to="/stats?tab=connections" replace />} />
            <Route path="/connections/faq"           element={<ConnectionsFAQ />} />
            <Route path="/rank/*" element={<Rank contestants={contestants} />} />
            <Route path="/bb/rank/*" element={BB_RANK_LAUNCHED ? <Rank show="bb" /> : <Navigate to="/bb" replace />} />
            <Route path="/bb"           element={<BB colorblind={colorblind} />} />
            <Route path="/bb/archive"   element={<BB colorblind={colorblind} />} />
            <Route path="/bb/unlimited" element={<BB colorblind={colorblind} />} />
            <Route path="/bb/stats"     element={<Stats show="bb" />} />
            <Route path="/bb/recall"           element={<BBRecall colorblind={colorblind} />} />
            <Route path="/bb/recall/archive"   element={<BBRecall colorblind={colorblind} />} />
            <Route path="/bb/recall/unlimited" element={<BBRecall colorblind={colorblind} />} />
            <Route path="/bb/recall/stats" element={<Navigate to="/bb/stats?tab=recall" replace />} />
            <Route path="/bb/sandwich"           element={<BBSandwich colorblind={colorblind} />} />
            <Route path="/bb/sandwich/archive"   element={<BBSandwich colorblind={colorblind} />} />
            <Route path="/bb/sandwich/unlimited" element={<BBSandwich colorblind={colorblind} />} />
            <Route path="/bb/sandwich/stats" element={<Navigate to="/bb/stats?tab=sandwich" replace />} />
            <Route path="/bb/how-to-play" element={<BBHowToPlay />} />
            <Route path="/bb/faq"         element={<BBFAQ />} />
          </Routes>
        </div>

        <Footer isBB={isBB} />

        {showS51Announcement && !isBB ? (
          <Season51Modal
            onClose={dismissS51Announcement}
            onRankCast={goToS51Cast}
          />
        ) : isRank ? null : showAnnouncement ? (
          <AnnouncementModal
            onClose={dismissAnnouncement}
            onPlaySandwich={goToSandwich}
          />
        ) : showBBAnnouncement && !isBB ? (
          <BBAnnouncementModal
            onClose={dismissBBAnnouncement}
            onPlayBB={goToBB}
          />
        ) : showRankAnnouncement ? (
          <RankAnnouncementModal
            onClose={dismissRankAnnouncement}
            onPlayRank={goToRank}
          />
        ) : showBBS28Announcement && isBB ? (
          <BBSeason28AnnouncementModal
            onClose={dismissBBS28Announcement}
            onPlayConnections={goToConnectionsFromBB}
          />
        ) : showCommunityAnnouncement ? (
          <CommunityAnnouncementModal
            onClose={dismissCommunityAnnouncement}
            onGoCustom={goToCustom}
            onGoCommunity={goToCommunity}
          />
        ) : null}

      </div>
    </>
  );
}