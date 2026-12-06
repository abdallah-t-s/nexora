/* ==========================================================================
   NEXORA security core (module 11): the audit trail, approval requests,
   retention rules and the local key register.

   Pure functions, no DOM: the store appends to the trail, the security screen
   reads it, and node runs the same code in the tests. Nothing here decides who
   may do what: Tenancy owns that, and the store asks it before every write.
   ========================================================================== */
const SECX = (function () {
  "use strict";
  const CAP = 3000; /* lines kept on the device; the oldest fall off the front */

  /* 64-bit FNV-1a over one line, as hex. This is a fingerprint, not a signature: it
     catches a line that was edited, reordered or removed after it was written. Proving
     that nobody could rewrite the whole chain needs a server holding the last hash, so
     the screen says exactly that instead of claiming more. */
  function hash(str) {
    let h1 = 0x811c9dc5, h2 = 0xcbf29ce4;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = (h1 ^ c) >>> 0;
      h1 = (h1 + ((h1 << 1) + (h1 << 4) + (h1 << 7) + (h1 << 8) + (h1 << 24))) >>> 0;
      h2 = ((h2 ^ c) * 16777619) >>> 0;
      h2 = (h2 ^ (h1 >>> 3)) >>> 0;
    }
    return ("00000000" + h1.toString(16)).slice(-8) + ("00000000" + h2.toString(16)).slice(-8);
  }
  function line(e) {
    return [e.at || "", e.who || "", e.role || "", e.act || "", e.coll || "", e.id || "", e.f || ""].join("|");
  }
  /* one line in, the chain with that line on the end out. prev/h make the chain. */
  function append(chain, e) {
    const list = Array.isArray(chain) ? chain : [];
    const prev = list.length ? String(list[list.length - 1].h || "") : "";
    const entry = {
      at: e.at || new Date().toISOString(), who: e.who || "", role: e.role || "",
      act: e.act || "", coll: e.coll || "", id: e.id || "", f: e.f || "",
      prev: prev, h: hash(prev + "|" + line(e))
    };
    const out = list.concat([entry]);
    return out.length > CAP ? out.slice(out.length - CAP) : out;
  }
  /* Walk the chain. The first line's prev is the anchor (it is the hash of a line that
     has already fallen off a full trail), so checking starts from the second line. */
  function verify(chain) {
    const list = Array.isArray(chain) ? chain : [];
    let prev = list.length ? String(list[0].prev || "") : "";
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (i > 0 && String(e.prev || "") !== prev) return { ok: false, index: i, reason: "link" };
      if (String(e.h || "") !== hash(prev + "|" + line(e))) return { ok: false, index: i, reason: "hash" };
      prev = String(e.h || "");
    }
    return { ok: true, count: list.length };
  }
  /* The trail, newest first, narrowed by a free-text query and an action filter. */
  function filter(chain, opts) {
    const o = opts || {};
    const q = String(o.q || "").toLowerCase();
    let list = (Array.isArray(chain) ? chain : []).slice().reverse();
    if (o.act) list = list.filter((e) => e.act === o.act);
    if (o.coll) list = list.filter((e) => e.coll === o.coll);
    if (q) list = list.filter((e) => (line(e) + " " + (e.who || "")).toLowerCase().indexOf(q) > -1);
    return o.limit ? list.slice(0, o.limit) : list;
  }
  function kinds(chain) {
    const seen = {};
    (Array.isArray(chain) ? chain : []).forEach((e) => { seen[e.act || ""] = (seen[e.act || ""] || 0) + 1; });
    return Object.keys(seen).sort().map((k) => ({ act: k, count: seen[k] }));
  }
  function hoursBetween(a, b) { return (Date.parse(b) - Date.parse(a)) / 3600000; }
  /* What a person would want to see at the top of the screen: a burst of deletions, work
     at an hour nobody works, a role change, a lock turned off, an import. Each rule is a
     plain count over the trail, so the reason can be read and argued with. */
  function unusual(chain, nowISO) {
    const now = nowISO || new Date().toISOString();
    const list = Array.isArray(chain) ? chain : [];
    const within = (h) => list.filter((e) => { const d = hoursBetween(e.at || now, now); return d >= 0 && d <= h; });
    const out = [];
    const day = within(24);
    const dels = day.filter((e) => e.act === "removed");
    if (dels.length >= 10) out.push({ kind: "deletes", count: dels.length, detail: dels.length + " deletions in 24 hours" });
    const night = day.filter((e) => { const h = Number(String(e.at || "").slice(11, 13)); return h >= 0 && h < 5; });
    if (night.length >= 5) out.push({ kind: "night", count: night.length, detail: night.length + " actions between midnight and 5am" });
    const week = within(168);
    const role = week.filter((e) => e.act === "role.set");
    if (role.length) out.push({ kind: "role", count: role.length, detail: "the acting role changed " + role.length + " time(s)" });
    const off = week.filter((e) => e.act === "lock.off");
    if (off.length) out.push({ kind: "lock", count: off.length, detail: "the data lock was removed " + off.length + " time(s)" });
    const imp = week.filter((e) => e.act === "import" || e.act === "restore");
    if (imp.length) out.push({ kind: "import", count: imp.length, detail: imp.length + " import or restore run(s)" });
    return out;
  }
  /* Which lines a retention policy would remove, and how many. Nothing is deleted here:
     the screen shows this count first, and the store deletes on a second click. */
  function retention(chain, days, nowISO) {
    const now = Date.parse(nowISO || new Date().toISOString());
    const cut = Number(days) > 0 ? now - Number(days) * 86400000 : null;
    const list = Array.isArray(chain) ? chain : [];
    if (!cut) return { days: Number(days) || 0, count: 0, kept: list.length };
    const kept = list.filter((e) => Date.parse(e.at || "") >= cut);
    return { days: Number(days), count: list.length - kept.length, kept: kept.length, cutAt: new Date(cut).toISOString() };
  }
  function applyRetention(chain, days, nowISO) {
    const r = retention(chain, days, nowISO);
    const now = Date.parse(nowISO || new Date().toISOString());
    const cut = now - Number(days) * 86400000;
    return (Array.isArray(chain) ? chain : []).filter((e) => Date.parse(e.at || "") >= cut);
  }
  /* A key never leaves in clear text: only its first and last few characters are kept for
     the screen, so a screenshot or a backup cannot leak it. */
  function mask(secret) {
    const s = String(secret || "");
    if (s.length <= 8) return "…";
    return s.slice(0, 3) + "…" + s.slice(-4);
  }
  function summary(chain) {
    const list = Array.isArray(chain) ? chain : [];
    const today = String(new Date().toISOString()).slice(0, 10);
    const last = list.length ? list[list.length - 1] : null;
    return {
      total: list.length,
      today: list.filter((e) => String(e.at || "").slice(0, 10) === today).length,
      last: last ? last.at : "",
      acts: kinds(list).length
    };
  }
  return { hash: hash, line: line, append: append, verify: verify, filter: filter, kinds: kinds, unusual: unusual, retention: retention, applyRetention: applyRetention, mask: mask, summary: summary, CAP: CAP };
})();
if (typeof module !== "undefined" && module.exports) module.exports = { SECX };
