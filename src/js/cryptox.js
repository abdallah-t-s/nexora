/* ==========================================================================
   NEXORA data lock (module 11). A passphrase turns the whole dataset into one
   AES-GCM ciphertext before it is written, so a copy of the browser storage or
   a stolen backup is useless without the passphrase. The key is derived with
   PBKDF2-SHA256 and never stored; the salt and IV are random per seal.

   Pure functions, no DOM: the store calls them, the settings screen sets them
   up, and node runs the same code in the tests.
   ========================================================================== */
const CRYPTOX = (function () {
  "use strict";
  const ITER = 210000;
  const SALT = 16;
  const IV = 12;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function webcrypto() {
    if (typeof crypto !== "undefined" && crypto && crypto.subtle) return crypto;
    if (typeof require === "function") {
      try { const n = require("crypto"); if (n && n.webcrypto) return n.webcrypto; } catch (e) { return null; }
    }
    return null;
  }

  function bytes(n) {
    const c = webcrypto();
    if (!c || !c.getRandomValues) return null;
    const a = new Uint8Array(n);
    c.getRandomValues(a);
    return a;
  }

  function toB64(u8) {
    if (typeof Buffer !== "undefined") return Buffer.from(u8).toString("base64");
    let s = "";
    for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }

  function fromB64(str) {
    if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(String(str), "base64"));
    const s = atob(String(str));
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }

  /* what a sealed payload looks like on disk: version, rounds, salt, iv, ciphertext */
  function isSealed(o) {
    return !!o && typeof o === "object" && o.v === 1 && typeof o.ct === "string" &&
      typeof o.salt === "string" && typeof o.iv === "string" && Number(o.iter) >= 1000;
  }

  async function key(passphrase, salt, iter) {
    const c = webcrypto();
    if (!c || !c.subtle) return null;
    const base = await c.subtle.importKey("raw", enc.encode(String(passphrase)), "PBKDF2", false, ["deriveKey"]);
    return c.subtle.deriveKey(
      { name: "PBKDF2", salt: salt, iterations: iter || ITER, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
    );
  }

  /* plaintext string in, one sealed object out (base64 fields, safe to store as JSON) */
  async function seal(passphrase, plaintext) {
    const c = webcrypto();
    if (!c || !c.subtle) return null;
    if (typeof passphrase !== "string" || passphrase.length < 6) return null;
    const salt = bytes(SALT), iv = bytes(IV);
    if (!salt || !iv) return null;
    const k = await key(passphrase, salt, ITER);
    if (!k) return null;
    const ct = await c.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, enc.encode(String(plaintext)));
    return { v: 1, iter: ITER, salt: toB64(salt), iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
  }

  /* the plaintext back, or null: a wrong passphrase and a tampered payload both
     come back as null, because AES-GCM authenticates the whole ciphertext */
  async function open(passphrase, box) {
    const c = webcrypto();
    if (!c || !c.subtle || !isSealed(box)) return null;
    const salt = fromB64(box.salt), iv = fromB64(box.iv);
    const k = await key(passphrase, salt, Number(box.iter) || ITER);
    if (!k) return null;
    try {
      const pt = await c.subtle.decrypt({ name: "AES-GCM", iv: iv }, k, fromB64(box.ct));
      return dec.decode(pt);
    } catch (e) {
      return null;
    }
  }

  /* how long a passphrase should be is the user's call, but an empty one is not a
     lock at all, so the screen needs a rule it can state */
  function checkPassphrase(p) {
    const s = String(p == null ? "" : p);
    if (!s) return { ok: false, reason: "empty" };
    if (s.length < 6) return { ok: false, reason: "short" };
    return { ok: true, reason: "" };
  }

  return { seal: seal, open: open, isSealed: isSealed, checkPassphrase: checkPassphrase, ITER: ITER, available: function () { const c = webcrypto(); return !!(c && c.subtle); } };
})();
if (typeof module !== "undefined") module.exports = CRYPTOX;
