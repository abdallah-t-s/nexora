/* ==========================================================================
   NEXORA central search screen (module 13, own bundle assets/app.search.js).
   One box over every record the platform holds, grouped by category, each hit
   carrying its source module and a link the role may follow. The engine and
   its ceiling live in searchx.js; this file is the screen.
   ========================================================================== */
const SX_T = {
  title: ["البحث الشامل", "Central search"],
  sub: ["بحث واحد في كل سجلات المنصة: عملاء، مشروعات، مهام، موظفين، فواتير، مخزون، معرفة، مستندات، مخاطر، قصص، وفريق. النتيجة بتقولك مصدرها منين ولو دورك يقدر يفتحها.", "One search over every record the platform holds: customers, projects, tasks, employees, invoices, inventory, knowledge, documents, risks, stories and team. Each hit says which module it came from and whether your role may open it."],
  ceiling: ["المطابقة محلية: تطبيع عربي/إنجليزي، جدول مترادفات، ومطابقة بدايات الكلمات. مفيش فهرسة على سيرفر ومفيش خدمة ذكاء اصطناعي، فالبحث الدلالي هنا معناه «نفس الكلمة أو مرادفها» مش «نفس المعنى».", "Matching is local: Arabic/English normalisation, a synonym table and prefix matching. There is no server index and no AI service, so \"semantic\" here means the same word or a known synonym, not the same meaning."],
  ph: ["اكتب كلمة، اسم عميل، رقم فاتورة…", "Type a word, a customer name, an invoice number…"],
  all: ["الكل", "All"],
  work: ["العمل", "Work"],
  personal: ["الشخصي", "Personal"],
  scopeL: ["النطاق", "Scope"],
  catsL: ["التصنيفات", "Categories"],
  none: ["مفيش نتائج", "No results"],
  noneSub: ["جرّب كلمة أقصر أو صنف مختلف، أو امسح الفلاتر.", "Try a shorter word or another category, or clear the filters."],
  hint: ["اكتب حرفين على الأقل عشان البحث يبدأ.", "Type at least two letters to start searching."],
  partial: ["مفيش سجل فيه كل الكلمات، ودي أقرب النتائج.", "No record has all the words; these are the closest hits."],
  open: ["افتح", "Open"],
  sourceL: ["المصدر", "Source"],
  roleOk: ["دورك الحالي يسمح بالقراءة", "Your current role allows reading"],
  roleNo: ["دورك الحالي مالوش صلاحية قراءة السجلات", "Your current role cannot read records"],
  suggestL: ["اقتراحات", "Suggestions"],
  clear: ["امسح", "Clear"],
  recs: ["سجل", "records"],
  resN: ["نتيجة", "results"],
  inCat: ["نتيجة", "hits"],
  kbd: ["Ctrl+K من أي شاشة", "Ctrl+K from any screen"],
  recTitle: ["سجلات المعرفة", "Knowledge records"],
  recSub: ["العقود والموردون والتقارير بقت سجلات حقيقية: تضيفها من هنا، بتتحفظ في نفس المخزن المحلي، وبتظهر في نتائج البحث فوق.", "Contracts, suppliers and reports are real records now: add them here, they save in the same local store, and they appear in the results above."],
  recNone: ["مفيش سجلات لسه. اضغط الزر وابدأ.", "No records yet. Use the button to add the first one."],
  gen: ["اكتب تقرير من أرقامك", "Write a report from your numbers"],
  genDone: ["التقرير اتكتب من الأرقام اللي في المنصة", "The report was written from the numbers in the platform"]
};

function sx(key) { const v = SX_T[key]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : key; }
const SX_UI = { q: "", type: "", scope: "all" };

/* The three record types this module owns. They are registered from this bundle,
   the same way the operations and strategy bundles register theirs, so the core
   bundle carries none of their fields or labels. */
