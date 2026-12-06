section("Operations (4.9)");

ev("(function(){DB.data.procedures=[];DB.data.opsRuns=[];DB.save();return 1;})()");
await go("#/operations", 1800);
ok("Ops: the screen loads its own bundle", ev("typeof viewOperations") === "function", String(ev("typeof viewOperations")));
ok("Ops: the nav lists operations", qa("a[href='#/operations']").length >= 1);
ok("Ops: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("Ops: the screen names what needs a server", /سيرفر|server/i.test(D().body.innerText));
ok("Ops: an empty store says so instead of showing numbers", /مفيش إجراءات|No procedures/.test(D().body.innerText));

click("[data-act='new'][data-schema='procedures']");
await wait(400);
ok("Ops: the new-procedure form opens", !!q("#overlay.open"), String(!!q("#overlay.open")));
setv("#overlay [name='name']", "خط إنتاج العبوات");
setv("#overlay [name='area']", "الإنتاج");
setv("#overlay [name='stepsText']", "قص: 4\nلحام: 12\nتغليف: 2");
click("#overlay [data-submit='1']");
await wait(700);
ok("Ops: saving a procedure stores it with its steps", ev("(DB.data.procedures||[]).length") === 1 && /قص/.test(ev("(DB.data.procedures[0]||{}).stepsText") || ""), String(ev("(DB.data.procedures||[]).length")));
ok("Ops: the card shows the step count and the standard time", /3/.test((q("#page") || D().body).innerText) && /18/.test((q("#page") || D().body).innerText));

setv("#opsQty", "10");
setv("#opsQ0", "1");
setv("#opsS0", "6");
setv("#opsS1", "20");
setv("#opsS2", "3");
click("[data-act='ops-run']");
await wait(700);
ok("Ops: recording a run stores the minutes per step", ev("(DB.data.opsRuns||[]).length") === 1 && JSON.stringify(ev("(DB.data.opsRuns[0]||{}).stageMin")) === "[6,20,3]", JSON.stringify(ev("(DB.data.opsRuns[0]||{}).stageMin")));
const opsText = () => (q("#page") || D().body).innerText;
ok("Ops: the units on screen come from the run", /10/.test(opsText()));
ok("Ops: the defect rate is computed, not typed", /10[.,]0/.test(opsText()), opsText().slice(0, 80));
ok("Ops: the longest step is marked as the bottleneck", /اختناق|bottleneck/.test(opsText()));
ok("Ops: the bottleneck suggestion names the step and its share", /لحام/.test(opsText()) && /69/.test(opsText()));
ok("Ops: a defect rate above the limit raises a quality suggestion", /٥٪|5%/.test(opsText()));

click("[data-act='ops-rdel']");
await wait(400);
click("#overlay [data-submit='1']");
await wait(700);
ok("Ops: deleting a run removes it from the store", ev("(DB.data.opsRuns||[]).length") === 0, String(ev("(DB.data.opsRuns||[]).length")));

ev("(function(){DB.data.procedures=[];DB.data.opsRuns=[];DB.save();return 1;})()");

section("Operations: quality is checked step by step (4.9)");
ev("(function(){DB.data.procedures=[{id:'p1',name:'خط العبوات',area:'الإنتاج',stepsText:'قص: 4\\nلحام: 12'}];DB.data.opsRuns=[];DB.flush();UI.opsSel='p1';return 1;})()");
await go("#/operations", 1500);
ok("Operations: each step of the run form carries its own defect field", qa("#opsQ0").length === 1);
ok("Operations: the single defect field is gone when there are steps to check", qa("#opsDef").length === 0);
ev("(function(){var p=(DB.data.procedures||[])[0];if(!p)return 0;var q=document.getElementById('opsQty');if(q)q.value='50';var d=document.getElementById('opsQ0');if(d)d.value='3';return 1;})()");
const opsBefore = ev("(DB.data.opsRuns||[]).length");
click("[data-act='ops-run']");
await wait(900);
ok("Operations: the run is saved with one check per step", ev("(DB.data.opsRuns||[]).length") === opsBefore + 1 && ev("((DB.data.opsRuns||[]).slice(-1)[0].checks||[]).length") > 0, String(ev("(DB.data.opsRuns||[]).length")));
ok("Operations: the defect count comes from the failed check", ev("OPSX.defects((DB.data.opsRuns||[]).slice(-1)[0])") === 3, String(ev("OPSX.defects((DB.data.opsRuns||[]).slice(-1)[0])")));
ok("Operations: the defect rate on screen uses it", /%/.test((q("#page") || D().body).innerText));
