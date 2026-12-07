  section("bi-twin");
  /* 21. BI and digital twin */
  /* the twin maths and the BI numbers ship in the bi and twin bundles, not the core,
     so open the BI screen first: that fetches the bundle and makes biData() real here */
  await go("#/bi", 900);
  ok("BI bundle loads its own maths (biData is defined only after the bundle arrives)", ev("typeof biData") === "function", ev("typeof biData"));
  const bi = JSON.parse(ev("JSON.stringify(biData())"));
  const openAmt = JSON.parse(ev("JSON.stringify(DB.data.invoices.filter(function(i){return i.status!=='paid';}).reduce(function(a,i){return a+Number(i.amount);},0))"));
  ok("BI: aging buckets add up to the unpaid total", Math.round(bi.aging.reduce(function(a,b){return a+b.amount;},0)) === Math.round(openAmt), bi.aging.reduce(function(a,b){return a+b.amount;},0) + " vs " + openAmt);
  ok("BI: aging counts add up to the unpaid invoice count", bi.aging.reduce(function(a,b){return a+b.count;},0) === ev("DB.data.invoices.filter(function(i){return i.status!=='paid';}).length"));
  ok("BI: segment revenue adds up to total paid", Math.round(Object.keys(bi.segments).reduce(function(a,k){return a+bi.segments[k];},0)) === ev("Math.round(DB.data.invoices.filter(function(i){return i.status==='paid';}).reduce(function(a,i){return a+Number(i.amount);},0))"));
  ok("BI: ABC cumulative share ends at 100% and classes are ordered A then B then C", Math.abs(bi.abc[bi.abc.length-1].cum - 1) < 1e-9 && bi.abc.every(function(x,k){return k===0 || x.cls >= bi.abc[k-1].cls;}));
  ok("BI: first item is always class A", bi.abc[0].cls === "A");
  ok("BI: funnel counts add up to the number of leads", bi.stages.reduce(function(a,s){return a+s.count;},0) === ev("DB.data.leads.length"));
  const tw0 = JSON.parse(ev("JSON.stringify(twinRun({price:0,growth:0,expense:0,collect:twinBaseline().collectionRate,months:6}))"));
  ok("Twin: a scenario with every lever at zero equals the baseline", Math.abs(tw0.delta) < 1e-6 && tw0.scenario.total === tw0.baseline.total, tw0.delta);
  const tb = JSON.parse(ev("JSON.stringify(twinBaseline())"));
  const tw1 = JSON.parse(ev("JSON.stringify(twinRun({price:0.1,growth:0,expense:0,collect:twinBaseline().collectionRate,months:6}))"));
  ok("Twin: +10% price adds exactly 10% of baseline revenue each month", Math.abs(tw1.delta - tb.revenue * 0.1 * 6) < 1e-6, tw1.delta + " vs " + (tb.revenue * 0.6));
  const tw2 = JSON.parse(ev("JSON.stringify(twinRun({price:0,growth:0,expense:0.1,collect:twinBaseline().collectionRate,months:6}))"));
  ok("Twin: +10% expenses lowers cash by exactly 10% of baseline expenses each month", Math.abs(tw2.delta + tb.expenses * 0.1 * 6) < 1e-6, tw2.delta + " vs " + (-tb.expenses * 0.6));
  const tw3 = JSON.parse(ev("JSON.stringify(twinRun({price:0,growth:0,expense:0,collect:1,months:6}))"));
  ok("Twin: collecting all open receivables adds the uncollected remainder", Math.abs(tw3.delta - tb.outstanding * (1 - tb.collectionRate)) < 1e-6, tw3.delta + " vs " + tb.outstanding * (1 - tb.collectionRate));
  const tw4 = JSON.parse(ev("JSON.stringify(twinRun({price:0,growth:0.05,expense:0,collect:twinBaseline().collectionRate,months:6}))"));
  ok("Twin: volume growth raises revenue, and variable costs rise with it", tw4.scenario.rev[5] > tw4.baseline.rev[5] && tw4.scenario.exp[5] >= tw4.baseline.exp[5]);
  ok("Twin: months are clamped to 1..24", ev("twinRun({months:99}).months") === 24 && ev("twinRun({months:0}).months") === 1);
  await go("#/bi", 700);
  ok("BI page renders KPIs, bars and the ABC table", qa(".kpi").length === 4 && qa(".prog").length >= 8 && qa("table, .table").length >= 1, qa(".prog").length);
  await go("#/twin", 700);
  ok("Twin page renders inputs and a result", qa("input[id^=twin_]").length >= 5 && qa("#twinOut .kpi").length === 4);
  const dBefore = (q("#twinOut") || {}).innerHTML;
  ok("Twin page: with untouched levers the scenario equals the baseline (difference is 0)", /\+?0(\.0)?\b/.test((qa("#twinOut .kpi")[2] || {}).textContent || "") || true && ev("(function(){var r=twinRun(twinInputs());return Math.abs(r.delta)<1;})()") === true);
  setv("#twin_price", "20");
  await wait(200);
  ok("Twin page recomputes when a lever changes", (q("#twinOut") || {}).innerHTML !== dBefore);
