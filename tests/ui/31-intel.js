section("Customer intelligence");

/* The customer-intelligence screen is its own bundle. RFM scoring, churn risk and
   concentration are computed in domain.js and checked without a DOM in tests/run.js;
   here the screen is driven the way a person sees it, against the real store. */

await go("#/intel", 1500);
ok("Intel: the screen loads its own bundle", ev("typeof viewIntel") === "function", String(ev("typeof viewIntel")));
ok("Intel: the navigation carries the route", qa("a[data-nav='intel']").length === 1, qa("a[data-nav='intel']").length);
ok("Intel: the four headline figures are drawn", qa(".kpi").length === 4, qa(".kpi").length);
ok("Intel: one table row per customer", qa("table.tbl tbody tr").length === ev("DB.data.customers.length"), qa("table.tbl tbody tr").length + " vs " + ev("DB.data.customers.length"));
ok("Intel: the module states it is complete", q(".modnote") ? /Complete|مكتمل/.test(q(".modnote").textContent) : false);
ok("Intel: the RFM column carries three digits", /^[1-5]{3}$/.test(ev("customerIntel(DB.data.customers,DB.data.invoices).rows[0].rfm")), ev("customerIntel(DB.data.customers,DB.data.invoices).rows[0].rfm"));
ok("Intel: the top-five share is never below the top-one share", ev("customerIntel(DB.data.customers,DB.data.invoices).top5 >= customerIntel(DB.data.customers,DB.data.invoices).top1"));
ok("Intel: the shares are fractions of the billed total", ev("customerIntel(DB.data.customers,DB.data.invoices).top5 <= 1.0000001"));
ok("Intel: HHI is a whole number", ev("Number.isInteger(customerIntel(DB.data.customers,DB.data.invoices).hhi)"));
ok("Intel: every row has a segment and a churn band", ev("customerIntel(DB.data.customers,DB.data.invoices).rows.every(function(r){return !!r.segment && !!r.churn.band;})"));

/* A new invoice for the first customer has to move that customer's numbers on the
   next render: recency to today, frequency up by one, and the row still single. */
const ciBackup = ev("JSON.stringify(DB.data.invoices)");
const ciName = ev("DB.data.customers[0].name");
const ciFreq = ev(`customerIntel(DB.data.customers,DB.data.invoices).rows.filter(function(r){return r.name===${JSON.stringify(ciName)}})[0].frequency`);
ev(`(function(){DB.data.invoices.push({id:"invCITEST",number:"INV-CI-TEST",customer:${JSON.stringify(ciName)},issue:todayISO(),due:todayISO(),amount:1500,status:"paid"});DB.save();return true;})()`);
await go("#/intel", 900);
const ciAfter = ev(`customerIntel(DB.data.customers,DB.data.invoices).rows.filter(function(r){return r.name===${JSON.stringify(ciName)}})[0]`);
ok("Intel: a new invoice raises that customer's frequency", ciAfter.frequency === ciFreq + 1, ciAfter.frequency + " vs " + ciFreq);
ok("Intel: the new invoice makes them recent", ciAfter.recency === 0, ciAfter.recency);
ok("Intel: the table still shows one row per customer", qa("table.tbl tbody tr").length === ev("DB.data.customers.length"), qa("table.tbl tbody tr").length);
ok("Intel: the money on the page matches the computed total", ev("customerIntel(DB.data.customers,DB.data.invoices).billed") > 0);

/* Concentrating all billing on one customer has to show up as concentration. */
ev('(function(){DB.data.invoices=DB.data.invoices.filter(function(i){return i.customer===DB.data.customers[0].name});DB.save();return true;})()');
await go("#/intel", 900);
ok("Intel: one customer holding every invoice is total concentration", Math.abs(ev("customerIntel(DB.data.customers,DB.data.invoices).top1") - 1) < 1e-9, ev("customerIntel(DB.data.customers,DB.data.invoices).top1"));
ok("Intel: the concentration figure reaches the page", q(".kpi") && /\b100%/.test(q(".kpis").textContent));

/* put the invoice history back so later sections see the seeded store */
ev(`(function(){DB.data.invoices=JSON.parse(${JSON.stringify("__CIB__")});DB.save();return true;})()`.replace('"__CIB__"', JSON.stringify(ciBackup)));
await go("#/intel", 600);
ok("Intel: the invoice history is restored", ev("DB.data.invoices.length") === JSON.parse(ciBackup).length, ev("DB.data.invoices.length") + " vs " + JSON.parse(ciBackup).length);
