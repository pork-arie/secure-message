const crypto = require("node:crypto");
const argon2 = require("argon2");

module.exports = argon2.hash(crypto.randomBytes(32).toString("hex"), {
  type: argon2.argon2id,
});
