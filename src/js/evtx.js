/* ==========================================================================
   NEXORA events and webhooks (module 7.4). Pure functions over the change log
   the store already keeps, plus the outbox that would carry events out.

   What is real here and runs on this device: typed events built from the real
   change log, a chained fingerprint so a hand-edited log shows up, subscription
   filters, an outbox with attempt counting, backoff and failure accounting,
   HMAC-SHA256 signing with a verifier, inbound payload parsing, validation and
   routing to rules that start workflows.

   What needs a server: an outbound HTTP POST to a real endpoint and inbound
   calls from outside systems. Nothing here opens a socket, and the screen says
   so instead of pretending. API.deliverWebhook() is the seam.

   No DOM, no storage, no network: the screen formats what this returns and node
   runs the same code in the tests.
   ========================================================================== */
const EVTX = (function () {
  "use strict";

  /* --------------------------------- hashing -------------------------------- */
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8(s) {
    const out = [];
    const str = String(s == null ? "" : s);
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) { out.push(0xc0 | (c >> 6), 0x80 | (c & 63)); }
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const d = str.charCodeAt(i + 1);
        if (d >= 0xdc00 && d <= 0xdfff) {
          const cp = 0x10000 + ((c - 0xd800) << 10) + (d - 0xdc00);
          out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
          i++;
        } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
      } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return out;
  }

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  /* SHA-256 over bytes, returning 32 bytes. Written out rather than borrowed so the
     same code runs in the browser, in node and inside the tests with no imports. */
  function sha256bytes(bytes) {
    const b = bytes.slice();
    const bitLen = b.length * 8;
    b.push(0x80);
    while (b.length % 64 !== 56) b.push(0);
    const hi = Math.floor(bitLen / 4294967296), lo = bitLen >>> 0;
    b.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    b.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);

    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const w = new Array(64);
    for (let off = 0; off < b.length; off += 64) {
      for (let i = 0; i < 16; i++) w[i] = ((b[off + i * 4] << 24) | (b[off + i * 4 + 1] << 16) | (b[off + i * 4 + 2] << 8) | b[off + i * 4 + 3]) >>> 0;
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      let a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & bb) ^ (a & c) ^ (bb & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + bb) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    const out = [];
    H.forEach((x) => out.push((x >>> 24) & 255, (x >>> 16) & 255, (x >>> 8) & 255, x & 255));
    return out;
  }

  function hex(bytes) {
    return bytes.map((x) => (x < 16 ? "0" : "") + x.toString(16)).join("");
  }

  function sha256(text) { return hex(sha256bytes(utf8(text))); }

  /* HMAC-SHA256, hex. RFC 2104 construction over the hash above. */
  function hmac(secret, message) {
    let key = utf8(secret);
    if (key.length > 64) key = sha256bytes(key);
    while (key.length < 64) key.push(0);
    const o = [], i = [];
    for (let n = 0; n < 64; n++) { o.push(key[n] ^ 0x5c); i.push(key[n] ^ 0x36); }
    return hex(sha256bytes(o.concat(sha256bytes(i.concat(utf8(message))))));
  }

  /* Compare two hex signatures without stopping at the first wrong character. */
  function sameSig(a, b) {
    const x = String(a || ""), y = String(b || "");
    if (x.length !== y.length || !x.length) return false;
    let diff = 0;
    for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
    return diff === 0;
  }

  /* --------------------------------- events --------------------------------- */
  /* Which module a stored collection belongs to. The change log records the
     collection, and an outside subscriber cares about the module. */
  const MODULE_OF = {
    customers: "crm", leads: "crm", projects: "projects", tasks: "tasks",
    invoices: "finance", expenses: "finance", inventory: "inventory",
    employees: "hr", attendance: "hr", leaves: "hr",
    notes: "knowledge", procedures: "knowledge", purchases: "purchases",
    appointments: "calendar", notifications: "notifications",
    automations: "automation", autoLog: "automation",
    workflows: "workflow", wfRuns: "workflow",
    risks: "risk", scenarios: "risk", stories: "story", members: "team",
    opsRuns: "operations", objectives: "strategy", kpis: "strategy", initiatives: "strategy",
    audit: "security", approvals: "security", intKeys: "security", evlog: "events"
  };
  const ACT_OF = { create: "created", update: "updated", delete: "deleted", remove: "deleted", import: "imported", add: "created" };

  function moduleOf(coll) { return MODULE_OF[coll] || "core"; }
  function entityOf(coll) {
    const c = String(coll || "record");
    return c.length > 3 && c.slice(-1) === "s" ? c.slice(0, -1) : c;
  }
  function actionOf(act) { return ACT_OF[act] || String(act || "changed"); }

  /* One typed event from one change-log row. The id is derived from the row, so
     rebuilding the log twice gives the same ids and the same chain. */
  function event(row, seen) {
    const r = row || {};
    const at = String(r.at || "");
    const coll = String(r.coll || "record");
    const act = String(r.act || "update");
    const ref = String(r.id == null ? "" : r.id);
    const type = moduleOf(coll) + "." + entityOf(coll) + "." + actionOf(act);
    let id = "ev_" + sha256(at + "|" + coll + "|" + ref + "|" + act).slice(0, 12);
    if (seen) {
      const n = (seen[id] || 0) + 1;
      seen[id] = n;
      if (n > 1) id = id + "-" + n;
    }
    return { id: id, at: at, type: type, module: moduleOf(coll), entity: entityOf(coll), action: actionOf(act), coll: coll, ref: ref, f: String(r.f || "") };
  }

  /* The whole log as typed events, oldest first, with a chained fingerprint.
     Each fingerprint covers the event and the one before it, so removing or
     editing a row in the middle breaks every fingerprint after it. */
  function build(evlog, seen) {
    const rows = Array.isArray(evlog) ? evlog : [];
    const out = [];
    let prev = "";
    for (let i = 0; i < rows.length; i++) {
      const e = event(rows[i], seen);
      e.seq = i + 1;
      e.fp = sha256(prev + "|" + e.id + "|" + e.type + "|" + e.at).slice(0, 16);
      prev = e.fp;
      out.push(e);
    }
    return out;
  }

  /* Check a chain: the first event whose fingerprint does not match its own row
     and the one before it is where the log was touched. */
  function verify(events) {
    const list = Array.isArray(events) ? events : [];
    let prev = "";
    for (let i = 0; i < list.length; i++) {
      const e = list[i] || {};
      const want = sha256(prev + "|" + e.id + "|" + e.type + "|" + e.at).slice(0, 16);
      if (want !== e.fp) return { ok: false, at: i + 1, id: e.id || "" };
      prev = e.fp;
    }
    return { ok: true, at: 0, id: "" };
  }

  /* Subscriptions: an empty field means "any". A module of "*" means every module. */
  function matches(ev, sub) {
    const s = sub || {};
    if (!ev) return false;
    if (s.module && s.module !== "*" && s.module !== ev.module) return false;
    if (s.entity && s.entity !== "*" && s.entity !== ev.entity) return false;
    if (s.action && s.action !== "*" && s.action !== ev.action) return false;
    return true;
  }

  function fanout(events, subs) {
    const list = Array.isArray(subs) ? subs.filter((s) => s && s.on) : [];
    const out = [];
    (Array.isArray(events) ? events : []).forEach((ev) => {
      list.forEach((s) => { if (matches(ev, s)) out.push({ epId: s.id, ev: ev }); });
    });
    return out;
  }

  /* -------------------------------- endpoints ------------------------------- */
  function endpointProblem(ep) {
    const e = ep || {};
    if (!String(e.name || "").trim()) return "name";
    const url = String(e.url || "").trim();
    if (!/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url)) return "url";
    if (String(e.secret || "").length < 8) return "secret";
    return "";
  }

  /* A subscription that points at nothing is not a subscription. */
  function ruleProblem(r) {
    const x = r || {};
    if (!String(x.name || "").trim()) return "name";
    if (!x.epId) return "ep";
    if (!x.wfId) return "wf";
    return "";
  }

  /* --------------------------------- outbox --------------------------------- */
  /* Backoff in minutes by attempt number: quick once, then further apart, capped
     at a day. After MAX_ATTEMPTS an endpoint is marked failing instead of retrying
     forever, and the screen shows it. */
  const BACKOFF = [1, 5, 15, 60, 240, 1440];
  const MAX_ATTEMPTS = 6;

  function backoff(attempts) {
    const n = Math.max(1, Math.min(BACKOFF.length, Number(attempts) || 1));
    return BACKOFF[n - 1];
  }

  function addMinutes(iso, mins) {
    const t = Date.parse(iso);
    if (!isFinite(t)) return iso;
    return new Date(t + mins * 60000).toISOString();
  }

  /* The body an endpoint would receive. Stable field order so a signature over it
     can be checked by whoever receives it. */
  function payload(ev, ep) {
    const e = ev || {}, p = ep || {};
    return JSON.stringify({ id: e.id || "", type: e.type || "", at: e.at || "", seq: e.seq || 0, ref: e.ref || "", source: String(p.name || ""), data: e.f || "" });
  }

  function delivery(ev, ep, nowISO) {
    const body = payload(ev, ep);
    return {
      id: "dl_" + sha256((ev && ev.id) + "|" + (ep && ep.id) + "|" + (nowISO || "")).slice(0, 12),
      epId: ep && ep.id, evId: ev && ev.id, type: ev && ev.type, at: nowISO || "",
      status: "queued", attempts: 0, nextAt: nowISO || "", lastError: "", sig: hmac(ep && ep.secret, body), body: body
    };
  }

  /* One attempt. A success clears the error and stops the retries; a failure keeps
     the error, counts the attempt and moves the next try out by the backoff. After
     MAX_ATTEMPTS the delivery is parked as failed so it stops hiding in the queue. */
  function attempt(d, ok, error, nowISO) {
    const x = Object.assign({}, d || {});
    x.attempts = (Number(x.attempts) || 0) + 1;
    x.at = nowISO || x.at || "";
    if (ok) { x.status = "delivered"; x.lastError = ""; x.nextAt = ""; return x; }
    x.lastError = String(error || "failed");
    if (x.attempts >= MAX_ATTEMPTS) { x.status = "failed"; x.nextAt = ""; return x; }
    x.status = "retrying";
    x.nextAt = addMinutes(nowISO || x.at, backoff(x.attempts));
    return x;
  }

  function due(d, nowISO) {
    const x = d || {};
    if (x.status !== "queued" && x.status !== "retrying") return false;
    if (!x.nextAt) return true;
    const a = Date.parse(x.nextAt), b = Date.parse(nowISO);
    if (!isFinite(a) || !isFinite(b)) return true;
    return a <= b;
  }

  /* What is wrong right now, per endpoint: how many deliveries are stuck, how many
     attempts the last one took, and when the next try is due. */
  function health(deliveries, eps) {
    const list = Array.isArray(deliveries) ? deliveries : [];
    return (Array.isArray(eps) ? eps : []).map((ep) => {
      const mine = list.filter((d) => d && d.epId === ep.id);
      const failed = mine.filter((d) => d.status === "failed").length;
      const queued = mine.filter((d) => d.status === "queued" || d.status === "retrying").length;
      const done = mine.filter((d) => d.status === "delivered").length;
      /* The error worth showing is the most recent one still standing: a delivery
         that got through after a failure must not hide the failure before it. */
      const open = mine.filter((d) => d.status !== "delivered");
      const last = open.sort((a, b) => String(a.at).localeCompare(String(b.at)) || (Number(a.attempts) || 0) - (Number(b.attempts) || 0)).pop() || null;
      return { epId: ep.id, name: ep.name, total: mine.length, failed: failed, queued: queued, delivered: done, lastError: last ? String(last.lastError || "") : "", state: failed ? "failing" : (queued ? "waiting" : (done ? "ok" : "idle")) };
    });
  }

  /* -------------------------------- inbound --------------------------------- */
  const TYPE_RE = /^[a-z][a-z0-9]*\.[a-z][a-z0-9]*\.[a-z]+$/i;

  /* An inbound event is only accepted when it parses, carries a dotted type, an id
     and a time. Anything else comes back with the reason instead of being routed. */
  function inbound(raw) {
    let o = null;
    try { o = typeof raw === "string" ? JSON.parse(raw) : raw; } catch (e) { return { ok: false, reason: "json" }; }
    if (!o || typeof o !== "object" || Array.isArray(o)) return { ok: false, reason: "shape" };
    if (!TYPE_RE.test(String(o.type || ""))) return { ok: false, reason: "type" };
    if (!String(o.id || "").trim()) return { ok: false, reason: "id" };
    if (!isFinite(Date.parse(String(o.at || "")))) return { ok: false, reason: "time" };
    const parts = String(o.type).split(".");
    return {
      ok: true, reason: "",
      event: {
        id: String(o.id), at: new Date(Date.parse(o.at)).toISOString(), type: String(o.type),
        module: parts[0].toLowerCase(), entity: parts[1].toLowerCase(), action: parts[2].toLowerCase(),
        ref: String(o.ref || ""), f: o.data == null ? "" : (typeof o.data === "string" ? o.data : JSON.stringify(o.data)),
        inbound: true
      }
    };
  }

  /* Which of the user's rules an inbound event starts. */
  function route(ev, rules) {
    const list = Array.isArray(rules) ? rules.filter((r) => r && r.on) : [];
    return list.filter((r) => matches(ev, r));
  }

  /* A local receiver that proves the pipeline without a network: it checks the
     signature with the endpoint's secret and records what arrived. */
  function receive(ep, body, sig) {
    const want = hmac(ep && ep.secret, body);
    if (!sameSig(want, sig)) return { ok: false, reason: "signature" };
    let parsed = null;
    try { parsed = JSON.parse(body); } catch (e) { return { ok: false, reason: "json" }; }
    if (!parsed || !parsed.type) return { ok: false, reason: "shape" };
    return { ok: true, reason: "", type: String(parsed.type), id: String(parsed.id || "") };
  }

  /* ----------------------------- outside link ------------------------------ */
  /* The delivery an outside system can make without a server: the event body and
     its signature travel in the link, so anything that can open a URL (a webhook
     relay, a cron job driving a browser, a link in an email) delivers into the
     page, and the page checks the signature with the endpoint's own secret before
     it records anything. It is a real arrival, not a paste: the payload is built
     and signed here, and the page that opens the link verifies it from scratch. */
  function inboundLink(base, ep, ev) {
    const body = payload(ev, ep);
    const sig = hmac(ep && ep.secret, body);
    const b = String(base || "");
    const hash = (b.match(/#.*$/) || ["#/events"])[0];
    const u = b.replace(/[?#].*$/, "");
    return u + "?ep=" + encodeURIComponent(String((ep && ep.id) || "")) + "&in=" + encodeURIComponent(body) + "&sig=" + sig + hash;
  }

  function queryOf(search) {
    const q = String(search || "").replace(/^\?/, "");
    const out = {};
    q.split("&").forEach(function (kv) {
      const i = kv.indexOf("=");
      if (i > 0) out[kv.slice(0, i)] = kv.slice(i + 1);
    });
    return out;
  }

  /* What a link carries, checked the same way the local receiver checks a body.
     Every refusal names its reason so the screen can say it. */
  function fromLink(search, eps) {
    const p = queryOf(search);
    if (!p.in) return { ok: false, reason: "none" };
    let body = "";
    try { body = decodeURIComponent(p.in); } catch (e) { return { ok: false, reason: "json" }; }
    let id = "";
    try { id = decodeURIComponent(p.ep || ""); } catch (e) { id = ""; }
    const ep = (Array.isArray(eps) ? eps : []).filter(function (x) { return x && x.id === id; })[0];
    if (!ep) return { ok: false, reason: "endpoint" };
    const r = receive(ep, body, String(p.sig || ""));
    if (!r.ok) return { ok: false, reason: r.reason };
    const inb = inbound(body);
    if (!inb.ok) return { ok: false, reason: inb.reason };
    return { ok: true, reason: "", ep: ep, event: inb.event };
  }

  /* Counts for the header strip: how many events, how many types, how many
     deliveries are waiting or stuck. */
  function summary(events, deliveries) {
    const ev = Array.isArray(events) ? events : [];
    const dl = Array.isArray(deliveries) ? deliveries : [];
    const types = {};
    ev.forEach((e) => { types[e.type] = (types[e.type] || 0) + 1; });
    return {
      events: ev.length,
      types: Object.keys(types).length,
      queued: dl.filter((d) => d.status === "queued" || d.status === "retrying").length,
      failed: dl.filter((d) => d.status === "failed").length,
      delivered: dl.filter((d) => d.status === "delivered").length
    };
  }

  return {
    sha256: sha256, hmac: hmac, sameSig: sameSig, backoff: backoff, MAX_ATTEMPTS: MAX_ATTEMPTS,
    MODULE_OF: MODULE_OF, moduleOf: moduleOf, entityOf: entityOf, actionOf: actionOf, event: event,
    build: build, verify: verify, matches: matches, fanout: fanout,
    endpointProblem: endpointProblem, ruleProblem: ruleProblem,
    payload: payload, delivery: delivery, attempt: attempt, due: due, health: health,
    inbound: inbound, route: route, receive: receive, summary: summary, addMinutes: addMinutes,
    inboundLink: inboundLink, fromLink: fromLink, queryOf: queryOf
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = EVTX;
