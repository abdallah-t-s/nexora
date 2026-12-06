/* ---- aix.js ---- */
const AIX = (function () {
  "use strict";
  const AR = /[\u0600-\u06FF]/;
  function norm(s) { return String(s || "").toLowerCase().replace(/[\u064B-\u0652]/g, "").replace(/[إأآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/\s+/g, " ").trim(); }
  function hasAny(t, words) { return words.some((w) => t.indexOf(w) > -1); }
  function Lx(ar, en) { return (typeof L === "function") ? L(ar, en) : en; }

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

  function command(text, nowISO) {
    const raw = String(text || "");
    const t = norm(raw);
    if (!t) return { kind: "empty" };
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

/* ---- app28.js ---- */
if (typeof I18N !== "undefined") {
  const NX_NOTE = { ar: "أربع أدوات على الجهاز: سؤال بيتحوّل لاستعلام على بياناتك، وملخص كل سطر فيه مجموع ومصدره، وتعليمات بتتحوّل لمهمة أو موعد أو ملاحظة أو شاشة بعد ما تشوفها، واستخراج قرارات ومهام من ملاحظات اجتماع بقواعد مكتوبة، مع نقاط ضعف وفرص تحسين من نفس الأرقام. مش نموذج لغوي: المحادثة الحرة والصياغة الجديدة محتاجين سيرفر ومفتاح API.", en: "Four tools on the device: a question mapped to a real query on your data; a summary whose every line is a total with its source printed; an instruction turned into a task, an appointment, a note or a screen after you see it; and meeting notes split into decisions and action items by written rules, with weak points and improvement steps read off the same numbers. Not a language model: free chat and new wording need a server and an API key." };
  Object.keys(NX_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.ai"] = NX_NOTE[lang]; });
}
function renderAnswer(res) {
  if (!res) return "";
  if (res.intent === "unknown") {
    return '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(res.title) + ". " + esc(L("جرّب سؤال زي: ", "Try a question like: ")) + AI_SUGGEST.map((x) => esc(L(x[0], x[1]))).join(" · ") + "</span></div>";
  }
  return '<div class="stack" style="gap:8px"><div style="font-weight:600">' + esc(res.title) + "</div>" +
    res.rows.map((r) => '<div class="row-between small"><span class="muted">' + esc(r[0]) + '</span><b class="num">' + esc(r[1]) + "</b></div>").join("") +
    (res.href ? '<a class="btn btn-ghost btn-sm" style="align-self:flex-start;margin-top:6px" href="' + res.href + '">' + esc(L("افتح الشاشة", "Open the screen")) + "</a>" : "") +
    '<p class="small muted" style="margin-top:6px">' + esc(L("الإجابة محسوبة من بياناتك المحلية لحظة السؤال.", "Computed from your local data at the moment you asked.")) + "</p></div>";
}
const AI_SUGGEST = [["الفواتير المتأخرة", "overdue invoices"], ["أكبر العملاء", "top customers"], ["الإيرادات", "revenue"], ["توقع الشهر الجاي", "forecast next month"], ["مخزون ناقص", "low stock"]];
const AI_TABS = [["ask", "اسأل بياناتك", "Ask your data"], ["summary", "لخّص", "Summarize"], ["cmd", "تعليمات لإجراء", "Instruction to action"], ["meet", "ملخص اجتماع", "Meeting notes"]];

function aiPendingHTML(p) {
  if (!p) return "";
  if (!p.ok) return '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("مقدرتش أفهم المطلوب من الجملة دي.", "I could not read an action out of that sentence.")) + "</span></div>";
  const kindLabel = p.kind === "task" ? L("مهمة", "Task") : p.kind === "appointment" ? L("موعد", "Appointment") : p.kind === "note" ? L("ملاحظة", "Note") : L("شاشة", "Screen");
  if (p.kind === "route") return '<div class="note">' + icon("info", 15) + "<span>" + esc(L("هيفتح: ", "Will open: ")) + esc(p.href) + '</span></div><a class="btn btn-primary btn-sm" style="margin-top:8px" href="' + p.href + '">' + esc(L("افتح", "Open")) + "</a>";
  return '<div class="card" style="margin-top:10px"><div class="row-between"><div><div class="card-title">' + esc(kindLabel) + ": " + esc(p.label) + "</div>" +
    '<div class="card-sub">' + esc(p.due ? L("تاريخ: ", "Due: ") + p.due : p.date ? L("التاريخ: ", "Date: ") + p.date : L("من غير تاريخ", "No date")) + "</div></div>" +
    '<div class="row" style="gap:6px"><button class="btn btn-primary btn-sm" data-act="ai-cmd-ok">' + esc(L("أنشئها", "Create it")) + '</button><button class="btn btn-ghost btn-sm" data-act="ai-cmd-no">' + esc(L("إلغاء", "Cancel")) + "</button></div></div>" +
    '<p class="small muted" style="margin:8px 0 0">' + esc(L("الجملة اتحوّلت لقاعدة ثابتة، ومفيش حاجة اتكتبت قبل ما تدوس.", "The sentence was mapped by fixed rules, and nothing is written until you press.")) + "</p></div>";
}

function aiSummaryHTML(s) {
  if (!s) return "";
  const num = (v) => (typeof fmtMoney === "function" && Math.abs(v) >= 1000 ? fmtMoney(v, true) : String(v));
  return '<div class="card" style="margin-top:10px"><div class="card-title">' + esc(s.title) + "</div>" +
    '<div class="table-wrap" style="margin-top:8px"><table class="tbl"><thead><tr><th>' + esc(L("البند", "Line")) + "</th><th>" + esc(L("القيمة", "Value")) + "</th><th>" + esc(L("التغيير", "Change")) + "</th><th>" + esc(L("مصدر الرقم", "Where the number comes from")) + "</th></tr></thead><tbody>" +
    s.lines.map((l) => "<tr><td>" + esc(l.label) + '</td><td class="num"><b>' + esc(num(l.value)) + "</b></td><td>" +
      (l.pct === null || l.pct === undefined ? '<span class="muted">-</span>' : '<span class="badge ' + (l.pct >= 0 ? "b-ok" : "b-warn") + '">' + (l.pct >= 0 ? "+" : "") + l.pct + "%</span>") +
      '</td><td class="small muted">' + esc(l.from || "") + "</td></tr>").join("") + "</tbody></table></div>" +
    aiAnalysisHTML() + "</div>";
}
function aiAnalysisHTML() {
  if (typeof AIX === "undefined" || typeof DB === "undefined") return "";
  const now = new Date().toISOString();
  const w = AIX.weaknesses(DB.data, now), im = AIX.improvements(DB.data, now);
  return '<div style="margin-top:12px"><div class="card-sub">' + esc(L("نقاط الضعف", "Weak points")) + " (" + w.length + ")</div>" +
    (w.length ? '<ul class="small" style="margin:6px 0 0;padding-inline-start:18px">' + w.map((x) => "<li>" + esc(L(x.ar, x.en)) + ' <span class="muted">· ' + esc(x.from) + "</span></li>").join("") + "</ul>"
      : '<p class="small muted">' + esc(L("مفيش نقطة ضعف واضحة.", "No clear weak point.")) + "</p>") + "</div>" +
    '<div style="margin-top:10px"><div class="card-sub">' + esc(L("فرص التحسين", "What to improve")) + " (" + im.length + ")</div>" +
    '<ul class="small" style="margin:6px 0 0;padding-inline-start:18px">' + im.map((x) => "<li>" + esc(L(x.ar, x.en)) + "</li>").join("") + "</ul></div>";
}

function aiMeetingHTML(m) {
  if (!m) return "";
  const block = (title, list, cls) => '<div style="margin-top:10px"><div class="card-sub">' + esc(title) + " (" + list.length + ")</div>" +
    (list.length ? '<ul class="small" style="margin:6px 0 0;padding-inline-start:18px">' + list.map((x) => "<li>" + esc(x.text) + ' <span class="muted">· ' + esc(x.rule) + "</span></li>").join("") + "</ul>" : '<p class="small muted">' + esc(L("مفيش.", "None.")) + "</p>") + "</div>";
  return '<div class="card" style="margin-top:10px"><div class="card-title">' + esc(L("الملخص المستخرج", "What was extracted")) + '</div>' +
    '<div class="card-sub">' + esc(m.lines + " " + L("سطر اتقرأ", "lines read") + " · " + m.dates.length + " " + L("تاريخ", "dates") + " · " + m.amounts.length + " " + L("مبلغ", "amounts")) + "</div>" +
    block(L("قرارات", "Decisions"), m.decisions) + block(L("مهام مطلوبة", "Action items"), m.actions) +
    (m.dates.length ? '<div style="margin-top:10px"><div class="card-sub">' + esc(L("تواريخ", "Dates")) + '</div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + m.dates.map((d) => '<span class="badge b-muted">' + esc(d) + "</span>").join("") + "</div></div>" : "") +
    (m.amounts.length ? '<div style="margin-top:10px"><div class="card-sub">' + esc(L("مبالغ", "Amounts")) + '</div><div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + m.amounts.map((d) => '<span class="badge b-cyan">' + esc(d) + "</span>").join("") + "</div></div>" : "") +
    '<p class="small muted" style="margin-top:10px">' + esc(L("الاستخراج بقواعد كلمات مفتاحية، مش فهم لغوي: القاعدة اللي طابقت مكتوبة جنب كل سطر.", "Extraction is by keyword rules, not understanding: the rule that matched is printed next to every line.")) + "</p></div>";
}

function viewAI() {
  const ins = computeInsights();
  const tab = UI.aiTab || "ask";
  const sev = { high: ["b-danger", L("عاجل", "High")], med: ["b-warn", L("متوسط", "Medium")], low: ["b-cyan", L("منخفض", "Low")], info: ["b-muted", L("معلومة", "Info")] };
  const ev = (e) => Object.keys(e).filter((k) => typeof e[k] === "number").map((k) => k + "=" + (Math.abs(e[k]) < 10 && e[k] % 1 ? e[k].toFixed(2) : Math.round(e[k]))).join(" · ");
  const tabs = '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px">' + AI_TABS.map((x) =>
    '<button class="btn btn-sm ' + (tab === x[0] ? "btn-primary" : "btn-ghost") + '" data-act="ai-tab" data-tab="' + x[0] + '">' + esc(L(x[1], x[2])) + "</button>").join("") + "</div>";
  const askBody = '<div class="row" style="gap:9px"><input id="aiq" class="input" style="flex:1" placeholder="' + esc(L("مثلًا: إيه الفواتير المتأخرة؟", "e.g. which invoices are overdue?")) + '" autocomplete="off">' +
    '<button class="btn btn-primary" data-act="aiask">' + esc(L("اسأل", "Ask")) + "</button></div>" +
    '<div class="row" style="gap:7px;flex-wrap:wrap;margin-top:10px">' + AI_SUGGEST.map((x) => '<button class="chip" data-act="aichip" data-q="' + esc(x[1]) + '">' + esc(L(x[0], x[1])) + "</button>").join("") + "</div>" +
    '<div id="aiAnswer" style="margin-top:14px">' + (UI.aiAnswer || "") + "</div>";
  const sumBody = '<div class="row" style="gap:7px;flex-wrap:wrap">' +
    [["company", L("الشركة النهاردة", "The company today")], ["month", L("الشهر ده مقابل اللي فات", "This month against last")], ["project", L("المشروعات", "Projects")]].map((x) =>
      '<button class="btn btn-ghost btn-sm" data-act="ai-sum" data-k="' + x[0] + '">' + esc(x[1]) + "</button>").join("") + "</div>" +
    '<div id="aiSum">' + (UI.aiSum || "") + "</div>";
  const cmdBody = '<div class="row" style="gap:9px"><input id="aiCmd" class="input" style="flex:1" placeholder="' + esc(L("مثلًا: اعمل مهمة متابعة عرض سعر بكرة", "e.g. add a task to follow up the quote tomorrow")) + '" autocomplete="off">' +
    '<button class="btn btn-primary" data-act="ai-cmd">' + esc(L("افهمها", "Read it")) + "</button></div>" +
    '<div class="row" style="gap:7px;flex-wrap:wrap;margin-top:8px">' +
    [[L("اعمل مهمة مراجعة العقد بكرة", "add a task to review the contract tomorrow")], [L("موعد اجتماع الفريق 2026-12-08", "appointment team meeting 2026-12-08")], [L("افتح الفواتير", "open invoices")]].map((x) =>
      '<button class="chip" data-act="ai-cmd-chip" data-q="' + esc(x[0]) + '">' + esc(x[0]) + "</button>").join("") + "</div>" +
    '<div id="aiCmdOut" style="margin-top:12px">' + (UI.aiCmdOut || "") + "</div>";
  const meetBody = '<textarea class="input" id="aiMeet" rows="6" placeholder="' + esc(L("الصق ملاحظات الاجتماع هنا، سطر لكل نقطة.", "Paste the meeting notes here, one point per line.")) + '"></textarea>' +
    '<button class="btn btn-primary btn-sm" style="margin-top:8px" data-act="ai-meet">' + esc(L("استخرج القرارات والمهام", "Extract decisions and actions")) + "</button>" +
    '<div id="aiMeetOut">' + (UI.aiMeetOut || "") + "</div>";
  const cardBody = tab === "summary" ? sumBody : tab === "cmd" ? cmdBody : tab === "meet" ? meetBody : askBody;
  const cardTitle = tab === "summary" ? L("لخّص بياناتك", "Summarize your data") : tab === "cmd" ? L("حوّل تعليماتك لإجراء", "Turn an instruction into an action") : tab === "meet" ? L("لخّص اجتماع", "Summarize a meeting") : L("اسأل بياناتك", "Ask your data");
  const cardSub = tab === "summary" ? L("كل سطر مجموع من بياناتك، ومصدر الرقم مكتوب جنبه. مفيش صياغة من نموذج.", "Every line is a total over your data with its source printed beside it. No model wrote it.")
    : tab === "cmd" ? L("الجملة بتتحوّل لقاعدة ثابتة، وبتتشوف قبل ما تتكتب. مش فهم لغوي.", "The sentence is mapped by fixed rules and shown before anything is written. Not language understanding.")
      : tab === "meet" ? L("قرارات ومهام وتواريخ بمطابقة كلمات، والقاعدة اللي طابقت مكتوبة.", "Decisions, action items and dates by keyword matching, with the rule that matched printed.")
        : L("السؤال بيتحوّل لاستعلام حقيقي على بياناتك المحلية. مش محادثة مع نموذج لغوي.", "Your question is mapped to a real query on your local data. It is not a chat with a language model.");
  return '<div class="page-head"><div><h1>' + esc(t("ai.title")) + '</h1><p class="sub">' + esc(L("تحليلات محسوبة من بياناتك: اتجاهات وشذوذ وتوقع وتصنيف مخاطر، بقوالب نصية ومن غير نموذج لغوي.", "Insights computed from your data: trends, anomalies, forecasts and risk flags, from templates and without a language model.")) + "</p></div></div>" +
    tabs + card(cardTitle, cardSub, cardBody) +
    '<div style="margin-top:16px">' + card(L("تحليلات من بياناتك", "Insights from your data"), ins.length + L(" نتيجة، مرتبة بالأهمية", " findings, ordered by severity"),
      ins.length ? '<div class="stack" style="gap:0">' + ins.map((i) => '<a class="row" href="' + (i.href || "#/ai") + '" style="gap:11px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line)">' +
        badge(sev[i.severity][1], sev[i.severity][0]) + '<div><div style="font-size:13.5px;line-height:1.7">' + esc(L(i.ar, i.en)) + '</div><div class="small muted num" style="margin-top:3px">' + esc(ev(i.evidence)) + "</div></div></a>").join("") + "</div>"
        : '<p class="small muted">' + esc(L("البيانات مش كافية لتحليل.", "Not enough data to analyse.")) + "</p>") + "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(L("اللي بيحسبه فعلًا", "What it really computes"), "", '<div class="note">' + icon("checkCircle", 16) + "<span>" + esc(L("انحدار خطي للاتجاه، درجة الانحراف (z-score) للشذوذ، نسب التركّز، أعمار الفواتير، تغطية المخزون مقابل زمن التوريد، حرق الميزانية مقابل التقدم، وتوقع من محرك بحوث العمليات. كل رقم في النص طالع من حساب وبيتعرض تحته.", "Linear regression for trend, z-scores for anomalies, concentration shares, invoice aging, stock cover against lead time, budget burn against progress, and a forecast from the OR engine. Every number in a sentence comes from a calculation and is shown under it.")) + "</span></div>") +
      card(L("اللي محتاج نموذج لغوي وسيرفر", "What needs a language model and a server"), "", '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(L("محادثة حرة، كتابة ملخصات بصياغة جديدة، فهم أسئلة غير محفوظة، وتحليل مستندات. ده محتاج مفتاح API وسيرفر يحميه. نقطة الربط جاهزة: API.aiChat() في api.js بترفض دلوقتي بصراحة، وتتبدّل بنداء HTTP لما السيرفر يتوفر.", "Free chat, summaries written in new wording, understanding unseen questions and document analysis. That needs an API key and a server to protect it. The seam is ready: API.aiChat() in api.js rejects honestly today and is swapped for an HTTP call once a server exists.")) + "</span></div>") +
    "</div>";
}

window.nxAct = (function (prev) {
  return function (act, el) {
    const A = String(act || "");
    if (A === "ai-tab") { UI.aiTab = el.dataset.tab || "ask"; renderPage(); return true; }
    if (A === "ai-sum") {
      const k = el.dataset.k || "company";
      UI.aiSum = aiSummaryHTML(AIX.summary(DB.data, k, new Date().toISOString()));
      const box = document.getElementById("aiSum");
      if (box) box.innerHTML = UI.aiSum;
      return true;
    }
    if (A === "ai-cmd" || A === "ai-cmd-chip") {
      const inp = document.getElementById("aiCmd");
      if (A === "ai-cmd-chip" && inp) inp.value = el.dataset.q || "";
      const text = inp ? inp.value : "";
      const p = AIX.command(text, new Date().toISOString());
      UI.aiPending = p;
      if (p.kind === "ask") {
        UI.aiCmdOut = renderAnswer(answerQuery(text));
        UI.aiPending = null;
      } else {
        UI.aiCmdOut = aiPendingHTML(p);
      }
      const out = document.getElementById("aiCmdOut");
      if (out) out.innerHTML = UI.aiCmdOut;
      return true;
    }
    if (A === "ai-cmd-no") { UI.aiPending = null; UI.aiCmdOut = ""; const o = document.getElementById("aiCmdOut"); if (o) o.innerHTML = ""; return true; }
    if (A === "ai-cmd-ok") {
      const p = UI.aiPending;
      if (!p || !p.ok) return true;
      const id = "ai_" + Date.now().toString(36);
      let made = "";
      if (p.kind === "task") {
        DB.add("tasks", { id: id, title: p.title, due: p.due || todayISO(), done: false, priority: "med", assignee: "" });
        made = L("المهمة اتضافت", "The task was added");
      } else if (p.kind === "appointment") {
        DB.add("appointments", { id: id, title: p.title, date: p.date || todayISO(), time: "", place: "", note: L("من المساعد المحلي", "From the local assistant") });
        made = L("الموعد اتضاف", "The appointment was added");
      } else if (p.kind === "note") {
        DB.add("notes", { id: id, title: p.title, body: p.body || p.title, tags: "", updated: todayISO() });
        made = L("الملاحظة اتضافت", "The note was added");
      }
      DB.audit("assistant.action", p.kind, id, p.label || "");
      DB.flush();
      UI.aiPending = null; UI.aiCmdOut = "";
      renderPage();
      if (made) toast(made, "ok");
      return true;
    }
    if (A === "ai-meet") {
      const ta = document.getElementById("aiMeet");
      const text = ta ? ta.value : "";
      UI.aiMeetOut = text.trim() ? aiMeetingHTML(AIX.meeting(text)) : '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("الصق ملاحظات الأول.", "Paste the notes first.")) + "</span></div>";
      const box = document.getElementById("aiMeetOut");
      if (box) box.innerHTML = UI.aiMeetOut;
      return true;
    }
    return prev ? prev(act, el) : false;
  };
})(window.nxAct);