(function () {
  if (typeof SCHEMAS === "undefined" || SCHEMAS.contracts) return;
  if (typeof I18N !== "undefined") {
    (I18N.ar = I18N.ar || {})["sx.newContract"] = "عقد جديد";
    (I18N.en = I18N.en || {})["sx.newContract"] = "New contract";
    (I18N.en = I18N.en || {})["sx.newSupplier"] = "New supplier";
    (I18N.ar = I18N.ar || {})["sx.newSupplier"] = "مورد جديد";
    (I18N.en = I18N.en || {})["sx.newReport"] = "New report";
    (I18N.ar = I18N.ar || {})["sx.newReport"] = "تقرير جديد";
  }
  SCHEMAS.contracts = { coll: "contracts", prefix: "ctr", titleKey: "sx.newContract", fields: [
    { k: "title", labelAr: "اسم العقد", label: "Contract name", type: "text", req: true },
    { k: "party", labelAr: "الطرف الثاني", label: "Counterparty", type: "text" },
    { k: "value", labelAr: "القيمة", label: "Value", type: "number" },
    { k: "start", labelAr: "البداية", label: "Start", type: "date" },
    { k: "end", labelAr: "النهاية", label: "End", type: "date" },
    { k: "status", labelAr: "الحالة", label: "Status", type: "text" },
    { k: "notes", labelAr: "ملاحظات", label: "Notes", type: "textarea" }
  ] };
  SCHEMAS.suppliers = { coll: "suppliers", prefix: "sup", titleKey: "sx.newSupplier", fields: [
    { k: "title", labelAr: "اسم المورد", label: "Supplier name", type: "text", req: true },
    { k: "category", labelAr: "التصنيف", label: "Category", type: "text" },
    { k: "contact", labelAr: "التواصل", label: "Contact", type: "text" },
    { k: "terms", labelAr: "شروط الدفع", label: "Payment terms", type: "text" },
    { k: "rating", labelAr: "التقييم من ٥", label: "Rating out of 5", type: "number" },
    { k: "notes", labelAr: "ملاحظات", label: "Notes", type: "textarea" }
  ] };
  SCHEMAS.reports = { coll: "reports", prefix: "rpt", titleKey: "sx.newReport", fields: [
    { k: "title", labelAr: "عنوان التقرير", label: "Report title", type: "text", req: true },
    { k: "kind", labelAr: "النوع", label: "Kind", type: "text" },
    { k: "period", labelAr: "الفترة", label: "Period", type: "text" },
    { k: "body", labelAr: "المحتوى", label: "Body", type: "textarea" }
  ] };
})();

/* A report written from the numbers the platform already holds: the same records
   every screen reads, counted here, never typed in by hand and never invented. */
function sxBuildReport() {
  const d = (typeof DB !== "undefined" && DB.data) || {};
  const today = todayISO();
  const arr = function (k) { return Array.isArray(d[k]) ? d[k] : []; };
  const inv = arr("invoices");
  const paid = inv.filter(function (i) { return i.status === "paid"; });
  const openInv = inv.filter(function (i) { return i.status !== "paid"; });
  const lateInv = openInv.filter(function (i) { return i.due && i.due < today; });
  const tasks = arr("tasks");
  const openTasks = tasks.filter(function (x) { return x.status !== "done"; });
  const lateTasks = openTasks.filter(function (x) { return x.due && x.due < today; });
  const low = arr("inventory").filter(function (i) { return Number(i.qty) <= Number(i.reorder); });
  const total = function (rows) { return rows.reduce(function (a, b) { return a + Number(b.amount || 0); }, 0); };
  const names = low.slice(0, 3).map(function (i) { return pick(i, "name"); }).join(" · ");
  const lines = [
    L("العملاء: " + arr("customers").length, "Customers: " + arr("customers").length),
    L("فواتير مدفوعة: " + paid.length + " بإجمالي " + fmtMoney(total(paid), true), "Paid invoices: " + paid.length + " totalling " + fmtMoney(total(paid), true)),
    L("فواتير مفتوحة: " + openInv.length + " بإجمالي " + fmtMoney(total(openInv), true), "Open invoices: " + openInv.length + " totalling " + fmtMoney(total(openInv), true)),
    L("منها متأخرة السداد: " + lateInv.length + " بإجمالي " + fmtMoney(total(lateInv), true), "Of those overdue: " + lateInv.length + " totalling " + fmtMoney(total(lateInv), true)),
    L("مهام مفتوحة: " + openTasks.length + "، منها " + lateTasks.length + " متأخرة", "Open tasks: " + openTasks.length + ", " + lateTasks.length + " overdue"),
    L("أصناف تحت حد إعادة الطلب: " + low.length + (names ? " (" + names + ")" : ""), "Items below the reorder point: " + low.length + (names ? " (" + names + ")" : "")),
    L("عقود مسجلة: " + arr("contracts").length + " · موردون: " + arr("suppliers").length, "Contracts on file: " + arr("contracts").length + " · suppliers: " + arr("suppliers").length)
  ];
  return {
    title: L("تقرير الحالة " + fmtDate(today), "Status report " + fmtDate(today)),
    kind: L("تقرير حالة", "Status report"),
    period: fmtDate(today),
    body: lines.join("\n")
  };
}

