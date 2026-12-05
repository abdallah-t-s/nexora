section("Digital twin");

/* The twin screen is its own bundle. The lever maths is checked without a DOM in
   tests/run.js; here the screen is driven through its fields and buttons. */

await go("#/twin", 1500);
ok("Twin: the screen loads its own bundle", ev("typeof viewTwin") === "function", String(ev("typeof viewTwin")));
ok("Twin: the four levers and the month field are drawn", qa("input[id^='twin_']").length === 5, qa("input[id^='twin_']").length);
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
