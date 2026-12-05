section("Ledger");

/* The ledger screen is a lazy bundle, and every number on it comes from Ledger.report().
   These assertions recompute the expected figures from the stored invoices and expenses,
   so a change in the posting rules shows up here instead of being trusted. */

await go("#/ledger", 1200);
ok("Ledger: the screen loads its own bundle", ev("typeof viewLedger") === "function", String(ev("typeof viewLedger")));
ok("Ledger: three statements are offered", qa(".tab").length === 3, qa(".tab").length + " tabs");

const rep = JSON.parse(ev("JSON.stringify(Ledger.report(Ledger.fromData(DB.data)))"));
const expRev = JSON.parse(ev("JSON.stringify(DB.data.invoices.reduce(function(a,i){return a+Number(i.amount||0);},0))"));
const expExp = JSON.parse(ev("JSON.stringify(DB.data.expenses.reduce(function(a,e){return a+Number(e.amount||0);},0))"));
const expAR = JSON.parse(ev("JSON.stringify(DB.data.invoices.filter(function(i){return i.status!=='paid';}).reduce(function(a,i){return a+Number(i.amount||0);},0))"));
const expCash = JSON.parse(ev("JSON.stringify(DB.data.invoices.filter(function(i){return i.status==='paid';}).reduce(function(a,i){return a+Number(i.amount||0);},0) - DB.data.expenses.reduce(function(a,e){return a+Number(e.amount||0);},0))"));

ok("Ledger: total debits equal total credits", Math.abs(rep.tb.debit - rep.tb.credit) < 0.01, rep.tb.debit + " vs " + rep.tb.credit);
ok("Ledger: revenue equals every invoice raised", Math.abs(rep.revenue - expRev) < 0.01, rep.revenue + " vs " + expRev);
ok("Ledger: expenses equal the expense records", Math.abs(rep.expense - expExp) < 0.01, rep.expense + " vs " + expExp);
ok("Ledger: net profit is revenue minus expenses", Math.abs(rep.net - (expRev - expExp)) < 0.01, rep.net);
ok("Ledger: the balance sheet balances", rep.balances === true, rep.assets + " vs " + (rep.liabilities + rep.equity));
const arRow = rep.tb.rows.filter(function (r) { return r.code === "1100"; })[0];
ok("Ledger: receivables equal the unpaid invoices", Math.abs(arRow.balance - expAR) < 0.01, arRow.balance + " vs " + expAR);
const cashRow = rep.tb.rows.filter(function (r) { return r.code === "1000"; })[0];
ok("Ledger: cash equals receipts minus expenses", Math.abs(cashRow.balance - expCash) < 0.01, cashRow.balance + " vs " + expCash);

/* the screen itself */
const usedAccounts = rep.tb.rows.filter(function (r) { return r.debit || r.credit; }).length;
ok("Ledger: the trial balance lists the accounts in use", qa(".card .row-between").length >= usedAccounts, qa(".card .row-between").length + " rows");
ok("Ledger: the balance is shown as balanced", qa(".badge.b-ok").length >= 1, qa(".badge.b-ok").length + " badges");
await go("#/ledger/pl", 600);
ok("Ledger: the profit and loss tab renders", qa(".tab.is-active").length === 1 && qa(".card .row-between").length >= 3, qa(".card .row-between").length + " lines");
await go("#/ledger/bs", 600);
ok("Ledger: the balance sheet tab renders and balances", qa(".card .row-between").length >= 3 && qa(".badge.b-ok").length >= 1);

/* a wrong entry is refused rather than posted with a plug */
const badEntry = JSON.parse(ev('JSON.stringify(Ledger.entry("2026-01-01","x",[{code:"1000",debit:10},{code:"4000",credit:9}]))'));
ok("Ledger: an unbalanced entry is refused", badEntry.ok === false && badEntry.reason === "unbalanced", JSON.stringify(badEntry));
const unknownEntry = JSON.parse(ev('JSON.stringify(Ledger.entry("2026-01-01","x",[{code:"9999",debit:10},{code:"4000",credit:10}]))'));
ok("Ledger: an entry against an unknown account is refused", unknownEntry.ok === false && unknownEntry.reason === "unknown-account", JSON.stringify(unknownEntry));

await go("#/dashboard", 400);