/* one line under a record title: the field that matters for its kind */
function sxRecSub(coll, r) {
  if (coll === "contracts") return [r.party, r.end ? fmtDate(r.end) : "", r.status].filter(Boolean).join(" · ");
  if (coll === "suppliers") return [r.category, r.terms, r.rating ? r.rating + "/5" : ""].filter(Boolean).join(" · ");
  return [r.kind, r.period].filter(Boolean).join(" · ");
}

/* every collection the platform keeps, mapped to one record shape the engine
   understands. A record carries its source module and the href that opens it. */
function sxRecords() {
  const d = (typeof DB !== "undefined" && DB.data) || {};
  const p = (typeof DB !== "undefined" && (DB.personal || (DB.data && DB.data.personal))) || null;
  const out = [];
  function add(type, rows, map, module) {
    (Array.isArray(rows) ? rows : []).forEach(function (r) {
      if (!r) return;
      let o = null;
      try { o = map(r); } catch (e) { o = null; }
      if (!o || !o.title) return;
      /* a record written in both languages stays findable in either one, whatever
         language the screen is in right now */
      const alt = [r.nameEn, r.titleEn, r.roleEn, r.name, r.title].filter(function (v) {
        return typeof v === "string" && v && v !== o.title;
      }).join(" ");
      out.push({
        id: String(r.id || ""), type: type, module: module, href: o.href || "",
        title: String(o.title), sub: o.sub || "", body: o.body || "",
        tags: [o.tags, alt].filter(Boolean).join(" "),
        company_id: r.company_id || "", scope: o.scope || "work"
      });
    });
  }
  add("customers", d.customers, function (r) {
    return { title: pick(r, "name"), sub: r.company || "", body: [r.email, r.phone, r.owner].filter(Boolean).join(" "), tags: r.segment || "", href: "#/crm/customer/" + r.id };
  }, "crm");
  add("leads", d.leads, function (r) {
    return { title: pick(r, "name"), sub: r.company || "", body: [r.owner, r.stage].filter(Boolean).join(" "), href: "#/crm/leads" };
  }, "crm");
  add("projects", d.projects, function (r) {
    return { title: pick(r, "name"), sub: r.client || "", body: [r.status, r.owner, r.notes].filter(Boolean).join(" "), href: "#/projects/" + r.id };
  }, "projects");
  add("tasks", d.tasks, function (r) {
    return { title: r.title, sub: [r.assignee, fmtDate(r.due)].filter(Boolean).join(" · "), body: r.notes || r.status || "", href: "#/tasks" };
  }, "tasks");
  add("invoices", d.invoices, function (r) {
    return { title: r.number, sub: [r.customer, fmtMoney(r.amount, true)].filter(Boolean).join(" · "), body: r.status || "", tags: r.status || "", href: "#/finance" };
  }, "finance");
  add("expenses", d.expenses, function (r) {
    return { title: [r.category, fmtMoney(r.amount, true)].filter(Boolean).join(" · "), sub: fmtDate(r.date), body: r.notes || "", tags: r.category || "", href: "#/finance" };
  }, "finance");
  add("employees", d.employees, function (r) {
    return { title: pick(r, "name"), sub: pick(r, "role") || r.role || "", body: [r.email, r.dept].filter(Boolean).join(" "), tags: r.dept || "", href: "#/hr" };
  }, "hr");
  add("inventory", d.inventory, function (r) {
    return { title: pick(r, "name"), sub: r.sku || "", body: [r.category, r.supplier].filter(Boolean).join(" "), tags: r.category || "", href: "#/inventory" };
  }, "inventory");
  add("notes", d.notes, function (r) {
    return { title: r.title, sub: r.tags || "", body: r.body || "", tags: r.tags || "", href: "#/knowledge" };
  }, "knowledge");
  add("documents", d.docfiles, function (r) {
    return { title: r.name, sub: (r.kind || "") + (r.chars ? " · " + Math.round((r.chars / 1024) * 10) / 10 + " KB" : ""), body: r.text || "", tags: r.kind || "", href: "#/docs" };
  }, "docs");
  add("purchases", d.purchases, function (r) {
    return { title: r.vendor || r.supplier || r.name || r.number || r.id, sub: fmtMoney(r.amount || r.total || 0, true), body: r.notes || "", href: "#/ledger" };
  }, "ledger");
  add("risks", d.risks, function (r) {
    return { title: pick(r, "title") || r.title, sub: r.level || r.severity || "", body: r.mitigation || r.notes || "", tags: r.category || "", href: "#/risk" };
  }, "risk");
  add("stories", d.stories, function (r) {
    return { title: r.title, sub: (r.type || "") + " · " + ((r.items || []).length || 0), body: r.summary || "", href: "#/story" };
  }, "story");
  add("members", d.members, function (r) {
    return { title: pick(r, "name") || r.name, sub: (r.role || "") + (r.email ? " · " + r.email : ""), body: r.email || "", tags: r.role || "", href: "#/team" };
  }, "team");
  add("contracts", d.contracts, function (r) {
    return { title: r.title, sub: [r.party, fmtMoney(r.value || 0, true)].filter(Boolean).join(" · "), body: [r.status, r.notes].filter(Boolean).join(" "), tags: r.status || "", href: "#/search" };
  }, "search");
  add("suppliers", d.suppliers, function (r) {
    return { title: r.title, sub: r.category || "", body: [r.terms, r.contact, r.notes].filter(Boolean).join(" "), tags: r.category || "", href: "#/search" };
  }, "search");
  add("reports", d.reports, function (r) {
    return { title: r.title, sub: r.kind || "", body: [r.period, r.body].filter(Boolean).join(" "), tags: r.kind || "", href: "#/search" };
  }, "search");
  /* the personal side is a separate dataset on purpose; its records are tagged
     so the scope switch can hide them from a work-only view */
  if (p) {
    add("personal", p.tasks, function (r) {
      return { title: r.title, sub: fmtDate(r.due), body: r.done ? "done" : "", href: "#/personal", scope: "personal" };
    }, "personal");
    add("personal", p.expenses, function (r) {
      return { title: [r.category, fmtMoney(r.amount, true)].filter(Boolean).join(" · "), sub: fmtDate(r.date), body: r.notes || "", tags: r.category || "", href: "#/personal", scope: "personal" };
    }, "personal");
    add("personal", p.goals, function (r) {
      return { title: r.title, sub: (r.current || 0) + "/" + (r.target || 0) + " " + (r.unit || ""), body: "", href: "#/personal", scope: "personal" };
    }, "personal");
  }
  return out;
}

