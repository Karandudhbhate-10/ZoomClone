import { Server } from "socket.io";

// Room state stored in memory:
// connections[roomId]  -> array of active socket IDs in that room
// participants[roomId] -> map of socketId -> { socketId, username, mediaState }
// messages[roomId]     -> array of chat messages sent in that room
// timeOnline[socketId] -> timestamp when a socket joined
const connections = {};
const participants = {};
const messages = {};
const timeOnline = {};

/** Find the room ID that a socket currently belongs to. */
function findRoomBySocketId(socketId) {
  for (const [roomKey, roomSockets] of Object.entries(connections)) {
    if (roomSockets.includes(socketId)) {
      return roomKey;
    }
  }
  return null;
}

/**
 * Attaches Socket.IO signaling, participant metadata, reactions, and chat
 * handlers to the HTTP server.
 */
export const connectToSocket = (server) => {
  const io = new Server(server, {
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
      allowedHeaders: ["*"],
      credentials: true,
    },
  });

  io.on("connection", (socket) => {
    console.log("Socket connected:", socket.id);

    // Join a meeting room (supports either room string or { path, username, mediaState })
    socket.on("join-call", (payload) => {
      const path = typeof payload === "string" ? payload : payload?.path;
      const username =
        (typeof payload === "object" && payload?.username?.trim()) || "Guest";
      const mediaState =
        (typeof payload === "object" && payload?.mediaState) || {
          video: true,
          audio: true,
          screen: false,
          handRaised: false,
        };

      if (!path) return;

      if (!connections[path]) {
        connections[path] = [];
      }
      if (!participants[path]) {
        participants[path] = {};
      }

      if (!connections[path].includes(socket.id)) {
        connections[path].push(socket.id);
      }

      participants[path][socket.id] = {
        socketId: socket.id,
        username,
        mediaState,
      };
      timeOnline[socket.id] = new Date();

      // Notify all participants in the room with the new joiner ID, socket list, and metadata
      for (let i = 0; i < connections[path].length; i++) {
        io.to(connections[path][i]).emit(
          "user-joined",
          socket.id,
          connections[path],
          participants[path]
        );
      }

      // Replay existing chat messages in this room to the newly joined user
      if (messages[path] !== undefined) {
        for (let i = 0; i < messages[path].length; i++) {
          io.to(socket.id).emit(
            "chat-message",
            messages[path][i].data,
            messages[path][i].sender,
            messages[path][i]["socket-id-sender"],
            messages[path][i].timestamp
          );
        }
      }
    });

    // Relay WebRTC signaling payloads (SDP offers/answers & ICE candidates)
    socket.on("signal", (toId, message) => {
      io.to(toId).emit("signal", socket.id, message);
    });

    // Sync participant media state (mic muted, camera off, screen share, hand raised)
    socket.on("media-state", (nextState) => {
      const room = findRoomBySocketId(socket.id);
      if (!room || !participants[room]?.[socket.id]) return;

      participants[room][socket.id].mediaState = {
        ...participants[room][socket.id].mediaState,
        ...nextState,
      };

      connections[room].forEach((clientSocketId) => {
        if (clientSocketId !== socket.id) {
          io.to(clientSocketId).emit(
            "media-state",
            socket.id,
            participants[room][socket.id].mediaState
          );
        }
      });
    });

    // Broadcast live emoji reactions to everyone in the room
    socket.on("reaction", (emoji) => {
      const room = findRoomBySocketId(socket.id);
      if (!room || !emoji) return;

      const sender = participants[room]?.[socket.id]?.username || "Guest";
      const reactionPayload = {
        id: `${socket.id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        emoji,
        sender,
        socketId: socket.id,
      };

      connections[room].forEach((clientSocketId) => {
        io.to(clientSocketId).emit("reaction", reactionPayload);
      });
    });

    // Broadcast a chat message to everyone in the sender's room
    socket.on("chat-message", (data, sender) => {
      const matchingRoom = findRoomBySocketId(socket.id);
      if (!matchingRoom) return;

      if (messages[matchingRoom] === undefined) {
        messages[matchingRoom] = [];
      }

      const timestamp = new Date().toISOString();
      messages[matchingRoom].push({
        sender,
        data,
        timestamp,
        "socket-id-sender": socket.id,
      });

      connections[matchingRoom].forEach((clientSocketId) => {
        io.to(clientSocketId).emit(
          "chat-message",
          data,
          sender,
          socket.id,
          timestamp
        );
      });
    });

    // Clean up room membership and notify peers when a user disconnects
    socket.on("disconnect", () => {
      delete timeOnline[socket.id];

      for (const [roomKey, roomSockets] of Object.entries(connections)) {
        const index = roomSockets.indexOf(socket.id);
        if (index !== -1) {
          roomSockets.splice(index, 1);

          if (participants[roomKey]) {
            delete participants[roomKey][socket.id];
          }

          // Notify remaining participants that this user left
          for (let i = 0; i < roomSockets.length; i++) {
            io.to(roomSockets[i]).emit("user-left", socket.id);
          }

          // Remove empty rooms to avoid memory leaks
          if (roomSockets.length === 0) {
            delete connections[roomKey];
            delete participants[roomKey];
            delete messages[roomKey];
          }
        }
      }
    });
  });

  return io;
};
