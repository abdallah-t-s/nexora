/* ---- app8.js ---- */
/* ============================================================================
   NEXORA risk register — likelihood x impact scoring, a 5x5 matrix and money
   exposure. Loaded as its own bundle (assets/app.risk.js); the maths lives in
   domain.js so it can be tested without a DOM and moved to a server unchanged.
   ========================================================================== */

const RISK_I18N = {
  ar: {
    "nav.risk": "المخاطر",
    "risk.title": "إدارة المخاطر", "risk.sub": "سجل مخاطر حقيقي: احتمال × تأثير، مصفوفة ٥×٥، وتعرض مالي محسوب.",
    "risk.new": "خطر جديد", "risk.edit": "تعديل الخطر", "risk.empty": "مفيش مخاطر مسجلة",
    "risk.k.live": "مخاطر مفتوحة", "risk.k.live_foot": "المغلقة برّه الحساب",
    "risk.k.critical": "حرجة", "risk.k.critical_foot": "٢٠ نقطة أو أكتر",
    "risk.k.points": "إجمالي النقاط", "risk.k.points_foot": "مجموع احتمال × تأثير",
    "risk.k.expected": "التعرض المتوقع", "risk.k.expected_foot": "التكلفة × الاحتمال",
    "risk.matrix": "المصفوفة", "risk.matrix_sub": "الصفوف الاحتمال من ٥ فوق لـ ١ تحت، والأعمدة التأثير من ١ لـ ٥.",
    "risk.axis.likelihood": "الاحتمال", "risk.axis.impact": "التأثير",
    "risk.top": "أخطر خمسة", "risk.top_sub": "مرتبة بالنقاط ثم بالتكلفة.",
    "risk.col.risk": "الخطر", "risk.col.cat": "النوع", "risk.col.score": "النقاط",
    "risk.col.exp": "التعرض", "risk.col.owner": "المسؤول", "risk.col.status": "الحالة",
    "risk.band.critical": "حرج", "risk.band.high": "عالي", "risk.band.medium": "متوسط", "risk.band.low": "منخفض",
    "risk.st.open": "مفتوح", "risk.st.mitigating": "قيد المعالجة", "risk.st.closed": "مغلق",
    "risk.cat.fin": "مالي", "risk.cat.ops": "تشغيل", "risk.cat.legal": "قانوني", "risk.cat.cyber": "سيبراني",
    "risk.cat.people": "أفراد", "risk.cat.market": "سوق",
    "risk.f.title": "الخطر", "risk.f.cat": "النوع", "risk.f.likelihood": "الاحتمال (١-٥)", "risk.f.impact": "التأثير (١-٥)",
    "risk.f.cost": "التكلفة لو حصل", "risk.f.owner": "المسؤول", "risk.f.status": "الحالة",
    "risk.f.mitigation": "خطة المعالجة", "risk.f.review": "تاريخ المراجعة",
    "note.risk": "سجل المخاطر شغال بالكامل في المتصفح: تسجيل، تقييم، مصفوفة، وتعرض مالي محسوب. التنبيهات التلقائية على تغيّر الخطر محتاجة سيرفر."
  },
  en: {
    "nav.risk": "Risk",
    "risk.title": "Risk management", "risk.sub": "A real register: likelihood x impact, a 5x5 matrix and computed money exposure.",
    "risk.new": "New risk", "risk.edit": "Edit risk", "risk.empty": "No risks recorded yet",
    "risk.k.live": "Open risks", "risk.k.live_foot": "Closed ones are out of the count",
    "risk.k.critical": "Critical", "risk.k.critical_foot": "20 points or more",
    "risk.k.points": "Risk points", "risk.k.points_foot": "Sum of likelihood x impact",
    "risk.k.expected": "Expected exposure", "risk.k.expected_foot": "Cost weighted by likelihood",
    "risk.matrix": "The matrix", "risk.matrix_sub": "Rows are likelihood, 5 at the top down to 1; columns are impact, 1 to 5.",
    "risk.axis.likelihood": "Likelihood", "risk.axis.impact": "Impact",
    "risk.top": "Worst five", "risk.top_sub": "Ordered by points, then by cost.",
    "risk.col.risk": "Risk", "risk.col.cat": "Type", "risk.col.score": "Score",
    "risk.col.exp": "Exposure", "risk.col.owner": "Owner", "risk.col.status": "Status",
    "risk.band.critical": "Critical", "risk.band.high": "High", "risk.band.medium": "Medium", "risk.band.low": "Low",
    "risk.st.open": "Open", "risk.st.mitigating": "Mitigating", "risk.st.closed": "Closed",
    "risk.cat.fin": "Financial", "risk.cat.ops": "Operational", "risk.cat.legal": "Legal", "risk.cat.cyber": "Cyber",
    "risk.cat.people": "People", "risk.cat.market": "Market",
    "risk.f.title": "Risk", "risk.f.cat": "Type", "risk.f.likelihood": "Likelihood (1-5)", "risk.f.impact": "Impact (1-5)",
    "risk.f.cost": "Cost if it happens", "risk.f.owner": "Owner", "risk.f.status": "Status",
    "risk.f.mitigation": "Mitigation plan", "risk.f.review": "Review date",
    "note.risk": "The register runs entirely in this browser: entry, scoring, the matrix and the computed exposure. Automatic alerts when a risk changes need a server."
  }
};
if (typeof I18N !== "undefined") {
  Object.keys(RISK_I18N).forEach(function (lang) {
    if (I18N[lang]) Object.keys(RISK_I18N[lang]).forEach(function (k) { I18N[lang][k] = RISK_I18N[lang][k]; });
  });
}

