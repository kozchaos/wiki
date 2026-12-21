// The shared passphrase. gate.json holds only its salt and hash. See docs/COUNCIL.md to change it.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KozAuth = api;
})(typeof self !== "undefined" ? self : this, function () {
  const ITERATIONS = 100000;

  function bytesToB64(bytes) {
    let s = "";
    bytes.forEach(function (b) { s += String.fromCharCode(b); });
    return btoa(s);
  }

  function b64ToBytes(b64) {
    const s = atob(b64);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  async function hashPassword(password, saltB64) {
    const salt = saltB64 ? b64ToBytes(saltB64) : crypto.getRandomValues(new Uint8Array(16));
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: salt, iterations: ITERATIONS, hash: "SHA-256" }, key, 256);
    return { salt: bytesToB64(salt), hash: bytesToB64(new Uint8Array(bits)) };
  }

  function sameHash(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    let d = 0;
    for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return d === 0;
  }

  async function passphraseMatches(gate, passphrase) {
    if (!gate || !gate.salt || !gate.hash) return false;
    const hashed = await hashPassword(String(passphrase || ""), gate.salt);
    return sameHash(hashed.hash, gate.hash);
  }

  return { hashPassword: hashPassword, passphraseMatches: passphraseMatches };
});
