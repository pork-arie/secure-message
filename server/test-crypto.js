require("dotenv").config();
const {
  encryptWithMasterKey,
  decryptWithMasterKey,
  generateUserKeyPair,
  encryptMessage,
  verifyMessage,
  decryptMessage,
} = require("./utils/crypto");

(async () => {
  const enc = encryptWithMasterKey("hello private key");
  console.log("master key round trip:", decryptWithMasterKey(enc) === "hello private key");

  const alice = await generateUserKeyPair();
  const bob = await generateUserKeyPair();
  const alicePriv = decryptWithMasterKey(alice.encryptedPrivateKey);
  const bobPriv = decryptWithMasterKey(bob.encryptedPrivateKey);

  const ids = { from: "a".repeat(24), to: "b".repeat(24) };
  const record = encryptMessage({
    body: "secret hello",
    senderId: ids.from,
    recipientId: ids.to,
    recipientPublicKey: bob.publicKey,
    senderPrivateKey: alicePriv,
  });
  const message = { ...ids, ...record };

  console.log("signature valid:", verifyMessage({ message, senderPublicKey: alice.publicKey }));
  console.log("bob decrypts:", decryptMessage({ message, recipientPrivateKey: bobPriv }) === "secret hello");

  const bytes = Buffer.from(message.ciphertext, "base64");
  bytes[0] ^= 1;
  const tampered = { ...message, ciphertext: bytes.toString("base64") };
  console.log("tampered signature rejected:", !verifyMessage({ message: tampered, senderPublicKey: alice.publicKey }));
  try {
    decryptMessage({ message: tampered, recipientPrivateKey: bobPriv });
    console.log("PROBLEM: tampering not detected");
  } catch {
    console.log("tampered decrypt threw: good");
  }

  const moved = { ...message, to: "c".repeat(24) };
  console.log("moved to another user rejected:", !verifyMessage({ message: moved, senderPublicKey: alice.publicKey }));
})();
