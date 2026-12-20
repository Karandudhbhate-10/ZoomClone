import express from "express";
import { createServer } from "node:http";
import cors from "cors";
import mongoose from "mongoose";

import { connectToSocket } from "./controller/socketManager.js";
import userRoutes from "./routes/users.routes.js";

const app = express();
const server = createServer(app);
connectToSocket(server);

const PORT = process.env.PORT || 8000;
const MONGO_URI =
  process.env.MONGO_URI ||
  "mongodb+srv://karandudhbhate2_db_user:70pNM28cuYw9Bj6u@zoomcluster.yratb07.mongodb.net/?appName=ZoomCluster";

app.set("port", PORT);
app.use(cors());
app.use(express.json({ limit: "40kb" }));
app.use(express.urlencoded({ limit: "40kb", extended: true }));

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    dbConnected: mongoose.connection.readyState === 1,
  });
});

app.use("/api/v1/users", userRoutes);

const start = async () => {
  // Start HTTP + Socket.IO server immediately so requests never hang on DB startup
  server.listen(app.get("port"), () => {
    console.log(`Listening on port ${app.get("port")}`);
  });

  try {
    const connectionDb = await mongoose.connect(MONGO_URI, {
      serverSelectionTimeoutMS: 15000,
    });
    console.log(`MONGO Connected DB host: ${connectionDb.connection.host}`);
  } catch (err) {
    console.warn(
      "Warning: MongoDB unreachable — using local JSON store (backend/data/db.json):",
      err.message
    );
  }
};

start();
