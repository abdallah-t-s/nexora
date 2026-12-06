/* The module note travels with this bundle instead of the core dictionary, so the
   first paint never pays for a screen the visitor has not opened. */
if (typeof I18N !== "undefined") {
  const SX_NOTE = {
    ar: "سجل تدقيق لكل عملية حساسة (مين، إمتى، وبأي صلاحية) متسلسل ببصمة بتكشف أي تعديل بعد الكتابة، وطلبات موافقة على العمليات الكبيرة، ومفاتيح تكامل بتتخزن مشفّرة ومقنّعة ومش بتنزل في النسخ الاحتياطية، وسياسة احتفاظ بتنفّذ حذف حقيقي على الجهاز، ورصد لأنماط غير معتادة من السجل. تشفير البيانات على الجهاز جاي من قفل البيانات في الإعدادات. الحد الحقيقي: تسجيل الدخول والجلسات وتتبع كل مستخدم وسجل خارجي مينفعش يتعدل — كل دول محتاجين سيرفر.",
    en: "An audit trail for every sensitive action (who, when, which role), chained so an edit after the fact shows; approval requests for the big ones; integration keys stored sealed, masked and kept out of backups; a retention policy that really deletes on this device; and unusual-pattern flags computed from the trail. At-rest encryption comes from the data lock in Settings. The real ceiling: sign-in, sessions, per-user tracking and a log nobody can rewrite all need a server."
  };
  Object.keys(SX_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.security"] = SX_NOTE[lang]; });
}
/* ==========================================================================
   NEXORA module 11 on screen: the audit trail, approval requests, the local
   key register, retention and the privacy state of this device.

   Loaded as its own bundle (assets/app.security.js): the first paint never
   pays for it. Every rule lives in secx.js or the store; this file only draws
   and dispatches, so the same rules run in the node tests.
   ========================================================================== */
function secState() {
  if (!UI.secTab) UI.secTab = "audit";
  return UI.secTab;
}
function secChain() { return (DB.data && Array.isArray(DB.data.audit)) ? DB.data.audit : []; }
function secPending() { return ((DB.data && DB.data.approvals) || []).filter((a) => a.status === "pending"); }
function secWho() {
  const u = (typeof Tenancy !== "undefined" && Tenancy.user) || {};
  return { who: u.nameEn || u.name || "", role: u.role || "" };
}
function secTabBtn(id, label) {
  return '<button class="btn ' + (secState() === id ? "btn-primary" : "btn-ghost") + ' btn-sm" data-act="sec-tab" data-tab="' + id + '">' + esc(label) + "</button>";
}
function secTime(iso) {
  const s = String(iso || "");
  return s ? s.slice(0, 10) + " " + s.slice(11, 16) : "";
}
/* how many records carry the tenant stamp: the visible half of company isolation */
function secUnstamped() {
  if (typeof Tenancy === "undefined" || !DB.data) return 0;
  let n = 0;
  Tenancy.collections.forEach(function (c) {
    (DB.data[c] || []).forEach(function (r) { if (r && !r.company_id) n++; });
  });
  return n;
}

/* ------------------------------- the audit tab ---------------------------- */
function secAuditTab() {
  const chain = secChain();
  const s = SECX.summary(chain);
  const kinds = SECX.kinds(chain);
  const rows = SECX.filter(chain, { q: UI.secQ || "", act: UI.secKind || "", limit: 80 });
  const chips = '<button class="btn btn-sm ' + (!UI.secKind ? "btn-primary" : "btn-ghost") + '" data-act="sec-kind" data-k="">' +
    esc(L("الكل", "All")) + " " + s.total + "</button>" + kinds.slice(0, 8).map(function (k) {
      return '<button class="btn btn-sm ' + (UI.secKind === k.act ? "btn-primary" : "btn-ghost") + '" data-act="sec-kind" data-k="' + esc(k.act) + '">' +
        esc(k.act) + " " + k.count + "</button>";
    }).join("");
  const head = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">' +
    '<input class="input search-input" id="secQ" placeholder="' + esc(L("دوّر في السجل: حد، عملية، سجل", "Search the trail: person, action, collection")) + '" value="' + esc(UI.secQ || "") + '">' +
    '<button class="btn btn-ghost btn-sm" data-act="sec-verify">' + esc(L("تحقق من السلسلة", "Check the chain")) + "</button>" +
    '<button class="btn btn-ghost btn-sm" data-act="sec-export">' + esc(L("نزّل السجل", "Download the trail")) + "</button></div>" +
    '<div id="secVerify" class="small" style="margin-top:8px"></div>' +
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px">' + chips + "</div>";
  const body = rows.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("الوقت", "Time")) + "</th><th>" + esc(L("مين", "Who")) + "</th><th>" + esc(L("الصلاحية", "Role")) + "</th><th>" + esc(L("العملية", "Action")) + "</th><th>" + esc(L("على إيه", "Target")) + "</th><th>" + esc(L("البصمة", "Line")) + "</th></tr></thead><tbody>" +
    rows.map(function (e) {
      return "<tr><td class=\"small\">" + esc(secTime(e.at)) + "</td><td>" + esc(e.who || "-") + '</td><td><span class="badge b-muted">' + esc(e.role || "-") + "</span></td><td>" + esc(e.act || "") + "</td><td class=\"small\">" + esc((e.coll || "") + (e.id ? " · " + e.id : "") + (e.f ? " · " + e.f : "")) + '</td><td class="small muted">' + esc(String(e.h || "").slice(0, 8)) + "</td></tr>";
    }).join("") + "</tbody></table></div>"
    : emptyState(L("السجل فاضي", "The trail is empty"), L("أول عملية حساسة هتتسجل هنا: إضافة أو تعديل أو حذف، تغيير صلاحية، تشغيل القفل، استيراد أو استعادة.", "The first sensitive action lands here: a record added, changed or deleted, a role change, the lock, an import or a restore."), "shield");
  return head + body;
}

