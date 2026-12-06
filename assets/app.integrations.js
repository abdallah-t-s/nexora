/* ---- intgx.js ---- */
const INTGX = (function () {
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
  function overview(state) {
    return CATALOG.map(function (c) {
      const s = status(state, c.id);
      return { id: c.id, name: c.name, ar: c.ar, auth: c.auth, format: c.format, granted: s.granted, scopes: c.scopes.slice(), at: s.at, missing: s.missing };
    });
  }

  function icsEscape(v) {
    return str(v).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
  }
  function icsUnescape(v) {
    return str(v).replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
  }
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

/* ---- app.integrations.js ---- */
if (typeof I18N !== "undefined") {
  const IG_NOTE = {
    ar: "التكاملات على الجهاز: قائمة بالخدمات اللي في المواصفات (جيميل، أوتلوك، تقاويم جوجل ومايكروسوفت، درايف، زووم، سلاك، تيمز، الدفع، المحاسبة، التجارة الإلكترونية، CRM، قواعد البيانات)، وكل واحدة ليها موافقة بتمنحها أنت بالصلاحيات المكتوبة وتاريخها وتسحبها في أي وقت. والتبادل الحقيقي شغال بملفين قياسيين: تقويم iCalendar (.ics) بيتفتح في جوجل وأوتلوك وأبل، وجهات اتصال vCard (.vcf). تصدّر مواعيدك وعملاءك، وتستورد ملفاتهم هنا. الحد الحقيقي: تسجيل الدخول بالنيابة عنك (OAuth) والمزامنة الحية والإشعارات اللي بتوصل لوحدها محتاجة سيرفر، فالموافقة هنا بتتسجل لكن مفيش اتصال حي بخدمة.",
    en: "Integrations on this device: a catalog of the services in the spec (Gmail, Outlook, Google and Microsoft calendars, Drive, Zoom, Slack, Teams, payments, accounting, e-commerce, CRM, databases), each with a consent you grant with its scopes written down and dated, and withdraw at any time. Real exchange works through two standard files: iCalendar (.ics), which opens in Google, Outlook and Apple calendars, and vCard (.vcf) contacts. You export your appointments and customers and import their files here. The real ceiling: signing in on your behalf (OAuth), live sync and notifications that arrive on their own need a server, so a consent is recorded here but there is no live connection to any service."
  };
  Object.keys(IG_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.integrations"] = IG_NOTE[lang]; });
}

const IG_T = {
  igTitle: ["التكاملات", "Integrations"],
  igSub: ["وافق على الخدمات اللي تحتاجها، وبادل المواعيد وجهات الاتصال بملفات قياسية.", "Consent to the services you need, and exchange appointments and contacts through standard files."],
  igCatalog: ["الخدمات", "Services"],
  igGrant: ["وافق", "Grant"],
  igRevoke: ["اسحب الموافقة", "Withdraw"],
  igGranted: ["موافق عليها منذ", "Granted on"],
  igNotGranted: ["غير مفعّلة", "Not granted"],
  igAuthOauth: ["تسجيل دخول OAuth", "OAuth sign-in"],
  igAuthKey: ["مفتاح API", "API key"],
  igFile: ["تبادل بملف", "File exchange"],
  igNoFile: ["محتاجة اتصال حي (سيرفر)", "Needs a live connection (a server)"],
  igScopes: ["الصلاحيات", "Scopes"],
  igExchange: ["التبادل بالملفات", "File exchange"],
  igExportIcs: ["صدّر المواعيد .ics", "Export appointments .ics"],
  igExportVcf: ["صدّر العملاء .vcf", "Export customers .vcf"],
  igExported: ["اتنزّل الملف", "The file downloaded"],
  igNothing: ["مفيش بيانات للتصدير.", "There is nothing to export."],
  igImport: ["استيراد ملف", "Import a file"],
  igImportHint: ["الصق محتوى ملف .ics أو .vcf هنا.", "Paste the contents of an .ics or .vcf file here."],
  igRead: ["اقرا الملف", "Read the file"],
  igBad: ["ده مش ملف .ics أو .vcf صالح.", "That is not a valid .ics or .vcf file."],
  igFound: ["لقيت {n} من النوع {k}", "Found {n} of kind {k}"],
  igKindIcs: ["مواعيد", "appointments"],
  igKindVcf: ["جهات اتصال", "contacts"],
  igAdd: ["أضفها للسجلات", "Add them to the records"],
  igAdded: ["اتضافت {n}", "Added {n}"],
  igRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  igCeiling: ["الموافقة بتتسجل هنا بس: مفيش تسجيل دخول بالنيابة عنك ولا مزامنة حية ولا إشعارات واردة من غير سيرفر.", "A consent is only recorded here: signing in for you, live sync and incoming notifications need a server."]
};
const IG_STATE = { preview: null, kind: "" };

function igL(k, vars) {
  const v = IG_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function igConsents() {
  try { const raw = localStorage.getItem("nexora.integrations"); return raw ? JSON.parse(raw) : {}; } catch (e) { return {}; }
}
function igSaveConsents(s) { try { localStorage.setItem("nexora.integrations", JSON.stringify(s)); } catch (e) {} }
function igDownload(name, text, type) {
  const blob = new Blob([text], { type: type + ";charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function igApptToEvent(a) {
  const d = String(a.date || "").slice(0, 10);
  const st = String(a.start || "").trim(), en = String(a.end || "").trim();
  const t = function (x) { return /^\d{1,2}:\d{2}$/.test(x) ? new Date(d + "T" + (x.length === 4 ? "0" + x : x) + ":00").toISOString() : ""; };
  const s = t(st);
  return { id: a.id, title: a.title, start: s || d, end: s ? t(en) : "", allDay: !s, place: a.place, notes: a.notes };
}
function igEventToAppt(e) {
  const d = String(e.start || "");
  const hh = function (iso) {
    if (!/T/.test(iso)) return "";
    const x = new Date(iso);
    return isNaN(x.getTime()) ? "" : ("0" + x.getHours()).slice(-2) + ":" + ("0" + x.getMinutes()).slice(-2);
  };
  let date = d.slice(0, 10);
  if (/T/.test(d) && /Z$/.test(d)) { const x = new Date(d); date = x.getFullYear() + "-" + ("0" + (x.getMonth() + 1)).slice(-2) + "-" + ("0" + x.getDate()).slice(-2); }
  return { id: uid("apt"), title: e.title, date: date, start: hh(d) || "09:00", end: hh(e.end || "") || hh(d) || "10:00", withWho: "", place: e.place || "", notes: e.notes || "" };
}

function igServiceCard(o, state) {
  const g = state[o.id];
  const authL = o.auth === "oauth2" ? igL("igAuthOauth") : igL("igAuthKey");
  const fileL = o.format ? igL("igFile") + " ." + o.format : igL("igNoFile");
  const nm = APP.lang === "ar" ? o.ar : o.name;
  return '<div class="card" style="padding:12px"><div class="row-between" style="gap:8px;flex-wrap:wrap"><b>' + esc(nm) + "</b>" +
    '<span class="badge ' + (g ? "b-green" : "b-muted") + '">' + esc(g ? igL("igGranted") + " " + g.at : igL("igNotGranted")) + "</span></div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(authL) + " · <bdi>" + esc(fileL) + "</bdi></div>" +
    '<div class="small muted" style="margin-top:4px"><bdi>' + esc(igL("igScopes") + ": " + o.scopes.join(", ")) + "</bdi></div>" +
    '<div style="margin-top:10px"><button class="btn ' + (g ? "btn-ghost" : "btn-primary") + ' btn-sm" data-act="ig-toggle" data-id="' + esc(o.id) + '">' + esc(g ? igL("igRevoke") : igL("igGrant")) + "</button></div></div>";
}

function viewIntegrations() {
  const head = '<div class="page-head"><div><h1>' + esc(igL("igTitle")) + '</h1><p class="sub">' + esc(igL("igSub")) + "</p></div></div>";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(igL("igCeiling")) + "</span></div>";
  const state = igConsents();
  const cards = INTGX.overview(state).map(function (o) { return igServiceCard(o, state); }).join("");
  const pv = IG_STATE.preview
    ? '<div class="note" style="margin-top:10px">' + icon("info", 15) + "<span>" + esc(igL("igFound", { n: IG_STATE.preview.count, k: IG_STATE.kind === "ics" ? igL("igKindIcs") : igL("igKindVcf") })) + "</span></div>" +
      '<div style="margin-top:10px"><button class="btn btn-primary btn-sm" data-act="ig-add">' + esc(igL("igAdd")) + "</button></div>"
    : "";
  return head +
    '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(igL("igCatalog")) + '</div><div class="grid g3" style="gap:10px;margin-top:10px">' + cards + "</div></section>" +
    '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(igL("igExchange")) + "</div>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-act="ig-ics">' + esc(igL("igExportIcs")) + '</button><button class="btn btn-primary btn-sm" data-act="ig-vcf">' + esc(igL("igExportVcf")) + "</button></div>" +
    '<div class="card-sub" style="margin-top:14px">' + esc(igL("igImport")) + '</div><div class="small muted" style="margin-top:4px">' + esc(igL("igImportHint")) + "</div>" +
    '<textarea class="input" id="ig_in" rows="4" style="margin-top:10px" aria-label="' + esc(igL("igImportHint")) + '"></textarea>' +
    '<div style="margin-top:10px"><button class="btn btn-ghost btn-sm" data-act="ig-read">' + esc(igL("igRead")) + "</button></div>" + pv + "</section>" + ceiling;
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act);
  if (["ig-toggle", "ig-ics", "ig-vcf", "ig-read", "ig-add"].indexOf(act) < 0) return;
  e.preventDefault();
  if (act === "ig-toggle") {
    const s = igConsents();
    const r = s[el.dataset.id] ? INTGX.revoke(s, el.dataset.id) : INTGX.grant(s, el.dataset.id, {});
    if (r.ok) { igSaveConsents(r.state); renderPage(); }
    return;
  }
  if (act === "ig-ics") {
    const r = INTGX.buildICS((DB.data.appointments || []).map(igApptToEvent), {});
    if (!r.ok) { toast(igL("igNothing"), "err"); return; }
    igDownload("nexora-appointments.ics", r.text, "text/calendar"); toast(igL("igExported"), "ok"); return;
  }
  if (act === "ig-vcf") {
    const r = INTGX.buildVCF(DB.data.customers || [], {});
    if (!r.ok) { toast(igL("igNothing"), "err"); return; }
    igDownload("nexora-customers.vcf", r.text, "text/vcard"); toast(igL("igExported"), "ok"); return;
  }
  if (act === "ig-read") {
    const box = document.getElementById("ig_in");
    const text = box ? box.value : "";
    const isIcs = /BEGIN:VCALENDAR|BEGIN:VEVENT/i.test(text);
    const r = isIcs ? INTGX.parseICS(text) : INTGX.parseVCF(text);
    if (!r.ok) { IG_STATE.preview = null; toast(igL("igBad"), "err"); renderPage(); return; }
    IG_STATE.preview = { count: r.count, items: isIcs ? r.events : r.contacts };
    IG_STATE.kind = isIcs ? "ics" : "vcf";
    renderPage(); return;
  }
  if (act === "ig-add" && IG_STATE.preview) {
    let n = 0;
    IG_STATE.preview.items.forEach(function (it) {
      const rec = IG_STATE.kind === "ics"
        ? Store.add("appointments", igEventToAppt(it))
        : Store.add("customers", { id: uid("cus"), name: it.name, company: it.org || "", email: it.email || "", phone: it.phone || "", segment: "individual", owner: "", value: 0, since: new Date().toISOString().slice(0, 10) });
      if (rec) n++;
    });
    if (!n) { toast(igL("igRefused"), "err"); return; }
    toast(igL("igAdded", { n: n }), "ok");
    IG_STATE.preview = null;
    renderPage();
  }
});
