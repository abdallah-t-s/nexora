/* ---- esgx.js ---- */
const ESGX = (function () {
  const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const str = (x) => String(x == null ? "" : x);
  const r2 = (n) => Math.round(num(n) * 100) / 100;
  const sum = (list, f) => (list || []).reduce((a, x) => a + num(f(x)), 0);

  const FACTORS = { electricityKwh: 0.45, dieselL: 2.68, petrolL: 2.31, waterM3: 0.34 };

  const FIELDS = ["electricityKwh", "electricityCost", "waterM3", "wasteKg", "recycledKg", "dieselL", "petrolL", "travelKm", "headcount", "trainingHours", "injuries", "leavers", "boardMeetings", "policiesApproved", "ethicsCases", "ethicsClosed", "audits"];

  function rows(ctx) {
    const d = (ctx && ctx.data) || {};
    return Array.isArray(d.esgPeriods) ? d.esgPeriods.filter((x) => x && x.period) : [];
  }
  function periodOf(x) { const s = str(x && x.period).slice(0, 7); return /^\d{4}-\d{2}$/.test(s) ? s : ""; }
  function periods(list) {
    const seen = {};
    (list || []).forEach((x) => { const p = periodOf(x); if (p) seen[p] = 1; });
    return Object.keys(seen).sort();
  }
  function previous(period) {
    const y = Number(str(period).slice(0, 4)), m = Number(str(period).slice(5, 7));
    if (!y || !m) return "";
    return new Date(Date.UTC(y, m - 2, 1)).toISOString().slice(0, 7);
  }
  function inPeriod(list, period) { return (list || []).filter((x) => periodOf(x) === period); }

  function totals(list) {
    const out = {};
    FIELDS.forEach((k) => { out[k] = r2(sum(list, (x) => x[k])); });
    out.sites = (list || []).length;
    return out;
  }

  function co2(list) {
    const t = totals(list);
    const parts = {
      electricity: r2(t.electricityKwh * FACTORS.electricityKwh),
      diesel: r2(t.dieselL * FACTORS.dieselL),
      petrol: r2(t.petrolL * FACTORS.petrolL),
      water: r2(t.waterM3 * FACTORS.waterM3)
    };
    const total = r2(parts.electricity + parts.diesel + parts.petrol + parts.water);
    return { total: total, parts: parts, perPerson: t.headcount ? r2(total / t.headcount) : null };
  }

  function intensity(list) {
    const t = totals(list);
    const h = t.headcount;
    if (!h) return { perPerson: null, reason: "headcount" };
    return {
      perPerson: {
        electricityKwh: r2(t.electricityKwh / h),
        waterM3: r2(t.waterM3 / h),
        wasteKg: r2(t.wasteKg / h),
        co2: r2(co2(list).total / h)
      },
      headcount: h
    };
  }

  function recycledShare(list) {
    const t = totals(list);
    if (!t.wasteKg) return null;
    return r2(Math.min(100, (t.recycledKg / t.wasteKg) * 100));
  }

  function social(list) {
    const t = totals(list);
    if (!t.headcount) return { trainingPerPerson: null, injuryRate: null, turnoverRate: null, headcount: 0 };
    return {
      headcount: t.headcount,
      trainingPerPerson: r2(t.trainingHours / t.headcount),
      injuryRate: r2((t.injuries / t.headcount) * 100),
      turnoverRate: r2((t.leavers / t.headcount) * 100),
      trainingHours: t.trainingHours,
      injuries: t.injuries,
      leavers: t.leavers
    };
  }

  function governance(list) {
    const t = totals(list);
    return {
      boardMeetings: t.boardMeetings,
      policiesApproved: t.policiesApproved,
      ethicsCases: t.ethicsCases,
      ethicsClosed: t.ethicsClosed,
      openCases: Math.max(0, t.ethicsCases - t.ethicsClosed),
      audits: t.audits
    };
  }

  function change(now, before) {
    if (now == null || before == null || !num(before)) return null;
    return r2(((num(now) - num(before)) / num(before)) * 100);
  }

  const TARGETS = [
    { key: "electricityKwh", ar: "الكهرباء", en: "Electricity", unit: "kwh", lowerIsBetter: true },
    { key: "waterM3", ar: "المياه", en: "Water", unit: "m3", lowerIsBetter: true },
    { key: "wasteKg", ar: "النفايات", en: "Waste", unit: "kg", lowerIsBetter: true },
    { key: "recycledShare", ar: "نسبة إعادة التدوير", en: "Recycled share", unit: "pct", lowerIsBetter: false }
  ];

  function againstTargets(ctx, period, list) {
    const t = totals(list);
    const share = recycledShare(list);
    const set = (ctx && ctx.data && ctx.data.esgTargets && typeof ctx.data.esgTargets === "object") ? ctx.data.esgTargets : {};
    return TARGETS.map((tg) => {
      const actual = tg.key === "recycledShare" ? share : t[tg.key];
      const raw = set[tg.key];
      const target = (raw == null || raw === "" || !isFinite(Number(raw))) ? null : Number(raw);
      if (actual == null || target == null) {
        return { key: tg.key, ar: tg.ar, en: tg.en, unit: tg.unit, actual: actual, target: target, state: target == null ? "notarget" : "nodata", gap: null };
      }
      const gap = r2(tg.lowerIsBetter ? actual - target : target - actual);
      return { key: tg.key, ar: tg.ar, en: tg.en, unit: tg.unit, actual: actual, target: target, gap: gap, state: gap <= 0 ? "ontrack" : "over" };
    });
  }

  function findings(ctx, period) {
    const list = inPeriod(rows(ctx), period);
    const out = [];
    const t = totals(list);
    if (!list.length) return [{ code: "noRecords", kind: "fact", figure: 0, params: { period: period } }];
    const share = recycledShare(list);
    if (share != null && share < 25) out.push({ code: "lowRecycling", kind: "fact", figure: share, params: { waste: t.wasteKg, recycled: t.recycledKg } });
    const soc = social(list);
    if (soc.injuries > 0) out.push({ code: "injuries", kind: "fact", figure: soc.injuries, params: { rate: soc.injuryRate, headcount: soc.headcount } });
    if (soc.headcount && soc.trainingPerPerson != null && soc.trainingPerPerson < 1) out.push({ code: "lowTraining", kind: "fact", figure: soc.trainingPerPerson, params: { hours: soc.trainingHours, headcount: soc.headcount } });
    const gov = governance(list);
    if (gov.openCases > 0) out.push({ code: "openEthics", kind: "fact", figure: gov.openCases, params: { cases: gov.ethicsCases, closed: gov.ethicsClosed } });
    if (!gov.policiesApproved) out.push({ code: "noPolicies", kind: "fact", figure: 0, params: { period: period } });
    if (!gov.boardMeetings) out.push({ code: "noBoard", kind: "fact", figure: 0, params: { period: period } });
    const before = inPeriod(rows(ctx), previous(period));
    const chg = change(t.electricityKwh, totals(before).electricityKwh);
    if (chg != null && chg > 5) out.push({ code: "energyUp", kind: "fact", figure: chg, params: { now: t.electricityKwh, before: totals(before).electricityKwh } });
    if (!t.headcount) out.push({ code: "noHeadcount", kind: "fact", figure: 0, params: { period: period } });
    return out;
  }

  function report(ctx, period) {
    const all = rows(ctx);
    const ps = periods(all);
    const p = periodOf({ period: period }) ? str(period).slice(0, 7) : (ps.length ? ps[ps.length - 1] : "");
    const list = inPeriod(all, p);
    const before = inPeriod(all, previous(p));
    const t = totals(list);
    const bt = totals(before);
    return {
      period: p, previousPeriod: previous(p), sites: list.map((x) => str(x.site) || "—"),
      totals: t, before: bt,
      co2: co2(list), co2Before: co2(before),
      intensity: intensity(list), social: social(list),
      governance: governance(list),
      recycledShare: recycledShare(list),
      change: {
        electricityKwh: change(t.electricityKwh, bt.electricityKwh),
        waterM3: change(t.waterM3, bt.waterM3),
        wasteKg: change(t.wasteKg, bt.wasteKg),
        co2: change(co2(list).total, co2(before).total)
      },
      targets: againstTargets(ctx, p, list),
      findings: findings(ctx, p),
      periods: ps
    };
  }

  function trend(ctx, count) {
    const all = rows(ctx);
    const ps = periods(all).slice(-(count || 6));
    return ps.map((p) => {
      const list = inPeriod(all, p);
      const t = totals(list);
      return { period: p, electricityKwh: t.electricityKwh, waterM3: t.waterM3, wasteKg: t.wasteKg, recycledShare: recycledShare(list), co2: co2(list).total, headcount: t.headcount };
    });
  }

  function stats() { return { fields: FIELDS.length, factors: Object.keys(FACTORS).length, targets: TARGETS.length }; }

  return {
    FACTORS: FACTORS, FIELDS: FIELDS, TARGETS: TARGETS, rows: rows, periods: periods, previous: previous,
    inPeriod: inPeriod, totals: totals, co2: co2, intensity: intensity, recycledShare: recycledShare,
    social: social, governance: governance, change: change, againstTargets: againstTargets,
    findings: findings, report: report, trend: trend, stats: stats
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ESGX;

/* ---- app.esg.js ---- */
if (typeof I18N !== "undefined") {
  const ESG_NOTE = {
    ar: "مؤشرات الاستدامة من سجلاتك: استهلاك الكهرباء والمياه والوقود، النفايات ونسبة ما أعيد تدويره، البصمة الكربونية بمعاملات منشورة مكتوبة على الشاشة، ومؤشرات المسؤولية الاجتماعية (التدريب، الإصابات، دوران العاملين) والحوكمة (اجتماعات المجلس، السياسات، الحالات الأخلاقية، المراجعات)، مع أهداف تحددها ومقارنة بالشهر السابق وتقرير ينزل كملف. الحد الحقيقي: قراءات العدادات والتكلفة الفعلية من فواتير المرافق، ومعامل الشبكة المحلية، وتحقّق طرف ثالث — كلها من برّه المنصة وبتتسجل هنا كأرقام إنت اللي تدخلها.",
    en: "Sustainability indicators from your records: electricity, water and fuel consumption, waste and how much of it was recycled, the carbon footprint with published factors printed on the screen, social indicators (training, injuries, turnover) and governance (board meetings, policies, ethics cases, audits), with targets you set, a comparison against the month before, and a report that downloads as a file. The real ceiling: meter readings and the actual cost from utility bills, the local grid factor, and third-party assurance all come from outside the platform and are entered here as figures you supply."
  };
  Object.keys(ESG_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.esg"] = ESG_NOTE[lang]; });
}

const ESG_T = {
  esgTitle: ["الاستدامة والحوكمة", "ESG & sustainability"],
  esgSub: ["استهلاك الطاقة والمياه والوقود، النفايات وإعادة التدوير، البصمة الكربونية، ومؤشرات المسؤولية الاجتماعية والحوكمة — كلها من سجلاتك.", "Energy, water and fuel use, waste and recycling, the carbon footprint, and the social and governance indicators - all from your records."],
  esgPeriods: ["فترة", "periods"],
  esgPeriod: ["الفترة", "Period"],
  esgNoData: ["مفيش سجلات لسه. سجّل أول فترة من النموذج تحت، وكل الأرقام فوق هتتحسب منها.", "No records yet. Add the first period in the form below and every figure above is computed from it."],
  esgElec: ["الكهرباء (ك.و.س)", "Electricity (kWh)"],
  esgWater: ["المياه (م³)", "Water (m3)"],
  esgWaste: ["النفايات (كجم)", "Waste (kg)"],
  esgRecycled: ["نسبة إعادة التدوير", "Recycled share"],
  esgCo2: ["البصمة الكربونية (كجم CO₂e)", "Carbon footprint (kg CO2e)"],
  esgCo2Person: ["البصمة للفرد", "Carbon per person"],
  esgTrain: ["ساعات تدريب للفرد", "Training hours per person"],
  esgInjury: ["معدل الإصابات", "Injury rate"],
  esgOpenCases: ["حالات أخلاقية مفتوحة", "Open ethics cases"],
  esgVsPrev: ["مقارنة بالشهر السابق", "Against the month before"],
  esgTargets: ["الأهداف", "Targets"],
  esgTargetsHint: ["اكتب هدفك لكل مؤشر. اللي من غير هدف بيتقال إنه من غير هدف، واللي من غير سجل بيتقال إنه ناقص.", "Set a target for each indicator. One without a target says so, and one without a record says that too."],
  esgTarget: ["الهدف", "Target"],
  esgActual: ["الفعلي", "Actual"],
  esgState: ["الحالة", "State"],
  esgOnTrack: ["في الحدود", "Within target"],
  esgOver: ["تجاوز الهدف", "Over target"],
  esgNoTarget: ["من غير هدف", "No target"],
  esgNoRecord: ["من غير سجل", "No record"],
  esgSave: ["احفظ الأهداف", "Save the targets"],
  esgSaved: ["اتحفظت الأهداف.", "Targets saved."],
  esgTrend: ["الاتجاه", "Trend"],
  esgTrendHint: ["آخر ست فترات من السجلات نفسها.", "The last six periods, from the records themselves."],
  esgFindings: ["اللي السجلات بتقوله", "What the records say"],
  esgAdd: ["سجّل فترة", "Record a period"],
  esgAddHint: ["سطر لكل مؤشر. سيب اللي مش عندك فاضي — الرقم اللي مش مسجل مش بيتحسب صفر.", "One value per indicator. Leave what you do not have empty - a figure that was never recorded is not counted as zero."],
  esgAddBtn: ["أضف السجل", "Add the record"],
  esgAdded: ["اتضاف سجل الفترة.", "The period was added."],
  esgNeedPeriod: ["اكتب الفترة بصيغة سنة-شهر.", "Write the period as year-month."],
  esgRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  esgEntries: ["السجلات", "The records"],
  esgReport: ["نزّل التقرير", "Download the report"],
  esgReportMade: ["التقرير اتنزل.", "The report downloaded."],
  esgSite: ["الموقع", "Site"],
  esgFactors: ["معاملات الانبعاثات المستخدمة", "Emission factors used"],
  esgCeiling: ["الحد الحقيقي: قراءات العدادات وفواتير المرافق ومعامل الشبكة المحلية وتحقّق طرف ثالث من برّه المنصة — اللي هنا حقيقي إنه بيحسب من الأرقام اللي إنت بتسجلها، ومابيدّعيش إنه قرا عداد.", "The real ceiling: meter readings, utility bills, the local grid factor and third-party assurance come from outside the platform - what is real here is that every figure is computed from the numbers you record, and it never claims to have read a meter."],
  esgDelta: ["التغيير", "Change"]
};
function esgL(k, vars) {
  const v = ESG_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function esgNum(n) { return (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-US"); }
function esgIso(v) { return String.fromCharCode(0x2066) + esgNum(v) + String.fromCharCode(0x2069); }
function esgPct(v) { return String.fromCharCode(0x2066) + esgNum(v) + "%" + String.fromCharCode(0x2069); }
function esgToday() { return new Date().toISOString().slice(0, 10); }
function esgCtx() { return { data: (DB.data || {}), personal: (DB.personal || {}), today: esgToday() }; }
function esgPick(ar, en) { return APP.lang === "ar" ? ar : (en || ar); }

const ESG_FORM = [
  { k: "period", type: "month", ar: "الفترة", en: "Period" },
  { k: "site", type: "text", ar: "الموقع", en: "Site" },
  { k: "electricityKwh", ar: "كهرباء (ك.و.س)", en: "Electricity (kWh)" },
  { k: "electricityCost", ar: "تكلفة الكهرباء", en: "Electricity cost" },
  { k: "waterM3", ar: "مياه (م³)", en: "Water (m3)" },
  { k: "wasteKg", ar: "نفايات (كجم)", en: "Waste (kg)" },
  { k: "recycledKg", ar: "منها معاد تدويره (كجم)", en: "Recycled (kg)" },
  { k: "dieselL", ar: "ديزل (لتر)", en: "Diesel (L)" },
  { k: "petrolL", ar: "بنزين (لتر)", en: "Petrol (L)" },
  { k: "travelKm", ar: "سفر (كم)", en: "Travel (km)" },
  { k: "headcount", ar: "عدد العاملين", en: "Headcount" },
  { k: "trainingHours", ar: "ساعات تدريب", en: "Training hours" },
  { k: "injuries", ar: "إصابات", en: "Injuries" },
  { k: "leavers", ar: "مغادرون", en: "Leavers" },
  { k: "boardMeetings", ar: "اجتماعات المجلس", en: "Board meetings" },
  { k: "policiesApproved", ar: "سياسات معتمدة", en: "Policies approved" },
  { k: "ethicsCases", ar: "حالات أخلاقية", en: "Ethics cases" },
  { k: "ethicsClosed", ar: "منها مغلقة", en: "Ethics closed" },
  { k: "audits", ar: "مراجعات", en: "Audits" }
];

function esgTile(label, value, sub) {
  return '<div class="kpi"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-value">' + (value == null ? '<span class="small muted">' + esc(esgL("esgNoRecord")) + "</span>" : esc(value)) + "</div>" +
    (sub ? '<div class="kpi-sub small muted">' + esc(sub) + "</div>" : "") + "</div>";
}
function esgDeltaText(v) {
  if (v == null) return "";
  const sign = v > 0 ? "+" : "";
  return esgL("esgDelta") + " " + String.fromCharCode(0x2066) + sign + esgNum(v) + "%" + String.fromCharCode(0x2069);
}

function viewESG() {
  const ctx = esgCtx();
  const all = ESGX.rows(ctx);
  const ps = ESGX.periods(all);
  const sel = ps.indexOf(UI.esgPeriod) > -1 ? UI.esgPeriod : (ps.length ? ps[ps.length - 1] : "");
  const r = ESGX.report(ctx, sel);
  const head = '<div class="page-head"><div><h1>' + esc(esgL("esgTitle")) + '</h1><p class="sub">' + esc(esgL("esgSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(esgNum(ps.length) + " " + esgL("esgPeriods"), "b-cyan") + "</div></div>";
  const picker = ps.length > 1
    ? '<div class="row" style="gap:8px;align-items:center;margin-top:12px"><label class="small muted" for="esgPeriodSel">' + esc(esgL("esgPeriod")) + "</label>" +
      '<select class="input" id="esgPeriodSel" data-act="esg-period" style="max-width:180px">' + ps.map(function (p) { return '<option value="' + esc(p) + '"' + (p === r.period ? " selected" : "") + ">" + esc(p) + "</option>"; }).join("") + "</select></div>"
    : "";
  if (!ps.length) {
    return head + '<div class="note" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(esgL("esgNoData")) + "</span></div>" + esgForm() + esgCeiling();
  }
  const co2 = r.co2, soc = r.social, gov = r.governance;
  const kpis = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(esgL("esgPeriod") + " " + r.period) + "</div>" +
    '<div class="kpis" style="margin-top:12px">' +
    esgTile(esgL("esgElec"), esgIso(r.totals.electricityKwh), esgDeltaText(r.change.electricityKwh)) +
    esgTile(esgL("esgWater"), esgIso(r.totals.waterM3), esgDeltaText(r.change.waterM3)) +
    esgTile(esgL("esgWaste"), esgIso(r.totals.wasteKg), esgDeltaText(r.change.wasteKg)) +
    esgTile(esgL("esgRecycled"), r.recycledShare == null ? null : esgPct(r.recycledShare), esgIso(r.totals.recycledKg) + " / " + esgIso(r.totals.wasteKg)) +
    esgTile(esgL("esgCo2"), esgIso(co2.total), esgDeltaText(r.change.co2)) +
    esgTile(esgL("esgCo2Person"), co2.perPerson == null ? null : esgIso(co2.perPerson), esgIso(r.totals.sites) + " " + L("موقع", "sites")) +
    esgTile(esgL("esgTrain"), soc.trainingPerPerson == null ? null : esgIso(soc.trainingPerPerson), esgIso(soc.trainingHours || 0) + " " + L("ساعة", "hours")) +
    esgTile(esgL("esgInjury"), soc.injuryRate == null ? null : esgPct(soc.injuryRate), esgIso(soc.injuries || 0) + " " + L("إصابة", "injuries")) +
    esgTile(esgL("esgOpenCases"), esgIso(gov.openCases), esgIso(gov.ethicsCases) + " / " + esgIso(gov.ethicsClosed)) +
    "</div></section>";
  const tgt = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(esgL("esgTargets")) + "</div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(esgL("esgTargetsHint")) + "</div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr><th>' + esc(L("المؤشر", "Indicator")) + "</th><th>" + esc(esgL("esgActual")) + "</th><th>" + esc(esgL("esgTarget")) + "</th><th>" + esc(esgL("esgState")) + "</th></tr></thead><tbody>" +
    r.targets.map(function (t) {
      const st = t.state === "ontrack" ? '<span class="badge b-cyan">' + esc(esgL("esgOnTrack")) + "</span>" : t.state === "over" ? '<span class="badge b-warn">' + esc(esgL("esgOver")) + "</span>" : t.state === "notarget" ? '<span class="small muted">' + esc(esgL("esgNoTarget")) + "</span>" : '<span class="small muted">' + esc(esgL("esgNoRecord")) + "</span>";
      const val = t.actual == null ? "" : (t.unit === "pct" ? esgPct(t.actual) : esgIso(t.actual));
      return "<tr><td>" + esc(esgPick(t.ar, t.en)) + "</td><td>" + val + "</td>" +
        '<td><input class="input" type="number" step="any" min="0" data-esg-target="' + esc(t.key) + '" value="' + (t.target == null ? "" : esc(String(t.target))) + '" aria-label="' + esc(esgL("esgTarget") + " — " + esgPick(t.ar, t.en)) + '" style="max-width:120px"></td><td>' + st + "</td></tr>";
    }).join("") + "</tbody></table></div>" +
    '<button class="btn btn-ghost btn-sm" data-act="esg-save-targets" style="margin-top:10px">' + esc(esgL("esgSave")) + "</button></section>";
  const trend = ESGX.trend(ctx, 6);
  const trendCard = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(esgL("esgTrend")) + "</div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(esgL("esgTrendHint")) + "</div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr><th>' + esc(esgL("esgPeriod")) + "</th><th>" + esc(esgL("esgElec")) + "</th><th>" + esc(esgL("esgWater")) + "</th><th>" + esc(esgL("esgWaste")) + "</th><th>" + esc(esgL("esgRecycled")) + "</th><th>" + esc(esgL("esgCo2")) + "</th></tr></thead><tbody>" +
    trend.map(function (t) {
      return "<tr><td>" + esc(t.period) + "</td><td>" + esgIso(t.electricityKwh) + "</td><td>" + esgIso(t.waterM3) + "</td><td>" + esgIso(t.wasteKg) + "</td><td>" + (t.recycledShare == null ? "—" : esgPct(t.recycledShare)) + "</td><td>" + esgIso(t.co2) + "</td></tr>";
    }).join("") + "</tbody></table></div></section>";
  const find = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(esgL("esgFindings")) + "</div>" +
    (r.findings.length ? '<div style="margin-top:8px">' + r.findings.map(function (f) {
      return '<div class="row-between" style="gap:10px;margin-top:8px;align-items:flex-start"><span>' + esc(esgSentence(f)) + "</span></div>";
    }).join("") + "</div>" : '<div class="small muted" style="margin-top:6px">' + esc(L("مفيش ملاحظات على الفترة دي.", "Nothing to flag for this period.")) + "</div>") + "</section>";
  const factors = '<div class="small muted" style="margin-top:10px">' + esc(esgL("esgFactors")) + ": " + esc(L("كهرباء", "electricity")) + " " + esgIso(ESGX.FACTORS.electricityKwh) + " · " + esc(L("ديزل", "diesel")) + " " + esgIso(ESGX.FACTORS.dieselL) + " · " + esc(L("بنزين", "petrol")) + " " + esgIso(ESGX.FACTORS.petrolL) + " · " + esc(L("مياه", "water")) + " " + esgIso(ESGX.FACTORS.waterM3) + " " + esc(L("كجم CO₂e لكل وحدة", "kg CO2e per unit")) + "</div>";
  const report = '<button class="btn btn-primary btn-sm" data-act="esg-report" data-period="' + esc(r.period) + '">' + esc(esgL("esgReport")) + "</button>";
  return head + picker + kpis + factors + tgt + trendCard + find + '<div style="margin-top:14px">' + report + "</div>" + esgForm() + esgCeiling();
}

function esgSentence(f) {
  const p = f.params || {};
  const ar = {
    noRecords: "مفيش سجلات للفترة " + p.period,
    lowRecycling: "نسبة إعادة التدوير " + esgPct(f.figure) + " — من " + esgIso(p.recycled) + " من أصل " + esgIso(p.waste) + " كجم",
    injuries: esgIso(f.figure) + " إصابة في الفترة (المعدل " + esgPct(p.rate) + " من " + esgIso(p.headcount) + " عامل)",
    lowTraining: "التدريب " + esgIso(f.figure) + " ساعة للفرد — " + esgIso(p.hours) + " ساعة على " + esgIso(p.headcount) + " عامل",
    openEthics: esgIso(f.figure) + " حالة أخلاقية مفتوحة من " + esgIso(p.cases),
    noPolicies: "مفيش سياسة معتمدة مسجلة في الفترة " + p.period,
    noBoard: "مفيش اجتماع مجلس مسجل في الفترة " + p.period,
    energyUp: "الكهرباء زادت " + esgPct(f.figure) + " عن الشهر السابق (" + esgIso(p.now) + " مقابل " + esgIso(p.before) + ")",
    noHeadcount: "عدد العاملين مش مسجل، فمؤشرات الفرد مش محسوبة"
  };
  const en = {
    noRecords: "No records for " + p.period,
    lowRecycling: "Recycled share " + esgPct(f.figure) + " - " + esgIso(p.recycled) + " of " + esgIso(p.waste) + " kg",
    injuries: esgIso(f.figure) + " injuries this period (rate " + esgPct(p.rate) + " across " + esgIso(p.headcount) + " people)",
    lowTraining: "Training " + esgIso(f.figure) + " hours per person - " + esgIso(p.hours) + " hours across " + esgIso(p.headcount) + " people",
    openEthics: esgIso(f.figure) + " ethics cases still open of " + esgIso(p.cases),
    noPolicies: "No approved policy recorded for " + p.period,
    noBoard: "No board meeting recorded for " + p.period,
    energyUp: "Electricity is up " + esgPct(f.figure) + " on the month before (" + esgIso(p.now) + " against " + esgIso(p.before) + ")",
    noHeadcount: "Headcount is not recorded, so the per-person indicators are not computed"
  };
  return (APP.lang === "ar" ? ar : en)[f.code] || f.code;
}

function esgForm() {
  const fields = ESG_FORM.map(function (f) {
    const type = f.type === "month" ? "month" : f.type === "text" ? "text" : "number";
    return '<div class="field" style="min-width:150px"><label for="esgf_' + esc(f.k) + '">' + esc(esgPick(f.ar, f.en)) + "</label>" +
      '<input class="input" id="esgf_' + esc(f.k) + '" type="' + type + '"' + (type === "number" ? ' step="any" min="0"' : "") + "></div>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(esgL("esgAdd")) + "</div>" +
    '<div class="small muted" style="margin-top:6px">' + esc(esgL("esgAddHint")) + "</div>" +
    '<div class="grid g3" style="margin-top:10px;gap:10px">' + fields + "</div>" +
    '<button class="btn btn-primary btn-sm" data-act="esg-add" style="margin-top:12px">' + esc(esgL("esgAddBtn")) + "</button></section>";
}
function esgCeiling() {
  return '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(esgL("esgCeiling")) + "</span></div>";
}

function esgReadForm() {
  const rec = {};
  ESG_FORM.forEach(function (f) {
    const el = document.getElementById("esgf_" + f.k);
    if (!el) return;
    const v = String(el.value || "").trim();
    if (f.k === "period") rec.period = v.slice(0, 7);
    else if (f.k === "site") rec.site = v;
    else if (v !== "") rec[f.k] = Number(v);
  });
  return rec;
}
function esgAdd() {
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(esgL("esgRefused"), "err"); return; }
  const rec = esgReadForm();
  if (!/^\d{4}-\d{2}$/.test(rec.period || "")) { toast(esgL("esgNeedPeriod"), "err"); return; }
  rec.id = uid("esg");
  Store.add("esgPeriods", rec);
  if (typeof DB.audit === "function") DB.audit("esg.record", "esgPeriods", rec.id, rec.period + " " + (rec.site || ""));
  if (typeof DB.flush === "function") DB.flush();
  UI.esgPeriod = rec.period;
  toast(esgL("esgAdded"), "ok");
  renderPage();
}
function esgSaveTargets() {
  if (typeof DB.allow === "function" && !DB.allow("write")) { toast(esgL("esgRefused"), "err"); return; }
  const t = {};
  Array.prototype.forEach.call(document.querySelectorAll("[data-esg-target]"), function (el) {
    const v = String(el.value || "").trim();
    if (v !== "" && isFinite(Number(v))) t[el.getAttribute("data-esg-target")] = Number(v);
  });
  DB.data.esgTargets = t;
  if (typeof DB.audit === "function") DB.audit("esg.targets", "esgTargets", "targets", JSON.stringify(t));
  if (typeof DB.flush === "function") DB.flush();
  toast(esgL("esgSaved"), "ok");
  renderPage();
}
function esgReportHtml(period) {
  const r = ESGX.report(esgCtx(), period);
  const row = function (a, b) { return "<tr><td>" + a + "</td><td>" + b + "</td></tr>"; };
  const ar = APP.lang === "ar";
  const t = r.totals, soc = r.social, gov = r.governance;
  return "<!doctype html><html lang=\"" + (ar ? "ar" : "en") + "\" dir=\"" + (ar ? "rtl" : "ltr") + "\"><head><meta charset=\"utf-8\"><title>" +
    (ar ? "تقرير الاستدامة " : "Sustainability report ") + r.period + "</title><style>body{font-family:system-ui,Segoe UI,Arial;margin:32px;color:#0B1535}h1{font-size:22px}table{border-collapse:collapse;width:100%;max-width:720px;margin-top:12px}td,th{border-bottom:1px solid #dde;padding:8px;text-align:start;font-size:14px}th{color:#5a6b8c}h2{font-size:16px;margin-top:24px}</style></head><body>" +
    "<h1>" + (ar ? "تقرير الاستدامة والحوكمة" : "ESG and sustainability report") + " — " + r.period + "</h1>" +
    "<p>" + (ar ? "محسوب من سجلات المنصة على الجهاز. معاملات الانبعاثات منشورة ومكتوبة في التقرير." : "Computed from the records on this device. The emission factors are published averages and are printed below.") + "</p>" +
    "<h2>" + (ar ? "البيئة" : "Environment") + "</h2><table>" +
    row(esgL("esgElec"), esgIso(t.electricityKwh)) + row(esgL("esgWater"), esgIso(t.waterM3)) +
    row(esgL("esgWaste"), esgIso(t.wasteKg)) + row(esgL("esgRecycled"), r.recycledShare == null ? "—" : esgPct(r.recycledShare)) +
    row(esgL("esgCo2"), esgIso(r.co2.total) + " (" + (ar ? "كهرباء " : "electricity ") + esgIso(r.co2.parts.electricity) + ", " + (ar ? "ديزل " : "diesel ") + esgIso(r.co2.parts.diesel) + ", " + (ar ? "بنزين " : "petrol ") + esgIso(r.co2.parts.petrol) + ", " + (ar ? "مياه " : "water ") + esgIso(r.co2.parts.water) + ")") +
    row(esgL("esgCo2Person"), r.co2.perPerson == null ? "—" : esgIso(r.co2.perPerson)) +
    "</table><h2>" + (ar ? "المسؤولية الاجتماعية" : "Social") + "</h2><table>" +
    row(esgL("esgTrain"), soc.trainingPerPerson == null ? "—" : esgIso(soc.trainingPerPerson)) +
    row(esgL("esgInjury"), soc.injuryRate == null ? "—" : esgPct(soc.injuryRate)) +
    row(ar ? "معدل الدوران" : "Turnover", soc.turnoverRate == null ? "—" : esgPct(soc.turnoverRate)) +
    "</table><h2>" + (ar ? "الحوكمة" : "Governance") + "</h2><table>" +
    row(ar ? "اجتماعات المجلس" : "Board meetings", esgIso(gov.boardMeetings)) +
    row(ar ? "سياسات معتمدة" : "Policies approved", esgIso(gov.policiesApproved)) +
    row(ar ? "حالات أخلاقية مفتوحة" : "Open ethics cases", esgIso(gov.openCases)) +
    row(ar ? "مراجعات" : "Audits", esgIso(gov.audits)) +
    "</table><h2>" + (ar ? "الأهداف" : "Targets") + "</h2><table>" +
    r.targets.map(function (x) { return row(esgPick(x.ar, x.en), (x.actual == null ? "—" : esgIso(x.actual)) + " / " + (x.target == null ? "—" : esgIso(x.target)) + " · " + (x.state === "ontrack" ? esgL("esgOnTrack") : x.state === "over" ? esgL("esgOver") : x.state === "notarget" ? esgL("esgNoTarget") : esgL("esgNoRecord"))); }).join("") +
    "</table><h2>" + (ar ? "معاملات الانبعاثات" : "Emission factors") + "</h2><table>" +
    row(ar ? "كهرباء (كجم/ك.و.س)" : "Electricity (kg/kWh)", esgIso(ESGX.FACTORS.electricityKwh)) +
    row(ar ? "ديزل (كجم/لتر)" : "Diesel (kg/L)", esgIso(ESGX.FACTORS.dieselL)) +
    row(ar ? "بنزين (كجم/لتر)" : "Petrol (kg/L)", esgIso(ESGX.FACTORS.petrolL)) +
    row(ar ? "مياه (كجم/م³)" : "Water (kg/m3)", esgIso(ESGX.FACTORS.waterM3)) +
    "</table><p style=\"margin-top:24px;font-size:12px;color:#5a6b8c\">" + esc(esgL("esgCeiling")) + "</p></body></html>";
}
function esgDownload(name, text) {
  const b = new Blob([text], { type: "text/html;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(b); a.download = name;
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act || "");
  if (act === "esg-add") { e.preventDefault(); esgAdd(); return; }
  if (act === "esg-save-targets") { e.preventDefault(); esgSaveTargets(); return; }
  if (act !== "esg-report") return;
  e.preventDefault();
  const p = String(el.dataset.period || UI.esgPeriod || "");
  esgDownload("nexora-esg-" + (p || esgToday()) + ".html", esgReportHtml(p));
  toast(esgL("esgReportMade"), "ok");
});

document.addEventListener("change", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act='esg-period']") : null;
  if (!el) return;
  UI.esgPeriod = String(el.value || "");
  renderPage();
});
