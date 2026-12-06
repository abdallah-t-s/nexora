/* ==========================================================================
   NEXORA — module 7.5, integrations (src/js/intgx.js)

   A static page cannot hold an OAuth token exchange or receive a webhook, so
   this module does the part a device really can do:

   1. A catalog of the services the spec names, each with the honest facts -
      how it authenticates, what it would read, what it would write - and a
      consent record the user grants and revokes locally, with the scopes and
      the date written down.
   2. Two real interchange formats, built and parsed here with no network:
      iCalendar (.ics) for Google Calendar, Outlook, Microsoft Calendar and
      Apple Calendar, and vCard (.vcf) for contacts. Exported files import into
      those services; their exports import back here.

   Ceiling: signing in on the user's behalf (OAuth), live two-way sync, and
   anything arriving without the user acting (webhooks, push) need a server.
   The module says so on the screen and in each catalog row.

   Pure logic. The node tests run this file directly.
   ========================================================================== */
const INTGX = (function () {
  /* ------------------------------- catalog -------------------------------- */
  /* auth: how the service really authenticates. format: the file exchange that
     works here. reads/writes are what a connection would touch, in the user's
     words, so consent is about something concrete. */
  const CATALOG = [
    { id: "gmail", name: "Gmail", ar: "جيميل", auth: "oauth2", format: null,
      scopes: ["gmail.readonly", "gmail.send"], reads: ["الرسائل", "المرفقات"], writes: ["إرسال بريد"],
      arReads: ["الرسائل", "المرفقات"], arWrites: ["إرسال بريد"] },
    { id: "outlook", name: "Outlook", ar: "أوتلوك", auth: "oauth2", format: null,
      scopes: ["Mail.Read", "Mail.Send"], reads: ["الرسائل"], writes: ["إرسال بريد"] },
    { id: "gcal", name: "Google Calendar", ar: "تقويم جوجل", auth: "oauth2", format: "ics",
      scopes: ["calendar.events"], reads: ["الأحداث"], writes: ["إضافة أحداث"] },
    { id: "mscal", name: "Microsoft Calendar", ar: "تقويم مايكروسوفت", auth: "oauth2", format: "ics",
      scopes: ["Calendars.ReadWrite"], reads: ["الأحداث"], writes: ["إضافة أحداث"] },
    { id: "gdrive", name: "Google Drive", ar: "جوجل درايف", auth: "oauth2", format: null,
      scopes: ["drive.file"], reads: ["الملفات"], writes: ["رفع ملف"] },
    { id: "onedrive", name: "OneDrive", ar: "ون درايف", auth: "oauth2", format: null,
      scopes: ["Files.ReadWrite"], reads: ["الملفات"], writes: ["رفع ملف"] },
    { id: "zoom", name: "Zoom", ar: "زووم", auth: "oauth2", format: "ics",
      scopes: ["meeting:write"], reads: ["الاجتماعات"], writes: ["إنشاء اجتماع"] },
    { id: "meet", name: "Google Meet", ar: "جوجل ميت", auth: "oauth2", format: "ics",
      scopes: ["calendar.events"], reads: ["الاجتماعات"], writes: ["إنشاء اجتماع"] },
    { id: "slack", name: "Slack", ar: "سلاك", auth: "oauth2", format: null,
      scopes: ["channels:read", "chat:write"], reads: ["القنوات", "الرسائل"], writes: ["إرسال رسالة"] },
    { id: "teams", name: "Microsoft Teams", ar: "مايكروسوفت تيمز", auth: "oauth2", format: null,
      scopes: ["ChannelMessage.Send"], reads: ["القنوات"], writes: ["إرسال رسالة"] },
    { id: "payments", name: "Payment systems", ar: "أنظمة الدفع", auth: "apikey", format: null,
      scopes: ["charges.read"], reads: ["المدفوعات"], writes: [] },
    { id: "accounting", name: "Accounting systems", ar: "أنظمة المحاسبة", auth: "apikey", format: null,
      scopes: ["invoices.read"], reads: ["الفواتير"], writes: ["ترحيل قيود"] },
    { id: "ecommerce", name: "E-commerce platforms", ar: "منصات التجارة الإلكترونية", auth: "apikey", format: null,
      scopes: ["orders.read"], reads: ["الطلبات"], writes: [] },
    { id: "crm", name: "External CRM", ar: "أنظمة CRM خارجية", auth: "apikey", format: "vcf",
      scopes: ["contacts.read"], reads: ["جهات الاتصال"], writes: [] },
    { id: "enterprise", name: "Databases and enterprise services", ar: "قواعد البيانات والخدمات المؤسسية", auth: "apikey", format: null,
      scopes: ["custom"], reads: ["حسب الخدمة"], writes: [] }
  ];

  function str(v) { return v == null ? "" : String(v); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function today(now) { return (now ? new Date(now) : new Date()).toISOString().slice(0, 10); }

  function find(id) {
    const key = str(id).toLowerCase();
    return CATALOG.filter(function (c) { return c.id === key; })[0] || null;
  }

  /* ------------------------------ consent --------------------------------- */
  /* A grant is the user's, dated, with the scopes written down. Nothing is
     granted by default, and revoking is immediate. */
  function grant(state, id, opts) {
    const c = find(id);
    const o = opts || {};
    if (!c) return { ok: false, reason: "unknown" };
    const s = state || {};
    const scopes = Array.isArray(o.scopes) && o.scopes.length ? o.scopes.filter(function (x) { return c.scopes.indexOf(x) > -1; }) : c.scopes.slice();
    if (!scopes.length) return { ok: false, reason: "no_scopes" };
    const next = Object.assign({}, s);
    next[id] = { id: id, scopes: scopes, at: today(o.now), by: str(o.by) || "user", note: str(o.note) };
    return { ok: true, state: next, grant: next[id] };
  }
  function revoke(state, id) {
    const next = Object.assign({}, state || {});
    if (!next[id]) return { ok: false, reason: "not_granted", state: next };
    delete next[id];
    return { ok: true, state: next };
  }
  function status(state, id) {
    const c = find(id);
    const g = state && state[id];
    if (!c) return { id: id, known: false, granted: false };
    return {
      id: id, known: true, granted: !!g,
      scopes: g ? g.scopes.slice() : [], at: g ? g.at : "",
      missing: g ? c.scopes.filter(function (x) { return g.scopes.indexOf(x) === -1; }) : c.scopes.slice(),
      auth: c.auth, format: c.format
    };
  }
  /* What the screen shows: every service, whether it is granted, and which of
     them can actually exchange data on this device today. */
  function overview(state) {
    return CATALOG.map(function (c) {
      const s = status(state, c.id);
      return { id: c.id, name: c.name, ar: c.ar, auth: c.auth, format: c.format, granted: s.granted, scopes: c.scopes.slice(), at: s.at, missing: s.missing };
    });
  }

  /* ------------------------------- iCalendar ------------------------------ */
  /* RFC 5545: CRLF line endings, 75-octet folding, and the escape set. */
  function icsEscape(v) {
    return str(v).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  function icsUnescape(v) {
    return str(v).replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
  }
  /* Fold on character boundaries so a multi-byte Arabic letter is never split.
     The byte count is computed here rather than through Buffer, which does not
     exist in the browser. */
  function charBytes(ch) {
    const c = ch.codePointAt(0);
    return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
  }
  function fold(line) {
    const out = [];
    let cur = "", bytes = 0;
    for (const ch of line) {
      const b = charBytes(ch);
      if (bytes + b > 75) { out.push(cur); cur = " " + ch; bytes = 1 + b; }
      else { cur += ch; bytes += b; }
    }
    out.push(cur);
    return out.join("\r\n");
  }
  function icsDate(d, allDay) {
    const t = str(d).trim();
    if (!t) return "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(t)) {
      const day = t.replace(/-/g, "");
      return allDay === false ? null : { v: day, param: ";VALUE=DATE" };
    }
    const dt = new Date(t);
    if (isNaN(dt.getTime())) return "";
    return {
      v: dt.getUTCFullYear() + pad(dt.getUTCMonth() + 1) + pad(dt.getUTCDate()) + "T" + pad(dt.getUTCHours()) + pad(dt.getUTCMinutes()) + pad(dt.getUTCSeconds()) + "Z",
      param: ""
    };
  }
  /* events: [{id,title,start,end,allDay,place,notes}] with ISO dates or times */
  function buildICS(events, opts) {
    const o = opts || {};
    const list = Array.isArray(events) ? events : [];
    const stamp = (function () {
      const d = o.now ? new Date(o.now) : new Date();
      return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + "T" + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + "Z";
    })();
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//NEXORA//" + str(o.version || "1") + "//EN", "CALSCALE:GREGORIAN"];
    let written = 0;
    list.forEach(function (e, i) {
      const title = str(e.title || e.name);
      if (!title) return;
      const start = icsDate(e.start || e.date, e.allDay);
      if (!start) return;
      const end = icsDate(e.end, e.allDay);
      lines.push("BEGIN:VEVENT");
      lines.push("UID:" + str(e.id || "evt-" + i) + "@nexora");
      lines.push("DTSTAMP:" + stamp);
      lines.push("DTSTART" + start.param + ":" + start.v);
      if (end && typeof end === "object") lines.push("DTEND" + end.param + ":" + end.v);
      lines.push("SUMMARY:" + icsEscape(title));
      if (e.place) lines.push("LOCATION:" + icsEscape(e.place));
      if (e.notes) lines.push("DESCRIPTION:" + icsEscape(e.notes));
      if (e.status) lines.push("STATUS:" + (/cancel/i.test(e.status) ? "CANCELLED" : "CONFIRMED"));
      lines.push("END:VEVENT");
      written++;
    });
    lines.push("END:VCALENDAR");
    return { ok: written > 0, count: written, text: lines.map(fold).join("\r\n") + "\r\n" };
  }

  function icsTimeToISO(value, isDate) {
    const v = str(value).trim();
    if (!v) return "";
    if (isDate || /^\d{8}$/.test(v)) {
      return v.slice(0, 4) + "-" + v.slice(4, 6) + "-" + v.slice(6, 8);
    }
    const m = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})?(Z)?$/);
    if (!m) return "";
    const base = m[1] + "-" + m[2] + "-" + m[3] + "T" + m[4] + ":" + m[5] + ":" + (m[6] || "00");
    return m[7] ? base + "Z" : base;
  }
  /* The parser is deliberately tolerant: it unfolds, accepts what calendar apps
     really write, and reports what it could not use instead of dropping it. */
  function parseICS(text) {
    const raw = str(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const unfolded = raw.replace(/\n[ \t]/g, "");
    const lines = unfolded.split("\n");
    const events = [];
    let cur = null;
    let skipped = 0;
    lines.forEach(function (line) {
      const up = line.toUpperCase();
      if (up === "BEGIN:VEVENT") { cur = {}; return; }
      if (up === "END:VEVENT") {
        if (cur) {
          if (cur.title && cur.start) events.push(cur); else skipped++;
          cur = null;
        }
        return;
      }
      if (!cur) return;
      const i = line.indexOf(":");
      if (i < 0) return;
      const head = line.slice(0, i);
      const value = line.slice(i + 1);
      const name = head.split(";")[0].toUpperCase();
      const params = head.slice(name.length);
      if (name === "SUMMARY") cur.title = icsUnescape(value);
      else if (name === "DTSTART") { cur.start = icsTimeToISO(value, /VALUE=DATE(?!-TIME)/i.test(params)); cur.allDay = /VALUE=DATE(?!-TIME)/i.test(params); }
      else if (name === "DTEND") cur.end = icsTimeToISO(value, /VALUE=DATE(?!-TIME)/i.test(params));
      else if (name === "LOCATION") cur.place = icsUnescape(value);
      else if (name === "DESCRIPTION") cur.notes = icsUnescape(value);
      else if (name === "UID") cur.id = str(value).replace(/@nexora$/, "");
      else if (name === "STATUS") cur.status = /CANCELLED/i.test(value) ? "cancelled" : "confirmed";
    });
    return { ok: events.length > 0, count: events.length, skipped: skipped, events: events };
  }

  /* --------------------------------- vCard -------------------------------- */
  function vcfEscape(v) {
    return str(v).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  function vcfUnescape(v) {
    return str(v).replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
  }
  function buildVCF(contacts, opts) {
    const o = opts || {};
    const list = Array.isArray(contacts) ? contacts : [];
    const blocks = [];
    list.forEach(function (c) {
      const name = str(c.name || c.company || c.title);
      if (!name) return;
      const lines = ["BEGIN:VCARD", "VERSION:3.0", "FN:" + vcfEscape(name)];
      const parts = name.split(/\s+/);
      lines.push("N:" + vcfEscape(parts.slice(1).join(" ")) + ";" + vcfEscape(parts[0]) + ";;;");
      if (c.company) lines.push("ORG:" + vcfEscape(c.company));
      if (c.email) lines.push("EMAIL;TYPE=WORK:" + vcfEscape(c.email));
      if (c.phone) lines.push("TEL;TYPE=CELL:" + vcfEscape(c.phone));
      if (c.note || c.notes) lines.push("NOTE:" + vcfEscape(c.note || c.notes));
      lines.push("REV:" + (o.now ? str(o.now).slice(0, 10) : today()).replace(/-/g, "") + "T000000Z");
      lines.push("END:VCARD");
      blocks.push(lines.map(fold).join("\r\n"));
    });
    return { ok: blocks.length > 0, count: blocks.length, text: blocks.join("\r\n") + (blocks.length ? "\r\n" : "") };
  }
  function parseVCF(text) {
    const raw = str(text).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const unfolded = raw.replace(/\n[ \t]/g, "");
    const out = [];
    let cur = null;
    let skipped = 0;
    unfolded.split("\n").forEach(function (line) {
      const up = line.toUpperCase();
      if (up === "BEGIN:VCARD") { cur = {}; return; }
      if (up === "END:VCARD") {
        if (cur) {
          const name = cur.name || cur.org;
          if (name) { cur.name = name; out.push(cur); } else skipped++;
          cur = null;
        }
        return;
      }
      if (!cur) return;
      const i = line.indexOf(":");
      if (i < 0) return;
      const head = line.slice(0, i).split(";")[0].toUpperCase();
      const value = line.slice(i + 1);
      if (head === "FN") cur.name = vcfUnescape(value);
      else if (head === "ORG") cur.org = vcfUnescape(value);
      else if (head === "EMAIL") cur.email = vcfUnescape(value);
      else if (head === "TEL") cur.phone = vcfUnescape(value);
      else if (head === "NOTE") cur.note = vcfUnescape(value);
      else if (head === "N" && !cur.name) {
        const parts = str(value).split(";").map(vcfUnescape);
        const joined = (parts[1] + " " + parts[0]).trim();
        if (joined) cur.name = joined;
      }
    });
    return { ok: out.length > 0, count: out.length, skipped: skipped, contacts: out };
  }

  /* Which services a given exchange format can actually reach from here. */
  function supports(format) {
    return CATALOG.filter(function (c) { return c.format === format; }).map(function (c) { return c.id; });
  }

  return {
    CATALOG: CATALOG, find: find, grant: grant, revoke: revoke, status: status, overview: overview,
    buildICS: buildICS, parseICS: parseICS, buildVCF: buildVCF, parseVCF: parseVCF,
    icsEscape: icsEscape, vcfEscape: vcfEscape, fold: fold, supports: supports
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = INTGX;
