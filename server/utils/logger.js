const SecurityLog = require("../models/securityLog");

const usernamePattern = /^[a-z0-9_]{3,20}$/;

// Only keep a username if it looks like a real username. People sometimes
// type their password into the username box, and that must never be logged.
function safeUsername(value) {
  if (typeof value !== "string") return undefined;
  const normalized = value.trim().toLowerCase();
  return usernamePattern.test(normalized) ? normalized : undefined;
}

// Never pass passwords, keys, or message text in `details`. Fixed short strings and IDs only.
async function logEvent(req, event, { userId, username, details } = {}) {
  try {
    await SecurityLog.create({
      event,
      userId,
      username: safeUsername(username),
      ip: req.ip,
      details: typeof details === "string" ? details.slice(0, 200) : undefined,
    });
  } catch (error) {
    console.error("Security log failed:", error.message);
  }
}

module.exports = { logEvent };
