const express = require("express");
const SecurityLog = require("../models/securityLog");
const requireAuth = require("../middleware/requireAuth");
const requireRole = require("../middleware/requireRole");
const { logEvent } = require("../utils/logger");

const router = express.Router();

// GET /api/admin/logs?event=login_failed
// Admins can read security logs. There is no route that lets them read messages.
router.get("/logs", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const allowedEvents = SecurityLog.schema.path("event").enumValues;
    const filter = {};
    if (
      typeof req.query.event === "string" &&
      allowedEvents.includes(req.query.event)
    ) {
      filter.event = req.query.event;
    }

    const logs = await SecurityLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    await logEvent(req, "admin_logs_viewed", { userId: req.user.id });

    return res.status(200).json({ logs });
  } catch (error) {
    console.error("Admin logs failed:", error.message);
    return res.status(500).json({ message: "Unable to load logs" });
  }
});

module.exports = router;
