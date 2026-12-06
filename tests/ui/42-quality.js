section("Quality: criteria, checklists, nonconformities, actions, indicators");

/* Module 9.9 on screen. The rules are in qlx.js and already tested in node; this
   drives the screen with real records. */
ev("(function(){DB.data.quality={criteria:[],checklists:[],runs:[],ncs:[],actions:[]};return 1})()");
await go("#/quality", 900);
await waitFor(() => !!q("[data-act='ql-crit-add']"), 20000);
ok("Quality: the sidebar has the quality item", qa(".nav-item[data-nav='quality']").length === 1);
ok("Quality: the module names its real ceiling instead of promising a certification", /ISO|اعتماد|certification/i.test(D().body.innerText) && /سيرفر|server/i.test(D().body.innerText));

setv("#qlCritTitle", "نسبة العيوب في الخط");
setv("#qlCritOwner", "سارة");
setv("#qlCritTarget", "98");
click("[data-act='ql-crit-add']");
await waitFor(() => ev("(DB.data.quality.criteria||[]).length") === 1, 8000);
ok("Quality: a criterion is recorded with its owner and target", ev("(DB.data.quality.criteria||[]).length") === 1 && /نسبة العيوب في الخط/.test(D().body.innerText));

/* a criterion with no owner is named as a gap, not quietly accepted */
setv("#qlCritTitle", "معيار من غير مسؤول");
click("[data-act='ql-crit-add']");
await waitFor(() => ev("(DB.data.quality.criteria||[]).length") === 2, 8000);
ok("Quality: a criterion with no owner shows up as a gap", /معيار من غير مسؤول/.test(D().body.innerText) && ev("(DB.data.quality.criteria||[])[1].owner") === "");

setv("#qlClTitle", "فحص خط التغليف");
setv("#qlClItems", "الوزن مطابق\nالتاريخ على العلبة\nالأختام سليمة");
click("[data-act='ql-cl-add']");
await waitFor(() => ev("(DB.data.quality.checklists||[]).length") === 1, 8000);
ok("Quality: a checklist keeps its items, one per line", ev("(DB.data.quality.checklists||[])[0].items.length") === 3);

click("[data-act='ql-run-start']");
await waitFor(() => ev("(DB.data.quality.runs||[]).length") === 1, 8000);
ok("Quality: starting a run copies the checklist items into it", ev("(DB.data.quality.runs||[])[0].items.length") === 3 && ev("(DB.data.quality.runs||[])[0].items[0].state") === "");
ok("Quality: a run that is not finished is not scored as a result", /باقي|left/i.test(D().body.innerText) && !/100%/.test(D().body.innerText.split("التشغيلات")[0]));

click("[data-act='ql-item-set'][data-state='pass']");
await waitFor(() => ev("(DB.data.quality.runs||[])[0].items[0].state") === "pass", 8000);
click("[data-act='ql-item-set'][data-state='fail']");
await waitFor(() => ev("(DB.data.quality.runs||[])[0].items[0].state") === "fail", 8000);
ok("Quality: a clicked result replaces the previous one on the same item", ev("(DB.data.quality.runs||[])[0].items[0].state") === "fail");
/* every click redraws the table, so the next button is queried again instead of
   reusing a node that the redraw already detached */
qa("[data-act='ql-item-set'][data-state='pass']")[1].click();
await waitFor(() => ev("(DB.data.quality.runs||[])[0].items.filter(function(i){return i.state!==''}).length") === 2, 8000);
qa("[data-act='ql-item-set'][data-state='pass']")[2].click();
await waitFor(() => ev("(DB.data.quality.runs||[])[0].items.filter(function(i){return i.state!==''}).length") === 3, 8000);
ok("Quality: the run scores what was judged and the finished rate is shown", /67%/.test(D().body.innerText));

click("[data-act='ql-nc-from-run']");
await waitFor(() => ev("(DB.data.quality.ncs||[]).length") === 1, 8000);
ok("Quality: a failed item becomes a recorded nonconformity with the checklist line", ev("(DB.data.quality.ncs||[])[0].title").indexOf("الوزن مطابق") !== -1);

click("[data-act='ql-tab'][data-tab='issues']");
await waitFor(() => !!q("#qlNcTitle"), 8000);
setv("#qlNcTitle", "خامة وصلت رطبة");
setv("#qlNcCause", "التخزين");
setv("#qlNcDue", "2020-01-01");
click("[data-act='ql-nc-add']");
await waitFor(() => ev("(DB.data.quality.ncs||[]).length") === 2, 8000);
ok("Quality: a case past its date is called late on the screen", /متأخر|Late/.test(D().body.innerText) && ev("(DB.data.quality.ncs||[])[1].cause") === "التخزين");
ok("Quality: the defect causes are ranked with their share", /التخزين/.test(D().body.innerText) && /%/.test(D().body.innerText));

setv("#qlActTitle", "مراجعة التخزين");
setv("#qlActKind", "preventive");
setv("#qlActDue", "2020-02-01");
setv("#qlActOwner", "كريم");
click("[data-act='ql-act-add']");
await waitFor(() => ev("(DB.data.quality.actions||[]).length") === 1, 8000);
ok("Quality: a preventive action is saved with its own date and kind", ev("(DB.data.quality.actions||[])[0].kind") === "preventive" && /وقائي|Preventive/.test(D().body.innerText));
ok("Quality: an overdue action is reported as overdue, not as open", /متأخر|Overdue/.test(D().body.innerText) && ev("QLX.actionState(DB.data.quality.actions[0], Date.now()).state") === "overdue");
click("[data-act='ql-act-done']");
await waitFor(() => ev("(DB.data.quality.actions||[])[0].status") === "done", 8000);
ok("Quality: marking an action done stops it shouting", ev("QLX.actionState(DB.data.quality.actions[0], Date.now()).state") === "done");

click("[data-act='ql-tab'][data-tab='checklists']");
await waitFor(() => !!q("#qlClTitle"), 8000);
ok("Quality: the indicator strip counts the open cases from the records", /حالات مفتوحة|Open cases/.test(D().body.innerText) && ev("QLX.kpis(DB.data.quality, Date.now()).open") === 2);
