import bcrypt from "bcrypt";
import crypto from "crypto";
import httpStatus from "http-status";
import { authStore } from "../utils/authStore.js";

/* ===== REGISTER ===== */
export const register = async (req, res) => {
  try {
    const name = req.body?.name?.trim();
    const username = req.body?.username?.trim();
    const password = req.body?.password;

    if (!name || !username || !password) {
      return res
        .status(httpStatus.BAD_REQUEST)
        .json({ message: "Name, username, and password are required" });
    }

    if (password.length < 4) {
      return res
        .status(httpStatus.BAD_REQUEST)
        .json({ message: "Password must be at least 4 characters long" });
    }

    const existingUser = await authStore.findUserByUsername(username);
    if (existingUser) {
      return res
        .status(httpStatus.CONFLICT)
        .json({ message: "Username already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const token = crypto.randomBytes(20).toString("hex");

    const user = await authStore.createUser({
      name,
      username,
      password: hashedPassword,
      token,
    });

    return res.status(httpStatus.CREATED).json({
      message: "User registered successfully",
      userId: user._id,
      token,
      user: { name: user.name, username: user.username },
    });
  } catch (err) {
    console.error("REGISTER ERROR:", err);
    return res
      .status(httpStatus.INTERNAL_SERVER_ERROR)
      .json({ message: "Server error during registration" });
  }
};

/* ===== LOGIN ===== */
export const login = async (req, res) => {
  try {
    const username = req.body?.username?.trim();
    const password = req.body?.password;

    if (!username || !password) {
      return res
        .status(httpStatus.BAD_REQUEST)
        .json({ message: "Username & password required" });
    }

    const user = await authStore.findUserByUsername(username);
    if (!user) {
      return res
        .status(httpStatus.NOT_FOUND)
        .json({ message: "User not found" });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      return res
        .status(httpStatus.UNAUTHORIZED)
        .json({ message: "Invalid credentials" });
    }

    const token = crypto.randomBytes(20).toString("hex");
    await authStore.saveUserToken(user.username, token);

    return res.status(httpStatus.OK).json({
      token,
      user: { name: user.name, username: user.username },
    });
  } catch (err) {
    console.error("LOGIN ERROR:", err);
    return res
      .status(httpStatus.INTERNAL_SERVER_ERROR)
      .json({ message: "Server error during login" });
  }
};

/* ===== GET CURRENT USER PROFILE ===== */
export const getProfile = async (req, res) => {
  try {
    const token = req.query?.token || req.headers.authorization?.replace("Bearer ", "");
    if (!token) {
      return res
        .status(httpStatus.UNAUTHORIZED)
        .json({ message: "Authentication token is required" });
    }

    const user = await authStore.findUserByToken(token);
    if (!user) {
      return res
        .status(httpStatus.UNAUTHORIZED)
        .json({ message: "Invalid or expired token" });
    }

    return res.status(httpStatus.OK).json({
      user: { name: user.name, username: user.username },
    });
  } catch (err) {
    console.error("PROFILE ERROR:", err);
    return res
      .status(httpStatus.INTERNAL_SERVER_ERROR)
      .json({ message: "Server error" });
  }
};

/* ===== GET USER MEETING HISTORY ===== */
export const getUserHistory = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res
        .status(httpStatus.UNAUTHORIZED)
        .json({ message: "Authentication token is required" });
    }

    const user = await authStore.findUserByToken(token);
    if (!user) {
      return res
        .status(httpStatus.UNAUTHORIZED)
        .json({ message: "Invalid or expired token" });
    }

    const meetings = await authStore.getMeetingsByUser(user.username);
    return res.status(httpStatus.OK).json(meetings);
  } catch (err) {
    console.error("GET HISTORY ERROR:", err);
    return res
      .status(httpStatus.INTERNAL_SERVER_ERROR)
      .json({ message: `Something went wrong: ${err.message}` });
  }
};

/* ===== ADD MEETING TO HISTORY ===== */
export const addToHistory = async (req, res) => {
  try {
    const { token, meeting_code } = req.body;

    if (!token) {
      return res
        .status(httpStatus.UNAUTHORIZED)
        .json({ message: "Authentication token is required" });
    }

    if (!meeting_code || !meeting_code.trim()) {
      return res
        .status(httpStatus.BAD_REQUEST)
        .json({ message: "Meeting code is required" });
    }

    const user = await authStore.findUserByToken(token);
    if (!user) {
      return res
        .status(httpStatus.UNAUTHORIZED)
        .json({ message: "Invalid or expired token" });
    }

    await authStore.addMeeting({
      username: user.username,
      meetingCode: meeting_code.trim(),
    });

    return res
      .status(httpStatus.CREATED)
      .json({ message: "Added code to history" });
  } catch (err) {
    console.error("ADD HISTORY ERROR:", err);
    return res
      .status(httpStatus.INTERNAL_SERVER_ERROR)
      .json({ message: `Something went wrong: ${err.message}` });
  }
};
