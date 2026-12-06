/* ---- pxx.js ---- */
const PXAI = (function () {
  "use strict";
  function Lx(ar, en) { return (typeof L === "function") ? L(ar, en) : en; }
  function key(iso) { return String(iso || "").slice(0, 10); }
  function daysBetween(a, b) { return Math.round((Date.parse(key(b)) - Date.parse(key(a))) / 86400000); }
  function shiftDay(iso, n) { const d = new Date(key(iso) + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function open(tasks) { return (tasks || []).filter((t) => t && !t.done); }

  function score(t, nowISO) {
    const today = key(nowISO), why = [];
    let n = 0;
    const left = t.due ? daysBetween(today, t.due) : null;
    if (left !== null && left < 0) { n += 40 + Math.min(20, -left * 2); why.push(Lx("فات ميعادها " + (-left) + " يوم", (-left) + " days late")); }
    else if (left === 0) { n += 30; why.push(Lx("مستحقة النهاردة", "due today")); }
    else if (left !== null && left <= 2) { n += 20; why.push(Lx("فاضل " + left + " يوم", left + " day(s) left")); }
    else if (left !== null && left <= 7) { n += 10; why.push(Lx("خلال الأسبوع", "due this week")); }
    if (left === null) { n += 5; why.push(Lx("من غير تاريخ", "no date")); }
    if (t.priority === "high") { n += 15; why.push(Lx("أولوية عالية", "high priority")); }
    else if (t.priority === "med") { n += 5; }
    if (t.goalId) { n += 10; why.push(Lx("مرتبطة بهدف", "linked to a goal")); }
    return { n: n, why: why };
  }
  function prioritize(personal, nowISO) {
    return open(personal && personal.tasks)
      .map((t) => { const s = score(t, nowISO); return { id: t.id, title: t.title, due: t.due || "", score: s.n, why: s.why }; })
      .sort((a, b) => b.score - a.score);
  }
  function habitsDue(personal, nowISO) {
    const today = key(nowISO);
    return ((personal && personal.habits) || []).filter((h) => (h.logs || []).indexOf(today) === -1)
      .map((h) => ({ id: h.id, name: h.name || h.nameEn || "", streak: streak(h, nowISO) }));
  }
  function streak(h, nowISO) {
    const logs = (h && h.logs) || [];
    let n = 0, d = key(nowISO);
    if (logs.indexOf(d) === -1) d = shiftDay(d, -1);
    while (logs.indexOf(d) > -1) { n++; d = shiftDay(d, -1); }
    return n;
  }
  function dayPlan(personal, nowISO) {
    const list = prioritize(personal, nowISO);
    return {
      date: key(nowISO),
      blocks: [
        { when: Lx("الصبح", "Morning"), items: list.slice(0, 3) },
        { when: Lx("بعد الضهر", "Afternoon"), items: list.slice(3, 6) },
        { when: Lx("بالليل", "Evening"), items: list.slice(6, 9) }
      ],
      habits: habitsDue(personal, nowISO),
      open: list.length,
      late: list.filter((x) => x.why.some((w) => /فات|late/.test(w))).length
    };
  }
  function plan(personal, days, nowISO) {
    const list = prioritize(personal, nowISO);
    const out = [];
    const n = Math.max(1, Math.min(14, Number(days) || 3));
    for (let i = 0; i < n; i++) out.push({ date: shiftDay(nowISO, i), items: list.slice(i * 3, i * 3 + 3) });
    return out;
  }
  function commitments(personal, nowISO) {
    const today = key(nowISO);
    const openTasks = open(personal && personal.tasks);
    const late = openTasks.filter((t) => t.due && daysBetween(today, t.due) < 0);
    const dueToday = openTasks.filter((t) => t.due && daysBetween(today, t.due) === 0);
    const noDate = openTasks.filter((t) => !t.due);
    const brokenHabits = ((personal && personal.habits) || []).filter((h) => (h.logs || []).indexOf(today) === -1 && (h.logs || []).indexOf(shiftDay(today, -1)) === -1)
      .map((h) => h.name || h.nameEn || "");
    return {
      late: late.map((t) => ({ id: t.id, title: t.title, due: t.due })),
      today: dueToday.map((t) => ({ id: t.id, title: t.title })),
      noDate: noDate.length,
      brokenHabits: brokenHabits
    };
  }
  function goals(personal, nowISO) {
    const today = key(nowISO);
    return ((personal && personal.goals) || []).map((g) => {
      const target = Number(g.target) || 0, current = Number(g.current) || 0;
      const pct = target ? Math.min(100, Math.round((current / target) * 100)) : 0;
      const left = Math.max(0, target - current);
      const daysLeft = g.deadline ? daysBetween(today, g.deadline) : null;
      const weeksLeft = daysLeft === null ? null : Math.max(1, Math.ceil(daysLeft / 7));
      const perWeek = weeksLeft ? Math.round((left / weeksLeft) * 10) / 10 : null;
      const atRisk = daysLeft !== null && daysLeft <= 0 ? left > 0 : (daysLeft !== null && perWeek !== null && perWeek > 0 && daysLeft < 45 && pct < 50);
      return { id: g.id, title: g.title, pct: pct, left: left, unit: g.unit || "", daysLeft: daysLeft, perWeek: perWeek, atRisk: !!atRisk };
    });
  }
  function tips(personal, nowISO) {
    const out = [];
    const c = commitments(personal, nowISO);
    const gs = goals(personal, nowISO);
    const list = prioritize(personal, nowISO);
    if (c.late.length) out.push({ ar: "ابدأ بالمتأخر: " + c.late.length + " التزام فات ميعاده، وأقدمهم أول.", en: "Start with what is late: " + c.late.length + " commitment(s) past due, oldest first.", why: "due date before today" });
    if (c.noDate > 3) out.push({ ar: c.noDate + " مهمة من غير تاريخ. أي واحدة من غير تاريخ مش هتتخطط لوحدها.", en: c.noDate + " tasks have no date. A task with no date never plans itself.", why: "count of tasks without a due date" });
    const risky = gs.filter((g) => g.atRisk);
    if (risky.length) out.push({ ar: "هدف \"" + risky[0].title + "\" محتاج " + risky[0].perWeek + " " + risky[0].unit + " في الأسبوع عشان يخلص في ميعاده.", en: "The goal \"" + risky[0].title + "\" needs " + risky[0].perWeek + " " + risky[0].unit + " a week to land on time.", why: "remaining over weeks left" });
    if (c.brokenHabits.length) out.push({ ar: "عادة \"" + c.brokenHabits[0] + "\" واقفة من يومين. أصغر خطوة النهاردة أحسن من خطة كبيرة بكرة.", en: "The habit \"" + c.brokenHabits[0] + "\" has been missed two days. A small step today beats a big plan tomorrow.", why: "no log today or yesterday" });
    const heavy = list.filter((x) => x.due === key(nowISO)).length;
    if (heavy >= 4) out.push({ ar: heavy + " مهام مستحقة النهاردة. انقل اتنين منهم لبكرة بدل ما تخلص نصهم.", en: heavy + " tasks are due today. Move two to tomorrow instead of half-finishing them.", why: "tasks due today" });
    if (!out.length) out.push({ ar: "الخطة متوازنة: مفيش متأخرات ولا عادة واقفة.", en: "The plan is balanced: nothing late and no habit dropped.", why: "no rule fired" });
    return out;
  }
  function readTask(text, nowISO) {
    const raw = String(text || "").trim();
    if (!raw) return { ok: false };
    const m = raw.match(/\d{4}-\d{2}-\d{2}|\b\d{1,2}[\/]\d{1,2}(?:[\/]\d{2,4})?\b/);
    let due = m ? m[0] : "";
    if (due && due.indexOf("-") === -1) {
      const p = due.split("/");
      const y = p[2] ? (p[2].length === 2 ? "20" + p[2] : p[2]) : String(new Date(key(nowISO)).getUTCFullYear());
      due = y + "-" + ("0" + p[1]).slice(-2) + "-" + ("0" + p[0]).slice(-2);
    }
    if (!due && /بكرة|بكره|غدا|غدًا|tomorrow/i.test(raw)) due = shiftDay(nowISO, 1);
    if (!due && /النهاردة|النهارده|اليوم|today/i.test(raw)) due = key(nowISO);
    const title = raw
      .replace(/^(اعمل|ضيف|أضف|سجل|add|create)\s*/i, "")
      .replace(/^(a|an|the)\s+/i, "")
      .replace(/^(مهمة|مهمه|task)\s*/i, "")
      .replace(m ? m[0] : "", "")
      .replace(/(بكرة|بكره|غدا|غدًا|النهاردة|النهارده|اليوم|tomorrow|today)/gi, "")
      .replace(/\s+/g, " ").replace(/^[\s:،,-]+|[\s:،,-]+$/g, "");
    return title ? { ok: true, title: title, due: due } : { ok: false };
  }
  return { score: score, prioritize: prioritize, readTask: readTask, dayPlan: dayPlan, plan: plan, commitments: commitments, goals: goals, tips: tips, streak: streak, shiftDay: shiftDay };
})();
if (typeof module !== "undefined" && module.exports) module.exports = { PXAI };

/* ---- app27.js ---- */
function viewPersonal(sub) {
  const P = DB.personal;
  const tab = ["assistant", "tasks", "goals", "habits", "finance"].indexOf(sub) > -1 ? sub : "overview";
  const banner = '<div class="personal-banner">' + icon("shield", 18) + "<span>" + esc(t("per.isolation")) + "</span></div>";
  const head = '<div class="page-head"><div><h1>' + esc(t("per.title")) + '</h1><p class="sub">' + esc(t("per.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="ptasks">' + icon("plus", 15) + esc(t("per.new_task")) + "</button></div></div>";
  const tabs = '<div class="tabs" style="margin-bottom:18px">' +
    [["assistant", "per.tab.assistant"], ["overview", "per.tab.overview"], ["tasks", "per.tab.tasks"], ["goals", "per.tab.goals"], ["habits", "per.tab.habits"], ["finance", "per.tab.finance"]].map((x) =>
      '<a class="tab' + (tab === x[0] ? " is-active" : "") + '" href="#/personal/' + x[0] + '">' + esc(t(x[1])) + "</a>").join("") + "</div>";

  const today = todayISO();
  const monthKeyNow = today.slice(0, 7);
  const spend = P.expenses.filter((e) => (e.date || "").slice(0, 7) === monthKeyNow).reduce((a, b) => a + Number(b.amount || 0), 0);
  const budget = Number(P.settings.budget || 0);

  if (tab === "overview") {
    const todayTasks = P.tasks.filter((x) => !x.done && x.due <= today);
    const goalsHTML = P.goals.map((g) => {
      const pct = g.target ? Math.min(100, Math.round((Number(g.current) / Number(g.target)) * 100)) : 0;
      return '<div style="margin-bottom:13px"><div class="row-between small" style="margin-bottom:6px"><span>' + esc(g.title) + '</span><b class="num">' + pct + "%</b></div>" +
        progressBar(pct) + '<div class="tiny muted" style="margin-top:4px">' + fmtNum(g.current) + " / " + fmtNum(g.target) + " " + esc(g.unit || "") + "</div></div>";
    }).join("");
    const days = lastDays(7);
    const habitsHTML = P.habits.map((h) => '<div class="habit-row"><div><div style="font-size:13px;font-weight:600">' + esc(pick(h, "name")) + '</div><div class="tiny muted">' + habitStreak(h) + " " + esc(t("per.streak")) + "</div></div>" +
      '<div class="habit-days">' + days.map((d) => '<div class="habit-day' + ((h.logs || []).indexOf(d) > -1 ? " on" : "") + (d === today ? " today" : "") + '">' + d.slice(8) + "</div>").join("") + "</div></div>").join("");
    return head + banner + tabs +
      '<div class="kpis" style="margin-bottom:16px">' +
        kpi(t("per.today_tasks"), String(todayTasks.length), L(P.tasks.filter((x) => !x.done).length + " مفتوحة", P.tasks.filter((x) => !x.done).length + " open")) +
        kpi(t("per.spend_month"), fmtMoney(spend, true), budget ? L("من " + fmtMoney(budget, true), "of " + fmtMoney(budget, true)) : "") +
        kpi(t("per.goals_progress"), P.goals.length ? Math.round(P.goals.reduce((a, g) => a + (g.target ? Math.min(100, (g.current / g.target) * 100) : 0), 0) / P.goals.length) + "%" : "—", "") +
        kpi(t("per.habits_week"), String(P.habits.length), L("عادة متابعة", "habits tracked")) +
      "</div>" +
      '<div class="grid g2">' +
        card(t("per.today_tasks"), "", todayTasks.length ? '<div class="stack" style="gap:2px">' + todayTasks.map((x) =>
          '<div class="row-between" style="padding:10px 2px;border-bottom:1px solid var(--line)"><span class="row" style="gap:10px"><input type="checkbox" aria-label="' + esc(x.title) + '" data-act="ptoggle" data-id="' + x.id + '"><span style="font-size:13px">' + esc(x.title) + '</span></span>' +
          '<span class="small muted nowrap">' + esc(fmtDate(x.due)) + "</span></div>").join("") + "</div>" : emptyState(t("per.done_today"), "", "checkCircle")) +
        card(t("per.goals_progress"), "", goalsHTML || emptyState(t("per.empty"), "", "target")) +
      "</div>" +
      '<div style="margin-top:16px">' + card(t("per.habits_week"), "", habitsHTML || emptyState(t("per.empty"), "", "flame")) + "</div>";
  }

  if (tab === "tasks") {
    const rows = P.tasks.slice().sort((a, b) => (a.due || "").localeCompare(b.due || ""));
    return head + banner + tabs + '<div class="card card-tight">' + dataTable([
      { label: "", render: (r) => '<input type="checkbox" aria-label="' + esc(r.title || r.name || "") + '" data-act="ptoggle" data-id="' + r.id + '"' + (r.done ? " checked" : "") + ">" },
      { label: t("per.f.title"), render: (r) => '<span style="' + (r.done ? "text-decoration:line-through;color:var(--muted)" : "font-weight:600") + '">' + esc(r.title) + "</span>" },
      { label: t("per.f.due"), render: (r) => '<span class="small' + (!r.done && r.due < today ? " trend-down" : " muted") + '">' + esc(fmtDate(r.due)) + "</span>" },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("ptasks", r.id) }
    ], rows, { empty: t("per.empty"), icon: "check" }) + "</div>";
  }

  if (tab === "goals") {
    const cards = P.goals.map((g) => {
      const pct = g.target ? Math.min(100, Math.round((Number(g.current) / Number(g.target)) * 100)) : 0;
      return '<div class="card"><div class="row-between" style="align-items:flex-start"><div><div class="card-title">' + esc(g.title) + '</div><div class="card-sub">' + esc(t("per.f.deadline")) + ": " + esc(fmtDate(g.deadline)) + "</div></div>" +
        '<div class="row" style="gap:4px"><button class="btn-quiet" data-act="goalinc" data-id="' + g.id + '" title="+1">' + icon("plus", 15) + "</button>" +
        '<button class="btn-quiet" data-act="edit" data-schema="pgoals" data-id="' + g.id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 15) + "</button>" +
        '<button class="btn-quiet" data-act="del" data-schema="pgoals" data-id="' + g.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 15) + "</button></div></div>" +
        '<div class="row-between small" style="margin:14px 0 7px"><span class="muted">' + fmtNum(g.current) + " / " + fmtNum(g.target) + " " + esc(g.unit || "") + '</span><b>' + pct + "%</b></div>" + progressBar(pct) + "</div>";
    }).join("");
    return head + banner + tabs + '<div class="row" style="margin-bottom:14px"><button class="btn btn-primary" data-act="new" data-schema="pgoals">' + icon("plus", 15) + esc(t("per.new_goal")) + "</button></div>" +
      (P.goals.length ? '<div class="grid g2">' + cards + "</div>" : emptyState(t("per.empty"), "", "target"));
  }

  if (tab === "habits") {
    const days = lastDays(7);
    const rows = P.habits.map((h) => '<div class="habit-row"><div><div style="font-size:13.5px;font-weight:600">' + esc(pick(h, "name")) + '</div>' +
      '<div class="tiny muted">' + habitStreak(h) + " " + esc(t("per.streak")) + " · " + (h.logs || []).length + " " + esc(L("مرة", "times")) + "</div></div>" +
      '<div class="row" style="gap:10px"><div class="habit-days">' + days.map((d) => '<button class="habit-day' + ((h.logs || []).indexOf(d) > -1 ? " on" : "") + (d === today ? " today" : "") + '" data-act="habit" data-id="' + h.id + '" data-date="' + d + '">' + d.slice(8) + "</button>").join("") + "</div>" +
      '<button class="btn-quiet" data-act="del" data-schema="phabits" data-id="' + h.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button></div></div>").join("");
    return head + banner + tabs + '<div class="row" style="margin-bottom:14px"><button class="btn btn-primary" data-act="new" data-schema="phabits">' + icon("plus", 15) + esc(t("per.new_habit")) + "</button></div>" +
      (P.habits.length ? '<div class="card"><div class="habit-grid">' + rows + "</div></div>" : emptyState(t("per.empty"), "", "flame"));
  }

  if (tab === "assistant") return head + banner + tabs + pxAssistantHTML();

  const left = budget - spend;
  const rows = P.expenses.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  return head + banner + tabs +
    '<div class="grid g2" style="margin-bottom:16px">' +
      card(t("per.spend_month"), "", '<div class="big-num num">' + fmtMoney(spend) + "</div>" +
        (budget ? '<div class="row-between small" style="margin:12px 0 7px"><span class="muted">' + esc(t("per.balance")) + '</span><b style="color:' + (left >= 0 ? "#3ED9A4" : "#FF8A93") + '">' + fmtMoney(left) + "</b></div>" + progressBar(budget ? (spend / budget) * 100 : 0, spend > budget) : "")) +
      card(t("per.budget"), "", '<div class="field"><label>' + esc(t("per.budget")) + '</label><input class="input" type="number" id="pbudget" value="' + budget + '">' +
        '<button class="btn btn-ghost btn-sm" style="margin-top:8px" data-act="savebudget">' + esc(t("common.save")) + "</button></div>") +
    "</div>" +
    '<div class="row" style="margin-bottom:14px"><button class="btn btn-primary" data-act="new" data-schema="pexpenses">' + icon("plus", 15) + esc(t("per.new_expense")) + "</button></div>" +
    '<div class="card card-tight">' + dataTable([
      { label: t("per.f.category"), render: (r) => '<span class="cell-main">' + esc(r.category) + "</span>" },
      { label: t("common.date"), render: (r) => '<span class="small muted">' + esc(fmtDate(r.date)) + "</span>" },
      { label: t("common.amount"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.amount) + "</span>" },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("pexpenses", r.id) }
    ], rows, { empty: t("per.empty"), icon: "wallet" }) + "</div>";
}

function pxAssistantHTML() {
  const P = DB.personal || {};
  const now = new Date().toISOString();
  const plan = PXAI.dayPlan(P, now);
  const pri = PXAI.prioritize(P, now).slice(0, 8);
  const cm = PXAI.commitments(P, now);
  const gs = PXAI.goals(P, now);
  const tips = PXAI.tips(P, now);
  const today = now.slice(0, 10);
  const block = (b) => '<div style="margin-bottom:12px"><div class="card-sub">' + esc(b.when) + "</div>" +
    (b.items.length ? b.items.map((x) => '<div class="row-between" style="padding:8px 2px;border-bottom:1px solid var(--line)"><span class="row" style="gap:9px"><input type="checkbox" data-act="ptoggle" data-id="' + esc(x.id) + '" aria-label="' + esc(x.title) + '"><span style="font-size:13px">' + esc(x.title) + '</span></span><span class="small muted nowrap">' + esc(x.why.slice(0, 2).join(" · ")) + "</span></div>").join("")
      : '<p class="small muted">' + esc(L("مفيش حاجة هنا.", "Nothing here.")) + "</p>") + "</div>";
  const dayCard = card(L("خطة النهاردة", "Today's plan"), L(plan.open + " مهمة مفتوحة، منها " + plan.late + " فات ميعادها", plan.open + " open task(s), " + plan.late + " of them late"),
    plan.blocks.map(block).join("") +
    '<div style="margin-top:6px"><div class="card-sub">' + esc(L("عادات النهاردة", "Habits due today")) + "</div>" +
    (plan.habits.length ? '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:6px">' + plan.habits.map((h) =>
      '<button class="btn btn-sm btn-ghost" data-act="habit" data-id="' + esc(h.id) + '" data-date="' + esc(today) + '">' + icon("check", 13) + esc(h.name) + (h.streak ? ' <span class="muted">' + h.streak + "</span>" : "") + "</button>").join("") + "</div>"
      : '<p class="small muted">' + esc(L("كل العادات متسجلة النهاردة.", "Every habit is logged today.")) + "</p>") + "</div>");

  const priCard = card(L("الأولويات", "Priorities"), L("مرتبة بقواعد مكتوبة: المتأخر، المستحق، الأولوية، والربط بهدف.", "Ordered by written rules: late, due, priority, and a link to a goal."),
    pri.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("المهمة", "Task")) + "</th><th>" + esc(L("الدرجة", "Score")) + "</th><th>" + esc(L("ليه", "Why")) + "</th><th>" + esc(L("التاريخ", "Date")) + "</th></tr></thead><tbody>" +
      pri.map((x) => '<tr><td><input type="checkbox" data-act="ptoggle" data-id="' + esc(x.id) + '" aria-label="' + esc(x.title) + '"> ' + esc(x.title) + '</td><td class="num">' + x.score + '</td><td class="small muted">' + esc(x.why.join(" · ")) + '</td><td class="small">' + esc(x.due ? fmtDate(x.due) : "-") + "</td></tr>").join("") + "</tbody></table></div>"
      : emptyState(L("مفيش مهام مفتوحة", "No open task"), "", "checkCircle"));

  const commitCard = card(L("الالتزامات", "Commitments"), L("اللي وعدت بيه ولسه.", "What you promised and is still open."),
    '<div class="stack" style="gap:8px">' +
    '<div class="row-between small"><span class="muted">' + esc(L("فات ميعادها", "Past due")) + '</span><b class="num">' + cm.late.length + "</b></div>" +
    (cm.late.length ? '<div class="small muted">' + cm.late.slice(0, 4).map((x) => esc(x.title) + " (" + esc(x.due) + ")").join(" · ") + "</div>" : "") +
    '<div class="row-between small"><span class="muted">' + esc(L("مستحقة النهاردة", "Due today")) + '</span><b class="num">' + cm.today.length + "</b></div>" +
    '<div class="row-between small"><span class="muted">' + esc(L("من غير تاريخ", "No date")) + '</span><b class="num">' + cm.noDate + "</b></div>" +
    '<div class="row-between small"><span class="muted">' + esc(L("عادات واقفة", "Habits dropped")) + '</span><b class="num">' + cm.brokenHabits.length + "</b></div>" +
    (cm.brokenHabits.length ? '<div class="small muted">' + esc(cm.brokenHabits.join(" · ")) + "</div>" : "") + "</div>");

  const goalsCard = card(L("الأهداف والوتيرة", "Goals and the pace"), L("النسبة، والباقي، واللي محتاجه في الأسبوع.", "The share done, what is left, and the weekly pace."),
    gs.length ? gs.map((g) => '<div style="margin-bottom:12px"><div class="row-between small"><span>' + esc(g.title) + (g.atRisk ? ' <span class="badge b-warn">' + esc(L("في خطر", "At risk")) + "</span>" : "") + '</span><b class="num">' + g.pct + "%</b></div>" +
      progressBar(g.pct, g.atRisk) + '<div class="tiny muted" style="margin-top:4px">' + esc(g.left + " " + g.unit + " " + L("باقي", "left") + (g.perWeek !== null ? " · " + L(g.perWeek + " في الأسبوع", g.perWeek + " a week") : "") + (g.daysLeft !== null ? " · " + L(g.daysLeft + " يوم", g.daysLeft + " days") : "")) + "</div></div>").join("")
      : emptyState(L("مفيش أهداف", "No goal"), "", "target"));

  const tipsCard = card(L("تحسين تنظيم الوقت", "Time-management suggestions"), L("كل نصيحة جنبها الرقم اللي طلّعها.", "Every suggestion carries the number that produced it."),
    '<ul class="small" style="margin:0;padding-inline-start:18px">' + tips.map((t) => "<li>" + esc(L(t.ar, t.en)) + ' <span class="muted">· ' + esc(t.why) + "</span></li>").join("") + "</ul>");

  const cmd = '<div style="margin-bottom:16px">' + card(L("اكتبلي مهمة", "Write me a task"), L("الجملة بتتحوّل لمهمة شخصية بقواعد ثابتة، وبتتشوف قبل ما تتضاف.", "The sentence is read into a personal task by fixed rules, and shown before it is added."),
    '<div class="row" style="gap:8px"><input class="input" id="pxCmd" style="flex:1" placeholder="' + esc(L("مثلًا: اعمل مهمة تجديد الرخصة بكرة", "e.g. add a task renew the licence tomorrow")) + '" autocomplete="off">' +
    '<button class="btn btn-primary" data-act="px-add">' + esc(L("افهمها", "Read it")) + "</button></div>" +
    '<div id="pxPrev" style="margin-top:10px"></div>') + "</div>";

  const privacy = '<div class="note">' + icon("shield", 15) + "<span>" + esc(L("المساعد ده بيقرا المساحة الشخصية بس، ومش بيكتب أي حاجة في سجل الشركة. مدير الشركة مش بيشوف بياناتك الشخصية حتى لو مالك، ومفيش ربط بين الجانبين غير اللي انت بتعمله بنفسك. الحد الحقيقي: الصياغة الحرة والملخصات المكتوبة بكلام جديد محتاجة موديل لغوي وسيرفر؛ اللي هنا قواعد على بياناتك.", "This assistant reads the personal space only and writes nothing into the company trail. A company admin cannot see your personal data even as the owner, and nothing links the two sides except what you do yourself. The real ceiling: free wording and summaries written in new language need a language model and a server; what is here is rules over your own data.")) + "</span></div>";

  return cmd + '<div class="grid g2">' + dayCard + priCard + commitCard + goalsCard + "</div>" + '<div style="margin-top:16px">' + tipsCard + "</div>" + '<div style="margin-top:16px">' + privacy + "</div>";
}