function sxCtx() {
  return {
    scope: SX_UI.scope,
    company: typeof Tenancy !== "undefined" ? Tenancy.company.id : "",
    canRead: typeof Tenancy === "undefined" ? true : Tenancy.can("read"),
    type: SX_UI.type
  };
}

function sxResultsHTML(res) {
  if (!res.terms) return '<div class="empty" style="padding:26px 0"><div class="small muted">' + esc(sx("hint")) + "</div></div>";
  if (!res.total) {
    return '<div class="empty" style="padding:26px 0"><div style="font-weight:700;margin-bottom:6px">' + esc(sx("none")) +
      '</div><div class="small muted">' + esc(sx("noneSub")) + "</div></div>";
  }
  const sum = '<div class="row" style="gap:10px;align-items:center;margin:4px 0 12px;flex-wrap:wrap">' +
    '<b class="num">' + res.total + "</b><span class=\"small muted\">" + esc(sx("resN")) + "</span>" +
    (res.mode === "any" ? '<span class="badge b-warn">' + esc(sx("partial")) + "</span>" : "") + "</div>";
  const groups = res.groups.map(function (g) {
    return '<div style="margin-bottom:14px">' +
      '<div class="row" style="gap:8px;align-items:center;margin-bottom:6px"><b style="font-size:13px">' + esc(SEARCHX.catLabel(g.key, APP.lang)) + "</b>" +
      '<span class="badge b-muted">' + g.items.length + "</span></div>" +
      g.items.map(function (it) {
        return '<a class="sx-hit" href="' + esc(it.href || "#/dashboard") + '" style="display:flex;gap:10px;align-items:center;padding:9px 10px;border:1px solid var(--line);border-radius:10px;margin-bottom:6px;text-decoration:none">' +
          '<span class="grow" style="min-width:0"><b style="display:block;font-size:13px">' + esc(it.title) + "</b>" +
          (it.sub ? '<span class="small muted">' + esc(it.sub) + "</span>" : "") + "</span>" +
          '<span class="badge b-muted" title="' + esc(sx("sourceL")) + '">' + esc(it.module) + "</span>" +
          '<span class="small" style="color:var(--cyan)">' + esc(sx("open")) + "</span></a>";
      }).join("") + "</div>";
  }).join("");
  return sum + groups;
}

