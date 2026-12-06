/* ==========================================================================
   NEXORA assistant core (modules 5.1, 8.8): what a device can really do
   without a language model.

     command(text)  an instruction in Arabic or English, turned into an action
                    (a task, an appointment, a note, or a screen to open), or
                    handed back as a question for the query engine.
     summary(data)  a factual summary of the company, a month or a project:
                    every line is a number counted from the data.
     meeting(text)  a pasted meeting note split into decisions, action items,
                    dates and amounts by keyword rules, with the rule named.

   Nothing here writes: command() returns what should happen and the screen
   asks before it happens. Nothing here invents a number: every line carries
   the count it came from. Free-form language still needs a model and a server,
   and the screen says so.
   ========================================================================== */
const AIX = (function () {
  "use strict";
  const AR = /[\u0600-\u06FF]/;
  function norm(s) { return String(s || "").toLowerCase().replace(/[\u064B-\u0652]/g, "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim(); }
  function hasAny(t, words) { return words.some((w) => t.indexOf(w) > -1); }
  /* the screen's own language helper when it is there (L), English when this runs in node */
  function Lx(ar, en) { return (typeof L === "function") ? L(ar, en) : en; }

  /* where a navigation instruction should land */
  const ROUTES = [
    { href: "#/finance/invoices", ar: ["الفواتير", "فاتورة"], en: ["invoice", "invoices"] },
    { href: "#/finance", ar: ["المالية", "الماليه", "الحسابات"], en: ["finance", "money"] },
    { href: "#/tasks", ar: ["المهام", "مهمه", "مهام"], en: ["task", "tasks"] },
    { href: "#/projects", ar: ["المشروعات", "المشاريع", "مشروع"], en: ["project", "projects"] },
    { href: "#/calendar", ar: ["التقويم", "المواعيد"], en: ["calendar"] },
    { href: "#/inventory", ar: ["المخزون", "المخزن"], en: ["inventory", "stock"] },
    { href: "#/hr", ar: ["الموارد البشرية", "الموظفين", "الفريق"], en: ["hr", "employees", "team"] },
    { href: "#/crm", ar: ["العملاء", "المبيعات"], en: ["customers", "crm", "sales"] },
    { href: "#/risk", ar: ["المخاطر"], en: ["risk"] },
    { href: "#/security", ar: ["الامان", "الخصوصية", "التدقيق"], en: ["security", "privacy", "audit"] },
    { href: "#/continuity", ar: ["النسخ الاحتياطي", "الاستعادة"], en: ["backup", "restore"] },
    { href: "#/bi", ar: ["لوحات التحليل", "التحليل"], en: ["dashboard", "bi"] }
  ];
  const VERB_NEW = ["اعمل", "ضيف", "اضف", "سجل", "انشئ", "اكتب", "add", "create", "new", "make"];
  const KIND_TASK = ["مهمه", "مهام", "task", "todo", "to-do"];
  const KIND_APPT = ["موعد", "ميعاد", "اجتماع", "meeting", "appointment", "event"];
  const KIND_NOTE = ["ملاحظه", "ملاحظات", "note", "memo"];
  const KIND_OPEN = ["افتح", "روح", "وريني", "open", "go to", "show"];

  function stripVerbs(text, kinds) {
    let out = String(text || "");
    const words = [].concat(VERB_NEW, kinds);
    words.forEach((w) => { out = out.replace(new RegExp("(^|\\s)" + w + "(\\s|$)", "i"), " "); });
    return out.replace(/\s+/g, " ").replace(/^[\s:،,-]+|[\s:،,-]+$/g, "").trim();
  }
  /* a date the instruction names, in the form the record needs */
  function dateIn(text, nowISO) {
    const t = norm(text);
    const now = new Date(nowISO || Date.now());
    const iso = String(text || "").match(/\d{4}-\d{2}-\d{2}/);
    if (iso) return iso[0];
    const dmy = String(text || "").match(/\b(\d{1,2})[\/](\d{1,2})(?:[\/](\d{2,4}))?\b/);
    if (dmy) {
      const y = dmy[3] ? (dmy[3].length === 2 ? "20" + dmy[3] : dmy[3]) : String(now.getFullYear());
      return y + "-" + ("0" + dmy[2]).slice(-2) + "-" + ("0" + dmy[1]).slice(-2);
    }
    if (hasAny(t, ["بكره", "بكره", "غدا", "tomorrow"])) { const d = new Date(now.getTime() + 86400000); return d.toISOString().slice(0, 10); }
    if (hasAny(t, ["النهارده", "اليوم", "today"])) return now.toISOString().slice(0, 10);
    return "";
  }

  /* One instruction in, the action it asks for out. `kind: "ask"` means the sentence is a
     question, not an instruction, and the query engine should answer it. */
  function command(text, nowISO) {
    const raw = String(text || "");
    const t = norm(raw);
    if (!t) return { kind: "empty" };
    /* a sentence that opens with the kind of thing it wants is an instruction too:
       "موعد اجتماع الفريق بكرة" needs no verb in front of it */
    const opens = hasAny(t, KIND_TASK.concat(KIND_APPT, KIND_NOTE).filter((w) => t.indexOf(w) === 0));
    const wantsNew = hasAny(t, VERB_NEW) || opens;
    if (wantsNew && hasAny(t, KIND_TASK)) {
      const title = stripVerbs(raw, KIND_TASK);
      return title ? { kind: "task", ok: true, title: title, due: dateIn(raw, nowISO), label: title } : { kind: "task", ok: false, reason: "empty" };
    }
    if (wantsNew && hasAny(t, KIND_APPT)) {
      const title = stripVerbs(raw, KIND_APPT);
      return title ? { kind: "appointment", ok: true, title: title, date: dateIn(raw, nowISO), label: title } : { kind: "appointment", ok: false, reason: "empty" };
    }
    if (wantsNew && hasAny(t, KIND_NOTE)) {
      const title = stripVerbs(raw, KIND_NOTE);
      return title ? { kind: "note", ok: true, title: title, body: title, label: title } : { kind: "note", ok: false, reason: "empty" };
    }
    if (hasAny(t, KIND_OPEN)) {
      const hit = ROUTES.filter((r) => hasAny(t, r.ar.concat(r.en)))[0];
      if (hit) return { kind: "route", ok: true, href: hit.href };
    }
    return { kind: "ask" };
  }

  /* A summary whose every line is a count over the data, with the count's source named. */
  function summary(data, kind, nowISO) {
    const d = data || {};
    const now = new Date(nowISO || Date.now());
    const month = now.toISOString().slice(0, 7);
    const inv = d.invoices || [], exp = d.expenses || [], tasks = d.tasks || [], proj = d.projects || [], stock = d.inventory || [];
    const paid = inv.filter((i) => i.status === "paid");
    const unpaid = inv.filter((i) => i.status !== "paid");
    const money = (n) => Math.round(Number(n) || 0);
    if (kind === "month") {
      const inMonth = (x) => String(x.date || x.issued || x.created || "").slice(0, 7) === month;
      const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prev = prevDate.toISOString().slice(0, 7);
      const rev = (m) => paid.filter((i) => String(i.date || i.issued || "").slice(0, 7) === m).reduce((a, b) => a + Number(b.amount || 0), 0);
      const cost = (m) => exp.filter((e) => String(e.date || "").slice(0, 7) === m).reduce((a, b) => a + Number(b.amount || 0), 0);
      const r1 = rev(month), r0 = rev(prev), c1 = cost(month), c0 = cost(prev);
      const done = tasks.filter((x) => x.done && String(x.doneAt || x.due || "").slice(0, 7) === month).length;
      const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
      return {
        title: month,
        lines: [
          { k: "revenue", label: Lx("الإيراد المحصّل", "Revenue collected"), value: money(r1), delta: money(r1 - r0), pct: pct(r1, r0), from: "paid invoices in " + month },
          { k: "cost", label: Lx("المصروف", "Spending"), value: money(c1), delta: money(c1 - c0), pct: pct(c1, c0), from: "expenses in " + month },
          { k: "tasks", label: Lx("مهام مقفولة", "Tasks closed"), value: done, delta: null, pct: null, from: "tasks with a done date in " + month },
          { k: "open", label: Lx("فواتير لسه مفتوحة", "Invoices open"), value: unpaid.length, delta: null, pct: null, from: unpaid.length + " unpaid of " + inv.length }
        ]
      };
    }
    if (kind === "project") {
      return {
        title: Lx("المشروعات", "Projects"),
        lines: proj.map((p) => {
          const pt = tasks.filter((x) => x.projectId === p.id);
          const done = pt.filter((x) => x.done).length;
          return { k: p.id, label: p.name || p.nameEn || p.id, value: pt.length ? Math.round((done / pt.length) * 100) : 0, delta: null, pct: null, from: done + " of " + pt.length + " tasks done", href: "#/projects/" + p.id };
        })
      };
    }
    /* the company as it stands */
    const top = inv.filter((i) => i.status === "paid").reduce((a, b) => (Number(b.amount || 0) > Number(a.amount || 0) ? b : a), { amount: 0 });
    const low = stock.filter((s) => Number(s.qty || 0) <= Number(s.min || 0));
    const late = unpaid.filter((i) => i.due && Date.parse(i.due) < now.getTime());
    return {
      title: Lx("الشركة النهاردة", "The company today"),
      lines: [
        { k: "revenue", label: Lx("إجمالي المحصّل", "Collected"), value: money(paid.reduce((a, b) => a + Number(b.amount || 0), 0)), from: paid.length + " paid invoices" },
        { k: "due", label: Lx("لسه مستحق", "Still unpaid"), value: money(unpaid.reduce((a, b) => a + Number(b.amount || 0), 0)), from: unpaid.length + " open invoices" },
        { k: "late", label: Lx("متأخر عن تاريخه", "Past due"), value: late.length, from: "of " + unpaid.length + " open" },
        { k: "top", label: Lx("أكبر فاتورة", "Largest invoice"), value: money(top.amount), from: top.number || top.customer || "-" },
        { k: "tasks", label: Lx("مهام مفتوحة", "Open tasks"), value: tasks.filter((x) => !x.done).length, from: tasks.length + " in total" },
        { k: "projects", label: Lx("مشروعات جارية", "Projects"), value: proj.length, from: proj.filter((p) => p.status !== "done").length + " not closed" },
        { k: "stock", label: Lx("أصناف تحت الحد", "Below the minimum"), value: low.length, from: "of " + stock.length + " items" }
      ]
    };
  }

  /* A pasted meeting note, split by the words that carry a decision or an action. Keyword
     rules, not understanding: the rule that matched is named on every line so the reader
     can judge it. */
  const DECISION = ["قرار", "اتفق", "اتفقنا", "تمت الموافقة", "موافقة", "معتمد", "decided", "agreed", "approved", "decision"];
  const ACTION = ["هعمل", "هنعمل", "هيعمل", "هتعمل", "سيعمل", "لازم", "مطلوب", "مسؤول", "مسئول", "يتولى", "سيتولى", "تكليف", "todo", "action", "assign", "follow up", "will"];
  function meeting(text) {
    const lines = String(text || "").split(/\n|(?<=[.!؟?])\s+/).map((s) => s.trim()).filter(Boolean);
    const decisions = [], actions = [], dates = [], amounts = [];
    lines.forEach((line) => {
      const t = norm(line);
      const d = String(line).match(/\d{4}-\d{2}-\d{2}|\b\d{1,2}[\/]\d{1,2}(?:[\/]\d{2,4})?\b/g);
      if (d) d.forEach((x) => dates.push(x));
      const m = String(line).match(/\d[\d,.]*\s*(?:%|٪|جنيه|ج\.م|ريال|دولار|usd|egp|\$)/gi);
      if (m) m.forEach((x) => amounts.push(x));
      if (hasAny(t, DECISION)) decisions.push({ text: line, rule: DECISION.filter((w) => t.indexOf(w) > -1)[0] });
      else if (hasAny(t, ACTION)) actions.push({ text: line, rule: ACTION.filter((w) => t.indexOf(w) > -1)[0] });
    });
    return { lines: lines.length, decisions: decisions, actions: actions, dates: dates, amounts: amounts };
  }
  /* the three intents the core query engine does not cover: the company's documents, the
     notes written before, and the report builder. All three are real local searches. */
  function score(text, q) {
    const t = norm(text), words = norm(q).split(" ").filter((w) => w.length > 2);
    if (!words.length) return 0;
    return words.reduce((a, w) => a + (t.indexOf(w) > -1 ? 1 : 0), 0);
  }
  function extra(text, data) {
    const d = data || {};
    const q = String(text || "");
    const t = norm(q);
    if (hasAny(t, ["مستند", "مستندات", "وثيقه", "وثائق", "document", "documents", "file", "files"])) {
      const hits = (d.docfiles || []).map((f) => ({ f: f, n: score((f.name || "") + " " + (f.text || ""), q) }))
        .filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 5);
      return { intent: "documents", title: hits.length ? Lx("مستندات فيها الكلمة", "Documents that mention it") : Lx("مفيش مستند فيه الكلمة دي", "No document mentions that"),
        rows: hits.map((x) => [x.f.name || "", Math.round((x.f.chars || 0) / 1024) + " KB"]), href: "#/docs" };
    }
    if (hasAny(t, ["ملاحظه", "ملاحظات", "قبل كده", "سبق", "note", "notes", "earlier", "previous"])) {
      const hits = (d.notes || []).map((n) => ({ n: n, s: score((n.title || "") + " " + (n.body || "") + " " + (n.tags || ""), q) }))
        .filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 5);
      return { intent: "notes", title: hits.length ? Lx("ملاحظات ليها علاقة", "Related notes") : Lx("مفيش ملاحظات فيها الكلمة دي", "No note mentions that"),
        rows: hits.map((x) => [x.n.title || "", String(x.n.updated || "").slice(0, 10)]), href: "#/knowledge" };
    }
    if (hasAny(t, ["تقرير", "تقارير", "report", "reports"])) {
      const reports = d.reports || [];
      return { intent: "reports", title: Lx("تقارير مبنية من أرقامك", "Reports built from your numbers"),
        rows: reports.length ? reports.slice(-5).map((r) => [r.title || r.name || "", String(r.at || "").slice(0, 10)]) : [[Lx("مفيش تقارير بعد", "No report yet"), Lx("ابنِ واحد من البحث الشامل", "Build one from central search")]],
        href: "#/search" };
    }
    return null;
  }
  /* the weakest points, each with the number that makes it weak */
  function weaknesses(data, nowISO) {
    const d = data || {};
    const now = new Date(nowISO || Date.now()).getTime();
    const out = [];
    const inv = d.invoices || [], proj = d.projects || [], tasks = d.tasks || [], stock = d.inventory || [];
    const late = inv.filter((i) => i.status !== "paid" && i.due && Date.parse(i.due) < now);
    if (late.length) out.push({ k: "late", ar: late.length + " فاتورة متأخرة بقيمة " + Math.round(late.reduce((a, b) => a + Number(b.amount || 0), 0)), en: late.length + " overdue invoices worth " + Math.round(late.reduce((a, b) => a + Number(b.amount || 0), 0)), from: "due date passed, still unpaid" });
    const worst = proj.map((p) => {
      const pt = tasks.filter((x) => x.projectId === p.id);
      return { p: p, pct: pt.length ? pt.filter((x) => x.done).length / pt.length : 0, n: pt.length };
    }).filter((x) => x.n >= 3).sort((a, b) => a.pct - b.pct)[0];
    if (worst) out.push({ k: "project", ar: "أضعف مشروع: " + (worst.p.name || worst.p.nameEn) + " بـ" + Math.round(worst.pct * 100) + "% إنجاز", en: "Weakest project: " + (worst.p.nameEn || worst.p.name) + " at " + Math.round(worst.pct * 100) + "% done", from: "done tasks over total tasks" });
    const low = stock.filter((s) => Number(s.qty || 0) <= Number(s.min || 0));
    if (low.length) out.push({ k: "stock", ar: low.length + " صنف تحت الحد الأدنى", en: low.length + " items below the minimum", from: "quantity against the minimum set on the item" });
    const overdueTasks = tasks.filter((x) => !x.done && x.due && Date.parse(x.due) < now);
    if (overdueTasks.length) out.push({ k: "tasks", ar: overdueTasks.length + " مهمة فات ميعادها", en: overdueTasks.length + " tasks past their due date", from: "due date passed, not done" });
    return out;
  }
  /* what to do next, each suggestion tied to a number above */
  function improvements(data, nowISO) {
    const d = data || {};
    const out = [];
    const w = weaknesses(d, nowISO);
    w.forEach((x) => {
      if (x.k === "late") out.push({ ar: "ابدأ بتحصيل المتأخرات: ده أسرع أثر على الكاش.", en: "Start with the overdue collections: the fastest effect on cash." });
      if (x.k === "project") out.push({ ar: "راجع مهام المشروع الأضعف: غالبًا فيه مهام من غير مسؤول أو من غير تاريخ.", en: "Review the weakest project's tasks: usually some have no owner or no date." });
      if (x.k === "stock") out.push({ ar: "اطلب الأصناف اللي تحت الحد قبل ما تخلص.", en: "Order the items below the minimum before they run out." });
      if (x.k === "tasks") out.push({ ar: "أجّل أو اقفل المهام اللي فات ميعادها، أو غيّر تاريخها.", en: "Close, reschedule or drop the tasks that are past due." });
    });
    if (!out.length) out.push({ ar: "مفيش نقطة ضعف واضحة في الأرقام دلوقتي.", en: "No clear weak point in the numbers right now." });
    return out;
  }
  return { command: command, summary: summary, meeting: meeting, dateIn: dateIn, norm: norm, extra: extra, weaknesses: weaknesses, improvements: improvements, ROUTES: ROUTES };
})();
if (typeof module !== "undefined" && module.exports) module.exports = { AIX };
