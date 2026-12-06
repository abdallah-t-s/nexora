/* ==========================================================================
   NEXORA strategy rules (module 9.6, pure functions, no page access).

   A plan has a vision, objectives with a weight, KPIs with a baseline and a
   target, and initiatives with an owner, a budget and what has been spent.
   Everything on the strategy screen is computed from those four records, so the
   progress, the gap and the review can be tested without a browser.

   A KPI moving "down" is a real case (defects, cost per unit, churn), so the
   direction is part of the record and not an assumption.
   ========================================================================== */
const STRATX = {
  num(v) {
    const map = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "٫": ".", "٬": "" };
    const s = String(v == null ? "" : v).replace(/[٠-٩٫٬]/g, (c) => map[c]).replace(/,/g, ".").trim();
    const n = Number(s);
    return isFinite(n) ? n : 0;
  },
  clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; },

  /* How far a KPI has moved from its baseline towards its target, 0..1.
     Returns null when the numbers cannot carry a percentage: no baseline, no
     target, or a baseline equal to the target (nothing to move towards). */
  kpiProgress(kpi, value) {
    if (!kpi) return null;
    const typed = value === undefined ? kpi.current : value;
    const base = this.num(kpi.baseline), target = this.num(kpi.target), cur = this.num(typed);
    if (typed === "" || typed == null) return null;
    const span = target - base;
    if (!span) return null;
    const raw = (cur - base) / span;
    return this.clamp01(raw);
  },

  /* What the KPI should have reached by now if it moved at an even pace through
     the plan window. Without a dated window there is no expectation, so the
     status is only achieved / not started / on the way. */
  timeProgress(start, end, today) {
    if (!start || !end || !today) return null;
    const s = Date.parse(start), e = Date.parse(end), t = Date.parse(today);
    if (!isFinite(s) || !isFinite(e) || !isFinite(t) || e <= s) return null;
    if (t <= s) return 0;
    if (t >= e) return 1;
    return (t - s) / (e - s);
  },

  kpiStatus(kpi, tp, value) {
    const p = this.kpiProgress(kpi, value);
    if (p === null) return "nodata";
    if (p >= 1) return "achieved";
    if (p <= 0) return "notstarted";
    if (tp === null) return "onway";
    /* ten points of slack before a KPI counts as behind */
    return p + 0.1 >= tp ? "ontrack" : "behind";
  },

  /* An objective's progress is the average of its KPIs, weighted by each KPI's
     weight when it has one. An objective with no measurable KPI reports null
     rather than a flattering zero. */
  objectiveProgress(objId, kpis) {
    const mine = (kpis || []).filter((k) => k && k.objectiveId === objId);
    const measured = mine.filter((k) => this.kpiProgress(k) !== null);
    if (!measured.length) return { progress: null, measured: 0, total: mine.length };
    let sum = 0, wsum = 0;
    measured.forEach((k) => { const w = this.num(k.weight) > 0 ? this.num(k.weight) : 1; sum += this.kpiProgress(k) * w; wsum += w; });
    return { progress: sum / wsum, measured: measured.length, total: mine.length };
  },

  /* The plan's progress weights each objective by its own weight, and leaves out
     the objectives that have nothing measurable instead of counting them as zero. */
  planProgress(objectives, kpis) {
    let sum = 0, wsum = 0, measured = 0;
    (objectives || []).forEach((o) => {
      const p = this.objectiveProgress(o.id, kpis).progress;
      if (p === null) return;
      const w = this.num(o.weight) > 0 ? this.num(o.weight) : 1;
      sum += p * w; wsum += w; measured++;
    });
    return { progress: wsum ? sum / wsum : null, measured, objectives: (objectives || []).length };
  },

  /* What is left to the target, in the KPI's own unit and as a share of the
     distance the plan set out to cover. */
  gap(kpi, value) {
    const typed = value === undefined ? kpi.current : value;
    const target = this.num(kpi.target), cur = this.num(typed), base = this.num(kpi.baseline);
    const down = kpi.direction === "down";
    const remaining = down ? cur - target : target - cur;
    const span = down ? base - target : target - base;
    return { remaining, span, share: span > 0 ? Math.max(0, remaining) / span : null };
  },


  /* ------------------------- live KPI sources ------------------------------
     A KPI can take its current value from the records the platform already
     holds instead of a number typed by hand. The window is the plan window; a
     snapshot source (what is owed now, how many customers, what the stock is
     worth) is a reading of today and says so on screen. */
  SOURCES: ["revenue", "invoiced", "expenses", "net", "receivable", "customers", "pipeline", "tasks_done", "stock_value"],
  SNAPSHOT: { receivable: true, customers: true, stock_value: true },
  inWindow(dateISO, start, end) {
    const d = String(dateISO || "").slice(0, 10);
    if (!d) return false;
    if (start && d < String(start).slice(0, 10)) return false;
    if (end && d > String(end).slice(0, 10)) return false;
    return true;
  },
  liveValue(key, ctx) {
    const c = ctx || {};
    const inv = c.invoices || [], exp = c.expenses || [], leads = c.leads || [], tasks = c.tasks || [], stock = c.inventory || [];
    const inW = (x) => this.inWindow(x, c.start, c.end);
    const sum = (arr, f) => arr.reduce((a, b) => a + this.num(f(b)), 0);
    switch (key) {
      case "revenue": return sum(inv.filter((i) => i.status === "paid" && inW(i.issue)), (i) => i.amount);
      case "invoiced": return sum(inv.filter((i) => inW(i.issue)), (i) => i.amount);
      case "expenses": return sum(exp.filter((e) => inW(e.date)), (e) => e.amount);
      case "net": return this.liveValue("revenue", c) - this.liveValue("expenses", c);
      case "receivable": return sum(inv.filter((i) => i.status === "sent" || i.status === "overdue"), (i) => i.amount);
      case "customers": return (c.customers || []).length;
      case "pipeline": return sum(leads.filter((l) => l.stage !== "won" && l.stage !== "lost"), (l) => this.num(l.value) * (this.num(l.probability) / 100));
      case "tasks_done": return tasks.filter((t) => t.status === "done" && inW(t.due)).length;
      case "stock_value": return sum(stock, (s) => this.num(s.qty) * this.num(s.cost));
      default: return null;
    }
  },
  /* A KPI's current value: computed from its source when it has one, otherwise
     the typed number. A source with nothing to read returns null rather than a
     flattering zero, and the screen prints a dash. */
  kpiValue(kpi, ctx) {
    if (!kpi) return { value: null, live: false, source: null };
    const key = kpi.source && kpi.source !== "manual" ? kpi.source : null;
    if (key) return { value: this.liveValue(key, ctx), live: true, source: key };
    if (kpi.current === "" || kpi.current == null) return { value: null, live: false, source: null };
    return { value: this.num(kpi.current), live: false, source: null };
  },
  /* A map of kpi id to its current value, so every table and the review read the
     same number instead of each one deciding for itself. */
  values(kpis, ctx) {
    const out = {};
    (kpis || []).forEach((k) => { const v = this.kpiValue(k, ctx); if (v.value !== null) out[k.id] = v.value; });
    return out;
  },
  /* Annual plans: a budget for the year, and a focus. What the year actually
     carries is computed from the initiatives that end in it, so the row is not
     typed twice. */
  annualRows(annuals, initiatives) {
    return (annuals || []).map((a) => {
      const year = String(a.year || "").slice(0, 4);
      const mine = (initiatives || []).filter((i) => String(i.end || "").slice(0, 4) === year);
      const planned = mine.reduce((s, i) => s + this.num(i.budget), 0);
      const spent = mine.reduce((s, i) => s + this.num(i.spent), 0);
      return { year, budget: this.num(a.budget), focus: a.focus || "", initiatives: mine.length, planned, spent,
        over: this.num(a.budget) > 0 && planned > this.num(a.budget), left: this.num(a.budget) - planned };
    }).sort((x, y) => String(x.year).localeCompare(String(y.year)));
  },
  /* The target a KPI carries for one year, and how far the current value is
     from it. A KPI with no target for that year is left out, not counted as met. */
  annualGaps(kpis, year, ctx) {
    const y = String(year || "").slice(0, 4);
    return (kpis || []).map((k) => {
      const raw = k.annual && k.annual[y] !== undefined ? k.annual[y] : "";
      if (raw === "" || raw === null) return null;
      const target = this.num(raw), cur = this.kpiValue(k, ctx);
      const down = k.direction === "down";
      const gap = cur.value === null ? null : (down ? cur.value - target : target - cur.value);
      return { kpi: k, year: y, target, current: cur.value, gap, met: gap === null ? null : gap <= 0 };
    }).filter(Boolean);
  },

  budget(initiatives) {
    const list = initiatives || [];
    const planned = list.reduce((a, i) => a + this.num(i.budget), 0);
    const spent = list.reduce((a, i) => a + this.num(i.spent), 0);
    return { planned, spent, share: planned ? spent / planned : 0, over: list.filter((i) => this.num(i.spent) > this.num(i.budget) && this.num(i.budget) > 0).length };
  },

  initiativeProgress(init) {
    const p = this.num(init && init.progress);
    return p < 0 ? 0 : p > 100 ? 100 : p;
  },

  /* The review is a set of computed findings, each carrying the number that
     raised it, so the screen can print the reason and not only the verdict. */
  review(objectives, kpis, initiatives, start, end, today, values) {
    const tp = this.timeProgress(start, end, today);
    const val = (k) => (values && values[k.id] !== undefined ? values[k.id] : undefined);
    const counts = { achieved: 0, ontrack: 0, behind: 0, notstarted: 0, onway: 0, nodata: 0 };
    (kpis || []).forEach((k) => { counts[this.kpiStatus(k, tp, val(k))]++; });
    const budget = this.budget(initiatives);
    const findings = [];
    if (counts.behind) findings.push({ code: "behind", value: counts.behind });
    if (counts.nodata) findings.push({ code: "nodata", value: counts.nodata });
    if (counts.achieved) findings.push({ code: "achieved", value: counts.achieved });
    if (budget.over) findings.push({ code: "overBudget", value: budget.over });
    const late = (initiatives || []).filter((i) => i && i.end && today && Date.parse(i.end) < Date.parse(today) && this.initiativeProgress(i) < 100);
    if (late.length) findings.push({ code: "late", value: late.length });
    const orphan = (initiatives || []).filter((i) => i && !(objectives || []).some((o) => o.id === i.objectiveId));
    if (orphan.length) findings.push({ code: "orphan", value: orphan.length });
    const noKpi = (objectives || []).filter((o) => !(kpis || []).some((k) => k.objectiveId === o.id));
    if (noKpi.length) findings.push({ code: "noKpi", value: noKpi.length });
    if (tp !== null && tp >= 1) findings.push({ code: "windowEnded", value: Math.round(tp * 100) });
    return { counts, budget, findings, timeProgress: tp };
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = STRATX;
