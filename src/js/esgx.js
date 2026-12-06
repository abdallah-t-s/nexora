/* ============================================================================
   NEXORA module 9.18 - ESG and sustainability, as arithmetic.

   The specification asks for sustainability indicators: energy consumption,
   resource use, waste, environmental impact, social responsibility indicators,
   and governance and sustainability reports.

   Every figure here is computed from records this device holds: one entry per
   site per month carrying what was consumed (electricity, water, fuel, waste,
   what was recycled) and what the organisation reports (headcount, training
   hours, injuries, turnover, board meetings, policies, ethics cases, audits).
   Nothing is invented: a figure whose record is missing comes back null, and
   the screen says which record to enter.

   Emission factors are generic published averages, stated on the screen with
   the numbers used, because the local grid factor and the supplier's own
   figures come from outside the platform - that is the module's real ceiling.

   Pure logic: no DOM, no storage, no timers. The node tests run this file.
   ========================================================================== */
const ESGX = (function () {
  const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
  const str = (x) => String(x == null ? "" : x);
  const r2 = (n) => Math.round(num(n) * 100) / 100;
  const sum = (list, f) => (list || []).reduce((a, x) => a + num(f(x)), 0);

  /* kg CO2 equivalent per unit. Published averages, not the user's own grid:
     the screen prints these numbers and says where they come from. */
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

  /* the sums for one period across every site */
  function totals(list) {
    const out = {};
    FIELDS.forEach((k) => { out[k] = r2(sum(list, (x) => x[k])); });
    out.sites = (list || []).length;
    return out;
  }

  /* carbon: electricity, diesel, petrol and water, each with its own factor */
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

  /* intensity per person: null when no headcount was recorded, never a zero */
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

  /* change from the period before, as a percentage of that period */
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

  /* the targets the user set, each read against this period's real figure */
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

  /* what the records themselves say needs attention, each with its figure */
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

  /* the report: one period, every figure it can compute, and what it cannot */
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

  /* one line per period, so the trend is read from the records, not from memory */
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
