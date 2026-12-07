/* ==========================================================================
   Module 9.17 on screen - NEXORA ecosystem & marketplace.
   The catalogue, the manifest check, the review that has to happen before an
   install, the permissions granted one by one, and the records an install
   really adds. The rules live in mkx.js, which the node tests run too.
   ========================================================================== */
if (typeof I18N !== "undefined") {
  const ECO_NOTE = {
    ar: "المنظومة على الجهاز: كتالوج بداية لكل نوع من الإضافات، وبيان بيوصف كل إضافة، ومراجعة قبل أي تثبيت، وصلاحيات بتتقرر واحدة واحدة، وتثبيت بيضيف سجلات حقيقية على شركتك (مهام أو مسار عمل أو إجراء أو ملاحظة) وتقدر تشيله فيرجع الحال زي ما كان. الحد الحقيقي: السوق العام — نشر الإضافات للناس، وكتالوج بعيد، وتشغيل كود من طرف تالت — محتاج سيرفر، ومفيش كود من برّه بيتشغل هنا: البيان بيانات بتتفحص وبتتراجع.",
    en: "The ecosystem on this device: a starter catalogue for every kind of add-on, a manifest that describes each one, a review before anything is installed, permissions decided one by one, and an install that adds real records to your company (tasks, a workflow, a procedure or a note) and can be removed again to leave things as they were. The real ceiling: a public marketplace - publishing add-ons to other people, a remote catalogue, and running third-party code - needs a server, and no code from outside runs here: a manifest is data that gets checked and reviewed."
  };
  Object.keys(ECO_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.eco"] = ECO_NOTE[lang]; });
}

const EC_T = {
  ecTitle: ["المنظومة والسوق", "Ecosystem & marketplace"],
  ecSub: ["إضافات وقوالب ووكلاء وأدوات — بمراجعة وصلاحيات قبل التثبيت، وبتضيف سجلات حقيقية على شركتك.", "Add-ons, templates, agents and tools - reviewed with permissions before install, and they add real records to your company."],
  ecInstalled: ["مثبّت", "Installed"], ecEnabled: ["شغّال", "Enabled"], ecPerms: ["صلاحيات ممنوحة", "Permissions granted"], ecCats: ["أنواع مغطّاة", "Categories covered"],
  ecCatalogue: ["الكتالوج", "The catalogue"], ecCatalogueHint: ["كل إضافة بتقول نوعها وصلاحياتها والمحتوى اللي هيتضاف قبل ما تقرر.", "Every add-on says its kind, its permissions and the content it will add before you decide."],
  ecReview: ["راجع وثبّت", "Review & install"], ecReviewTitle: ["مراجعة قبل التثبيت", "Review before install"],
  ecReviewHint: ["علّم على كل صلاحية بتوافق عليها. الإضافة مش هتشتغل بصلاحية مش موافق عليها.", "Tick every permission you allow. The add-on will not work with a permission you did not allow."],
  ecGrantsAll: ["لازم توافق على كل الصلاحيات عشان التثبيت يكمل.", "Every permission has to be allowed for the install to go through."],
  ecInstallBtn: ["ثبّت", "Install"], ecCancel: ["إلغاء", "Cancel"], ecInstalledOk: ["اتثبّتت وضافت سجلاتها.", "Installed and its records were added."],
  ecToggle: ["شغّل/اقفل", "On/off"], ecRemove: ["شيل", "Remove"], ecRemoveAsk: ["هيتشال المحتوى اللي ضافته. متأكد؟", "The content it added will be removed. Sure?"],
  ecRemoved: ["اتشالت وسجلاتها.", "Removed, along with its records."],
  ecState: ["الحالة", "State"], stAvailable: ["متاحة", "Available"], stInstalled: ["مثبّتة", "Installed"], stEnabled: ["شغّالة", "Enabled"],
  ecPermsL: ["الصلاحيات", "Permissions"], ecProvider: ["الجهة", "Provider"], ecVersion: ["الإصدار", "Version"],
  ecAdds: ["بيضيف", "Adds"], ecAddsNone: ["مفيش سجلات بتتضاف", "Adds no records"],
  ecAdded: ["اللي ضافته", "What it added"], ecAddedNone: ["مفيش سجلات", "No records"],
  ecManifest: ["بيان إضافة من برّه", "An extension manifest from outside"],
  ecManifestHint: ["الصق بيان JSON. بيتفحص هنا وبعدها بيتعرض للمراجعة زي أي إضافة — مفيش كود بيتشغل.", "Paste a JSON manifest. It is checked here and then offered for review like any other add-on - no code runs."],
  ecCheck: ["افحص البيان", "Check the manifest"], ecManifestOk: ["البيان سليم واتضاف للكتالوج للمراجعة.", "The manifest is sound and was added to the catalogue for review."],
  ecManifestBad: ["البيان فيه مشاكل", "The manifest has problems"],
  ecErrId: ["المعرّف لازم حروف صغيرة وأرقام وشرطات (٣ حروف على الأقل).", "The id must be lowercase letters, digits and dashes (at least 3)."],
  ecErrName: ["الاسم مطلوب بلغتين.", "The name is required in both languages."],
  ecErrCategory: ["النوع مش من الأنواع المتاحة.", "The category is not one of the available ones."],
  ecErrVersion: ["الإصدار لازم يكون زي 1.0.0.", "The version must look like 1.0.0."],
  ecErrKind: ["نوع المحتوى غير معروف.", "The kind of content is not known."],
  ecErrPerms: ["لازم صلاحية واحدة على الأقل.", "At least one permission is required."],
  ecErrPermUnknown: ["صلاحية غير معروفة", "Unknown permission"],
  ecErrItems: ["لازم محتوى بيتضاف لو النوع مش none.", "Content is required unless the kind is none."],
  ecExport: ["نزّل المثبّت", "Export what is installed"], ecExported: ["اتنزّل ملف بالمثبّت وصلاحياته.", "A file with the installs and their permissions was downloaded."],
  ecEmpty: ["مفيش إضافات مثبتة لسه. الكتالوج تحت فيه إضافة واحدة على الأقل من كل نوع، وكل واحدة بتقول صلاحياتها قبل التثبيت.", "No add-ons installed yet. The catalogue below has at least one add-on of every kind, and each one states its permissions before install."],
  ecNoRecord: ["مفيش", "None"], ecInstalledList: ["المثبّت عندك", "What you have installed"]
};
function ecL(k) { const p = EC_T[k]; return p ? (APP.lang === "ar" ? p[0] : p[1]) : k; }
function ecPick(o) { return o ? (APP.lang === "ar" ? o.ar : o.en) || o.ar || o.en || "" : ""; }
function ecEsc(s) { return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) { return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]; }); }
function ecData() { const d = DB.data; ["mxExt", "mxReviews", "mxManifests"].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; }); return d; }
function ecStateBadge(id) {
  const s = MKX.stateOf(id, DB.data);
  const cls = s === "enabled" ? "b-ok" : s === "installed" ? "b-warn" : "b-info";
  return '<span class="badge ' + cls + '">' + ecEsc(ecL("st" + s.charAt(0).toUpperCase() + s.slice(1))) + "</span>";
}
function ecPermChips(x) { return (x.perms || []).map(function (p) { return '<span class="badge b-info">' + ecEsc(ecPick(MKX.PERM_LABEL[p] || { ar: p, en: p })) + "</span>"; }).join(" "); }
function ecAddsLine(x) {
  const k = MKX.KIND_LABEL[x.kind] || MKX.KIND_LABEL.none;
  const n = (x.items || []).length;
  if (x.kind === "none" || !n) return ecEsc(ecL("ecAddsNone"));
  return ecEsc(ecPick(k)) + (x.kind === "tasks" ? " · " + n : "");
}
function ecCard(x) {
  const s = MKX.stateOf(x.id, DB.data);
  const rec = MKX.installs(DB.data).filter(function (r) { return r.id === x.id; })[0];
  const acts = s === "available"
    ? '<button class="btn btn-primary btn-sm" data-act="eco-review" data-id="' + ecEsc(x.id) + '">' + ecEsc(ecL("ecReview")) + "</button>"
    : '<button class="btn-quiet btn-sm" data-act="eco-toggle" data-id="' + ecEsc(x.id) + '">' + ecEsc(ecL("ecToggle")) + "</button>" +
      '<button class="btn-quiet btn-sm" data-act="eco-remove" data-id="' + ecEsc(x.id) + '">' + icon("trash", 13) + ecEsc(ecL("ecRemove")) + "</button>";
  const ask = UI.ecoConfirm === x.id ? '<div class="row-between" style="margin-top:8px;gap:8px"><span class="small">' + ecEsc(ecL("ecRemoveAsk")) + '</span><span style="display:flex;gap:6px"><button class="btn btn-sm" style="background:var(--danger);color:#fff" data-act="eco-remove-yes">' + ecEsc(ecL("ecRemove")) + '</button><button class="btn-quiet btn-sm" data-act="eco-remove-no">' + ecEsc(ecL("ecCancel")) + "</button></span></div>" : "";
  const created = rec && (rec.created || []).length ? '<div class="small muted" style="margin-top:6px">' + ecEsc(ecL("ecAdded")) + ": " + ecEsc(rec.created.map(function (c) { return c.coll; }).filter(function (v, i, a) { return a.indexOf(v) === i; }).join(", ")) + "</div>" : "";
  return '<section class="card" style="padding:12px"><div class="row-between"><div class="card-title">' + ecEsc(ecPick(x.name)) + "</div>" + ecStateBadge(x.id) + "</div>" +
    '<div class="card-sub">' + ecEsc(ecPick(MKX.CAT_LABEL[x.cat] || { ar: x.cat, en: x.cat })) + " · " + ecEsc(ecL("ecProvider")) + ": " + ecEsc(x.provider || "-") + " · v" + ecEsc(x.ver || x.version || "-") + "</div>" +
    '<p class="small" style="margin:6px 0">' + ecEsc(ecPick(x.desc)) + "</p>" +
    '<div class="small muted">' + ecEsc(ecL("ecAdds")) + ": " + ecAddsLine(x) + "</div>" +
    '<div class="small" style="margin-top:6px">' + ecPermChips(x) + "</div>" + created +
    '<div style="margin-top:9px;display:flex;gap:8px;flex-wrap:wrap">' + acts + "</div>" + ask + "</section>";
}
function ecReviewPanel(x) {
  const grants = UI.ecoGrants || {};
  const rows = (x.perms || []).map(function (p) {
    const on = grants[p] === true;
    return '<label style="display:flex;align-items:center;gap:9px;padding:7px 0;border-bottom:1px solid var(--line);cursor:pointer"><input type="checkbox" data-act="eco-grant" data-perm="' + ecEsc(p) + '"' + (on ? " checked" : "") + '><span class="small">' + ecEsc(ecPick(MKX.PERM_LABEL[p] || { ar: p, en: p })) + "</span></label>";
  }).join("");
  return '<section class="card" style="padding:14px;margin-top:14px;border:1px solid var(--accent)"><b style="font-size:13px">' + ecEsc(ecL("ecReviewTitle")) + ": " + ecEsc(ecPick(x.name)) + "</b>" +
    '<div class="small muted" style="margin:6px 0 8px">' + ecEsc(ecL("ecReviewHint")) + "</div>" + rows +
    '<div class="small muted" style="margin-top:8px">' + ecEsc(ecL("ecAdds")) + ": " + ecAddsLine(x) + "</div>" +
    '<div style="margin-top:10px;display:flex;gap:8px"><button class="btn btn-primary btn-sm" data-act="eco-install" data-id="' + ecEsc(x.id) + '">' + ecEsc(ecL("ecInstallBtn")) + "</button>" +
    '<button class="btn-quiet btn-sm" data-act="eco-cancel">' + ecEsc(ecL("ecCancel")) + "</button></div></section>";
}
function viewEco() {
  ecData();
  const sum = MKX.summary(DB.data);
  const catsCovered = MKX.CATS.filter(function (c) { return sum.byCat[c] > 0; }).length;
  const head = '<div class="page-head"><div><h1>' + ecEsc(ecL("ecTitle")) + '</h1><p class="sub">' + ecEsc(ecL("ecSub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-ghost" data-act="eco-export">' + icon("download", 15) + ecEsc(ecL("ecExport")) + "</button></div></div>";
  const kpis = '<div class="grid g4" style="gap:10px">' +
    [["ecInstalled", sum.installed + " / " + sum.total], ["ecEnabled", sum.enabled], ["ecPerms", sum.perms], ["ecCats", catsCovered + " / " + sum.catCount]].map(function (p) {
      return '<div class="card" style="padding:12px"><div class="small muted">' + ecEsc(ecL(p[0])) + '</div><div class="kpi-val num"><bdi dir="ltr">' + ecEsc(String(p[1])) + "</bdi></div></div>";
    }).join("") + "</div>";
  const review = UI.ecoReview ? (function () { const x = MKX.byId(UI.ecoReview, DB.data); return x ? ecReviewPanel(x) : ""; })() : "";
  const groups = MKX.CATS.map(function (c) {
    const items = MKX.all(DB.data).filter(function (x) { return x.cat === c; });
    if (!items.length) return "";
    return '<div style="margin-top:16px"><div class="card-title">' + ecEsc(ecPick(MKX.CAT_LABEL[c])) + "</div>" +
      '<div class="grid g2" style="gap:12px;margin-top:8px">' + items.map(ecCard).join("") + "</div></div>";
  }).join("");
  const manifest = '<section class="card" style="padding:14px;margin-top:16px"><b style="font-size:13px">' + ecEsc(ecL("ecManifest")) + "</b>" +
    '<div class="small muted" style="margin:6px 0 8px">' + ecEsc(ecL("ecManifestHint")) + "</div>" +
    '<textarea class="input" id="ec_manifest" rows="6" dir="ltr" style="font-family:monospace;font-size:12px" placeholder=\'{"id":"mx-example","name":{"ar":"اسم","en":"Name"},"version":"1.0.0","category":"apps","kind":"note","permissions":["read.tasks"],"items":[{"title":{"ar":"عنوان","en":"Title"},"body":{"ar":"نص","en":"Text"}}]}\'></textarea>' +
    '<div id="ec_manifest_out" class="small" style="margin-top:8px">' + (UI.ecoManifestOut || "") + "</div>" +
    '<button class="btn btn-primary btn-sm" data-act="eco-check" style="margin-top:8px">' + ecEsc(ecL("ecCheck")) + "</button></section>";
  const installed = sum.installed ? '<div style="margin-top:16px"><div class="card-title">' + ecEsc(ecL("ecInstalledList")) + "</div>" +
    '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + ecEsc(ecL("ecProvider")) + "</th><th>" + ecEsc(ecL("ecPermsL")) + "</th><th>" + ecEsc(ecL("ecState")) + "</th></tr></thead><tbody>" +
    MKX.installs(DB.data).map(function (r) {
      const x = MKX.byId(r.id, DB.data);
      return "<tr><td>" + ecEsc(x ? ecPick(x.name) : r.id) + "</td><td class=\"small\">" + ecEsc((r.granted || []).join(", ")) + "</td><td>" + ecStateBadge(r.id) + "</td></tr>";
    }).join("") + "</tbody></table></div></div>"
    : '<div class="note" style="margin-top:16px">' + icon("info", 15) + "<span>" + ecEsc(ecL("ecEmpty")) + "</span></div>";
  /* the shell draws the module note above the page, so it is not drawn again here */
  return head + kpis + review + '<div style="margin-top:14px"><div class="card-title">' + ecEsc(ecL("ecCatalogue")) + '</div><div class="small muted">' + ecEsc(ecL("ecCatalogueHint")) + "</div></div>" + groups + installed + manifest +
    '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + ecEsc(ecL("ecManifestHint")) + "</span></div>";
}

/* ---------------- actions ---------------- */
function ecRm(coll, id) {
  if (typeof Store !== "undefined" && Store && typeof Store.remove === "function") { Store.remove(coll, id); return; }
  DB.data[coll] = (DB.data[coll] || []).filter(function (x) { return x.id !== id; });
  DB.flush();
}
function ecUid(p) { return p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function ecDownload(name, text) {
  try {
    const b = new Blob([text], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    return true;
  } catch (e) { return false; }
}
document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = el.getAttribute("data-act");
  if (act.indexOf("eco-") !== 0) return;
  let id = el.getAttribute("data-id") || "";
  if (act === "eco-review") { UI.ecoReview = id; UI.ecoGrants = {}; renderPage(); return; }
  if (act === "eco-cancel") { UI.ecoReview = null; UI.ecoGrants = {}; renderPage(); return; }
  if (act === "eco-grant") { UI.ecoGrants = UI.ecoGrants || {}; UI.ecoGrants[el.getAttribute("data-perm")] = el.checked === true; return; }
  if (act === "eco-install") {
    const x = MKX.byId(id, DB.data);
    if (!x) return;
    const granted = (x.perms || []).filter(function (p) { return UI.ecoGrants && UI.ecoGrants[p] === true; });
    const res = MKX.install(x, granted);
    if (!res.ok) { toast(ecL("ecGrantsAll"), "err"); return; }
    const created = [];
    MKX.effectRecords(x, ecUid).forEach(function (r) {
      const rec = Store.add(r.coll, r.rec);
      if (rec) created.push({ coll: r.coll, id: rec.id });
    });
    DB.data.mxExt = DB.data.mxExt || [];
    DB.data.mxExt.push({ id: x.id, cat: x.cat, ver: x.ver || x.version || "", granted: res.granted, enabled: true, at: new Date().toISOString(), created: created });
    DB.data.mxReviews = DB.data.mxReviews || [];
    DB.data.mxReviews.push({ id: x.id, at: new Date().toISOString(), granted: res.granted, decision: "approved" });
    DB.flush();
    UI.ecoReview = null; UI.ecoGrants = {};
    toast(ecL("ecInstalledOk"), "ok");
    renderPage(); return;
  }
  if (act === "eco-toggle") {
    const rec = MKX.installs(DB.data).filter(function (r) { return r.id === id; })[0];
    if (!rec) return;
    rec.enabled = rec.enabled === false;
    DB.flush(); renderPage(); return;
  }
  if (act === "eco-remove") { UI.ecoConfirm = id; renderPage(); return; }
  if (act === "eco-remove-no") { UI.ecoConfirm = null; renderPage(); return; }
  if (act === "eco-remove-yes") {
    const rec = MKX.installs(DB.data).filter(function (r) { return r.id === UI.ecoConfirm; })[0];
    UI.ecoConfirm = null;
    if (!rec) { renderPage(); return; }
    id = rec.id;
    (rec.created || []).forEach(function (c) { ecRm(c.coll, c.id); });
    DB.data.mxExt = DB.data.mxExt.filter(function (r) { return r.id !== id; });
    DB.data.mxReviews = DB.data.mxReviews || [];
    DB.data.mxReviews.push({ id: id, at: new Date().toISOString(), granted: rec.granted || [], decision: "removed" });
    DB.flush();
    toast(ecL("ecRemoved"), "ok");
    renderPage(); return;
  }
  if (act === "eco-export") {
    if (ecDownload("nexora-marketplace.json", MKX.exportSet(DB.data))) toast(ecL("ecExported"), "ok");
    return;
  }
  if (act === "eco-check") {
    const box = document.getElementById("ec_manifest");
    const raw = box ? box.value : "";
    let m = null;
    try { m = JSON.parse(raw); } catch (err) { UI.ecoManifestOut = '<span class="badge b-danger">' + ecEsc(ecL("ecManifestBad")) + "</span>"; renderPage(); return; }
    const v = MKX.validate(m);
    if (!v.ok) {
      UI.ecoManifestOut = '<span class="badge b-danger">' + ecEsc(ecL("ecManifestBad")) + "</span> " +
        v.errors.map(function (er) { return '<span class="small">' + ecEsc(ecEr(er)) + "</span>"; }).join(" · ");
      renderPage(); return;
    }
    const entry = MKX.fromManifest(m);
    if (MKX.byId(entry.id, DB.data)) {
      UI.ecoManifestOut = '<span class="badge b-danger">' + ecEsc(ecL("ecManifestBad")) + "</span> " + ecEsc(entry.id);
      renderPage(); return;
    }
    DB.data.mxManifests = DB.data.mxManifests || [];
    DB.data.mxManifests.push(entry);
    DB.flush();
    UI.ecoManifestOut = '<span class="badge b-ok">' + ecEsc(ecL("ecManifestOk")) + "</span>";
    renderPage(); return;
  }
});
function ecEr(er) {
  const map = { id: "ecErrId", name: "ecErrName", category: "ecErrCategory", version: "ecErrVersion", kind: "ecErrKind", perms: "ecErrPerms", items: "ecErrItems" };
  if (er.reason === "permUnknown") return ecL("ecErrPermUnknown") + ": " + er.value;
  return ecL(map[er.reason] || "ecManifestBad");
}
