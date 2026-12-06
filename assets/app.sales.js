/* ---- sax.js ---- */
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

/* ---- app.sales.js ---- */
if (typeof I18N !== "undefined") {
  const SA_NOTE = {
    ar: "وكيل مبيعات على الجهاز: يرتّب الفرص بدرجة من ١٠٠ كل جزء فيها مكتوب (القيمة، المرحلة، الاحتمال، الموعد، نسبة الفوز اللي شركتك شافتها من نفس المصدر، وجود مسؤول)، ويقترح الخطوة الجاية من حالة السجل نفسه، ويجهّز مسودة عرض بأسعار العميل الحقيقية، ويحلل أسباب الخسارة، ويتوقع الإغلاق. الحد الحقيقي: مفيش نموذج لغوي — المسودة بتتكوّن من قالب وأرقام السجل مش من كتابة حرة، ونسبة فوز مصدر مالوش صفقتين محسومتين بتظهر «تاريخ غير كافي» بدل رقم مخترع، وفهم إيميلات أو مكالمات العملاء محتاج سيرفر.",
    en: "A sales agent on this device: it ranks opportunities by a score out of 100 whose parts are each named (value, stage, probability, deadline, the win rate your own deals show for that source, whether an owner exists), suggests the next step from the record's own state, prepares an offer draft with the customer's real figures, analyses why deals were lost, and forecasts the close. The real ceiling: there is no language model - the draft is built from a template and the record's numbers, not free writing, a source with fewer than two decided deals shows 'not enough history' instead of an invented rate, and reading customer emails or calls needs a server."
  };
  Object.keys(SA_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.salesagent"] = SA_NOTE[lang]; });
}

const SA_T = {
  saTitle: ["وكيل المبيعات", "Sales agent"],
  saSub: ["يرتّب الفرص بدرجة مكتوب أجزاؤها، يقترح الخطوة الجاية، ويجهّز مسودة العرض من بيانات العميل.", "Ranks opportunities with a score whose parts are named, suggests the next step, and prepares the offer draft from the customer's own figures."],
  saOpen: ["فرص مفتوحة", "Open deals"],
  saPipeline: ["قيمة الفرص", "Pipeline value"],
  saWeighted: ["المتوقع", "Forecast"],
  saGaps: ["سجلات ناقصة", "Records missing fields"],
  saRank: ["الترتيب بالأولوية", "Priority order"],
  saScore: ["الدرجة", "Score"],
  saValue: ["القيمة", "Value"],
  saStage: ["المرحلة", "Stage"],
  saOwner: ["المسؤول", "Owner"],
  saNext: ["الخطوة الجاية", "Next step"],
  saPick: ["افتح", "Open"],
  saNoLeads: ["مفيش فرص مفتوحة. ضيف فرصة من شاشة العملاء والمبيعات وبتظهر هنا بدرجتها.", "No open deals. Add one from the CRM screen and it appears here with its score."],
  saBreakTitle: ["منين جت الدرجة", "Where the score comes from"],
  saF_value: ["قيمة الفرصة مقارنة بأكبر فرصة مفتوحة", "The deal's value against the largest open deal"],
  saF_stage: ["تقدّم المرحلة", "Stage progress"],
  saF_probability: ["الاحتمال المسجّل", "Recorded probability"],
  saF_deadline: ["قرب الموعد", "How close the deadline is"],
  saF_source: ["نسبة فوز المصدر من صفقاتك المحسومة", "The source's win rate in your decided deals"],
  saF_owner: ["في مسؤول مسمّى", "An owner is named"],
  saPts: ["نقطة", "points"],
  saNoRate: ["تاريخ غير كافي", "Not enough history"],
  saOverdue: ["متأخر", "Overdue"],
  saDays: ["يوم", "days"],
  saNs_assign_owner: ["سمّي مسؤول للفرصة", "Assign an owner to the deal"],
  saNs_overdue_decision: ["الموعد فات — اطلب قرار أو اقفلها", "The date passed - ask for a decision or close it"],
  saNs_first_contact: ["أول تواصل مع العميل", "First contact with the customer"],
  saNs_qualify: ["اسأل عن الميزانية والموعد وصاحب القرار", "Ask about budget, timing and who decides"],
  saNs_prepare_proposal: ["جهّز العرض", "Prepare the proposal"],
  saNs_ask_for_decision: ["الموعد قريب — اطلب قرار", "The date is close - ask for a decision"],
  saNs_chase_proposal: ["تابع العرض", "Follow up on the proposal"],
  saNs_review: ["راجع الفرصة", "Review the deal"],
  saTask: ["أنشئ مهمة بالخطوة", "Create the task"],
  saTaskDone: ["اتعملت مهمة", "Task created"],
  saDraftTitle: ["مسودة العرض", "The offer draft"],
  saDraftFrom: ["للعميل", "For"],
  saDraftTotal: ["القيمة", "Value"],
  saDraftValid: ["صالح حتى", "Valid until"],
  saDraftBody: ["نص المسودة", "Draft text"],
  saDraftTpl: ["عرض سعر لـ {c} بخصوص {s}. القيمة الإجمالية {v}. العرض ساري حتى {u}. الدفع على مراحل حسب ما يتفق عليه في العقد. الخطوة الجاية: مراجعة النطاق والموافقة.", "A quotation for {c} covering {s}. Total value {v}. The offer is valid until {u}. Payment is staged as agreed in the contract. Next step: review the scope and approve."],
  saDraftSave: ["احفظ المسودة", "Save the draft"],
  saDraftSaved: ["اتحفظت المسودة", "Draft saved"],
  saDrafts: ["مسودات محفوظة", "Saved drafts"],
  saCopy: ["انسخ", "Copy"],
  saCopied: ["اتنسخ", "Copied"],
  saLossTitle: ["أسباب الخسارة", "Why deals were lost"],
  saLossNone: ["مفيش صفقات خاسرة مسجلة.", "No lost deals recorded."],
  saLossUnrecorded: ["صفقة خاسرة من غير سبب مسجّل", "lost deals with no reason recorded"],
  saLossCount: ["صفقة", "deals"],
  saSrcTitle: ["أداء المصادر", "Source performance"],
  saSrcName: ["المصدر", "Source"],
  saSrcDeals: ["صفقات", "Deals"],
  saSrcWon: ["مكسوبة", "Won"],
  saSrcRate: ["نسبة الفوز", "Win rate"],
  saSrcNone: ["مفيش مصادر مسجلة.", "No sources recorded."],
  saGapTitle: ["اللي ناقص في السجلات", "What the records are missing"],
  saGap_no_owner: ["من غير مسؤول", "No owner"],
  saGap_no_date: ["من غير موعد قرار", "No decision date"],
  saGap_no_probability: ["من غير احتمال مسجّل", "No probability recorded"],
  saGapNone: ["كل الفرص المفتوحة سجلاتها كاملة.", "Every open deal has its fields."],
  saRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  saCeiling: ["كل الحساب على الجهاز من سجلاتك. اللي بيحتاج سيرفر: فهم إيميلات ومكالمات العملاء، وإرسال العرض بنفسه.", "Every figure is computed on this device from your records. What needs a server: reading customer emails and calls, and sending the offer itself."],
  saStage_new: ["جديدة", "New"],
  saStage_contacted: ["تم التواصل", "Contacted"],
  saStage_qualified: ["مؤهلة", "Qualified"],
  saStage_proposal: ["عرض", "Proposal"],
  saStage_won: ["مكسوبة", "Won"],
  saStage_lost: ["خاسرة", "Lost"]
};
function saL(k, vars) {
  const v = SA_T[k];
  let s = v ? (APP.lang === "ar" ? v[0] : v[1]) : k;
  if (vars) Object.keys(vars).forEach(function (x) { s = s.split("{" + x + "}").join(String(vars[x])); });
  return s;
}
function saState() {
  if (!UI.sa || typeof UI.sa !== "object") UI.sa = { id: "", draft: null };
  return UI.sa;
}
function saLeads() { return (DB.data && Array.isArray(DB.data.leads)) ? DB.data.leads : []; }
function saDrafts() {
  if (!DB.data) return [];
  if (!Array.isArray(DB.data.salesDrafts)) DB.data.salesDrafts = [];
  return DB.data.salesDrafts;
}
function saMoney(n) { return (Math.round(Number(n || 0))).toLocaleString("en-US"); }
function saToday() { return new Date().toISOString().slice(0, 10); }
function saCtx() {
  const leads = saLeads();
  return { today: saToday(), sourceRate: SAX.sourceStats(leads) };
}
function saName(l) { return APP.lang === "ar" ? (l.name || l.nameEn || "") : (l.nameEn || l.name || ""); }

function saStats(ranked, fc, gaps) {
  const cells = [["saOpen", String(ranked.length)], ["saPipeline", saMoney(fc.total)], ["saWeighted", saMoney(fc.weighted)], ["saGaps", String(gaps.length)]];
  return '<div class="grid g4" style="gap:10px;margin-top:4px">' + cells.map(function (c) {
    return '<section class="card" style="padding:12px"><div class="small muted">' + esc(saL(c[0])) + '</div><div style="font-size:19px;font-weight:600"><bdi>' + esc(c[1]) + "</bdi></div></section>";
  }).join("") + "</div>";
}

function saRankTable(ranked) {
  if (!ranked.length) return '<section class="card" style="margin-top:14px"><div class="muted">' + esc(saL("saNoLeads")) + "</div></section>";
  const rows = ranked.map(function (r) {
    const l = r.lead;
    const step = SAX.nextStep(l, saCtx());
    const top = r.factors.slice().sort(function (a, b) { return b.points - a.points; }).slice(0, 2)
      .map(function (f) { return '<span class="badge b-muted">' + esc(saL("saF_" + f.code)) + " " + f.points + "</span>"; }).join(" ");
    return "<tr><td><bdi>" + esc(String(r.score)) + "</bdi></td><td>" + esc(saName(l)) + '<div class="small muted">' + esc(String(l.company || "")) + "</div></td><td><bdi>" + esc(saMoney(l.value)) + "</bdi></td><td>" +
      esc(saL("saStage_" + (l.stage || "new"))) + "</td><td>" + esc(String(l.owner || "—")) + "</td><td>" + esc(saL("saNs_" + step.code)) + "</td><td>" + top + "</td>" +
      '<td><button class="btn btn-ghost btn-sm" data-act="sa-sel" data-id="' + esc(l.id) + '">' + esc(saL("saPick")) + "</button></td></tr>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saL("saRank")) + '</div><div class="table-wrap" style="margin-top:10px"><table class="table" id="sa_rank"><thead><tr>' +
    ["saScore", "saTitle", "saValue", "saStage", "saOwner", "saNext", "saBreakTitle", ""].map(function (k) { return "<th>" + esc(k ? saL(k) : "") + "</th>"; }).join("") +
    "</tr></thead><tbody>" + rows + "</tbody></table></div></section>";
}

function saDetail(ranked) {
  const st = saState();
  if (!st.id) return "";
  const hit = ranked.filter(function (r) { return r.lead.id === st.id; })[0];
  if (!hit) return "";
  const l = hit.lead;
  const step = SAX.nextStep(l, saCtx());
  const factors = hit.factors.map(function (f) {
    const extra = f.code === "source" ? (f.rate == null ? saL("saNoRate") : f.rate + "%") : f.code === "deadline" ? (f.days == null ? "—" : (f.days < 0 ? saL("saOverdue") : f.days + " " + saL("saDays"))) : "";
    return '<div class="row-between small" style="gap:10px;margin-top:4px"><span>' + esc(saL("saF_" + f.code)) + (extra ? ' <span class="muted">(' + esc(extra) + ")</span>" : "") + '</span><span dir="ltr"><bdi>' + f.points + "</bdi> / " + f.max + "</span></div>";
  }).join("");
  const d = st.draft && st.draft.id === l.id ? st.draft : SAX.offerDraft(l, { today: saToday() });
  if (!st.draft || st.draft.id !== l.id) d.subject = saName(l);
  const body = saL("saDraftTpl", { c: d.customer, s: d.subject, v: saMoney(d.total), u: d.validUntil });
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saName(l)) + '</div>' +
    '<div class="card-sub">' + esc(saL("saNext")) + ": " + esc(saL("saNs_" + step.code)) + "</div>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-act="sa-task" data-id="' + esc(l.id) + '">' + icon("check", 14) + esc(saL("saTask")) + "</button></div>" +
    '<div class="card-sub" style="margin-top:14px">' + esc(saL("saBreakTitle")) + "</div>" + factors +
    '<div class="card-sub" style="margin-top:14px">' + esc(saL("saDraftTitle")) + "</div>" +
    '<div class="row-between small" style="margin-top:6px"><span class="muted">' + esc(saL("saDraftFrom")) + '</span><span>' + esc(d.customer) + "</span></div>" +
    '<div class="row-between small"><span class="muted">' + esc(saL("saDraftTotal")) + '</span><span><bdi>' + esc(saMoney(d.total)) + "</bdi></span></div>" +
    '<div class="row-between small"><span class="muted">' + esc(saL("saDraftValid")) + '</span><span dir="ltr">' + esc(d.validUntil) + "</span></div>" +
    '<label class="small muted" for="sa_body" style="display:block;margin-top:10px">' + esc(saL("saDraftBody")) + "</label>" +
    '<textarea class="input" id="sa_body" rows="4" style="width:100%;margin-top:6px;resize:vertical">' + esc(body) + "</textarea>" +
    '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="sa-draft-save" data-id="' + esc(l.id) + '">' + esc(saL("saDraftSave")) + "</button>" +
    '<button class="btn-quiet" data-act="sa-copy" data-id="' + esc(l.id) + '">' + esc(saL("saCopy")) + "</button></div></section>";
}

function saLossCard(leads) {
  const r = SAX.lossReasons(leads);
  if (!r.total) return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saL("saLossTitle")) + '</div><div class="muted small" style="margin-top:8px">' + esc(saL("saLossNone")) + "</div></section>";
  const rows = r.rows.map(function (x) {
    return '<div class="row-between small" style="margin-top:4px"><span>' + esc(x.reason) + '</span><span><bdi>' + x.count + "</bdi> " + esc(saL("saLossCount")) + "</span></div>";
  }).join("");
  const un = r.unrecorded ? '<div class="small" style="margin-top:8px"><bdi>' + r.unrecorded + "</bdi> " + esc(saL("saLossUnrecorded")) + "</div>" : "";
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saL("saLossTitle")) + "</div>" + (rows || "") + un + "</section>";
}

