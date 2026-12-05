  section("finance");
  /* 5. finance mark paid */
  await go("#/finance/invoices");
  const invId = ev("(DB.data.invoices.find(i=>i.status!=='paid')||{}).id");
  click('[data-act="pay"][data-id="' + invId + '"]');
  await wait(250);
  ok("Finance: mark invoice paid", ev("DB.data.invoices.find(i=>i.id==='" + invId + "').status") === "paid");
  await go("#/finance/cash");
  ok("Finance: cash flow chart drawn", qa(".card svg").length >= 1);
  /* revenue, expense, profit and receivable shown on the page equal independent sums */
  const fin0 = JSON.parse(ev("JSON.stringify(businessTotals())"));
  const expectRev = ev("(function(){var ms=moneySeries(6);return ms.rev.reduce(function(a,b){return a+b;},0);})()");
  ok("Finance: totals revenue equals the sum of paid invoices over six months", Math.abs(fin0.revenue - expectRev) < 1e-6, fin0.revenue + " vs " + expectRev);
  ok("Finance: profit equals revenue minus expenses", Math.abs(fin0.profit - (fin0.revenue - fin0.expenses)) < 1e-6);
  const recvIndep = ev("DB.data.invoices.filter(function(i){return i.status==='sent'||i.status==='overdue';}).reduce(function(a,i){return a+Number(i.amount);},0)");
  ok("Finance: receivable equals the sum of sent and overdue invoices", Math.abs(fin0.receivable - recvIndep) < 1e-6, fin0.receivable + " vs " + recvIndep);
  /* create an expense through the form */
  await go("#/finance/expenses");
  click('[data-act="new"][data-schema="expenses"]'); await wait(200);
  setv('#overlay input[name="vendor"]', "مورد اختبار");
  setv('#overlay input[name="amount"]', "1000");
  setv('#overlay input[name="date"]', ev("todayISO()"));
  click("#overlay [data-submit]"); await wait(250);
  const fin1 = JSON.parse(ev("JSON.stringify(businessTotals())"));
  ok("Finance: a new expense raises total expenses by exactly its amount", Math.abs(fin1.expenses - fin0.expenses - 1000) < 1e-6, fin1.expenses - fin0.expenses);
  ok("Finance: the expense record carries tenant fields", ev("DB.data.expenses.filter(function(e){return e.vendor==='مورد اختبار';}).every(function(e){return !!e.company_id;})") === true);
  /* create a paid invoice through the form */
  await go("#/finance/invoices");
  click('[data-act="new"][data-schema="invoices"]'); await wait(200);
  setv('#overlay input[name="number"]', "INV-TEST-1");
  setv('#overlay input[name="amount"]', "5000");
  setv('#overlay input[name="issue"]', ev("todayISO()"));
  setv('#overlay select[name="status"]', "paid");
  click("#overlay [data-submit]"); await wait(250);
  const fin2 = JSON.parse(ev("JSON.stringify(businessTotals())"));
  ok("Finance: a new paid invoice raises revenue by exactly its amount", Math.abs(fin2.revenue - fin1.revenue - 5000) < 1e-6, fin2.revenue - fin1.revenue);
  ok("Finance: the invoice list shows the new invoice number", D().body.innerText.indexOf("INV-TEST-1") > -1);
  const invN = ev("DB.data.invoices.length");
  click('[data-act="new"][data-schema="invoices"]'); await wait(200);
  click("#overlay [data-submit]"); await wait(250);
  ok("Finance: a required field blocks an empty invoice and keeps the form open", ev("DB.data.invoices.length") === invN && !!q("#overlay input[name='number']"), ev("DB.data.invoices.length") + " vs " + invN);
  ev("closeModal()");
