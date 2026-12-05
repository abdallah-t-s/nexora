section("Risk register");

/* The risk screen is its own bundle. The scoring, the matrix and the money exposure are
   computed in domain.js and tested without a DOM in tests/run.js; here the screen is
   driven the way a person drives it, through the shared record form. */

await go("#/risk", 1500);
ok("Risk: the screen loads its own bundle", ev("typeof viewRisk") === "function", String(ev("typeof viewRisk")));
ok("Risk: the navigation carries the risk route", qa("a[data-nav='risk']").length === 1, qa("a[data-nav='risk']").length);
ok("Risk: the four headline figures are drawn", qa(".kpi").length === 4, qa(".kpi").length);
ok("Risk: the matrix draws all 25 cells", qa("table.tbl tbody td").length >= 25, qa("table.tbl tbody td").length);

const riskBefore = ev("(DB.data.risks||[]).length");
click("[data-act='new'][data-schema='risks']");
await wait(350);
ok("Risk: the new-risk form opens", !!q("[data-submit]"));
if (q("[data-submit]")) {
  setv("input[name='title']", "انقطاع مورد رئيسي");
  setv("select[name='category']", "ops");
  setv("input[name='likelihood']", "5");
  setv("input[name='impact']", "4");
  setv("input[name='cost']", "60000");
  setv("input[name='owner']", "كريم فؤاد");
  click("[data-submit]");
  await wait(400);
  ok("Risk: the form stores one risk", ev("(DB.data.risks||[]).length") === riskBefore + 1, ev("(DB.data.risks||[]).length") + " vs " + riskBefore);
}

const stored = ev("(DB.data.risks.filter(function(r){return r.title==='انقطاع مورد رئيسي'})[0]||{})");
const score = ev("riskScore((DB.data.risks.filter(function(r){return r.title==='انقطاع مورد رئيسي'})[0]||{}))");
ok("Risk: the stored risk scores 20 and lands in the critical band", score === 20 && ev("riskBand(20)") === "critical", String(score));
ok("Risk: expected exposure is cost weighted by likelihood", ev("riskExpected((DB.data.risks.filter(function(r){return r.title==='انقطاع مورد رئيسي'})[0]||{}))") === 60000);
ok("Risk: the risk carries a tenant stamp", ev("!!(DB.data.risks.filter(function(r){return r.title==='انقطاع مورد رئيسي'})[0]||{}).company_id") === true);

await go("#/risk", 1000);
ok("Risk: the register lists the new risk", q("body").textContent.indexOf("انقطاع مورد رئيسي") > -1);
ok("Risk: the critical count reaches the page", ev("riskStats(DB.data.risks).band.critical") >= 1);

/* closing a risk takes it out of the live figures but keeps it in the register */
const closedId = ev("DB.data.risks.filter(function(r){return r.title==='انقطاع مورد رئيسي'})[0].id");
const liveBefore = ev("riskStats(DB.data.risks).live");
ev(`(function(){var r=DB.data.risks.filter(function(x){return x.id==='${closedId}'})[0];r.status='closed';DB.save();return true;})()`);
ok("Risk: a closed risk leaves the live count", ev("riskStats(DB.data.risks).live") === liveBefore - 1, ev("riskStats(DB.data.risks).live") + " vs " + liveBefore);
ok("Risk: a closed risk is still in the register", ev(`(DB.data.risks||[]).filter(function(r){return r.id==='${closedId}'}).length`) === 1);
ok("Risk: a closed risk is not counted in the matrix", ev("riskMatrix(DB.data.risks).reduce(function(s,r){return s+r.cells.reduce(function(a,c){return a+c.count;},0);},0)") === ev("riskStats(DB.data.risks).live"));
