/* ---- indx.js ---- */
const INDX = (function () {
  const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const str = (x) => String(x == null ? "" : x);
  const r2 = (n) => Math.round(num(n) * 100) / 100;
  const sumBy = (list, f) => (list || []).reduce((s, x) => s + num(f(x)), 0);
  const rows = (ctx, k) => { const d = (ctx && ctx.data) || {}; return Array.isArray(d[k]) ? d[k] : []; };
  const today = (ctx) => str((ctx && ctx.today) || new Date().toISOString().slice(0, 10));
  const pct = (a, b) => (num(b) ? r2((num(a) / num(b)) * 100) : null);
  const DONE = ["done", "closed", "complete", "completed", "canceled", "cancelled"];
  const OPEN_INV = ["sent", "overdue", "draft"];

  function parseSteps(text) {
    return str(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const m = line.match(/^(.*?)\s*[:：,،\t]\s*([0-9٠-٩][0-9٠-٩.,٫]*)\s*$/);
      if (m && m[1].trim()) return { name: m[1].trim(), targetMin: num(str(m[2]).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/٫/g, ".")) };
      const tail = line.match(/^(.*?)\s+([0-9٠-٩][0-9٠-٩.,٫]*)\s*$/);
      if (tail && tail[1].trim()) return { name: tail[1].trim(), targetMin: num(tail[2]) };
      return { name: line, targetMin: 0 };
    });
  }

  const METRICS = {
    margin: {
      ar: "هامش الربح", en: "Profit margin", unit: "pct", needs: ["invoices", "expenses"],
      f: (c) => {
        const paid = sumBy(rows(c, "invoices").filter((i) => i.status === "paid"), (i) => i.amount);
        if (!paid) return null;
        const exp = sumBy(rows(c, "expenses"), (e) => e.amount);
        return { value: r2(((paid - exp) / paid) * 100), params: { paid: r2(paid), exp: r2(exp) } };
      }
    },
    collection: {
      ar: "نسبة التحصيل", en: "Collection rate", unit: "pct", needs: ["invoices"],
      f: (c) => {
        const inv = rows(c, "invoices");
        const total = sumBy(inv, (i) => i.amount);
        if (!total) return null;
        const paid = sumBy(inv.filter((i) => i.status === "paid"), (i) => i.amount);
        return { value: pct(paid, total), params: { paid: r2(paid), total: r2(total) } };
      }
    },
    receivable: {
      ar: "المستحق من العملاء", en: "Money owed by customers", unit: "money", needs: ["invoices"],
      f: (c) => {
        const inv = rows(c, "invoices");
        if (!inv.length) return null;
        const open = inv.filter((i) => OPEN_INV.indexOf(str(i.status)) > -1);
        return { value: r2(sumBy(open, (i) => i.amount)), params: { count: open.length } };
      }
    },
    overdueAmount: {
      ar: "متأخرات فعلية", en: "Money actually overdue", unit: "money", needs: ["invoices"],
      f: (c) => {
        const t = today(c);
        const inv = rows(c, "invoices");
        if (!inv.length) return null;
        const late = inv.filter((i) => str(i.status) !== "paid" && i.due && str(i.due) < t);
        return { value: r2(sumBy(late, (i) => i.amount)), params: { count: late.length } };
      }
    },
    avgInvoice: {
      ar: "متوسط قيمة الفاتورة", en: "Average invoice value", unit: "money", needs: ["invoices"],
      f: (c) => {
        const inv = rows(c, "invoices");
        if (!inv.length) return null;
        return { value: r2(sumBy(inv, (i) => i.amount) / inv.length), params: { count: inv.length } };
      }
    },
    expenseRatio: {
      ar: "المصاريف من الإيراد", en: "Costs against revenue", unit: "pct", needs: ["invoices", "expenses"],
      f: (c) => {
        const paid = sumBy(rows(c, "invoices").filter((i) => i.status === "paid"), (i) => i.amount);
        if (!paid) return null;
        return { value: pct(sumBy(rows(c, "expenses"), (e) => e.amount), paid) };
      }
    },
    pipeline: {
      ar: "الفرص المفتوحة بالوزن", en: "Weighted open pipeline", unit: "money", needs: ["leads"],
      f: (c) => {
        const open = rows(c, "leads").filter((l) => l.stage !== "won" && l.stage !== "lost");
        if (!open.length) return null;
        return { value: r2(sumBy(open, (l) => num(l.value) * (num(l.probability) / 100))), params: { count: open.length } };
      }
    },
    winRate: {
      ar: "نسبة الفوز", en: "Win rate", unit: "pct", needs: ["leads"],
      f: (c) => {
        const decided = rows(c, "leads").filter((l) => l.stage === "won" || l.stage === "lost");
        if (!decided.length) return null;
        const won = decided.filter((l) => l.stage === "won").length;
        return { value: pct(won, decided.length), params: { won: won, decided: decided.length } };
      }
    },
    bestSource: {
      ar: "أفضل مصدر للفرص", en: "Best lead source", unit: "money", needs: ["leads"],
      f: (c) => {
        const won = rows(c, "leads").filter((l) => l.stage === "won");
        if (!won.length) return null;
        const by = {};
        won.forEach((l) => { const k = str(l.source) || "—"; by[k] = (by[k] || 0) + num(l.value); });
        const best = Object.keys(by).sort((a, b) => by[b] - by[a] || String(a).localeCompare(String(b)))[0];
        return { value: r2(by[best]), params: { source: best, count: won.length } };
      }
    },
    projectOnTime: {
      ar: "المشروعات في ميعادها", en: "Projects on schedule", unit: "pct", needs: ["projects"],
      f: (c) => {
        const ps = rows(c, "projects");
        if (!ps.length) return null;
        const t = today(c);
        const late = ps.filter((p) => DONE.indexOf(str(p.status)) === -1 && p.end && str(p.end) < t);
        return { value: pct(ps.length - late.length, ps.length), params: { late: late.length, total: ps.length } };
      }
    },
    budgetUse: {
      ar: "استهلاك الميزانية", en: "Budget used", unit: "pct", needs: ["projects"],
      f: (c) => {
        const ps = rows(c, "projects").filter((p) => num(p.budget) > 0);
        if (!ps.length) return null;
        return { value: pct(sumBy(ps, (p) => p.spent), sumBy(ps, (p) => p.budget)), params: { count: ps.length } };
      }
    },
    defectRate: {
      ar: "نسبة العيوب", en: "Defect rate", unit: "pct", needs: ["opsRuns"],
      f: (c) => {
        const runs = rows(c, "opsRuns");
        const units = sumBy(runs, (r) => r.quantity);
        if (!units) return null;
        const defects = sumBy(runs, (r) => Math.min(num(r.defectQty), num(r.quantity)));
        return { value: r2((defects / units) * 100), params: { units: r2(units), defects: r2(defects) } };
      }
    },
    throughput: {
      ar: "الإنتاج في الساعة", en: "Units per hour", unit: "ratio", needs: ["opsRuns"],
      f: (c) => {
        const runs = rows(c, "opsRuns");
        const units = sumBy(runs, (r) => r.quantity);
        const min = sumBy(runs, (r) => sumBy(Array.isArray(r.stageMin) ? r.stageMin : [], (m) => m));
        if (!units || !min) return null;
        return { value: r2(units / (min / 60)), params: { units: r2(units), minutes: r2(min) } };
      }
    },
    stockCover: {
      ar: "تغطية المخزون", en: "Stock cover", unit: "days", needs: ["inventory"],
      f: (c) => {
        const items = rows(c, "inventory").filter((i) => num(i.demand) > 0);
        if (!items.length) return null;
        const cover = sumBy(items, (i) => (num(i.qty) / (num(i.demand) / 365)));
        return { value: r2(cover / items.length), params: { items: items.length } };
      }
    },
    belowReorder: {
      ar: "أصناف عند حد الطلب", en: "Items at their reorder point", unit: "count", needs: ["inventory"],
      f: (c) => {
        const items = rows(c, "inventory");
        if (!items.length) return null;
        return { value: items.filter((i) => num(i.qty) <= num(i.reorder)).length, params: { total: items.length } };
      }
    },
    stockValue: {
      ar: "قيمة المخزون", en: "Stock value", unit: "money", needs: ["inventory"],
      f: (c) => {
        const items = rows(c, "inventory");
        if (!items.length) return null;
        return { value: r2(sumBy(items, (i) => num(i.qty) * num(i.cost))), params: { items: items.length } };
      }
    },
    attendance: {
      ar: "الحضور", en: "Attendance", unit: "pct", needs: ["attendance"],
      f: (c) => {
        const reg = rows(c, "attendance");
        if (!reg.length) return null;
        const present = reg.filter((a) => str(a.status) === "present" || str(a.status) === "late" || a.in).length;
        return { value: pct(present, reg.length), params: { days: reg.length } };
      }
    },
    lateShare: {
      ar: "نسبة التأخير", en: "Late arrivals", unit: "pct", needs: ["attendance"],
      f: (c) => {
        const reg = rows(c, "attendance");
        if (!reg.length) return null;
        return { value: pct(reg.filter((a) => str(a.status) === "late").length, reg.length), params: { days: reg.length } };
      }
    },
    loadPerPerson: {
      ar: "المهام المفتوحة للفرد", en: "Open tasks per person", unit: "ratio", needs: ["tasks", "employees"],
      f: (c) => {
        const people = rows(c, "employees").length;
        if (!people) return null;
        const open = rows(c, "tasks").filter((t) => DONE.indexOf(str(t.status)) === -1);
        return { value: r2(open.length / people), params: { open: open.length, people: people } };
      }
    },
    topCustomerShare: {
      ar: "حصة أكبر عميل", en: "Largest customer share", unit: "pct", needs: ["invoices"],
      f: (c) => {
        const inv = rows(c, "invoices");
        const total = sumBy(inv, (i) => i.amount);
        if (!total) return null;
        const by = {};
        inv.forEach((i) => { const k = str(i.customer) || "—"; by[k] = (by[k] || 0) + num(i.amount); });
        const best = Object.keys(by).sort((a, b) => by[b] - by[a])[0];
        return { value: pct(by[best], total), params: { customer: best } };
      }
    },
    repeatCustomers: {
      ar: "عملاء متكررون", en: "Repeat customers", unit: "pct", needs: ["invoices"],
      f: (c) => {
        const inv = rows(c, "invoices");
        if (!inv.length) return null;
        const by = {};
        inv.forEach((i) => { const k = str(i.customer) || "—"; by[k] = (by[k] || 0) + 1; });
        const names = Object.keys(by);
        return { value: pct(names.filter((k) => by[k] > 1).length, names.length), params: { customers: names.length } };
      }
    },
    next7: {
      ar: "مواعيد الأسبوع القادم", en: "Appointments in the next 7 days", unit: "count", needs: ["appointments"],
      f: (c) => {
        const all = rows(c, "appointments");
        if (!all.length) return null;
        const t = today(c);
        const end = new Date(Date.parse(t + "T00:00:00") + 7 * 864e5).toISOString().slice(0, 10);
        const list = all.filter((a) => a.date && str(a.date) >= t && str(a.date) <= end);
        return { value: list.length, params: { from: t, to: end } };
      }
    },
    cashCover: {
      ar: "أيام تغطية المستحقات", en: "Days the receivable covers", unit: "days", needs: ["invoices", "expenses"],
      f: (c) => {
        const exp = sumBy(rows(c, "expenses"), (e) => e.amount);
        if (!exp) return null;
        const open = sumBy(rows(c, "invoices").filter((i) => OPEN_INV.indexOf(str(i.status)) > -1), (i) => i.amount);
        const months = 6;
        return { value: r2(open / (exp / months / 30)), params: { receivable: r2(open), monthlyCost: r2(exp / months) } };
      }
    },
    openPO: {
      ar: "أوامر شراء مفتوحة", en: "Open purchase orders", unit: "count", needs: ["purchases"],
      f: (c) => {
        const po = rows(c, "purchases");
        if (!po.length) return null;
        const open = po.filter((p) => str(p.status) !== "received" && str(p.status) !== "closed" && str(p.status) !== "cancelled");
        return { value: open.length, params: { total: po.length } };
      }
    },
    activeProjects: {
      ar: "مشروعات جارية", en: "Active projects", unit: "count", needs: ["projects"],
      f: (c) => {
        const ps = rows(c, "projects");
        if (!ps.length) return null;
        return { value: ps.filter((p) => DONE.indexOf(str(p.status)) === -1).length, params: { total: ps.length } };
      }
    },
    openTasks: {
      ar: "مهام مفتوحة", en: "Open tasks", unit: "count", needs: ["tasks"],
      f: (c) => {
        const ts = rows(c, "tasks");
        if (!ts.length) return null;
        return { value: ts.filter((t) => DONE.indexOf(str(t.status)) === -1).length, params: { total: ts.length } };
      }
    },
    people: {
      ar: "الفريق", en: "Team", unit: "count", needs: ["employees"],
      f: (c) => {
        const es = rows(c, "employees");
        if (!es.length) return null;
        return { value: es.length, params: { active: es.filter((e) => str(e.status) === "active").length } };
      }
    }
  };

  const INDUSTRIES = [
    {
      id: "software", ar: "البرمجة والتكنولوجيا", en: "Software & technology", icon: "code",
      kpis: ["margin", "collection", "projectOnTime", "loadPerPerson", "activeProjects"],
      gap: { ar: "الإيراد الشهري المتكرر", en: "Monthly recurring revenue", needs: ["subscriptions"], why: { ar: "بيحتاج سجلات اشتراكات", en: "needs subscription records" } },
      processes: [
        { ar: "إصدار نسخة", en: "Release a version", steps: "تجميد النطاق: 45\nمراجعة الكود: 90\nاختبارات آلية: 60\nاختبار قبول: 90\nنشر مرحلي: 30\nإطلاق ومراقبة: 60" , stepsEn: "Freeze the scope: 45\nCode review: 90\nAutomated tests: 60\nAcceptance test: 90\nStaged deploy: 30\nRelease and monitor: 60" },
        { ar: "استقبال بلاغ عطل", en: "Handle a bug report", steps: "تسجيل البلاغ: 10\nإعادة الإنتاج: 40\nتشخيص السبب: 60\nإصلاح: 90\nمراجعة واختبار: 45\nإبلاغ العميل: 10" , stepsEn: "Log the report: 10\nReproduce: 40\nDiagnose the cause: 60\nFix: 90\nReview and test: 45\nTell the customer: 10" },
        { ar: "تسليم ميزة لعميل", en: "Deliver a feature to a customer", steps: "تحليل الطلب: 60\nتصميم الحل: 90\nتنفيذ: 240\nمراجعة نظير: 45\nتسليم وتدريب: 60" , stepsEn: "Analyse the request: 60\nDesign the solution: 90\nBuild: 240\nPeer review: 45\nDeliver and train: 60" }
      ],
      checklist: [
        { ar: "حدّد المنتج أو الخدمة اللي بتبيعها وسعرها", en: "Name the product you sell and its price" },
        { ar: "سجّل أول ٣ عملاء محتملين في الفرص", en: "Record your first three prospects as opportunities" },
        { ar: "اكتب إجراء إصدار النسخة عندك", en: "Write your own release procedure" },
        { ar: "سجّل مشروعك الحالي بميزانيته", en: "Record your current project with its budget" },
        { ar: "حدّد الالتزامات التعاقدية مع العميل", en: "Set the commitments you owe each customer" },
        { ar: "اربط مستودع الكود بقناة الإصدار", en: "Link your code repository to a release channel" }
      ]
    },
    {
      id: "marketing", ar: "التسويق والإعلان", en: "Marketing & advertising", icon: "trend",
      kpis: ["pipeline", "winRate", "bestSource", "expenseRatio", "margin"],
      gap: { ar: "تكلفة اكتساب العميل", en: "Customer acquisition cost", needs: ["campaigns"], why: { ar: "بيحتاج سجلات حملات ومصاريفها", en: "needs campaign records and their spend" } },
      processes: [
        { ar: "إطلاق حملة", en: "Launch a campaign", steps: "تحديد الهدف والجمهور: 60\nكتابة الرسالة: 90\nتجهيز الأصول: 120\nموافقة العميل: 30\nإطلاق: 30\nمراجعة أول ٤٨ ساعة: 45" , stepsEn: "Set the goal and audience: 60\nWrite the message: 90\nPrepare the assets: 120\nClient approval: 30\nLaunch: 30\nReview the first 48 hours: 45" },
        { ar: "تسليم عرض لعميل", en: "Pitch a client", steps: "تحليل احتياج العميل: 45\nبناء العرض: 120\nتسعير: 30\nتقديم: 60\nمتابعة: 15" , stepsEn: "Analyse the client's need: 45\nBuild the proposal: 120\nPrice it: 30\nPresent: 60\nFollow up: 15" },
        { ar: "تقرير أداء شهري", en: "Monthly performance report", steps: "جمع الأرقام: 60\nتحليل المصادر: 45\nكتابة التقرير: 90\nمراجعة: 30" , stepsEn: "Collect the numbers: 60\nAnalyse the sources: 45\nWrite the report: 90\nReview: 30" }
      ],
      checklist: [
        { ar: "سجّل مصادر الفرص عندك", en: "Record the sources of your opportunities" },
        { ar: "اربط كل فرصة بعميل", en: "Tie every opportunity to a customer" },
        { ar: "حدّد ميزانية شهرية للتسويق", en: "Set a monthly marketing budget" },
        { ar: "سجّل قيمة كل عرض وميعاد قراره", en: "Record each proposal's value and decision date" },
        { ar: "اكتب إجراء إطلاق الحملة", en: "Write your campaign launch procedure" },
        { ar: "راجع نسبة الفوز شهريًا", en: "Review your win rate every month" }
      ]
    },
    {
      id: "consulting", ar: "الاستشارات", en: "Consulting", icon: "briefcase",
      kpis: ["margin", "receivable", "projectOnTime", "loadPerPerson", "avgInvoice"],
      gap: { ar: "الساعات القابلة للفوترة", en: "Billable hours", needs: ["timesheets"], why: { ar: "بيحتاج سجلات أوقات", en: "needs timesheet records" } },
      processes: [
        { ar: "تسليم مشروع استشاري", en: "Deliver a consulting engagement", steps: "تشخيص الوضع: 240\nتحليل: 480\nتوصيات: 240\nتقديم للعميل: 120\nمتابعة التنفيذ: 180" , stepsEn: "Diagnose: 240\nAnalyse: 480\nRecommendations: 240\nPresent to the client: 120\nFollow the execution: 180" },
        { ar: "استقبال عميل جديد", en: "Onboard a new client", steps: "عقد ونطاق: 60\nتعريف الفريق: 30\nخطة العمل: 90\nتحديد نقاط المتابعة: 30" , stepsEn: "Contract and scope: 60\nIntroduce the team: 30\nWork plan: 90\nAgree the checkpoints: 30" },
        { ar: "مراجعة ربع سنوية", en: "Quarterly review", steps: "جمع النتائج: 60\nمقارنة بالخطة: 60\nتقرير: 90\nاجتماع: 60" , stepsEn: "Collect the results: 60\nCompare with the plan: 60\nReport: 90\nMeeting: 60" }
      ],
      checklist: [
        { ar: "سجّل عملاءك ومشروعاتهم", en: "Record your clients and their engagements" },
        { ar: "حدّد سعر الساعة أو قيمة المشروع", en: "Set an hourly rate or a project price" },
        { ar: "اكتب نطاق العمل لكل عميل", en: "Write the scope for each client" },
        { ar: "تابع المستحقات أسبوعيًا", en: "Chase what you are owed every week" },
        { ar: "سجّل مهام كل مشروع", en: "Record the tasks of each engagement" },
        { ar: "قارن المصاريف بالإيراد شهريًا", en: "Compare costs to revenue every month" }
      ]
    },
    {
      id: "construction", ar: "المقاولات والإنشاءات", en: "Contracting & construction", icon: "layers",
      kpis: ["budgetUse", "projectOnTime", "receivable", "openPO", "defectRate"],
      gap: { ar: "أوامر التغيير", en: "Change orders", needs: ["changeOrders"], why: { ar: "بيحتاج سجلات أوامر تغيير", en: "needs change-order records" } },
      processes: [
        { ar: "استلام موقع جديد", en: "Take over a site", steps: "معاينة: 120\nمطابقة المخططات: 90\nتسليم الموقع: 60\nتسجيل الملاحظات: 45" , stepsEn: "Survey: 120\nCheck the drawings: 90\nHand over the site: 60\nRecord the notes: 45" },
        { ar: "صب خرسانة", en: "Concrete pour", steps: "تجهيز الشدة: 240\nحديد التسليح: 180\nفحص قبل الصب: 30\nصب: 120\nمعالجة: 60" , stepsEn: "Set the formwork: 240\nRebar: 180\nInspection before the pour: 30\nPour: 120\nCuring: 60" },
        { ar: "تسليم مرحلة للاستشاري", en: "Hand a stage to the consultant", steps: "فحص داخلي: 90\nتصحيح الملاحظات: 120\nطلب فحص: 15\nتسليم: 30" , stepsEn: "Internal inspection: 90\nFix the notes: 120\nRequest an inspection: 15\nHand over: 30" }
      ],
      checklist: [
        { ar: "سجّل كل مشروع بميزانيته وتاريخ تسليمه", en: "Record every project with its budget and handover date" },
        { ar: "حدّد أوامر الشراء للموردين", en: "Raise purchase orders for your suppliers" },
        { ar: "سجّل نسبة الإنجاز شهريًا", en: "Record progress every month" },
        { ar: "تابع مستحقاتك من المالك", en: "Track what the client owes you" },
        { ar: "سجّل العيوب في كل مرحلة", en: "Record defects at each stage" },
        { ar: "احفظ عقود الموردين كملفات", en: "Keep supplier contracts as files" }
      ]
    },
    {
      id: "manufacturing", ar: "التصنيع", en: "Manufacturing", icon: "box",
      kpis: ["defectRate", "throughput", "belowReorder", "stockCover", "margin"],
      gap: { ar: "كفاءة المعدات الكلية", en: "Overall equipment effectiveness", needs: ["machineLogs"], why: { ar: "بيحتاج سجلات توقف المعدات", en: "needs machine downtime records" } },
      processes: [
        { ar: "تشغيل خط إنتاج", en: "Run a production line", steps: "تجهيز الخط: 30\nضبط الماكينة: 45\nتشغيل: 240\nفحص جودة: 30\nتنظيف وإغلاق: 30" , stepsEn: "Set up the line: 30\nMachine setting: 45\nRun: 240\nQuality check: 30\nClean and close: 30" },
        { ar: "استلام مواد خام", en: "Receive raw material", steps: "فحص المستندات: 15\nعد وفحص: 45\nتسجيل في المخزون: 20\nتخزين: 30" , stepsEn: "Check the documents: 15\nCount and inspect: 45\nRecord in inventory: 20\nStore: 30" },
        { ar: "صيانة وقائية", en: "Preventive maintenance", steps: "جدولة: 15\nفحص: 60\nاستبدال قطع: 90\nاختبار تشغيل: 30" , stepsEn: "Schedule: 15\nInspect: 60\nReplace parts: 90\nTest run: 30" }
      ],
      checklist: [
        { ar: "سجّل أصنافك وحدود إعادة الطلب", en: "Record your items and their reorder points" },
        { ar: "اكتب إجراء التشغيل بزمن معياري لكل خطوة", en: "Write the run procedure with a standard time per step" },
        { ar: "سجّل أول تشغيل بعدد الوحدات والعيوب", en: "Record your first run with units and defects" },
        { ar: "حدّد موردين وبدائل", en: "Name your suppliers and their alternatives" },
        { ar: "راقب نسبة العيوب أسبوعيًا", en: "Watch the defect rate every week" },
        { ar: "احسب تغطية المخزون لأهم صنف", en: "Work out stock cover for your main item" }
      ]
    },
    {
      id: "trade", ar: "التجارة والتوزيع", en: "Trade & distribution", icon: "cart",
      kpis: ["stockValue", "stockCover", "belowReorder", "collection", "margin"],
      gap: { ar: "معدل دوران البيع", en: "Sell-through rate", needs: ["posSales"], why: { ar: "بيحتاج سجلات مبيعات نقاط البيع", en: "needs point-of-sale records" } },
      processes: [
        { ar: "استلام شحنة من مورد", en: "Receive a supplier shipment", steps: "مطابقة أمر الشراء: 15\nعد واستلام: 60\nفحص تلف: 30\nتسجيل في المخزون: 20" , stepsEn: "Match the purchase order: 15\nCount and receive: 60\nCheck for damage: 30\nRecord in inventory: 20" },
        { ar: "تنفيذ طلب عميل", en: "Fulfil a customer order", steps: "تأكيد الطلب: 10\nتجهيز: 30\nتغليف: 20\nشحن: 45\nإثبات تسليم: 10" , stepsEn: "Confirm the order: 10\nPick: 30\nPack: 20\nShip: 45\nProof of delivery: 10" },
        { ar: "جرد دوري", en: "Periodic stock count", steps: "تجهيز قوائم الجرد: 30\nعد فعلي: 240\nمطابقة الفروق: 60\nتسوية: 30" , stepsEn: "Prepare the count sheets: 30\nCount: 240\nReconcile the differences: 60\nAdjust: 30" }
      ],
      checklist: [
        { ar: "سجّل أصنافك بأسعار التكلفة والبيع", en: "Record your items with cost and sale prices" },
        { ar: "حدّد حد إعادة الطلب لكل صنف", en: "Set a reorder point for every item" },
        { ar: "سجّل الموردين وأوامر الشراء", en: "Record your suppliers and purchase orders" },
        { ar: "تابع المستحقات من العملاء", en: "Track what customers owe you" },
        { ar: "اعمل جرد افتتاحي", en: "Take an opening stock count" },
        { ar: "احسب تغطية المخزون لكل صنف", en: "Work out stock cover per item" }
      ]
    },
    {
      id: "logistics", ar: "النقل واللوجستيات", en: "Transport & logistics", icon: "truck",
      kpis: ["projectOnTime", "openPO", "expenseRatio", "collection", "defectRate"],
      gap: { ar: "التسليم في الميعاد", en: "On-time delivery", needs: ["shipments"], why: { ar: "بيحتاج سجلات شحنات", en: "needs shipment records" } },
      processes: [
        { ar: "تجهيز شحنة", en: "Prepare a shipment", steps: "تجميع: 45\nتغليف: 60\nمستندات: 20\nتحميل: 30\nتسليم للسائق: 15" , stepsEn: "Consolidate: 45\nPack: 60\nDocuments: 20\nLoad: 30\nHand to the driver: 15" },
        { ar: "تسليم لعميل", en: "Deliver to a customer", steps: "جدولة: 15\nانطلاق: 10\nتسليم: 30\nتوقيع: 10\nإغلاق الطلب: 10" , stepsEn: "Schedule: 15\nDepart: 10\nDeliver: 30\nSignature: 10\nClose the order: 10" },
        { ar: "معالجة شكوى تأخير", en: "Handle a late delivery", steps: "تسجيل الشكوى: 10\nتتبع: 20\nإبلاغ العميل: 15\nحل: 60\nإغلاق: 10" , stepsEn: "Log the complaint: 10\nTrack: 20\nTell the customer: 15\nResolve: 60\nClose: 10" }
      ],
      checklist: [
        { ar: "سجّل عملاءك ومواعيد التسليم", en: "Record your customers and delivery dates" },
        { ar: "سجّل تكلفة كل رحلة أو شحنة", en: "Record the cost of each trip or shipment" },
        { ar: "تابع أوامر الشراء والتوريد", en: "Track purchase and supply orders" },
        { ar: "سجّل نسبة التلف في كل شحنة", en: "Record damage on every shipment" },
        { ar: "حدّد مسار بديل لكل خط", en: "Name a backup route for each line" },
        { ar: "راجع المصاريف مقابل الإيراد شهريًا", en: "Review costs against revenue monthly" }
      ]
    },
    {
      id: "education", ar: "التعليم والتدريب", en: "Education & training", icon: "book",
      kpis: ["attendance", "collection", "repeatCustomers", "margin", "people"],
      gap: { ar: "تقدم المتعلمين", en: "Learner progress", needs: ["enrollments"], why: { ar: "بيحتاج سجلات تسجيل ودرجات", en: "needs enrollment and grade records" } },
      processes: [
        { ar: "تسجيل متعلم جديد", en: "Enrol a learner", steps: "استشارة: 20\nتحديد المستوى: 30\nتسجيل ومستندات: 20\nتعريف بالبرنامج: 15" , stepsEn: "Consultation: 20\nPlacement test: 30\nRegistration and documents: 20\nProgramme induction: 15" },
        { ar: "إعداد حصة", en: "Prepare a lesson", steps: "تخطيط: 45\nتجهيز مواد: 30\nتنفيذ: 90\nتقييم: 20\nتقرير: 15" , stepsEn: "Plan: 45\nPrepare materials: 30\nTeach: 90\nAssess: 20\nReport: 15" },
        { ar: "تقييم نهاية البرنامج", en: "End-of-course assessment", steps: "إعداد الاختبار: 60\nتطبيق: 90\nتصحيح: 60\nتقرير وشهادة: 30" , stepsEn: "Write the test: 60\nSit the test: 90\nMark: 60\nReport and certificate: 30" }
      ],
      checklist: [
        { ar: "سجّل برامجك وأسعارها", en: "Record your programmes and their prices" },
        { ar: "سجّل المتعلمين في العملاء", en: "Record learners as customers" },
        { ar: "تابع الحضور يوميًا", en: "Track attendance every day" },
        { ar: "سجّل المدرسين كفريق", en: "Record your teachers as the team" },
        { ar: "حدّد مواعيد الحصص في التقويم", en: "Put lesson times in the calendar" },
        { ar: "تابع الرسوم غير المسددة", en: "Chase unpaid fees" }
      ]
    },
    {
      id: "healthcare", ar: "الإدارة الصحية", en: "Healthcare management", icon: "activity",
      kpis: ["next7", "attendance", "lateShare", "collection", "margin"],
      gap: { ar: "عدد المرضى في اليوم", en: "Patient volume", needs: ["patientVisits"], why: { ar: "بيحتاج سجلات زيارات المرضى", en: "needs patient visit records" } },
      processes: [
        { ar: "استقبال مريض", en: "Receive a patient", steps: "تسجيل: 10\nملف طبي: 10\nانتظار: 15\nدخول للطبيب: 20\nخروج وفاتورة: 10" , stepsEn: "Register: 10\nOpen the file: 10\nWait: 15\nSee the doctor: 20\nCheck out and bill: 10" },
        { ar: "تعقيم غرفة", en: "Sterilise a room", steps: "إخلاء: 5\nتنظيف: 15\nتعقيم: 20\nتهوية: 10\nتسجيل: 5" , stepsEn: "Clear the room: 5\nClean: 15\nSterilise: 20\nAir: 10\nRecord: 5" },
        { ar: "متابعة حالة", en: "Follow up a case", steps: "مراجعة الملف: 10\nاتصال: 10\nتسجيل النتيجة: 10\nتحديد الخطوة: 10" , stepsEn: "Review the file: 10\nCall: 10\nRecord the outcome: 10\nSet the next step: 10" }
      ],
      checklist: [
        { ar: "سجّل الأطباء والفريق", en: "Record your doctors and staff" },
        { ar: "سجّل مواعيد العيادة في التقويم", en: "Put clinic appointments in the calendar" },
        { ar: "تابع الحضور والانصراف", en: "Track attendance and check-outs" },
        { ar: "سجّل أسعار الخدمات", en: "Record the price of each service" },
        { ar: "تابع مستحقات شركات التأمين", en: "Track what insurers owe you" },
        { ar: "احفظ بروتوكولات التشغيل كإجراءات", en: "Keep your protocols as procedures" }
      ]
    },
    {
      id: "hospitality", ar: "الضيافة والسياحة", en: "Hospitality & tourism", icon: "coffee",
      kpis: ["next7", "repeatCustomers", "collection", "margin", "people"],
      gap: { ar: "نسبة الإشغال", en: "Occupancy", needs: ["rooms"], why: { ar: "بيحتاج سجلات غرف وحجوزات", en: "needs room and booking records" } },
      processes: [
        { ar: "استقبال ضيف", en: "Check a guest in", steps: "تأكيد الحجز: 5\nتسجيل البيانات: 10\nتسليم الغرفة: 10\nتعريف بالخدمات: 5" , stepsEn: "Confirm the booking: 5\nRegister the details: 10\nHand over the room: 10\nExplain the services: 5" },
        { ar: "تجهيز غرفة", en: "Turn a room over", steps: "إخلاء: 5\nتنظيف: 30\nتجهيز: 20\nفحص: 10" , stepsEn: "Clear: 5\nClean: 30\nSet up: 20\nInspect: 10" },
        { ar: "مغادرة ضيف", en: "Check a guest out", steps: "مراجعة الحساب: 10\nتحصيل: 10\nتوديع: 5\nتسليم للتنظيف: 5" , stepsEn: "Check the bill: 10\nCollect: 10\nFarewell: 5\nHand to housekeeping: 5" }
      ],
      checklist: [
        { ar: "سجّل أنواع الغرف أو الخدمات وأسعارها", en: "Record your room or service types and prices" },
        { ar: "سجّل الحجوزات في التقويم", en: "Record bookings in the calendar" },
        { ar: "تابع الحضور والورديات", en: "Track shifts and attendance" },
        { ar: "سجّل العملاء المتكررين", en: "Record returning guests" },
        { ar: "تابع المصاريف التشغيلية يوميًا", en: "Track running costs daily" },
        { ar: "اكتب إجراء تجهيز الغرفة", en: "Write your room turnaround procedure" }
      ]
    },
    {
      id: "realestate", ar: "العقارات", en: "Real estate", icon: "home",
      kpis: ["receivable", "collection", "budgetUse", "avgInvoice", "margin"],
      gap: { ar: "العائد على العقار", en: "Property yield", needs: ["properties"], why: { ar: "بيحتاج سجلات عقارات وقيمتها", en: "needs property records and their value" } },
      processes: [
        { ar: "تسويق وحدة", en: "Market a unit", steps: "تصوير: 60\nإعلان: 45\nمعاينات: 120\nتفاوض: 60\nعقد: 90" , stepsEn: "Photograph: 60\nAdvertise: 45\nViewings: 120\nNegotiate: 60\nContract: 90" },
        { ar: "تسليم وحدة", en: "Hand over a unit", steps: "فحص: 60\nملاحظات: 30\nتصحيح: 120\nتسليم مفاتيح: 20\nتوقيع: 15" , stepsEn: "Inspect: 60\nNotes: 30\nFix: 120\nHand over the keys: 20\nSign: 15" },
        { ar: "تحصيل إيجار", en: "Collect rent", steps: "إصدار فاتورة: 10\nتذكير: 10\nتحصيل: 20\nتسجيل: 10" , stepsEn: "Issue the invoice: 10\nRemind: 10\nCollect: 20\nRecord: 10" }
      ],
      checklist: [
        { ar: "سجّل كل وحدة أو عقار كمشروع", en: "Record each unit or property as a project" },
        { ar: "سجّل عقود الإيجار كملفات", en: "Keep lease contracts as files" },
        { ar: "أصدر فواتير الإيجار في ميعادها", en: "Issue rent invoices on time" },
        { ar: "تابع المتأخرات أسبوعيًا", en: "Chase arrears weekly" },
        { ar: "سجّل مصاريف الصيانة", en: "Record maintenance costs" },
        { ar: "راجع الميزانية مقابل المصروف لكل عقار", en: "Compare budget to spend per property" }
      ]
    },
    {
      id: "finance", ar: "الخدمات المالية", en: "Financial services", icon: "wallet",
      kpis: ["receivable", "overdueAmount", "collection", "topCustomerShare", "cashCover", "margin"],
      gap: { ar: "حجم الأصول المُدارة", en: "Assets under management", needs: ["portfolios"], why: { ar: "بيحتاج سجلات محافظ", en: "needs portfolio records" } },
      processes: [
        { ar: "مراجعة عميل مالي", en: "Client financial review", steps: "جمع البيانات: 60\nتحليل: 90\nتوصيات: 60\nاجتماع: 45" , stepsEn: "Gather the data: 60\nAnalyse: 90\nRecommendations: 60\nMeeting: 45" },
        { ar: "فتح حساب أو ملف عميل", en: "Open a client file", steps: "تحقق من الهوية: 30\nمستندات: 30\nتوقيع: 20\nتسجيل: 15" , stepsEn: "Verify identity: 30\nDocuments: 30\nSign: 20\nRecord: 15" },
        { ar: "مراجعة امتثال", en: "Compliance check", steps: "مراجعة العمليات: 90\nمطابقة السياسة: 60\nتقرير: 45\nإجراء تصحيحي: 60" , stepsEn: "Review the transactions: 90\nCheck against policy: 60\nReport: 45\nCorrective action: 60" }
      ],
      checklist: [
        { ar: "سجّل عملاءك وعقودهم", en: "Record your clients and their agreements" },
        { ar: "تابع المتأخرات يوميًا", en: "Watch overdue money daily" },
        { ar: "راقب تركّز الإيراد في عميل واحد", en: "Watch revenue concentrated in one client" },
        { ar: "سجّل المخاطر في سجل المخاطر", en: "Log risks in the risk register" },
        { ar: "فعّل سجل التدقيق وراجعه", en: "Turn on the audit trail and review it" },
        { ar: "صدّر نسخة احتياطية أسبوعيًا", en: "Export a backup every week" }
      ]
    },
    {
      id: "professional", ar: "الخدمات المهنية", en: "Professional services", icon: "briefcase",
      kpis: ["avgInvoice", "collection", "margin", "projectOnTime", "repeatCustomers", "openTasks"],
      gap: { ar: "نسبة تحقيق السعر", en: "Realisation rate", needs: ["timesheets"], why: { ar: "بيحتاج سجلات أوقات مقابل الفاتورة", en: "needs timesheets against invoices" } },
      processes: [
        { ar: "استقبال طلب عميل", en: "Take a client request", steps: "تسجيل الطلب: 10\nتقدير الجهد: 20\nعرض سعر: 30\nموافقة: 15" , stepsEn: "Log the request: 10\nEstimate the effort: 20\nQuote: 30\nApproval: 15" },
        { ar: "تنفيذ خدمة", en: "Deliver the service", steps: "تحضير: 45\nتنفيذ: 180\nمراجعة جودة: 30\nتسليم: 20" , stepsEn: "Prepare: 45\nDeliver: 180\nQuality review: 30\nHand over: 20" },
        { ar: "إصدار فاتورة", en: "Raise an invoice", steps: "تجميع الأعمال: 20\nمراجعة: 15\nإصدار: 10\nإرسال: 5" , stepsEn: "Gather the work: 20\nReview: 15\nIssue: 10\nSend: 5" }
      ],
      checklist: [
        { ar: "سجّل خدماتك وأسعارها", en: "Record your services and prices" },
        { ar: "سجّل كل عميل ومشروع", en: "Record every client and engagement" },
        { ar: "حدّد ميعاد تحصيل لكل فاتورة", en: "Set a collection date for each invoice" },
        { ar: "تابع المهام المتأخرة", en: "Watch overdue tasks" },
        { ar: "راجع الهامش شهريًا", en: "Review the margin monthly" },
        { ar: "احفظ العقود والمستندات", en: "Keep contracts and documents" }
      ]
    }
  ];

  const byId = {};
  INDUSTRIES.forEach((i) => { byId[i.id] = i; });

  function current(data) {
    const s = data && data.industry;
    if (s && byId[s.id]) return { id: s.id, at: str(s.at), pack: byId[s.id] };
    return null;
  }

  function kpis(id, ctx) {
    const pack = byId[id];
    if (!pack) return [];
    const out = pack.kpis.map((key) => {
      const m = METRICS[key];
      const r = m.f(ctx);
      return {
        key: key, ar: m.ar, en: m.en, unit: m.unit,
        value: r ? r.value : null,
        params: r ? (r.params || {}) : {},
        needs: m.needs || []
      };
    });
    const g = pack.gap;
    out.push({ key: "gap", ar: g.ar, en: g.en, unit: "gap", value: null, params: {}, needs: g.needs, why: g.why, gap: true });
    return out;
  }

  function plan(id, data) {
    const pack = byId[id];
    if (!pack) return { ok: false, reason: "unknown" };
    const have = ((data && data.procedures) || []).map((p) => str(p.name));
    const procedures = pack.processes.filter((p) => have.indexOf(p.ar) === -1 && have.indexOf(p.en) === -1)
      .map((p) => ({ name: p.ar, nameEn: p.en, area: pack.ar, areaEn: pack.en, stepsText: p.steps, stepsTextEn: p.stepsEn }));
    return {
      ok: true, id: id, procedures: procedures, skipped: pack.processes.length - procedures.length,
      checklist: pack.checklist.map((c) => ({ ar: c.ar, en: c.en })),
      state: { id: id, at: today({ data: data }) }
    };
  }

  function checklist(id, data) {
    const pack = byId[id];
    if (!pack) return [];
    const done = (data && data.industry && data.industry.done && data.industry.id === id) ? data.industry.done : {};
    return pack.checklist.map((c, i) => ({ key: "c" + i, ar: c.ar, en: c.en, done: !!done["c" + i] }));
  }

  function stats() {
    return {
      industries: INDUSTRIES.length,
      indicators: INDUSTRIES.reduce((a, p) => a + p.kpis.length + 1, 0),
      processes: INDUSTRIES.reduce((a, p) => a + p.processes.length, 0),
      checks: INDUSTRIES.reduce((a, p) => a + p.checklist.length, 0)
    };
  }

  return {
    INDUSTRIES: INDUSTRIES, METRICS: METRICS, byId: byId, current: current, kpis: kpis, plan: plan,
    checklist: checklist, stats: stats, parseSteps: parseSteps
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = INDX;

/* ---- app.industry.js ---- */
if (typeof I18N !== "undefined") {
  const IND_NOTE = {
    ar: "تلاتاشر قطاع، كل واحد ليه مؤشراته وإجراءاته وقائمة بدء، والهيكل الأساسي للمنصة واحد للكل (عملاء، مشروعات، مهام، مالية، موارد بشرية، مخزون). كل مؤشر محسوب من سجلاتك على الجهاز، واللي محتاج سجل مش موجود بيتقال بالنص «بيحتاج سجلات …» بدل ما يتحسب صفر. تثبيت قطاع بيكتب إجراءاته الحقيقية في إدارة العمليات وقائمته بتتحول مهام — والقطاع مش بيغيّر ولا بيمسح أي سجل عندك.",
    en: "Thirteen industries, each with its own indicators, procedures and start-up checklist, while the platform core (customers, projects, tasks, finance, HR, inventory) stays one for all of them. Every indicator is computed from your records on this device, and one that needs a record you do not have says so by name instead of printing a zero. Installing a pack writes its real procedures into the operations module and its checklist becomes tasks - and a pack never changes or deletes any record you already have."
  };
  Object.keys(IND_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.industry"] = IND_NOTE[lang]; });
}

const IND_T = {
  inTitle: ["ذكاء القطاعات", "Industry intelligence"],
  inSub: ["اختر قطاعك: مؤشرات بتتحسب من سجلاتك، وإجراءات جاهزة بتتكتب في إدارة العمليات، وقائمة بدء بتتحول مهام. الهيكل الأساسي للمنصة واحد لكل القطاعات.", "Pick your industry: indicators computed from your records, ready procedures written into the operations module, and a start-up checklist that becomes tasks. The platform core is the same for every industry."],
  inPacks: ["قطاع", "industries"],
  inInstalled: ["القطاع المثبّت", "Installed industry"],
  inNone: ["مفيش قطاع مثبّت — المنصة شغالة بهيكلها الأساسي، واختيار قطاع بضيف مؤشراته وإجراءاته بس.", "No industry installed - the platform runs on its core structure, and choosing one only adds its indicators and procedures."],
  inPreview: ["اعرض مؤشراته", "Show its indicators"],
  inSelected: ["معروض دلوقتي", "Showing now"],
  inInstall: ["ثبّت القطاع وإجراءاته", "Install the pack and its procedures"],
  inReinstall: ["حدّث إجراءات القطاع", "Add any missing procedures"],
  inInstalledOk: ["اتثبّت القطاع، واتضافت {n} إجراءات.", "Pack installed; {n} procedures added."],
  inNothingNew: ["كل إجراءات القطاع موجودة بالفعل.", "Every procedure in this pack is already here."],
  inRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  inKpis: ["مؤشرات القطاع", "The industry's indicators"],
  inKpisHint: ["كل رقم محسوب من سجلاتك الآن؛ المؤشر اللي سجله مش موجود بيقول إيه الناقص.", "Every figure is computed from your records right now; an indicator whose records are missing says what is missing."],
  inNeed: ["بيحتاج سجلات", "needs records"],
  inNoData: ["مفيش سجلات كفاية للمؤشر ده بعد.", "Not enough records for this indicator yet."],
  inProcs: ["إجراءات القطاع", "The industry's procedures"],
  inProcsHint: ["بنفس صيغة إدارة العمليات: خطوة في كل سطر مع الزمن المعياري بالدقايق. التثبيت بيكتبها إجراءات حقيقية.", "In the operations module's own format: one step per line with its standard time in minutes. Installing writes them as real procedures."],
  inMin: ["دقيقة", "min"],
  inTotal: ["الإجمالي المعياري", "Standard total"],
  inCheck: ["قائمة البدء", "The start-up checklist"],
  inCheckHint: ["علّم اللي خلص، والباقي بيتحول مهام حقيقية بضغطة.", "Tick what is done; the rest becomes real tasks with one press."],
  inMakeTasks: ["حوّل الناقص مهام", "Turn the rest into tasks"],
  inTasksMade: ["اتعملت {n} مهام.", "{n} tasks created."],
  inTasksNone: ["كل بنود القائمة خلصت.", "Every item on the checklist is done."],
  inCeiling: ["الحد الحقيقي: المؤشرات اللي محتاجة سجلات مش عندك (اشتراكات، ساعات، شحنات، غرف، محافظ، مرضى، أوامر تغيير) مابتتحسبش هنا — السجل نفسه لازم يتسجل الأول، أو ييجي من نظام خارجي على سيرفر. القوالب والمؤشرات المحسوبة والعمليات كلها حقيقية على الجهاز.", "The real ceiling: indicators that need records you do not have (subscriptions, timesheets, shipments, rooms, portfolios, patient visits, change orders) are not computed here - the record has to exist first, or arrive from an outside system through a server. The templates, the computed indicators and the processes are all real on this device."],
  inGapTitle: ["سجل مطلوب", "Record needed"],
  inDay: ["يوم", "days"]
};
function inL(k, vars) {
  const v = IND_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function inNum(n) { return (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-US"); }
function inIsoStr(t) { return String.fromCharCode(0x2066) + t + String.fromCharCode(0x2069); }
function inIso(v) { return inIsoStr(inNum(v)); }
function inToday() { return new Date().toISOString().slice(0, 10); }
function inCtx() { return { data: (DB.data || {}), personal: (DB.personal || {}), today: inToday() }; }
function inPick(ar, en) { return APP.lang === "ar" ? ar : (en || ar); }

function inValue(k) {
  if (k.value == null) return null;
  if (k.unit === "pct") return inIsoStr(inNum(k.value) + "%");
  if (k.unit === "money") return (typeof fmtMoney === "function" ? fmtMoney(k.value) : inNum(k.value));
  if (k.unit === "days") return inIso(k.value) + " " + inL("inDay");
  return inNum(k.value);
}
function inSub(k) {
  const p = k.params || {};
  if (k.gap) return inPick(k.why ? k.why.ar : "", k.why ? k.why.en : "");
  if (k.value == null) return inL("inNoData");
  if (k.unit === "pct" && p.paid != null && p.total != null) return inIso(p.paid) + " / " + inIso(p.total);
  if (k.unit === "money" && p.count != null) return inIso(p.count) + " " + L("سجل", "records");
  if (k.key === "defectRate") return inIso(p.defects) + " / " + inIso(p.units);
  if (k.key === "throughput") return inIso(p.units) + " " + L("وحدة في", "units in") + " " + inIso(p.minutes) + " " + inL("inMin");
  if (k.key === "stockCover") return inIso(p.items) + " " + L("صنف", "items");
  if (k.key === "belowReorder") return L("من", "of") + " " + inIso(p.total);
  if (k.key === "loadPerPerson") return inIso(p.open) + " / " + inIso(p.people);
  if (k.key === "bestSource" && p.source) return p.source;
  if (k.key === "topCustomerShare" && p.customer) return p.customer;
  if (k.key === "winRate") return inIso(p.won) + " / " + inIso(p.decided);
  if (k.key === "attendance" || k.key === "lateShare") return inIso(p.days) + " " + L("يوم", "days");
  if (k.key === "cashCover") return L("مستحق", "receivable") + " " + (typeof fmtMoney === "function" ? fmtMoney(p.receivable) : inNum(p.receivable));
  return "";
}

function inKpiTile(k) {
  const v = inValue(k);
  const val = v == null ? '<span class="small muted">' + esc(inL("inNeed")) + "</span>" : esc(v);
  return '<div class="kpi"><div class="kpi-label">' + esc(inPick(k.ar, k.en)) + "</div>" +
    '<div class="kpi-value"' + (k.gap ? ' style="font-size:15px"' : "") + ">" + val + "</div>" +
    '<div class="kpi-sub small muted">' + esc(inSub(k)) + "</div></div>";
}

function inPackCard(p, sel, installed) {
  const on = p.id === sel;
  return '<button class="card" data-act="in-pick" data-id="' + esc(p.id) + '" aria-pressed="' + (on ? "true" : "false") + '" style="text-align:start;cursor:pointer;margin:0;' + (on ? "border-color:var(--violet)" : "") + '">' +
    '<div class="row-between" style="gap:8px;align-items:center"><div class="card-title" style="margin:0">' + esc(inPick(p.ar, p.en)) + "</div>" +
    (installed ? badge(L("مثبّت", "installed"), "b-cyan") : "") + "</div>" +
    '<div class="small muted" style="margin-top:8px">' + esc(inNum(p.kpis.length + 1)) + " " + esc(L("مؤشر", "indicators")) + " · " + esc(inNum(p.processes.length)) + " " + esc(L("إجراء", "procedures")) + " · " + esc(inNum(p.checklist.length)) + " " + esc(L("بند", "checks")) + "</div></button>";
}

function inProcCard(p, idx) {
  const steps = INDX.parseSteps(APP.lang === "ar" ? p.steps : (p.stepsEn || p.steps));
  const total = steps.reduce(function (a, s) { return a + s.targetMin; }, 0);
  const rowsHtml = steps.map(function (s) {
    return '<div class="row-between small" style="gap:10px"><span>' + esc(s.name) + '</span><span class="muted">' + esc(inIso(s.targetMin)) + " " + esc(inL("inMin")) + "</span></div>";
  }).join("");
  return '<div class="card" style="margin-top:10px"><div class="row-between" style="gap:8px;align-items:center;flex-wrap:wrap">' +
    '<div class="card-title" style="margin:0">' + esc(inPick(p.ar, p.en)) + "</div>" +
    '<div class="small muted">' + esc(inL("inTotal")) + ": " + esc(inIso(total)) + " " + esc(inL("inMin")) + "</div></div>" +
    '<div style="margin-top:8px">' + rowsHtml + "</div></div>";
}

function viewIndustry() {
  const data = DB.data || {};
  const cur = INDX.current(data);
  const sel = INDX.byId[UI.indSel] ? UI.indSel : (cur ? cur.id : "software");
  const pack = INDX.byId[sel];
  const head = '<div class="page-head"><div><h1>' + esc(inL("inTitle")) + '</h1><p class="sub">' + esc(inL("inSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(inNum(INDX.INDUSTRIES.length) + " " + inL("inPacks"), "b-cyan") + "</div></div>";
  const state = '<div class="note' + (cur ? "" : " warn") + '" style="margin-top:14px">' + icon("info", 16) + "<span>" +
    (cur ? esc(inL("inInstalled") + ": " + inPick(cur.pack.ar, cur.pack.en) + " · " + cur.at) : esc(inL("inNone"))) + "</span></div>";
  const grid = '<div class="grid g3" style="margin-top:14px;gap:10px">' + INDX.INDUSTRIES.map(function (p) { return inPackCard(p, sel, !!(cur && cur.id === p.id)); }).join("") + "</div>";
  const kpis = INDX.kpis(sel, inCtx());
  const kpiBlock = '<section class="card" style="margin-top:14px"><div class="row-between" style="gap:8px;align-items:center;flex-wrap:wrap">' +
    '<div class="card-title" style="margin:0">' + esc(inL("inKpis") + " — " + inPick(pack.ar, pack.en)) + '</div>' +
    '<button class="btn btn-primary btn-sm" data-act="in-install" data-id="' + esc(sel) + '">' + esc(cur && cur.id === sel ? inL("inReinstall") : inL("inInstall")) + "</button></div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(inL("inKpisHint")) + "</div>" +
    '<div class="kpis" style="margin-top:12px">' + kpis.map(inKpiTile).join("") + "</div></section>";
  const procs = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(inL("inProcs")) + '</div>' +
    '<div class="small muted" style="margin-top:6px">' + esc(inL("inProcsHint")) + "</div>" +
    pack.processes.map(inProcCard).join("") + "</section>";
  const list = INDX.checklist(sel, data);
  const checkRows = list.map(function (c) {
    return '<label class="row" style="gap:10px;align-items:flex-start;margin-top:8px;cursor:pointer"><input type="checkbox" data-act="in-check" data-key="' + esc(c.key) + '" data-id="' + esc(sel) + '"' + (c.done ? " checked" : "") + ' aria-label="' + esc(inPick(c.ar, c.en)) + '"><span' + (c.done ? ' class="muted" style="text-decoration:line-through"' : "") + ">" + esc(inPick(c.ar, c.en)) + "</span></label>";
  }).join("");
  const check = '<section class="card" style="margin-top:14px"><div class="row-between" style="gap:8px;align-items:center;flex-wrap:wrap">' +
    '<div class="card-title" style="margin:0">' + esc(inL("inCheck")) + '</div>' +
    '<button class="btn btn-ghost btn-sm" data-act="in-tasks" data-id="' + esc(sel) + '">' + esc(inL("inMakeTasks")) + "</button></div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(inL("inCheckHint")) + "</div>" + checkRows + "</section>";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(inL("inCeiling")) + "</span></div>";
  return head + state + grid + kpiBlock + procs + check + ceiling;
}

function inInstall(id) {
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(inL("inRefused"), "err"); return; }
  const plan = INDX.plan(id, DB.data);
  if (!plan.ok) return;
  plan.procedures.forEach(function (p) {
    Store.add("procedures", { id: uid("prc"), name: p.name, nameEn: p.nameEn, area: p.area, areaEn: p.areaEn, stepsText: p.stepsText, stepsTextEn: p.stepsTextEn });
  });
  const done = (DB.data.industry && DB.data.industry.id === id && DB.data.industry.done) ? DB.data.industry.done : {};
  DB.data.industry = { id: id, at: inToday(), done: done };
  if (typeof DB.audit === "function") DB.audit("industry.install", "procedures", id, plan.procedures.length + " procedures");
  if (typeof DB.flush === "function") DB.flush();
  UI.indSel = id;
  toast(plan.procedures.length ? inL("inInstalledOk", { n: plan.procedures.length }) : inL("inNothingNew"), "ok");
  renderPage();
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act || "");
  if (act === "in-pick") {
    e.preventDefault();
    UI.indSel = String(el.dataset.id || "software");
    renderPage();
    return;
  }
  if (act === "in-install") {
    e.preventDefault();
    inInstall(String(el.dataset.id || "software"));
    return;
  }
  if (act !== "in-tasks") return;
  e.preventDefault();
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(inL("inRefused"), "err"); return; }
  const id = String(el.dataset.id || "software");
  const list = INDX.checklist(id, DB.data);
  const pack = INDX.byId[id];
  const left = list.filter(function (c) { return !c.done; });
  if (!left.length) { toast(inL("inTasksNone"), "ok"); return; }
  left.forEach(function (c) {
    Store.add("tasks", { id: uid("tsk"), title: inPick(c.ar, c.en), status: "todo", due: "", priority: "medium", desc: "9.16 · " + inPick(pack.ar, pack.en) });
  });
  if (typeof DB.audit === "function") DB.audit("industry.tasks", "tasks", id, left.length + " tasks");
  if (typeof DB.flush === "function") DB.flush();
  toast(inL("inTasksMade", { n: left.length }), "ok");
  renderPage();
});

document.addEventListener("change", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act='in-check']") : null;
  if (!el) return;
  const id = String(el.dataset.id || "");
  const key = String(el.dataset.key || "");
  if (!INDX.byId[id]) return;
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(inL("inRefused"), "err"); renderPage(); return; }
  if (!DB.data.industry || DB.data.industry.id !== id) DB.data.industry = { id: id, at: inToday(), done: {} };
  if (!DB.data.industry.done || typeof DB.data.industry.done !== "object") DB.data.industry.done = {};
  if (el.checked) DB.data.industry.done[key] = 1; else delete DB.data.industry.done[key];
  if (typeof DB.audit === "function") DB.audit("industry.check", "industry", id + ":" + key, el.checked ? "done" : "open");
  if (typeof DB.flush === "function") DB.flush();
  renderPage();
});
