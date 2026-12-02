const mongoose = require("mongoose");

const messageSchema = new mongoose.Schema(
  {
    from: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },

    // Everything below is ciphertext or crypto metadata. There is no plaintext field.
    iv: { type: String, required: true, select: false },
    authTag: { type: String, required: true, select: false },
    ciphertext: { type: String, required: true, select: false },
    wrappedKey: { type: String, required: true, select: false },
    signature: { type: String, required: true, select: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

messageSchema.index({ to: 1, createdAt: -1 });
messageSchema.index({ from: 1, createdAt: -1 });

module.exports = mongoose.model("Message", messageSchema);
