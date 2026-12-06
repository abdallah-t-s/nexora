section("Innovation: ideas, scoring, initiatives, experiments, results, projects");

/* Module 9.12 on screen. The rules are in ilx.js and already tested in node; this
   drives the screen with real records. */
ev("(function(){DB.data.innovation={ideas:[],experiments:[]};return 1})()");
await go("#/innovation", 900);
await waitFor(() => !!q("[data-act='in-add']"), 20000);
ok("Innovation: the sidebar has the innovation item", qa(".nav-item[data-nav='innovation']").length === 1);
ok("Innovation: the module names its real ceiling instead of promising market research", /بحث السوق|market research/i.test(D().body.innerText) && /سيرفر|server/i.test(D().body.innerText));

setv("#inTitle", "تغليف أسرع للطلبات");
setv("#inExpected", "توفير 3 ساعات يومياً");
setv("#inOwner", "سارة");
setv("#inImpact", "5");
setv("#inEffort", "2");
setv("#inFit", "5");
setv("#inSpeed", "4");
click("[data-act='in-add']");
await waitFor(() => ev("(DB.data.innovation.ideas||[]).length") === 1, 8000);
ok("Innovation: an idea is recorded with its owner and its four ratings", ev("(DB.data.innovation.ideas||[]).length") === 1 && ev("(DB.data.innovation.ideas||[])[0].impact") === 5 && /تغليف أسرع للطلبات/.test(D().body.innerText));
ok("Innovation: the weighted score is shown on the idea, not hidden in the engine", /93/.test(D().body.innerText));

/* a high-effort idea scores lower than the same idea with less effort */
setv("#inTitle", "شراء ماكينة جديدة");
setv("#inImpact", "5");
setv("#inEffort", "5");
setv("#inFit", "5");
setv("#inSpeed", "4");
click("[data-act='in-add']");
await waitFor(() => ev("(DB.data.innovation.ideas||[]).length") === 2, 8000);
ok("Innovation: a high effort lowers the score of an otherwise equal idea", ev("ILX.score(DB.data.innovation.ideas[1]).score") < ev("ILX.score(DB.data.innovation.ideas[0]).score"));

const inFirstId = ev("(DB.data.innovation.ideas||[])[0].id");
click("[data-act='in-stage'][data-stage='approved'][data-id='" + inFirstId + "']");
await waitFor(() => ev("(DB.data.innovation.ideas||[])[0].stage") === "approved", 8000);
ok("Innovation: an idea is approved on the record, not just on the screen", ev("(DB.data.innovation.ideas||[])[0].stage") === "approved");

click("[data-act='in-convert'][data-id='" + inFirstId + "']");
await waitFor(() => ev("(DB.data.projects||[]).filter(function(p){return p.ideaId==='" + inFirstId + "'}).length") === 1, 8000);
ok("Innovation: an approved idea becomes a real project record on the projects screen", ev("(DB.data.projects||[]).filter(function(p){return p.ideaId==='" + inFirstId + "'})[0].name") === "تغليف أسرع للطلبات" && ev("(DB.data.innovation.ideas||[])[0].stage") === "converted");
ok("Innovation: the project keeps the idea it came from", ev("(DB.data.projects||[]).filter(function(p){return p.ideaId==='" + inFirstId + "'})[0].ideaId") === inFirstId);

click("[data-act='in-tab'][data-tab='experiments']");
await waitFor(() => !!q("#inExTitle"), 8000);
await waitFor(() => !!q("#inExTitle"), 8000);
setv("#inExTitle", "تجربة التغليف بالساعة");
setv("#inExMetric", "زمن التغليف بالدقيقة");
setv("#inExEnd", "2099-01-01");
ev("(function(){var c=document.getElementById('inExLower');c.checked=true;return 1})()");
click("[data-act='in-ex-add']");
await waitFor(() => ev("(DB.data.innovation.experiments||[]).length") === 1, 8000);
ok("Innovation: an experiment is recorded with its metric and window", ev("(DB.data.innovation.experiments||[])[0].metric") === "زمن التغليف بالدقيقة" && ev("(DB.data.innovation.experiments||[])[0].lowerIsBetter") === true);

const inExId = ev("(DB.data.innovation.experiments||[])[0].id");
setv("#inBef_" + inExId, "40");
setv("#inAft_" + inExId, "32");
click("[data-act='in-ex-save'][data-id='" + inExId + "']");
await waitFor(() => ev("(DB.data.innovation.experiments||[])[0].verdict") === "worked", 8000);
ok("Innovation: the result is read in the metric's own direction, so going down is a success", ev("ILX.verdict(DB.data.innovation.experiments[0]).verdict") === "worked" && /نجحت|Worked/.test(D().body.innerText));
ok("Innovation: the change is reported as a share of where it started", ev("ILX.verdict(DB.data.innovation.experiments[0]).pct") === -20);

/* an experiment past its end with no numbers asks for a decision */
ev("(function(){DB.data.innovation.experiments.push({id:'ix_old',ideaId:DB.data.innovation.ideas[1].id,title:'تجربة قديمة',metric:'عيب',end:'2020-01-01'});DB.flush();renderPage();return 1})()");
await waitFor(() => /عدّى ميعادها|Past its end/.test(D().body.innerText), 8000);
ok("Innovation: an experiment past its end with no result asks for a decision", /عدّى ميعادها|Past its end/.test(D().body.innerText) && ev("ILX.attention(DB.data.innovation.ideas, DB.data.innovation.experiments, Date.now()).filter(function(r){return r.kind==='experiment-overdue'}).length") === 1);
ok("Innovation: the pipeline counts the real stages", ev("ILX.pipeline(DB.data.innovation.ideas, DB.data.innovation.experiments, ILX.CRITERIA).counts.converted") === 1 && /بقت مشاريع|Became projects/.test(D().body.innerText));