window.nxAct = (function (prev) {
  return function (act, el) {
    if (String(act) === "px-add-ok") {
      if (!DB.allow("write")) return true;
      const title = el.dataset.title || "", due = el.dataset.due || "";
      if (!title) return true;
      if (!Array.isArray(DB.personal.tasks)) DB.personal.tasks = [];
      DB.personal.tasks.unshift({ id: "pt_" + Date.now().toString(36), title: title, due: due || todayISO(), done: false });
      DB.flushPersonal();
      renderPage();
      toast(L("المهمة الشخصية اتضافت", "The personal task was added"), "ok");
      return true;
    }
    if (String(act) !== "px-add") return prev ? prev(act, el) : false;
    const inp = document.getElementById("pxPrev") ? document.getElementById("pxCmd") : null;
    const text = inp ? inp.value : "";
    const r = PXAI.readTask(text, new Date().toISOString());
    const box = document.getElementById("pxPrev");
    if (!box) return true;
    if (!r.ok) { box.innerHTML = '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("مقدرتش أطلع مهمة من الجملة دي.", "I could not read a task out of that sentence.")) + "</span></div>"; return true; }
    box.innerHTML = '<div class="card"><div class="card-title">' + esc(r.title) + '</div><div class="card-sub">' + esc(r.due ? L("التاريخ: ", "Due: ") + r.due : L("من غير تاريخ", "No date")) + "</div>" +
      '<button class="btn btn-primary btn-sm" style="margin-top:8px" data-act="px-add-ok" data-title="' + esc(r.title) + '" data-due="' + esc(r.due) + '">' + esc(L("ضيفها", "Add it")) + "</button></div>";
    return true;
  };
})(window.nxAct);
