/* ==========================================================================
   NEXORA operations rules (module 4.9, pure functions, no page access).
   A procedure is a documented set of steps with a standard time for each one.
   A run records what actually happened: when, how many units, how many were
   defective, and how many minutes each step took. Everything on the operations
   screen is computed here from those two records, so the numbers are testable
   without a browser.
   ========================================================================== */
const OPSX = {
  /* Arabic-Indic digits and the Arabic decimal separator arrive from keyboards and
     from pasted text; a target time typed as ٥ should read as 5. */
  toNumber(v) {
    const map = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "٫": ".", "٬": "" };
    const s = String(v == null ? "" : v).replace(/[٠-٩٫٬]/g, (c) => map[c]).replace(/,/g, ".").trim();
    const n = Number(s);
    return isFinite(n) ? n : 0;
  },

  /* One step per line. "الاسم: 5" or "name, 5" or "name 5" all read the same;
     a line with no number is still a real step, with a standard time of zero. */
  parseSteps(text) {
    return String(text == null ? "" : text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const m = line.match(/^(.*?)\s*[:：,،\t]\s*([0-9٠-٩][0-9٠-٩.,٫]*)\s*$/);
      if (m && m[1].trim()) return { name: m[1].trim(), targetMin: this.toNumber(m[2]) };
      const tail = line.match(/^(.*?)\s+([0-9٠-٩][0-9٠-٩.,٫]*)\s*$/);
      if (tail && tail[1].trim()) return { name: tail[1].trim(), targetMin: this.toNumber(tail[2]) };
      return { name: line, targetMin: 0 };
    });
  },

  steps(proc) { return this.parseSteps(proc && proc.stepsText); },
  standardMinutes(proc) { return this.steps(proc).reduce((a, s) => a + s.targetMin, 0); },

  stageMinutes(run, i) {
    const arr = run && run.stageMin;
    if (!Array.isArray(arr)) return 0;
    const v = this.toNumber(arr[i]);
    return v > 0 ? v : 0;
  },
  runMinutes(run) {
    if (!run) return 0;
    if (Array.isArray(run.stageMin) && run.stageMin.length) return run.stageMin.reduce((a, v, i) => a + this.stageMinutes(run, i), 0);
    return this.toNumber(run.minutes);
  },
  quantity(run) { return Math.max(0, this.toNumber(run && run.quantity)); },
  /* Quality is checked step by step: a run can carry one check per step with the units
     found defective there, and the run's defects are those added up. A run recorded
     before checklists existed still counts the single number typed in. */
  checksOf(run) { return run && Array.isArray(run.checks) && run.checks.length ? run.checks : null; },
  failedChecks(run) { const c = this.checksOf(run); return c ? c.filter((x) => x && x.ok === false).length : 0; },
  defects(run) {
    const c = this.checksOf(run);
    if (c) return c.reduce((a, x) => a + (x && x.ok === false ? Math.max(0, this.toNumber(x.qty)) : 0), 0);
    return Math.max(0, this.toNumber(run && run.defectQty));
  },

  /* A run with no units still carries minutes, but it cannot be turned into a
     time per unit, so it is left out of every per-unit figure and named as such. */
  usableRuns(runs) { return (runs || []).filter((r) => this.quantity(r) > 0); },
  runsFor(procedureId, runs) { return (runs || []).filter((r) => r && r.procedureId === procedureId); },

  cycle(runs) {
    const use = this.usableRuns(runs);
    const units = use.reduce((a, r) => a + this.quantity(r), 0);
    const totalMin = use.reduce((a, r) => a + this.runMinutes(r), 0);
    return {
      runs: use.length, units,
      totalMin,
      avgPerRun: use.length ? totalMin / use.length : 0,
      perUnit: units ? totalMin / units : 0
    };
  },

  quality(runs) {
    const use = this.usableRuns(runs);
    const units = use.reduce((a, r) => a + this.quantity(r), 0);
    const defects = use.reduce((a, r) => a + Math.min(this.defects(r), this.quantity(r)), 0);
    return { units, defects, rate: units ? (defects / units) * 100 : 0 };
  },
  qualityBand(rate) { return rate >= 5 ? "bad" : rate >= 2 ? "watch" : "good"; },

  /* Average minutes per step per unit across the usable runs, its share of the total,
     and the one step that takes the largest share: the bottleneck. Minutes per unit,
     because the standard time is per unit too; comparing a run's total against a
     per-unit standard would read as if the process were fifty times faster. */
  stageStats(proc, runs) {
    const steps = this.steps(proc);
    const use = this.usableRuns(runs);
    const rows = steps.map((s, i) => {
      const sum = use.reduce((a, r) => a + this.stageMinutes(r, i) / this.quantity(r), 0);
      return { index: i, name: s.name, targetMin: s.targetMin, avgMin: use.length ? sum / use.length : 0 };
    });
    const total = rows.reduce((a, r) => a + r.avgMin, 0);
    let top = -1, topAvg = 0;
    rows.forEach((r, i) => { if (r.avgMin > topAvg) { topAvg = r.avgMin; top = i; } });
    rows.forEach((r, i) => { r.share = total ? (r.avgMin / total) * 100 : 0; r.bottleneck = i === top && total > 0; });
    return { rows, total, bottleneckIndex: total > 0 ? top : -1 };
  },

  /* What the procedure should cost per unit, against what it actually costs. */
  efficiency(proc, runs) {
    const std = this.standardMinutes(proc);
    const c = this.cycle(runs);
    const actualPerUnit = c.perUnit;
    const variancePct = std > 0 && actualPerUnit > 0 ? ((actualPerUnit - std) / std) * 100 : 0;
    return { standardPerUnit: std, actualPerUnit, variancePct, measurable: std > 0 && actualPerUnit > 0 };
  },

  throughput(runs) {
    const c = this.cycle(runs);
    return { perHour: c.totalMin ? c.units / (c.totalMin / 60) : 0, units: c.units, minutes: c.totalMin };
  },
  targetThroughput(proc) { const std = this.standardMinutes(proc); return std > 0 ? 60 / std : 0; },

  /* Improvements are rules with the number that fired them, never free text, so
     the screen can print the reason next to the advice. */
  suggestions(proc, runs) {
    const out = [];
    const all = this.runsFor(proc && proc.id, runs);
    const use = this.usableRuns(all);
    const steps = this.steps(proc);
    if (!steps.length) out.push({ code: "noSteps", value: 0 });
    if (!all.length) out.push({ code: "untested", value: 0 });
    else if (!use.length) out.push({ code: "noUnits", value: all.length });
    if (steps.length && this.standardMinutes(proc) === 0) out.push({ code: "noTargets", value: steps.length });
    const st = this.stageStats(proc, use);
    if (st.bottleneckIndex > -1 && st.rows[st.bottleneckIndex].share >= 40) {
      out.push({ code: "bottleneck", value: Math.round(st.rows[st.bottleneckIndex].share), stage: st.rows[st.bottleneckIndex].name });
    }
    const eff = this.efficiency(proc, use);
    if (eff.measurable && eff.variancePct >= 15) out.push({ code: "slow", value: Math.round(eff.variancePct) });
    /* far faster than the standard is a finding too: the standard is probably wrong,
       and a plan built on it would be wrong with it */
    if (eff.measurable && eff.variancePct <= -50) out.push({ code: "fast", value: Math.round(Math.abs(eff.variancePct)) });
    const q = this.quality(use);
    const band = this.qualityBand(q.rate);
    if (band === "bad") out.push({ code: "quality", value: Number(q.rate.toFixed(1)) });
    else if (band === "watch") out.push({ code: "qualityWatch", value: Number(q.rate.toFixed(1)) });
    const tp = this.throughput(use), target = this.targetThroughput(proc);
    if (target > 0 && tp.perHour > 0 && tp.perHour < target * 0.9) out.push({ code: "capacity", value: Math.round(((target - tp.perHour) / target) * 100) });
    return out;
  },

  summary(procedures, runs) {
    const procs = procedures || [];
    const c = this.cycle(runs);
    const q = this.quality(runs);
    let bottlenecks = 0;
    procs.forEach((p) => {
      const st = this.stageStats(p, this.usableRuns(this.runsFor(p.id, runs)));
      if (st.bottleneckIndex > -1 && st.rows[st.bottleneckIndex].share >= 40) bottlenecks++;
    });
    return {
      procedures: procs.length, runs: (runs || []).length, units: c.units,
      hours: c.totalMin / 60, perUnit: c.perUnit, avgPerRun: c.avgPerRun,
      defects: q.defects, defectRate: q.rate, qualityBand: this.qualityBand(q.rate),
      bottlenecks
    };
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = OPSX;