function saSourceCard(leads) {
  const map = SAX.sourceStats(leads);
  const keys = Object.keys(map);
  if (!keys.length) return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saL("saSrcTitle")) + '</div><div class="muted small" style="margin-top:8px">' + esc(saL("saSrcNone")) + "</div></section>";
  const rows = keys.map(function (k) {
    const s = map[k];
    return "<tr><td>" + esc(k) + "</td><td><bdi>" + s.total + "</bdi></td><td><bdi>" + s.won + "</bdi></td><td>" + (s.rate == null ? esc(saL("saNoRate")) : "<bdi>" + s.rate + "%</bdi>") + "</td></tr>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saL("saSrcTitle")) + '</div><div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr><th>' +
    esc(saL("saSrcName")) + "</th><th>" + esc(saL("saSrcDeals")) + "</th><th>" + esc(saL("saSrcWon")) + "</th><th>" + esc(saL("saSrcRate")) + "</th></tr></thead><tbody>" + rows + "</tbody></table></div></section>";
}

function saGapCard(leads) {
  const g = SAX.gaps(leads);
  if (!g.length) return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saL("saGapTitle")) + '</div><div class="muted small" style="margin-top:8px">' + esc(saL("saGapNone")) + "</div></section>";
  const byCode = {};
  g.forEach(function (x) { byCode[x.code] = (byCode[x.code] || 0) + 1; });
  const rows = Object.keys(byCode).map(function (c) {
    return '<div class="row-between small" style="margin-top:4px"><span>' + esc(saL("saGap_" + c)) + '</span><span><bdi>' + byCode[c] + "</bdi></span></div>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saL("saGapTitle")) + "</div>" + rows + "</section>";
}

function saDraftsCard() {
  const list = saDrafts();
  if (!list.length) return "";
  const rows = list.slice(0, 8).map(function (d) {
    return '<div class="row-between small" style="margin-top:6px"><span>' + esc(d.subject || "") + ' <span class="muted">· ' + esc(d.customer || "") + '</span></span><span><bdi>' + esc(saMoney(d.total)) + "</bdi></span></div>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(saL("saDrafts")) + "</div>" + rows + "</section>";
}

function viewSalesAgent() {
  const leads = saLeads();
  const ctx = saCtx();
  const ranked = SAX.rank(leads, ctx);
  const fc = SAX.forecast(leads);
  const gaps = SAX.gaps(leads);
  const head = '<div class="page-head"><div><h1>' + esc(saL("saTitle")) + '</h1><p class="sub">' + esc(saL("saSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(L("من سجلاتك", "From your records"), "b-cyan") + "</div></div>";
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(saL("saCeiling")) + "</span></div>";
  return head + saStats(ranked, fc, gaps) + saRankTable(ranked) + saDetail(ranked) + saDraftsCard() + saLossCard(leads) + saSourceCard(leads) + saGapCard(leads) + ceiling;
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act || "");
  if (act.indexOf("sa-") !== 0) return;
  e.preventDefault();
  const st = saState();
  const id = el.dataset.id || "";
  const lead = saLeads().filter(function (l) { return l.id === id; })[0];
  if (act === "sa-sel") { st.id = id; st.draft = null; renderPage(); return; }
  if (act === "sa-task") {
    if (!lead) return;
    const step = SAX.nextStep(lead, saCtx());
    const rec = Store.add("tasks", {
      id: uid("tsk"), title: saL("saNs_" + step.code) + " — " + saName(lead),
      due: lead.due || saToday(), status: "todo", priority: "high",
      desc: saL("saTask") + " (5.4)"
    });
    if (!rec) { toast(saL("saRefused"), "err"); return; }
    toast(saL("saTaskDone"), "ok");
    renderPage();
    return;
  }
  if (act === "sa-draft-save") {
    if (!lead) return;
    const d = SAX.offerDraft(lead, { today: saToday() });
    const box = document.getElementById("sa_body");
    const rec = Store.add("salesDrafts", {
      id: uid("sad"), leadId: lead.id, customer: d.customer, subject: d.subject,
      total: d.total, validUntil: d.validUntil, body: box ? String(box.value || "") : "", at: new Date().toISOString()
    });
    if (!rec) { toast(saL("saRefused"), "err"); return; }
    toast(saL("saDraftSaved"), "ok");
    renderPage();
    return;
  }
  if (act === "sa-copy") {
    const box = document.getElementById("sa_body");
    if (box && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(box.value || "")).then(function () { toast(saL("saCopied"), "ok"); }, function () {});
    }
    return;
  }
});
