/* 9.17 NEXORA ecosystem & marketplace - the part that works on this device.

   A catalogue that ships with the app, a manifest any extension describes itself with,
   a review that has to happen before anything is installed, permissions granted one by
   one, and an install that really adds something to this company's records (tasks, a
   workflow, a procedure or a note) and can be taken away again exactly.

   What needs a server: publishing to a public marketplace, a catalogue that lives
   outside this device, and running third-party code. Nothing from outside runs here:
   a manifest is data, it is validated, and the user approves every permission. */
const MKX = (function () {
  const CATS = ["apps", "business", "automation", "agents", "analytics", "industry", "devtools", "partner"];
  const PERMS = ["read.tasks", "write.tasks", "read.crm", "write.crm", "read.finance", "read.hr", "read.docs", "write.workflows", "read.analytics"];
  const KINDS = ["none", "tasks", "workflow", "procedure", "note"];
  const CAT_LABEL = {
    apps: { ar: "تطبيقات وإضافات", en: "Apps & add-ons" },
    business: { ar: "قوالب أعمال", en: "Business templates" },
    automation: { ar: "قوالب أتمتة", en: "Automation templates" },
    agents: { ar: "وكلاء ذكاء اصطناعي", en: "AI agents" },
    analytics: { ar: "أدوات تحليل", en: "Analytics tools" },
    industry: { ar: "حلول صناعات", en: "Industry solutions" },
    devtools: { ar: "أدوات المطورين", en: "Developer tools" },
    partner: { ar: "خدمات الشركاء", en: "Partner services" }
  };
  const PERM_LABEL = {
    "read.tasks": { ar: "قراءة المهام", en: "Read tasks" },
    "write.tasks": { ar: "إضافة وتعديل المهام", en: "Add and edit tasks" },
    "read.crm": { ar: "قراءة العملاء", en: "Read customers" },
    "write.crm": { ar: "إضافة وتعديل العملاء", en: "Add and edit customers" },
    "read.finance": { ar: "قراءة المالية", en: "Read finance" },
    "read.hr": { ar: "قراءة الموارد البشرية", en: "Read HR" },
    "read.docs": { ar: "قراءة المستندات والمعرفة", en: "Read documents and knowledge" },
    "write.workflows": { ar: "إنشاء مسارات عمل", en: "Create workflows" },
    "read.analytics": { ar: "قراءة التحليلات", en: "Read analytics" }
  };
  const KIND_LABEL = {
    none: { ar: "مفيش محتوى بيتضاف", en: "Adds no records" },
    tasks: { ar: "مهام", en: "Tasks" },
    workflow: { ar: "مسار عمل", en: "A workflow" },
    procedure: { ar: "إجراء", en: "A procedure" },
    note: { ar: "ملاحظة معرفة", en: "A knowledge note" }
  };

  /* The starter catalogue. Every entry carries the real content its install adds; none of
     them runs code, and each one says which permissions it needs. */
  const CATALOG = [
    { id: "mx-datacheck", cat: "apps", kind: "note", ver: "1.0.0", provider: "NEXORA", perms: ["read.tasks", "read.crm"],
      name: { ar: "فاحص صحة البيانات", en: "Data health check" },
      desc: { ar: "طريقة فحص أسبوعية لصحة السجلات: خانات فاضية، تواريخ عدّت، وروابط مكسورة.", en: "A weekly method for checking record health: empty fields, passed dates, broken links." },
      items: [{ title: { ar: "فحص صحة البيانات: الطريقة", en: "Data health check: the method" },
        body: { ar: "١) افتح كل قائمة وعدّ الخانات الفاضية في الحقول اللي بتعتمد عليها. ٢) راجع التواريخ اللي عدّت ومازالت مفتوحة. ٣) راجع الروابط بين السجلات (عميل بلا فاتورة، مهمة بلا مسؤول). ٤) اكتب عدد كل نوع في ملاحظة الأسبوع. ٥) ابدأ بأكبر عدد.", en: "1) Open each list and count the empty fields in the ones you depend on. 2) Review passed dates that are still open. 3) Review the links between records (a customer with no invoice, a task with no owner). 4) Write each count in the week's note. 5) Start with the biggest." } }] },
    { id: "mx-launch", cat: "business", kind: "tasks", ver: "1.0.0", provider: "NEXORA", perms: ["write.tasks"],
      name: { ar: "حزمة إطلاق منتج", en: "Product launch pack" },
      desc: { ar: "خمس مهام إطلاق جاهزة، بتتضاف على المهام عندك وبتمسح لوحدها لو شلت الحزمة.", en: "Five ready launch tasks that land in your tasks and are removed again when you uninstall." },
      items: [
        { title: { ar: "حدّد الوعد الأساسي للمنتج", en: "Settle the product's one promise" }, desc: { ar: "جملة واحدة: لمين، وبتحل إيه.", en: "One sentence: for whom, and what it solves." } },
        { title: { ar: "اكتب سعر البداية وسببه", en: "Write the starting price and why" }, desc: { ar: "السعر والتكلفة والهامش في سطر واحد.", en: "Price, cost and margin on one line." } },
        { title: { ar: "جهّز صفحة الشرح", en: "Prepare the explainer page" }, desc: { ar: "الوعد، والدليل، والسعر، وزرار واحد.", en: "The promise, the proof, the price, one button." } },
        { title: { ar: "اختار أول عشر عملاء", en: "Pick the first ten customers" }, desc: { ar: "أسماء حقيقية من سجلاتك، مش قائمة عامة.", en: "Real names from your records, not a generic list." } },
        { title: { ar: "حدّد مقياس نجاح الأسبوع الأول", en: "Set the first week's success measure" }, desc: { ar: "رقم واحد تقيسه بعد سبعة أيام.", en: "One number you measure after seven days." } }
      ] },
    { id: "mx-onboard", cat: "automation", kind: "workflow", ver: "1.0.0", provider: "NEXORA", perms: ["read.crm", "write.tasks", "write.workflows"],
      name: { ar: "مسار تهيئة عميل جديد", en: "New customer onboarding path" },
      desc: { ar: "مسار عمل بأربع خطوات: مهمة ترحيب، تعيين مسؤول، إشعار، وموافقة قبل التسليم.", en: "A four-step workflow: a welcome task, an owner, a notification, and an approval before handover." },
      items: [
        { kind: "task", title: "ترحيب بالعميل: {name}", cond: { field: "", op: "eq", value: "" } },
        { kind: "assign", owner: "", cond: { field: "", op: "eq", value: "" } },
        { kind: "notify", text: "العميل {name} اتضاف، والتهيئة بدأت.", cond: { field: "", op: "eq", value: "" } },
        { kind: "approval", text: "التسليم للعميل {name} محتاج موافقة.", cond: { field: "", op: "eq", value: "" } }
      ] },
    { id: "mx-agent-brief", cat: "agents", kind: "note", ver: "1.0.0", provider: "NEXORA", perms: ["read.docs"],
      name: { ar: "ورقة تعليمات وكيل التشغيل", en: "Ops agent instruction sheet" },
      desc: { ar: "صيغة موجز واضحة تسلّمها لأي وكيل: الهدف، الحدود، والمخرَج المطلوب.", en: "A clear brief format to hand any agent: the goal, the limits, the output you want." },
      items: [{ title: { ar: "موجز الوكيل: الصيغة", en: "The agent brief: the format" },
        body: { ar: "الهدف في سطر. الحدود: إيه اللي ممنوع (ينشر، يبعت، يعدّل). المصدر: منين يقرأ. المخرَج: شكل النتيجة. معيار القبول: إزاي تعرف إنها صح. لو الوكيل مالوش معيار قبول، متقبلش النتيجة.", en: "The goal in one line. The limits: what it may not do (publish, send, edit). The source: where it reads. The output: the shape of the result. The acceptance test: how you know it is right. If an agent has no acceptance test, do not accept the result." } }] },
    { id: "mx-cohort", cat: "analytics", kind: "note", ver: "1.0.0", provider: "NEXORA", perms: ["read.finance", "read.analytics"],
      name: { ar: "تحليل الأفواج", en: "Cohort analysis" },
      desc: { ar: "طريقة تقسيم العملاء بأفواج حسب شهر أول شراء وقياس البقاء.", en: "A method for grouping customers into cohorts by first purchase month and measuring retention." },
      items: [{ title: { ar: "تحليل الأفواج: الخطوات", en: "Cohort analysis: the steps" },
        body: { ar: "١) حط كل عميل في فوج = شهر أول فاتورة. ٢) لكل فوج احسب عدد العملاء اللي اشتروا تاني في الشهر ١، ٢، ٣. ٣) النسبة = اللي رجع ÷ حجم الفوج. ٤) قارن الأفواج مش المتوسط الكلي. ٥) الفوج اللي بيرجع أكتر: اكتب سببه في ملاحظة.", en: "1) Put every customer in a cohort = the month of their first invoice. 2) For each cohort count the customers who bought again in month 1, 2, 3. 3) The rate = returned / cohort size. 4) Compare cohorts, not the overall average. 5) For the cohort that returns most, write down why." } }] },
    { id: "mx-retail-playbook", cat: "industry", kind: "procedure", ver: "1.0.0", provider: "NEXORA", perms: ["write.tasks"],
      name: { ar: "دليل فتح فرع تجزئة", en: "Retail branch opening playbook" },
      desc: { ar: "إجراء فتح فرع: من اختيار الموقع لحد أول جرد، بخطوات مكتوبة.", en: "A branch opening procedure: from site choice to the first stock count, written out step by step." },
      items: [{ area: { ar: "التشغيل", en: "Operations" },
        steps: { ar: "١) قيّم الموقع بالمارة في ٣ أوقات مختلفة. ٢) احسب الإيجار كنسبة من مبيعات متوقعة متحفظة. ٣) جهّز قائمة تجهيزات بأرقام. ٤) عيّن مسؤول الفرع قبل الافتتاح بأسبوعين. ٥) أول جرد في يوم الافتتاح نفسه. ٦) راجع الأرقام بعد ٣٠ يوم وقرر الاستمرار أو التعديل.", en: "1) Assess the site with footfall at three different times. 2) Work out rent as a share of a conservative sales estimate. 3) Prepare an equipment list with numbers. 4) Appoint the branch manager two weeks before opening. 5) First stock count on opening day itself. 6) Review the numbers after 30 days and decide to continue or change." } }] },
    { id: "mx-manifest-doc", cat: "devtools", kind: "note", ver: "1.0.0", provider: "NEXORA", perms: ["read.docs"],
      name: { ar: "كيف تكتب بيان إضافة", en: "How to write an extension manifest" },
      desc: { ar: "البيان اللي بيوصف إضافة: الحقول المطلوبة، والصلاحيات المتاحة.", en: "The manifest that describes an extension: the required fields and the permissions available." },
      items: [{ title: { ar: "بيان الإضافة: الحقول", en: "Extension manifest: the fields" },
        body: { ar: "id: حروف صغيرة وأرقام وشرطات. name: اسم بلغتين. version: مثل 1.0.0. category: واحدة من الثمانية. kind: none أو tasks أو workflow أو procedure أو note. permissions: من القائمة المتاحة بس. items: المحتوى اللي بيتضاف، ولازم يكون موجود لو النوع مش none.", en: "id: lowercase letters, digits and dashes. name: a name in both languages. version: like 1.0.0. category: one of the eight. kind: none, tasks, workflow, procedure or note. permissions: only from the available list. items: the content that gets added, and it is required unless the kind is none." } }] },
    { id: "mx-partner-onboard", cat: "partner", kind: "procedure", ver: "1.0.0", provider: "NEXORA", perms: ["write.crm"],
      name: { ar: "تهيئة شريك", en: "Partner onboarding" },
      desc: { ar: "إجراء استقبال شريك: نطاق الاتفاق، المسؤول، والتقييم بعد ٩٠ يوم.", en: "A partner intake procedure: the agreed scope, the owner, and the 90-day review." },
      items: [{ area: { ar: "الشراكات", en: "Partnerships" },
        steps: { ar: "١) اكتب نطاق الاتفاق في فقرة واحدة. ٢) حدّد مسؤول واحد من كل جهة بالاسم. ٣) حدّد المخرَج الأول وتاريخه. ٤) سجّل الشريك كعميل بنوع شريك. ٥) تقييم بعد ٩٠ يوم: كمّل، عدّل، أو اقفل.", en: "1) Write the agreed scope in one paragraph. 2) Name one owner on each side. 3) Fix the first deliverable and its date. 4) Record the partner as a customer of type partner. 5) Review after 90 days: continue, change, or close." } }] }
  ];

  const local = function (data) { return Array.isArray(data && data.mxManifests) ? data.mxManifests : []; };
  const installs = function (data) { return Array.isArray(data && data.mxExt) ? data.mxExt : []; };

  function all(data) { return CATALOG.concat(local(data)); }
  function byId(id, data) { return all(data).filter(function (x) { return x.id === id; })[0] || null; }
  function manifestOf(x) {
    return { id: x.id, name: x.name, version: x.ver || x.version, category: x.cat, provider: x.provider || "", permissions: (x.perms || []).slice(), kind: x.kind, items: x.items || [] };
  }
  /* a manifest that came from outside has to prove it is well formed before it is even
     offered for review, and every reason is named so the screen can say which field */
  function validate(m) {
    const errs = [];
    const id = String((m && m.id) || "").trim();
    if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(id)) errs.push({ field: "id", reason: "id" });
    const nm = m && m.name;
    if (!nm || !String(nm.ar || "").trim() || !String(nm.en || "").trim()) errs.push({ field: "name", reason: "name" });
    if (!m || CATS.indexOf(m.category) === -1) errs.push({ field: "category", reason: "category" });
    if (!m || !/^\d+\.\d+\.\d+$/.test(String(m.version || ""))) errs.push({ field: "version", reason: "version" });
    if (!m || KINDS.indexOf(m.kind) === -1) errs.push({ field: "kind", reason: "kind" });
    const perms = (m && Array.isArray(m.permissions)) ? m.permissions : null;
    if (!perms || !perms.length) errs.push({ field: "permissions", reason: "perms" });
    else {
      const bad = perms.filter(function (p) { return PERMS.indexOf(p) === -1; });
      if (bad.length) errs.push({ field: "permissions", reason: "permUnknown", value: bad.join(", ") });
    }
    if (m && m.kind && m.kind !== "none" && !(Array.isArray(m.items) && m.items.length)) errs.push({ field: "items", reason: "items" });
    return { ok: errs.length === 0, errors: errs };
  }
  /* what the review screen asks the user to allow, one line per permission */
  function reviewOf(x) {
    const perms = (x.perms || []).map(function (p) { return { key: p, label: PERM_LABEL[p] || { ar: p, en: p } }; });
    return {
      perms: perms,
      kindLabel: KIND_LABEL[x.kind] || KIND_LABEL.none,
      adds: (x.items || []).length,
      writes: x.kind === "tasks" ? "tasks" : x.kind === "workflow" ? "workflows" : x.kind === "procedure" ? "procedures" : x.kind === "note" ? "notes" : ""
    };
  }
  /* the records an install really adds, as data the caller writes through the store */
  function effectRecords(x, newId) {
    const out = [];
    const mk = newId || function (p) { return p + "-" + Math.random().toString(36).slice(2, 8); };
    const nm = x.name || { ar: "", en: "" };
    (x.items || []).forEach(function (it, i) {
      if (x.kind === "tasks") {
        out.push({ coll: "tasks", rec: { id: mk("tsk"), title: (it.title && it.title.ar) || nm.ar, titleEn: (it.title && it.title.en) || nm.en, desc: (it.desc && it.desc.ar) || "", status: "todo", due: "", priority: "medium", mxId: x.id } });
      } else if (x.kind === "workflow") {
        if (i > 0) return;
        out.push({ coll: "workflows", rec: { id: mk("wf"), name: nm.ar, nameEn: nm.en, target: "customers", onError: "stop", sched: { kind: "none", time: "09:00", days: 2, lastRun: "" }, steps: (x.items || []).map(function (s) { return { kind: s.kind || "task", title: s.title || "", owner: s.owner || "", text: s.text || "", who: s.who || "", field: s.field || "", value: s.value || "", cond: s.cond || { field: "", op: "eq", value: "" } }; }), mxId: x.id } });
      } else if (x.kind === "procedure") {
        if (i > 0) return;
        out.push({ coll: "procedures", rec: { id: mk("prc"), name: nm.ar, nameEn: nm.en, area: (it.area && it.area.ar) || "", areaEn: (it.area && it.area.en) || "", stepsText: (it.steps && it.steps.ar) || "", stepsTextEn: (it.steps && it.steps.en) || "", mxId: x.id } });
      } else if (x.kind === "note") {
        if (i > 0) return;
        out.push({ coll: "notes", rec: { id: mk("nte"), title: (it.title && it.title.ar) || nm.ar, titleEn: (it.title && it.title.en) || nm.en, body: (it.body && it.body.ar) || "", bodyEn: (it.body && it.body.en) || "", tags: "marketplace", mxId: x.id, updated: new Date().toISOString() } });
      }
    });
    return out;
  }
  /* install needs every permission granted; the caller then writes the records and
     stores the install with the ids it created, so uninstall can take exactly those */
  function install(x, granted) {
    const need = x.perms || [];
    const have = Array.isArray(granted) ? granted : [];
    const missing = need.filter(function (p) { return have.indexOf(p) === -1; });
    if (missing.length) return { ok: false, error: "perm", missing: missing };
    const v = x.version ? validate({ id: x.id, name: x.name, category: x.cat, version: x.version, kind: x.kind, permissions: x.perms, items: x.items }) : { ok: true };
    if (!v.ok) return { ok: false, error: "manifest", errors: v.errors };
    return { ok: true, missing: [], granted: need.slice() };
  }
  function stateOf(id, data) {
    const rec = installs(data).filter(function (x) { return x.id === id; })[0];
    if (!rec) return "available";
    return rec.enabled === false ? "installed" : "enabled";
  }
  function can(id, perm, data) {
    const rec = installs(data).filter(function (x) { return x.id === id; })[0];
    return !!rec && rec.enabled !== false && (rec.granted || []).indexOf(perm) > -1;
  }
  function summary(data) {
    const list = installs(data);
    const byCat = {};
    CATS.forEach(function (c) { byCat[c] = 0; });
    let perms = 0, enabled = 0;
    list.forEach(function (r) {
      if (byCat[r.cat] === undefined) byCat[r.cat] = 0;
      byCat[r.cat]++;
      perms += (r.granted || []).length;
      if (r.enabled !== false) enabled++;
    });
    return { total: all(data).length, installed: list.length, enabled: enabled, perms: perms, byCat: byCat, catCount: CATS.length };
  }
  function exportSet(data) {
    return JSON.stringify({ kind: "nexora.marketplace.set", at: new Date().toISOString(), extensions: installs(data).map(function (r) { const x = byId(r.id, data); return x ? { manifest: manifestOf(x), granted: r.granted || [], enabled: r.enabled !== false } : null; }).filter(Boolean) }, null, 2);
  }
  function fromManifest(m) {
    return { id: m.id, cat: m.category, kind: m.kind, ver: m.version, provider: m.provider || "", perms: (m.permissions || []).slice(), name: m.name, desc: m.description || { ar: "", en: "" }, items: m.items || [] };
  }
  return {
    CATS: CATS, PERMS: PERMS, KINDS: KINDS, CAT_LABEL: CAT_LABEL, PERM_LABEL: PERM_LABEL, KIND_LABEL: KIND_LABEL,
    CATALOG: CATALOG, all: all, byId: byId, manifestOf: manifestOf, validate: validate, reviewOf: reviewOf,
    effectRecords: effectRecords, install: install, stateOf: stateOf, can: can, summary: summary,
    exportSet: exportSet, fromManifest: fromManifest, installs: installs
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = { MKX: MKX };
