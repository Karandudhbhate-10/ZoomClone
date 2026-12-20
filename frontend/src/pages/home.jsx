import React, { useContext, useState } from "react";
import { useNavigate } from "react-router-dom";
import RestoreIcon from "@mui/icons-material/Restore";
import VideocamRoundedIcon from "@mui/icons-material/VideocamRounded";
import VideoCallRoundedIcon from "@mui/icons-material/VideoCallRounded";
import LogoutRoundedIcon from "@mui/icons-material/LogoutRounded";
import { Button, TextField } from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import "../App.css";
import { AuthContext } from "../contexts/AuthContext";
import withAuth from "../utils/withAuth";
import { extractMeetingCode } from "../utils/meetingCode";

const homeTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#ff9839" },
  },
  shape: { borderRadius: 12 },
});

/** Generate a readable 3-part meeting code like "kxp-4821-rmq". */
function generateMeetingCode() {
  const chars = "abcdefghijkmnpqrstuvwxyz23456789";
  const part = (len) =>
    Array.from({ length: len }, () =>
      chars.charAt(Math.floor(Math.random() * chars.length))
    ).join("");
  return `${part(3)}-${part(4)}-${part(3)}`;
}

function HomeComponent() {
  const navigate = useNavigate();
  const [meetingCode, setMeetingCode] = useState("");
  const [error, setError] = useState("");

  const { userData, addToUserHistory, handleLogout } = useContext(AuthContext);

  const joinRoom = async (code) => {
    try {
      await addToUserHistory(code);
    } catch (err) {
      console.error("Failed to save meeting history:", err);
    }
    navigate(`/${code}`);
  };

  const handleJoinVideoCall = async (e) => {
    e.preventDefault();
    const extractedCode = extractMeetingCode(meetingCode);
    if (!extractedCode) {
      setError("Please enter a valid meeting code or invite link.");
      return;
    }

    setError("");
    await joinRoom(extractedCode);
  };

  const handleInstantMeeting = async () => {
    const newCode = generateMeetingCode();
    await joinRoom(newCode);
  };

  return (
    <ThemeProvider theme={homeTheme}>
      <div className="dashboardPage">
        <header className="navBar">
          <div className="brandLogo">
            <span className="brandDot">
              <VideocamRoundedIcon fontSize="small" />
            </span>
            <span>Baat Cheet</span>
          </div>

          <div className="navActions">
            {userData?.name && (
              <span
                style={{
                  color: "#94a3b8",
                  fontSize: "0.9rem",
                  marginRight: "6px",
                }}
              >
                Hi, <strong style={{ color: "#f8fafc" }}>{userData.name}</strong>
              </span>
            )}

            <Button
              startIcon={<RestoreIcon />}
              onClick={() => navigate("/history")}
              sx={{ color: "#e2e8f0", textTransform: "none", fontWeight: 600 }}
            >
              History
            </Button>

            <Button
              variant="outlined"
              startIcon={<LogoutRoundedIcon />}
              onClick={handleLogout}
              sx={{
                color: "#f8fafc",
                borderColor: "rgba(255,255,255,0.18)",
                textTransform: "none",
              }}
            >
              Logout
            </Button>
          </div>
        </header>

        <main className="meetContainer">
          <div className="leftPanel">
            <h2>
              Video calls and meetings for{" "}
              <span className="heroAccent">everyone.</span>
            </h2>
            <p className="leftPanelSub">
              Start an instant meeting with a shareable code or join an existing
              conversation in seconds.
            </p>

            <div className="homeCard">
              <Button
                fullWidth
                variant="contained"
                size="large"
                startIcon={<VideoCallRoundedIcon />}
                onClick={handleInstantMeeting}
                sx={{
                  py: 1.4,
                  fontWeight: 700,
                  color: "#fff",
                  textTransform: "none",
                  fontSize: "1rem",
                  mb: 2.5,
                }}
              >
                New Instant Meeting
              </Button>

              <form
                onSubmit={handleJoinVideoCall}
                style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}
              >
                <TextField
                  fullWidth
                  value={meetingCode}
                  onChange={(e) => {
                    setMeetingCode(e.target.value);
                    if (error) setError("");
                  }}
                  id="meeting-code-input"
                  label="Enter a meeting code or paste link"
                  variant="outlined"
                  error={Boolean(error)}
                  helperText={error}
                />
                <Button
                  type="submit"
                  variant="outlined"
                  sx={{
                    height: "56px",
                    px: 3,
                    fontWeight: 600,
                    textTransform: "none",
                  }}
                >
                  Join
                </Button>
              </form>
            </div>
          </div>

          <div className="rightPanel">
            <img src="/logo3.png" alt="Video call illustration" />
          </div>
        </main>
      </div>
    </ThemeProvider>
  );
}

export default withAuth(HomeComponent);