/* suggestions are real record titles that contain what has been typed so far;
   they follow the box while it changes, so they never show a stale word */
function sxSuggestHTML() {
  const sugg = SEARCHX.suggest(sxRecords(), SX_UI.q, 5, sxCtx());
  if (!sugg.length) return "";
  return '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><span class="small muted">' + esc(sx("suggestL")) + ":</span>" +
    sugg.map(function (s) { return '<button class="chip" data-act="sx-pick" data-v="' + esc(s) + '">' + esc(s) + "</button>"; }).join("") + "</div>";
}

/* the records this module owns, listed where they are searched from: adding one
   goes through the platform's own form, so it lands in the same store, the same
   change log and the same backup as every other record */
function sxRecordsCard() {
  const d = (typeof DB !== "undefined" && DB.data) || {};
  const defs = [["contracts", "sx.newContract"], ["suppliers", "sx.newSupplier"], ["reports", "sx.newReport"]];
  const secs = defs.map(function (p) {
    const list = Array.isArray(d[p[0]]) ? d[p[0]] : [];
    const rows = list.length ? '<div class="grid g2" style="margin-top:8px">' + list.slice(0, 6).map(function (r) {
      return '<div class="card" style="padding:10px"><div class="row-between" style="gap:8px;align-items:flex-start"><div style="min-width:0">' +
        '<div class="card-title">' + esc(r.title || "") + "</div>" +
        '<div class="card-sub">' + esc(sxRecSub(p[0], r)) + "</div></div>" + rowActions(p[0], r.id) + "</div></div>";
    }).join("") + "</div>" : '<div class="small muted" style="margin-top:6px">' + esc(sx("recNone")) + "</div>";
    const gen = p[0] === "reports" ? '<button class="btn btn-ghost btn-sm" data-act="sx-report">' + icon("trend", 15) + esc(sx("gen")) + "</button>" : "";
    return '<div style="margin-top:12px"><div class="row-between" style="gap:8px;align-items:center;flex-wrap:wrap">' +
      '<b style="font-size:13px">' + esc(SEARCHX.catLabel(p[0], APP.lang)) + ' <span class="badge b-muted">' + list.length + "</span></b>" +
      '<div class="row" style="gap:6px">' + gen + '<button class="btn btn-ghost btn-sm" data-act="new" data-schema="' + p[0] + '">' + icon("plus", 15) + esc(t(p[1])) + "</button></div></div>" + rows + "</div>";
  }).join("");
  return '<section class="card" style="padding:14px;margin-top:12px"><b style="font-size:13px">' + esc(sx("recTitle")) + "</b>" +
    '<div class="small muted" style="margin-top:4px">' + esc(sx("recSub")) + "</div>" + secs + "</section>";
}

