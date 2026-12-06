/* ============================================================================
   NEXORA module 6.16 — the bridge between a written problem and the optimizer.

   The specification asks for a loop: a written problem in natural language is
   read, its data and constraints are extracted, a model is suggested, the model
   is sent to the optimization engine, and the result comes back explained, with
   the alternatives, the assumptions, and the decision turned into a plan or
   tasks inside the platform.

   Every step of that loop is real here, and the language step is honest about
   what it is. There is no model in a static build, so the reader is a
   deterministic parser over a stated grammar: labelled number lists in Arabic or
   English ("المخزون: 140, 180, 120" / "Stock: 140, 180, 120", rows separated by
   "/"). Text that does not follow the grammar is refused with the reason and
   nothing is invented from it. A model behind the API adapter would widen the
   grammar; the screen says so.

   Everything below is pure logic: no DOM, no storage, no copy. The node tests in
   tests/run.js run this file directly.
   ========================================================================== */
const AIOR = (function () {
  const ENGINE = (typeof OR !== "undefined") ? OR
    : (typeof require === "function" ? require("./or.js") : null);

  /* a blocked lane has to cost more than any real plan, and it is checked after
     the solve as well, so a blocked lane can never be reported as the answer */
  const BIG = 1e7;
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const FA = "۰۱۲۳۴۵۶۷۸۹";

  /* Arabic-Indic and Persian digits, and the Arabic decimal/thousands marks,
     read as the numbers they are. A figure typed on an Arabic keyboard is the
     same figure. */
  function latin(s) {
    return String(s == null ? "" : s)
      .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
      .replace(/\u066B/g, ".")
      .replace(/\u066C/g, ",");
  }

  /* The grammar. A segment is one line or sentence; its label decides what the
     figures in it mean. Order matters: a cost line also mentions shipping, and
     "مدة"/"days" only ever means lead time. */
  const LABELS = {
    cost: ["تكلفة", "تكاليف", "سعر", "أسعار", "شحن", "cost", "price", "freight", "rate"],
    lead: ["مدة", "مواعيد", "أيام", "زمن", "lead", "days", "transit", "duration"],
    demand: ["طلب", "طلبات", "عملاء", "عميل", "مطلوب", "احتياج", "demand", "customer", "required", "need", "orders"],
    supply: ["مخزون", "مخازن", "مخزن", "معروض", "متاح", "طاقة", "supply", "stock", "available", "capacity", "warehouse"]
  };
  const SHAPE_WORDS = ["توزيع", "شحن", "مخزن", "مخازن", "عملاء", "عميل", "تسليم", "نقل", "توريد",
    "distribution", "shipping", "warehouse", "customer", "delivery", "transport", "supply"];
  const DEADLINE_RE = /(?:خلال|في\s*مدة|بحد\s*أقصى|أقصى|within|max(?:imum)?|no\s+more\s+than)\s*(\d+(?:\.\d+)?)\s*(?:يوم|أيام|day|days)?/i;

  function has(text, list) {
    const t = String(text || "").toLowerCase();
    return list.some((w) => t.indexOf(w) > -1);
  }
  function numbers(seg) {
    const t = latin(seg).replace(/(\d),(\d{3})(?!\d)/g, "$1$2");
    const out = [];
    const re = /-?\d+(?:\.\d+)?/g;
    let m;
    while ((m = re.exec(t))) out.push(Number(m[0]));
    return out;
  }
  /* rows are separated by "/" so a matrix can be typed on one line */
  function rowsOf(seg) {
    return String(seg).split("/").map((r) => numbers(r)).filter((r) => r.length);
  }
  function segments(text) {
    return String(text || "")
      .split(/[؛;\n\r]+|\.(?=\s|$)/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const sum = (a) => a.reduce((x, y) => x + y, 0);

  /* ------------------------------- reading -------------------------------- */
  function parse(text) {
    const src = String(text || "");
    const out = { ok: false, reason: "", deadline: null, supply: null, demand: null, cost: null, lead: null, reads: [] };
    const segs = segments(src);
    const found = { supply: null, demand: null, cost: null, lead: null };

    segs.forEach((seg) => {
      const rs = rowsOf(seg);
      const flat = rs.length ? rs.reduce((a, r) => a.concat(r), []) : [];
      if (!flat.length) return;
      const kind = has(seg, LABELS.cost) ? "cost"
        : has(seg, LABELS.lead) ? "lead"
        : has(seg, LABELS.demand) ? "demand"
        : has(seg, LABELS.supply) ? "supply" : "";
      if (!kind || found[kind]) return;
      if (kind === "supply" || kind === "demand") {
        /* "3 warehouses" is a count, not a list of quantities: a list needs two figures */
        if (flat.length >= 2) found[kind] = flat;
        return;
      }
      if (rs.length >= 2 && rs.every((r) => r.length === rs[0].length)) found[kind] = rs;
      else if (rs.length === 1 && flat.length >= 4) found[kind] = flat;
      else found[kind] = rs.length ? rs : null;
    });

    const dm = DEADLINE_RE.exec(latin(src));
    out.deadline = dm ? Number(dm[1]) : null;

    if (!has(src, SHAPE_WORDS) && !(found.supply && found.demand && found.cost)) { out.reason = "no_shape"; return out; }
    if (!found.supply || !found.demand) { out.reason = "no_lists"; out.reads = readList(found); return out; }
    if (!found.cost) { out.reason = "no_cost"; out.reads = readList(found); return out; }

    let cost = found.cost;
    const n = found.supply.length, m = found.demand.length;
    if (!Array.isArray(cost[0])) {
      if (cost.length !== n * m) { out.reason = "dimension_mismatch"; out.reads = readList(found); return out; }
      const grid = [];
      for (let i = 0; i < n; i++) grid.push(cost.slice(i * m, (i + 1) * m));
      cost = grid;
    }
    if (cost.length !== n || cost.some((r) => r.length !== m)) { out.reason = "dimension_mismatch"; out.reads = readList(found); return out; }

    let lead = found.lead;
    if (lead && (!Array.isArray(lead[0]) || lead.length !== n || lead.some((r) => r.length !== m))) lead = null;

    out.ok = true;
    out.supply = found.supply;
    out.demand = found.demand;
    out.cost = cost;
    out.lead = lead;
    out.reads = readList(found);
    return out;
  }
  function readList(found) {
    const out = [];
    ["supply", "demand", "cost", "lead"].forEach((k) => { if (found[k]) out.push({ key: k, values: found[k] }); });
    return out;
  }

  /* -------------------------------- solving ------------------------------- */
  /* The model is a transportation program: minimize total cost subject to each
     source shipping no more than its stock, each destination receiving exactly
     its demand, and - when a deadline is stated - no lane whose lead time is
     longer than that deadline. */
  function solve(p) {
    if (!p || !p.ok) return { status: "unread", reason: (p && p.reason) || "no_shape" };
    const n = p.supply.length, m = p.demand.length;
    const S = sum(p.supply), D = sum(p.demand);
    if (S + 1e-9 < D) return { status: "infeasible", reason: "demand_over_supply", supply: S, demand: D };

    const cost = p.cost.map((r) => r.slice());
    const pruned = [];
    if (p.deadline != null && p.lead) {
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
        const lead = (p.lead[i] || [])[j];
        if (typeof lead === "number" && lead > p.deadline) { cost[i][j] = BIG; pruned.push([i, j]); }
      }
      const blocked = [];
      for (let j = 0; j < m; j++) if (pruned.filter((a) => a[1] === j).length === n) blocked.push(j);
      if (blocked.length) return { status: "infeasible", reason: "deadline_blocks_destination", blocked, deadline: p.deadline };
    }
    if (!ENGINE || typeof ENGINE.transport !== "function") return { status: "no_engine" };

    const r = ENGINE.transport(p.supply, p.demand, cost);
    if (r.status !== "optimal") return { status: r.status, supply: S, demand: D };
    for (const arc of pruned) {
      if (r.alloc[arc[0]][arc[1]] > 1e-9) return { status: "infeasible", reason: "deadline_blocks_flow", blocked: [arc], deadline: p.deadline };
    }

    const lanes = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      if (r.alloc[i][j] > 1e-9) lanes.push({ i: i, j: j, qty: r.alloc[i][j], cost: r.alloc[i][j] * p.cost[i][j] });
    }

    /* the alternative the result is measured against: serve each destination
       from the first source that still has stock, which is what a plan built by
       hand usually looks like. Both figures are computed, neither is assumed. */
    const left = p.supply.slice();
    let baseline = 0;
    for (let j = 0; j < m && baseline != null; j++) {
      let need = p.demand[j];
      for (let i = 0; i < n && need > 1e-9; i++) {
        if (p.deadline != null && p.lead && typeof (p.lead[i] || [])[j] === "number" && p.lead[i][j] > p.deadline) continue;
        const take = Math.min(left[i], need);
        if (take > 1e-9) { baseline += take * p.cost[i][j]; left[i] -= take; need -= take; }
      }
      if (need > 1e-9) baseline = null;
    }

    const binding = [];
    p.supply.forEach((cap, i) => {
      const used = lanes.filter((l) => l.i === i).reduce((a, l) => a + l.qty, 0);
      if (Math.abs(used - cap) < 1e-6) binding.push({ code: "source_exhausted", i: i, amount: cap });
      else if (used < cap - 1e-6) binding.push({ code: "source_leftover", i: i, amount: cap - used });
    });
    p.demand.forEach((need, j) => {
      const got = lanes.filter((l) => l.j === j).reduce((a, l) => a + l.qty, 0);
      if (Math.abs(got - need) < 1e-6) binding.push({ code: "demand_met", j: j, amount: need });
    });
    if (pruned.length) binding.push({ code: "arcs_cut", count: pruned.length, deadline: p.deadline });

    return {
      status: "optimal", cost: r.cost, lanes: lanes, baseline: baseline,
      savings: baseline == null ? null : baseline - r.cost,
      binding: binding, pruned: pruned.length, supply: S, demand: D, deadline: p.deadline
    };
  }

  /* The plan the decision turns into. Pure descriptors: the screen writes the
     copy and the storage layer writes the records. */
  function plan(p, s) {
    if (!p || !p.ok || !s || s.status !== "optimal") return null;
    const lanes = s.lanes.map((l) => ({ from: l.i + 1, to: l.j + 1, qty: l.qty, cost: l.cost }));
    return {
      lanes: lanes, total: s.cost,
      days: s.deadline == null ? null : s.deadline,
      project: { budget: s.cost, start: null, status: "planning" }
    };
  }

  return { parse: parse, solve: solve, plan: plan, labels: LABELS, latin: latin, BIG: BIG };
})();
if (typeof module !== "undefined") module.exports = AIOR;
