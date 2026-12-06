/* The module note travels with this bundle instead of the core dictionary. */
if (typeof I18N !== "undefined") {
  const CT_NOTE = {
    ar: "سجل عقود حقيقي على الجهاز: الأطراف وتواريخ البداية والنهاية، والالتزامات بمواعيدها، وآخر يوم لإعطاء إشعار التجديد محسوب من مدة الإشعار اللي في العقد نفسه مش رقم ثابت، وإصدارات العقد والموافقات عليه، وبحث عن البنود المهمة بالكلمات. اللي ناقص في السجل بيتقال قبل ما الموعد يوجع: طرف مش مكتوب، تاريخ نهاية مش موجود، تواريخ مقلوبة، أو تجديد تلقائي من غير مدة إشعار. الحد الحقيقي: التوقيع الإلكتروني والطرف التاني والاستشارة القانونية المتخصصة محتاجين سيرفر ومحامي — الأداة دي بتنظّم المعلومات وتتابع المواعيد ومش بديل عن استشارة قانونية.",
    en: "A real contract register on this device: parties and start/end dates, obligations with their dates, the last day to give renewal notice computed from the notice window written in the contract itself rather than a fixed number, the contract's versions and approvals, and a keyword scan for the clauses worth reading. What is missing from the record is named before the date hurts: no party, no end date, dates in the wrong order, or auto-renew with no notice window. The real ceiling: e-signature, the other party's own account and specialist legal advice need a server and a lawyer - this organises information and tracks dates, it is not legal advice."
  };
  Object.keys(CT_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.contracts"] = CT_NOTE[lang]; });
}
/* ==========================================================================
   NEXORA module 9.10 on screen. Every rule lives in clx.js, which the node tests
   run too; this file only draws and dispatches.
   ========================================================================== */
function ctList() { return (DB.data && Array.isArray(DB.data.contracts)) ? DB.data.contracts : []; }
function ctTab() { if (!UI.ctTab) UI.ctTab = "register"; return UI.ctTab; }
function ctTabBtn(id, label) {
  return '<button class="btn ' + (ctTab() === id ? "btn-primary" : "btn-ghost") + ' btn-sm" data-act="ct-tab" data-tab="' + id + '">' + esc(label) + "</button>";
}
function ctStateBadge(st) {
  const map = { active: [L("ساري", "Active"), "b-ok"], expiring: [L("قرب ينتهي", "Expiring"), "b-warn"], expired: [L("منتهي", "Expired"), "b-warn"], archived: [L("مؤرشف", "Archived"), "b-muted"] };
  const v = map[st] || [st, "b-muted"];
  return '<span class="badge ' + v[1] + '">' + esc(v[0]) + "</span>";
}
function ctKindLabel(k) {
  return { expired: L("منتهي ومحتاج قرار", "Expired, needs a decision"), notice: L("آخر يوم إشعار عدّى", "The notice deadline passed"), expiring: L("قرب ينتهي", "Expiring"), "obligation-late": L("التزام متأخر", "Obligation late"), "obligation-soon": L("التزام قريب", "Obligation due soon") }[k] || k;
}
function ctPortfolio() {
  const p = CLX.portfolio(ctList(), Date.now(), 30);
  const cell = (label, value, cls) => '<div class="stat"><div class="stat-label">' + esc(label) + '</div><div class="stat-value ' + (cls || "") + '">' + esc(String(value)) + "</div></div>";
  return '<div class="row" style="gap:10px;flex-wrap:wrap">' +
    cell(L("عقود", "Contracts"), p.total) + cell(L("سارية", "Active"), p.counts.active) +
    cell(L("قرب تنتهي", "Expiring"), p.counts.expiring) + cell(L("منتهية", "Expired"), p.counts.expired) +
    cell(L("محتاجة إجراء", "Need attention"), p.needsAttention) +
    cell(L("القيمة", "Value"), p.value.toLocaleString()) + "</div>";
}
function ctAttention() {
  const rows = CLX.attention(ctList(), Date.now(), 30);
  if (!rows.length) return '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش عقد محتاج إجراء دلوقتي.", "No contract needs a decision right now.")) + "</div>";
  return '<div class="table-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>' + esc(L("العقد", "Contract")) + "</th><th>" + esc(L("الطرف", "Party")) + "</th><th>" + esc(L("الحالة", "State")) + "</th><th>" + esc(L("المطلوب", "What is due")) + "</th><th>" + esc(L("باقي", "Left")) + "</th><th>" + esc(L("إشعار قبل", "Notice by")) + "</th></tr></thead><tbody>" +
    rows.map(function (r) {
      return "<tr><td>" + esc(r.title || r.id) + "</td><td>" + esc(r.party || "-") + "</td><td>" + ctStateBadge(r.state) + '</td><td><span class="badge b-warn">' + esc(ctKindLabel(r.kind)) + '</span></td><td>' + esc(r.daysLeft === null ? "-" : r.daysLeft + L(" يوم", "d")) + '</td><td class="small">' + esc(r.noticeBy || "-") + "</td></tr>";
    }).join("") + "</tbody></table></div>";
}
function ctRegisterTab() {
  const list = ctList();
  const now = Date.now();
  const add = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:12px">' +
    '<div class="field" style="min-width:170px"><label for="ctTitle">' + esc(L("العقد", "Contract")) + '</label><input class="input" id="ctTitle"></div>' +
    '<div class="field" style="min-width:150px"><label for="ctParty">' + esc(L("الطرف", "Party")) + '</label><input class="input" id="ctParty"></div>' +
    '<div class="field" style="width:150px"><label for="ctStart">' + esc(L("البداية", "Start")) + '</label><input class="input" id="ctStart" type="date"></div>' +
    '<div class="field" style="width:150px"><label for="ctEnd">' + esc(L("النهاية", "End")) + '</label><input class="input" id="ctEnd" type="date"></div>' +
    '<div class="field" style="width:120px"><label for="ctNotice">' + esc(L("إشعار (يوم)", "Notice (days)")) + '</label><input class="input" id="ctNotice" type="number" min="0" max="365" value="30"></div>' +
    '<div class="field" style="width:140px"><label for="ctValue">' + esc(L("القيمة", "Value")) + '</label><input class="input" id="ctValue" type="number" min="0"></div>' +
    '<label class="small" style="display:inline-flex;gap:6px;align-items:center"><input type="checkbox" id="ctAuto"> ' + esc(L("تجديد تلقائي", "Auto-renew")) + "</label>" +
    '<button class="btn btn-primary" data-act="ct-add">' + esc(L("ضيف عقد", "Add a contract")) + "</button></div>";
  const table = list.length ? '<div class="table-wrap" style="margin-top:14px"><table class="tbl"><thead><tr><th>' + esc(L("العقد", "Contract")) + "</th><th>" + esc(L("الطرف", "Party")) + "</th><th>" + esc(L("من", "From")) + "</th><th>" + esc(L("إلى", "To")) + "</th><th>" + esc(L("الحالة", "State")) + "</th><th>" + esc(L("ناقص", "Gaps")) + "</th><th>" + esc(L("القيمة", "Value")) + "</th><th></th></tr></thead><tbody>" +
    list.map(function (c) {
      const st = CLX.state(c, now), gaps = CLX.gaps(c);
      return "<tr><td>" + esc(c.title || "") + "</td><td>" + esc(c.party || "-") + '</td><td class="small">' + esc(c.start || "-") + '</td><td class="small">' + esc(c.end || "-") + "</td><td>" + ctStateBadge(st) + "</td><td>" + (gaps.length ? '<span class="badge b-warn">' + esc(gaps.join(", ")) + "</span>" : '<span class="badge b-ok">' + esc(L("كامل", "Complete")) + "</span>") + '</td><td class="small">' + esc(String(Number(c.value || 0).toLocaleString())) + '</td><td class="row" style="gap:6px"><button class="btn btn-sm btn-ghost" data-act="ct-archive" data-id="' + esc(c.id) + '">' + esc(c.archived ? L("رجّعه", "Restore") : L("أرشف", "Archive")) + '</button><button class="btn btn-sm btn-ghost" data-act="ct-del" data-id="' + esc(c.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:12px">' + esc(L("مفيش عقود مسجلة. ضيف عقد بتاريخ نهاية ومدة إشعار، والسجل هيحسب آخر يوم للتجديد.", "No contracts yet. Add one with an end date and a notice window and the register computes the last renewal day.")) + "</div>";
  return ctPortfolio() + ctAttention() + add + table;
}
function ctDetailTab() {
  const list = ctList();
  if (!list.length) return '<div class="small muted">' + esc(L("ضيف عقد الأول.", "Add a contract first.")) + "</div>";
  const id = UI.ctPick || list[0].id;
  const c = list.filter(function (x) { return x.id === id; })[0] || list[0];
  const opts = list.map(function (x) { return '<option value="' + esc(x.id) + '"' + (x.id === c.id ? " selected" : "") + ">" + esc(x.title || x.id) + "</option>"; }).join("");
  const pick = '<div class="row" style="gap:8px;align-items:flex-end"><div class="field" style="min-width:220px"><label for="ctPick">' + esc(L("العقد", "Contract")) + '</label><select class="input" id="ctPick" data-act="ct-pick">' + opts + "</select></div></div>";
  const rn = CLX.renewal(c, Date.now());
  const head = '<div class="note" style="margin-top:10px">' + icon("info", 15) + "<span>" + esc(L("آخر يوم إشعار: " + (rn.noticeBy || "-") + " · مدة الإشعار " + rn.noticeDays + " يوم · " + (rn.autoRenew ? "تجديد تلقائي" : "بدون تجديد تلقائي"), "Last notice day: " + (rn.noticeBy || "-") + " · notice window " + rn.noticeDays + " days · " + (rn.autoRenew ? "auto-renew" : "no auto-renew"))) + "</span></div>";
  const obs = CLX.obligations(c, Date.now(), 30);
  const obsTable = obs.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("الالتزام", "Obligation")) + "</th><th>" + esc(L("الموعد", "Date")) + "</th><th>" + esc(L("المسؤول", "Owner")) + "</th><th>" + esc(L("الحالة", "State")) + "</th><th></th></tr></thead><tbody>" +
    obs.map(function (o) {
      const badge = o.done ? '<span class="badge b-ok">' + esc(L("خلص", "Done")) + "</span>" : o.late ? '<span class="badge b-warn">' + esc(L("متأخر", "Late")) + "</span>" : o.soon ? '<span class="badge b-warn">' + esc(L("قريب", "Due soon")) + "</span>" : '<span class="badge b-muted">' + esc(L("مفتوح", "Open")) + "</span>";
      return "<tr><td>" + esc(o.title) + '</td><td class="small">' + esc(o.due || "-") + "</td><td>" + esc(o.owner || "-") + "</td><td>" + badge + '</td><td class="row" style="gap:6px"><button class="btn btn-sm btn-ghost" data-act="ct-ob-done" data-id="' + esc(c.id) + '" data-ob="' + esc(o.id) + '">' + esc(o.done ? L("رجّعه", "Reopen") : L("خلّص", "Mark done")) + '</button><button class="btn btn-sm btn-ghost" data-act="ct-ob-del" data-id="' + esc(c.id) + '" data-ob="' + esc(o.id) + '">' + esc(L("امسح", "Delete")) + "</button></td></tr>";
    }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("مفيش التزامات مسجلة على العقد ده.", "No obligations recorded on this contract.")) + "</div>";
  const obAdd = '<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<div class="field" style="min-width:180px"><label for="ctObTitle">' + esc(L("التزام", "Obligation")) + '</label><input class="input" id="ctObTitle"></div>' +
    '<div class="field" style="width:160px"><label for="ctObDue">' + esc(L("الموعد", "Date")) + '</label><input class="input" id="ctObDue" type="date"></div>' +
    '<div class="field" style="width:160px"><label for="ctObOwner">' + esc(L("المسؤول", "Owner")) + '</label><input class="input" id="ctObOwner"></div>' +
    '<button class="btn btn-ghost" data-act="ct-ob-add" data-id="' + esc(c.id) + '">' + esc(L("ضيف التزام", "Add obligation")) + "</button></div>";
  const vers = CLX.versions(c);
  const verList = vers.length ? vers.map(function (v) { return '<div class="small" style="margin-top:4px">' + esc(v.label) + " · " + esc(v.at.slice(0, 10)) + " · " + esc(v.by || "-") + (v.current ? ' <span class="badge b-ok">' + esc(L("الساري", "In force")) + "</span>" : "") + "</div>"; }).join("") : '<div class="small muted">' + esc(L("مفيش إصدارات مسجلة.", "No versions recorded.")) + "</div>";
  const apprs = CLX.approvals(c);
  const apprList = apprs.length ? apprs.map(function (a) { return '<div class="small" style="margin-top:4px">' + esc(a.who || "-") + " · " + esc(a.status) + " · " + esc((a.at || "").slice(0, 10)) + (a.status === "pending" ? ' <button class="btn btn-sm btn-ghost" data-act="ct-appr-ok" data-id="' + esc(c.id) + '" data-appr="' + esc(a.id) + '">' + esc(L("وافق", "Approve")) + "</button>" : "") + "</div>"; }).join("") : '<div class="small muted">' + esc(L("مفيش موافقات مطلوبة.", "No approvals requested.")) + "</div>";
  const cl = UI.ctClauses && UI.ctClauses.forId === c.id ? UI.ctClauses.rows : null;
  const clBox = '<div class="field" style="margin-top:10px"><label for="ctBody">' + esc(L("الصق نص العقد واطلع البنود المهمة", "Paste the contract text to pull the clauses worth reading")) + '</label><textarea class="input" id="ctBody" rows="4" style="font-family:monospace">' + esc(UI.ctBody || "") + "</textarea></div>" +
    '<button class="btn btn-ghost" style="margin-top:8px" data-act="ct-scan" data-id="' + esc(c.id) + '">' + esc(L("اطلع البنود", "Scan the clauses")) + "</button>" +
    (cl === null ? "" : cl.length ? '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(L("السطر", "Line")) + "</th><th>" + esc(L("نوعه", "Kinds")) + "</th></tr></thead><tbody>" + cl.map(function (x) { return '<tr><td class="small">' + esc(x.line) + "</td><td>" + x.kinds.map(function (k) { return '<span class="badge b-muted">' + esc(k) + "</span>"; }).join(" ") + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<div class="small muted" style="margin-top:10px">' + esc(L("ملقتش بنود بالكلمات المعروفة. ده مش معناه إن العقد سليم.", "No line matched the known keywords. That does not mean the contract is fine.")) + "</div>");
  return pick + head +
    '<div class="card" style="margin-top:12px"><div class="card-title">' + esc(L("الالتزامات", "Obligations")) + "</div>" + obsTable + obAdd + "</div>" +
    '<div class="card" style="margin-top:12px"><div class="card-title">' + esc(L("الإصدارات والموافقات", "Versions and approvals")) + "</div>" + verList + '<div style="margin-top:10px">' + apprList + "</div>" +
    '<button class="btn btn-sm btn-ghost" style="margin-top:10px" data-act="ct-ver-add" data-id="' + esc(c.id) + '">' + esc(L("سجّل إصدار جديد", "Record a new version")) + "</button></div>" +
    '<div class="card" style="margin-top:12px"><div class="card-title">' + esc(L("البنود", "Clauses")) + "</div>" + clBox + "</div>";
}
function viewContracts() {
  const head = '<div class="page-head"><div><h1>' + esc(L("العقود والقانون", "Contracts and legal")) + '</h1><p class="sub">' + esc(L("سجل العقود والالتزامات والتجديدات — تنظيم ومتابعة مواعيد، مش استشارة قانونية.", "A register of contracts, obligations and renewals - organising and tracking dates, not legal advice.")) + "</p></div></div>";
  const tabs = '<div class="row" style="gap:6px;flex-wrap:wrap">' + ctTabBtn("register", L("السجل", "Register")) + ctTabBtn("detail", L("الالتزامات والبنود", "Obligations and clauses")) + "</div>";
  return head + tabs + '<div class="card" style="margin-top:12px">' + (ctTab() === "detail" ? ctDetailTab() : ctRegisterTab()) + "</div>";
}

/* ------------------------------- the actions ------------------------------ */
window.nxAct = (function (prev) {
  return function (act, el) {
    const A = String(act || "");
    if (A.indexOf("ct-") !== 0) return prev ? prev(act, el) : false;
    const val = (id) => ((document.getElementById(id) || {}).value || "").trim();
    const patch = (id, fn) => { DB.data.contracts = ctList().map(function (c) { return c.id === id ? fn(Object.assign({}, c)) : c; }); };
    if (A === "ct-tab") { UI.ctTab = el.dataset.tab || "register"; UI.ctClauses = null; renderPage(); return true; }
    if (A === "ct-pick") { UI.ctPick = el.value; UI.ctClauses = null; renderPage(); return true; }
    if (A === "ct-add") {
      if (!DB.allow("write")) return true;
      const title = val("ctTitle"), party = val("ctParty");
      if (!title || !party) { toast(L("اكتب اسم العقد والطرف", "Type the contract and the party"), "err"); return true; }
      const rec = { id: uid("ct"), title: title, party: party, start: val("ctStart"), end: val("ctEnd"), noticeDays: Number(val("ctNotice")) || 0, autoRenew: !!(document.getElementById("ctAuto") || {}).checked, value: Number(val("ctValue")) || 0, obligations: [], versions: [{ id: "v1", label: "v1", at: new Date().toISOString(), by: (typeof Tenancy !== "undefined" && Tenancy.user && (Tenancy.user.nameEn || Tenancy.user.name)) || "" }], approvals: [], archived: false, createdAt: new Date().toISOString() };
      DB.data.contracts = ctList().concat([rec]);
      DB.audit("contract.add", "contracts", rec.id, title);
      DB.flush(); renderPage(); toast(L("العقد اتسجل", "The contract is recorded"), "ok"); return true;
    }
    if (A === "ct-archive") { if (!DB.allow("write")) return true; patch(el.dataset.id, function (c) { c.archived = !c.archived; return c; }); DB.flush(); renderPage(); return true; }
    if (A === "ct-del") { if (!DB.allow("delete")) return true; DB.data.contracts = ctList().filter(function (c) { return c.id !== el.dataset.id; }); DB.flush(); renderPage(); return true; }
    if (A === "ct-ob-add") {
      if (!DB.allow("write")) return true;
      const title = val("ctObTitle");
      if (!title) { toast(L("اكتب الالتزام", "Type the obligation"), "err"); return true; }
      patch(el.dataset.id, function (c) { c.obligations = (c.obligations || []).concat([{ id: uid("ob"), title: title, due: val("ctObDue"), owner: val("ctObOwner"), done: false }]); return c; });
      DB.flush(); renderPage(); return true;
    }
    if (A === "ct-ob-done") { if (!DB.allow("write")) return true; patch(el.dataset.id, function (c) { c.obligations = (c.obligations || []).map(function (o) { return o.id === el.dataset.ob ? Object.assign({}, o, { done: !o.done }) : o; }); return c; }); DB.flush(); renderPage(); return true; }
    if (A === "ct-ob-del") { if (!DB.allow("delete")) return true; patch(el.dataset.id, function (c) { c.obligations = (c.obligations || []).filter(function (o) { return o.id !== el.dataset.ob; }); return c; }); DB.flush(); renderPage(); return true; }
    if (A === "ct-ver-add") {
      if (!DB.allow("write")) return true;
      patch(el.dataset.id, function (c) { const n = (c.versions || []).length + 1; c.versions = (c.versions || []).concat([{ id: uid("v" + n), label: "v" + n, at: new Date().toISOString(), by: "" }]); return c; });
      DB.audit("contract.version", "contracts", el.dataset.id, "");
      DB.flush(); renderPage(); return true;
    }
    if (A === "ct-appr-ok") { if (!DB.allow("write")) return true; patch(el.dataset.id, function (c) { c.approvals = (c.approvals || []).map(function (a) { return a.id === el.dataset.appr ? Object.assign({}, a, { status: "approved", at: new Date().toISOString() }) : a; }); return c; }); DB.audit("contract.approved", "contracts", el.dataset.id, ""); DB.flush(); renderPage(); return true; }
    if (A === "ct-scan") {
      const body = ((document.getElementById("ctBody") || {}).value || "");
      UI.ctBody = body;
      UI.ctClauses = { forId: el.dataset.id, rows: CLX.clauses(body) };
      renderPage(); return true;
    }
    return prev ? prev(act, el) : false;
  };
})(window.nxAct);
