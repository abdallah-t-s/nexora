section("Strategic planning (9.6)");

section("Strategic planning: live KPI sources and annual plans (9.6)");
ev("(function(){DB.data.objectives=[{id:'obj-x',title:'نمو',weight:1}];DB.data.kpis=[{id:'kpi-x',name:'عملاء',objectiveId:'obj-x',baseline:0,target:100,source:'customers',unit:'عميل'}];DB.data.initiatives=[{id:'ini-x',title:'حملة',objectiveId:'obj-x',budget:1000,spent:200,progress:40,end:'2026-11-01'}];DB.data.stratPlan={vision:'',start:'2026-01-01',end:'2027-12-31',annuals:[{year:'2026',budget:'500',focus:'النمو'}]};DB.save();return 1;})()");
await go("#/strategy", 1800);
ok("Strategy: a KPI with a source takes its value from the records", ev("STRATX.kpiValue(DB.data.kpis[0], {customers: DB.data.customers}).value") === ev("DB.data.customers.length"), String(ev("STRATX.kpiValue(DB.data.kpis[0], {customers: DB.data.customers}).value")));
ok("Strategy: the live value is labelled on screen", /من السجلات|from the records/.test((q("#page") || D().body).innerText) || qa(".chip").length > 0, String(qa(".chip").length));
ok("Strategy: the annual plan card computes the year from its initiatives", ev("STRATX.annualRows(DB.data.stratPlan.annuals, DB.data.initiatives)[0].planned") === 1000);
ok("Strategy: a year whose initiatives cost more than its budget is flagged", /سنين ميزانيتها|initiatives cost more/.test((q("#page") || D().body).innerText));
setv("#stAnn_kpi-x_2026", "50");
click("[data-act='st-ann-targets-save']");
await wait(700);
ok("Strategy: an annual KPI target is saved on the KPI", ev("(DB.data.kpis[0].annual||{})['2026']") === "50", String(ev("(DB.data.kpis[0].annual||{})['2026']")));
ok("Strategy: the annual gap is computed against the live value", ev("STRATX.annualGaps(DB.data.kpis, '2026', {customers: DB.data.customers})[0].met") === false);
click("[data-act='st-ann-add']");
await wait(600);
ok("Strategy: a year can be added to the annual plan", ev("(DB.data.stratPlan.annuals||[]).length") === 2, String(ev("(DB.data.stratPlan.annuals||[]).length")));
ok("Strategy: the plan save keeps the annual rows", ev("(function(){var a=document.getElementById('stVision');a.value='x';document.querySelector(\"[data-act='st-save']\").click();return (DB.data.stratPlan.annuals||[]).length;})()") === 2);

ev("(function(){DB.data.objectives=[];DB.data.kpis=[];DB.data.initiatives=[];DB.data.stratPlan={};DB.save();return 1;})()");
await go("#/dashboard", 500);
await go("#/strategy", 1800);
ok("Strategy: the screen loads its own bundle", ev("typeof viewStrategy") === "function", String(ev("typeof viewStrategy")));
ok("Strategy: the nav lists strategic planning", qa("a[href='#/strategy']").length >= 1);
ok("Strategy: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("Strategy: an empty plan says so instead of showing numbers", /مفيش خطة|No plan yet/.test((q("#page") || D().body).innerText), (q("#page") || D().body).innerText.replace(/\n+/g, " / ").slice(0, 200));

setv("#stVision", "نضاعف عدد العملاء ونقلل زمن التسليم للنص.");
setv("#stStart", "2026-01-01");
setv("#stEnd", "2026-12-31");
click("[data-act='st-save']");
await wait(600);
ok("Strategy: the vision and the window are saved with the data", /نضاعف/.test(ev("(DB.data.stratPlan||{}).vision") || "") && ev("(DB.data.stratPlan||{}).start") === "2026-01-01", String(ev("(DB.data.stratPlan||{}).start")));

click("[data-act='new'][data-schema='objectives']");
await wait(400);
setv("#overlay [name='title']", "نمو العملاء");
setv("#overlay [name='pillar']", "النمو");
setv("#overlay [name='weight']", "2");
click("#overlay [data-submit='1']");
await wait(700);
ok("Strategy: saving an objective stores it", ev("(DB.data.objectives||[]).length") === 1, String(ev("(DB.data.objectives||[]).length")));
const stObjId = ev("DB.data.objectives[0].id");

click("[data-act='new'][data-schema='kpis']");
await wait(400);
setv("#overlay [name='name']", "عدد العملاء الجدد");
setv("#overlay [name='objectiveId']", stObjId);
setv("#overlay [name='baseline']", "100");
setv("#overlay [name='target']", "200");
setv("#overlay [name='current']", "150");
setv("#overlay [name='unit']", "عميل");
click("#overlay [data-submit='1']");
await wait(700);
ok("Strategy: saving a KPI links it to the objective", ev("(DB.data.kpis||[]).length") === 1 && ev("DB.data.kpis[0].objectiveId") === stObjId, String(ev("(DB.data.kpis||[]).length")));
const stText = () => (q("#page") || D().body).innerText;
ok("Strategy: the KPI progress is computed from baseline, target and current", /50%/.test(stText()), stText().slice(0, 90));
ok("Strategy: the plan progress tile is computed, not typed", ev("STRATX.planProgress(DB.data.objectives, DB.data.kpis).progress") === 0.5, String(ev("STRATX.planProgress(DB.data.objectives, DB.data.kpis).progress")));

click("[data-act='new'][data-schema='initiatives']");
await wait(400);
setv("#overlay [name='title']", "حملة تسويق");
setv("#overlay [name='objectiveId']", stObjId);
setv("#overlay [name='budget']", "1000");
setv("#overlay [name='spent']", "1400");
setv("#overlay [name='progress']", "60");
setv("#overlay [name='end']", "2026-11-01");
click("#overlay [data-submit='1']");
await wait(700);
ok("Strategy: saving an initiative stores its budget and spend", ev("(DB.data.initiatives||[]).length") === 1 && ev("DB.data.initiatives[0].spent") === 1400);
ok("Strategy: an over-budget initiative is flagged in the review", /مصروفها فوق|spent more than/.test(stText()));
ok("Strategy: an initiative past its end date is flagged as late", /فات تاريخ نهايتها|past their end date/.test(stText()));

click("[data-act='st-kdel']");
await wait(400);
click("#overlay [data-submit='1']");
await wait(600);
ok("Strategy: deleting a KPI removes it from the store", ev("(DB.data.kpis||[]).length") === 0, String(ev("(DB.data.kpis||[]).length")));

ev("(function(){DB.data.objectives=[];DB.data.kpis=[];DB.data.initiatives=[];DB.data.stratPlan={};DB.save();return 1;})()");
