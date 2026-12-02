require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const helmet = require("helmet");
const cors = require("cors");
const session = require("express-session");
const { MongoStore } = require("connect-mongo");

const User = require("./models/user");
const authRoutes = require("./route/auth");
const userRoutes = require("./route/users");
const messageRoutes = require("./route/messages");
const adminRoutes = require("./route/admin");
const dummyPasswordHash = require("./utils/dummyPasswordHash");

const app = express();

const PORT = process.env.PORT || 3000;
const MONGO = process.env.MONGO_URI;
const SESSION_SECRET = process.env.SESSION_SECRET;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN;
const MASTER_KEY = process.env.MASTER_KEY;

if (!MASTER_KEY || !/^[0-9a-fA-F]{64}$/.test(MASTER_KEY)) {
  throw new Error("MASTER_KEY must be 64 hex characters (32 bytes)");
}

if (!MONGO) {
  throw new Error("MONGO_URI is missing in .env");
}

if (!SESSION_SECRET) {
  throw new Error("SESSION_SECRET is missing in .env");
}

if (!CLIENT_ORIGIN) {
  console.warn(
    "CLIENT_ORIGIN is missing; browser cross-origin requests are disabled",
  );
}

// Behind a hosting proxy (Render, Railway, etc.) so secure cookies and
// per-IP rate limits work correctly.
if (process.env.NODE_ENV === "production") {
  app.set("trust proxy", 1);
}

app.use(helmet());
app.use(
  cors({
    origin: CLIENT_ORIGIN || false,
    credentials: true,
  }),
);
app.use(express.json({ limit: "10kb" }));

app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ mongoUrl: MONGO, ttl: 60 * 60 }),
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 1000,
    },
  }),
);

app.get("/api/hello", (req, res) => {
  res.status(200).json({ message: "hello server working" });
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/admin", adminRoutes);

// 404 first, error handler last
app.use((req, res) => {
  res.status(404).json({ message: "Not found" });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const statusCode =
    error.type === "entity.too.large"
      ? 413
      : error.type === "entity.parse.failed"
        ? 400
        : Number.isInteger(error.status) &&
            error.status >= 400 &&
            error.status < 500
          ? error.status
          : 500;

  if (statusCode === 500) {
    console.error("Unhandled request error:", error.message);
  }

  const message =
    statusCode === 413
      ? "Request body too large"
      : statusCode === 400
        ? "Invalid request body"
        : statusCode < 500
          ? "Invalid request"
          : "Internal server error";

  return res.status(statusCode).json({ message });
});

async function start() {
  try {
    await mongoose.connect(MONGO);
    await User.init();
    await dummyPasswordHash;
    console.log("db connected");
    app.listen(PORT, () => console.log(`running in ${PORT}`));
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
}

start();
