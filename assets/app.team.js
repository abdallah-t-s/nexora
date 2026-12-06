/* ---- teamx.js ---- */
var TEAM_ROLES = ["owner", "admin", "member", "viewer"];
var TEAM_ACTIONS = ["read", "write", "delete", "manage_users", "manage_settings", "export", "import", "reset"];

function teamRoleCan(roles, role, action) {
  var r = roles && roles[role];
  return !!r && r.can.indexOf(action) !== -1;
}
function teamMatrix(roles) {
  return TEAM_ROLES.filter(function (k) { return roles[k]; }).map(function (k) {
    return { role: k, cells: TEAM_ACTIONS.map(function (a) { return { action: a, yes: teamRoleCan(roles, k, a) }; }) };
  });
}
function teamOwners(list) { return list.filter(function (m) { return m.role === "owner" && m.active !== false; }); }
function teamId() { return "mem_" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }

function teamAdd(list, input) {
  var name = String((input && input.name) || "").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, reason: "name" };
  if (name.length > 60) return { ok: false, reason: "long" };
  var role = TEAM_ROLES.indexOf(input.role) > -1 ? input.role : "member";
  var key = name.toLowerCase();
  if (list.some(function (m) { return String(m.name).toLowerCase() === key; })) return { ok: false, reason: "duplicate" };
  var note = String((input && input.note) || "").trim().slice(0, 120);
  var m = { id: teamId(), name: name, role: role, note: note, active: true, added: new Date().toISOString() };
  list.unshift(m);
  return { ok: true, member: m };
}
function teamFind(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

function teamSetRole(list, id, role) {
  var m = teamFind(list, id);
  if (!m) return { ok: false, reason: "missing" };
  if (TEAM_ROLES.indexOf(role) === -1) return { ok: false, reason: "role" };
  if (m.role === "owner" && role !== "owner" && m.active !== false && teamOwners(list).length < 2) return { ok: false, reason: "last_owner" };
  m.role = role;
  return { ok: true, member: m };
}
function teamSetActive(list, id, active) {
  var m = teamFind(list, id);
  if (!m) return { ok: false, reason: "missing" };
  if (!active && m.role === "owner" && m.active !== false && teamOwners(list).length < 2) return { ok: false, reason: "last_owner" };
  m.active = !!active;
  return { ok: true, member: m };
}
function teamRemove(list, id) {
  var i = list.findIndex(function (m) { return m.id === id; });
  if (i < 0) return { ok: false, reason: "missing" };
  var m = list[i];
  if (m.role === "owner" && m.active !== false && teamOwners(list).length < 2) return { ok: false, reason: "last_owner" };
  list.splice(i, 1);
  return { ok: true };
}
function teamCounts(list) {
  var c = { owner: 0, admin: 0, member: 0, viewer: 0, inactive: 0 };
  list.forEach(function (m) { if (m.active === false) c.inactive++; else if (c[m.role] !== undefined) c[m.role]++; });
  return c;
}

const TMGOV = {
  rows(log, limit) {
    const list = Array.isArray(log) ? log : [];
    return list.slice(-(limit || 30)).reverse().map((e) => ({
      at: String((e && e.at) || ""), coll: String((e && e.coll) || ""),
      act: String((e && e.act) || ""), id: String((e && e.id) || ""), f: String((e && e.f) || "")
    }));
  },
  when(iso) {
    const d = new Date(String(iso || ""));
    if (isNaN(d.getTime())) return String(iso || "");
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  },
  summary(log) {
    const out = { created: 0, updated: 0, removed: 0, total: 0, colls: {}, busiest: "", busiestN: 0 };
    (Array.isArray(log) ? log : []).forEach((e) => {
      if (!e || !e.coll) return;
      out.total++;
      if (out[e.act] !== undefined) out[e.act]++;
      out.colls[e.coll] = (out.colls[e.coll] || 0) + 1;
    });
    Object.keys(out.colls).forEach((k) => { if (out.colls[k] > out.busiestN) { out.busiest = k; out.busiestN = out.colls[k]; } });
    return out;
  }
};

if (typeof module !== "undefined" && module.exports) module.exports = { TMGOV: TMGOV };

/* ---- app13.js ---- */
function tmMembers() { DB.data.members = Array.isArray(DB.data.members) ? DB.data.members : []; return DB.data.members; }
function tmRoleName(k) { const r = Tenancy.roles[k]; return r ? r[APP.lang] || r.en : k; }
function tmActionName(a) {
  const m = { read: ["قراءة", "Read"], write: ["كتابة", "Write"], delete: ["حذف", "Delete"], manage_users: ["إدارة الأعضاء", "Manage members"], manage_settings: ["إدارة الإعدادات", "Manage settings"], export: ["تصدير", "Export"], import: ["استيراد", "Import"], reset: ["إعادة ضبط", "Reset"] };
  return m[a] ? L(m[a][0], m[a][1]) : a;
}
function tmReason(r) {
  const m = { name: ["الاسم مطلوب", "A name is required"], long: ["الاسم طويل (60 حرف بحد أقصى)", "Name is too long (60 characters at most)"], duplicate: ["الاسم ده موجود", "That name already exists"], last_owner: ["لازم يفضل مالك واحد على الأقل", "At least one active owner must remain"], missing: ["العضو مش موجود", "Member not found"], role: ["دور مش معروف", "Unknown role"] };
  return m[r] ? L(m[r][0], m[r][1]) : r;
}
function tmOpt(v, label, cur) { return '<option value="' + esc(v) + '"' + (v === cur ? " selected" : "") + ">" + esc(label) + "</option>"; }
function tmRoleSelect(id, cur, attrs) {
  return '<select class="input" ' + (attrs || "") + ' id="' + id + '" aria-label="' + esc(L("الدور", "Role")) + '" style="max-width:150px">' + TEAM_ROLES.map((k) => tmOpt(k, tmRoleName(k), cur)).join("") + "</select>";
}
function viewTeam() {
  const list = tmMembers(), me = Tenancy.role(), canUsers = Tenancy.can("manage_users"), cnt = teamCounts(list);
  const chips = TEAM_ROLES.map((k) => '<button class="chip' + (k === me ? " is-active" : "") + '" data-act="team-act" data-role="' + k + '">' + esc(tmRoleName(k)) + "</button>").join("");
  const rows = list.length ? list.map((m) => '<tr' + (m.active === false ? ' style="opacity:.55"' : "") + "><td><b>" + esc(m.name) + "</b>" + (m.note ? '<div class="small muted">' + esc(m.note) + "</div>" : "") + "</td><td>" +
    (canUsers ? tmRoleSelect("tmr_" + m.id, m.role, 'data-tm-role="' + esc(m.id) + '"') : esc(tmRoleName(m.role))) + "</td><td>" + esc(m.active === false ? L("موقوف", "Inactive") : L("نشط", "Active")) + "</td><td>" +
    (canUsers ? '<button class="btn btn-ghost btn-sm" data-act="team-toggle" data-id="' + esc(m.id) + '">' + esc(m.active === false ? L("فعّل", "Activate") : L("أوقف", "Deactivate")) + '</button> <button class="btn btn-danger btn-sm" data-act="team-del" data-id="' + esc(m.id) + '">' + esc(L("حذف", "Remove")) + "</button>" : "") + "</td></tr>").join("")
    : '<tr><td colspan="4" class="muted">' + esc(L("مفيش أعضاء مسجلين لسه.", "No members recorded yet.")) + "</td></tr>";
  const addForm = canUsers ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:14px"><input id="tm_name" class="input" style="max-width:200px" placeholder="' + esc(L("اسم العضو", "Member name")) + '" aria-label="' + esc(L("اسم العضو", "Member name")) + '">' + tmRoleSelect("tm_role", "member") + '<input id="tm_note" class="input" style="max-width:220px" placeholder="' + esc(L("ملاحظة (اختياري)", "Note (optional)")) + '" aria-label="' + esc(L("ملاحظة", "Note")) + '"><button class="btn btn-primary" data-act="team-add">' + esc(L("إضافة عضو", "Add member")) + "</button></div>"
    : '<p class="small muted" style="margin-bottom:12px">' + esc(L("الدور الحالي مش مسموحله يدير الأعضاء. غيّره من فوق.", "The current role cannot manage members. Change it above.")) + "</p>";
  const matrix = '<div class="table-wrap"><table class="tbl matrix"><thead><tr><th></th>' + TEAM_ACTIONS.map((a) => "<th>" + esc(tmActionName(a)) + "</th>").join("") + "</tr></thead><tbody>" +
    teamMatrix(Tenancy.roles).map((r) => "<tr" + (r.role === me ? ' style="font-weight:700"' : "") + "><th style=\"text-align:start\">" + esc(tmRoleName(r.role)) + "</th>" + r.cells.map((c) => '<td class="num" aria-label="' + esc(tmActionName(c.action) + ": " + (c.yes ? L("مسموح", "allowed") : L("ممنوع", "not allowed"))) + '">' + (c.yes ? "✓" : "–") + "</td>").join("") + "</tr>").join("") + "</tbody></table></div>";
  const enforced = '<p class="small"><b>' + esc(L("بيتمنع فعلاً (متجرب بتستات):", "Blocked for real (covered by tests):")) + "</b> " + esc(L("إضافة وتعديل وحذف السجلات من النماذج (عملاء، فرص، مشروعات، مهام، فواتير، مصروفات، موظفين، مخزون)، تعليم فاتورة كمدفوعة، نقل مرحلة الفرصة، تغيير حالة المهمة، إعادة ضبط البيانات، استيراد واستعادة النسخ.", "adding, editing and deleting records from forms (customers, leads, projects, tasks, invoices, expenses, employees, inventory), marking an invoice paid, moving a lead stage, changing a task status, resetting data, importing and restoring backups.")) + "</p>" +
    '<p class="small"><b>' + esc(L("وكل كتابة تانية كمان:", "Every other write too:")) + "</b> " + esc(L("أي شاشة بتحفظ بطريقتها بتتقفل عند نفس النقطة: كل كتابة بتنزل للتخزين من مكان واحد، والدور اللي مش مسموحله بترجّع آخر نسخة محفوظة. وضع القصة ليه أدوار خاصة بكل قصة. بيانات الحياة الشخصية مش جزء من صلاحيات الشركة.", "any screen that saves in its own way is stopped at the same point: every write reaches storage through one place, and a role that cannot write gets the last saved document back. Story Mode has its own roles per story. Personal life data is outside company roles.")) + "</p>" +
    '<p class="small muted">' + esc(L("ده مش أمان: مفيش تسجيل دخول، فأي حد على المتصفح ده يقدر يرجّع الدور من فوق. الأمان الحقيقي محتاج سيرفر.", "This is not security: there is no login, so anyone on this browser can switch the role back above. Real security needs a server.")) + "</p>";
  const govLog = (DB.data && DB.data.evlog) || [];
  const govSum = TMGOV.summary(govLog);
  const govRows = TMGOV.rows(govLog, 30);
  const govTable = govRows.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("الوقت", "Time")) + "</th><th>" + esc(L("السجل", "Collection")) + "</th><th>" + esc(L("العملية", "Action")) + "</th><th>" + esc(L("الحقول", "Fields")) + "</th></tr></thead><tbody>" +
    govRows.map((r) => "<tr><td>" + esc(TMGOV.when(r.at)) + "</td><td>" + esc(r.coll) + "</td><td>" + esc(r.act) + "</td><td>" + esc(r.f || "—") + "</td></tr>").join("") + "</tbody></table></div>"
    : '<p class="small muted">' + esc(L("مفيش تغييرات مسجلة لسه.", "No changes recorded yet.")) + "</p>";
  const govCard = '<div style="margin-top:16px">' + card(L("الحكامة وسجل التغييرات", "Governance and the change log"),
    L("كل كتابة على أي سجل بتتسجل بتاريخها وباللي اتغير، والسجل ده هو اللي الحكامة بتقرأه.", "Every write to any record is recorded with its time and what changed, and this log is what governance reads."),
    '<div class="row" style="gap:22px;flex-wrap:wrap;margin-bottom:12px">' +
      '<div><div class="small muted">' + esc(L("كل الأحداث", "All events")) + '</div><div class="num" style="font-size:18px">' + esc(String(govSum.total)) + "</div></div>" +
      '<div><div class="small muted">' + esc(L("إنشاء", "Created")) + '</div><div class="num" style="font-size:18px">' + esc(String(govSum.created)) + "</div></div>" +
      '<div><div class="small muted">' + esc(L("تعديل", "Updated")) + '</div><div class="num" style="font-size:18px">' + esc(String(govSum.updated)) + "</div></div>" +
      '<div><div class="small muted">' + esc(L("حذف", "Removed")) + '</div><div class="num" style="font-size:18px">' + esc(String(govSum.removed)) + "</div></div>" +
      '<div><div class="small muted">' + esc(L("أكتر سجل اتلمس", "Busiest collection")) + '</div><div class="small">' + esc(govSum.busiest ? govSum.busiest + " · " + govSum.busiestN : "—") + "</div></div></div>" +
    govTable +
    '<p class="small" style="margin-top:10px"><b>' + esc(L("سياسة المحرك المحلي:", "The local engine's policy:")) + "</b> " + esc(L("مفيش موديل بيتنادى ومفيش بيانات بتطلع من الجهاز: كل تحليل بيتحسب هنا من سجلاتك، والنسخة الاحتياطية بتنزل بإيدك.", "no model is called and no data leaves the device: every analysis is computed here from your records, and the backup only leaves when you download it.")) + "</p>" +
    '<p class="small muted">' + esc(L("اللي مش مبني: سجل برومبتات وتدفق بيانات لموديل (محتاج موديل)، وسجل تدقيق خارجي مش ممكن التلاعب فيه، وتتبع لكل مستخدم (محتاج حسابات وسيرفر).", "Not built: a prompt and data-flow log for a model (that needs a model), a tamper-evident external audit trail, and per-user tracking (that needs accounts and a server).")) + "</p>") + "</div>";
  return '<div class="page-head"><div><h1>' + esc(L("الفريق والصلاحيات", "Team & roles")) + '</h1><p class="sub">' + esc(L("مين على الجهاز ده وإيه المسموح لكل دور.", "Who is on this device and what each role may do.")) + "</p></div></div>" +
    '<div class="grid g4">' +
      kpi(L("أعضاء نشطين", "Active members"), String(cnt.owner + cnt.admin + cnt.member + cnt.viewer), cnt.inactive ? cnt.inactive + " " + L("موقوف", "inactive") : L("كلهم نشطين", "All active")) +
      kpi(L("ملّاك", "Owners"), String(cnt.owner), L("لازم واحد على الأقل", "At least one required")) +
      kpi(L("الدور الحالي", "Acting as"), tmRoleName(me), L("على المتصفح ده", "In this browser")) +
      kpi(L("الشركة", "Company"), esc(Tenancy.company.name), "\u200E" + esc(Tenancy.company.id) + "\u200E") +
    "</div>" +
    '<div style="margin-top:16px">' + card(L("اشتغل بدور", "Act as a role"), L("معاينة محلية: الدور بيتحفظ على الجهاز ده بس، مش في النسخة الاحتياطية.", "A local preview: saved on this device only, not in the backup."), '<div class="row" style="gap:8px;flex-wrap:wrap">' + chips + "</div>") + "</div>" +
    '<div style="margin-top:16px">' + card(L("الأعضاء", "Members"), L("أسماء وأدوار بس. العضو مش بيسجّل دخول.", "Names and roles only. A member cannot sign in."), addForm + '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("الاسم", "Name")) + "</th><th>" + esc(L("الدور", "Role")) + "</th><th>" + esc(L("الحالة", "Status")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>") + "</div>" +
    '<div style="margin-top:16px">' + card(L("الصلاحيات حسب الدور", "Permissions by role"), "", matrix) + "</div>" +
    '<div style="margin-top:16px">' + card(L("إيه اللي بيتطبق فعلاً", "What is actually enforced"), "", enforced) + "</div>" + govCard;
}
function tmDone(r, okMsg) {
  if (r && r.ok === false) { toast(tmReason(r.reason), "err"); return false; }
  DB.save(); if (okMsg) toast(okMsg); renderPage(); return true;
}
document.addEventListener("click", (e) => {
  const el = e.target.closest ? e.target.closest("[data-act^='team-']") : null; if (!el) return;
  const act = el.dataset.act;
  if (act === "team-act") { Tenancy.setRole(el.dataset.role); toast(L("الدور الحالي: ", "Acting as: ") + tmRoleName(el.dataset.role)); renderPage(); return; }
  if (!DB.allow("manage_users")) return;
  if (act === "team-add") {
    const r = teamAdd(tmMembers(), { name: (document.getElementById("tm_name") || {}).value, role: (document.getElementById("tm_role") || {}).value, note: (document.getElementById("tm_note") || {}).value });
    if (r.ok) Tenancy.stamp(r.member);
    tmDone(r, L("اتضاف العضو", "Member added")); return;
  }
  if (act === "team-toggle") { const m = teamFind(tmMembers(), el.dataset.id); if (m) tmDone(teamSetActive(tmMembers(), m.id, m.active === false), L("اتحفظ", "Saved")); return; }
  if (act === "team-del") { const id = el.dataset.id; confirmDialog(L("حذف العضو", "Remove member"), L("متأكد؟", "Are you sure?"), () => { if (DB.allow("manage_users")) tmDone(teamRemove(tmMembers(), id), L("اتحذف", "Removed")); }); }
});
document.addEventListener("change", (e) => {
  const el = e.target; if (!el || !el.dataset || !el.dataset.tmRole) return;
  if (!DB.allow("manage_users")) { renderPage(); return; }
  tmDone(teamSetRole(tmMembers(), el.dataset.tmRole, el.value), L("اتحفظ", "Saved"));
});

function compCounts(biz) {
  const cols = ["customers", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes"];
  return cols.reduce(function (n, k) { return n + (Array.isArray(biz && biz[k]) ? biz[k].length : 0); }, 0);
}
function compName(c) { return APP.lang === "ar" ? (c.name || c.nameEn) : (c.nameEn || c.name); }
function viewCompanies() {
  const list = DB.companyList(), act = DB.activeCompany();
  const open = list.filter(function (c) { return c.id === act; })[0] || { name: "NEXORA", nameEn: "NEXORA" };
  const can = Tenancy.can("manage_settings"), canDel = Tenancy.can("delete");
  const rows = list.map(function (c) {
    const on = c.id === act;
    return "<tr" + (on ? ' class="is-open"' : "") + "><td><b>" + esc(compName(c)) + "</b>" + (on ? ' <span class="badge b-ok">' + esc(L("مفتوحة", "Open")) + "</span>" : "") +
      '<div class="small muted" dir="ltr">' + esc(c.id) + "</div></td><td class=\"num\">" + (on ? String(compCounts(DB.data)) : "—") + "</td><td>" +
      (on || !can ? "" : '<button class="btn btn-ghost btn-sm" data-act="comp-switch" data-id="' + esc(c.id) + '">' + esc(L("افتح", "Open")) + "</button> ") +
      (canDel && list.length > 1 && !on ? '<button class="btn btn-danger btn-sm" data-act="comp-del" data-id="' + esc(c.id) + '">' + esc(L("حذف", "Delete")) + "</button>" : "") + "</td></tr>";
  }).join("");
  const addForm = can ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
    '<input id="cp_name" class="input" style="max-width:200px" placeholder="' + esc(L("اسم الشركة", "Company name")) + '" aria-label="' + esc(L("اسم الشركة", "Company name")) + '">' +
    '<input id="cp_name_en" class="input" style="max-width:200px" placeholder="' + esc(L("الاسم بالإنجليزي (اختياري)", "English name (optional)")) + '" aria-label="' + esc(L("الاسم بالإنجليزي", "English name")) + '">' +
    '<button class="btn btn-primary" data-act="comp-add">' + esc(L("أضف شركة", "Add a company")) + "</button></div>"
    : '<p class="small muted">' + esc(L("الدور الحالي مش مسموحله يضيف شركة.", "The current role cannot add a company.")) + "</p>";
  const renameForm = can ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:12px">' +
    '<input id="cp_rname" class="input" style="max-width:200px" value="' + esc(open.name || "") + '" aria-label="' + esc(L("اسم الشركة المفتوحة", "Open company name")) + '">' +
    '<input id="cp_rname_en" class="input" style="max-width:200px" value="' + esc(open.nameEn || "") + '" aria-label="' + esc(L("الاسم بالإنجليزي", "English name")) + '">' +
    '<button class="btn btn-ghost" data-act="comp-rename">' + esc(L("احفظ الاسم", "Save the name")) + "</button></div>"
    : "";
  return '<div class="page-head"><div><h1>' + esc(L("الشركات", "Companies")) + '</h1><p class="sub">' + esc(L("أكتر من شركة على الجهاز ده، وكل واحدة بياناتها لوحدها: عملاء ومشروعات ومهام وفواتير ومخزون وملاحظات.", "More than one business on this device, each with its own data: customers, projects, tasks, invoices, inventory and notes.")) + "</p></div></div>" +
    '<div class="grid g4">' +
      kpi(L("الشركات", "Companies"), String(list.length), L("على الجهاز ده", "On this device")) +
      kpi(L("المفتوحة دلوقتي", "Open now"), esc(compName(open)), open.id || "") +
      kpi(L("سجلات المفتوحة", "Rows in the open one"), String(compCounts(DB.data)), L("عملاء ومشروعات ومهام وفواتير وغيرها", "customers, projects, tasks, invoices and more")) +
      kpi(L("في النسخة الاحتياطية", "In the backup"), String(list.length), L("كل الشركات، مش المفتوحة بس", "every company, not only the open one")) +
    "</div>" +
    '<div class="card" style="margin-bottom:14px"><h3 style="margin-bottom:10px">' + esc(L("أضف شركة", "Add a company")) + "</h3>" + addForm +
      '<h3 style="margin:14px 0 10px">' + esc(L("اسم الشركة المفتوحة", "The open company's name")) + "</h3>" + renameForm + "</div>" +
    '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("الشركة", "Company")) + "</th><th>" + esc(L("سجلات", "Rows")) + "</th><th></th></tr></thead><tbody>" +
      (rows || '<tr><td colspan="3" class="muted">' + esc(L("مفيش شركات لسه.", "No companies yet.")) + "</td></tr>") + "</tbody></table></div>" +
    '<p class="small muted" style="margin-top:12px">' + esc(L("تبديل الشركة بيفتح بياناتها لوحدها: اللي بتكتبه في واحدة مش بيظهر في التانية. مساحة الحياة الشخصية مش بتاعة أي شركة، وبتفضل معاك. الحد الحقيقي: الشركات دي على الجهاز ده بس — الدخول بحسابات حقيقية ومشاركة الفريق في نفس الشركة محتاجين سيرفر.", "Switching a company opens its own data: what you write in one does not show in the other. The personal space belongs to no company and stays with you. The real ceiling: these companies live on this device only. Real accounts and a team sharing one company need a server.")) + "</p>";
}
document.addEventListener("click", function (e) {
  const el = e.target.closest ? e.target.closest("[data-act^='comp-']") : null;
  if (!el) return;
  const act = el.dataset.act;
  const val = function (id) { const n = document.getElementById(id); return n ? n.value : ""; };
  if (act === "comp-add") {
    DB.addCompany(val("cp_name"), val("cp_name_en")).then(function (id) {
      if (!id) { toast(L("اكتب اسم الشركة الأول", "Type a company name first"), "err"); return; }
      toast(L("اتضافت. افتحها من الجدول.", "Added. Open it from the table."));
      renderPage();
    });
  } else if (act === "comp-switch") {
    DB.switchCompany(el.dataset.id).then(function (done) {
      if (!done) return;
      toast(L("اتفتحت", "Opened"));
      location.hash = "#/dashboard";
      renderPage();
    });
  } else if (act === "comp-rename") {
    DB.renameCompany(DB.activeCompany(), val("cp_rname"), val("cp_rname_en")).then(function (done) {
      toast(done ? t("common.saved") : L("اكتب اسم صالح", "Type a valid name"), done ? "" : "err");
      renderPage();
    });
  } else if (act === "comp-del") {
    const id = el.dataset.id;
    confirmDialog(L("تحذف الشركة دي؟", "Delete this company?"), L("كل سجلاتها هتتشال من الجهاز ده. اللي يرجّعها نسخة احتياطية عملتها قبل كده.", "All of its records go from this device. Only a backup you made before can bring them back."), function () {
      DB.deleteCompany(id).then(function (r) {
        toast(r && r.ok ? L("اتشالت", "Deleted") : L("مينفعش تحذف آخر شركة", "The last company cannot be deleted"), r && r.ok ? "" : "err");
        renderPage();
      });
    });
  }
});
