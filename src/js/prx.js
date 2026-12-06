/* ==========================================================================
   NEXORA procurement and supply chain (module 9.11). Pure functions over what
   the user records: purchase requests with quotes, purchase orders, suppliers.

   Real here: quotes compared on landed cost (unit price x quantity, less
   discount, plus tax on the net, plus freight) rather than unit price alone;
   delivery tracked as complete, partial, late or open with the outstanding
   quantity; spend split by supplier and category with a concentration index
   (HHI); suppliers scored on their own history; supplier risks named.

   Ceiling: supplier quotes arrive from outside (email or a supplier portal) and
   purchasing/payment system integration needs a server. Nothing here invents a
   price, a delivery or a supplier rating that was not recorded.

   No DOM, no storage, no network: the screen formats what this returns and node
   runs the same code in the tests.
   ========================================================================== */
const PRX = (function () {
  "use strict";

  function num(v) { const n = Number(v); return isFinite(n) ? n : 0; }
  function money(v) { return Math.round(num(v) * 100) / 100; }
  function pct(part, whole) { return whole ? Math.round((part / whole) * 1000) / 10 : 0; }
  function day(v) { return String(v || "").slice(0, 10); }

  /* What a quote really costs: unit price times quantity, less the discount,
     plus tax on the net, plus freight. The unit price alone hides freight and
     discount, which is how the cheaper-looking quote ends up the expensive one. */
  function landed(q) {
    const unit = num(q && q.unit), qty = num(q && q.qty);
    const gross = unit * qty;
    const disc = Math.min(100, Math.max(0, num(q && q.discPct)));
    const net = gross - (gross * disc) / 100;
    const tax = (net * Math.min(100, Math.max(0, num(q && q.taxPct)))) / 100;
    const freight = num(q && q.freight);
    return { gross: money(gross), net: money(net), tax: money(tax), freight: money(freight), total: money(net + tax + freight) };
  }

  /* Compare the quotes on one request. The winner is the lowest landed cost,
     never the lowest unit price; the gap to the next quote is given in money and
     percent, and the fastest quote is named separately because speed and cost
     are different questions. */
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
      /* a one-quote request is not a comparison, and saying so is the honest read */
      problem: rows.length === 1 ? "one" : ""
    };
  }

  /* Delivery state of one order against today: what is still outstanding and
     whether it is late. Nothing is assumed to have arrived. */
  function orderState(o, today) {
    const qty = num(o && o.qty), got = Math.min(qty, num(o && o.received));
    const out = Math.max(0, money(qty - got));
    const due = day(o && o.due);
    const late = out > 0 && !!due && !!today && due < day(today);
    const state = out <= 0 ? "complete" : late ? "late" : got > 0 ? "partial" : "open";
    return { qty: qty, received: got, outstanding: out, due: due, late: late, state: state };
  }

  /* Spend by supplier and by category, with a real concentration index: the
     Herfindahl-Hirschman index over supplier shares, 0-10000. */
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

  /* A supplier is scored on its own record: how its landed cost compared with
     the best quote on the same request, how often it delivered by the due date,
     how often the order arrived complete, and its average lead time. A supplier
     with no record is unscored, not zero - a zero would read as a bad supplier. */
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

  /* Named supplier risks, each with the figure behind it. Nothing is flagged
     without a record that shows it. */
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