function viewSearch() {
  const recs = sxRecords();
  const res = SEARCHX.query(recs, SX_UI.q, sxCtx());
  const role = typeof Tenancy !== "undefined" ? Tenancy.role() : "owner";
  const roleOk = typeof Tenancy === "undefined" ? true : Tenancy.can("read");
  const scopeChip = function (v, label) {
    return '<button class="chip' + (SX_UI.scope === v ? " is-active" : "") + '" data-act="sx-scope" data-v="' + v + '">' + esc(label) + "</button>";
  };
  const cats = SEARCHX.CATEGORIES.filter(function (c) { return (res.counts[c.key] || 0) > 0; });
  const typeChips = '<button class="chip' + (SX_UI.type === "" ? " is-active" : "") + '" data-act="sx-type" data-v="">' + esc(sx("all")) +
    ' <span class="small muted">' + recs.length + "</span></button>" + cats.map(function (c) {
      return '<button class="chip' + (SX_UI.type === c.key ? " is-active" : "") + '" data-act="sx-type" data-v="' + c.key + '">' +
        esc(APP.lang === "ar" ? c.ar : c.en) + ' <span class="small muted">' + (res.counts[c.key] || 0) + "</span></button>";
    }).join("");
  const head = '<div class="page-head"><div><h1>' + esc(sx("title")) + '</h1><p class="muted small">' + esc(sx("sub")) + "</p></div>" +
    '<div class="page-actions"><span class="badge b-muted">' + esc(sx("kbd")) + "</span></div></div>";
  const box = '<section class="card" style="padding:14px">' +
    '<div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">' +
    '<div class="grow" style="position:relative;min-width:240px"><input class="input" id="sxq" type="search" autocomplete="off" placeholder="' + esc(sx("ph")) + '" value="' + esc(SX_UI.q) + '" aria-label="' + esc(sx("title")) + '"></div>' +
    '<button class="btn btn-ghost btn-sm" data-act="sx-clear">' + esc(sx("clear")) + "</button></div>" +
    '<div id="sx-sug">' + sxSuggestHTML() + "</div>" +
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px"><span class="small muted">' + esc(sx("scopeL")) + ":</span>" +
    scopeChip("all", sx("all")) + scopeChip("work", sx("work")) + scopeChip("personal", sx("personal")) + "</div>" +
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><span class="small muted">' + esc(sx("catsL")) + ":</span>" + typeChips + "</div></section>";
  const access = '<div class="note" style="margin-top:12px">' + icon(roleOk ? "shield" : "alert", 15) + "<span>" +
    esc(sx(roleOk ? "roleOk" : "roleNo")) + " · <b>" + esc(typeof Tenancy !== "undefined" ? Tenancy.roles[role][APP.lang] || role : role) + "</b></span></div>";
  const ceiling = '<div class="note" style="margin-top:10px">' + icon("info", 15) + "<span>" + esc(sx("ceiling")) + "</span></div>";
  const results = '<div id="sx-res" style="margin-top:14px">' + sxResultsHTML(res) + "</div>";
  return head + box + results + sxRecordsCard() + access + ceiling;
}

function sxRenderResults() {
  const host = document.getElementById("sx-res");
  if (host) host.innerHTML = sxResultsHTML(SEARCHX.query(sxRecords(), SX_UI.q, sxCtx()));
  const sug = document.getElementById("sx-sug");
  if (sug) sug.innerHTML = sxSuggestHTML();
}

document.addEventListener("input", function (e) {
  if (!e.target || e.target.id !== "sxq") return;
  SX_UI.q = e.target.value;
  sxRenderResults();
});

document.addEventListener("click", function (e) {
  const el = e.target.closest ? e.target.closest("[data-act^='sx-']") : null;
  if (!el) return;
  const act = el.dataset.act;
  if (act === "sx-type") { SX_UI.type = el.dataset.v || ""; renderPage(); }
  else if (act === "sx-scope") { SX_UI.scope = el.dataset.v || "all"; renderPage(); }
  else if (act === "sx-clear") { SX_UI.q = ""; SX_UI.type = ""; SX_UI.scope = "all"; renderPage("sxq"); }
  else if (act === "sx-pick") { SX_UI.q = el.dataset.v || ""; renderPage("sxq"); }
  else if (act === "sx-report") {
    if (typeof DB === "undefined" || !DB.add) return;
    const rec = DB.add("reports", Object.assign({ id: uid("rpt") }, sxBuildReport()));
    if (!rec) return;
    toast(sx("genDone"));
    renderPage();
  }
});

/* one shortcut from anywhere in the platform: Ctrl+K (Cmd+K on a Mac) opens the
   search screen and puts the caret in the box */
document.addEventListener("keydown", function (e) {
  if (!(e.ctrlKey || e.metaKey) || String(e.key).toLowerCase() !== "k") return;
  e.preventDefault();
  if ((location.hash || "").indexOf("#/search") !== 0) { location.hash = "#/search"; }
  /* the hash change renders the screen, so the caret goes in after that render */
  setTimeout(function () { const i = document.getElementById("sxq"); if (i) i.focus(); }, 0);
});
