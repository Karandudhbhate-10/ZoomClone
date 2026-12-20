import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import VideocamRoundedIcon from "@mui/icons-material/VideocamRounded";
import ArrowForwardRoundedIcon from "@mui/icons-material/ArrowForwardRounded";
import { extractMeetingCode } from "../utils/meetingCode";
import "../App.css";

export default function LandingPage() {
  const navigate = useNavigate();
  const [quickCode, setQuickCode] = useState("");
  const isLoggedIn = Boolean(localStorage.getItem("token"));

  const handleQuickJoin = (e) => {
    e.preventDefault();
    const target = extractMeetingCode(quickCode) || "aljk23";
    navigate(`/${target}`);
  };

  return (
    <div
      className="landingPageContainer"
      style={{ backgroundImage: "url(/background.png)" }}
    >
      <div className="landingOverlay" />

      <div className="landingContent">
        <nav className="landingNav">
          <Link to="/" className="brandLogo">
            <span className="brandDot">
              <VideocamRoundedIcon fontSize="small" />
            </span>
            <span>Baat Cheet</span>
          </Link>

          <div className="navlist">
            {/* Fixed demo room code so two guests can test together right away */}
            <button
              type="button"
              className="navGhostBtn"
              onClick={() => navigate("/aljk23")}
            >
              Join as Guest
            </button>

            <button
              type="button"
              className="navActionBtn"
              onClick={() => navigate(isLoggedIn ? "/home" : "/auth")}
            >
              {isLoggedIn ? "Dashboard" : "Sign In"}
            </button>
          </div>
        </nav>

        <main className="landingMainContainer">
          <div>
            <div className="heroBadge">Instant Peer-to-Peer Video Meetings</div>

            <h1 className="heroTitle">
              <span className="heroAccent">Connect</span> face to face,
              <br />
              without friction.
            </h1>

            <p className="heroSubtitle">
              Crystal-clear WebRTC video calls, screen sharing, live emoji
              reactions, and real-time room chat—no downloads required.
            </p>

            <form onSubmit={handleQuickJoin} className="heroQuickJoin">
              <input
                type="text"
                className="heroInput"
                placeholder="Enter meeting code or paste link"
                value={quickCode}
                onChange={(e) => setQuickCode(e.target.value)}
                aria-label="Meeting code or link"
              />
              <button type="submit" className="navActionBtn">
                <span>{quickCode.trim() ? "Join Room" : "Try Demo Room"}</span>
                <ArrowForwardRoundedIcon fontSize="small" />
              </button>
            </form>

            <div className="featurePills">
              <span className="featurePill">HD Video &amp; Audio</span>
              <span className="featurePill">Screen Sharing</span>
              <span className="featurePill">Live Reactions &amp; Hand Raise</span>
              <span className="featurePill">In-Call Chat</span>
            </div>
          </div>

          <div className="heroVisual">
            <img src="/mobile.png" alt="Baat Cheet video call preview" />
          </div>
        </main>
      </div>
    </div>
  );
}
