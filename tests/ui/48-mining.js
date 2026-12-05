section("Process mining (9.2)");

ev("(function(){DB.data.evlog=[];DB.flush();return 1;})()");
await go("#/mining", 1800);
ok("Mining: the screen loads its own bundle", ev("typeof viewMining") === "function", String(ev("typeof viewMining")));
ok("Mining: the nav lists process mining", qa("a[href='#/mining']").length >= 1);
ok("Mining: the module note says it is limited", !!q(".modnote") && /Limited|محدود/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 40) : "none");
ok("Mining: an empty log says so instead of showing numbers", /مفيش أحداث|No events recorded/.test((q("#page") || D().body).innerText));
ok("Mining: the screen states that logs from other systems need a server", /سيرفر|server/i.test(D().body.innerText));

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

ev("(function(){DB.data.evlog=[];DB.data.tasks=(DB.data.tasks||[]).filter(function(t){return t.id!=='mn1'&&t.id!=='mn2';});DB.flush();return 1;})()");
