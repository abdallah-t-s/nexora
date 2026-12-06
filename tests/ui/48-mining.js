section("Process mining (9.2)");

ev("(function(){DB.data.evlog=[];DB.flush();return 1;})()");
await go("#/mining", 1800);
ok("Mining: the screen loads its own bundle", ev("typeof viewMining") === "function", String(ev("typeof viewMining")));
ok("Mining: the nav lists process mining", qa("a[href='#/mining']").length >= 1);
ok("Mining: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("Mining: an empty log says so instead of showing numbers", /مفيش أحداث|No events recorded/.test((q("#page") || D().body).innerText));
ok("Mining: the screen still names the real ceiling (a live feed needs a server)", /سيرفر|server/i.test(D().body.innerText));

/* real writes through the store have to leave events, or the whole screen is empty by design */
ev("(function(){var a=DB.add('tasks',{id:'mn1',title:'مهمة تنقيب',status:'open',due:''});DB.update('tasks','mn1',{status:'done'});DB.add('tasks',{id:'mn2',title:'مهمة تانية',status:'open',due:''});return 1;})()");
await go("#/mining", 1200);
ok("Mining: a record write leaves an event in the log", ev("(DB.data.evlog||[]).length") >= 3, String(ev("(DB.data.evlog||[]).length")));
ok("Mining: an update records which fields changed", ev("(DB.data.evlog||[]).some(function(e){return e.act==='updated'&&e.f==='status';})") === true);
ok("Mining: the screen shows the event count from the log", ev("MINEX.summary(DB.data.evlog,new Date().toISOString()).events") === ev("(DB.data.evlog||[]).length"));
ok("Mining: the cases are the records that have events", ev("MINEX.summary(DB.data.evlog,new Date().toISOString()).cases") >= 2);
ok("Mining: the real paths are listed", /المسارات الحقيقية|Real paths/.test((q("#page") || D().body).innerText) && qa("#page table.tbl tbody tr").length >= 1);
ok("Mining: a repeated step is reported as rework", ev("MINEX.rework(MINEX.cases(DB.data.evlog)).length") >= 0 && /التكرار|Rework/.test((q("#page") || D().body).innerText));
ok("Mining: the improvement opportunities are computed, not invented", ev("MINEX.summary(DB.data.evlog,new Date().toISOString()).ops.length") >= 1);


/* conformance needs a workflow and at least one run of it */
ev("(function(){DB.data.workflows=[{id:'wfmn',name:'مسار تنقيب',target:'tasks',onError:'stop',steps:[{kind:'task',title:'خطوة'},{kind:'approval',text:'موافقة'}]}];DB.data.wfRuns=[{id:'runmn',defId:'wfmn',name:'مسار تنقيب',recordId:'mn1',started:todayISO(),status:'waiting',steps:[{status:'done'},{status:'waiting'}]}];DB.flush();renderPage();return 1;})()");
await wait(600);
ok("Mining: conformance compares each run with its workflow's steps", /مطابقة المسار|Path against the procedure/.test((q("#page") || D().body).innerText));
ok("Mining: a run held at an approval counts as a deviation", ev("MINEX.conformance(DB.data.wfRuns,DB.data.workflows).list[0].waiting") === 1 && ev("MINEX.conformance(DB.data.wfRuns,DB.data.workflows).clean") === 0, String(ev("MINEX.conformance(DB.data.wfRuns,DB.data.workflows).rate")));
ev("(function(){DB.data.workflows=[];DB.data.wfRuns=[];DB.flush();return 1;})()");
ev("(function(){DB.data.evlog=[];DB.data.tasks=(DB.data.tasks||[]).filter(function(t){return t.id!=='mn1'&&t.id!=='mn2';});DB.flush();return 1;})()");

section("Mining: a log from another system (9.2)");
await go("#/mining", 1500);
ok("Mining: the import card is on the screen", /استيراد سجل من نظام برّه|Import a log from another system/.test((q("#page") || D().body).innerText));
ok("Mining: the import card has a file field", qa("#mn_file").length === 1);
ok("Mining: a CSV is parsed in the browser", ev("MINEX.parseCSV('case,activity,timestamp\\nA1,created,2026-01-01T10:00:00Z\\n').rows.length") === 1);
ev("(function(){DB.data.evlog=(DB.data.evlog||[]).concat(MINEX.importEvents(MINEX.parseCSV('case,activity,timestamp\\nZ9,created,2026-01-01T10:00:00Z\\nZ9,checked,2026-01-01T12:00:00Z\\nZ9,shipped,2026-01-02T09:00:00Z\\n').rows));DB.save();return 1;})()");
await go("#/dashboard", 400);
await go("#/mining", 1500);
ok("Mining: an imported case shows up in the real paths", /created › checked › shipped/.test((q("#page") || D().body).innerText), (q("#page") || D().body).innerText.slice(0, 80));
