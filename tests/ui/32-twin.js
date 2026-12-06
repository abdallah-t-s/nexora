section("Digital twin");

/* The twin screen is its own bundle. The lever maths is checked without a DOM in
   tests/run.js; here the screen is driven through its fields and buttons. */

await go("#/twin", 1500);
ok("Twin: the screen loads its own bundle", ev("typeof viewTwin") === "function", String(ev("typeof viewTwin")));
ok("Twin: the four levers, the month field and the structure levers are drawn", qa("input[id^='twin_']").length >= 5 && qa("#twin_hires").length === 1 && qa("#twin_branch_cost").length === 1 && qa("#twin_supplier").length === 1, qa("input[id^='twin_']").length);
ok("Twin: the lever-impact card lists four levers", qa("#twinOut .prog").length === 4, qa("#twinOut .prog").length);
const twBefore = ev("document.querySelectorAll('#twinOut .kpi')[2].textContent");
setv("#twin_price", "10");
await wait(300);
const twAfter = ev("document.querySelectorAll('#twinOut .kpi')[2].textContent");
ok("Twin: a price change moves the difference figure", twBefore !== twAfter, twBefore + " vs " + twAfter);

const twN0 = ev("(DB.data.scenarios||[]).length");
setv("#scn_name", "رفع السعر ١٠٪");
click("[data-act='twin-save']");
await wait(500);
ok("Twin: saving stores one scenario", ev("(DB.data.scenarios||[]).length") === twN0 + 1, ev("(DB.data.scenarios||[]).length") + " vs " + twN0);
ok("Twin: the scenario keeps the price lever", Math.abs(ev("DB.data.scenarios[DB.data.scenarios.length-1].inputs.price") - 0.1) < 1e-9);
ok("Twin: the scenario carries a tenant stamp", ev("!!DB.data.scenarios[DB.data.scenarios.length-1].company_id") === true);
ok("Twin: the saved list shows the scenario", q("body").textContent.indexOf("رفع السعر") > -1);

setv("#twin_price", "0");
await wait(200);
click("[data-act='twin-load']");
await wait(300);
ok("Twin: loading a scenario puts its lever back", Number(q("#twin_price").value) === 10, q("#twin_price").value);

click("[data-act='twin-del']");
await wait(500);
ok("Twin: deleting removes the scenario", ev("(DB.data.scenarios||[]).length") === twN0, ev("(DB.data.scenarios||[]).length"));

section("Digital twin: structure levers, seasonality and the estimated cost split (9.4)");
ok("Twin: with no structure levers and no seasonality the extended model equals the plain one", (function () {
  const a = JSON.parse(ev("JSON.stringify(twinRun({price:0.1,growth:0.02,expense:0.05,collect:0.5,months:6}))"));
  const b = JSON.parse(ev("JSON.stringify(twinRun2({price:0.1,growth:0.02,expense:0.05,collect:0.5,months:6}, null, {season:{enough:false,indices:new Array(12).fill(1)}, split:twinBaseline().variableShare}))"));
  return Math.abs(a.scenario.total - b.scenario.total) < 1e-6 && Math.abs(a.baseline.total - b.baseline.total) < 1e-6;
})());
ok("Twin: seasonality carries twelve indices and says whether there is enough history", ev("(function(){var s=twinSeason();return s.indices.length===12 && typeof s.enough==='boolean';})()") === true);
ok("Twin: without enough history every seasonal index is one", ev("(function(){var s=twinSeason();return s.enough ? true : s.indices.every(function(v){return v===1;});})()") === true);
ok("Twin: the cost split is estimated from the months, between 0 and 1", ev("(function(){var s=twinSplit();return s.variableShare>=0 && s.variableShare<=1 && s.rows.every(function(r){return r.beta>=0 && r.beta<=1;});})()") === true);
ok("Twin: hiring raises the cost by the number of hires times their monthly cost", (function () {
  const a = JSON.parse(ev("JSON.stringify(twinRun2({months:3}, null, {split:0.3, hires:2, hireCost:1000}))"));
  const b = JSON.parse(ev("JSON.stringify(twinRun2({months:3}, null, {split:0.3}))"));
  return Math.abs((a.scenario.total - b.scenario.total) - (-6000)) < 1e-6;
})(), String(ev("JSON.stringify(twinRun2({months:3}, null, {split:0.3, hires:2, hireCost:1000}).delta)")));
ok("Twin: a branch adds its revenue every month", (function () {
  const a = JSON.parse(ev("JSON.stringify(twinRun2({months:4}, null, {split:0.3, branchRevenue:5000}))"));
  const b = JSON.parse(ev("JSON.stringify(twinRun2({months:4}, null, {split:0.3}))"));
  return Math.abs((a.scenario.total - b.scenario.total) - 20000) < 1e-6;
})());
ok("Twin: a disruption hits only its own month", (function () {
  const r = JSON.parse(ev("JSON.stringify(twinRun2({months:6}, null, {split:0.3, disruption:{month:3, revLoss:0.5, costSpike:0.2}}))"));
  const p = JSON.parse(ev("JSON.stringify(twinRun2({months:6}, null, {split:0.3}))"));
  return r.scenario.rev[2] < p.scenario.rev[2] && Math.abs(r.scenario.rev[3] - p.scenario.rev[3]) < 1e-6;
})());
ok("Twin: a supplier change moves only the variable part of the cost", (function () {
  const a = JSON.parse(ev("JSON.stringify(twinRun2({months:3}, null, {split:0.5, supplier:0.1}))"));
  const b = JSON.parse(ev("JSON.stringify(twinRun2({months:3}, null, {split:0.5}))"));
  return a.scenario.exp[0] > b.scenario.exp[0];
})());
ok("Twin: the structure levers are on the screen", /عوامل الهيكل|Structure levers/.test((q("#page") || D().body).innerText));
ok("Twin: the screen says where the cost split comes from", /محسوبة من شهورك|estimated from your own months/.test((q("#page") || D().body).innerText));
ok("Twin: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent));
