/* ---- evtx.js ---- */
const EVTX = (function () {
  "use strict";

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

  function hmac(secret, message) {
    let key = utf8(secret);
    if (key.length > 64) key = sha256bytes(key);
    while (key.length < 64) key.push(0);
    const o = [], i = [];
    for (let n = 0; n < 64; n++) { o.push(key[n] ^ 0x5c); i.push(key[n] ^ 0x36); }
    return hex(sha256bytes(o.concat(sha256bytes(i.concat(utf8(message))))));
  }

  function sameSig(a, b) {
    const x = String(a || ""), y = String(b || "");
    if (x.length !== y.length || !x.length) return false;
    let diff = 0;
    for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
    return diff === 0;
  }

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

  function endpointProblem(ep) {
    const e = ep || {};
    if (!String(e.name || "").trim()) return "name";
    const url = String(e.url || "").trim();
    if (!/^https?:\/\/[^\s/]+\.[^\s/]+/i.test(url)) return "url";
    if (String(e.secret || "").length < 8) return "secret";
    return "";
  }

  function ruleProblem(r) {
    const x = r || {};
    if (!String(x.name || "").trim()) return "name";
    if (!x.epId) return "ep";
    if (!x.wfId) return "wf";
    return "";
  }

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

  function health(deliveries, eps) {
    const list = Array.isArray(deliveries) ? deliveries : [];
    return (Array.isArray(eps) ? eps : []).map((ep) => {
      const mine = list.filter((d) => d && d.epId === ep.id);
      const failed = mine.filter((d) => d.status === "failed").length;
      const queued = mine.filter((d) => d.status === "queued" || d.status === "retrying").length;
      const done = mine.filter((d) => d.status === "delivered").length;
      const open = mine.filter((d) => d.status !== "delivered");
      const last = open.sort((a, b) => String(a.at).localeCompare(String(b.at)) || (Number(a.attempts) || 0) - (Number(b.attempts) || 0)).pop() || null;
      return { epId: ep.id, name: ep.name, total: mine.length, failed: failed, queued: queued, delivered: done, lastError: last ? String(last.lastError || "") : "", state: failed ? "failing" : (queued ? "waiting" : (done ? "ok" : "idle")) };
    });
  }

  const TYPE_RE = /^[a-z][a-z0-9]*\.[a-z][a-z0-9]*\.[a-z]+$/i;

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

  function route(ev, rules) {
    const list = Array.isArray(rules) ? rules.filter((r) => r && r.on) : [];
    return list.filter((r) => matches(ev, r));
  }

  function receive(ep, body, sig) {
    const want = hmac(ep && ep.secret, body);
    if (!sameSig(want, sig)) return { ok: false, reason: "signature" };
    let parsed = null;
    try { parsed = JSON.parse(body); } catch (e) { return { ok: false, reason: "json" }; }
    if (!parsed || !parsed.type) return { ok: false, reason: "shape" };
    return { ok: true, reason: "", type: String(parsed.type), id: String(parsed.id || "") };
  }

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

/* ---- app29.js ---- */
const EV_T = {
  title: ["الأحداث والويب هوكس", "Events & webhooks"],
  sub: ["كل تغيير في بياناتك بيتسجل كحدث مكتوب (نوعه، وسجل، وبصمة مربوطة بالحدث اللي قبله). تقدر تعمل نقاط نهاية بقواعد، وتشوف طابور الإرسال ومحاولاته، وتستقبل حدث من برّه، وتشغّل سير عمل على حدث.", "Every change in your data is recorded as a typed event (its type, its record, and a fingerprint chained to the one before it). You can add endpoints with filters, watch the outbox and its attempts, receive an inbound event, and start a workflow from an event."],
  queue: ["جهّز إرسال للأحداث الجديدة", "Queue new events"],
  verify: ["افحص السلسلة", "Verify the chain"],
  verifyOk: ["السلسلة سليمة: كل بصمة مطابقة للحدث اللي قبلها.", "Chain intact: every fingerprint matches the event before it."],
  verifyBad: ["السلسلة مكسورة عند الحدث رقم", "Chain broken at event"],
  logL: ["سجل الأحداث", "Event log"],
  seqL: ["#", "#"], timeL: ["الوقت", "Time"], typeL: ["النوع", "Type"], refL: ["السجل", "Record"], fpL: ["البصمة", "Fingerprint"],
  filterL: ["الوحدة", "Module"], allM: ["كل الوحدات", "All modules"],
  logEmpty: ["مفيش أحداث مسجلة لسه. أي إضافة أو تعديل أو حذف في أي وحدة بيتسجل هنا تلقائيًا.", "No events recorded yet. Any create, edit or delete anywhere in the platform lands here automatically."],
  epsL: ["نقاط النهاية", "Endpoints"],
  epNew: ["نقطة نهاية جديدة", "New endpoint"],
  epName: ["الاسم", "Name"], epUrl: ["العنوان (https)", "URL (https)"], epSecret: ["المفتاح السري للتوقيع", "Signing secret"],
  epModule: ["أحداث أي وحدة", "Events from"], epAction: ["نوع الحركة", "Action"],
  save: ["احفظ", "Save"], cancel: ["إلغاء", "Cancel"], del: ["حذف", "Delete"],
  epsEmpty: ["مفيش نقاط نهاية. أضف واحدة، وحدد الوحدة والحركة اللي تهمك.", "No endpoints yet. Add one and choose the module and action you care about."],
  h_ok: ["شغالة", "Healthy"], h_waiting: ["في الطابور", "Waiting"], h_failing: ["بتفشل", "Failing"], h_idle: ["مستنية أحداث", "Idle"],
  tryL: ["جرّب إرسال", "Attempt delivery"], localL: ["المستقبل المحلي", "Local receiver"],
  localOk: ["المستقبل المحلي استلم الحدث وتوقيعه سليم.", "The local receiver accepted the event and its signature is valid."],
  localBad: ["المستقبل المحلي رفض الحدث", "The local receiver refused the event"],
  needServer: ["الإرسال بيخرج فعلًا من المتصفح لنقطة النهاية اللي ظبطتها. لو النقطة مش سامحة للأصل ده (CORS) أو مش https، المحاولة بتتسجل فاشلة بالخطأ الحقيقي زي ما رجع.", "The request really goes out from this browser to the endpoint you configured. If the endpoint does not allow this origin (CORS) or is not https, the attempt is recorded as failed with the real error that came back."],
  rulesL: ["قواعد تشغيل", "Trigger rules"],
  ruleNew: ["قاعدة جديدة", "New rule"],
  ruleName: ["اسم القاعدة", "Rule name"], ruleEp: ["على نقطة النهاية", "On endpoint"], ruleWf: ["تشغّل سير عمل", "Run workflow"],
  fireL: ["شغّل دلوقتي", "Fire now"], rulesEmpty: ["مفيش قواعد. القاعدة بتربط حدث بنقطة نهاية بسير عمل بيبدأ لما الحدث ييجي.", "No rules yet. A rule ties an event to an endpoint and to a workflow that starts when the event arrives."],
  noWf: ["مفيش سير عمل بالاسم ده. اعمله من شاشة سير العمل الأول.", "No workflow with that name. Create one on the Workflow screen first."],
  noRec: ["مفيش سجل يشغّل عليه السير ده.", "That workflow has no record to run on."],
  needWf: ["محرك سير العمل لسه بيتحمّل، جرّب تاني.", "The workflow engine is still loading, try again."],
  outboxL: ["طابور الإرسال", "Outbox"],
  obEmpty: ["الطابور فاضي. اضغط «جهّز إرسال للأحداث الجديدة» بعد ما تضيف نقطة نهاية.", "The outbox is empty. Press \"Queue new events\" after adding an endpoint."],
  st_queued: ["مستني", "Queued"], st_retrying: ["بيعيد", "Retrying"], st_delivered: ["اتسلّم", "Delivered"], st_failed: ["وقف", "Parked"],
  attemptsL: ["المحاولات", "Attempts"], nextL: ["الجاي", "Next try"], errL: ["آخر خطأ", "Last error"],
  retryDue: ["جرّب المستحق دلوقتي", "Attempt what is due"],
  inL: ["استقبال حدث", "Receive an event"],
  inHint: ["الصق حدث بصيغة JSON فيها type و id و at (زي finance.invoice.created).", "Paste an event as JSON with a type, an id and an at (like finance.invoice.created)."],
  inRecv: ["استقبل", "Receive"], inOk: ["الحدث مقبول", "Event accepted"], inBad: ["الحدث مرفوض", "Event refused"],
  r_json: ["مش JSON صحيح", "not valid JSON"], r_shape: ["شكله مش حدث", "not an event shape"], r_type: ["النوع لازم يكون وحدة.سجل.حركة", "the type must be module.record.action"],
  r_id: ["ناقص رقم الحدث", "the event id is missing"], r_time: ["الوقت مش مقروء", "the time is not readable"], r_signature: ["التوقيع مش مطابق", "the signature does not match"],
  inEmpty: ["مفيش أحداث واردة لسه.", "No inbound events yet."], routedL: ["قواعد اشتغلت", "rules matched"],
  ceiling: ["الحد الحقيقي: السجل والبصمة والطابور والمحاولات والتوقيع والتحقق حقيقيين على الجهاز ده، والإرسال بيخرج فعلًا من المتصفح بـPOST موقّع ونتيجته الحقيقية هي اللي بتتسجل. اللي محتاج سيرفر: نقطة نهاية تسمح للأصل ده (CORS) وتستقبل الحدث، ونظام عايز يبعت POST للسيرفر من غير متصفح. اللي بقى شغال من غير سيرفر: أي نظام يفتح لينك موقّع، والصفحة بتتحقق من التوقيع بنفس سر النقطة قبل ما تسجّل الحدث.", "The real ceiling: the log, the chain, the outbox, the attempts, signing and verification are real on this device, and the send really leaves this browser as a signed POST with its real outcome recorded. What needs a server: an endpoint that allows this origin (CORS) and accepts the event, and a system that must POST to you needs a server. What now works without one: any system that opens a signed link, and the page checks the signature against the endpoint's own secret before it records the event."],
  sumEvents: ["حدث", "events"], sumTypes: ["نوع", "types"], sumQueued: ["مستني", "waiting"], sumFailed: ["واقف", "stuck"], sumDelivered: ["اتسلّم", "delivered"],
  saved: ["اتحفظ", "Saved"], queuedN: ["حدث اتجهّز للإرسال", "events queued"], delivered: ["اتسلّم للمستقبل المحلي", "delivered to the local receiver"],
  fired: ["القاعدة اشتغلت", "Rule fired"], verified: ["الفحص تم", "Verified"], needEp: ["محتاج اسم وعنوان https ومفتاح ٨ حروف على الأقل.", "Needs a name, an https URL and a secret of 8 characters or more."],
  sigL: ["التوقيع", "Signature"], bodyL: ["الحمولة", "Payload"], onL: ["مفعّلة", "On"], offL: ["متوقفة", "Paused"],
  modL: ["الوحدة", "Module"], actL: ["الحركة", "Action"],
  linkL: ["لينك يفتحه نظام من برّه", "A link an outside system opens"],
  linkHint: ["أي نظام يقدر يفتح لينك (webhook relay، أو cron بيدرّب متصفح، أو لينك في إيميل) يوصّل الحدث للصفحة دي من غير سيرفر. الصفحة بتتحقق من التوقيع بنفس سر النقطة قبل ما تسجّل أي حاجة.", "Any system that can open a URL (a webhook relay, a cron job driving a browser, a link in an email) delivers the event into this page without a server. The page checks the signature with the endpoint's own secret before it records anything."],
  linkMake: ["اعمل لينك لحدث", "Make a link"], linkCopy: ["انسخ اللينك", "Copy the link"],
  linkGot: ["حدث وصل من برّه والتوقيع سليم", "An event arrived from outside, signature valid"],
  linkBad: ["اللينك مرفوض", "The link was refused"], linkNone: ["محتاج نقطة نهاية الأول", "Add an endpoint first"],
  r_endpoint: ["نقطة النهاية مش موجودة هنا", "the endpoint is not here"]
};
if (typeof I18N !== "undefined") {
  const EV_NOTE = {
    ar: "سجل أحداث مبني على التغييرات الحقيقية في بياناتك، ببصمة مربوطة بالحدث اللي قبله فلو حد عدّل السجل بايده يبان. نقاط نهاية بقواعد، وطابور إرسال بعدّاد محاولات وإعادة محاولة بمهل متزايدة، وتوقيع HMAC-SHA256، واستقبال حدث من برّه، وقواعد بتشغّل سير عمل. الإرسال حقيقي من المتصفح لنقطة النهاية اللي إنت ظبطتها، ونتيجته الحقيقية هي اللي بتتسجل. اللي محتاج سيرفر: نظام عايز يبعت POST للسيرفر. اللي بقى شغال من غير سيرفر: أي نظام يفتح لينك موقّع، والصفحة بتتحقق من التوقيع بنفس سر النقطة قبل ما تسجّل الحدث.",
    en: "An event log built from the real changes in your data, with a fingerprint chained to the event before it so a hand-edited log shows. Endpoints with filters, an outbox with attempt counting and backoff, HMAC-SHA256 signing, inbound events, and rules that start workflows. The send is a real request from this browser to the endpoint you configured, and its real outcome is what gets recorded. What needs a server: a system that must POST to you. What now works without one: any system that opens a signed link, with the page checking the signature against the endpoint's own secret before it records the event."
  };
  Object.keys(EV_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.events"] = EV_NOTE[lang]; });
}
function ev(k) { const v = EV_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function evEsc(v) { return esc(String(v === undefined || v === null ? "" : v)); }
function evChip(st) { return '<span class="badge ' + (st === "delivered" ? "b-ok" : st === "failed" ? "b-danger" : st === "retrying" ? "b-warn" : "b-muted") + '">' + evEsc(ev("st_" + st)) + "</span>"; }

function evList(k) { if (!Array.isArray(DB.data[k])) DB.data[k] = []; return DB.data[k]; }
function evEps() { return evList("evtEps"); }
function evRules() { return evList("evtRules"); }
function evBox() { return evList("outbox"); }
function evIns() { return evList("evtIn"); }
function evRecvLog() { return evList("recvLog"); }
function evNewId(p) { return p + "_" + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }

function evEvents() { return EVTX.build((DB.data.evlog || []).slice(-500), {}); }
function evEp(id) { return evEps().find(function (e) { return e.id === id; }) || null; }
function evWfName(id) {
  const d = (DB.data.workflows || []).find(function (x) { return x.id === id; });
  return d ? d.name : "";
}

function evSummary() { return EVTX.summary(evEvents(), evBox()); }

function evEndpointCard(ep) {
  const h = EVTX.health(evBox(), [ep])[0];
  const bits = [];
  if (ep.module) bits.push(ev("modL") + ": " + ep.module);
  if (ep.action) bits.push(ev("actL") + ": " + ep.action);
  return '<section class="card" style="padding:14px"><div class="row-between" style="gap:8px;align-items:flex-start"><div>' +
    '<div class="card-title">' + evEsc(ep.name) + '</div><div class="card-sub">' + evEsc(ep.url) + "</div>" +
    '<div class="small muted" style="margin-top:4px">' + evEsc(bits.join(" · ") || ev("allM")) + " · " + evEsc(ev("sigL")) + ": " + evEsc("••••" + String(ep.secret || "").slice(-2)) + "</div></div>" +
    '<div class="row" style="gap:6px;align-items:center"><span class="badge ' + (h.state === "failing" ? "b-danger" : h.state === "waiting" ? "b-warn" : h.state === "ok" ? "b-ok" : "b-muted") + '">' + evEsc(ev("h_" + h.state)) + "</span>" +
    '<button class="btn-quiet" data-act="evt-del-ep" data-id="' + evEsc(ep.id) + '" aria-label="' + evEsc(ev("del")) + '">' + icon("trash", 14) + "</button></div></div>" +
    '<div class="small" style="margin-top:8px">' + evEsc(ev("sumQueued")) + ": " + h.queued + " · " + evEsc(ev("sumFailed")) + ": " + h.failed + " · " + evEsc(ev("sumDelivered")) + ": " + h.delivered +
    (h.lastError ? ' · <span class="muted">' + evEsc(h.lastError) + "</span>" : "") + "</div>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="evt-try-ep" data-id="' + evEsc(ep.id) + '">' + evEsc(ev("tryL")) + "</button>" +
    '<button class="btn btn-ghost btn-sm" data-act="evt-local-ep" data-id="' + evEsc(ep.id) + '">' + evEsc(ev("localL")) + "</button></div></section>";
}

function evEndpointForm() {
  return '<section class="card" style="padding:14px;margin-top:12px"><div class="grid g3" style="gap:10px">' +
    '<label class="small">' + evEsc(ev("epName")) + '<input class="input" id="ev_name" aria-label="' + evEsc(ev("epName")) + '"></label>' +
    '<label class="small">' + evEsc(ev("epUrl")) + '<input class="input" id="ev_url" aria-label="' + evEsc(ev("epUrl")) + '" placeholder="https://example.com/hook"></label>' +
    '<label class="small">' + evEsc(ev("epSecret")) + '<input class="input" id="ev_secret" aria-label="' + evEsc(ev("epSecret")) + '" autocomplete="off"></label>' +
    '<label class="small">' + evEsc(ev("epModule")) + '<select class="input" id="ev_mod"><option value="">' + evEsc(ev("allM")) + "</option>" + Object.keys(EVTX.MODULE_OF).map(function (k) { return EVTX.MODULE_OF[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort().map(function (m) { return '<option value="' + evEsc(m) + '">' + evEsc(m) + "</option>"; }).join("") + "</select></label>" +
    '<label class="small">' + evEsc(ev("epAction")) + '<select class="input" id="ev_act"><option value="">*</option><option value="created">created</option><option value="updated">updated</option><option value="deleted">deleted</option></select></label>' +
    "</div><div class=\"row\" style=\"gap:8px;margin-top:12px\"><button class=\"btn btn-primary\" data-act=\"evt-add-ep\">" + evEsc(ev("save")) + '</button><button class="btn btn-ghost" data-act="evt-cancel-ep">' + evEsc(ev("cancel")) + "</button></div></section>";
}

function evRuleCard(r) {
  const ep = evEp(r.epId);
  const bits = [];
  if (r.module) bits.push(r.module);
  if (r.action) bits.push(r.action);
  return '<section class="card" style="padding:14px"><div class="row-between" style="gap:8px;align-items:flex-start"><div>' +
    '<div class="card-title">' + evEsc(r.name) + '</div><div class="card-sub">' + evEsc(bits.join(" · ") || ev("allM")) + " → " + evEsc(ep ? ep.name : "?") + " → " + evEsc(evWfName(r.wfId) || "?") + "</div></div>" +
    '<div class="t-actions"><button class="btn-quiet" data-act="evt-fire" data-id="' + evEsc(r.id) + '" aria-label="' + evEsc(ev("fireL")) + '">' + icon("activity", 14) + "</button>" +
    '<button class="btn-quiet" data-act="evt-del-rule" data-id="' + evEsc(r.id) + '" aria-label="' + evEsc(ev("del")) + '">' + icon("trash", 14) + "</button></div></div></section>";
}

function evRuleForm() {
  const eps = evEps(), wfs = (DB.data.workflows || []);
  if (!eps.length) return "";
  return '<section class="card" style="padding:14px;margin-top:12px"><div class="grid g3" style="gap:10px">' +
    '<label class="small">' + evEsc(ev("ruleName")) + '<input class="input" id="evr_name" aria-label="' + evEsc(ev("ruleName")) + '"></label>' +
    '<label class="small">' + evEsc(ev("ruleEp")) + '<select class="input" id="evr_ep">' + eps.map(function (e) { return '<option value="' + evEsc(e.id) + '">' + evEsc(e.name) + "</option>"; }).join("") + "</select></label>" +
    '<label class="small">' + evEsc(ev("ruleWf")) + '<select class="input" id="evr_wf">' + (wfs.length ? wfs.map(function (w) { return '<option value="' + evEsc(w.id) + '">' + evEsc(w.name) + "</option>"; }).join("") : '<option value="">' + evEsc(ev("noWf")) + "</option>") + "</select></label>" +
    '<label class="small">' + evEsc(ev("modL")) + '<input class="input" id="evr_mod" aria-label="' + evEsc(ev("modL")) + '" placeholder="finance"></label>' +
    "</div><div class=\"row\" style=\"gap:8px;margin-top:12px\"><button class=\"btn btn-primary\" data-act=\"evt-add-rule\">" + evEsc(ev("save")) + '</button><button class="btn btn-ghost" data-act="evt-cancel-rule">' + evEsc(ev("cancel")) + "</button></div></section>";
}

function evEventRows() {
  const mod = UI.evtMod || "";
  const all = evEvents().slice().reverse();
  const list = mod ? all.filter(function (e) { return e.module === mod; }) : all;
  const rows = list.slice(0, 40);
  if (!rows.length) return '<tr><td colspan="5" class="muted small">' + evEsc(ev("logEmpty")) + "</td></tr>";
  return rows.map(function (e) {
    return "<tr><td>" + e.seq + "</td><td><bdi dir=\"ltr\">" + evEsc(String(e.at).replace("T", " ").slice(0, 19)) + "</bdi></td><td><code>" + evEsc(e.type) + '</code></td><td>' + evEsc(e.ref || "-") + '</td><td class="muted"><code>' + evEsc(e.fp) + "</code></td></tr>";
  }).join("");
}

function evOutboxRows() {
  const list = evBox().slice().reverse().slice(0, 30);
  if (!list.length) return '<tr><td colspan="6" class="muted small">' + evEsc(ev("obEmpty")) + "</td></tr>";
  return list.map(function (d) {
    const ep = evEp(d.epId);
    return "<tr><td><code>" + evEsc(d.type) + "</code></td><td>" + evEsc(ep ? ep.name : "?") + "</td><td>" + evChip(d.status) + "</td><td>" + (d.attempts || 0) +
      '</td><td class="small"><bdi dir="ltr">' + evEsc(d.nextAt ? String(d.nextAt).replace("T", " ").slice(0, 16) : "-") + '</bdi></td><td class="small muted">' + evEsc(d.lastError || "") + "</td></tr>";
  }).join("");
}

function evInRows() {
  const list = evIns().slice().reverse().slice(0, 8);
  if (!list.length) return '<tr><td colspan="4" class="muted small">' + evEsc(ev("inEmpty")) + "</td></tr>";
  return list.map(function (x) {
    return "<tr><td><bdi dir=\"ltr\">" + evEsc(String(x.at).replace("T", " ").slice(0, 19)) + "</bdi></td><td>" + (x.ok ? '<span class="badge b-ok">' + evEsc(ev("inOk")) + "</span>" : '<span class="badge b-danger">' + evEsc(ev("inBad")) + "</span>") +
      '</td><td><code>' + evEsc(x.type || "-") + '</code></td><td class="small muted">' + evEsc(x.ok ? (x.routed + " " + ev("routedL")) : ev("r_" + x.reason)) + "</td></tr>";
  }).join("");
}

function evCheckLink() {
  if (UI.evtLinkDone) return;
  const q = String((typeof location !== "undefined" && location.search) || "");
  if (!/(^|[?&])in=/.test(q)) return;
  let seen = "";
  try { seen = sessionStorage.getItem("nexora.evtDone") || ""; } catch (e) { seen = ""; }
  if (seen === q) { UI.evtLinkDone = 1; return; }
  let wantEp = "";
  try { wantEp = decodeURIComponent(EVTX.queryOf(q).ep || ""); } catch (e) { wantEp = ""; }
  const haveEp = evEps().some(function (x) { return x.id === wantEp; });
  if (!haveEp) {
    if (typeof DB !== "undefined" && DB && !DB.ready) {
      if (!UI.evtLinkWait) {
        UI.evtLinkWait = 1;
        if (typeof DB.onReady === "function") DB.onReady(function () { UI.evtLinkWait = 0; evCheckLink(); });
        else setTimeout(function () { UI.evtLinkWait = 0; evCheckLink(); }, 200);
      }
      return;
    }
    if (typeof DB === "undefined" || !DB) {
      if (!UI.evtLinkWait) { UI.evtLinkWait = 1; setTimeout(function () { UI.evtLinkWait = 0; evCheckLink(); }, 200); }
      return;
    }
  }
  try { sessionStorage.setItem("nexora.evtDone", q); } catch (e) {}
  UI.evtLinkDone = 1;
  const r = EVTX.fromLink(q, evEps());
  const log = evIns();
  const row = { at: r.ok ? r.event.at : new Date().toISOString(), ok: !!r.ok, reason: r.reason, type: r.ok ? r.event.type : "", routed: 0 };
  if (r.ok) {
    const hits = EVTX.route(r.event, evRules());
    row.routed = hits.length;
    log.push(row);
    DB.data.evtIn = log.slice(-50);
    DB.flush();
    hits.forEach(function (rule) { evFireRule(rule, r.event); });
  } else {
    log.push(row);
    DB.data.evtIn = log.slice(-50);
    DB.flush();
  }
  UI.evtLinkResult = { ok: !!r.ok, reason: r.reason };
  try { history.replaceState(null, "", location.pathname + "#/events"); } catch (e) {}
}

function viewEvents() {
  evCheckLink();
  const sum = evSummary();
  const mods = Object.keys(EVTX.MODULE_OF).map(function (k) { return EVTX.MODULE_OF[k]; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).sort();
  const head = '<div class="page-head"><div><h1>' + evEsc(ev("title")) + '</h1><p class="sub">' + evEsc(ev("sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="evt-queue">' + icon("layers", 15) + evEsc(ev("queue")) + "</button></div></div>";
  const strip = '<div class="grid g4" style="gap:10px;margin-top:4px">' +
    [["sumEvents", sum.events], ["sumTypes", sum.types], ["sumQueued", sum.queued], ["sumFailed", sum.failed]].map(function (x) {
      return '<section class="card" style="padding:12px"><div style="display:flex;flex-direction:column;align-items:flex-start;gap:2px"><div class="small muted">' + evEsc(ev(x[0])) + '</div><div style="font-size:20px;font-weight:600">' + x[1] + "</div></div></section>";
    }).join("") + "</div>";
  const log = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="gap:8px;align-items:center"><b style="font-size:13px">' + evEsc(ev("logL")) + "</b>" +
    '<div class="row" style="gap:8px"><select class="input" id="evt_mod" aria-label="' + evEsc(ev("filterL")) + '" style="max-width:170px"><option value="">' + evEsc(ev("allM")) + "</option>" +
    mods.map(function (m) { return '<option value="' + evEsc(m) + '"' + (UI.evtMod === m ? " selected" : "") + ">" + evEsc(m) + "</option>"; }).join("") + "</select>" +
    '<button class="btn btn-ghost btn-sm" data-act="evt-verify">' + evEsc(ev("verify")) + "</button></div></div>" +
    (UI.evtVerify ? '<div class="small" style="margin-top:8px">' + (UI.evtVerify.ok ? '<span class="badge b-ok">' + evEsc(ev("verifyOk")) + "</span>" : '<span class="badge b-danger">' + evEsc(ev("verifyBad")) + " #" + UI.evtVerify.at + "</span>") + "</div>" : "") +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + evEsc(ev("seqL")) + "</th><th>" + evEsc(ev("timeL")) + "</th><th>" + evEsc(ev("typeL")) + "</th><th>" + evEsc(ev("refL")) + "</th><th>" + evEsc(ev("fpL")) + "</th></tr></thead><tbody>" +
    evEventRows() + "</tbody></table></div></section>";
  const eps = evEps();
  const epsCard = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="align-items:center"><b style="font-size:13px">' + evEsc(ev("epsL")) + "</b>" +
    '<button class="btn btn-ghost btn-sm" data-act="evt-new-ep">' + icon("plus", 14) + evEsc(ev("epNew")) + "</button></div>" +
    (UI.evtEpDraft ? evEndpointForm() : "") +
    (eps.length ? '<div class="grid g2" style="gap:12px;margin-top:12px">' + eps.map(evEndpointCard).join("") + "</div>" : '<div class="small muted" style="margin-top:8px">' + evEsc(ev("epsEmpty")) + "</div>") + "</section>";
  const rules = evRules();
  const rulesCard = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="align-items:center"><b style="font-size:13px">' + evEsc(ev("rulesL")) + "</b>" +
    (eps.length ? '<button class="btn btn-ghost btn-sm" data-act="evt-new-rule">' + icon("plus", 14) + evEsc(ev("ruleNew")) + "</button>" : "") + "</div>" +
    (UI.evtRuleDraft ? evRuleForm() : "") +
    (rules.length ? '<div class="grid g2" style="gap:12px;margin-top:12px">' + rules.map(evRuleCard).join("") + "</div>" : '<div class="small muted" style="margin-top:8px">' + evEsc(ev("rulesEmpty")) + "</div>") + "</section>";
  const outbox = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="align-items:center"><b style="font-size:13px">' + evEsc(ev("outboxL")) + "</b>" +
    '<button class="btn btn-ghost btn-sm" data-act="evt-try-due">' + evEsc(ev("retryDue")) + "</button></div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + evEsc(ev("typeL")) + "</th><th>" + evEsc(ev("ruleEp")) + "</th><th>" + evEsc(ev("st_queued")) + "</th><th>" + evEsc(ev("attemptsL")) + "</th><th>" + evEsc(ev("nextL")) + "</th><th>" + evEsc(ev("errL")) + "</th></tr></thead><tbody>" +
    evOutboxRows() + "</tbody></table></div></section>";
  const inbound = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + evEsc(ev("inL")) + '</b><div class="small muted" style="margin:6px 0 8px">' + evEsc(ev("inHint")) + "</div>" +
    '<div class="row" style="gap:8px;margin:2px 0 10px;flex-wrap:wrap;align-items:center">' +
      (eps.length ? '<select class="input" id="ev_link_ep" aria-label="' + evEsc(ev("linkL")) + '" style="max-width:240px">' + eps.map(function (x) { return '<option value="' + evEsc(x.id) + '">' + evEsc(x.name) + "</option>"; }).join("") + "</select>" : '<span class="small muted">' + evEsc(ev("linkNone")) + "</span>") +
      (eps.length ? '<button class="btn btn-ghost btn-sm" data-act="evt-link">' + evEsc(ev("linkMake")) + "</button>" : "") + "</div>" +
    (UI.evtLink ? '<div class="small muted" style="margin-bottom:6px">' + evEsc(ev("linkHint")) + "</div>" +
      '<input class="input" id="ev_link" readonly value="' + evEsc(UI.evtLink) + '" aria-label="' + evEsc(ev("linkL")) + '" style="font-family:ui-monospace,monospace;font-size:11px">' +
      '<div class="row" style="gap:8px;margin:8px 0 10px"><button class="btn btn-ghost btn-sm" data-act="evt-link-copy">' + evEsc(ev("linkCopy")) + "</button></div>" : "") +
    (UI.evtLinkResult ? '<div class="small" style="margin-bottom:8px">' + (UI.evtLinkResult.ok ? '<span class="badge b-ok">' + evEsc(ev("linkGot")) + "</span>" : '<span class="badge b-danger">' + evEsc(ev("linkBad")) + " · " + evEsc(ev("r_" + UI.evtLinkResult.reason)) + "</span>") + "</div>" : "") +
    '<textarea class="input" id="ev_in" rows="3" aria-label="' + evEsc(ev("inL")) + '" style="font-family:ui-monospace,monospace;font-size:12px">' + evEsc(UI.evtIn || "") + "</textarea>" +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-primary btn-sm" data-act="evt-recv">' + evEsc(ev("inRecv")) + "</button>" +
    (UI.evtInResult ? '<span class="small">' + (UI.evtInResult.ok ? '<span class="badge b-ok">' + evEsc(ev("inOk")) + " · " + UI.evtInResult.routed + " " + evEsc(ev("routedL")) + "</span>" : '<span class="badge b-danger">' + evEsc(ev("inBad")) + " · " + evEsc(ev("r_" + UI.evtInResult.reason)) + "</span>") + "</span>" : "") + "</div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + evEsc(ev("timeL")) + "</th><th>" + evEsc(ev("inOk")) + "</th><th>" + evEsc(ev("typeL")) + "</th><th></th></tr></thead><tbody>" + evInRows() + "</tbody></table></div></section>";
  return head + strip + log + epsCard + rulesCard + outbox + inbound + '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + evEsc(ev("ceiling")) + "</span></div>";
}

function evVal(sel) { const el = document.querySelector(sel); return el ? el.value : ""; }
function evSave(kind) {
  DB.data[kind] = evList(kind);
  DB.flush();
}
function evAttempt(d, cb) {
  const ep = evEp(d.epId);
  if (!ep) { if (cb) cb(false); return; }
  const finish = function (ok, err) {
    const box = evBox();
    const i = box.findIndex(function (x) { return x.id === d.id; });
    if (i > -1) {
      box[i] = EVTX.attempt(box[i], ok, err, new Date().toISOString());
      DB.data.outbox = box;
      DB.flush();
    }
    if (cb) cb(ok);
  };
  if (typeof API !== "undefined" && typeof API.deliverWebhook === "function") {
    API.deliverWebhook(ep, d.body, d.sig)
      .then(function (r) { finish(!!(r && r.ok), (r && r.error) || ""); })
      .catch(function (e) { finish(false, String((e && e.message) || e)); });
  } else finish(false, "WEBHOOK_DELIVERY_NEEDS_A_SERVER");
}
document.addEventListener("change", function (e) {
  if (e.target && e.target.id === "evt_mod") { UI.evtMod = e.target.value; renderPage(); }
});
document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el || String(el.dataset.act).indexOf("evt-") !== 0) return;
  const act = el.dataset.act;
  e.preventDefault();
  if (act === "evt-new-ep") { UI.evtEpDraft = true; renderPage(); return; }
  if (act === "evt-cancel-ep") { UI.evtEpDraft = false; renderPage(); return; }
  if (act === "evt-add-ep") {
    const ep = { id: evNewId("ep"), name: evVal("#ev_name"), url: evVal("#ev_url"), secret: evVal("#ev_secret"), module: evVal("#ev_mod"), action: evVal("#ev_act"), on: true, created: new Date().toISOString() };
    const bad = EVTX.endpointProblem(ep);
    if (bad) { toast(ev("needEp"), "err"); return; }
    evEps().push(ep); evSave("evtEps");
    UI.evtEpDraft = false; toast(ev("saved"), "ok"); renderPage(); return;
  }
  if (act === "evt-del-ep") {
    DB.data.evtEps = evEps().filter(function (x) { return x.id !== el.dataset.id; });
    DB.data.evtRules = evRules().filter(function (r) { return r.epId !== el.dataset.id; });
    evSave("evtEps"); toast(ev("del"), "ok"); renderPage(); return;
  }
  if (act === "evt-new-rule") { UI.evtRuleDraft = true; renderPage(); return; }
  if (act === "evt-cancel-rule") { UI.evtRuleDraft = false; renderPage(); return; }
  if (act === "evt-add-rule") {
    const r = { id: evNewId("rl"), name: evVal("#evr_name"), epId: evVal("#evr_ep"), wfId: evVal("#evr_wf"), module: evVal("#evr_mod"), action: "", on: true };
    const bad = EVTX.ruleProblem(r);
    if (bad) { toast(bad === "wf" ? ev("noWf") : ev("saved"), "err"); return; }
    evRules().push(r); evSave("evtRules");
    UI.evtRuleDraft = false; toast(ev("saved"), "ok"); renderPage(); return;
  }
  if (act === "evt-del-rule") {
    DB.data.evtRules = evRules().filter(function (x) { return x.id !== el.dataset.id; });
    evSave("evtRules"); toast(ev("del"), "ok"); renderPage(); return;
  }
  if (act === "evt-queue") {
    const evs = evEvents().slice(-60);
    const box = evBox();
    const subs = evEps().filter(function (x) { return x.on !== false; });
    const pairs = EVTX.fanout(evs, subs);
    const now = new Date().toISOString();
    let added = 0;
    pairs.forEach(function (p) {
      const ep = evEp(p.epId);
      if (!ep) return;
      if (box.some(function (d) { return d.epId === ep.id && d.evId === p.ev.id; })) return;
      box.push(EVTX.delivery(p.ev, ep, now));
      added++;
    });
    evSave("outbox");
    toast(added + " " + ev("queuedN"), added ? "ok" : "warn");
    renderPage(); return;
  }
  if (act === "evt-try-ep" || act === "evt-try-due") {
    const id = el.dataset.id;
    const now = new Date().toISOString();
    const mine = evBox().filter(function (d) { return id ? d.epId === id : EVTX.due(d, now); });
    if (!mine.length) { toast(ev("obEmpty"), "err"); return; }
    let left = mine.length, got = 0;
    mine.forEach(function (d) {
      evAttempt(d, function (ok) {
        if (ok) got++;
        if (--left === 0) { toast(got + " / " + mine.length + " " + ev("delivered"), got ? "ok" : "warn"); renderPage(); }
      });
    });
    return;
  }
  if (act === "evt-local-ep") {
    const ep = evEp(el.dataset.id);
    if (!ep) return;
    const mine = evBox().filter(function (d) { return d.epId === ep.id && d.status !== "delivered"; });
    if (!mine.length) { toast(ev("obEmpty"), "err"); return; }
    const d = mine[mine.length - 1];
    const res = EVTX.receive(ep, d.body, d.sig);
    const log = evRecvLog();
    log.push({ at: new Date().toISOString(), epId: ep.id, ok: res.ok, reason: res.reason || "", type: res.type || "" });
    DB.data.recvLog = log.slice(-50);
    if (res.ok) {
      const box = evBox();
      const i = box.findIndex(function (x) { return x.id === d.id; });
      if (i > -1) { box[i] = EVTX.attempt(box[i], true, "", new Date().toISOString()); box[i].local = true; }
      evSave("outbox");
      toast(ev("localOk"), "ok");
    } else {
      toast(ev("localBad") + " · " + ev("r_" + res.reason), "err");
    }
    renderPage(); return;
  }
  if (act === "evt-verify") {
    const evs = evEvents();
    UI.evtVerify = EVTX.verify(evs);
    toast(UI.evtVerify.ok ? ev("verifyOk") : ev("verifyBad") + " #" + UI.evtVerify.at, UI.evtVerify.ok ? "ok" : "err");
    renderPage(); return;
  }
  if (act === "evt-link") {
    const eps = evEps();
    const sel = document.getElementById("ev_link_ep");
    const ep = eps.filter(function (x) { return x.id === (sel && sel.value); })[0] || eps[0];
    if (!ep) { toast(ev("linkNone"), "err"); return; }
    const evs = evEvents();
    const evt = evs[0] || { id: "ev_link_" + Date.now(), type: "platform.events.test", at: new Date().toISOString(), seq: 0, ref: "", f: "" };
    UI.evtLink = EVTX.inboundLink(location.href.split(/[?#]/)[0], ep, evt);
    renderPage(); return;
  }
  if (act === "evt-link-copy") {
    const box = document.getElementById("ev_link");
    if (box) { box.focus(); box.select(); }
    const done = function () { toast(ev("linkCopy"), "ok"); };
    if (navigator.clipboard && navigator.clipboard.writeText && box) navigator.clipboard.writeText(box.value).then(done, function () {});
    return;
  }
  if (act === "evt-recv") {
    UI.evtIn = evVal("#ev_in");
    const res = EVTX.inbound(UI.evtIn);
    if (!res.ok) {
      UI.evtInResult = { ok: false, reason: res.reason, routed: 0 };
      const log = evIns(); log.push({ at: new Date().toISOString(), ok: false, reason: res.reason, type: "", routed: 0 });
      DB.data.evtIn = log.slice(-50); DB.flush();
      toast(ev("inBad") + " · " + ev("r_" + res.reason), "err");
      renderPage(); return;
    }
    const hits = EVTX.route(res.event, evRules());
    const log = evIns();
    log.push({ at: res.event.at, ok: true, reason: "", type: res.event.type, routed: hits.length });
    DB.data.evtIn = log.slice(-50);
    UI.evtInResult = { ok: true, reason: "", routed: hits.length };
    DB.flush();
    hits.forEach(function (r) { evFireRule(r, res.event); });
    toast(ev("inOk") + " · " + hits.length + " " + ev("routedL"), "ok");
    renderPage(); return;
  }
  if (act === "evt-fire") {
    const r = evRules().find(function (x) { return x.id === el.dataset.id; });
    if (r) evFireRule(r, null);
    return;
  }
});

function evFireRule(rule, evObj) {
  loadBundle("workflow", function () {
    if (typeof WFX === "undefined" || typeof wfApply !== "function") { toast(ev("needWf"), "err"); return; }
    const def = (DB.data.workflows || []).find(function (d) { return d.id === rule.wfId; });
    if (!def) { toast(ev("noWf"), "err"); return; }
    const rec = (DB.data[def.target] || [])[0];
    if (!rec) { toast(ev("noRec"), "err"); return; }
    const run = WFX.run(def, rec, todayISO());
    run.trigger = "event";
    if (evObj) run.eventType = evObj.type;
    const runs = DB.data.wfRuns || []; runs.push(run); DB.data.wfRuns = runs.slice(-100);
    wfApply(run);
    const fires = evList("evtFires");
    fires.push({ at: new Date().toISOString(), ruleId: rule.id, runId: run.id, type: evObj ? evObj.type : "" });
    DB.data.evtFires = fires.slice(-100);
    DB.flush();
    toast(ev("fired"), "ok");
    renderPage();
  });
}
