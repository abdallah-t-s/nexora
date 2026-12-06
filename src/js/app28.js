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
