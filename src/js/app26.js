/* ==========================================================================
   NEXORA BI dashboards (module 6.2), in their own bundle so the first paint
   does not carry the charts. The numbers are computed in twin.js/domain.js,
   which stay in the core because other screens read them too.
   ========================================================================== */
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
