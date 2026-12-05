section("Strategic planning (9.6)");

ev("(function(){DB.data.objectives=[];DB.data.kpis=[];DB.data.initiatives=[];DB.data.stratPlan={};DB.save();return 1;})()");
await go("#/strategy", 1800);
ok("Strategy: the screen loads its own bundle", ev("typeof viewStrategy") === "function", String(ev("typeof viewStrategy")));
ok("Strategy: the nav lists strategic planning", qa("a[href='#/strategy']").length >= 1);
ok("Strategy: the module note says it is limited", !!q(".modnote") && /Limited|محدود/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 40) : "none");
ok("Strategy: an empty plan says so instead of showing numbers", /مفيش خطة|No plan yet/.test((q("#page") || D().body).innerText));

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
