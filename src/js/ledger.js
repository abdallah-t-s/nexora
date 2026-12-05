/* ============ NEXORA double-entry ledger ============
   Every business event that touches money is posted twice: a debit and a matching credit.
   Nothing here invents a balance. The trial balance, the profit and loss and the balance
   sheet are all derived from the posted entries, and an entry that does not balance is
   refused instead of being posted with a plug.

   The chart of accounts is deliberately small and fixed. A real deployment would let the
   owner edit it, which needs a server (see docs/SEAMS.md). */
const Ledger = (function () {
  const ACCOUNTS = [
    { code: "1000", name: "النقدية والبنك", nameEn: "Cash and bank", type: "asset" },
    { code: "1100", name: "العملاء (مدينون)", nameEn: "Accounts receivable", type: "asset" },
    { code: "1200", name: "المخزون", nameEn: "Inventory", type: "asset" },
    { code: "1500", name: "أصول ثابتة", nameEn: "Fixed assets", type: "asset" },
    { code: "2000", name: "الموردون (دائنون)", nameEn: "Accounts payable", type: "liability" },
    { code: "2100", name: "ضريبة مستحقة", nameEn: "Tax payable", type: "liability" },
    { code: "3000", name: "رأس المال", nameEn: "Owner equity", type: "equity" },
    { code: "4000", name: "الإيرادات", nameEn: "Revenue", type: "income" },
    { code: "5000", name: "تكلفة المبيعات", nameEn: "Cost of sales", type: "expense" },
    { code: "6000", name: "مصروفات تشغيل", nameEn: "Operating expenses", type: "expense" }
  ];
  const byCode = {};
  ACCOUNTS.forEach(function (a) { byCode[a.code] = a; });
  const round2 = function (n) { return Math.round(Number(n || 0) * 100) / 100; };

  /* Build a checked entry. Returns {ok:true, entry} or {ok:false, reason}. */
  function entry(date, memo, lines, ref) {
    const clean = (lines || []).filter(function (l) { return Number(l.debit || 0) || Number(l.credit || 0); });
    if (!clean.length) return { ok: false, reason: "empty" };
    const unknown = clean.filter(function (l) { return !byCode[l.code]; }).map(function (l) { return l.code; });
    if (unknown.length) return { ok: false, reason: "unknown-account", codes: unknown };
    const debit = round2(clean.reduce(function (a, l) { return a + Number(l.debit || 0); }, 0));
    const credit = round2(clean.reduce(function (a, l) { return a + Number(l.credit || 0); }, 0));
    if (Math.abs(debit - credit) > 0.005) return { ok: false, reason: "unbalanced", debit: debit, credit: credit };
    return {
      ok: true,
      entry: {
        date: date, memo: memo, ref: ref || "",
        lines: clean.map(function (l) { return { code: l.code, debit: round2(l.debit), credit: round2(l.credit) }; })
      }
    };
  }

  /* Turn the stored records into postings: an invoice is revenue on credit, a paid invoice
     is cash against the receivable, an expense is an operating cost paid from cash. */
  function fromData(data) {
    const out = [];
    const push = function (r) { if (r && r.ok && r.entry) out.push(r.entry); };
    (data.invoices || []).forEach(function (inv) {
      const amount = round2(inv.amount);
      if (!amount) return;
      push(entry(inv.date, "invoice " + (inv.number || inv.id), [
        { code: "1100", debit: amount },
        { code: "4000", credit: amount }
      ], inv.id));
      if (inv.status === "paid") {
        push(entry(inv.paidAt || inv.date, "receipt " + (inv.number || inv.id), [
          { code: "1000", debit: amount },
          { code: "1100", credit: amount }
        ], inv.id));
      }
    });
    (data.expenses || []).forEach(function (ex) {
      const amount = round2(ex.amount);
      if (!amount) return;
      push(entry(ex.date, "expense " + (ex.category || ""), [
        { code: "6000", debit: amount },
        { code: "1000", credit: amount }
      ], ex.id));
    });
    return out;
  }

  function trialBalance(entries) {
    const rows = ACCOUNTS.map(function (a) {
      return { code: a.code, name: a.name, nameEn: a.nameEn, type: a.type, debit: 0, credit: 0 };
    });
    const idx = {};
    rows.forEach(function (r) { idx[r.code] = r; });
    (entries || []).forEach(function (e) {
      (e.lines || []).forEach(function (l) {
        const r = idx[l.code];
        if (!r) return;
        r.debit = round2(r.debit + Number(l.debit || 0));
        r.credit = round2(r.credit + Number(l.credit || 0));
      });
    });
    const debit = round2(rows.reduce(function (a, r) { return a + r.debit; }, 0));
    const credit = round2(rows.reduce(function (a, r) { return a + r.credit; }, 0));
    rows.forEach(function (r) { r.balance = round2(r.debit - r.credit); });
    return { rows: rows, debit: debit, credit: credit, balanced: Math.abs(debit - credit) < 0.005 };
  }

  /* Profit and loss, and the balance sheet built from the same postings. */
  function report(entries) {
    const tb = trialBalance(entries);
    const total = function (type, side) {
      return round2(tb.rows.filter(function (r) { return r.type === type; }).reduce(function (a, r) {
        return a + (side === "credit" ? r.credit - r.debit : r.debit - r.credit);
      }, 0));
    };
    const revenue = total("income", "credit");
    const expense = total("expense", "debit");
    const net = round2(revenue - expense);
    const assets = total("asset", "debit");
    const liabilities = total("liability", "credit");
    const equity = round2(total("equity", "credit") + net);
    return {
      tb: tb, revenue: revenue, expense: expense, net: net,
      assets: assets, liabilities: liabilities, equity: equity,
      balances: Math.abs(assets - (liabilities + equity)) < 0.01
    };
  }

  return { ACCOUNTS: ACCOUNTS, account: function (code) { return byCode[code] || null; }, entry: entry, fromData: fromData, trialBalance: trialBalance, report: report };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Ledger;