/* ----------------------------- the approvals tab -------------------------- */
const SEC_APPR_KINDS = [
  { id: "delete", ar: "حذف مجموعة سجلات", en: "Delete a set of records" },
  { id: "import", ar: "استيراد ملف بيانات", en: "Import a data file" },
  { id: "role", ar: "تغيير صلاحية عضو", en: "Change a member's role" },
  { id: "export", ar: "تصدير كل البيانات", en: "Export all the data" }
];
function secApprName(id) {
  const k = SEC_APPR_KINDS.filter(function (x) { return x.id === id; })[0];
  return k ? L(k.ar, k.en) : id;
}
function secApprovalsTab() {
  const list = (DB.data && DB.data.approvals) || [];
  const canDecide = typeof Tenancy !== "undefined" && Tenancy.can("write") && ["owner", "admin"].indexOf(Tenancy.role()) > -1;
  const form = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">' +
    '<div class="field" style="min-width:200px"><label for="secApprKind">' + esc(L("نوع العملية", "Kind of action")) + '</label><select class="input" id="secApprKind">' +
    SEC_APPR_KINDS.map(function (k) { return '<option value="' + k.id + '">' + esc(L(k.ar, k.en)) + "</option>"; }).join("") + "</select></div>" +
    '<div class="field" style="flex:1;min-width:200px"><label for="secApprNote">' + esc(L("السبب أو التفاصيل", "Why, or the details")) + '</label><input class="input" id="secApprNote" placeholder="' + esc(L("مثال: حذف فواتير 2023 المدفوعة", "For example: delete the paid 2023 invoices")) + '"></div>' +
    '<button class="btn btn-primary" data-act="sec-appr-new">' + esc(L("اطلب موافقة", "Request approval")) + "</button></div>";
  const pending = list.filter(function (a) { return a.status === "pending"; });
  const decided = list.filter(function (a) { return a.status !== "pending"; }).slice(-8).reverse();
  const row = function (a, open) {
    return "<tr><td>" + esc(secApprName(a.act)) + '</td><td class="small">' + esc(a.note || "") + '</td><td class="small">' + esc(a.who || "-") + " · " + esc(a.role || "-") + '</td><td class="small">' + esc(secTime(a.at)) + "</td><td>" +
      (open ? '<button class="btn btn-sm btn-primary" data-act="sec-appr-ok" data-id="' + esc(a.id) + '">' + esc(L("موافقة", "Approve")) + '</button> <button class="btn btn-sm btn-ghost" data-act="sec-appr-no" data-id="' + esc(a.id) + '">' + esc(L("رفض", "Reject")) + "</button>"
        : '<span class="badge ' + (a.status === "approved" ? "b-ok" : "b-muted") + '">' + esc(a.status === "approved" ? L("اتوافق", "Approved") : L("اترفض", "Rejected")) + "</span>") + "</td></tr>";
  };
  const pendTable = pending.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("العملية", "Action")) + "</th><th>" + esc(L("التفاصيل", "Details")) + "</th><th>" + esc(L("الطالب", "Requested by")) + "</th><th>" + esc(L("الوقت", "Time")) + "</th><th></th></tr></thead><tbody>" +
    pending.map(function (a) { return row(a, true); }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش طلبات مستنية.", "Nothing is waiting for a decision.")) + "</div>";
  const decTable = decided.length ? '<div class="table-wrap" style="margin-top:14px"><table class="tbl"><thead><tr><th>' + esc(L("العملية", "Action")) + "</th><th>" + esc(L("التفاصيل", "Details")) + "</th><th>" + esc(L("الطالب", "Requested by")) + "</th><th>" + esc(L("الوقت", "Time")) + "</th><th>" + esc(L("القرار", "Decision")) + "</th></tr></thead><tbody>" +
    decided.map(function (a) { return row(a, false); }).join("") + "</tbody></table></div>" : "";
  return '<div class="note">' + icon("info", 15) + "<span>" + esc(canDecide
    ? L("الموافقة بتتسجل في سجل التدقيق باسمك وصلاحيتك، زي أي عملية تانية.", "An approval is written to the audit trail with your name and role, like any other action.")
    : L("الدور اللي شغال بيه دلوقتي مش مسموحله يوافق أو يرفض. غيّر الدور من شاشة الفريق.", "The role you are acting as cannot approve or reject. Change it from the team screen.")) + "</span></div>" +
    form + pendTable + decTable;
}

