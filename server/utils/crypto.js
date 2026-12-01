const crypto = require("node:crypto");

function getMasterKey() {
  const hex = process.env.MASTER_KEY;
  if (!hex || !/^[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Error("MASTER_KEY must be 64 hex characters");
  }
  return Buffer.from(hex, "hex");
}

function encryptWithMasterKey(text) {
  const iv = crypto.randomBytes(12); // fresh IV every time
  const cipher = crypto.createCipheriv("aes-256-gcm", getMasterKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(text, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
  };
}

function decryptWithMasterKey({ iv, authTag, ciphertext }) {
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    getMasterKey(),
    Buffer.from(iv, "base64"),
  );
  decipher.setAuthTag(Buffer.from(authTag, "base64")); // before final()
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(ciphertext, "base64")),
    decipher.final(), // throws if anything was changed
  ]);
  return plaintext.toString("utf8");
}

module.exports = { encryptWithMasterKey, decryptWithMasterKey };