/* The module note travels with this bundle instead of the core dictionary. */
if (typeof I18N !== "undefined") {
  const NX_NOTE = { ar: "أربع أدوات على الجهاز: سؤال بيتحوّل لاستعلام على بياناتك، وملخص كل سطر فيه مجموع ومصدره، وتعليمات بتتحوّل لمهمة أو موعد أو ملاحظة أو شاشة بعد ما تشوفها، واستخراج قرارات ومهام من ملاحظات اجتماع بقواعد مكتوبة، مع نقاط ضعف وفرص تحسين من نفس الأرقام. مش نموذج لغوي: المحادثة الحرة والصياغة الجديدة محتاجين سيرفر ومفتاح API.", en: "Four tools on the device: a question mapped to a real query on your data; a summary whose every line is a total with its source printed; an instruction turned into a task, an appointment, a note or a screen after you see it; and meeting notes split into decisions and action items by written rules, with weak points and improvement steps read off the same numbers. Not a language model: free chat and new wording need a server and an API key." };
  Object.keys(NX_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.ai"] = NX_NOTE[lang]; });
}
/* ==========================================================================
   NEXORA AI screen (modules 5.1, 5.2, 8.8), in its own bundle. The local
   question engine (insights.js) and the API seam (api.js) stay in the core
   because the dashboard reads the same numbers; this file is the screen.
   ========================================================================== */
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
const AI_TABS = [["ask", "اسأل بياناتك", "Ask your data"], ["summary", "لخّص", "Summarize"], ["cmd", "تعليمات لإجراء", "Instruction to action"], ["meet", "ملخص اجتماع", "Meeting notes"]];

/* what an instruction turned into, shown before anything is written */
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
/* 5.2: the weak points and what to do about them, both read off the same numbers */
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

/* ------------------------- the actions this bundle owns -------------------- */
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
