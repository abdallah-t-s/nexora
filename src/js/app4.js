/* ============ NEXORA app part 4: personal space, settings, search, wiring ============ */
function habitStreak(h) {
  let n = 0; const d = new Date();
  for (;;) {
    const p = (x) => String(x).padStart(2, "0");
    const key = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    if ((h.logs || []).indexOf(key) > -1) { n++; d.setDate(d.getDate() - 1); } else break;
    if (n > 400) break;
  }
  return n;
}
function lastDays(count) {
  const out = []; const d = new Date();
  for (let i = count - 1; i >= 0; i--) { const x = new Date(d); x.setDate(x.getDate() - i); const p = (n) => String(n).padStart(2, "0"); out.push(x.getFullYear() + "-" + p(x.getMonth() + 1) + "-" + p(x.getDate())); }
  return out;
}

function viewPersonal(sub) {
  const P = DB.personal;
  const tab = ["tasks", "goals", "habits", "finance"].indexOf(sub) > -1 ? sub : "overview";
  const banner = '<div class="personal-banner">' + icon("shield", 18) + "<span>" + esc(t("per.isolation")) + "</span></div>";
  const head = '<div class="page-head"><div><h1>' + esc(t("per.title")) + '</h1><p class="sub">' + esc(t("per.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="ptasks">' + icon("plus", 15) + esc(t("per.new_task")) + "</button></div></div>";
  const tabs = '<div class="tabs" style="margin-bottom:18px">' +
    [["overview", "per.tab.overview"], ["tasks", "per.tab.tasks"], ["goals", "per.tab.goals"], ["habits", "per.tab.habits"], ["finance", "per.tab.finance"]].map((x) =>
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
          '<div class="row-between" style="padding:10px 2px;border-bottom:1px solid var(--line)"><span class="row" style="gap:10px"><input type="checkbox" data-act="ptoggle" data-id="' + x.id + '"><span style="font-size:13px">' + esc(x.title) + '</span></span>' +
          '<span class="small muted nowrap">' + esc(fmtDate(x.due)) + "</span></div>").join("") + "</div>" : emptyState(t("per.done_today"), "", "checkCircle")) +
        card(t("per.goals_progress"), "", goalsHTML || emptyState(t("per.empty"), "", "target")) +
      "</div>" +
      '<div style="margin-top:16px">' + card(t("per.habits_week"), "", habitsHTML || emptyState(t("per.empty"), "", "flame")) + "</div>";
  }

  if (tab === "tasks") {
    const rows = P.tasks.slice().sort((a, b) => (a.due || "").localeCompare(b.due || ""));
    return head + banner + tabs + '<div class="card card-tight">' + dataTable([
      { label: "", render: (r) => '<input type="checkbox" data-act="ptoggle" data-id="' + r.id + '"' + (r.done ? " checked" : "") + ">" },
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

/* ---------------- not-built pages ---------------- */
function viewNotBuilt(kind) {
  const isAI = kind === "ai";
  return '<div class="page-head"><div><h1>' + esc(t(isAI ? "ai.title" : "auto.title")) + '</h1><p class="sub">' + esc(t(isAI ? "ai.lead" : "auto.lead")) + "</p></div></div>" +
    '<div class="grid g2">' +
      card(L("ليه مش شغالة", "Why it is not running"), "", '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(t(isAI ? "ai.why" : "auto.why")) + "</span></div>") +
      card(t(isAI ? "ai.what_works" : "ai.what_works"), "", '<div class="note">' + icon("checkCircle", 16) + "<span>" + esc(t(isAI ? "ai.works_list" : "ai.works_list")) + "</span></div>" +
        '<div style="margin-top:12px"><a class="btn btn-ghost" href="#/or">' + icon("sigma", 15) + esc(t("nav.or")) + "</a></div>") +
    "</div>" +
    '<div style="margin-top:16px">' + card(t(isAI ? "ai.planned" : "ai.planned"), "", '<ul class="stack" style="gap:9px">' +
      (isAI ? t("ai.planned_list") : t("auto.why")).split(/[،,]/).filter(Boolean).map((x) => '<li class="row" style="gap:9px;align-items:flex-start;font-size:13px"><span class="muted">' + icon("chevronLeft", 14) + "</span><span>" + esc(x.trim()) + "</span></li>").join("") +
      "</ul>") + "</div>" +
    '<div style="margin-top:18px"><a class="btn btn-ghost" href="#/dashboard">' + esc(t("soon.back")) + "</a></div>";
}


function viewAutomation() {
  const rules = automationList(); const logs = DB.data.autoLog || [];
  const ruleCard = AUTO_RULES.map((r) => {
    const a = rules.filter((x) => x.key === r.key)[0];
    return '<div class="row-between" style="gap:14px;padding:12px 0;border-top:1px solid var(--line)"><div class="row" style="gap:11px;align-items:flex-start">' + icon(r.icon, 18) +
      '<div><div style="font-weight:600;font-size:13.5px">' + esc(L(r.ar, r.en)) + '</div><div class="small muted" style="margin-top:3px">' + esc(L(r.dAr, r.dEn)) + "</div></div></div>" +
      '<button class="chip' + (a.enabled ? " is-active" : "") + '" data-act="autotoggle" data-key="' + r.key + '">' + esc(a.enabled ? L("مفعّلة", "On") : L("متوقفة", "Off")) + "</button></div>";
  }).join("");
  return '<div class="page-head"><div><h1>' + esc(t("auto.title")) + '</h1><p class="sub">' + esc(L("قواعد حقيقية بتشتغل على بياناتك المحلية لما تدوس تشغيل.", "Real rules that run on your local data when you press Run.")) + '</p></div>' +
    '<button class="btn btn-primary" data-act="autorun">' + icon("zap", 15) + esc(L("شغّل القواعد دلوقتي", "Run rules now")) + "</button></div>" +
    '<div class="grid g2">' +
      card(L("القواعد", "Rules"), L("فعّل اللي عايزه ثم شغّل.", "Turn on what you need, then run."), '<div>' + ruleCard + "</div>") +
      card(L("سجل التنفيذ", "Run log"), "", logs.length ? '<div class="stack" style="gap:8px">' + logs.slice(0, 12).map((g) =>
        '<div class="small" style="display:flex;gap:9px"><span class="muted">' + esc(fmtDate(g.at.slice(0, 10))) + "</span><span>" + esc(g.text) + "</span></div>").join("") + "</div>"
        : '<p class="small muted">' + esc(L("لسه مفيش تنفيذ. فعّل قاعدة وشغّلها.", "Nothing has run yet. Turn a rule on and run it.")) + "</p>") +
    "</div>" +
    '<div style="margin-top:16px">' + card(L("اللي محتاج سيرفر", "What needs a server"), "", '<div class="note warn">' + icon("alert", 16) + "<span>" +
      esc(L("التشغيل التلقائي في الخلفية، الجدولة، الـWebhooks، الإيميل، وربط خدمات خارجية. تبويب المتصفح مينفعش يشتغل وهو مقفول، فالقواعد هنا بتشتغل بس لما تدوس تشغيل.", "Background and scheduled runs, webhooks, email and outside services. A browser tab cannot run while closed, so rules here run only when you press Run.")) + "</span></div>") + "</div>";
}


/* ---------------- AI / insights (local, computed) ---------------- */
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
function viewAI() {
  const ins = computeInsights();
  const sev = { high: ["b-danger", L("عاجل", "High")], med: ["b-warn", L("متوسط", "Medium")], low: ["b-cyan", L("منخفض", "Low")], info: ["b-muted", L("معلومة", "Info")] };
  const ev = (e) => Object.keys(e).filter((k) => typeof e[k] === "number").map((k) => k + "=" + (Math.abs(e[k]) < 10 && e[k] % 1 ? e[k].toFixed(2) : Math.round(e[k]))).join(" · ");
  return '<div class="page-head"><div><h1>' + esc(t("ai.title")) + '</h1><p class="sub">' + esc(L("تحليلات محسوبة من بياناتك: اتجاهات وشذوذ وتوقع وتصنيف مخاطر، بقوالب نصية ومن غير نموذج لغوي.", "Insights computed from your data: trends, anomalies, forecasts and risk flags, from templates and without a language model.")) + "</p></div></div>" +
    card(L("اسأل بياناتك", "Ask your data"), L("السؤال بيتحوّل لاستعلام حقيقي على بياناتك المحلية. مش محادثة مع نموذج لغوي.", "Your question is mapped to a real query on your local data. It is not a chat with a language model."),
      '<div class="row" style="gap:9px"><input id="aiq" class="input" style="flex:1" placeholder="' + esc(L("مثلًا: إيه الفواتير المتأخرة؟", "e.g. which invoices are overdue?")) + '" autocomplete="off">' +
      '<button class="btn btn-primary" data-act="aiask">' + esc(L("اسأل", "Ask")) + "</button></div>" +
      '<div class="row" style="gap:7px;flex-wrap:wrap;margin-top:10px">' + AI_SUGGEST.map((x) => '<button class="chip" data-act="aichip" data-q="' + esc(x[1]) + '">' + esc(L(x[0], x[1])) + "</button>").join("") + "</div>" +
      '<div id="aiAnswer" style="margin-top:14px"></div>') +
    '<div style="margin-top:16px">' + card(L("تحليلات من بياناتك", "Insights from your data"), ins.length + L(" نتيجة، مرتبة بالأهمية", " findings, ordered by severity"),
      ins.length ? '<div class="stack" style="gap:0">' + ins.map((i) => '<a class="row" href="' + (i.href || "#/ai") + '" style="gap:11px;align-items:flex-start;padding:12px 0;border-top:1px solid var(--line)">' +
        badge(sev[i.severity][1], sev[i.severity][0]) + '<div><div style="font-size:13.5px;line-height:1.7">' + esc(L(i.ar, i.en)) + '</div><div class="small muted num" style="margin-top:3px">' + esc(ev(i.evidence)) + "</div></div></a>").join("") + "</div>"
        : '<p class="small muted">' + esc(L("البيانات مش كافية لتحليل.", "Not enough data to analyse.")) + "</p>") + "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(L("اللي بيحسبه فعلًا", "What it really computes"), "", '<div class="note">' + icon("checkCircle", 16) + "<span>" + esc(L("انحدار خطي للاتجاه، درجة الانحراف (z-score) للشذوذ، نسب التركّز، أعمار الفواتير، تغطية المخزون مقابل زمن التوريد، حرق الميزانية مقابل التقدم، وتوقع من محرك بحوث العمليات. كل رقم في النص طالع من حساب وبيتعرض تحته.", "Linear regression for trend, z-scores for anomalies, concentration shares, invoice aging, stock cover against lead time, budget burn against progress, and a forecast from the OR engine. Every number in a sentence comes from a calculation and is shown under it.")) + "</span></div>") +
      card(L("اللي محتاج نموذج لغوي وسيرفر", "What needs a language model and a server"), "", '<div class="note warn">' + icon("alert", 16) + "<span>" + esc(L("محادثة حرة، كتابة ملخصات، فهم أسئلة غير محفوظة، وتحليل مستندات. ده محتاج مفتاح API وسيرفر يحميه. نقطة الربط جاهزة: API.aiChat() في api.js بترفض دلوقتي بصراحة، وتتبدّل بنداء HTTP لما السيرفر يتوفر.", "Free chat, written summaries, understanding unseen questions and document analysis. That needs an API key and a server to protect it. The seam is ready: API.aiChat() in api.js rejects honestly today and is swapped for an HTTP call once a server exists.")) + "</span></div>") +
    "</div>";
}


/* ---------------- BI dashboards ---------------- */
function viewBI() {
  const b = biData(); const money = (v) => fmtMoney(v, true);
  const segRows = Object.keys(b.segments).sort((x, y) => b.segments[y] - b.segments[x]).map((k) => ({ label: t("crm.seg." + k) !== "crm.seg." + k ? t("crm.seg." + k) : k, value: b.segments[k], display: money(b.segments[k]) }));
  const catRows = Object.keys(b.expenseByCategory).sort((x, y) => b.expenseByCategory[y] - b.expenseByCategory[x]).map((k) => ({ label: EXP_CATS[k] ? L(EXP_CATS[k].ar, EXP_CATS[k].en) : k, value: b.expenseByCategory[k], display: money(b.expenseByCategory[k]) }));
  const ageRows = b.aging.map((a, i) => ({ label: L(a.ar, a.en) + " (" + a.count + ")", value: a.amount, display: money(a.amount), color: i === 0 ? "var(--cyan)" : i < 3 ? "#F5B445" : "#F0616D" }));
  const stageRows = b.stages.map((s) => ({ label: t("crm.stage." + s.stage) + " (" + s.count + ")", value: s.value, display: money(s.value) }));
  const abcCount = { A: 0, B: 0, C: 0 }; b.abc.forEach((i) => abcCount[i.cls]++);
  return '<div class="page-head"><div><h1>' + esc(L("لوحات التحليل (BI)", "BI dashboards")) + '</h1><p class="sub">' + esc(L("كل رسم محسوب من سجلاتك وقت فتح الصفحة.", "Every chart is computed from your records when the page opens.")) + "</p></div></div>" +
    '<div class="grid g4">' +
      kpi(L("نسبة التحصيل", "Collection rate"), Math.round(b.collectionRate * 100) + "%", L("المسدّد من إجمالي الفواتير", "paid share of all invoices")) +
      kpi(L("أصناف A", "Class A items"), String(abcCount.A), L("80% من قيمة المخزون", "80% of stock value")) +
      kpi(L("فرص مفتوحة", "Open leads"), String(b.stages.filter((s) => s.stage !== "won" && s.stage !== "lost").reduce((a, s) => a + s.count, 0)), "") +
      kpi(L("متأخرات +60 يوم", "Over 60 days late"), money(b.aging[3].amount + b.aging[4].amount), "") +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(L("الإيراد المحصّل حسب شريحة العميل", "Collected revenue by customer segment"), "", hbarList(segRows)) +
      card(L("المصروفات حسب البند", "Expenses by category"), "", hbarList(catRows)) +
      card(L("أعمار الفواتير غير المسدّدة", "Aging of unpaid invoices"), L("المبلغ حسب أيام التأخر", "Amount by days late"), hbarList(ageRows)) +
      card(L("قمع المبيعات بالقيمة", "Sales funnel by value"), "", hbarList(stageRows)) +
    "</div>" +
    '<div style="margin-top:16px">' + card(L("تصنيف المخزون ABC", "Inventory ABC classification"), L("مرتّب بقيمة المخزون (الكمية × التكلفة)", "Ranked by stock value (quantity × cost)"),
      dataTable([
        { label: t("inv.f.name") !== "inv.f.name" ? t("inv.f.name") : L("الصنف", "Item"), render: (r) => esc(r.name) },
        { label: L("القيمة", "Value"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.value) + "</span>" },
        { label: L("التراكمي", "Cumulative"), align: "end", render: (r) => '<span class="num">' + Math.round(r.cum * 100) + "%</span>" },
        { label: L("الفئة", "Class"), render: (r) => badge(r.cls, r.cls === "A" ? "b-violet" : r.cls === "B" ? "b-cyan" : "b-muted") }
      ], b.abc, { empty: t("common.no_data"), icon: "box" })) + "</div>";
}

/* ---------------- digital twin ---------------- */
/* The collection field shows the historical rate rounded to one decimal. While the
   user has not changed it, the exact rate is used, so "no change" really is the baseline. */
function twinCollect(rate) {
  const exact = twinBaseline().collectionRate * 100;
  const el = document.getElementById("twin_collect"); if (!el) return exact;
  const v = Number(el.value); if (isNaN(v)) return exact;
  return v === rate ? exact : v;
}
function twinInputs() {
  const g = (id, def) => { const el = document.getElementById(id); const v = el ? Number(el.value) : def; return isNaN(v) ? def : v; };
  const rate = Number((twinBaseline().collectionRate * 100).toFixed(1));
  return { price: g("twin_price", 0) / 100, growth: g("twin_growth", 0) / 100, expense: g("twin_expense", 0) / 100, collect: twinCollect(rate) / 100, months: g("twin_months", 6) };
}
function twinOutHTML(p) {
  const r = twinRun(p); const lab = []; for (let i = 1; i <= r.months; i++) lab.push(L("ش" + i, "M" + i));
  const money = (v) => fmtMoney(v, true);
  const be = (m) => m ? L("الشهر " + m, "Month " + m) : L("مش في المدى ده", "not within range");
  return '<div class="grid g4">' +
      kpi(L("صافي التدفق (الأساس)", "Net cash flow (baseline)"), money(r.baseline.total), L("خلال " + r.months + " شهر", "over " + r.months + " months")) +
      kpi(L("صافي التدفق (السيناريو)", "Net cash flow (scenario)"), money(r.scenario.total), L("خلال " + r.months + " شهر", "over " + r.months + " months")) +
      kpi(L("الفرق", "Difference"), (r.delta >= 0 ? "+" : "") + money(r.delta), L("السيناريو ناقص الأساس", "scenario minus baseline")) +
      kpi(L("نقطة التعادل التراكمي", "Cumulative break-even"), be(r.breakEven), L("الأساس: ", "Baseline: ") + be(r.baselineBreakEven)) +
    "</div>" +
    '<div style="margin-top:16px">' + card(L("صافي التدفق التراكمي", "Cumulative net cash flow"), "",
      lineChart([{ name: L("الأساس", "Baseline"), color: "#00C9E8", points: r.baseline.cumulative }, { name: L("السيناريو", "Scenario"), color: "#7545E8", points: r.scenario.cumulative }], lab) +
      legend([{ label: L("الأساس", "Baseline"), color: "#00C9E8" }, { label: L("السيناريو", "Scenario"), color: "#7545E8" }])) + "</div>";
}
function viewTwin() {
  const b = twinBaseline(); const money = (v) => fmtMoney(v, true);
  const field = (id, label, val, step) => '<label class="stack" style="gap:6px"><span class="label">' + esc(label) + '</span><input id="' + id + '" class="input" type="number" step="' + (step || 1) + '" value="' + val + '"></label>';
  return '<div class="page-head"><div><h1>' + esc(L("التوأم الرقمي للأعمال", "Business digital twin")) + '</h1><p class="sub">' + esc(L("نموذج شهري بسيط لتدفقك النقدي. غيّر العوامل وشوف الأثر محسوبًا.", "A simple monthly model of your cash flow. Change the levers and read the computed effect.")) + "</p></div></div>" +
    card(L("العوامل", "Levers"), L("القيم بالنسبة المئوية. صفر معناها من غير تغيير.", "Values in percent. Zero means no change."),
      '<div class="grid g4" style="gap:14px">' +
        field("twin_price", L("تغيير السعر %", "Price change %"), 0) + field("twin_growth", L("نمو الحجم شهريًا %", "Volume growth per month %"), 0) +
        field("twin_expense", L("تغيير المصروفات %", "Expense change %"), 0) + field("twin_collect", L("نسبة تحصيل المستحقات خلال 3 شهور %", "Share of open receivables collected in 3 months %"), Number((b.collectionRate * 100).toFixed(1)), 0.1) +
      "</div>" + '<div style="margin-top:12px;max-width:220px">' + field("twin_months", L("عدد الشهور", "Months"), 6) + "</div>") +
    '<div id="twinOut" style="margin-top:16px">' + twinOutHTML(twinInputs()) + "</div>" +
    '<div style="margin-top:16px">' + card(L("الافتراضات", "Assumptions"), "", '<div class="stack" style="gap:8px;font-size:12.5px;color:var(--text-soft)">' +
      [L("الأساس: متوسط آخر 3 شهور. إيراد محصّل " + money(b.revenue) + " ومصروفات " + money(b.expenses) + " شهريًا.", "Baseline: average of the last 3 months. Collected revenue " + money(b.revenue) + " and expenses " + money(b.expenses) + " per month."),
       L("المصروفات المتغيرة (أجهزة وخدمات وسفر) = " + Math.round(b.variableShare * 100) + "% من المصروفات وتتحرك مع الحجم، والباقي ثابت. ده افتراض مني مش من بياناتك.", "Variable costs (hardware, services, travel) are " + Math.round(b.variableShare * 100) + "% of expenses and move with volume, the rest is fixed. That grouping is an assumption, not in your data."),
       L("المستحقات المفتوحة " + money(b.outstanding) + " بتتحصّل بالتساوي على 3 شهور بالنسبة اللي تحددها. الأساس بيستخدم نسبة تحصيلك التاريخية (" + Math.round(b.collectionRate * 100) + "%).", "Open receivables of " + money(b.outstanding) + " are collected evenly over 3 months at the share you set. The baseline uses your historical collection rate (" + Math.round(b.collectionRate * 100) + "%)."),
       L("مفيش موسمية ولا سوق ولا ضرائب. ده نموذج لقرار مبدئي مش توقع.", "No seasonality, market or tax. It supports a first decision and is not a forecast.")
      ].map((x) => '<div class="row" style="gap:9px;align-items:flex-start"><span style="color:var(--cyan)">' + icon("chevronLeft", 14) + "</span><span>" + esc(x) + "</span></div>").join("") + "</div>") + "</div>";
}

/* ---------------- settings ---------------- */
function viewSettings() {
  const d = DB.data;
  const counts = [["customers", "crm.customers"], ["leads", "crm.leads"], ["projects", "proj.list"], ["tasks", "nav.tasks"], ["invoices", "fin.tab.invoices"], ["expenses", "fin.tab.expenses"], ["employees", "nav.hr"], ["inventory", "nav.inventory"]];
  return '<div class="page-head"><div><h1>' + esc(t("set.title")) + '</h1><p class="sub">' + esc(t("set.sub")) + "</p></div></div>" +
    '<div class="grid g2">' +
      card(t("set.appearance"), "", '<div class="stack" style="gap:14px">' +
        '<div><div class="label" style="margin-bottom:7px">' + esc(t("common.language")) + '</div><div class="row">' +
          '<button class="chip' + (APP.lang === "ar" ? " is-active" : "") + '" data-act="setlang" data-v="ar">العربية</button>' +
          '<button class="chip' + (APP.lang === "en" ? " is-active" : "") + '" data-act="setlang" data-v="en">English</button></div></div>' +
        '<div><div class="label" style="margin-bottom:7px">' + esc(t("common.theme")) + '</div><div class="row">' +
          '<button class="chip' + (APP.theme === "dark" ? " is-active" : "") + '" data-act="settheme" data-v="dark">' + icon("moon", 14) + esc(t("common.dark")) + "</button>" +
          '<button class="chip' + (APP.theme === "light" ? " is-active" : "") + '" data-act="settheme" data-v="light">' + icon("sun", 14) + esc(t("common.light")) + "</button></div></div>" +
      "</div>") +
      card(t("set.data"), t("set.data_sub"), '<div class="stack" style="gap:10px">' +
        '<div class="row-between small"><span class="muted">' + esc(t("set.storage")) + '</span><b dir="ltr">' + NF1.format(DB.bytes() / 1024) + " KB</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.engine")) + '</span><b dir="ltr">' + esc(DB.storageLabel()) + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.tenant")) + '</span><b dir="ltr">' + esc(Tenancy.company.id) + " · " + esc(Tenancy.roles[Tenancy.role()][APP.lang]) + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.counts")) + '</span><b>' + (d.customers.length + d.leads.length + d.projects.length + d.tasks.length + d.invoices.length + d.expenses.length + d.employees.length + d.inventory.length) + "</b></div>" +
        '<div class="row" style="gap:9px;margin-top:6px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="export">' + icon("download", 15) + esc(t("common.export")) + "</button>" +
        '<label class="btn btn-ghost btn-sm" for="importFile" style="cursor:pointer">' + icon("download", 15) + esc(t("set.import")) + "</label>" +
        '<input id="importFile" type="file" accept="application/json,.json" style="display:none">' +
        '<button class="btn btn-danger btn-sm" data-act="resetdemo">' + esc(t("common.reset_demo")) + "</button></div>" +
        '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("set.share_note")) + "</span></div>" +
        '<div class="note" style="margin-top:8px">' + icon("shield", 15) + "<span>" + esc(t("set.recover_note")) + "</span></div>" +
      "</div>") +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(t("set.counts"), "", '<div class="stack" style="gap:8px">' + counts.map((c) =>
        '<div class="row-between small"><span class="muted">' + esc(t(c[1])) + '</span><b class="num">' + d[c[0]].length + "</b></div>").join("") + "</div>") +
      card(t("set.about"), "", '<p class="small muted" style="line-height:1.75">' + esc(t("set.about_txt")) + "</p>" +
        '<div class="note" style="margin-top:12px">' + icon("shield", 15) + "<span>" + esc(t("app.demo_notice")) + "</span></div>") +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("set.arch"), "", '<p class="small muted" style="line-height:1.75">' + esc(t("set.arch_txt")) + "</p>" +
      '<div class="stack" style="gap:8px;margin-top:12px">' + ["set.arch_l1", "set.arch_l2", "set.arch_l3", "set.arch_l4"].map((k) =>
        '<div class="row" style="gap:9px;align-items:flex-start;font-size:12.5px;color:var(--text-soft)"><span style="color:var(--cyan)">' + icon("chevronLeft", 14) + "</span><span>" + esc(t(k)) + "</span></div>").join("") + "</div>") + "</div>";
}

