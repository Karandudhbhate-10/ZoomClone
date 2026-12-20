import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import io from "socket.io-client";
import { Badge, Button, IconButton, TextField, Tooltip } from "@mui/material";
import { createTheme, ThemeProvider } from "@mui/material/styles";
import VideocamIcon from "@mui/icons-material/Videocam";
import VideocamOffIcon from "@mui/icons-material/VideocamOff";
import CallEndIcon from "@mui/icons-material/CallEnd";
import MicIcon from "@mui/icons-material/Mic";
import MicOffIcon from "@mui/icons-material/MicOff";
import ScreenShareIcon from "@mui/icons-material/ScreenShare";
import StopScreenShareIcon from "@mui/icons-material/StopScreenShare";
import ChatIcon from "@mui/icons-material/Chat";
import PeopleAltIcon from "@mui/icons-material/PeopleAlt";
import PanToolIcon from "@mui/icons-material/PanTool";
import EmojiEmotionsIcon from "@mui/icons-material/EmojiEmotions";
import PushPinIcon from "@mui/icons-material/PushPin";
import CloseIcon from "@mui/icons-material/Close";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import styles from "../styles/videoComponent.module.css";
import server from "../environment";

const callTheme = createTheme({
  palette: {
    mode: "dark",
    primary: { main: "#ff9839" },
  },
  shape: { borderRadius: 12 },
});

const peerConfigConnections = {
  iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
};

const REACTION_EMOJIS = ["👍", "❤️", "😂", "👏", "🎉"];

function getInitials(name = "Guest") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "G";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatCallDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = (totalSeconds % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

/** Create a silent audio track as a fallback when no microphone is active. */
function createSilentAudioTrack() {
  const ctx = new AudioContext();
  const oscillator = ctx.createOscillator();
  const dst = oscillator.connect(ctx.createMediaStreamDestination());
  oscillator.start();
  ctx.resume();
  return Object.assign(dst.stream.getAudioTracks()[0], { enabled: false });
}

/** Create a black video track as a fallback when no camera is active. */
function createBlackVideoTrack({ width = 640, height = 480 } = {}) {
  const canvas = Object.assign(document.createElement("canvas"), {
    width,
    height,
  });
  canvas.getContext("2d").fillRect(0, 0, width, height);
  const stream = canvas.captureStream();
  return Object.assign(stream.getVideoTracks()[0], { enabled: false });
}

function createFallbackStream() {
  return new MediaStream([createBlackVideoTrack(), createSilentAudioTrack()]);
}

/** Renders a remote participant's video tile with avatar fallback, mute badge, and pin toggle. */
function RemoteVideo({
  socketId,
  stream,
  participant,
  isPinned,
  onTogglePin,
}) {
  const videoElRef = useRef(null);
  const name = participant?.username || "Guest";
  const media = participant?.mediaState || {
    video: true,
    audio: true,
    screen: false,
    handRaised: false,
  };

  useEffect(() => {
    const el = videoElRef.current;
    if (!el || !stream) return;

    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }

    el.play().catch(() => {
      el.muted = true;
      el.play().catch(() => {});
    });
  }, [stream]);

  return (
    <div
      className={`${styles.remoteVideoCard} ${
        isPinned ? styles.remoteVideoCardPinned : ""
      } ${media.screen ? styles.remoteVideoScreen : ""}`}
    >
      <video ref={videoElRef} data-socket={socketId} autoPlay playsInline />

      {!media.video && !media.screen && (
        <div className={styles.avatarFallback}>
          <div className={styles.avatarCircle}>{getInitials(name)}</div>
          <span style={{ fontSize: "0.9rem", color: "#cbd5e1" }}>
            Camera is off
          </span>
        </div>
      )}

      {media.handRaised && (
        <div className={styles.handBadge}>
          <span>✋</span>
          <span>Hand Raised</span>
        </div>
      )}

      <div className={styles.tileTopActions}>
        <Tooltip title={isPinned ? "Unpin video" : "Pin video"}>
          <IconButton
            size="small"
            onClick={() => onTogglePin(socketId)}
            sx={{
              backgroundColor: isPinned
                ? "rgba(255, 152, 57, 0.9)"
                : "rgba(2, 6, 23, 0.65)",
              color: "#fff",
              "&:hover": { backgroundColor: "rgba(255, 152, 57, 0.85)" },
            }}
          >
            <PushPinIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </div>

      <div className={styles.tileNamePill}>
        {!media.audio && (
          <MicOffIcon sx={{ fontSize: "1rem", color: "#f87171" }} />
        )}
        <span>{name}</span>
      </div>
    </div>
  );
}

