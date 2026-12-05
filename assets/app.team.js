/* ---- teamx.js ---- */
/* ==========================================================================
   NEXORA team and roles logic (own bundle, assets/app.team.js).
   Pure functions over a list of members and the role table. No screen code.
   A member here is a label on this device: a name and a role. It cannot sign in.
   ========================================================================== */
var TEAM_ROLES = ["owner", "admin", "member", "viewer"];
var TEAM_ACTIONS = ["read", "write", "delete", "manage_users", "manage_settings", "export", "import", "reset"];

function teamRoleCan(roles, role, action) {
  var r = roles && roles[role];
  return !!r && r.can.indexOf(action) !== -1;
}
/* roles x actions table: [{role, cells:[{action, yes}]}] */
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
/* counts per role among active members */
function teamCounts(list) {
  var c = { owner: 0, admin: 0, member: 0, viewer: 0, inactive: 0 };
  list.forEach(function (m) { if (m.active === false) c.inactive++; else if (c[m.role] !== undefined) c[m.role]++; });
  return c;
}

/* ---- app13.js ---- */
/* ==========================================================================
   NEXORA team and roles screen (own bundle, assets/app.team.js).
   Members are labels kept on this device. The role this browser acts as is
   enforced by the store for the core records. Logic: teamx.js.
   ========================================================================== */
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
    '<p class="small"><b>' + esc(L("لسه مش متراجع:", "Not checked yet:")) + "</b> " + esc(L("أي شاشة تانية بتحفظ بطريقتها (الحضور والإجازات، قواعد الأتمتة، سجل المخاطر، سيناريوهات التوأم، وغيرها). اعتبرها مفتوحة. وضع القصة ليه أدوار خاصة بكل قصة. بيانات الحياة الشخصية مش جزء من صلاحيات الشركة.", "any other screen that saves in its own way (attendance and leave, automation rules, risk register, twin scenarios, and more). Treat them as open. Story Mode has its own roles per story. Personal life data is outside company roles.")) + "</p>" +
    '<p class="small muted">' + esc(L("ده مش أمان: مفيش تسجيل دخول، فأي حد على المتصفح ده يقدر يرجّع الدور من فوق. الأمان الحقيقي محتاج سيرفر.", "This is not security: there is no login, so anyone on this browser can switch the role back above. Real security needs a server.")) + "</p>";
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
    '<div style="margin-top:16px">' + card(L("إيه اللي بيتطبق فعلاً", "What is actually enforced"), "", enforced) + "</div>";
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