const RISK_BADGE = { critical: "b-danger", high: "b-warn", medium: "b-cyan", low: "b-muted" };

function viewRisk() {
  const risks = (DB.data.risks || []).slice();
  const st = riskStats(risks);
  const matrix = riskMatrix(risks);
  const head = '<div class="page-head"><div><h1>' + esc(t("risk.title")) + '</h1><p class="sub">' + esc(t("risk.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="risks">' + icon("plus", 15) + esc(t("risk.new")) + "</button></div></div>";

  const kpis = '<div class="kpis">' +
    kpi(t("risk.k.live"), String(st.live), t("risk.k.live_foot")) +
    kpi(t("risk.k.critical"), String(st.band.critical), t("risk.k.critical_foot")) +
    kpi(t("risk.k.points"), String(st.points), t("risk.k.points_foot")) +
    kpi(t("risk.k.expected"), fmtMoney(st.expected), t("risk.k.expected_foot")) + "</div>";

  const cellStyle = function (band, count) {
    const tone = { critical: "var(--danger)", high: "var(--warn)", medium: "var(--cyan)", low: "var(--line)" }[band];
    return "border:1px solid " + tone + ";border-radius:8px;min-height:44px;display:flex;align-items:center;justify-content:center;gap:6px;" +
      (count ? "background:color-mix(in srgb, " + tone + " 18%, transparent);font-weight:600;" : "opacity:.45;");
  };
  const grid = '<div class="table-wrap"><table class="tbl matrix"><thead><tr><th></th>' +
    [1, 2, 3, 4, 5].map(function (i) { return '<th class="num">' + i + "</th>"; }).join("") + "</tr></thead><tbody>" +
    matrix.map(function (row) {
      return '<tr><th class="num">' + row.likelihood + "</th>" +
        row.cells.map(function (c) {
          return '<td><div style="' + cellStyle(c.band, c.count) + '"><span class="num">' + c.count + "</span></div></td>";
        }).join("") + "</tr>";
    }).join("") + "</tbody></table></div>";

  const rows = risks.length ? risks.slice().sort(function (a, b) { return riskScore(b) - riskScore(a); }).map(function (r) {
    const score = riskScore(r), band = riskBand(score);
    return "<tr><td><div style=\"font-weight:600\">" + esc(pick(r, "title")) + "</div>" +
      (r.mitigation ? '<div class="small muted">' + esc(String(r.mitigation).slice(0, 90)) + "</div>" : "") + "</td>" +
      "<td>" + esc(t("risk.cat." + (r.category || "ops"))) + "</td>" +
      '<td class="num">' + esc(String(riskClamp(r.likelihood))) + " × " + esc(String(riskClamp(r.impact))) + "</td>" +
      "<td>" + badge(t("risk.band." + band) + " · " + score, RISK_BADGE[band]) + "</td>" +
      '<td class="num">' + esc(fmtMoney(riskExpected(r))) + "</td>" +
      "<td>" + esc(r.owner || "—") + "</td>" +
      "<td>" + badge(t("risk.st." + (r.status || "open")), r.status === "closed" ? "b-muted" : r.status === "mitigating" ? "b-cyan" : "b-warn") + "</td>" +
      "<td>" + rowActions("risks", r.id) + "</td></tr>";
  }).join("") : "";

  const table = risks.length
    ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(t("risk.col.risk")) + "</th><th>" + esc(t("risk.col.cat")) + "</th><th>" + esc(t("risk.col.score")) + "</th><th>" + esc(t("risk.band.critical")) + "</th><th>" + esc(t("risk.col.exp")) + "</th><th>" + esc(t("risk.col.owner")) + "</th><th>" + esc(t("risk.col.status")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>"
    : emptyState(t("risk.empty"), t("risk.sub"), "shield");

  const top = st.top.length
    ? '<div class="stack" style="gap:0">' + st.top.map(function (r) {
      const score = riskScore(r);
      return '<div class="row-between" style="padding:9px 0;border-top:1px solid var(--line);gap:10px"><div><div style="font-size:13.5px">' + esc(pick(r, "title")) + '</div><div class="small muted">' + esc(t("risk.cat." + (r.category || "ops"))) + " · " + esc(r.owner || "—") + "</div></div>" +
        '<div class="row" style="gap:8px;align-items:center">' + badge(t("risk.band." + riskBand(score)), RISK_BADGE[riskBand(score)]) + '<b class="num">' + score + "</b></div></div>";
    }).join("") + "</div>"
    : '<p class="small muted">' + esc(t("risk.empty")) + "</p>";

  return head + kpis +
    '<div class="grid g2" style="align-items:start">' +
    card(t("risk.matrix"), t("risk.matrix_sub"), grid) +
    card(t("risk.top"), t("risk.top_sub"), top) +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("risk.col.risk"), "", table) + "</div>";
}