export default function VideoMeetComponent() {
  const { url: roomCode } = useParams();
  const navigate = useNavigate();

  const socketRef = useRef(null);
  const socketIdRef = useRef(null);
  const localVideoRef = useRef(null);
  const localStreamRef = useRef(null);
  const inCallRef = useRef(false);
  const chatEndRef = useRef(null);

  const connectionsRef = useRef({});
  const remoteStreamsRef = useRef({});
  const pendingCandidatesRef = useRef({});

  const [videoAvailable, setVideoAvailable] = useState(false);
  const [audioAvailable, setAudioAvailable] = useState(false);
  const [screenAvailable, setScreenAvailable] = useState(false);

  const [video, setVideo] = useState(false);
  const [audio, setAudio] = useState(false);
  const [screen, setScreen] = useState(false);
  const [handRaised, setHandRaised] = useState(false);

  // Side drawer: null | "chat" | "participants"
  const [activePanel, setActivePanel] = useState(null);
  const activePanelRef = useRef(null);

  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState("");
  const [newMessages, setNewMessages] = useState(0);

  const [askForUsername, setAskForUsername] = useState(true);
  const [username, setUsername] = useState("");
  const [videos, setVideos] = useState([]);
  const [participantsInfo, setParticipantsInfo] = useState({});
  const [pinnedSocketId, setPinnedSocketId] = useState(null);

  const [showReactionPicker, setShowReactionPicker] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState([]);

  const [callSeconds, setCallSeconds] = useState(0);
  const [socketStatus, setSocketStatus] = useState("idle");
  const [socketError, setSocketError] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  const replaceTrackOnPeers = (kind, newTrack) => {
    Object.values(connectionsRef.current).forEach((pc) => {
      const sender = pc.getSenders().find((s) => s.track?.kind === kind);
      if (sender) {
        sender.replaceTrack(newTrack).catch((err) => console.error(err));
      } else if (localStreamRef.current) {
        pc.addTrack(newTrack, localStreamRef.current);
      }
    });
  };

  const attachLocalStream = (stream) => {
    localStreamRef.current = stream;
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
    }
  };

  const emitMediaState = (partial) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit("media-state", partial);
    }
  };

  const cleanupCall = () => {
    inCallRef.current = false;

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    Object.values(connectionsRef.current).forEach((pc) => {
      try {
        pc.close();
      } catch (err) {
        console.error(err);
      }
    });
    connectionsRef.current = {};
    remoteStreamsRef.current = {};
    pendingCandidatesRef.current = {};

    if (socketRef.current) {
      socketRef.current.disconnect();
      socketRef.current = null;
    }
  };

  /** Probe camera, microphone, and screen-share availability once on mount. */
  useEffect(() => {
    let cancelled = false;

    const getPermissions = async () => {
      let hasVideo = false;
      let hasAudio = false;

      try {
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        videoStream.getTracks().forEach((t) => t.stop());
        hasVideo = true;
      } catch {
        hasVideo = false;
      }

      try {
        const audioStream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        audioStream.getTracks().forEach((t) => t.stop());
        hasAudio = true;
      } catch {
        hasAudio = false;
      }

      if (cancelled) return;

      setVideoAvailable(hasVideo);
      setAudioAvailable(hasAudio);
      setVideo(hasVideo);
      setAudio(hasAudio);
      setScreenAvailable(Boolean(navigator.mediaDevices?.getDisplayMedia));

      let stream;
      if (hasVideo || hasAudio) {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: hasVideo,
            audio: hasAudio,
          });
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          if (!hasVideo) stream.addTrack(createBlackVideoTrack());
          if (!hasAudio) stream.addTrack(createSilentAudioTrack());
        } catch (err) {
          console.error("Failed to acquire initial media stream:", err);
          stream = createFallbackStream();
        }
      } else {
        stream = createFallbackStream();
      }

      if (cancelled) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      attachLocalStream(stream);

      if (inCallRef.current) {
        const vTrack = stream.getVideoTracks()[0];
        const aTrack = stream.getAudioTracks()[0];
        if (vTrack) replaceTrackOnPeers("video", vTrack);
        if (aTrack) replaceTrackOnPeers("audio", aTrack);
      }
    };

    getPermissions();

    return () => {
      cancelled = true;
      cleanupCall();
    };
  }, []);

  // Re-attach localStream when switching from Lobby view to Call view
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [askForUsername]);

  // Call duration timer
  useEffect(() => {
    if (askForUsername) return;
    const interval = setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [askForUsername]);

  // Auto-scroll chat to latest message
  useEffect(() => {
    if (activePanel === "chat") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, activePanel]);

  const flushPendingCandidates = async (peerId, pc) => {
    const queued = pendingCandidatesRef.current[peerId] || [];
    pendingCandidatesRef.current[peerId] = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (err) {
        console.error("Error adding queued ICE candidate:", err);
      }
    }
  };

  const createPeerConnection = (remoteSocketId) => {
    if (connectionsRef.current[remoteSocketId]) {
      return connectionsRef.current[remoteSocketId];
    }

    const pc = new RTCPeerConnection(peerConfigConnections);

    pc.onicecandidate = (event) => {
      if (event.candidate && socketRef.current) {
        socketRef.current.emit(
          "signal",
          remoteSocketId,
          JSON.stringify({ ice: event.candidate })
        );
      }
    };

    pc.ontrack = (event) => {
      let remoteStream = remoteStreamsRef.current[remoteSocketId];
      if (!remoteStream) {
        remoteStream = event.streams[0] || new MediaStream();
        remoteStreamsRef.current[remoteSocketId] = remoteStream;
      }

      if (!remoteStream.getTracks().includes(event.track)) {
        remoteStream.addTrack(event.track);
      }

      setVideos((prevVideos) => {
        const exists = prevVideos.some((v) => v.socketId === remoteSocketId);
        if (exists) {
          return prevVideos.map((v) =>
            v.socketId === remoteSocketId ? { ...v, stream: remoteStream } : v
          );
        }
        return [...prevVideos, { socketId: remoteSocketId, stream: remoteStream }];
      });
    };

    if (!localStreamRef.current) {
      attachLocalStream(createFallbackStream());
    }

    localStreamRef.current.getTracks().forEach((track) => {
      pc.addTrack(track, localStreamRef.current);
    });

    connectionsRef.current[remoteSocketId] = pc;
    return pc;
  };

  const gotMessageFromServer = async (fromId, rawMessage) => {
    if (fromId === socketIdRef.current) return;

    const signal = JSON.parse(rawMessage);
    let pc = connectionsRef.current[fromId];

    if (!pc && signal.sdp?.type === "offer") {
      pc = createPeerConnection(fromId);
    }

    if (!pc) return;

    try {
      if (signal.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
        await flushPendingCandidates(fromId, pc);

        if (signal.sdp.type === "offer") {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socketRef.current.emit(
            "signal",
            fromId,
            JSON.stringify({ sdp: pc.localDescription })
          );
        }
      }

      if (signal.ice) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(signal.ice));
        } else {
          if (!pendingCandidatesRef.current[fromId]) {
            pendingCandidatesRef.current[fromId] = [];
          }
          pendingCandidatesRef.current[fromId].push(signal.ice);
        }
      }
    } catch (err) {
      console.error("Signaling error:", err);
    }
  };

  const addMessage = (data, sender, socketIdSender, timestamp) => {
    setMessages((prev) => [
      ...prev,
      {
        sender,
        data,
        isOwn: socketIdSender === socketIdRef.current,
        timestamp: timestamp || new Date().toISOString(),
      },
    ]);
    if (
      socketIdSender !== socketIdRef.current &&
      activePanelRef.current !== "chat"
    ) {
      setNewMessages((count) => count + 1);
    }
  };

  const connectToSocketServer = (joinUsername, initialMediaState) => {
    setSocketStatus("connecting");
    setSocketError("");

    const socket = io(server);
    socketRef.current = socket;

    socket.on("signal", gotMessageFromServer);
    socket.on("chat-message", addMessage);

    socket.on("media-state", (peerSocketId, nextState) => {
      setParticipantsInfo((prev) => ({
        ...prev,
        [peerSocketId]: {
          ...(prev[peerSocketId] || { username: "Guest" }),
          mediaState: nextState,
        },
      }));
    });

    socket.on("reaction", (reactionPayload) => {
      setFloatingReactions((prev) => [...prev, reactionPayload]);
      setTimeout(() => {
        setFloatingReactions((prev) =>
          prev.filter((r) => r.id !== reactionPayload.id)
        );
      }, 2600);
    });

    socket.on("connect", () => {
      socketIdRef.current = socket.id;
      setSocketStatus("connected");
      setSocketError("");
      socket.emit("join-call", {
        path: roomCode || "default-room",
        username: joinUsername,
        mediaState: initialMediaState,
      });
    });

    socket.on("connect_error", (err) => {
      setSocketStatus("error");
      setSocketError(
        `Unable to reach signaling server at ${server} (${err.message}). Make sure the backend server is running.`
      );
    });

    socket.on("disconnect", () => {
      if (inCallRef.current) {
        setSocketStatus("error");
        setSocketError("Disconnected from signaling server. Reconnecting...");
      }
    });

    socket.on("user-left", (id) => {
      setVideos((prev) => prev.filter((v) => v.socketId !== id));
      setPinnedSocketId((prev) => (prev === id ? null : prev));
      setParticipantsInfo((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      if (connectionsRef.current[id]) {
        connectionsRef.current[id].close();
        delete connectionsRef.current[id];
      }
      delete remoteStreamsRef.current[id];
      delete pendingCandidatesRef.current[id];
    });

    socket.on("user-joined", (joinedId, clients, participantsMap) => {
      if (!Array.isArray(clients)) return;

      if (participantsMap) {
        setParticipantsInfo(participantsMap);
      }

      clients.forEach((clientId) => {
        if (
          clientId !== socketIdRef.current &&
          !connectionsRef.current[clientId]
        ) {
          createPeerConnection(clientId);
        }
      });

      if (joinedId === socketIdRef.current) {
        Object.entries(connectionsRef.current).forEach(([peerId, pc]) => {
          pc.createOffer()
            .then((offer) => pc.setLocalDescription(offer))
            .then(() => {
              socket.emit(
                "signal",
                peerId,
                JSON.stringify({ sdp: pc.localDescription })
              );
            })
            .catch((err) => console.error("Offer creation error:", err));
        });
      }
    });
  };

  /** Toggle camera on/off (works in both lobby and live call). */
  const handleVideo = async () => {
    if (screen) return;

    const nextVideo = !video;
    if (nextVideo && videoAvailable) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        const newVideoTrack = camStream.getVideoTracks()[0];
        const currentStream = localStreamRef.current || createFallbackStream();

        currentStream.getVideoTracks().forEach((t) => {
          t.stop();
          currentStream.removeTrack(t);
        });
        currentStream.addTrack(newVideoTrack);

        attachLocalStream(currentStream);
        replaceTrackOnPeers("video", newVideoTrack);
        setVideo(true);
        emitMediaState({ video: true });
      } catch (err) {
        console.error("Could not enable camera:", err);
      }
    } else {
      const currentStream = localStreamRef.current;
      if (currentStream) {
        currentStream.getVideoTracks().forEach((t) => {
          t.stop();
          currentStream.removeTrack(t);
        });
        const blackTrack = createBlackVideoTrack();
        currentStream.addTrack(blackTrack);
        attachLocalStream(currentStream);
        replaceTrackOnPeers("video", blackTrack);
      }
      setVideo(false);
      emitMediaState({ video: false });
    }
  };

  /** Toggle microphone mute/unmute (works in both lobby and live call). */
  const handleAudio = () => {
    const nextAudio = !audio && audioAvailable;
    const currentStream = localStreamRef.current;
    if (currentStream) {
      currentStream.getAudioTracks().forEach((track) => {
        track.enabled = nextAudio;
      });
    }
    setAudio(nextAudio);
    emitMediaState({ audio: nextAudio });
  };

  const stopScreenShare = async () => {
    setScreen(false);
    emitMediaState({ screen: false });

    if (video && videoAvailable) {
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({
          video: true,
        });
        const camTrack = camStream.getVideoTracks()[0];
        const currentStream = localStreamRef.current || createFallbackStream();
        currentStream.getVideoTracks().forEach((t) => {
          t.stop();
          currentStream.removeTrack(t);
        });
        currentStream.addTrack(camTrack);
        attachLocalStream(currentStream);
        replaceTrackOnPeers("video", camTrack);
        return;
      } catch (err) {
        console.error("Failed to restore camera after screen share:", err);
      }
    }

    const currentStream = localStreamRef.current;
    if (currentStream) {
      currentStream.getVideoTracks().forEach((t) => {
        t.stop();
        currentStream.removeTrack(t);
      });
      const blackTrack = createBlackVideoTrack();
      currentStream.addTrack(blackTrack);
      attachLocalStream(currentStream);
      replaceTrackOnPeers("video", blackTrack);
    }
  };

  const handleScreen = async () => {
    if (screen) {
      await stopScreenShare();
      return;
    }

    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
      });
      const screenTrack = displayStream.getVideoTracks()[0];
      const currentStream = localStreamRef.current || createFallbackStream();

      currentStream.getVideoTracks().forEach((t) => {
        t.stop();
        currentStream.removeTrack(t);
      });
      currentStream.addTrack(screenTrack);

      attachLocalStream(currentStream);
      replaceTrackOnPeers("video", screenTrack);
      setScreen(true);
      emitMediaState({ screen: true });

      screenTrack.onended = () => {
        stopScreenShare();
      };
    } catch (err) {
      console.error("Screen share cancelled or failed:", err);
    }
  };

  const handleRaiseHand = () => {
    const next = !handRaised;
    setHandRaised(next);
    emitMediaState({ handRaised: next });
  };

  const sendReaction = (emoji) => {
    socketRef.current?.emit("reaction", emoji);
    setShowReactionPicker(false);
  };

  const togglePanel = (panelName) => {
    const next = activePanel === panelName ? null : panelName;
    activePanelRef.current = next;
    setActivePanel(next);
    if (next === "chat") {
      setNewMessages(0);
    }
  };

  const handleTogglePin = (targetId) => {
    setPinnedSocketId((prev) => (prev === targetId ? null : targetId));
  };

  const handleEndCall = () => {
    cleanupCall();
    if (localStorage.getItem("token")) {
      navigate("/home");
    } else {
      navigate("/");
    }
  };

  const sendMessage = (e) => {
    if (e) e.preventDefault();
    const trimmed = message.trim();
    if (!trimmed || !socketRef.current) return;

    socketRef.current.emit("chat-message", trimmed, username || "Guest");
    setMessage("");
  };

  const copyRoomLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const connect = (e) => {
    if (e) e.preventDefault();
    const finalName = username.trim() || "Guest";
    inCallRef.current = true;
    setUsername(finalName);
    setAskForUsername(false);
    connectToSocketServer(finalName, {
      video,
      audio,
      screen: false,
      handRaised: false,
    });
  };

  const totalParticipants = videos.length + 1;
  const displayName = username.trim() || "Guest";

  return (
    <ThemeProvider theme={callTheme}>
      {askForUsername ? (
        <div className={styles.lobbyContainer}>
          <div className={styles.lobbyCard}>
            <div className={styles.lobbyPreviewWrap}>
              <video
                className={styles.lobbyPreview}
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
              />

              {!video && (
                <div className={styles.avatarFallback}>
                  <div className={styles.avatarCircle}>
                    {getInitials(displayName)}
                  </div>
                  <span style={{ color: "#94a3b8", fontSize: "0.9rem" }}>
                    {videoAvailable
                      ? "Camera turned off"
                      : "No camera detected"}
                  </span>
                  {videoAvailable && (
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<VideocamIcon />}
                      onClick={handleVideo}
                      sx={{
                        color: "#f8fafc",
                        borderColor: "rgba(255,255,255,0.25)",
                        textTransform: "none",
                        borderRadius: "999px",
                      }}
                    >
                      Turn on camera
                    </Button>
                  )}
                </div>
              )}

              <div className={styles.lobbyPreviewControls}>
                <Tooltip title={audio ? "Mute mic" : "Unmute mic"}>
                  <IconButton
                    onClick={handleAudio}
                    className={`${styles.controlBtn} ${
                      !audio ? styles.controlBtnDanger : ""
                    }`}
                  >
                    {audio ? <MicIcon /> : <MicOffIcon />}
                  </IconButton>
                </Tooltip>

                <Tooltip title={video ? "Turn off camera" : "Turn on camera"}>
                  <IconButton
                    onClick={handleVideo}
                    className={`${styles.controlBtn} ${
                      !video ? styles.controlBtnDanger : ""
                    }`}
                  >
                    {video ? <VideocamIcon /> : <VideocamOffIcon />}
                  </IconButton>
                </Tooltip>
              </div>
            </div>

            <form onSubmit={connect} className={styles.lobbyFormSide}>
              <Button
                startIcon={<ArrowBackRoundedIcon />}
                onClick={() =>
                  navigate(localStorage.getItem("token") ? "/home" : "/")
                }
                sx={{
                  width: "fit-content",
                  color: "#94a3b8",
                  textTransform: "none",
                  px: 0,
                }}
              >
                Leave Lobby
              </Button>

              <span className={styles.lobbyRoomBadge}>Room: {roomCode}</span>

              <h2 style={{ fontSize: "1.75rem", fontWeight: 700 }}>
                Ready to join?
              </h2>
              <p style={{ color: "#94a3b8", fontSize: "0.92rem" }}>
                Choose your display name and check your mic &amp; camera before
                entering the room.
              </p>

              <TextField
                id="lobby-username"
                label="Your Display Name"
                placeholder="e.g. Karan"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                variant="outlined"
                fullWidth
              />

              <Button
                type="submit"
                variant="contained"
                size="large"
                sx={{
                  py: 1.4,
                  fontWeight: 700,
                  color: "#fff",
                  textTransform: "none",
                  fontSize: "1rem",
                }}
              >
                Join Meeting
              </Button>
            </form>
          </div>
        </div>
      ) : (
        <div className={styles.meetVideoContainer}>
          <header className={styles.statusBar}>
            <div className={styles.statusIndicator}>
              <span
                className={styles.statusDot}
                style={{
                  backgroundColor:
                    socketStatus === "connected"
                      ? "#22c55e"
                      : socketStatus === "error"
                      ? "#ef4444"
                      : "#f59e0b",
                }}
              />
              <span>
                <strong>{roomCode}</strong>
              </span>
              <span className={styles.timerPill}>
                {formatCallDuration(callSeconds)}
              </span>
              <span style={{ color: "#94a3b8" }}>
                {socketStatus === "connected"
                  ? `${totalParticipants} in call`
                  : socketStatus === "error"
                  ? "Server Disconnected"
                  : "Connecting..."}
              </span>
            </div>

            <Button
              size="small"
              variant="outlined"
              startIcon={<ContentCopyIcon fontSize="small" />}
              onClick={copyRoomLink}
              sx={{
                color: "#f8fafc",
                borderColor: "rgba(255,255,255,0.2)",
                textTransform: "none",
                borderRadius: "999px",
              }}
            >
              {copiedLink ? "Copied Invite!" : "Copy Invite Link"}
            </Button>
          </header>

          <div className={styles.callBody}>
            <div className={styles.conferenceView}>
              {socketStatus === "error" ? (
                <div className={styles.errorMessage}>
                  <p style={{ fontWeight: 600, marginBottom: "8px" }}>
                    Backend Signaling Server Offline
                  </p>
                  <p style={{ fontSize: "0.9rem" }}>{socketError}</p>
                </div>
              ) : videos.length === 0 ? (
                <div className={styles.waitingMessage}>
                  <p style={{ fontWeight: 700, fontSize: "1.1rem", marginBottom: "8px" }}>
                    You&apos;re the only one here
                  </p>
                  <p style={{ fontSize: "0.92rem", color: "#94a3b8", marginBottom: "16px" }}>
                    Share the invite link so others can join room{" "}
                    <strong>{roomCode}</strong>.
                  </p>
                  <Button
                    variant="contained"
                    startIcon={<ContentCopyIcon />}
                    onClick={copyRoomLink}
                    sx={{ color: "#fff", textTransform: "none", fontWeight: 600 }}
                  >
                    {copiedLink ? "Link Copied!" : "Copy Room Link"}
                  </Button>
                </div>
              ) : (
                videos
                  .filter((v) => !pinnedSocketId || v.socketId === pinnedSocketId)
                  .map((remoteVideo) => (
                    <RemoteVideo
                      key={remoteVideo.socketId}
                      socketId={remoteVideo.socketId}
                      stream={remoteVideo.stream}
                      participant={participantsInfo[remoteVideo.socketId]}
                      isPinned={pinnedSocketId === remoteVideo.socketId}
                      onTogglePin={handleTogglePin}
                    />
                  ))
              )}
            </div>

            {/* Side Drawer: Chat or Participants */}
            {activePanel === "chat" && (
              <aside className={styles.sidePanel}>
                <div className={styles.panelHeader}>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>
                    In-Call Chat
                  </h3>
                  <IconButton
                    onClick={() => togglePanel("chat")}
                    size="small"
                    aria-label="Close chat"
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </div>

                <div className={styles.chattingDisplay}>
                  {messages.length > 0 ? (
                    messages.map((item, index) => (
                      <div
                        key={index}
                        className={`${styles.chatBubble} ${
                          item.isOwn ? styles.chatBubbleOwn : ""
                        }`}
                      >
                        <div className={styles.chatMeta}>
                          <strong style={{ color: "#f8fafc" }}>
                            {item.isOwn ? "You" : item.sender}
                          </strong>
                          <span>
                            {new Date(item.timestamp).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <p style={{ fontSize: "0.92rem", wordBreak: "break-word" }}>
                          {item.data}
                        </p>
                      </div>
                    ))
                  ) : (
                    <p
                      style={{
                        color: "#94a3b8",
                        textAlign: "center",
                        marginTop: "24px",
                        fontSize: "0.9rem",
                      }}
                    >
                      Messages sent here are visible to everyone in the call.
                    </p>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <form onSubmit={sendMessage} className={styles.chattingArea}>
                  <TextField
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    id="chat-input"
                    placeholder="Send a message..."
                    variant="outlined"
                    size="small"
                    fullWidth
                  />
                  <IconButton
                    type="submit"
                    color="primary"
                    disabled={!message.trim()}
                    aria-label="Send message"
                  >
                    <SendRoundedIcon />
                  </IconButton>
                </form>
              </aside>
            )}

            {activePanel === "participants" && (
              <aside className={styles.sidePanel}>
                <div className={styles.panelHeader}>
                  <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>
                    Participants ({totalParticipants})
                  </h3>
                  <IconButton
                    onClick={() => togglePanel("participants")}
                    size="small"
                    aria-label="Close participants"
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </div>

                <div className={styles.chattingDisplay}>
                  <div className={styles.participantRow}>
                    <div className={styles.participantMeta}>
                      <div className={styles.participantAvatarSmall}>
                        {getInitials(displayName)}
                      </div>
                      <div>
                        <p style={{ fontWeight: 600, fontSize: "0.92rem" }}>
                          {displayName} (You)
                        </p>
                        {handRaised && (
                          <span style={{ fontSize: "0.75rem", color: "#fbbf24" }}>
                            ✋ Hand raised
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "6px", color: "#94a3b8" }}>
                      {audio ? (
                        <MicIcon fontSize="small" />
                      ) : (
                        <MicOffIcon fontSize="small" sx={{ color: "#f87171" }} />
                      )}
                      {video ? (
                        <VideocamIcon fontSize="small" />
                      ) : (
                        <VideocamOffIcon fontSize="small" sx={{ color: "#f87171" }} />
                      )}
                    </div>
                  </div>

                  {videos.map((v) => {
                    const p = participantsInfo[v.socketId];
                    const pName = p?.username || "Guest";
                    const pMedia = p?.mediaState || {
                      video: true,
                      audio: true,
                      handRaised: false,
                    };
                    return (
                      <div key={v.socketId} className={styles.participantRow}>
                        <div className={styles.participantMeta}>
                          <div className={styles.participantAvatarSmall}>
                            {getInitials(pName)}
                          </div>
                          <div>
                            <p style={{ fontWeight: 600, fontSize: "0.92rem" }}>
                              {pName}
                            </p>
                            {pMedia.handRaised && (
                              <span style={{ fontSize: "0.75rem", color: "#fbbf24" }}>
                                ✋ Hand raised
                              </span>
                            )}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: "6px", color: "#94a3b8" }}>
                          {pMedia.audio ? (
                            <MicIcon fontSize="small" />
                          ) : (
                            <MicOffIcon fontSize="small" sx={{ color: "#f87171" }} />
                          )}
                          {pMedia.video ? (
                            <VideocamIcon fontSize="small" />
                          ) : (
                            <VideocamOffIcon
                              fontSize="small"
                              sx={{ color: "#f87171" }}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </aside>
            )}
          </div>

          {/* Floating Self-View PiP */}
          <div className={styles.selfVideoCard}>
            <video
              className={`${styles.meetUserVideo} ${
                !screen ? styles.mirroredVideo : ""
              }`}
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
            />
            {!video && !screen && (
              <div className={styles.avatarFallback}>
                <div
                  className={styles.avatarCircle}
                  style={{ width: 46, height: 46, fontSize: "1.05rem" }}
                >
                  {getInitials(displayName)}
                </div>
              </div>
            )}
            {handRaised && (
              <div className={styles.handBadge} style={{ padding: "2px 8px" }}>
                ✋
              </div>
            )}
            <div className={styles.tileNamePill}>
              {!audio && (
                <MicOffIcon sx={{ fontSize: "0.9rem", color: "#f87171" }} />
              )}
              <span>You</span>
            </div>
          </div>

          {/* Floating Live Reactions */}
          {floatingReactions.length > 0 && (
            <div className={styles.reactionsOverlay}>
              {floatingReactions.map((r) => (
                <div key={r.id} className={styles.floatingReaction}>
                  <span className={styles.floatingReactionEmoji}>
                    {r.emoji}
                  </span>
                  <span className={styles.floatingReactionSender}>
                    {r.sender}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Bottom Control Dock */}
          <div className={styles.dockWrapper}>
            {showReactionPicker && (
              <div className={styles.reactionPicker}>
                {REACTION_EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className={styles.reactionBtn}
                    onClick={() => sendReaction(emoji)}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}

            <div className={styles.buttonContainers}>
              <Tooltip title={audio ? "Mute" : "Unmute"}>
                <IconButton
                  onClick={handleAudio}
                  className={`${styles.controlBtn} ${
                    !audio ? styles.controlBtnDanger : ""
                  }`}
                  aria-label={audio ? "Mute microphone" : "Unmute microphone"}
                >
                  {audio ? <MicIcon /> : <MicOffIcon />}
                </IconButton>
              </Tooltip>

              <Tooltip title={video ? "Stop camera" : "Start camera"}>
                <IconButton
                  onClick={handleVideo}
                  className={`${styles.controlBtn} ${
                    !video ? styles.controlBtnDanger : ""
                  }`}
                  aria-label={video ? "Turn off camera" : "Turn on camera"}
                >
                  {video ? <VideocamIcon /> : <VideocamOffIcon />}
                </IconButton>
              </Tooltip>

              {screenAvailable && (
                <Tooltip title={screen ? "Stop sharing" : "Share screen"}>
                  <IconButton
                    onClick={handleScreen}
                    className={`${styles.controlBtn} ${
                      screen ? styles.controlBtnActive : ""
                    }`}
                    aria-label={screen ? "Stop screen share" : "Share screen"}
                  >
                    {screen ? <StopScreenShareIcon /> : <ScreenShareIcon />}
                  </IconButton>
                </Tooltip>
              )}

              <Tooltip title={handRaised ? "Lower hand" : "Raise hand"}>
                <IconButton
                  onClick={handleRaiseHand}
                  className={`${styles.controlBtn} ${
                    handRaised ? styles.controlBtnActive : ""
                  }`}
                  aria-label="Raise hand"
                >
                  <PanToolIcon />
                </IconButton>
              </Tooltip>

              <Tooltip title="Send reaction">
                <IconButton
                  onClick={() => setShowReactionPicker((prev) => !prev)}
                  className={`${styles.controlBtn} ${
                    showReactionPicker ? styles.controlBtnActive : ""
                  }`}
                  aria-label="Reactions"
                >
                  <EmojiEmotionsIcon />
                </IconButton>
              </Tooltip>

              <Tooltip title="Chat">
                <Badge badgeContent={newMessages} max={99} color="warning">
                  <IconButton
                    onClick={() => togglePanel("chat")}
                    className={`${styles.controlBtn} ${
                      activePanel === "chat" ? styles.controlBtnActive : ""
                    }`}
                    aria-label="Toggle chat"
                  >
                    <ChatIcon />
                  </IconButton>
                </Badge>
              </Tooltip>

              <Tooltip title="Participants">
                <Badge badgeContent={totalParticipants} color="primary">
                  <IconButton
                    onClick={() => togglePanel("participants")}
                    className={`${styles.controlBtn} ${
                      activePanel === "participants"
                        ? styles.controlBtnActive
                        : ""
                    }`}
                    aria-label="Toggle participants"
                  >
                    <PeopleAltIcon />
                  </IconButton>
                </Badge>
              </Tooltip>

              <Tooltip title="Leave call">
                <IconButton
                  onClick={handleEndCall}
                  className={styles.endCallBtn}
                  aria-label="End call"
                >
                  <CallEndIcon />
                </IconButton>
              </Tooltip>
            </div>
          </div>
        </div>
      )}
    </ThemeProvider>
  );
}