/* ---------------- global search ---------------- */
function searchAll(q) {
  const s = q.toLowerCase(); const d = DB.data; const out = [];
  const push = (group, items, hrefBase) => { if (items.length) out.push({ group, items: items.slice(0, 5), hrefBase }); };
  push(t("crm.tab.customers"), d.customers.filter((c) => (c.name + " " + (c.nameEn || "") + " " + (c.company || "")).toLowerCase().includes(s)).map((c) => ({ label: pick(c, "name"), sub: c.company || "", href: "#/crm/customers" })));
  push(t("crm.tab.leads"), d.leads.filter((c) => (c.name + " " + (c.company || "")).toLowerCase().includes(s)).map((c) => ({ label: pick(c, "name"), sub: fmtMoney(c.value, true), href: "#/crm/leads" })));
  push(t("proj.list"), d.projects.filter((p) => (p.name + " " + (p.nameEn || "") + " " + (p.client || "")).toLowerCase().includes(s)).map((p) => ({ label: pick(p, "name"), sub: p.client || "", href: "#/projects/" + p.id })));
  push(t("nav.tasks"), d.tasks.filter((x) => (x.title + " " + (x.assignee || "")).toLowerCase().includes(s)).map((x) => ({ label: x.title, sub: fmtDate(x.due), href: "#/tasks" })));
  push(t("fin.tab.invoices"), d.invoices.filter((i) => (i.number + " " + i.customer).toLowerCase().includes(s)).map((i) => ({ label: i.number, sub: i.customer + " · " + fmtMoney(i.amount, true), href: "#/finance/invoices" })));
  push(t("nav.hr"), d.employees.filter((e) => (e.name + " " + (e.nameEn || "") + " " + (e.role || "")).toLowerCase().includes(s)).map((e) => ({ label: pick(e, "name"), sub: e.role || "", href: "#/hr" })));
  push(t("nav.knowledge"), (d.notes || []).filter((n) => ((n.title || "") + " " + (n.body || "") + " " + (n.tags || "")).toLowerCase().includes(s)).map((n) => ({ label: n.title, sub: (n.tags || ""), href: "#/knowledge" })));
  push(t("nav.inventory"), d.inventory.filter((i) => (i.name + " " + (i.nameEn || "") + " " + (i.sku || "")).toLowerCase().includes(s)).map((i) => ({ label: pick(i, "name"), sub: i.sku || "", href: "#/inventory" })));
  return out;
}
function renderSearch(q) {
  const box = document.getElementById("gresults");
  if (!box) return;
  if (q.length < 2) { box.classList.add("hide"); box.innerHTML = ""; return; }
  const groups = searchAll(q);
  box.classList.remove("hide");
  if (!groups.length) { box.innerHTML = '<div class="gr-group">' + esc(t("search.no_results")) + "</div>"; return; }
  box.innerHTML = groups.map((g) => '<div class="gr-group">' + esc(g.group) + "</div>" +
    g.items.map((it) => '<a href="' + it.href + '"><span class="muted">' + icon("chevronLeft", 13) + "</span><span class=\"grow\">" + esc(it.label) + '</span><span class="small muted">' + esc(it.sub || "") + "</span></a>").join("")).join("");
}
function renderBell() {
  const pop = document.getElementById("bellPop");
  const count = document.getElementById("bellCount");
  const items = notificationList();
  const unread = unreadNotifications();
  if (count) { count.textContent = String(unread); count.style.display = unread ? "grid" : "none"; }
  if (!pop) return;
  pop.innerHTML = '<div class="popover-h"><span>' + esc(t("top.notifications")) + '</span><span class="small muted">' + unread + "</span></div>" +
    '<div class="popover-list">' + (items.length ? items.map((n) =>
      '<a class="notif' + (n.read ? "" : " is-unread") + '" href="' + n.href + '" data-nid="' + n.id + '"><span class="ic" style="color:var(--warn)">' + icon(n.icon, 16) + '</span><span><div class="nt">' + esc(n.title) + '</div><div class="ns">' + esc(n.sub) + "</div></span></a>").join("")
      : '<div class="notif"><span class="ic" style="color:var(--muted)">' + icon("checkCircle", 16) + '</span><span><div class="nt">' + esc(t("top.no_notifications")) + '</div><div class="ns">' + esc(t("top.notifications_hint")) + "</div></span></div>") +
    "</div>";
}

