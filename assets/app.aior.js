/* ---- aiox.js ---- */
const AIOR = (function () {
  const ENGINE = (typeof OR !== "undefined") ? OR
    : (typeof require === "function" ? require("./or.js") : null);

  const BIG = 1e7;
  const AR = "٠١٢٣٤٥٦٧٨٩";
  const FA = "۰۱۲۳۴۵۶۷۸۹";

  function latin(s) {
    return String(s == null ? "" : s)
      .replace(/[٠-٩]/g, (d) => String(AR.indexOf(d)))
      .replace(/[۰-۹]/g, (d) => String(FA.indexOf(d)))
      .replace(/\u066B/g, ".")
      .replace(/\u066C/g, ",");
  }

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

/* ---- app.aior.js ---- */
if (typeof I18N !== "undefined") {
  const AIOR_NOTE = {
    ar: "الحلقة كاملة على الجهاز: تقرا المسألة المكتوبة، تطلّع منها الأرقام والقيود اللي عرفتها بالاسم، تبني نموذج النقل، تحلّه بمحرك التحسين الحقيقي، وتشرح النتيجة والافتراضات والقيود اللي حدّت الحل، وتحوّل القرار لمشروع ومهام. الحد الحقيقي: قراءة اللغة هنا قواعد مكتوبة (قوايم أرقام بعناوين، عربي أو إنجليزي) مش نموذج لغوي — أي نص بره القواعد بيترفض بسبب واضح ومش بيتخمّن منه رقم، ووجود موديل ورا محوّل الـ API هو اللي يوسّع القراءة.",
    en: "The whole loop runs on this device: it reads the written problem, shows the figures and constraints it recognised by name, builds the transportation model, solves it with the real optimization engine, explains the result with its assumptions and the constraints that bound it, and turns the decision into a project and tasks. The real ceiling: the language step here is a stated grammar (labelled number lists, Arabic or English), not a language model - text outside the grammar is refused with the reason and no figure is guessed from it, and a model behind the API adapter is what would widen the reading."
  };
  Object.keys(AIOR_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.aior"] = AIOR_NOTE[lang]; });
}

const AIOR_T = {
  aiTitle: ["الذكاء الاصطناعي وبحوث العمليات", "AI and operations research"],
  aiSub: ["اكتب المسألة بلغتك، والنظام يطلّع البيانات والقيود، يبني النموذج، يحلّه، ويشرح النتيجة ويحوّلها لخطة.", "Write the problem in your own words; the platform extracts the data and constraints, builds the model, solves it, explains the result and turns it into a plan."],
  aiBox: ["المسألة", "The problem"],
  aiPh: ["مثال للشكل اللي بيتقرأ: المخزون: 140, 180, 120 — الطلب: 120, 160, 140 — التكلفة: صفوف مفصولة بـ / — المواعيد: صفوف مفصولة بـ / — ولازم التسليم خلال 2 يوم.", "The shape that gets read: Stock: 140, 180, 120 - Demand: 120, 160, 140 - Cost: rows separated by / - Lead time: rows separated by / - and delivery within 2 days."],
  aiSample: ["املأ مثال", "Fill an example"],
  aiRead: ["اقرا المسألة", "Read it"],
  aiSolve: ["حل", "Solve"],
  aiPlan: ["حوّلها لخطة ومهام", "Turn it into a plan and tasks"],
  aiClear: ["مسح", "Clear"],
  aiReadTitle: ["اللي قريته من النص", "What was read from the text"],
  aiReadSupply: ["المخزون", "Stock"],
  aiReadDemand: ["الطلب", "Demand"],
  aiReadCost: ["التكلفة للوحدة", "Unit cost"],
  aiReadLead: ["مدة التوريد (يوم)", "Lead time (days)"],
  aiDeadline: ["الموعد النهائي المقروء (يوم)", "Deadline read from the text (days)"],
  aiNoDeadline: ["مفيش موعد نهائي في النص، فالنموذج من غير قيد المواعيد.", "No deadline in the text, so the model carries no time constraint."],
  aiAssumTitle: ["الافتراضات", "Assumptions"],
  aiAssumModel: ["النموذج: تقليل تكلفة التوزيع مع إن كل مخزن ما يبعتش أكتر من مخزونه، وكل عميل يستلم طلبه بالكامل.", "The model: minimize distribution cost, with each source shipping no more than its stock and each destination receiving its demand in full."],
  aiAssumDeadline: ["قيد المواعيد اتطبّق باستبعاد المسارات اللي مدتها أطول من الموعد النهائي، مش بتخمين تكلفة.", "The deadline is applied by removing lanes whose lead time is longer than the deadline, not by guessing a cost."],
  aiAssumLeadIgnored: ["في أرقام مواعيد في النص لكن مش بنفس مقاسات التكلفة، فاتجاهلت.", "There were lead-time figures in the text but not at the cost matrix's size, so they were ignored."],
  aiRefuseTitle: ["النص ده مش داخل القواعد", "This text is outside the grammar"],
  aiR_no_shape: ["مالقيتش في النص مسألة توزيع أو شحن.", "No distribution or shipping problem was found in the text."],
  aiR_no_lists: ["مالقيتش قايمة مخزون وقايمة طلب (كل واحدة رقمين على الأقل).", "No stock list and demand list were found (each needs at least two figures)."],
  aiR_no_cost: ["مالقيتش تكلفة للوحدة.", "No unit cost was found."],
  aiR_dimension_mismatch: ["مقاسات التكلفة مش مطابقة لعدد المخازن والعملاء.", "The cost matrix does not match the number of sources and destinations."],
  aiR_unread: ["مفيش مسألة مقروءة لسه.", "There is no problem read yet."],
  aiResultTitle: ["الحل", "The solution"],
  aiOpt: ["أقل تكلفة", "Lowest cost"],
  aiBaseline: ["خطة يدوية للمقارنة", "A hand-built plan, for comparison"],
  aiSavings: ["الفرق", "Difference"],
  aiNoBaseline: ["الخطة اليدوية مش قادرة تغطي الطلب بقيد المواعيد، فمفيش مقارنة.", "The hand-built plan cannot cover demand under the deadline, so there is nothing to compare against."],
  aiLanes: ["المسارات", "Lanes"],
  aiFrom: ["من", "From"],
  aiTo: ["إلى", "To"],
  aiQty: ["الكمية", "Quantity"],
  aiLaneCost: ["تكلفة المسار", "Lane cost"],
  aiTotal: ["الإجمالي", "Total"],
  aiBindingTitle: ["القيود اللي حدّت الحل", "What bounds the solution"],
  aiB_source_exhausted: ["مخزون المخزن ده اتستهلك بالكامل", "This source's stock is used in full"],
  aiB_source_leftover: ["باقي في المخزن ده كمية", "This source keeps stock left over"],
  aiB_demand_met: ["طلب العميل ده اتغطى بالكامل", "This destination's demand is met in full"],
  aiB_arcs_cut: ["مسار اتشال بسبب المواعيد", "lanes removed by the deadline"],
  aiInfeasTitle: ["مفيش حل ممكن", "No feasible solution"],
  aiI_demand_over_supply: ["الطلب أكبر من المخزون المتاح.", "Demand is larger than the stock available."],
  aiI_deadline_blocks_destination: ["الموعد النهائي بيقطع كل المسارات لعملاء معيّنين.", "The deadline cuts every lane into some destinations."],
  aiI_deadline_blocks_flow: ["قيد المواعيد بيمنع تغطية الطلب بالكامل.", "The deadline makes full coverage impossible."],
  aiI_unbounded: ["النموذج مفتوح بلا حد.", "The model is unbounded."],
  aiNeedText: ["اكتب المسألة الأول.", "Write the problem first."],
  aiNeedSolve: ["حلّ المسألة الأول قبل ما تحوّلها لخطة.", "Solve the problem before turning it into a plan."],
  aiPlanned: ["اتعمل مشروع ومهام في المنصة", "A project and its tasks were created"],
  aiPlanRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  aiOpenPlan: ["افتح المشروع", "Open the project"],
  aiPlanName: ["خطة توزيع محسّنة", "Optimized distribution plan"],
  aiTaskName: ["انقل {q} من مخزن {f} لعميل {t}", "Ship {q} from source {f} to destination {t}"],
  aiTaskDesc: ["من حل محرك التحسين في وحدة 6.16.", "From the optimizer result in module 6.16."],
  aiCeiling: ["المحرك حقيقي على الجهاز. اللي بيحتاج سيرفر: فهم نص حر بره القواعد، وسحب البيانات من أنظمة الشركة تلقائيًا.", "The engine is real and runs on this device. What needs a server: understanding free text outside the grammar, and pulling the data from company systems automatically."]
};
function aiL(k, vars) {
  const v = AIOR_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function aiState() {
  if (!UI.aior || typeof UI.aior !== "object") UI.aior = { text: "", parsed: null, solved: null, projectId: "" };
  return UI.aior;
}
function aiNum(n) {
  const v = Number(n || 0);
  return (Math.round(v * 100) / 100).toLocaleString("en-US");
}
function aiBdi(x) { return "<bdi>" + esc(aiNum(x)) + "</bdi>"; }
function aiSampleText() {
  return APP.lang === "ar"
    ? "شركة توزيع عندها مخازن وعملاء. المخزون: 140, 180, 120. الطلب: 120, 160, 140. تكلفة الشحن للوحدة: 9, 12, 7 / 8, 6, 11 / 13, 10, 5. مدة التوريد بالأيام: 2, 1, 3 / 1, 2, 1 / 3, 2, 1. لازم التسليم خلال 2 يوم."
    : "A distribution company with warehouses and customers. Stock: 140, 180, 120. Demand: 120, 160, 140. Shipping cost per unit: 9, 12, 7 / 8, 6, 11 / 13, 10, 5. Lead time in days: 2, 1, 3 / 1, 2, 1 / 3, 2, 1. Delivery must happen within 2 days.";
}

function aiReadCard(p) {
  const st = aiState();
  if (!p) return "";
  if (!p.ok) {
    const why = aiL("aiR_" + (p.reason || "no_shape"));
    const rows = (p.reads || []).map(function (r) {
      return '<div class="row-between small"><span class="muted">' + esc(aiL("aiRead" + r.key.charAt(0).toUpperCase() + r.key.slice(1))) + "</span><span>" +
        esc(Array.isArray(r.values[0]) ? r.values.map(function (x) { return x.join(", "); }).join(" / ") : r.values.join(", ")) + "</span></div>";
    }).join("");
    return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(aiL("aiRefuseTitle")) + '</div><div class="note warn" style="margin-top:8px">' +
      icon("alert", 16) + "<span>" + esc(why) + "</span></div>" + (rows ? '<div style="margin-top:10px">' + rows + "</div>" : "") + "</section>";
  }
  const line = function (key, label) {
    const v = p[key];
    if (!v) return "";
    const text = Array.isArray(v[0]) ? v.map(function (x) { return x.join(", "); }).join(" / ") : v.join(", ");
    return '<div class="row-between small" style="gap:10px"><span class="muted">' + esc(aiL(label)) + '</span><span dir="ltr">' + esc(text) + "</span></div>";
  };
  const assum = ['<div class="small" style="margin-top:8px">' + esc(aiL("aiAssumModel")) + "</div>"];
  if (p.deadline != null) assum.push('<div class="small">' + esc(aiL("aiAssumDeadline")) + "</div>");
  else assum.push('<div class="small muted">' + esc(aiL("aiNoDeadline")) + "</div>");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(aiL("aiReadTitle")) + "</div>" +
    '<div style="margin-top:8px">' + line("supply", "aiReadSupply") + line("demand", "aiReadDemand") + line("cost", "aiReadCost") + line("lead", "aiReadLead") +
    (p.deadline != null ? '<div class="row-between small" style="gap:10px"><span class="muted">' + esc(aiL("aiDeadline")) + '</span><span dir="ltr">' + aiBdi(p.deadline) + "</span></div>" : "") +
    '</div><div class="card-sub" style="margin-top:12px">' + esc(aiL("aiAssumTitle")) + "</div>" + assum.join("") + "</section>";
}

function aiResultCard(p, s) {
  if (!s) return "";
  if (s.status !== "optimal") {
    const why = aiL("aiI_" + (s.reason || s.status));
    return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(aiL("aiInfeasTitle")) + '</div><div class="note warn" style="margin-top:8px">' +
      icon("alert", 16) + "<span>" + esc(why) + "</span></div></section>";
  }
  const cells = [["aiOpt", aiNum(s.cost)], ["aiBaseline", s.baseline == null ? "—" : aiNum(s.baseline)], ["aiSavings", s.savings == null ? "—" : aiNum(s.savings)]];
  const kpis = '<div class="grid g3" style="gap:10px;margin-top:10px">' + cells.map(function (c) {
    return '<section class="card" style="padding:12px"><div class="small muted">' + esc(aiL(c[0])) + '</div><div style="font-size:19px;font-weight:600"><bdi>' + esc(c[1]) + "</bdi></div></section>";
  }).join("") + "</div>";
  const rows = s.lanes.map(function (l) {
    return "<tr><td>" + aiBdi(l.i + 1) + "</td><td>" + aiBdi(l.j + 1) + "</td><td>" + aiBdi(l.qty) + "</td><td>" + aiBdi(l.cost) + "</td></tr>";
  }).join("");
  const table = '<div class="table-wrap" style="margin-top:12px"><table class="table"><thead><tr><th>' + esc(aiL("aiFrom")) + "</th><th>" + esc(aiL("aiTo")) +
    "</th><th>" + esc(aiL("aiQty")) + "</th><th>" + esc(aiL("aiLaneCost")) + "</th></tr></thead><tbody>" + rows +
    '<tr><td colspan="3"><b>' + esc(aiL("aiTotal")) + "</b></td><td><b>" + aiBdi(s.cost) + "</b></td></tr></tbody></table></div>";
  const bind = s.binding.map(function (b) {
    let who = "";
    if (b.code === "source_exhausted" || b.code === "source_leftover") who = " #" + (b.i + 1) + " · " + aiNum(b.amount);
    if (b.code === "demand_met") who = " #" + (b.j + 1) + " · " + aiNum(b.amount);
    if (b.code === "arcs_cut") who = " · " + aiNum(b.count);
    return '<li class="small">' + esc(aiL("aiB_" + b.code)) + '<span dir="ltr">' + esc(who) + "</span></li>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(aiL("aiResultTitle")) + "</div>" + kpis + table +
    '<div class="card-sub" style="margin-top:12px">' + esc(aiL("aiBindingTitle")) + '</div><ul style="margin:6px 0 0;padding-inline-start:18px">' + bind + "</ul>" +
    (s.baseline == null ? '<div class="small muted" style="margin-top:8px">' + esc(aiL("aiNoBaseline")) + "</div>" : "") + "</section>";
}

function viewAIOR() {
  const st = aiState();
  const head = '<div class="page-head"><div><h1>' + esc(aiL("aiTitle")) + '</h1><p class="sub">' + esc(aiL("aiSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(L("محرك حسابي حقيقي", "Real compute engine"), "b-cyan") + "</div></div>";
  const box = '<section class="card"><div class="card-title">' + esc(aiL("aiBox")) + "</div>" +
    '<textarea class="input" id="aior_text" data-aior="text" rows="6" style="margin-top:10px;width:100%;resize:vertical" placeholder="' + esc(aiL("aiPh")) + '">' + esc(st.text) + "</textarea>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">' +
    '<button class="btn btn-primary" data-act="aior-read">' + icon("search", 15) + esc(aiL("aiRead")) + "</button>" +
    '<button class="btn btn-ghost" data-act="aior-solve">' + icon("sigma", 15) + esc(aiL("aiSolve")) + "</button>" +
    '<button class="btn btn-ghost" data-act="aior-plan">' + icon("folder", 15) + esc(aiL("aiPlan")) + "</button>" +
    '<button class="btn-quiet" data-act="aior-sample">' + esc(aiL("aiSample")) + "</button>" +
    '<button class="btn-quiet" data-act="aior-clear">' + esc(aiL("aiClear")) + "</button></div></section>";
  const link = st.projectId
    ? '<div class="note" style="margin-top:14px">' + icon("checkCircle", 16) + "<span>" + esc(aiL("aiPlanned")) +
      ' · <a href="#/projects">' + esc(aiL("aiOpenPlan")) + "</a></span></div>"
    : "";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(aiL("aiCeiling")) + "</span></div>";
  return head + box + aiReadCard(st.parsed) + aiResultCard(st.parsed, st.solved) + link + ceiling;
}

document.addEventListener("input", function (e) {
  const el = e.target;
  if (!el || !el.dataset || el.dataset.aior !== "text") return;
  aiState().text = String(el.value || "");
});

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act || "");
  if (act.indexOf("aior-") !== 0) return;
  e.preventDefault();
  const st = aiState();
  if (act === "aior-sample") { st.text = aiSampleText(); st.parsed = null; st.solved = null; renderPage(); return; }
  if (act === "aior-clear") { st.text = ""; st.parsed = null; st.solved = null; st.projectId = ""; renderPage(); return; }
  if (act === "aior-read" || act === "aior-solve" || act === "aior-plan") {
    const box = document.getElementById("aior_text");
    if (box) st.text = String(box.value || "");
    if (!st.text.trim()) { toast(aiL("aiNeedText"), "err"); return; }
    st.parsed = AIOR.parse(st.text);
    st.solved = st.parsed.ok ? AIOR.solve(st.parsed) : null;
    if (act === "aior-read") { st.projectId = ""; renderPage(); return; }
    if (act === "aior-solve") { renderPage(); return; }
    if (!st.solved || st.solved.status !== "optimal") { toast(aiL("aiNeedSolve"), "err"); renderPage(); return; }
    const today = new Date().toISOString().slice(0, 10);
    const days = st.solved.deadline == null ? 7 : Number(st.solved.deadline);
    const due = new Date(Date.now() + days * 864e5).toISOString().slice(0, 10);
    const proj = {
      id: uid("prj"), name: aiL("aiPlanName"), start: today, end: due,
      budget: Math.round(Number(st.solved.cost) || 0), spent: 0, status: "planning",
      manager: (typeof Tenancy !== "undefined" && Tenancy.user ? (Tenancy.user.name || Tenancy.user.nameEn || "") : "")
    };
    const saved = Store.add("projects", proj);
    if (!saved) { toast(aiL("aiPlanRefused"), "err"); return; }
    st.solved.lanes.forEach(function (l) {
      Store.add("tasks", {
        id: uid("tsk"), title: aiL("aiTaskName", { q: aiNum(l.qty), f: l.i + 1, t: l.j + 1 }),
        projectId: saved.id, due: due, status: "todo", priority: "high", desc: aiL("aiTaskDesc")
      });
    });
    st.projectId = saved.id;
    DB.audit("aior.toPlan", "projects", saved.id, aiL("aiPlanName"));
    DB.flush();
    toast(aiL("aiPlanned"), "ok");
    renderPage();
    return;
  }
});
