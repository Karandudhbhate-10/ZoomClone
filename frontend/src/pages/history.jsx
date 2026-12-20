import React, { useContext, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "@mui/material/Button";
import HomeIcon from "@mui/icons-material/Home";
import VideoCallRoundedIcon from "@mui/icons-material/VideoCallRounded";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import { IconButton, Snackbar } from "@mui/material";
import { AuthContext } from "../contexts/AuthContext";
import withAuth from "../utils/withAuth";
import "../App.css";

function History() {
  const { getHistoryOfUser } = useContext(AuthContext);
  const [meetings, setMeetings] = useState([]);
  const [toast, setToast] = useState("");
  const routeTo = useNavigate();

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const history = await getHistoryOfUser();
        setMeetings(Array.isArray(history) ? history : []);
      } catch (err) {
        setToast(
          err?.response?.data?.message || "Failed to load meeting history."
        );
      }
    };

    fetchHistory();
  }, [getHistoryOfUser]);

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const copyCode = (code) => {
    navigator.clipboard?.writeText(code);
    setToast(`Copied "${code}"`);
  };

  return (
    <div className="historyPage">
      <header className="navBar">
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <IconButton
            onClick={() => routeTo("/home")}
            aria-label="Back to home"
            sx={{ color: "#f8fafc" }}
          >
            <HomeIcon />
          </IconButton>
          <h2 style={{ fontSize: "1.2rem", fontWeight: 700 }}>
            Meeting History
          </h2>
        </div>

        <Button
          variant="contained"
          onClick={() => routeTo("/home")}
          sx={{
            background: "linear-gradient(135deg, #ff9839, #f97316)",
            textTransform: "none",
            fontWeight: 600,
          }}
        >
          Back to Dashboard
        </Button>
      </header>

      <main className="historyContainer">
        {meetings.length > 0 ? (
          <div className="historyGrid">
            {meetings.map((meeting, index) => (
              <div key={meeting._id || index} className="historyCard">
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "8px",
                    }}
                  >
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: "1.05rem",
                        color: "#fff",
                      }}
                    >
                      {meeting.meetingCode}
                    </span>
                    <IconButton
                      size="small"
                      onClick={() => copyCode(meeting.meetingCode)}
                      aria-label="Copy code"
                      sx={{ color: "#94a3b8" }}
                    >
                      <ContentCopyIcon fontSize="small" />
                    </IconButton>
                  </div>

                  <p style={{ color: "#94a3b8", fontSize: "0.88rem" }}>
                    {formatDate(meeting.date)}
                  </p>
                </div>

                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<VideoCallRoundedIcon />}
                  onClick={() => routeTo(`/${meeting.meetingCode}`)}
                  sx={{
                    color: "#ff9839",
                    borderColor: "rgba(255, 152, 57, 0.4)",
                    textTransform: "none",
                    fontWeight: 600,
                  }}
                >
                  Rejoin Meeting
                </Button>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              textAlign: "center",
              padding: "64px 20px",
              color: "#94a3b8",
            }}
          >
            <p style={{ fontSize: "1.1rem", marginBottom: "14px" }}>
              No past meetings found yet.
            </p>
            <Button
              variant="contained"
              onClick={() => routeTo("/home")}
              sx={{
                background: "linear-gradient(135deg, #ff9839, #f97316)",
                textTransform: "none",
                fontWeight: 600,
              }}
            >
              Start Your First Meeting
            </Button>
          </div>
        )}
      </main>

      <Snackbar
        open={Boolean(toast)}
        autoHideDuration={3000}
        onClose={() => setToast("")}
        message={toast}
      />
    </div>
  );
}

export default withAuth(History);
