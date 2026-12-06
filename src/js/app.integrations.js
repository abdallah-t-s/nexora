/* ==========================================================================
   Module 7.5 on screen - integrations.
   The catalog, the consent registry and the iCalendar / vCard formats live in
   intgx.js, which the node tests run too. This file draws, stores the user's
   consent, downloads the exchange files and reads them back through the store.
   ========================================================================== */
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
