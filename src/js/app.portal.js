/* ==========================================================================
   Module 4.13 on screen — the customer portal.
   The package, the totals, the checksum, the expiry and the portal file itself
   live in portalx.js, which the node tests run too; this file draws, takes the
   choices, downloads the file and reads the customer's request back in.
   ========================================================================== */
if (typeof I18N !== "undefined") {
  const PO_NOTE = {
    ar: "بوابة العميل على الجهاز: بتجمع سجلات عميل واحد (مشروعاته، فواتيره، عروضه، عقوده، مستنداته، ومراحل الخدمة) في ملف واحد بيفتح على أي متصفح من غير إنترنت، بالعربي والإنجليزي، فيه الإجماليات محسوبة من الفواتير نفسها، وبصمة على المحتوى بتكشف لو الملف اتغيّر بعد ما اتعمل، وتاريخ صلاحية ظاهر على الملف. العميل يقدر يكتب طلب أو استفسار من داخل الملف، والملف بيرجّع طلب JSON تقدر تستورده هنا ويتحوّل مهمة أو ملاحظة. الحد الحقيقي: مفيش تسجيل دخول ولا مزامنة حية، واللي معاه الملف يقدر يقراه، وإلغاء نسخة اتبعتت أو تحديثها بعد الإرسال محتاجين سيرفر.",
    en: "A customer portal on this device: it gathers one customer's records (their projects, invoices, quotes, contracts, documents and service stages) into a single file that opens in any browser with no internet, in Arabic and English, with the totals worked out from the invoices themselves, a fingerprint that reveals whether the file changed after it was made, and a visible expiry date. The customer can write a request or an inquiry inside the file, and the file hands back a JSON request you can import here and turn into a task or a note. The real ceiling: there is no sign-in and no live sync, whoever holds the file can read it, and revoking or updating a copy after it was sent needs a server."
  };
  Object.keys(PO_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.portal"] = PO_NOTE[lang]; });
}

const PO_T = {
  poTitle: ["بوابة العملاء", "Customer portal"],
  poSub: ["اجمع سجلات عميل واحد في ملف واحد يفتح على أي متصفح، ويستقبل طلبه مرة تانية.", "Gather one customer's records into a single file that opens in any browser, and take their request back."],
  poCustomer: ["العميل", "Customer"],
  poNoCustomers: ["مفيش عملاء لسه. أضف عميل من شاشة العملاء الأول.", "No customers yet. Add one from the customers screen first."],
  poSections: ["اللي يدخل في الملف", "What goes into the file"],
  poSec_projects: ["المشروعات", "Projects"],
  poSec_invoices: ["الفواتير", "Invoices"],
  poSec_quotes: ["العروض", "Quotes"],
  poSec_contracts: ["العقود", "Contracts"],
  poSec_documents: ["المستندات", "Documents"],
  poSec_stages: ["مراحل الخدمة", "Service stages"],
  poExpires: ["صالح حتى (اختياري)", "Valid until (optional)"],
  poNote: ["ملاحظة على الغلاف (اختياري)", "A note on the cover (optional)"],
  poPreview: ["الملف هيتكوّن من", "The file will carry"],
  poTotals: ["إجمالي الفواتير {inv} — مدفوع {paid} — مستحق {due}", "Invoiced {inv} — paid {paid} — outstanding {due}"],
  poNoRecords: ["العميل ده مفيش له سجلات في الأقسام المختارة، فمفيش ملف يتعمل.", "This customer has no records in the chosen sections, so there is no file to make."],
  poBuild: ["نزّل ملف البوابة", "Download the portal file"],
  poBuilt: ["اتنزّل الملف: ابعته للعميل زي أي مستند.", "The file downloaded: send it to the customer like any document."],
  poImportTitle: ["استيراد طلب العميل", "Import the customer's request"],
  poImportHint: ["العميل بيبعت ملف JSON من داخل البوابة. الصقه هنا أو اختار الملف.", "The customer sends a JSON file from inside the portal. Paste it here or choose the file."],
  poPaste: ["الصق محتوى ملف الطلب هنا", "Paste the request file here"],
  poRead: ["اقرا الطلب", "Read the request"],
  poBadReply: ["ده مش ملف طلب من بوابة نيكسورا.", "That is not a request file from a NEXORA portal."],
  poReplyFrom: ["من {who} — {at}", "From {who} — {at}"],
  poAsTask: ["حوّلها مهمة", "Make it a task"],
  poAsNote: ["سجّلها كملاحظة", "Save it as a note"],
  poDone: ["اتعملت", "Done"],
  poRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  poCeiling: ["مفيش تسجيل دخول ولا مزامنة حية: اللي معاه الملف يقدر يقراه، وإلغاء نسخة اتبعتت أو تحديثها بعد الإرسال محتاج سيرفر.", "No sign-in and no live sync: whoever holds the file can read it, and revoking or updating a copy after it is sent needs a server."],
  poChecked: ["الملف سليم وبصمته مطابقة.", "The file is intact and its fingerprint matches."]
};

const PO_SECTIONS = ["projects", "invoices", "quotes", "contracts", "documents", "stages"];
const PO_STATE = { customerId: "", include: {}, expires: "", note: "", reply: null, checked: "" };
PO_SECTIONS.forEach(function (k) { PO_STATE.include[k] = true; });

function poL(k, vars) {
  const v = PO_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function poNum(n) { return (Math.round(Number(n || 0) * 10) / 10).toLocaleString("en-US"); }
function poCustomers() { return Array.isArray(DB.data.customers) ? DB.data.customers : []; }
function poCustomerName(c) { return (APP.lang === "en" && c.nameEn) ? c.nameEn : (c.name || c.company || c.id); }
function poCurrentId() {
  const list = poCustomers();
  if (!list.length) return "";
  if (PO_STATE.customerId && list.some(function (c) { return String(c.id) === String(PO_STATE.customerId); })) return PO_STATE.customerId;
  return String(list[0].id);
}
function poBuildNow() {
  const id = poCurrentId();
  if (!id) return { ok: false, reason: "no_customer" };
  const include = PO_SECTIONS.filter(function (k) { return PO_STATE.include[k]; });
  return PORTALX.build(id, DB.data, {
    include: include,
    expires: PO_STATE.expires,
    note: PO_STATE.note,
    company: (DB.data.company && (DB.data.company.name || DB.data.company)) || (typeof companyName === "function" ? companyName() : "NEXORA")
  });
}

function poCounts(portal) {
  const s = portal.sections || {};
  return PO_SECTIONS.filter(function (k) { return s[k] && s[k].length; }).map(function (k) {
    return '<span class="badge b-muted" style="margin-inline-end:6px">' + esc(poL("poSec_" + k)) + ": " + s[k].length + "</span>";
  }).join("");
}

function poPreview(built) {
  if (!built.ok) {
    return '<div class="modnote modnote-server">' + icon("info", 14) + "<b>" + esc(poL("poNoRecords")) + "</b></div>";
  }
  const t = built.portal.totals;
  const totals = t.invoices
    ? '<div class="small muted" style="margin-top:8px">' + esc(poL("poTotals", { inv: poNum(t.invoiced), paid: poNum(t.paid), due: poNum(t.outstanding) })) + "</div>"
    : "";
  return '<div class="card-sub" style="margin-top:10px">' + esc(poL("poPreview")) + "</div>" +
    '<div style="margin-top:8px;flex-wrap:wrap">' + poCounts(built.portal) + "</div>" + totals +
    '<div class="small muted" style="margin-top:8px">' + esc(PORTALX.VERSION) + " · " + esc(built.portal.checksum) + "</div>";
}

function viewPortal() {
  const head = '<div class="page-head"><div><h1>' + esc(poL("poTitle")) + '</h1><p class="sub">' + esc(poL("poSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(L("ملف يفتح بدون إنترنت", "A file that opens offline"), "b-cyan") + "</div></div>";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(poL("poCeiling")) + "</span></div>";
  const list = poCustomers();
  if (!list.length) {
    return head + '<div class="modnote modnote-server">' + icon("info", 14) + "<b>" + esc(poL("poNoCustomers")) + "</b></div>" + ceiling;
  }
  const id = poCurrentId();
  const options = list.map(function (c) {
    return '<option value="' + esc(String(c.id)) + '"' + (String(c.id) === id ? " selected" : "") + ">" + esc(poCustomerName(c)) + "</option>";
  }).join("");
  const boxes = PO_SECTIONS.map(function (k) {
    return '<label class="row" style="gap:8px;align-items:center;margin-inline-end:14px"><input type="checkbox" data-po="sec" data-k="' + k + '"' + (PO_STATE.include[k] ? " checked" : "") + "> <span>" + esc(poL("poSec_" + k)) + "</span></label>";
  }).join("");
  const built = poBuildNow();
  const reply = PO_STATE.reply;
  const replyCard = reply
    ? '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(reply.subject || poL("poImportTitle")) + "</div>" +
      '<div class="small muted" style="margin-top:4px">' + esc(poL("poReplyFrom", { who: reply.from || "—", at: reply.at || "—" })) + "</div>" +
      '<div style="margin-top:10px;white-space:pre-wrap">' + esc(reply.body || "") + "</div>" +
      '<div class="row" style="gap:8px;margin-top:12px"><button class="btn btn-primary btn-sm" data-act="po-task">' + esc(poL("poAsTask")) + "</button>" +
      '<button class="btn btn-ghost btn-sm" data-act="po-note">' + esc(poL("poAsNote")) + "</button></div></section>"
    : "";
  const checkLine = PO_STATE.checked ? '<div class="small muted" style="margin-top:8px">' + esc(PO_STATE.checked) + "</div>" : "";
  return head +
    '<section class="card" style="margin-top:14px">' +
    '<div class="grid g2" style="gap:12px">' +
    '<label class="field"><span class="small muted">' + esc(poL("poCustomer")) + '</span><select class="input" data-po="customer">' + options + "</select></label>" +
    '<label class="field"><span class="small muted">' + esc(poL("poExpires")) + '</span><input class="input" type="date" data-po="expires" value="' + esc(PO_STATE.expires) + '"></label>' +
    "</div>" +
    '<label class="field" style="margin-top:10px"><span class="small muted">' + esc(poL("poNote")) + '</span><input class="input" type="text" data-po="note" value="' + esc(PO_STATE.note) + '"></label>' +
    '<div class="card-sub" style="margin-top:12px">' + esc(poL("poSections")) + "</div>" +
    '<div class="row" style="gap:10px;flex-wrap:wrap;margin-top:8px">' + boxes + "</div>" +
    '<div style="margin-top:14px">' + poPreview(built) + "</div>" +
    '<div class="row" style="gap:8px;margin-top:14px"><button class="btn btn-primary" data-act="po-build"' + (built.ok ? "" : " disabled") + ">" + esc(poL("poBuild")) + "</button></div>" +
    "</section>" +
    '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(poL("poImportTitle")) + "</div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(poL("poImportHint")) + "</div>" +
    '<textarea class="input" id="po_reply" rows="3" style="margin-top:10px" placeholder="' + esc(poL("poPaste")) + '"></textarea>' +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-ghost btn-sm" data-act="po-read">' + esc(poL("poRead")) + "</button></div>" +
    checkLine + "</section>" + replyCard + ceiling;
}

/* the choices stay in PO_STATE so a re-render does not lose them */
document.addEventListener("change", function (e) {
  const el = e.target;
  if (!el || !el.dataset || !el.dataset.po) return;
  if (el.dataset.po === "customer") PO_STATE.customerId = el.value;
  else if (el.dataset.po === "sec") PO_STATE.include[el.dataset.k] = !!el.checked;
  else if (el.dataset.po === "expires") PO_STATE.expires = el.value;
  else if (el.dataset.po === "note") PO_STATE.note = el.value;
  else return;
  renderPage();
});

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act);
  if (act !== "po-build" && act !== "po-read" && act !== "po-task" && act !== "po-note") return;
  e.preventDefault();
  if (act === "po-build") {
    const built = poBuildNow();
    if (!built.ok) { toast(poL("poNoRecords"), "err"); return; }
    const html = PORTALX.renderHtml(built.portal);
    const name = "portal-" + (built.portal.customer.id || "customer") + "-" + built.portal.created + ".html";
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast(poL("poBuilt"), "ok");
    return;
  }
  if (act === "po-read") {
    const box = document.getElementById("po_reply");
    const parsed = PORTALX.parseReply(box ? box.value : "");
    if (!parsed.ok) { PO_STATE.reply = null; PO_STATE.checked = ""; toast(poL("poBadReply"), "err"); renderPage(); return; }
    PO_STATE.reply = parsed.reply;
    PO_STATE.checked = "";
    renderPage();
    return;
  }
  if (!PO_STATE.reply) return;
  const r = PO_STATE.reply;
  if (act === "po-task") {
    const rec = Store.add("tasks", { id: uid("tsk"), title: (r.subject || poL("poImportTitle")).slice(0, 160), due: r.at || "", status: "todo", priority: "high", desc: (r.body || "").slice(0, 600) });
    if (!rec) { toast(poL("poRefused"), "err"); return; }
    toast(poL("poDone"), "ok");
    PO_STATE.reply = null;
    renderPage();
    return;
  }
  if (act === "po-note") {
    const rec = Store.add("notes", { id: uid("nte"), title: (r.subject || poL("poImportTitle")).slice(0, 120), body: (r.body || "") + "\n\n" + (r.from || "") + " — " + (r.at || ""), tags: "portal" });
    if (!rec) { toast(poL("poRefused"), "err"); return; }
    toast(poL("poDone"), "ok");
    PO_STATE.reply = null;
    renderPage();
  }
});
