const express = require("express");
const argon2 = require("argon2");
const { rateLimit } = require("express-rate-limit");
const User = require("../models/user");
const requireAuth = require("../middleware/requireAuth");
const dummyPasswordHash = require("../utils/dummyPasswordHash");

const router = express.Router();


const usernamePattern = /^[a-z0-9_]{3,20}$/;


const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many login attempts. Try again later." },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: process.env.NODE_ENV === "production" ? 5 : 100,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many registration attempts. Try again later." },
});

router.post("/register", registerLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      !username.trim() ||
      typeof password !== "string"
    ) {
      return res
        .status(400)
        .json({ message: "Username and password are required" });
    }

    const normalizedUsername = username.trim().toLowerCase();
    if (!usernamePattern.test(normalizedUsername)) {
      return res
        .status(400)
        .json({
          message:
            "Username must be 3-20 characters and contain only letters, numbers, or underscores",
        });
    }

    const passwordLength = [...password].length;
    if (passwordLength < 8 || passwordLength > 128) {
      return res
        .status(400)
        .json({ message: "Password must be 8-128 characters long" });
    }

    const passwordHash = await argon2.hash(password, { type: argon2.argon2id });
    const user = await User.create({
      username: normalizedUsername,
      passwordHash,
    });

    return res.status(201).json({
      message: "Account created",
      user: {
        id: user.id,
        username: user.username,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Username is already taken" });
    }

    console.error("Registration failed:", error.message);
    return res.status(500).json({ message: "Unable to register user" });
  }
});

router.post("/login", loginLimiter, async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (
      typeof username !== "string" ||
      !username.trim() ||
      typeof password !== "string" ||
      !password
    ) {
      return res
        .status(400)
        .json({ message: "Username and password are required" });
    }

    if ([...password].length > 128) {
      return res
        .status(400)
        .json({ message: "Password must not exceed 128 characters" });
    }

    const user = await User.findOne({
      username: username.trim().toLowerCase(),
    }).select("+passwordHash");
    const hashToVerify = user ? user.passwordHash : await dummyPasswordHash;
    const passwordIsValid = await argon2.verify(hashToVerify, password);
    if (!user || !passwordIsValid) {
      return res.status(401).json({ message: "Invalid username or password" });
    }

    await new Promise((resolve, reject) =>
      req.session.regenerate((error) => (error ? reject(error) : resolve())),
    );

    req.session.userId = user.id;

    return res.status(200).json({
      message: "Login successful",
      user: {
        id: user.id,
        username: user.username,
      },
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    return res.status(500).json({ message: "Unable to log in" });
  }
});

router.get("/me", requireAuth, (req, res) => {
  return res.status(200).json({
    user: {
      id: req.user.id,
      username: req.user.username,
      role: req.user.role,
    },
  });
});

router.post("/logout", (req, res) => {
  req.session.destroy((error) => {
    if (error) {
      console.error("Logout failed:", error.message);
      return res.status(500).json({ message: "Unable to log out" });
    }

    res.clearCookie("connect.sid", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    return res.status(200).json({ message: "Logged out" });
  });
});

module.exports = router;
