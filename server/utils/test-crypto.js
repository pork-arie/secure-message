require("dotenv").config();
const { encryptWithMasterKey, decryptWithMasterKey } = require("./crypto");

const secret = "hello private key";
const enc = encryptWithMasterKey(secret);
console.log("round trip matches:", decryptWithMasterKey(enc) === secret);

const bytes = Buffer.from(enc.ciphertext, "base64");
bytes[0] ^= 1; // flip one bit
try {
  decryptWithMasterKey({ ...enc, ciphertext: bytes.toString("base64") });
  console.log("PROBLEM: tampering was not detected");
} catch {
  console.log("tampering detected: decryption threw");
}