/* ---------------- render + wiring ---------------- */
/* Code-split bundles: the OR screens and their maths are fetched the first time
   the OR route is opened, so the first paint never pays for them. */
const LAZY_BUNDLES = { or: "assets/app.or.js", ledger: "assets/app.ledger.js", hr: "assets/app.hr.js" };
const LAZY_LOADED = {};
function bundleReady(name) {
  if (!LAZY_BUNDLES[name] || LAZY_LOADED[name]) return true;
  if (name === "or") return typeof viewOR === "function";
  if (name === "ledger") return typeof viewLedger === "function";
  if (name === "hr") return typeof viewHR === "function";
  return true;
}
function loadBundle(name, cb) {
  const src = LAZY_BUNDLES[name];
  const el = document.createElement("script");
  el.src = src;
  el.onload = () => { LAZY_LOADED[name] = true; cb(); };
  el.onerror = () => { toast(t("common.load_error"), "err"); };
  document.head.appendChild(el);
}
/* ============ Calendar & scheduling ============ */
function calItems() {
  const d = DB.data; const out = [];
  const push = function (date, kind, label, href, tone) {
    if (!date) return;
    out.push({ date: String(date).slice(0, 10), kind: kind, label: String(label || ""), href: href, tone: tone });
  };
  d.tasks.forEach(function (t) { push(t.due, "task", t.title, "#/tasks", t.status === "done" ? "b-ok" : (t.due < todayISO() ? "b-danger" : "b-muted")); });
  d.invoices.forEach(function (i) { push(i.due, "invoice", (i.number || i.id) + " · " + NF.format(Number(i.amount || 0)), "#/finance/invoices", i.status === "paid" ? "b-ok" : "b-warn"); });
  d.projects.forEach(function (p) { push(p.due || p.end, "project", pick(p, "name"), "#/projects", "b-cyan"); });
  return out;
}
function calShift(delta) {
  const cur = UI.calMonth || todayISO().slice(0, 7);
  let y = Number(cur.slice(0, 4)), m = Number(cur.slice(5, 7)) + delta;
  while (m < 1) { m += 12; y -= 1; }
  while (m > 12) { m -= 12; y += 1; }
  UI.calMonth = y + "-" + String(m).padStart(2, "0");
  UI.calDay = "";
}
/* ============ Knowledge: local text notes ============ */
function viewKnowledge() {
  const q = (UI.knQ || "").toLowerCase();
  let notes = (DB.data.notes || []).slice();
  if (q) notes = notes.filter(function (n) { return ((n.title || "") + " " + (n.body || "") + " " + (n.tags || "") + " " + (n.link || "")).toLowerCase().indexOf(q) > -1; });
  notes.sort(function (a, b) { return String(b.updated || "").localeCompare(String(a.updated || "")); });
  const head = '<div class="page-head"><div><h1>' + esc(t("kn.title")) + '</h1><p class="sub">' + esc(t("kn.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="notes">' + icon("plus", 16) + esc(t("kn.new")) + "</button></div></div>";
  const toolbar = '<div class="toolbar"><input class="input search-input" id="knQ" placeholder="' + esc(t("kn.search")) + '" value="' + esc(UI.knQ || "") + '">' +
    '<div class="spacer"></div><span class="small muted">' + esc(notes.length + " " + t("kn.count")) + "</span></div>";
  const list = notes.length ? '<div class="grid g2">' + notes.map(function (n) {
    const tags = String(n.tags || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    return '<div class="card"><div class="row-between" style="gap:10px;align-items:flex-start"><div><div class="card-title">' + esc(n.title || "") + "</div>" +
      '<div class="card-sub">' + esc((n.link ? n.link + " · " : "") + fmtDate(n.updated)) + "</div></div>" +
      '<div class="t-actions">' + rowActions("notes", n.id) + "</div></div>" +
      '<p class="small" style="margin:10px 0 8px;color:var(--text-soft)">' + esc(String(n.body || "").slice(0, 220)) + "</p>" +
      (tags.length ? '<div class="row" style="gap:6px;flex-wrap:wrap">' + tags.map(function (x) { return '<span class="badge b-muted">' + esc(x) + "</span>"; }).join("") + "</div>" : "") +
      "</div>";
  }).join("") + "</div>" : emptyState(t("kn.empty"), t("kn.sub"), "book");
  return head + toolbar + list;
}
function viewCalendar() {
  const cur = UI.calMonth || todayISO().slice(0, 7);
  const y = Number(cur.slice(0, 4)), m = Number(cur.slice(5, 7));
  const first = new Date(y, m - 1, 1);
  const startDow = first.getDay();
  const days = new Date(y, m, 0).getDate();
  const today = todayISO();
  const locale = isAr() ? "ar-EG" : "en-US";
  const monthLabel = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(first);
  const dowLabels = [0, 1, 2, 3, 4, 5, 6].map(function (n) {
    return new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2026, 0, 4 + n));
  });
  const items = calItems().filter(function (i) { return i.date.slice(0, 7) === cur; });
  const byDay = {};
  items.forEach(function (i) { (byDay[i.date] = byDay[i.date] || []).push(i); });
  const sel = UI.calDay || (today.slice(0, 7) === cur ? today : cur + "-01");

  const head = '<div class="page-head"><div><h1>' + esc(t("cal.title")) + '</h1><p class="sub">' + esc(t("cal.sub")) + "</p></div>" +
    '<div class="page-actions">' +
    '<button class="btn btn-ghost" data-act="calprev" aria-label="' + esc(t("cal.prev")) + '">' + icon(isAr() ? "chevronRight" : "chevronLeft", 16) + "</button>" +
    '<button class="btn btn-ghost" data-act="caltoday">' + esc(t("cal.today")) + "</button>" +
    '<button class="btn btn-ghost" data-act="calnext" aria-label="' + esc(t("cal.next")) + '">' + icon(isAr() ? "chevronLeft" : "chevronRight", 16) + "</button>" +
    "</div></div>";

  let cells = "";
  for (let i = 0; i < startDow; i++) cells += '<div class="cal-cell is-blank"></div>';
  for (let day = 1; day <= days; day++) {
    const iso = cur + "-" + String(day).padStart(2, "0");
    const list = byDay[iso] || [];
    const cls = "cal-cell" + (iso === today ? " is-today" : "") + (iso === sel ? " is-sel" : "");
    cells += '<div class="' + cls + '" data-act="calday" data-date="' + iso + '" role="button" tabindex="0" aria-label="' + esc(iso + " · " + list.length + " " + t("cal.items")) + '">' +
      '<div class="cal-day">' + day + "</div>" +
      '<div class="cal-items">' + list.slice(0, 3).map(function (i) {
        return '<span class="cal-item"><span class="cal-dot ' + i.tone + '"></span>' + esc(i.label) + "</span>";
      }).join("") + "</div>" +
      (list.length > 3 ? '<div class="cal-more">+' + (list.length - 3) + "</div>" : "") +
      (list.length ? '<div class="cal-count">' + list.length + "</div>" : "") +
      "</div>";
  }
  const tail = (startDow + days) % 7;
  for (let i = 0; i < (tail ? 7 - tail : 0); i++) cells += '<div class="cal-cell is-blank"></div>';

  const dayItems = byDay[sel] || [];
  const dayPanel = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(fmtDate(sel)) + '</div><div class="card-sub">' +
    esc(dayItems.length + " " + t("cal.items")) + "</div></div></div>" +
    (dayItems.length ? dayItems.map(function (i) {
      return '<a class="cal-row" href="' + i.href + '"><span class="badge ' + i.tone + '">' + esc(t("cal.kind." + i.kind)) + "</span><span>" + esc(i.label) + "</span></a>";
    }).join("") : '<div class="small muted" style="padding:8px 0">' + esc(t("cal.empty_day")) + "</div>") +
    "</div>";

  const grid = '<div class="card"><div class="card-h"><div><div class="card-title">' + esc(monthLabel) + '</div><div class="card-sub">' +
    esc(items.length + " " + t("cal.items") + " · " + t("cal.this_month")) + "</div></div></div>" +
    '<div class="cal-grid">' + dowLabels.map(function (d) { return '<div class="cal-dow">' + esc(d) + "</div>"; }).join("") + cells + "</div></div>";

  return head + '<div class="cal-wrap">' + grid + dayPanel + "</div>";
}

function renderPage(focusId) {
  const r = route();
  if (!bundleReady(r.name)) {
    const host = document.getElementById("page");
    if (host) host.innerHTML = '<div class="modnote modnote-server">' + icon("info", 14) + "<b>" + esc(t("common.loading")) + "</b></div>";
    loadBundle(r.name, () => renderPage(focusId));
    return;
  }
  const views = {
    dashboard: viewDashboard, crm: () => (r.p1 === "customer" ? viewCustomer(r.p2) : viewCRM(r.p1)), projects: () => viewProjects(r.p1, r.p2),
    tasks: viewTasks, finance: () => viewFinance(r.p1), hr: () => (typeof viewHR === "function" ? viewHR(r.p1) : ""), inventory: viewInventory,
    or: () => viewOR(r.p1), personal: () => viewPersonal(r.p1),
    ai: viewAI, bi: viewBI, twin: viewTwin, automation: viewAutomation, settings: viewSettings, calendar: viewCalendar, knowledge: viewKnowledge,
    ledger: () => (typeof viewLedger === "function" ? viewLedger(r.p1) : "")
  };
  const page = document.getElementById("page");
  if (!page) return;
  page.innerHTML = (views[r.name] || viewDashboard)();
  const note = moduleNote(r.name);
  if (note) {
    const head = page.querySelector(".page-head");
    if (head) head.insertAdjacentHTML("afterend", note); else page.insertAdjacentHTML("afterbegin", note);
  }
  document.querySelectorAll(".nav-item").forEach((a) => { const on = a.dataset.nav === r.name; a.classList.toggle("is-active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  renderBell();
  const side = document.getElementById("sidebar");
  if (side) side.classList.remove("open");
  const scrim = document.getElementById("scrim");
  if (scrim) scrim.classList.remove("open");
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el && el.focus) { el.focus(); if (el.setSelectionRange && el.value != null) { const v = el.value; try { el.setSelectionRange(v.length, v.length); } catch (e) {} } }
  }
}

function setLang(v) {
  APP.lang = v; localStorage.setItem("nexora.lang", v); applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  renderPage();
}
function setTheme(v) {
  APP.theme = v; localStorage.setItem("nexora.theme", v); applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  renderPage();
}

document.addEventListener("click", (e) => {
  const tgt = e.target.closest("[data-act]");
  if (!tgt) { const pop = document.getElementById("bellPop"); if (pop && !e.target.closest(".bell")) pop.classList.add("hide"); return; }
  const act = tgt.dataset.act;
  if (act === "menu") { document.getElementById("sidebar").classList.add("open"); document.getElementById("scrim").classList.add("open"); }
  else if (act === "closemenu") { document.getElementById("sidebar").classList.remove("open"); document.getElementById("scrim").classList.remove("open"); }
  else if (act === "lang") setLang(APP.lang === "ar" ? "en" : "ar");
  else if (act === "theme") setTheme(APP.theme === "dark" ? "light" : "dark");
  else if (act === "setlang") setLang(tgt.dataset.v);
  else if (act === "settheme") setTheme(tgt.dataset.v);
  else if (act === "bell") { const pop = document.getElementById("bellPop"); pop.classList.toggle("hide"); renderBell(); }
  else if (act === "new") openRecordForm(tgt.dataset.schema);
  else if (act === "edit") openRecordForm(tgt.dataset.schema, tgt.dataset.id);
  else if (act === "del") deleteRecord(tgt.dataset.schema, tgt.dataset.id);
  else if (act === "go") location.hash = tgt.dataset.href.replace(/^#/, "");
  else if (act === "pay") { DB.update("invoices", tgt.dataset.id, { status: "paid" }); toast(t("common.saved")); }
  else if (act === "po-draft") {
    const po = createPurchaseFromReorder();
    toast(po ? t("inv.po.title") + ": " + po.lines.length : t("inv.po.nothing"));
    renderPage();
  }
  else if (act === "po-receive") {
    const r = receivePurchase(tgt.dataset.id);
    toast(r.ok ? t("inv.po.received") : t("common.no_data"));
    renderPage();
  }
  else if (act === "hr-in") {
    const r = checkIn(tgt.dataset.id);
    toast(r.ok ? t("hr.att.checked_in") : t("hr.att." + (r.reason === "already" ? "already" : r.reason === "weekend" ? "weekend" : "fail")));
    renderPage();
  }
  else if (act === "hr-out") {
    const r = checkOut(tgt.dataset.id);
    toast(r.ok ? t("hr.att.checked_out") : t("hr.att.fail"));
    renderPage();
  }
  else if (act === "hr-leave") openRecordForm("leaves");
  else if (act === "hr-leave-ok" || act === "hr-leave-no") {
    const r = decideLeave(tgt.dataset.id, act === "hr-leave-ok" ? "approved" : "rejected");
    toast(r.ok ? (r.warn === "over" ? t("hr.lv.over") : t("common.saved")) : t("common.no_data"));
    renderPage();
  }
  else if (act === "stage") {
    const l = DB.data.leads.find((x) => x.id === tgt.dataset.id);
    const i = STAGES.indexOf(l.stage) + Number(tgt.dataset.dir);
    if (i >= 0 && i < STAGES.length) { DB.update("leads", l.id, { stage: STAGES[i], probability: STAGES[i] === "won" ? 100 : STAGES[i] === "lost" ? 0 : l.probability }); }
  }
  else if (act === "toggleOverdue") { UI.taskOverdue = !UI.taskOverdue; renderPage(); }
  else if (act === "calprev") { calShift(-1); renderPage(); }
  else if (act === "calnext") { calShift(1); renderPage(); }
  else if (act === "caltoday") { UI.calMonth = todayISO().slice(0, 7); UI.calDay = todayISO(); renderPage(); }
  else if (act === "calday") { UI.calDay = tgt.dataset.date; renderPage(); }
  else if (act === "orsolve") orSolve(tgt.dataset.tab);
  else if (act === "ptoggle") {
    const x = DB.personal.tasks.find((y) => y.id === tgt.dataset.id);
    x.done = !x.done; DB.flushPersonal();
  }
  else if (act === "habit") {
    const h = DB.personal.habits.find((y) => y.id === tgt.dataset.id);
    const d = tgt.dataset.date; h.logs = h.logs || [];
    const i = h.logs.indexOf(d);
    if (i > -1) h.logs.splice(i, 1); else h.logs.push(d);
    DB.flushPersonal();
  }
  else if (act === "goalinc") {
    const g = DB.personal.goals.find((y) => y.id === tgt.dataset.id);
    g.current = Number(g.current || 0) + 1; DB.flushPersonal();
  }
  else if (act === "savebudget") {
    const v = Number((document.getElementById("pbudget") || {}).value || 0);
    DB.personal.settings.budget = v; DB.flushPersonal(); toast(t("common.saved"));
  }
  else if (act === "aiask" || act === "aichip") {
    const inp = document.getElementById("aiq"); if (act === "aichip") inp.value = tgt.dataset.q;
    const box = document.getElementById("aiAnswer"); if (box) box.innerHTML = renderAnswer(answerQuery(inp.value)) || '<p class="small muted">' + esc(L("اكتب سؤال.", "Type a question.")) + "</p>";
  }
  else if (act === "autotoggle") {
    const a = automationList().filter((x) => x.key === tgt.dataset.key)[0];
    setAutomation(tgt.dataset.key, !(a && a.enabled)); renderPage();
  }
  else if (act === "autorun") {
    const r = runAutomations();
    toast(r.ran ? L(r.created + " مهمة اتفتحت، " + r.changed + " اتعدّلت", r.created + " tasks created, " + r.changed + " changed") : L("مفيش قاعدة مفعّلة", "No rule is turned on"));
    renderPage();
  }
  else if (act === "export") {
    const blob = new Blob([DB.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "nexora-data-" + todayISO() + ".json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t("common.export_done"));
  }
  else if (act === "resetdemo") {
    confirmDialog(t("common.reset_demo"), t("common.reset_demo_q"), () => { DB.reset(); toast(t("common.reset_done")); });
  }
});

document.addEventListener("click", (e) => {
  const sk = e.target.closest && e.target.closest("[data-act=skip]");
  if (sk) { e.preventDefault(); const m = document.getElementById("page"); if (m) m.focus(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target && e.target.id === "aiq") { e.preventDefault(); const b = document.querySelector("[data-act=aiask]"); if (b) b.click(); }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "importFile") {
    const f = el.files && el.files[0];
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      const res = DB.importJSON(String(rd.result || ""));
      toast(res.ok ? t("set.import_ok") : t("set.import_err"), res.ok ? "ok" : "err");
      if (res.ok) renderPage();
    };
    rd.onerror = () => toast(t("set.import_err"), "err");
    rd.readAsText(f);
    return;
  }
  if (el.dataset && el.dataset.act === "taskStatus") { DB.update("tasks", el.dataset.id, { status: el.value }); toast(t("common.saved")); return; }
  if (el.id === "taskStatus") { UI.taskStatus = el.value; renderPage(); return; }
  if (el.id === "taskPriority") { UI.taskPriority = el.value; renderPage(); return; }
  if (el.id === "taskProject") { UI.taskProject = el.value; renderPage(); return; }
});

document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "taskQ") { UI.taskQ = el.value; renderPage("taskQ"); }
  else if (el.id === "crmQ") { UI.crmQ = el.value; renderPage("crmQ"); }
  else if (el.id === "gsearch") { renderSearch(el.value); }
  else if (el.id === "knQ") { UI.knQ = el.value; renderPage("knQ"); }
  else if (el.id && el.id.indexOf("twin_") === 0) { const o = document.getElementById("twinOut"); if (o) o.innerHTML = twinOutHTML(twinInputs()); }
});

async function init() {
  /* open the data layer first: IndexedDB, migrating any v0.1 localStorage data */
  if (typeof DB.init === 'function') {
    try { await Promise.race([DB.init(), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}
  }
  if (!DB.data || !DB.data.customers) DB.load();
  applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  DB.on(() => renderPage());
  renderPage();
  window.addEventListener("hashchange", () => renderPage());
  const gs = document.getElementById("gsearch");
  if (gs) gs.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { gs.blur(); renderSearch(""); } });
}
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-nid]");
  if (!n) return;
  if (markNotificationRead(n.dataset.nid)) renderBell();
});

