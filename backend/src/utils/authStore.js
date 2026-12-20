import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import User from "../models/user.model.js";
import { Meeting } from "../models/meeting.model.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.resolve(__dirname, "../../data");
const DB_FILE = path.join(DATA_DIR, "db.json");

function isMongoConnected() {
  return mongoose.connection.readyState === 1;
}

function readLocalDb() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      return { users: [], meetings: [] };
    }
    const raw = fs.readFileSync(DB_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      meetings: Array.isArray(parsed.meetings) ? parsed.meetings : [],
    };
  } catch {
    return { users: [], meetings: [] };
  }
}

function writeLocalDb(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

export const authStore = {
  async findUserByUsername(username) {
    if (isMongoConnected()) {
      return User.findOne({ username });
    }
    const db = readLocalDb();
    return db.users.find((u) => u.username === username) || null;
  },

  async findUserByToken(token) {
    if (isMongoConnected()) {
      return User.findOne({ token });
    }
    const db = readLocalDb();
    return db.users.find((u) => u.token === token) || null;
  },

  async createUser({ name, username, password, token }) {
    if (isMongoConnected()) {
      const user = await User.create({ name, username, password, token });
      return user;
    }
    const db = readLocalDb();
    const newUser = {
      _id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      username,
      password,
      token: token || null,
    };
    db.users.push(newUser);
    writeLocalDb(db);
    return newUser;
  },

  async saveUserToken(username, token) {
    if (isMongoConnected()) {
      await User.updateOne({ username }, { $set: { token } });
      return;
    }
    const db = readLocalDb();
    const user = db.users.find((u) => u.username === username);
    if (user) {
      user.token = token;
      writeLocalDb(db);
    }
  },

  async getMeetingsByUser(username) {
    if (isMongoConnected()) {
      return Meeting.find({ user_id: username }).sort({ date: -1 });
    }
    const db = readLocalDb();
    return db.meetings
      .filter((m) => m.user_id === username)
      .sort((a, b) => new Date(b.date) - new Date(a.date));
  },

  async addMeeting({ username, meetingCode }) {
    if (isMongoConnected()) {
      const newMeeting = new Meeting({
        user_id: username,
        meetingCode,
      });
      await newMeeting.save();
      return newMeeting;
    }
    const db = readLocalDb();
    const newMeeting = {
      _id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      user_id: username,
      meetingCode,
      date: new Date().toISOString(),
    };
    db.meetings.push(newMeeting);
    writeLocalDb(db);
    return newMeeting;
  },
};
