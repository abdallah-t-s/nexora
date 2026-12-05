/* ---- contx.js ---- */
/* ==========================================================================
   NEXORA business continuity maths (pure, no DOM): backup inspection before a
   restore, and a health check of the data in this browser.
   ========================================================================== */
var CONT_COLLECTIONS = ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes", "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "risks", "scenarios"];

/* FNV-1a, 32 bit, as 8 hex digits. A quick fingerprint to compare two backups, not a security hash. */
function contHash(str) {
  var h = 0x811c9dc5; str = String(str);
  for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; }
  return ("00000000" + h.toString(16)).slice(-8);
}

/* Row-level problems in one business data object: rows that are not objects, rows with no id, duplicate ids. */
function contHealth(biz) {
  var issues = [], counts = {}, total = 0; biz = biz || {};
  CONT_COLLECTIONS.forEach(function (k) {
    var rows = Array.isArray(biz[k]) ? biz[k] : []; counts[k] = rows.length; total += rows.length;
    var seen = {};
    rows.forEach(function (r, i) {
      if (!r || typeof r !== "object" || Array.isArray(r)) { issues.push({ kind: "badrow", coll: k, index: i }); return; }
      if (!r.id) { issues.push({ kind: "noid", coll: k, index: i }); return; }
      if (seen[r.id]) issues.push({ kind: "dupid", coll: k, id: r.id }); seen[r.id] = true;
    });
  });
  return { counts: counts, total: total, issues: issues, ok: issues.length === 0 };
}

/* Inspect backup text before it replaces anything. current = the live business data, used for the side-by-side counts. */
function contInspect(text, current) {
  var parsed; try { parsed = JSON.parse(text); } catch (e) { return { ok: false, reason: "parse" }; }
  if (!parsed || typeof parsed !== "object") return { ok: false, reason: "shape" };
  var biz = parsed.business;
  if (!biz || !Array.isArray(biz.customers) || !Array.isArray(biz.tasks) || !Array.isArray(biz.projects)) return { ok: false, reason: "shape" };
  var h = contHealth(biz), cur = contHealth(current || {});
  var diff = CONT_COLLECTIONS.map(function (k) { return { coll: k, current: cur.counts[k], incoming: h.counts[k], delta: h.counts[k] - cur.counts[k] }; });
  return {
    ok: true, app: parsed.app || "", schema: parsed.schema || 0, exportedAt: parsed.exportedAt || "",
    foreign: parsed.app !== "nexora", total: h.total, currentTotal: cur.total, issues: h.issues, diff: diff,
    hasPersonal: !!(parsed.personal && Array.isArray(parsed.personal.tasks)), fingerprint: contHash(JSON.stringify(biz))
  };
}
/* Safe to restore: it is a NEXORA export and no row problem was found. Anything else needs the user to see it first. */
function contSafe(info) { return !!(info && info.ok && !info.foreign && info.issues.length === 0); }

/* ---- app11.js ---- */
/* ==========================================================================
   NEXORA business continuity screen (own bundle, assets/app.continuity.js).
   Health of the data in this browser, a backup download, and a restore that
   shows what it will change first and saves a safety copy of the current data.
   Maths: contx.js.
   ========================================================================== */