document.addEventListener("DOMContentLoaded", init);

/* ---------------- customer 360 ---------------- */
function viewCustomer(id) {
  const s = customer360(id);
  if (!s) return '<div class="page-head"><div><h1>' + esc(L("العميل مش موجود", "Customer not found")) + '</h1></div></div><a class="btn btn-ghost" href="#/crm/customers">' + esc(L("رجوع للعملاء", "Back to customers")) + "</a>";
  const c = s.customer; const today = todayISO();
  const list = (items, f) => items.length ? '<div class="stack" style="gap:9px">' + items.map(f).join("") + "</div>" : '<p class="small muted">' + esc(L("مفيش سجلات.", "No records.")) + "</p>";
  return '<div class="page-head"><div><h1>' + esc(pick(c, "name")) + '</h1><p class="sub">' + esc((c.company || "") + (c.email ? " · " + c.email : "") + (c.phone ? " · " + c.phone : "")) + "</p></div>" +
    '<a class="btn btn-ghost" href="#/crm/customers">' + esc(L("رجوع للعملاء", "Back to customers")) + "</a></div>" +
    '<div class="grid g4">' +
      kpi(L("إجمالي الفواتير", "Billed"), fmtMoney(s.billed, true), s.invoices.length + L(" فاتورة", " invoices")) +
      kpi(L("محصّل", "Paid"), fmtMoney(s.paid, true), "") +
      kpi(L("مستحق", "Outstanding"), fmtMoney(s.outstanding, true), L("منه متأخر: ", "overdue: ") + fmtMoney(s.overdue, true)) +
      kpi(L("مهام مفتوحة", "Open tasks"), String(s.openTasks), s.projects.length + L(" مشروع", " projects")) +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(t("fin.tab.invoices"), "", list(s.invoices, (i) => '<div class="row-between small"><span class="num">' + esc(i.number) + '</span><span class="muted">' + esc(fmtDate(i.due)) + '</span><b class="num">' + fmtMoney(i.amount) + "</b>" + badge(t("fin.inv." + (i.status !== "paid" && i.due < today ? "overdue" : i.status)), i.status === "paid" ? "b-ok" : (i.due < today ? "b-danger" : "b-warn")) + "</div>")) +
      card(t("proj.list"), "", list(s.projects, (p) => '<a class="row-between small" href="#/projects/' + p.id + '"><span>' + esc(pick(p, "name")) + '</span><span class="muted">' + fmtMoney(p.budget, true) + "</span></a>")) +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("crm.tab.leads"), "", list(s.leads, (l) => '<div class="row-between small"><span>' + esc(pick(l, "name")) + '</span><b class="num">' + fmtMoney(l.value, true) + "</b></div>")) + "</div>";
}
