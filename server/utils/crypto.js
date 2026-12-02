const crypto = require("node:crypto");
const { promisify } = require("node:util");

const generateKeyPair = promisify(crypto.generateKeyPair);

const OAEP = {
  padding: crypto.constants.RSA_PKCS1_OAEP_PADDING,
  oaepHash: "sha256",
};
const PSS = {
  padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
  saltLength: crypto.constants.RSA_PSS_SALTLEN_DIGEST,
};

/* ---------- Master key: protects stored private keys ---------- */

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

/* ---------- Per-user RSA key pair ---------- */

// Async version, so key generation doesn't freeze the server.
async function generateUserKeyPair() {
  const { publicKey, privateKey } = await generateKeyPair("rsa", {
    modulusLength: 3072,
    publicKeyEncoding: { type: "spki", format: "pem" },
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
  });

  return {
    publicKey,
    encryptedPrivateKey: encryptWithMasterKey(privateKey),
  };
}

/* ---------- Messages: hybrid encryption + signature ---------- */

function buildAad(senderId, recipientId) {
  return `${senderId}:${recipientId}`;
}

// What the sender signs. All parts are base64 (no "."), so the join is unambiguous.
function signingString(senderId, recipientId, m) {
  return [
    buildAad(senderId, recipientId),
    m.iv,
    m.authTag,
    m.ciphertext,
    m.wrappedKey,
  ].join(".");
}

function encryptMessage({
  body,
  senderId,
  recipientId,
  recipientPublicKey,
  senderPrivateKey,
}) {
  const aesKey = crypto.randomBytes(32); // fresh key per message
  const iv = crypto.randomBytes(12);

  // 1. AES-256-GCM encrypts the message. The IDs are authenticated, so the
  //    ciphertext can't be moved to a different sender/recipient pair.
  const cipher = crypto.createCipheriv("aes-256-gcm", aesKey, iv);
  cipher.setAAD(Buffer.from(buildAad(senderId, recipientId)));
  const ciphertext = Buffer.concat([
    cipher.update(body, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  // 2. RSA-OAEP wraps the AES key with the recipient's public key.
  const wrappedKey = crypto.publicEncrypt(
    { key: recipientPublicKey, ...OAEP },
    aesKey,
  );

  const record = {
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: ciphertext.toString("base64"),
    wrappedKey: wrappedKey.toString("base64"),
  };

  // 3. RSA-PSS signs everything with the sender's private key.
  //    sign() hashes with SHA-256 internally.
  const signature = crypto.sign(
    "sha256",
    Buffer.from(signingString(senderId, recipientId, record)),
    { key: senderPrivateKey, ...PSS },
  );

  aesKey.fill(0); // wipe the plain AES key from memory

  return { ...record, signature: signature.toString("base64") };
}

// message needs: from, to, iv, authTag, ciphertext, wrappedKey, signature
function verifyMessage({ message, senderPublicKey }) {
  try {
    const data = Buffer.from(
      signingString(message.from.toString(), message.to.toString(), message),
    );
    return crypto.verify(
      "sha256",
      data,
      { key: senderPublicKey, ...PSS },
      Buffer.from(message.signature, "base64"),
    );
  } catch {
    return false;
  }
}

function decryptMessage({ message, recipientPrivateKey }) {
  const aesKey = crypto.privateDecrypt(
    { key: recipientPrivateKey, ...OAEP },
    Buffer.from(message.wrappedKey, "base64"),
  );

  try {
    const decipher = crypto.createDecipheriv(
      "aes-256-gcm",
      aesKey,
      Buffer.from(message.iv, "base64"),
    );
    decipher.setAAD(
      Buffer.from(buildAad(message.from.toString(), message.to.toString())),
    );
    decipher.setAuthTag(Buffer.from(message.authTag, "base64"));

    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(message.ciphertext, "base64")),
      decipher.final(), // throws if the message was changed
    ]);
    return plaintext.toString("utf8");
  } finally {
    aesKey.fill(0);
  }
}

module.exports = {
  encryptWithMasterKey,
  decryptWithMasterKey,
  generateUserKeyPair,
  encryptMessage,
  verifyMessage,
  decryptMessage,
};
