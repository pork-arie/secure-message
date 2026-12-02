const mongoose = require("mongoose");

const EVENTS = [
  "register_success",
  "login_success",
  "login_failed",
  "rate_limited",
  "logout",
  "message_sent",
  "message_read",
  "signature_invalid",
  "decrypt_failed",
  "admin_logs_viewed",
];

const securityLogSchema = new mongoose.Schema(
  {
    event: { type: String, required: true, enum: EVENTS, index: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    username: { type: String, maxlength: 20 },
    ip: { type: String, maxlength: 64 },
    details: { type: String, maxlength: 200 },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

securityLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model("SecurityLog", securityLogSchema);