/* ------------------------------- the keys tab ----------------------------- */
function secKeysTab() {
  const keys = (DB.data && DB.data.intKeys) || [];
  const locked = !!DB.lockOn;
  const head = locked
    ? '<div class="note">' + icon("lock", 15) + "<span>" + esc(L("المفاتيح بتتخزن مشفّرة بنفس كلمة سر القفل، وبتظهر مقنّعة. مش بتنزل في أي نسخة احتياطية.", "Keys are stored sealed with the same passphrase as the data lock, shown masked, and never written into a backup.")) + "</span></div>" +
      '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
      '<div class="field" style="min-width:160px"><label for="secKeyName">' + esc(L("الاسم", "Name")) + '</label><input class="input" id="secKeyName" placeholder="' + esc(L("مثال: بوابة الدفع", "For example: payment gateway")) + '"></div>' +
      '<div class="field" style="min-width:140px"><label for="secKeyEnv">' + esc(L("البيئة", "Environment")) + '</label><select class="input" id="secKeyEnv"><option value="test">' + esc(L("تجربة", "Test")) + '</option><option value="live">' + esc(L("تشغيل", "Live")) + "</option></select></div>" +
      '<div class="field" style="flex:1;min-width:200px"><label for="secKeyVal">' + esc(L("المفتاح", "The key")) + '</label><input class="input" id="secKeyVal" type="password" autocomplete="off"></div>' +
      '<button class="btn btn-primary" data-act="sec-key-add">' + esc(L("احفظ المفتاح", "Save the key")) + "</button></div>"
    : '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("المفاتيح مش هتتخزن من غير القفل. شغّل قفل البيانات من الإعدادات الأول، وبعدها ارجع هنا.", "Keys are not stored without the lock. Turn the data lock on in Settings first, then come back here.")) + "</span></div>" +
      '<button class="btn btn-ghost" style="margin-top:10px" data-act="go" data-href="#/settings">' + esc(L("افتح الإعدادات", "Open settings")) + "</button>";
  const table = keys.length ? '<div class="table-wrap" style="margin-top:14px"><table class="tbl"><thead><tr><th>' + esc(L("الاسم", "Name")) + "</th><th>" + esc(L("البيئة", "Environment")) + "</th><th>" + esc(L("المفتاح", "Key")) + "</th><th>" + esc(L("أضيف", "Added")) + "</th><th></th></tr></thead><tbody>" +
    keys.map(function (k) {
      return "<tr><td>" + esc(k.name || "") + '</td><td><span class="badge ' + (k.env === "live" ? "b-warn" : "b-muted") + '">' + esc(k.env === "live" ? L("تشغيل", "Live") : L("تجربة", "Test")) + "</span></td><td><code>" + esc(k.mask || "") + '</code></td><td class="small">' + esc(secTime(k.addedAt)) + " · " + esc(k.addedBy || "") + '</td><td><button class="btn btn-sm btn-ghost" data-act="sec-key-del" data-id="' + esc(k.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش مفاتيح محفوظة.", "No key is stored.")) + "</div>";
  return head + table;
}

/* ----------------------------- the retention tab -------------------------- */
function secRetentionTab() {
  const chain = secChain();
  const days = Number(UI.retDays || 180);
  const recDays = Number(UI.retRecDays || 365);
  const prev = SECX.retention(chain, days);
  const now = Date.now();
  const cut = now - recDays * 86400000;
  const closed = (DB.data.tasks || []).filter(function (t) { return t.done && t.due && Date.parse(t.due) < cut; }).length;
  const form = '<div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end">' +
    '<div class="field" style="max-width:180px"><label for="secRetDays">' + esc(L("احتفظ بسجل التدقيق (يوم)", "Keep the audit trail (days)")) + '</label><input class="input num" id="secRetDays" type="number" min="1" value="' + days + '"></div>' +
    '<div class="field" style="max-width:180px"><label for="secRetRecDays">' + esc(L("احتفظ بالمهام المقفولة (يوم)", "Keep closed tasks (days)")) + '</label><input class="input num" id="secRetRecDays" type="number" min="1" value="' + recDays + '"></div>' +
    '<button class="btn btn-ghost" data-act="sec-ret-preview">' + esc(L("اعرض اللي هيتحذف", "Show what would go")) + "</button>" +
    '<button class="btn btn-danger" data-act="sec-ret-run">' + esc(L("نفّذ الحذف", "Run the purge")) + "</button></div>";
  const preview = UI.retPreview
    ? '<div class="note" style="margin-top:10px">' + icon("info", 15) + "<span>" + esc(L(
      "بالسياسة دي: " + prev.count + " سطر من سجل التدقيق، و" + closed + " مهمة مقفولة هتتحذف. الباقي: " + prev.kept + " سطر.",
      "With this policy: " + prev.count + " audit lines and " + closed + " closed tasks would be deleted. What stays: " + prev.kept + " lines.")) + "</span></div>"
    : "";
  return '<div class="note">' + icon("shield", 15) + "<span>" + esc(L("الاحتفاظ بيتنفّذ على الجهاز ده فعليًا: السطور والمهام الأقدم من الحد بتتشال من التخزين، والعملية نفسها بتتسجل في السجل قبل الحذف.", "Retention really runs on this device: lines and tasks older than the limit are removed from storage, and the purge itself is written to the trail first.")) + "</span></div>" + form + preview;
}

/* ------------------------------ the limits tab ---------------------------- */
function secLimitsTab() {
  const items = [
    [L("عزل بيانات الشركات", "Company data isolation"), L("كل شركة ليها بياناتها لوحدها في المتصفح، ومفيش شاشة بتقرا شركة غير المفتوحة.", "Each company keeps its own dataset here, and no screen reads a company other than the open one."), true],
    [L("التحكم في الوصول والصلاحيات", "Access control and permissions"), L("أربع أدوار بتحدد القراءة والكتابة والتصدير، والكتابة المرفوضة بتترفض في نقطة واحدة.", "Four roles decide read, write and export, and a refused write is stopped in one place."), true],
    [L("تشفير البيانات على الجهاز", "Encryption at rest"), DB.lockOn ? L("شغال: كل البيانات على الجهاز مشفّرة بمفتاح من كلمة سرك.", "On: everything on this device is sealed under a key from your passphrase.") : L("متاح ومتوقف: شغّله من الإعدادات.", "Available and off: turn it on in Settings."), !!DB.lockOn],
    [L("سجل تدقيق للمراجعة", "A reviewable audit trail"), L("كل عملية حساسة بوقتها وباسم اللي عملها وصلاحيته، والسطور متسلسلة.", "Every sensitive action with its time, person and role, chained line by line."), true],
    [L("المصادقة والجلسات", "Authentication and sessions"), L("محتاجة سيرفر: تسجيل دخول وجلسات وخروج تلقائي.", "Needs a server: sign-in, sessions and automatic sign-out."), false],
    [L("سجل خارجي مش ممكن التلاعب فيه", "A tamper-proof external log"), L("محتاج سيرفر بيحتفظ بآخر بصمة؛ على الجهاز حد يقدر يعيد بناء السلسلة.", "Needs a server holding the last hash; on a device the chain can be rebuilt."), false],
    [L("تتبع كل مستخدم", "Per-user tracking"), L("محتاج حسابات وسيرفر.", "Needs accounts and a server."), false],
    [L("رصد الاستخدام غير المعتاد", "Unusual usage"), L("بيتحسب من السجل: حذف كتير، شغل بعد نص الليل، تغيير صلاحية، استيراد.", "Computed from the trail: many deletions, after-midnight work, a role change, an import."), true],
    [L("إدارة مفاتيح التكامل", "Integration keys"), DB.lockOn ? L("شغالة: المفاتيح مشفّرة ومقنّعة ومش بتنزل في النسخ.", "Works: keys are sealed, masked and kept out of backups.") : L("محتاجة القفل يتشغّل الأول.", "Needs the lock on first."), !!DB.lockOn],
    [L("النسخ الاحتياطي والاستعادة", "Backup and restore"), L("في شاشة استمرارية الأعمال: تصدير، فحص الملف، جدول تغييرات، ونسخة أمان.", "On the continuity screen: export, a file check, a change table, a safety copy."), true]
  ];
  return '<div class="grid g2">' + items.map(function (it) {
    return '<div class="card"><div class="row-between"><div class="card-title">' + esc(it[0]) + '</div><span class="badge ' + (it[2] ? "b-ok" : "b-warn") + '">' + esc(it[2] ? L("شغال", "Working") : L("محتاج سيرفر", "Needs a server")) + "</span></div>" +
      '<p class="small" style="margin:8px 0 0;color:var(--text-soft)">' + esc(it[1]) + "</p></div>";
  }).join("") + "</div>";
}

/* ---------------------------------- the page ------------------------------ */
function viewSecurity() {
  const chain = secChain();
  const s = SECX.summary(chain);
  const v = SECX.verify(chain);
  const pending = secPending().length;
  const keys = ((DB.data && DB.data.intKeys) || []).length;
  const unusual = SECX.unusual(chain, new Date().toISOString());
  const unstamped = secUnstamped();
  const head = '<div class="page-head"><div><h1>' + esc(L("الأمان والخصوصية", "Security and privacy")) + "</h1>" +
    '<p class="sub">' + esc(L("كل إجراء حساس بيسيب أثر: مين عمله، إمتى، وبأي صلاحية. البيانات على الجهاز، والقفل بيشفّرها.", "Every sensitive action leaves a trace: who did it, when, and with which role. The data lives on this device, and the lock encrypts it.")) + "</p></div></div>";
  const chips = '<div class="grid g4" style="margin-bottom:14px">' +
    '<div class="card"><div class="card-sub">' + esc(L("سطور السجل", "Trail lines")) + '</div><div class="stat">' + s.total + '</div><div class="small muted">' + esc(s.today + " " + L("النهاردة", "today")) + "</div></div>" +
    '<div class="card"><div class="card-sub">' + esc(L("السلسلة", "The chain")) + '</div><div class="stat" style="font-size:18px">' + esc(v.ok ? L("سليمة", "Intact") : L("مكسورة", "Broken")) + '</div><div class="small muted">' + esc(v.ok ? L("مفيش سطر اتعدّل", "No line was edited") : L("سطر رقم " + (v.index + 1), "Line " + (v.index + 1))) + "</div></div>" +
    '<div class="card"><div class="card-sub">' + esc(L("القفل", "The lock")) + '</div><div class="stat" style="font-size:18px">' + esc(DB.lockOn ? L("شغال", "On") : L("متوقف", "Off")) + '</div><div class="small muted">' + esc(L("تشفير على الجهاز", "Encryption at rest")) + "</div></div>" +
    '<div class="card"><div class="card-sub">' + esc(L("مستني موافقة", "Awaiting approval")) + '</div><div class="stat">' + pending + '</div><div class="small muted">' + esc(keys + " " + L("مفتاح محفوظ", "keys stored")) + "</div></div>" +
    "</div>";
  const flags = unusual.length ? '<div class="note warn" style="margin-bottom:12px">' + icon("alert", 15) + "<span>" + esc(L("لاحظنا: ", "Worth a look: ") + unusual.map(function (u) { return u.detail; }).join(" · ")) + "</span></div>"
    : '<div class="note" style="margin-bottom:12px">' + icon("checkCircle", 15) + "<span>" + esc(L("مفيش نمط غير معتاد في السجل.", "No unusual pattern in the trail.")) + "</span></div>";
  const iso = unstamped ? '<div class="note warn" style="margin-bottom:12px">' + icon("alert", 15) + "<span>" + esc(L(unstamped + " سجل من غير ختم شركة. العزل بيحتاج كل سطر يبقى مختوم.", unstamped + " record(s) carry no company stamp. Isolation needs every row stamped.")) + "</span></div>" : "";
  const tabs = '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">' +
    secTabBtn("audit", L("سجل التدقيق", "Audit trail")) + secTabBtn("approvals", L("الموافقات", "Approvals") + (pending ? " · " + pending : "")) +
    secTabBtn("keys", L("مفاتيح التكامل", "Integration keys")) + secTabBtn("retention", L("سياسة الاحتفاظ", "Retention")) + secTabBtn("limits", L("الحدود", "Limits")) + "</div>";
  const t = secState();
  const body = t === "approvals" ? secApprovalsTab() : t === "keys" ? secKeysTab() : t === "retention" ? secRetentionTab() : t === "limits" ? secLimitsTab() : secAuditTab();
  return head + chips + flags + iso + tabs + '<div class="card">' + body + "</div>";
}

/* ------------------------------- the actions ------------------------------ */
/* bundles share one action hook: each one handles its own names and passes the rest on */
window.nxAct = (function (prev) {
  return function (act, el) {
  const A = String(act || "");
  if (A.indexOf("sec-") !== 0) return prev ? prev(act, el) : false;
  const num = (id, dflt) => { const e = document.getElementById(id); return e && e.value !== "" ? Number(e.value) : dflt; };
  if (A === "sec-tab") { UI.secTab = el.dataset.tab || "audit"; UI.retPreview = false; renderPage(); return true; }
  if (A === "sec-kind") { UI.secKind = el.dataset.k || ""; renderPage(); return true; }
  if (A === "sec-verify") {
    const v = SECX.verify(secChain());
    const box = document.getElementById("secVerify");
    if (box) box.innerHTML = '<span class="badge ' + (v.ok ? "b-ok" : "b-warn") + '">' + esc(v.ok ? L("السلسلة سليمة: " + v.count + " سطر متسلسل", "The chain is intact: " + v.count + " linked lines") : L("سطر رقم " + (v.index + 1) + " مش متسلسل: حد عدّل السجل", "Line " + (v.index + 1) + " does not link: the trail was edited")) + "</span>";
    return true;
  }
  if (A === "sec-export") {
    const blob = new Blob([JSON.stringify({ app: "nexora", kind: "audit", exportedAt: new Date().toISOString(), chain: secChain() }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "nexora-audit-" + todayISO() + ".json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    DB.audit("audit.export", "audit", "", secChain().length + " lines");
    DB.flush();
    toast(t("common.export_done"));
    return true;
  }
  if (A === "sec-appr-new") {
    const kind = (document.getElementById("secApprKind") || {}).value || "delete";
    const note = (document.getElementById("secApprNote") || {}).value || "";
    const w = secWho();
    DB.data.approvals = (DB.data.approvals || []).concat([{ id: "apr_" + Date.now().toString(36), at: new Date().toISOString(), who: w.who, role: w.role, act: kind, note: note, status: "pending" }]);
    DB.audit("approval.request", "approvals", kind, note);
    DB.flush(); renderPage();
    toast(L("الطلب اتسجل ومستني قرار", "The request is logged and waiting for a decision"));
    return true;
  }
  if (A === "sec-appr-ok" || A === "sec-appr-no") {
    if (!DB.allow("write")) return true;
    const ok = A === "sec-appr-ok";
    const id = el.dataset.id;
    const a = (DB.data.approvals || []).filter((x) => x.id === id)[0];
    if (!a || a.status !== "pending") return true;
    const w = secWho();
    a.status = ok ? "approved" : "rejected"; a.decidedAt = new Date().toISOString(); a.decidedBy = w.who;
    DB.audit(ok ? "approval.approved" : "approval.rejected", "approvals", a.act, a.note || "");
    DB.flush(); renderPage();
    toast(ok ? L("اتوافق على الطلب", "Approved") : L("اترفض الطلب", "Rejected"), ok ? "ok" : "err");
    return true;
  }
  if (A === "sec-key-add") {
    if (!DB.lockOn) { toast(L("شغّل القفل الأول عشان المفتاح يتخزن مشفّر", "Turn the lock on first so the key is stored sealed"), "err"); return true; }
    const name = ((document.getElementById("secKeyName") || {}).value || "").trim();
    const env = (document.getElementById("secKeyEnv") || {}).value || "test";
    const val = (document.getElementById("secKeyVal") || {}).value || "";
    if (!name || !val) { toast(L("اكتب الاسم والمفتاح", "Type a name and the key"), "err"); return true; }
    const w = secWho();
    CRYPTOX.seal(DB.pass, val).then(function (box) {
      if (!box) { toast(L("المفتاح ما اتشفرش، مش هيتخزن", "The key was not sealed, so it is not stored"), "err"); return; }
      DB.data.intKeys = (DB.data.intKeys || []).concat([{ id: "key_" + Date.now().toString(36), name: name, env: env, mask: SECX.mask(val), box: box, addedAt: new Date().toISOString(), addedBy: w.who }]);
      DB.audit("key.add", "intKeys", name, env);
      DB.flush(); renderPage();
      toast(L("المفتاح اتخزن مشفّر", "The key is stored sealed"), "ok");
    });
    return true;
  }
  if (A === "sec-key-del") {
    if (!DB.allow("delete")) return true;
    const id = el.dataset.id;
    const k = (DB.data.intKeys || []).filter((x) => x.id === id)[0];
    DB.data.intKeys = (DB.data.intKeys || []).filter((x) => x.id !== id);
    DB.audit("key.remove", "intKeys", k ? k.name : id, "");
    DB.flush(); renderPage();
    toast(L("المفتاح اتشال", "The key was deleted"));
    return true;
  }
  if (A === "sec-ret-preview") { UI.retDays = num("secRetDays", 180); UI.retRecDays = num("secRetRecDays", 365); UI.retPreview = true; renderPage(); return true; }
  if (A === "sec-ret-run") {
    if (!DB.allow("delete")) return true;
    const days = num("secRetDays", 180), recDays = num("secRetRecDays", 365);
    const prev = SECX.retention(secChain(), days);
    const cut = Date.now() - recDays * 86400000;
    const gone = (DB.data.tasks || []).filter(function (t) { return t.done && t.due && Date.parse(t.due) < cut; }).length;
    confirmDialog(L("تنفيذ سياسة الاحتفاظ؟", "Run the retention policy?"), L("هيتحذف " + prev.count + " سطر من السجل و" + gone + " مهمة مقفولة أقدم من " + recDays + " يوم. الحذف نهائي على الجهاز ده.", prev.count + " audit lines and " + gone + " closed tasks older than " + recDays + " days will be deleted. This device deletes them for good."), function () {
      DB.audit("retention.run", "audit", "", prev.count + " lines, " + gone + " tasks");
      DB.data.audit = SECX.applyRetention(DB.data.audit, days, new Date().toISOString());
      DB.data.tasks = (DB.data.tasks || []).filter(function (t) { return !(t.done && t.due && Date.parse(t.due) < cut); });
      DB.flush(); UI.retPreview = false; renderPage();
      toast(L("السياسة اتنفذت", "The policy ran"));
    });
    return true;
  }
  return prev ? prev(act, el) : false;
  };
})(window.nxAct);
