# Baat Cheet — Zoom Clone

A full-stack video conferencing web app built with **React**, **Node.js / Express**, **Socket.IO**, **WebRTC**, and **MongoDB**.

---

## Project Structure

```
ZoomClone/
├── backend/
│   ├── package.json
│   └── src/
│       ├── app.js                     # Express + HTTP server + MongoDB connection
│       ├── controller/
│       │   ├── socketManager.js       # Socket.IO signaling (rooms, WebRTC signal, chat)
│       │   └── user.controller.js     # Register, login, and meeting history APIs
│       ├── models/
│       │   ├── user.model.js          # User schema (name, username, password, token)
│       │   └── meeting.model.js       # Meeting history schema (user_id, meetingCode, date)
│       └── routes/
│           └── users.routes.js        # /api/v1/users routes
└── frontend/
    ├── package.json
    └── src/
        ├── App.js                     # Client-side routes (/, /auth, /home, /history, /:url)
        ├── environment.js             # Backend server URL (auto-selects localhost in dev)
        ├── contexts/
        │   └── AuthContext.jsx        # Auth & meeting history API helpers
        ├── utils/
        │   └── withAuth.jsx           # Route guard redirecting unauthenticated users to /auth
        └── pages/
            ├── landing.jsx            # Landing page (Join as Guest / Login)
            ├── authentication.jsx     # Sign In / Sign Up page
            ├── home.jsx               # Join/create a meeting by code
            ├── history.jsx            # Past meetings list with one-click rejoin
            └── VideoMeet.jsx          # Lobby + WebRTC mesh call, screen share, and chat
```

---

## How Video Calling Works (High-Level)

1. **Lobby & Media Permissions (`VideoMeet.jsx`)**: Probes camera and microphone access independently, falling back to a black video / silent audio track if unavailable.
2. **Signaling via Socket.IO (`socketManager.js`)**:
   - Joining a room emits `join-call` with the meeting code.
   - The server broadcasts `user-joined` with the new socket ID and the list of participants in that room.
   - The new joiner creates `RTCPeerConnection` offers (`signal` events) to existing peers, who reply with answers and ICE candidates.
3. **Peer-to-Peer Media (WebRTC)**: Audio, video, and screen-sharing streams flow directly between peers. Toggling camera or screen share uses `sender.replaceTrack(...)` so the connection stays intact without renegotiating.
4. **In-Call Chat**: Messages are sent over Socket.IO (`chat-message`), stored in memory for the active room, and replayed to late joiners.

---

## Running Locally

### 1. Start the Backend

```bash
cd backend
npm install
npm run dev
```

- Runs on `http://localhost:8000` by default (override with `PORT`).
- Connects to MongoDB via `MONGO_URI` (or the configured default cluster in `backend/src/app.js`).

### 2. Start the Frontend

```bash
cd frontend
npm install
npm start
```

- Runs on `http://localhost:3000`.
- `frontend/src/environment.js` automatically points to `http://localhost:8000` when opened on `localhost` (override with `REACT_APP_SERVER_URL`).

---

## Testing Two Users Locally

1. Open `http://localhost:3000` in two browser tabs (or a normal + incognito window).
2. Click **Join as Guest** (or log in and enter the same meeting code on both).
3. Enter a username in the lobby and click **Connect** to test video, audio, screen sharing, and chat.
