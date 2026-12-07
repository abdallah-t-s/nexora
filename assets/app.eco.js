/* ---- mkx.js ---- */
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
  function reviewOf(x) {
    const perms = (x.perms || []).map(function (p) { return { key: p, label: PERM_LABEL[p] || { ar: p, en: p } }; });
    return {
      perms: perms,
      kindLabel: KIND_LABEL[x.kind] || KIND_LABEL.none,
      adds: (x.items || []).length,
      writes: x.kind === "tasks" ? "tasks" : x.kind === "workflow" ? "workflows" : x.kind === "procedure" ? "procedures" : x.kind === "note" ? "notes" : ""
    };
  }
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

/* ---- app.marketplace.js ---- */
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
  return head + kpis + review + '<div style="margin-top:14px"><div class="card-title">' + ecEsc(ecL("ecCatalogue")) + '</div><div class="small muted">' + ecEsc(ecL("ecCatalogueHint")) + "</div></div>" + groups + installed + manifest +
    '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + ecEsc(ecL("ecManifestHint")) + "</span></div>";
}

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
