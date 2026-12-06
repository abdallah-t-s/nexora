/* ---- prx.js ---- */
const PRX = (function () {
  "use strict";

  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function money(v) { return Math.round(num(v) * 100) / 100; }
  function pct(part, whole) { return whole ? Math.round((part / whole) * 1000) / 10 : 0; }
  function day(v) { return String(v || "").slice(0, 10); }

  function landed(q) {
    const unit = num(q && q.unit), qty = num(q && q.qty);
    const gross = unit * qty;
    const disc = Math.min(100, Math.max(0, num(q && q.discPct)));
    const net = gross - (gross * disc) / 100;
    const tax = (net * Math.min(100, Math.max(0, num(q && q.taxPct)))) / 100;
    const freight = num(q && q.freight);
    return { gross: money(gross), net: money(net), tax: money(tax), freight: money(freight), total: money(net + tax + freight) };
  }

  function compare(quotes) {
    const rows = (Array.isArray(quotes) ? quotes : [])
      .filter((q) => q && num(q.unit) > 0 && num(q.qty) > 0)
      .map((q) => {
        const l = landed(q);
        return { id: String(q.id || ""), supplier: String(q.supplier || "-"), unit: money(q.unit), qty: num(q.qty), leadDays: num(q.leadDays), gross: l.gross, net: l.net, tax: l.tax, freight: l.freight, total: l.total };
      })
      .sort((a, b) => a.total - b.total || a.leadDays - b.leadDays);
    if (!rows.length) return { rows: [], best: null, next: null, gapMoney: 0, gapPct: 0, fastest: null, problem: "empty" };
    const best = rows[0];
    const next = rows[1] || null;
    const fastest = rows.slice().sort((a, b) => a.leadDays - b.leadDays || a.total - b.total)[0];
    return {
      rows: rows, best: best, next: next,
      gapMoney: next ? money(next.total - best.total) : 0,
      gapPct: next ? pct(next.total - best.total, next.total) : 0,
      fastest: fastest,
      problem: rows.length === 1 ? "one" : ""
    };
  }

  function orderState(o, today) {
    const qty = num(o && o.qty), got = Math.min(qty, num(o && o.received));
    const out = Math.max(0, money(qty - got));
    const due = day(o && o.due);
    const late = out > 0 && !!due && !!today && due < day(today);
    const state = out <= 0 ? "complete" : late ? "late" : got > 0 ? "partial" : "open";
    return { qty: qty, received: got, outstanding: out, due: due, late: late, state: state };
  }

  function spend(orders) {
    const bySup = {}, byCat = {};
    let total = 0;
    (Array.isArray(orders) ? orders : []).forEach((o) => {
      const v = num(o && o.value);
      if (v <= 0) return;
      const s = String((o && o.supplier) || "-");
      const c = String((o && o.category) || "-");
      bySup[s] = (bySup[s] || 0) + v;
      byCat[c] = (byCat[c] || 0) + v;
      total += v;
    });
    const hhi = total ? Math.round(Object.keys(bySup).reduce((a, k) => a + Math.pow((bySup[k] / total) * 100, 2), 0)) : 0;
    const top = Object.keys(bySup).sort((a, b) => bySup[b] - bySup[a]).map((k) => ({ name: k, value: money(bySup[k]), pct: pct(bySup[k], total) }));
    const cats = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]).map((k) => ({ name: k, value: money(byCat[k]), pct: pct(byCat[k], total) }));
    return { bySupplier: bySup, byCategory: byCat, total: money(total), hhi: hhi, top: top, categories: cats };
  }

  function scoreSupplier(name, requests, orders) {
    const key = String(name || "");
    const price = [];
    (Array.isArray(requests) ? requests : []).forEach((r) => {
      const cmp = compare(r && r.quotes);
      if (!cmp.best || cmp.rows.length < 2) return;
      const mine = cmp.rows.filter((x) => x.supplier === key)[0];
      if (mine && cmp.best.total > 0) price.push((mine.total / cmp.best.total) * 100);
    });
    const mine = (Array.isArray(orders) ? orders : []).filter((o) => String((o && o.supplier) || "") === key);
    const done = mine.filter((o) => orderState(o, "").state === "complete" || num(o.received) > 0);
    const onTime = done.filter((o) => {
      const st = orderState(o, "");
      if (st.state === "complete" && o.done && o.due) return day(o.done) <= day(o.due);
      return false;
    });
    const leads = mine.map((o) => num(o.leadDays)).filter((x) => x > 0);
    const priceIndex = price.length ? Math.round((price.reduce((a, b) => a + b, 0) / price.length) * 10) / 10 : null;
    const onTimeRate = done.length ? Math.round((onTime.length / done.length) * 100) : null;
    const completeRate = mine.length ? Math.round((mine.filter((o) => orderState(o, "").state === "complete").length / mine.length) * 100) : null;
    const leadAvg = leads.length ? Math.round((leads.reduce((a, b) => a + b, 0) / leads.length) * 10) / 10 : null;
    const parts = [];
    if (priceIndex !== null) parts.push({ w: 0.4, v: Math.max(0, Math.min(100, 200 - priceIndex)) });
    if (onTimeRate !== null) parts.push({ w: 0.35, v: onTimeRate });
    if (completeRate !== null) parts.push({ w: 0.25, v: completeRate });
    const wsum = parts.reduce((a, p) => a + p.w, 0);
    const score = wsum ? Math.round(parts.reduce((a, p) => a + p.v * p.w, 0) / wsum) : null;
    return { supplier: key, scored: score !== null, score: score, priceIndex: priceIndex, onTimeRate: onTimeRate, completeRate: completeRate, leadDays: leadAvg, orders: mine.length, quotes: price.length };
  }

  function risks(suppliers, orders, requests, today) {
    const sp = spend(orders);
    const out = [];
    const top = sp.top[0];
    if (top && sp.hhi >= 2500 && sp.top.length > 1) out.push({ k: "concentration", supplier: top.name, value: top.pct, detail: String(top.pct) + "%" });
    (Array.isArray(suppliers) ? suppliers : []).forEach((s) => {
      const sc = scoreSupplier(s && s.name, requests, orders);
      if (sc.scored && sc.score !== null && sc.score < 60) out.push({ k: "weak", supplier: s.name, value: sc.score, detail: String(sc.score) });
      if (!String((s && s.email) || "").trim() && !String((s && s.phone) || "").trim()) out.push({ k: "nocontact", supplier: s && s.name, value: 0, detail: "" });
    });
    const late = (Array.isArray(orders) ? orders : []).filter((o) => orderState(o, today).state === "late");
    late.forEach((o) => out.push({ k: "late", supplier: o.supplier, value: money(num(o.value)), detail: String(o.code || o.id || "") }));
    return out;
  }

  function summary(requests, orders, suppliers) {
    const reqs = Array.isArray(requests) ? requests : [];
    const ords = Array.isArray(orders) ? orders : [];
    const states = ords.map((o) => orderState(o, o && o.today));
    const sp = spend(ords);
    return {
      requests: reqs.length,
      orders: ords.length,
      open: states.filter((s) => s.state === "open" || s.state === "partial").length,
      late: states.filter((s) => s.state === "late").length,
      complete: states.filter((s) => s.state === "complete").length,
      spend: sp.total,
      hhi: sp.hhi,
      suppliers: (Array.isArray(suppliers) ? suppliers : []).length
    };
  }

  return {
    landed: landed, compare: compare, orderState: orderState, spend: spend,
    scoreSupplier: scoreSupplier, risks: risks, summary: summary, money: money, pct: pct
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = PRX;

/* ---- app.procurement.js ---- */
if (typeof I18N !== "undefined") {
  const PR_NOTE = {
    ar: "مشتريات حقيقية على الجهاز: طلبات شراء بعروض أسعار بتتقارن بالتكلفة النهائية اللي بتوصل (سعر الوحدة × الكمية ناقص الخصم زائد الضريبة وزائد الشحن) مش بس سعر الوحدة، والمورد اللي سعره أرخص بيطلع أغلى لو الشحن عالي، وأوامر شراء بمتابعة استلام (كامل / جزئي / متأخر) وحساب المتبقي، وتحليل إنفاق بالمورد والفئة مع مؤشر تركيز، وتقييم موردين بالتاريخ الفعلي، ومخاطر موردين مسمّاة. الحد الحقيقي: عروض الموردين بتوصلك من برّه (إيميل أو بورتال) والتكامل مع أنظمة الشراء والدفع محتاج سيرفر — الأداة دي بتنظّم وتقارن وتتابع اللي إنت سجلته.",
    en: "Real procurement on this device: purchase requests whose quotes are compared on landed cost (unit price times quantity, less discount, plus tax and freight) rather than the unit price alone, so the cheaper unit price that lands higher loses; purchase orders with delivery tracking (complete, partial, late) and what is still outstanding; spend by supplier and category with a concentration index; suppliers scored on their own history; and supplier risks named. The real ceiling: supplier quotes arrive from outside (email or a portal) and integration with purchasing and payment systems needs a server - this organises, compares and tracks what was recorded."
  };
  Object.keys(PR_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.procurement"] = PR_NOTE[lang]; });
}
const PR_T = {
  prTitle: ["المشتريات وسلسلة التوريد", "Procurement and supply chain"],
  prSub: ["طلبات شراء بعروض أسعار بتتقارن بالتكلفة النهائية، وأوامر شراء بمتابعة استلام، وإنفاق بالمورد، وتقييم موردين.", "Purchase requests compared on landed cost, purchase orders with delivery tracking, spend by supplier, and supplier scoring."],
  prTabOrders: ["أوامر الشراء", "Purchase orders"],
  prTabRequests: ["الطلبات والعروض", "Requests and quotes"],
  prTabSuppliers: ["الموردين", "Suppliers"],
  prNewReq: ["طلب شراء", "New request"],
  prNewSup: ["مورد", "New supplier"],
  prOrders: ["أوامر", "Orders"],
  prOpen: ["مفتوح", "Open"],
  prLate: ["متأخر", "Late"],
  prSpend: ["الإنفاق", "Spend"],
  prHHI: ["تركيز", "Concentration"],
  prNoQuotes: ["مفيش عروض على الطلب ده لسه.", "No quotes on this request yet."],
  prBest: ["الأفضل", "Best"],
  prFastest: ["الأسرع", "Fastest"],
  prFreight: ["شحن", "Freight"],
  prAward: ["ارسي عليه", "Award"],
  prGap: ["الفرق عن العرض اللي بعده", "Gap to the next quote"],
  prOneQuote: ["عرض واحد مش مقارنة — ضيف عرض تاني عشان تعرف الفرق.", "One quote is not a comparison - add another quote to see the gap."],
  prDel: ["حذف", "Delete"],
  prSupplier: ["المورد", "Supplier"],
  prUnit: ["سعر الوحدة", "Unit price"],
  prLead: ["التوريد (يوم)", "Lead (days)"],
  prLanded: ["التكلفة النهائية", "Landed cost"],
  prQty: ["الكمية", "Quantity"],
  prDisc: ["خصم %", "Discount %"],
  prTax: ["ضريبة %", "Tax %"],
  prAddQuote: ["ضيف عرض", "Add quote"],
  prSt_complete: ["كامل", "Complete"],
  prSt_partial: ["جزئي", "Partial"],
  prSt_late: ["متأخر", "Late"],
  prSt_open: ["مفتوح", "Open"],
  prSaveRecv: ["سجّل استلام", "Record receipt"],
  prScore: ["التقييم", "Score"],
  prOnTime: ["في الموعد", "On time"],
  prNoHistory: ["مفيش تاريخ لسه — التقييم بيطلع من أوامر وعروض المورد نفسه.", "No history yet - the score comes from this supplier's own orders and quotes."],
  prNoContact: ["مفيش بيانات تواصل", "No contact details"],
  prCode: ["الكود", "Code"],
  prValue: ["القيمة", "Value"],
  prReceived: ["المستلم", "Received"],
  prState: ["الحالة", "State"],
  prDue: ["الموعد", "Due"],
  prNoOrders: ["مفيش أوامر شراء. ارسي على عرض من تبويب الطلبات وبيتحوّل أمر شراء.", "No purchase orders. Award a quote from the requests tab and it becomes an order."],
  prNoRequests: ["مفيش طلبات شراء. ابدأ بطلب وضيف عليه عروض الموردين.", "No purchase requests. Start one and add the suppliers' quotes to it."],
  prNoSuppliers: ["مفيش موردين مسجلين.", "No suppliers recorded."],
  prName: ["الاسم", "Name"],
  prEmail: ["الإيميل", "Email"],
  prPhone: ["التليفون", "Phone"],
  prCategory: ["الفئة", "Category"],
  prCategoryPh: ["مثال: تغليف", "e.g. packaging"],
  prSave: ["حفظ", "Save"],
  prCancel: ["إلغاء", "Cancel"],
  prTitleField: ["الطلب", "What is it for"],
  prTitlePh: ["مثال: كراتين تغليف", "e.g. packaging boxes"],
  prNeedBy: ["محتاج قبل", "Needed by"],
  prSupplierPh: ["اسم المورد", "Supplier name"],
  prNeedName: ["اكتب اسم المورد الأول.", "Type the supplier name first."],
  prNeedTitle: ["اكتب الطلب الأول.", "Type what the request is for first."],
  prNeedQuote: ["المورد وسعر الوحدة والكمية مطلوبين.", "Supplier, unit price and quantity are required."],
  prNeedQty: ["اكتب كمية مستلمة أكبر من صفر.", "Type a received quantity above zero."],
  prSaved: ["تم الحفظ", "Saved"],
  prAwarded: ["بقى أمر شراء", "Turned into a purchase order"],
  prRisk_concentration: ["مورد واحد شايل معظم الإنفاق", "One supplier carries most of the spend"],
  prRisk_weak: ["مورد تقييمه ضعيف", "A supplier scoring weak"],
  prRisk_nocontact: ["مورد من غير بيانات تواصل", "A supplier with no contact details"],
  prRisk_late: ["أمر شراء متأخر", "A late purchase order"]
};
function prL(k) { const v = PR_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function prData() {
  if (!DB.data) return { suppliers: [], requests: [], orders: [] };
  if (!DB.data.procurement || typeof DB.data.procurement !== "object") DB.data.procurement = {};
  const d = DB.data.procurement;
  ["suppliers", "requests", "orders"].forEach(function (k) { if (!Array.isArray(d[k])) d[k] = []; });
  return d;
}
function prTab() { if (!UI.prTab) UI.prTab = "orders"; return UI.prTab; }
function prVal(sel) { const el = document.querySelector(sel); return el ? String(el.value || "").trim() : ""; }
function prNum(sel) { return Number(prVal(sel) || 0); }
function prMoney(n) { return Number(n || 0).toLocaleString(); }
function prSave() { DB.flush(); renderPage(); }
function prToday() { return new Date().toISOString().slice(0, 10); }
function prTabBtn(id, label) {
  return '<button class="btn ' + (prTab() === id ? "btn-primary" : "btn-ghost") + ' btn-sm" data-act="pr-tab" data-tab="' + id + '">' + esc(label) + "</button>";
}

function prStats() {
  const d = prData();
  const s = PRX.summary(d.requests, d.orders, d.suppliers);
  const cells = [["prOrders", s.orders], ["prOpen", s.open], ["prLate", s.late], ["prSpend", prMoney(s.spend)], ["prHHI", s.hhi]];
  return '<div class="grid g5" style="gap:10px;margin-top:4px">' + cells.map(function (x) {
    return '<section class="card" style="padding:12px"><div style="display:flex;flex-direction:column;align-items:flex-start;gap:2px"><div class="small muted">' + esc(prL(x[0])) + '</div><div style="font-size:19px;font-weight:600">' + esc(String(x[1])) + "</div></div></section>";
  }).join("") + "</div>";
}

function prQuoteRows(r) {
  const cmp = PRX.compare(r.quotes);
  if (!cmp.rows.length) return '<tr><td colspan="6" class="muted small">' + esc(prL("prNoQuotes")) + "</td></tr>";
  return cmp.rows.map(function (q) {
    const win = cmp.best && q.id === cmp.best.id;
    const fast = cmp.fastest && q.id === cmp.fastest.id && cmp.rows.length > 1;
    return '<tr><td>' + esc(q.supplier) + (win ? ' <span class="badge b-ok">' + esc(prL("prBest")) + "</span>" : "") + (fast ? ' <span class="badge b-muted">' + esc(prL("prFastest")) + "</span>" : "") +
      '</td><td class="small"><bdi dir="ltr">' + esc(String(q.unit)) + "</bdi></td><td class=\"small\"><bdi dir=\"ltr\">" + esc(String(q.leadDays)) + "</bdi></td><td><b>" + esc(prMoney(q.total)) + "</b></td><td class=\"small muted\">" + esc(prL("prFreight") + " " + prMoney(q.freight)) +
      '</td><td><button class="btn btn-ghost btn-sm" data-act="pr-award" data-id="' + esc(r.id) + '" data-q="' + esc(q.id) + '">' + esc(prL("prAward")) + "</button></td></tr>";
  }).join("");
}

function prRequestCard(r) {
  const cmp = PRX.compare(r.quotes);
  const gap = (cmp.next && cmp.best) ? '<div class="small muted" style="margin-top:6px">' + esc(prL("prGap") + " " + prMoney(cmp.gapMoney) + " (" + cmp.gapPct + "%)") + "</div>" : "";
  const one = cmp.problem === "one" ? '<div class="note warn" style="margin-top:8px">' + icon("alert", 14) + "<span>" + esc(prL("prOneQuote")) + "</span></div>" : "";
  return '<section class="card" style="padding:14px;margin-top:12px"><div class="row-between" style="gap:8px;align-items:flex-start"><div><div style="font-weight:600">' + esc(r.title || r.code || r.id) + '</div><div class="small muted">' + esc((r.code || "") + " · " + (r.needBy || "-")) + "</div></div>" +
    '<button class="btn-quiet" data-act="pr-del-req" data-id="' + esc(r.id) + '" aria-label="' + esc(prL("prDel")) + '">' + icon("trash", 14) + "</button></div>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr><th>' + esc(prL("prSupplier")) + "</th><th>" + esc(prL("prUnit")) + "</th><th>" + esc(prL("prLead")) + "</th><th>" + esc(prL("prLanded")) + "</th><th>" + esc(prL("prFreight")) + "</th><th></th></tr></thead><tbody>" +
    prQuoteRows(r) + "</tbody></table></div>" + gap + one +
    '<div class="grid g5" style="gap:8px;margin-top:10px">' +
    '<label class="small">' + esc(prL("prSupplier")) + '<input class="input" id="pr_q_sup_' + esc(r.id) + '" placeholder="' + esc(prL("prSupplierPh")) + '"></label>' +
    '<label class="small">' + esc(prL("prUnit")) + '<input class="input" id="pr_q_unit_' + esc(r.id) + '" type="number" min="0" step="0.01" placeholder="0"></label>' +
    '<label class="small">' + esc(prL("prQty")) + '<input class="input" id="pr_q_qty_' + esc(r.id) + '" type="number" min="0" placeholder="0"></label>' +
    '<label class="small">' + esc(prL("prDisc")) + '<input class="input" id="pr_q_disc_' + esc(r.id) + '" type="number" min="0" placeholder="0"></label>' +
    '<label class="small">' + esc(prL("prTax")) + '<input class="input" id="pr_q_tax_' + esc(r.id) + '" type="number" min="0" placeholder="0"></label>' +
    "</div><div class=\"grid g3\" style=\"gap:8px;margin-top:8px\">" +
    '<label class="small">' + esc(prL("prFreight")) + '<input class="input" id="pr_q_fr_' + esc(r.id) + '" type="number" min="0" placeholder="0"></label>' +
    '<label class="small">' + esc(prL("prLead")) + '<input class="input" id="pr_q_lead_' + esc(r.id) + '" type="number" min="0" placeholder="0"></label>' +
    '<div style="display:flex;align-items:flex-end"><button class="btn btn-primary" data-act="pr-add-quote" data-id="' + esc(r.id) + '">' + esc(prL("prAddQuote")) + "</button></div></div></section>";
}

function prOrderRow(o) {
  const st = PRX.orderState(o, prToday());
  const chip = st.state === "complete" ? "b-ok" : st.state === "late" ? "b-danger" : st.state === "partial" ? "b-warn" : "b-muted";
  return "<tr><td>" + esc(o.code || o.id) + "</td><td>" + esc(o.supplier || "-") + '</td><td class="small"><bdi dir="ltr">' + esc(prMoney(o.value)) + '</bdi></td><td class="small"><bdi dir="ltr">' + esc(String(st.received) + "/" + String(st.qty)) +
    '</bdi></td><td><span class="badge ' + chip + '">' + esc(prL("prSt_" + st.state)) + "</span></td><td class=\"small muted\"><bdi dir=\"ltr\">" + esc(st.due || "-") + "</bdi></td>" +
    '<td class="row" style="gap:6px;align-items:center"><input class="input" id="pr_recv_' + esc(o.id) + '" type="number" min="0" style="width:80px" placeholder="' + esc(String(st.outstanding)) + '">' +
    '<button class="btn btn-ghost btn-sm" data-act="pr-recv" data-id="' + esc(o.id) + '">' + esc(prL("prSaveRecv")) + "</button>" +
    '<button class="btn-quiet" data-act="pr-del-order" data-id="' + esc(o.id) + '" aria-label="' + esc(prL("prDel")) + '">' + icon("trash", 14) + "</button></td></tr>";
}

function prSupplierCard(s) {
  const d = prData();
  const sc = PRX.scoreSupplier(s.name, d.requests, d.orders);
  const line = sc.scored ? esc(prL("prScore") + " " + sc.score + " · " + prL("prOnTime") + " " + (sc.onTimeRate === null ? "-" : sc.onTimeRate + "%") + " · " + prL("prLead") + " " + (sc.leadDays === null ? "-" : sc.leadDays)) : esc(prL("prNoHistory"));
  return '<section class="card" style="padding:14px;margin-top:10px"><div class="row-between" style="gap:8px;align-items:flex-start"><div><div style="font-weight:600">' + esc(s.name) + '</div><div class="small muted">' + esc((s.category || "-") + " · " + (s.email || s.phone || prL("prNoContact"))) + '</div><div class="small" style="margin-top:4px">' + line + "</div></div>" +
    '<button class="btn-quiet" data-act="pr-del-sup" data-id="' + esc(s.id) + '" aria-label="' + esc(prL("prDel")) + '">' + icon("trash", 14) + "</button></div></section>";
}

function viewProcurement() {
  const d = prData();
  const head = '<div class="page-head"><div><h1>' + esc(prL("prTitle")) + '</h1><p class="sub">' + esc(prL("prSub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="pr-new-req">' + icon("cube", 15) + esc(prL("prNewReq")) + "</button>" +
    '<button class="btn btn-ghost" data-act="pr-new-sup">' + icon("users", 15) + esc(prL("prNewSup")) + "</button></div></div>";
  const tabs = '<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">' + prTabBtn("orders", prL("prTabOrders")) + prTabBtn("requests", prL("prTabRequests")) + prTabBtn("suppliers", prL("prTabSuppliers")) + "</div>";
  let body = "";
  if (prTab() === "orders") {
    body = d.orders.length ? '<div class="table-wrap" style="margin-top:12px"><table class="table"><thead><tr><th>' + esc(prL("prCode")) + "</th><th>" + esc(prL("prSupplier")) + "</th><th>" + esc(prL("prValue")) + "</th><th>" + esc(prL("prReceived")) + "</th><th>" + esc(prL("prState")) + "</th><th>" + esc(prL("prDue")) + "</th><th></th></tr></thead><tbody>" +
      d.orders.map(prOrderRow).join("") + "</tbody></table></div>"
      : '<div class="note" style="margin-top:12px">' + icon("cube", 15) + "<span>" + esc(prL("prNoOrders")) + "</span></div>";
  } else if (prTab() === "requests") {
    body = d.requests.length ? d.requests.map(prRequestCard).join("") : '<div class="note" style="margin-top:12px">' + icon("cube", 15) + "<span>" + esc(prL("prNoRequests")) + "</span></div>";
  } else {
    body = (d.suppliers.length ? d.suppliers.map(prSupplierCard).join("") : '<div class="note" style="margin-top:12px">' + icon("users", 15) + "<span>" + esc(prL("prNoSuppliers")) + "</span></div>");
  }
  const supForm = UI.prSupDraft ? '<section class="card" style="padding:14px;margin-top:12px"><div class="grid g4" style="gap:8px">' +
    '<label class="small">' + esc(prL("prName")) + '<input class="input" id="pr_sup_name" placeholder="' + esc(prL("prSupplierPh")) + '"></label>' +
    '<label class="small">' + esc(prL("prEmail")) + '<input class="input" id="pr_sup_email" type="email" placeholder="name@example.com"></label>' +
    '<label class="small">' + esc(prL("prPhone")) + '<input class="input" id="pr_sup_phone" placeholder="+20..."></label>' +
    '<label class="small">' + esc(prL("prCategory")) + '<input class="input" id="pr_sup_cat" placeholder="' + esc(prL("prCategoryPh")) + '"></label></div>' +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-primary" data-act="pr-save-sup">' + esc(prL("prSave")) + '</button><button class="btn btn-ghost" data-act="pr-cancel-sup">' + esc(prL("prCancel")) + "</button></div></section>" : "";
  const reqForm = UI.prReqDraft ? '<section class="card" style="padding:14px;margin-top:12px"><div class="grid g4" style="gap:8px">' +
    '<label class="small">' + esc(prL("prCode")) + '<input class="input" id="pr_req_code" placeholder="PR-001"></label>' +
    '<label class="small">' + esc(prL("prTitleField")) + '<input class="input" id="pr_req_title" placeholder="' + esc(prL("prTitlePh")) + '"></label>' +
    '<label class="small">' + esc(prL("prNeedBy")) + '<input class="input" id="pr_req_need" type="date"></label>' +
    '<div style="display:flex;align-items:flex-end"><button class="btn btn-primary" data-act="pr-save-req">' + esc(prL("prSave")) + "</button></div></div>" +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-ghost" data-act="pr-cancel-req">' + esc(prL("prCancel")) + "</button></div></section>" : "";
  const rk = PRX.risks(d.suppliers, d.orders, d.requests, prToday());
  const riskBox = rk.length ? '<div class="note warn" style="margin-top:10px">' + icon("alert", 15) + "<span>" + rk.map(function (r) {
    return esc(prL("prRisk_" + r.k) + (r.supplier ? " — " + r.supplier : "") + (r.detail ? " (" + r.detail + ")" : ""));
  }).join(" · ") + "</span></div>" : "";
  return head + prStats() + riskBox + tabs + supForm + reqForm + body;
}

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el || String(el.dataset.act).indexOf("pr-") !== 0) return;
  const act = el.dataset.act, id = el.dataset.id || "";
  e.preventDefault();
  const d = prData();
  if (act === "pr-tab") { UI.prTab = el.dataset.tab || "orders"; renderPage(); return; }
  if (act === "pr-new-sup") { UI.prSupDraft = true; renderPage(); return; }
  if (act === "pr-cancel-sup") { UI.prSupDraft = false; renderPage(); return; }
  if (act === "pr-new-req") { UI.prReqDraft = true; renderPage(); return; }
  if (act === "pr-cancel-req") { UI.prReqDraft = false; renderPage(); return; }
  if (act === "pr-save-sup") {
    const name = prVal("#pr_sup_name");
    if (!name) { toast(prL("prNeedName"), "err"); return; }
    d.suppliers.push({ id: uid("sup"), name: name, email: prVal("#pr_sup_email"), phone: prVal("#pr_sup_phone"), category: prVal("#pr_sup_cat") });
    UI.prSupDraft = false; prSave(); toast(prL("prSaved"), "ok"); return;
  }
  if (act === "pr-save-req") {
    const title = prVal("#pr_req_title");
    if (!title) { toast(prL("prNeedTitle"), "err"); return; }
    d.requests.push({ id: uid("req"), code: prVal("#pr_req_code") || ("PR-" + (d.requests.length + 1)), title: title, needBy: prVal("#pr_req_need"), quotes: [] });
    UI.prReqDraft = false; UI.prTab = "requests"; prSave(); toast(prL("prSaved"), "ok"); return;
  }
  if (act === "pr-add-quote") {
    const r = d.requests.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    const sup = prVal("#pr_q_sup_" + id), unit = prNum("#pr_q_unit_" + id), qty = prNum("#pr_q_qty_" + id);
    if (!sup || unit <= 0 || qty <= 0) { toast(prL("prNeedQuote"), "err"); return; }
    r.quotes = r.quotes || [];
    r.quotes.push({ id: uid("q"), supplier: sup, unit: unit, qty: qty, discPct: prNum("#pr_q_disc_" + id), taxPct: prNum("#pr_q_tax_" + id), freight: prNum("#pr_q_fr_" + id), leadDays: prNum("#pr_q_lead_" + id) });
    prSave(); toast(prL("prSaved"), "ok"); return;
  }
  if (act === "pr-award") {
    const r = d.requests.filter(function (x) { return x.id === id; })[0];
    if (!r) return;
    const cmp = PRX.compare(r.quotes);
    const q = cmp.rows.filter(function (x) { return x.id === (el.dataset.q || ""); })[0] || cmp.best;
    if (!q) return;
    d.orders.push({ id: uid("po"), code: "PO-" + (d.orders.length + 1), supplier: q.supplier, requestId: r.id, value: q.total, qty: q.qty, received: 0, due: r.needBy || "", category: "", leadDays: q.leadDays });
    prSave(); toast(prL("prAwarded"), "ok"); return;
  }
  if (act === "pr-recv") {
    const o = d.orders.filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    const v = prNum("#pr_recv_" + id);
    if (v <= 0) { toast(prL("prNeedQty"), "err"); return; }
    o.received = Math.min(Number(o.qty || 0), Number(o.received || 0) + v);
    if (o.received >= Number(o.qty || 0)) o.done = prToday();
    prSave(); toast(prL("prSaved"), "ok"); return;
  }
  if (act === "pr-del-order") { d.orders = d.orders.filter(function (x) { return x.id !== id; }); prSave(); return; }
  if (act === "pr-del-req") { d.requests = d.requests.filter(function (x) { return x.id !== id; }); prSave(); return; }
  if (act === "pr-del-sup") { d.suppliers = d.suppliers.filter(function (x) { return x.id !== id; }); prSave(); return; }
});
