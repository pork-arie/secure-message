const express = require("express");
const { rateLimit } = require("express-rate-limit");
const User = require("../models/user");
const Message = require("../models/message");
const requireAuth = require("../middleware/requireAuth");
const { logEvent } = require("../utils/logger");
const {
  decryptWithMasterKey,
  encryptMessage,
  verifyMessage,
  decryptMessage,
} = require("../utils/crypto");

const router = express.Router();
router.use(requireAuth);

const usernamePattern = /^[a-z0-9_]{3,20}$/;
const objectIdPattern = /^[a-f0-9]{24}$/i;
const MAX_BODY_CHARS = 2000;

const sendLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many messages. Please slow down." },
});

const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many requests. Please slow down." },
});

// POST /api/messages   { "to": "username", "body": "text" }
router.post("/", sendLimiter, async (req, res) => {
  try {
    const { to, body } = req.body || {};

    if (typeof to !== "string" || typeof body !== "string") {
      return res.status(400).json({ message: "Recipient and message are required" });
    }

    const recipientName = to.trim().toLowerCase();
    if (!usernamePattern.test(recipientName)) {
      return res.status(400).json({ message: "Invalid recipient" });
    }

    const text = body.trim();
    if (!text || [...text].length > MAX_BODY_CHARS) {
      return res
        .status(400)
        .json({ message: `Message must be 1-${MAX_BODY_CHARS} characters` });
    }

    if (recipientName === req.user.username) {
      return res.status(400).json({ message: "You cannot message yourself" });
    }

    const [recipient, sender] = await Promise.all([
      User.findOne({ username: recipientName }).select("publicKey"),
      User.findById(req.user.id).select("+encryptedPrivateKey"),
    ]);

    if (!recipient || !sender) {
      return res.status(404).json({ message: "Recipient not found" });
    }

    const senderPrivateKey = decryptWithMasterKey(sender.encryptedPrivateKey);

    const encrypted = encryptMessage({
      body: text,
      senderId: sender.id,
      recipientId: recipient.id,
      recipientPublicKey: recipient.publicKey,
      senderPrivateKey,
    });

    const message = await Message.create({
      from: sender._id,
      to: recipient._id,
      ...encrypted,
    });

    await logEvent(req, "message_sent", {
      userId: sender._id,
      details: `message ${message.id}`,
    });

    return res.status(201).json({ message: "Message sent", id: message.id });
  } catch (error) {
    console.error("Send message failed:", error.message);
    return res.status(500).json({ message: "Unable to send message" });
  }
});

// GET /api/messages/inbox   (metadata only, no content)
router.get("/inbox", readLimiter, async (req, res) => {
  try {
    const messages = await Message.find({ to: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("from", "username")
      .select("from createdAt");

    return res.status(200).json({
      messages: messages.map((m) => ({
        id: m.id,
        from: m.from ? m.from.username : "deleted user",
        createdAt: m.createdAt,
      })),
    });
  } catch (error) {
    console.error("Inbox failed:", error.message);
    return res.status(500).json({ message: "Unable to load inbox" });
  }
});

// GET /api/messages/sent   (metadata only)
router.get("/sent", readLimiter, async (req, res) => {
  try {
    const messages = await Message.find({ from: req.user.id })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate("to", "username")
      .select("to createdAt");

    return res.status(200).json({
      messages: messages.map((m) => ({
        id: m.id,
        to: m.to ? m.to.username : "deleted user",
        createdAt: m.createdAt,
      })),
    });
  } catch (error) {
    console.error("Sent list failed:", error.message);
    return res.status(500).json({ message: "Unable to load sent messages" });
  }
});

// GET /api/messages/:id   (verify signature, then decrypt)
router.get("/:id", readLimiter, async (req, res) => {
  try {
    if (!objectIdPattern.test(req.params.id)) {
      return res.status(404).json({ message: "Message not found" });
    }

    // Only the recipient can load it. Anyone else gets 404, so IDs can't be probed.
    const message = await Message.findOne({
      _id: req.params.id,
      to: req.user.id,
    }).select("+iv +authTag +ciphertext +wrappedKey +signature");

    if (!message) {
      return res.status(404).json({ message: "Message not found" });
    }

    const sender = await User.findById(message.from).select("username publicKey");
    if (!sender) {
      return res.status(404).json({ message: "Message not found" });
    }

    // 1. Verify the sender's signature BEFORE decrypting anything.
    if (!verifyMessage({ message, senderPublicKey: sender.publicKey })) {
      await logEvent(req, "signature_invalid", {
        userId: req.user.id,
        details: `message ${message.id}`,
      });
      return res
        .status(422)
        .json({ message: "This message failed verification and was not opened" });
    }

    // 2. Unlock the recipient's private key, unwrap the AES key, decrypt.
    let body;
    try {
      const recipient = await User.findById(req.user.id).select(
        "+encryptedPrivateKey",
      );
      const recipientPrivateKey = decryptWithMasterKey(
        recipient.encryptedPrivateKey,
      );
      body = decryptMessage({ message, recipientPrivateKey });
    } catch {
      await logEvent(req, "decrypt_failed", {
        userId: req.user.id,
        details: `message ${message.id}`,
      });
      return res.status(422).json({ message: "Unable to decrypt this message" });
    }

    await logEvent(req, "message_read", {
      userId: req.user.id,
      details: `message ${message.id}`,
    });

    res.set("Cache-Control", "no-store"); // never cache plaintext
    return res.status(200).json({
      id: message.id,
      from: sender.username,
      body,
      createdAt: message.createdAt,
    });
  } catch (error) {
    console.error("Read message failed:", error.message);
    return res.status(500).json({ message: "Unable to read message" });
  }
});

module.exports = router;