var CONT = { text: "", info: null };
function contDownload(name) {
  const blob = new Blob([DB.exportJSON()], { type: "application/json" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  try { localStorage.setItem("nexora.lastBackup", new Date().toISOString()); } catch (e) {}
}
function contName(prefix) { return prefix + "-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".json"; }
function contIssueText(i) {
  if (i.kind === "badrow") return L("صف مش سليم في ", "Invalid row in ") + i.coll + " #" + (i.index + 1);
  if (i.kind === "noid") return L("صف من غير معرّف في ", "Row with no id in ") + i.coll + " #" + (i.index + 1);
  return L("معرّف مكرر في ", "Duplicate id in ") + i.coll + ": " + i.id;
}
function contPreviewHTML(info) {
  if (!info) return "";
  if (!info.ok) return '<div class="modnote modnote-server">' + icon("alert", 14) + "<b>" + esc(L("الملف مش نسخة NEXORA صالحة", "This file is not a valid NEXORA backup")) + "</b><span>" + esc(info.reason === "parse" ? L("مش JSON سليم.", "It is not valid JSON.") : L("الشكل مش مطابق: لازم عملاء ومهام ومشروعات.", "Wrong shape: customers, tasks and projects are required.")) + "</span></div>";
  const rows = info.diff.filter((d) => d.current || d.incoming).map((d) => "<tr><td>" + esc(d.coll) + '</td><td class="num">' + d.current + '</td><td class="num">' + d.incoming + '</td><td class="num">' + (d.delta > 0 ? "+" : "") + d.delta + "</td></tr>").join("");
  const warn = (info.foreign ? '<p class="small" style="color:var(--warn)">' + esc(L("الملف مش معلّم كنسخة NEXORA.", "The file is not marked as a NEXORA export.")) + "</p>" : "") +
    (info.issues.length ? '<p class="small" style="color:var(--warn)">' + esc(L("مشاكل لقيناها: ", "Problems found: ") + info.issues.length) + "</p><ul class='small'>" + info.issues.slice(0, 8).map((i) => "<li>" + esc(contIssueText(i)) + "</li>").join("") + "</ul>" : "");
  return '<div class="small muted" style="margin-bottom:8px">' + esc(L("تاريخ النسخة: ", "Backup date: ") + (info.exportedAt ? fmtDate(info.exportedAt) : "—") + " · " + L("بصمة: ", "Fingerprint: ") + info.fingerprint + " · " + L("سجلات: ", "Records: ") + info.currentTotal + " → " + info.total) + "</div>" + warn +
    '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("المجموعة", "Collection")) + "</th><th>" + esc(L("الحالي", "Current")) + "</th><th>" + esc(L("في النسخة", "In backup")) + "</th><th>" + esc(L("الفرق", "Change")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
    '<div class="row" style="gap:10px;margin-top:12px;flex-wrap:wrap"><button class="btn btn-primary" data-act="cont-restore">' + esc(L("استعادة النسخة دي", "Restore this backup")) + '</button><span class="small muted">' + esc(L("هتتحفظ نسخة أمان من بياناتك الحالية الأول وتنزل كملف.", "A safety copy of your current data is saved and downloaded first.")) + "</span></div>";
}
function viewContinuity() {
  const h = contHealth(DB.data); let last = ""; try { last = localStorage.getItem("nexora.lastBackup") || ""; } catch (e) {}
  const days = last ? Math.floor((Date.now() - new Date(last).getTime()) / 86400000) : -1;
  return '<div class="page-head"><div><h1>' + esc(L("استمرارية الأعمال", "Business continuity")) + '</h1><p class="sub">' + esc(L("اطمّن على بياناتك، خد نسخة احتياطية، واستعدها بأمان.", "Check your data, take a backup, and restore it safely.")) + "</p></div></div>" +
    '<div class="grid g4">' +
      kpi(L("سجلات في المتصفح", "Records in this browser"), String(h.total), DB.storageLabel()) +
      kpi(L("مشاكل في البيانات", "Data problems"), String(h.issues.length), h.ok ? L("سليمة", "Clean") : L("محتاجة مراجعة", "Needs review")) +
      kpi(L("آخر نسخة احتياطية", "Last backup"), last ? fmtDate(last) : L("لسه", "None yet"), last ? L("من " + days + " يوم", days + " day(s) ago") : L("نزّل واحدة دلوقتي", "Download one now")) +
      kpi(L("حجم البيانات", "Data size"), "\u200E" + Math.round(DB.bytes() / 1024) + " KB\u200E", DB.storageLabel()) +
    "</div>" +
    '<div style="margin-top:16px">' + card(L("نسخة احتياطية", "Backup"), L("بيانات الأعمال والشخصي كلها في ملف JSON واحد. بتتخزن عندك بس.", "All business and personal data in one JSON file. It is stored with you only."),
      '<button class="btn btn-primary" data-act="cont-backup">' + esc(L("تنزيل نسخة احتياطية", "Download backup")) + "</button>" +
      (h.ok ? "" : "<ul class='small' style='margin-top:12px'>" + h.issues.slice(0, 8).map((i) => "<li>" + esc(contIssueText(i)) + "</li>").join("") + "</ul>")) + "</div>" +
    '<div style="margin-top:16px">' + card(L("استعادة", "Restore"), L("اختار ملف نسخة. هتشوف الفرق قبل ما أي حاجة تتغير.", "Choose a backup file. You see what changes before anything is replaced."),
      '<input id="cont_file" type="file" accept="application/json,.json" class="input"><div id="contPreview" style="margin-top:14px"></div>') + "</div>" +
    '<div style="margin-top:16px">' + card(L("مسار الاسترجاع", "Recovery path"), "",
      '<ol class="small" style="line-height:1.9;padding-inline-start:20px"><li>' + esc(L("نزّل نسخة احتياطية بشكل دوري وخزنها برا المتصفح.", "Download a backup regularly and keep it outside the browser.")) + "</li><li>" + esc(L("لو البيانات اتمسحت أو اتبوّظت: افتح الشاشة دي واختار الملف.", "If data is lost or damaged: open this screen and choose the file.")) + "</li><li>" + esc(L("راجع جدول الفرق، وبعدين اضغط استعادة.", "Read the change table, then press restore.")) + "</li><li>" + esc(L("لو الاستعادة طلعت غلط: استعد ملف الأمان اللي نزل قبلها.", "If the restore was wrong: restore the safety file that downloaded before it.")) + "</li></ol>") + "</div>";
}
document.addEventListener("change", (e) => {
  if (!e.target || e.target.id !== "cont_file") return;
  const f = e.target.files && e.target.files[0]; if (!f) return;
  const rd = new FileReader();
  rd.onload = () => { CONT.text = String(rd.result || ""); CONT.info = contInspect(CONT.text, DB.data); const p = document.getElementById("contPreview"); if (p) p.innerHTML = contPreviewHTML(CONT.info); };
  rd.readAsText(f);
});
document.addEventListener("click", (e) => {
  const el = e.target.closest ? e.target.closest("[data-act^='cont-']") : null; if (!el) return;
  if (el.dataset.act === "cont-backup") { contDownload(contName("nexora-backup")); toast(L("اتنزّلت النسخة", "Backup downloaded")); renderPage(); }
  else if (el.dataset.act === "cont-restore" && CONT.info && CONT.info.ok) {
    if (!contSafe(CONT.info) && !window.confirm(L("الملف فيه مشاكل. تستعيد برضه؟", "This file has problems. Restore anyway?"))) return;
    contDownload(contName("nexora-safety"));
    const res = DB.importJSON(CONT.text);
    CONT.text = ""; CONT.info = null;
    if (res.reason !== "denied") toast(res.ok ? L("اتستعادت النسخة", "Backup restored") : t("set.import_err"), res.ok ? "ok" : "err");
    renderPage();
  }
});
