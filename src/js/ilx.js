/* ==========================================================================
   NEXORA innovation rules (module 9.12). Ideas, their scoring, the initiatives
   they turn into, the experiments that test them, and what the result says.

   Pure functions, no DOM: the innovation screen passes the records in, node runs
   the same rules in the tests. The score is the user's own weights applied to
   the user's own ratings; nothing here invents a rating, and an idea with a
   missing rating is named as unscored instead of being scored as zero.
   ========================================================================== */
const ILX = (function () {
  "use strict";
  const DAY = 86400000;
  const STAGES = ["captured", "approved", "experiment", "converted", "rejected"];
  /* effort and risk count the other way round: a high effort is a weaker idea */
  const CRITERIA = [
    { key: "impact", weight: 3, invert: false },
    { key: "effort", weight: 2, invert: true },
    { key: "fit", weight: 2, invert: false },
    { key: "speed", weight: 1, invert: false }
  ];

  function num(v, d) { const n = Number(v); return isFinite(n) ? n : d; }
  function txt(v) { return String(v == null ? "" : v).trim(); }
  function dayMs(iso) { const t = Date.parse(txt(iso)); return isFinite(t) ? t : null; }
  function daysTo(iso, now) {
    const t = dayMs(iso);
    if (t === null) return null;
    const t0 = now === undefined ? Date.now() : now;
    return Math.round((t - t0) / DAY);
  }
  function rating(v) { const n = num(v, null); return n !== null && n >= 1 && n <= 5 ? n : null; }

  /* the score is a weighted average of the ratings on the user's own weights,
     scaled to 0..100. A rating outside 1..5 or a missing one leaves the idea
     unscored and says which rating is missing. */
  function score(idea, weights) {
    const w = Array.isArray(weights) && weights.length ? weights : CRITERIA;
    const i = idea || {};
    const missing = [];
    let sum = 0, total = 0;
    w.forEach(function (c) {
      const weight = num(c.weight, 1);
      const r = rating(i[c.key]);
      if (r === null) { missing.push(c.key); return; }
      const value = c.invert ? 6 - r : r;
      sum += value * weight;
      total += weight;
    });
    return {
      score: missing.length || !total ? null : Math.round((sum / (total * 5)) * 100),
      missing: missing,
      rated: missing.length === 0
    };
  }

  /* ideas ordered by score, and the unscored ones kept visible at the end
     rather than dropped or treated as zero */
  function rank(ideas, weights) {
    const out = (Array.isArray(ideas) ? ideas : []).map(function (i) {
      const s = score(i, weights);
      return { id: i.id, title: txt(i.title), stage: stage(i), score: s.score, missing: s.missing, owner: txt(i.owner) };
    });
    out.sort(function (a, b) {
      if ((a.score === null) !== (b.score === null)) return a.score === null ? 1 : -1;
      if (a.score !== b.score) return b.score - a.score;
      return a.title.localeCompare(b.title);
    });
    return out;
  }

  function stage(idea) {
    const st = txt(idea && idea.stage).toLowerCase();
    return STAGES.indexOf(st) === -1 ? "captured" : st;
  }

  /* an experiment has a window and a metric; its state is about the window, its
     verdict is about the numbers */
  function experimentState(ex, now) {
    const e = ex || {};
    const left = daysTo(e.end, now);
    const decided = !!txt(e.verdict) || e.verdict === "flat";
    const state = decided ? "decided" : (left !== null && left < 0 ? "overdue" : "running");
    return { state: state, daysLeft: left, decided: decided };
  }

  /* what the experiment actually says: the change in the metric it was run on,
     as a value and as a share of where it started. No metric, no verdict. */
  function verdict(ex) {
    const e = ex || {};
    const before = num(e.before, null);
    const after = num(e.after, null);
    if (before === null || after === null || before === 0) return { delta: null, pct: null, verdict: "" };
    const delta = after - before;
    const pct = Math.round((delta / Math.abs(before)) * 100);
    const lowerIsBetter = !!e.lowerIsBetter;
    let v = "flat";
    if (delta !== 0) v = (lowerIsBetter ? delta < 0 : delta > 0) ? "worked" : "failed";
    return { delta: delta, pct: pct, verdict: v };
  }

  /* the pipeline as it stands, counted from the ideas themselves */
  function pipeline(ideas, experiments, weights) {
    const list = Array.isArray(ideas) ? ideas : [];
    const exps = Array.isArray(experiments) ? experiments : [];
    const counts = { captured: 0, approved: 0, experiment: 0, converted: 0, rejected: 0 };
    let scored = 0, total = 0;
    list.forEach(function (i) {
      counts[stage(i)] = (counts[stage(i)] || 0) + 1;
      const s = score(i, weights);
      if (s.score !== null) { scored++; total += s.score; }
    });
    const decided = exps.filter(function (e) { return !!verdict(e).verdict; });
    const worked = decided.filter(function (e) { return verdict(e).verdict === "worked"; });
    return {
      total: list.length, counts: counts, scored: scored,
      avgScore: scored ? Math.round(total / scored) : null,
      experiments: exps.length, decided: decided.length, worked: worked.length,
      successRate: decided.length ? Math.round((worked.length / decided.length) * 100) : null
    };
  }

  /* the record's own gaps, named before a decision is taken on it */
  function gaps(ideas, experiments) {
    const out = [];
    (Array.isArray(ideas) ? ideas : []).forEach(function (i) {
      const title = txt(i && i.title) || txt(i && i.id);
      if (!txt(i && i.owner)) out.push({ kind: "idea-owner", id: i && i.id, title: title });
      if (txt(i && i.expected) === "") out.push({ kind: "idea-impact", id: i && i.id, title: title });
      if (stage(i) === "approved" && score(i).score === null) out.push({ kind: "approved-unscored", id: i && i.id, title: title });
    });
    (Array.isArray(experiments) ? experiments : []).forEach(function (e) {
      const title = txt(e && e.title) || txt(e && e.id);
      if (txt(e && e.metric) === "") out.push({ kind: "experiment-metric", id: e && e.id, title: title });
      if (e && e.before === undefined && e.after === undefined && experimentState(e, Date.now()).decided) out.push({ kind: "experiment-numbers", id: e && e.id, title: title });
    });
    return out;
  }

  /* one ordered line per thing that needs a decision now */
  function attention(ideas, experiments, now) {
    const out = [];
    (Array.isArray(experiments) ? experiments : []).forEach(function (e) {
      const st = experimentState(e, now);
      if (st.state === "overdue") out.push({ id: e.id, kind: "experiment-overdue", weight: 3, daysLeft: st.daysLeft, title: txt(e.title) });
    });
    (Array.isArray(ideas) ? ideas : []).forEach(function (i) {
      const st = stage(i);
      if (st === "captured") {
        const left = daysTo(i.createdAt, now);
        if (left !== null && left <= -30) out.push({ id: i.id, kind: "idea-waiting", weight: 2, daysLeft: left, title: txt(i.title) });
      }
      if (st === "experiment") {
        const has = (Array.isArray(experiments) ? experiments : []).some(function (e) { return txt(e.ideaId) === txt(i.id); });
        if (!has) out.push({ id: i.id, kind: "idea-no-experiment", weight: 2, daysLeft: null, title: txt(i.title) });
      }
    });
    out.sort(function (a, b) {
      if (b.weight !== a.weight) return b.weight - a.weight;
      return (a.daysLeft === null ? 1e9 : a.daysLeft) - (b.daysLeft === null ? 1e9 : b.daysLeft);
    });
    return out;
  }

  /* an approved idea becomes a project record the projects screen already knows:
     the same title, the idea as the description, and the priority the score
     earns it. Nothing is invented that the idea does not carry. */
  function toProject(idea, weights) {
    const i = idea || {};
    const s = score(i, weights);
    const priority = s.score === null ? "medium" : (s.score >= 70 ? "high" : (s.score >= 40 ? "medium" : "low"));
    return {
      title: txt(i.title),
      description: txt(i.expected) || txt(i.description) || "",
      owner: txt(i.owner),
      priority: priority,
      sourceIdeaId: txt(i.id),
      score: s.score
    };
  }

  return {
    DAY: DAY, STAGES: STAGES, CRITERIA: CRITERIA, score: score, rank: rank, stage: stage,
    experimentState: experimentState, verdict: verdict, pipeline: pipeline, gaps: gaps,
    attention: attention, toProject: toProject
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = ILX;
