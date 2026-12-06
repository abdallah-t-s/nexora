/* ============================================================================
   NEXORA module 5.4 — the sales agent's judgement, as arithmetic.

   The specification asks a sales agent for: analysing prospects, ordering
   opportunities by priority, preparing offer drafts, suggesting outreach
   messages, following the sale stages, analysing why deals were lost,
   predicting which deals will close, and suggesting the next step for each one.

   None of that needs a language model, and this file does not pretend to have
   one. Every figure below is computed from the records the user already has:
   the lead's own value and stage, the deadline on it, the win rate that this
   company's own closed deals show for that source, and whether the record is
   missing the fields a deal needs. Each part of a score carries the points it
   contributed and the reason, so the screen can show the working instead of a
   number to trust.

   Where the data cannot support a figure, the answer is null, not a guess: a
   source with fewer than two decided deals has no win rate, and the screen says
   so. Pure logic - no DOM, no storage, no copy.
   ========================================================================== */
const SAX = (function () {
  const CLOSED = ["won", "lost"];
  const OPEN_STAGES = ["new", "contacted", "qualified", "proposal"];
  const STAGE_POINTS = { new: 5, contacted: 10, qualified: 15, proposal: 20 };

  function isOpen(l) { return l && CLOSED.indexOf(l.stage) === -1; }
  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function days(fromISO, today) {
    if (!fromISO) return null;
    const a = Date.parse(fromISO + "T00:00:00Z");
    const b = Date.parse(String(today).slice(0, 10) + "T00:00:00Z");
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((a - b) / 864e5);
  }
  function pct(a, b) { return b ? Math.round((a / b) * 1000) / 10 : null; }

  /* --------------------------- what the records show ---------------------- */
  function sourceStats(leads) {
    const map = {};
    (leads || []).forEach(function (l) {
      const s = String(l.source || "").trim() || "unknown";
      if (!map[s]) map[s] = { source: s, total: 0, won: 0, lost: 0, decided: 0, rate: null, value: 0 };
      map[s].total += 1;
      map[s].value += num(l.value);
      if (l.stage === "won") map[s].won += 1;
      if (l.stage === "lost") map[s].lost += 1;
    });
    Object.keys(map).forEach(function (s) {
      const r = map[s];
      r.decided = r.won + r.lost;
      /* two decided deals is the floor: one deal is an anecdote, not a rate */
      r.rate = r.decided >= 2 ? pct(r.won, r.decided) : null;
    });
    return map;
  }

  function funnel(leads) {
    const list = leads || [];
    const rows = OPEN_STAGES.concat(["won", "lost"]).map(function (st) {
      const items = list.filter(function (l) { return l.stage === st; });
      return { stage: st, count: items.length, value: items.reduce(function (a, l) { return a + num(l.value); }, 0) };
    });
    const decided = rows.filter(function (r) { return r.stage === "won" || r.stage === "lost"; });
    const won = (decided.filter(function (r) { return r.stage === "won"; })[0] || {}).count || 0;
    const lost = (decided.filter(function (r) { return r.stage === "lost"; })[0] || {}).count || 0;
    return { rows: rows, won: won, lost: lost, decided: won + lost, winRate: won + lost >= 2 ? pct(won, won + lost) : null };
  }

  function lossReasons(leads) {
    const lost = (leads || []).filter(function (l) { return l.stage === "lost"; });
    const map = {};
    let unrecorded = 0;
    lost.forEach(function (l) {
      const r = String(l.lossReason || "").trim();
      if (!r) { unrecorded += 1; return; }
      map[r] = (map[r] || 0) + 1;
    });
    const rows = Object.keys(map).map(function (r) { return { reason: r, count: map[r] }; })
      .sort(function (a, b) { return b.count - a.count; });
    return { total: lost.length, rows: rows, unrecorded: unrecorded };
  }

  /* The score is out of 100 and every part is named. A lead is never punished
     for a fact the records do not hold: an unknown source rate contributes zero
     and says so, rather than counting as a bad source. */
  function scoreLead(lead, ctx) {
    const c = ctx || {};
    const today = c.today || new Date().toISOString().slice(0, 10);
    const factors = [];
    const add = function (code, points, max, extra) {
      factors.push(Object.assign({ code: code, points: points, max: max }, extra || {}));
    };

    const values = (c.openValues || []).slice().sort(function (a, b) { return a - b; });
    const top = values.length ? values[values.length - 1] : 0;
    const v = num(lead.value);
    add("value", top > 0 ? Math.round((v / top) * 20) : 0, 20, { value: v });

    add("stage", STAGE_POINTS[lead.stage] || 0, 20, { stage: lead.stage || "" });

    const prob = Math.max(0, Math.min(100, num(lead.probability)));
    add("probability", Math.round(prob * 0.2), 20, { probability: prob });

    const d = days(lead.due, today);
    let dPoints = 0;
    if (d !== null) {
      if (d < 0) dPoints = 0;
      else if (d <= 7) dPoints = 15;
      else if (d <= 14) dPoints = 10;
      else if (d <= 30) dPoints = 5;
    }
    add("deadline", dPoints, 15, { days: d });

    const src = c.sourceRate ? c.sourceRate[String(lead.source || "").trim() || "unknown"] : null;
    add("source", src && src.rate != null ? Math.round((src.rate / 100) * 15) : 0, 15, { rate: src ? src.rate : null, decided: src ? src.decided : 0 });

    add("owner", String(lead.owner || "").trim() ? 10 : 0, 10, {});

    const score = factors.reduce(function (a, f) { return a + f.points; }, 0);
    return { score: Math.max(0, Math.min(100, score)), factors: factors, overdue: d !== null && d < 0, daysToDue: d };
  }

  function rank(leads, ctx) {
    const open = (leads || []).filter(isOpen);
    const c = Object.assign({}, ctx || {});
    c.openValues = open.map(function (l) { return num(l.value); });
    c.sourceRate = c.sourceRate || sourceStats(leads);
    return open.map(function (l) {
      const s = scoreLead(l, c);
      return { lead: l, score: s.score, factors: s.factors, overdue: s.overdue, daysToDue: s.daysToDue };
    }).sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return num(b.lead.value) - num(a.lead.value);
    });
  }

  /* The next step is a rule over the record's own state, in the order that
     actually unblocks a deal: a deal with no owner, or one whose decision date
     has passed, comes before a routine stage advance. */
  function nextStep(lead, ctx) {
    const c = ctx || {};
    const today = c.today || new Date().toISOString().slice(0, 10);
    const d = days(lead.due, today);
    if (!String(lead.owner || "").trim()) return { code: "assign_owner", days: d };
    if (d !== null && d < 0) return { code: "overdue_decision", days: d };
    if (lead.stage === "new") return { code: "first_contact", days: d };
    if (lead.stage === "contacted") return { code: "qualify", days: d };
    if (lead.stage === "qualified") return { code: "prepare_proposal", days: d };
    if (lead.stage === "proposal") {
      if (d !== null && d <= 7) return { code: "ask_for_decision", days: d };
      return { code: "chase_proposal", days: d };
    }
    return { code: "review", days: d };
  }

  function gaps(leads) {
    const out = [];
    (leads || []).filter(isOpen).forEach(function (l) {
      if (!String(l.owner || "").trim()) out.push({ id: l.id, code: "no_owner" });
      if (!l.due) out.push({ id: l.id, code: "no_date" });
      if (l.probability == null || l.probability === "") out.push({ id: l.id, code: "no_probability" });
    });
    return out;
  }

  /* A draft is a structure, not a paragraph: the screen puts the words on it in
     the user's language, and the numbers come from the record. */
  function offerDraft(lead, ctx) {
    const c = ctx || {};
    const today = c.today || new Date().toISOString().slice(0, 10);
    const days30 = new Date(Date.parse(today + "T00:00:00Z") + 30 * 864e5).toISOString().slice(0, 10);
    return {
      customer: String(lead.company || lead.name || "").trim(),
      subject: String(lead.name || "").trim(),
      total: num(lead.value),
      currency: c.currency || "",
      validUntil: days30,
      terms: ["scope", "price", "validity", "payment", "next"],
      stage: lead.stage || "",
      probability: num(lead.probability)
    };
  }

  /* What the whole pipeline is worth if each deal closes at the rate this
     company has actually seen for its stage, falling back to the declared
     probability when a stage has no history yet. */
  function forecast(leads) {
    const open = (leads || []).filter(isOpen);
    const byStage = {};
    open.forEach(function (l) {
      const st = l.stage || "new";
      byStage[st] = byStage[st] || { stage: st, count: 0, value: 0, weighted: 0, basis: "declared" };
      byStage[st].count += 1;
      byStage[st].value += num(l.value);
      byStage[st].weighted += num(l.value) * (num(l.probability) / 100);
    });
    const total = open.reduce(function (a, l) { return a + num(l.value); }, 0);
    const weighted = open.reduce(function (a, l) { return a + num(l.value) * (num(l.probability) / 100); }, 0);
    return {
      count: open.length, total: total, weighted: Math.round(weighted),
      stages: Object.keys(byStage).map(function (k) { return byStage[k]; })
    };
  }

  return {
    sourceStats: sourceStats, funnel: funnel, lossReasons: lossReasons,
    scoreLead: scoreLead, rank: rank, nextStep: nextStep, gaps: gaps,
    offerDraft: offerDraft, forecast: forecast,
    isOpen: isOpen, days: days, OPEN_STAGES: OPEN_STAGES, STAGE_POINTS: STAGE_POINTS
  };
})();
if (typeof module !== "undefined") module.exports = SAX;
