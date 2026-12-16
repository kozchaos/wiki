// Sets the council's shared passphrase: node tools/set-passphrase.cjs
// Writes only a salt and hash to staff/gate.json. The passphrase itself is never saved.
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const readline = require("readline");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
rl.question("New council passphrase (8 characters or more): ", function (value) {
  rl.close();
  if (value.length < 8) {
    console.error("Too short. Nothing changed.");
    process.exit(1);
  }
  const salt = crypto.randomBytes(16);
  const hash = crypto.pbkdf2Sync(value, salt, 100000, 32, "sha256");
  fs.writeFileSync(path.join(__dirname, "..", "staff", "gate.json"),
    JSON.stringify({ salt: salt.toString("base64"), hash: hash.toString("base64") }, null, 2) + "\n");
  console.log("Saved to staff/gate.json. Commit that file to publish the change.");
});
