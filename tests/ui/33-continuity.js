section("Business continuity");

await go("#/continuity", 1500);
ok("Continuity: the screen loads its own bundle", ev("typeof viewContinuity") === "function", String(ev("typeof viewContinuity")));
ok("Continuity: four status cards are drawn", qa(".kpi").length === 4, qa(".kpi").length);
ok("Continuity: the module note states its ceiling", !!q(".modnote") && q(".modnote").textContent.length > 30);
ok("Continuity: the backup button and the file field exist", !!q("[data-act='cont-backup']") && !!q("#cont_file"));
ok("Continuity: the nav lists the screen", qa("a[href='#/continuity']").length >= 1, qa("a[href='#/continuity']").length);

/* Drive the preview with a real backup text, as the file reader would. */
const ctText = ev("DB.exportJSON()");
ev("CONT.text = DB.exportJSON(); CONT.info = contInspect(CONT.text, DB.data); document.getElementById('contPreview').innerHTML = contPreviewHTML(CONT.info); 1");
ok("Continuity: the preview shows a change table and a restore button", !!q("#contPreview table") && !!q("[data-act='cont-restore']"));
ok("Continuity: restoring the same backup changes no counts", ev("CONT.info.diff.every(function(d){return d.delta===0})") === true);
ev("CONT.text='{bad'; CONT.info = contInspect(CONT.text, DB.data); document.getElementById('contPreview').innerHTML = contPreviewHTML(CONT.info); 1");
ok("Continuity: a broken file shows the refusal and no restore button", !q("[data-act='cont-restore']") && !!q("#contPreview .modnote"));

section("Continuity: rolling local snapshots (9.13)");
await go("#/continuity", 1500);
ok("Continuity: the snapshots card is on the screen", /نسخ محلية دورية|Rolling local snapshots/.test((q("#page") || D().body).innerText));
ok("Continuity: a snapshot is taken automatically on the first visit", ev("(JSON.parse(localStorage.getItem('nexora.snapshots')||'[]')).length") >= 1, String(ev("(JSON.parse(localStorage.getItem('nexora.snapshots')||'[]')).length")));
const snapN0 = ev("(JSON.parse(localStorage.getItem('nexora.snapshots')||'[]')).length");
click("[data-act='cont-snap']");
await wait(600);
ok("Continuity: taking a snapshot adds one", ev("(JSON.parse(localStorage.getItem('nexora.snapshots')||'[]')).length") === snapN0 + 1);
ok("Continuity: the snapshot carries the whole dataset", ev("(function(){var l=JSON.parse(localStorage.getItem('nexora.snapshots')||'[]');return typeof l[0].data==='string' && l[0].data.indexOf('nexora')>-1;})()") === true);
ok("Continuity: the list shows a time and a size", /KB/.test((q("#page") || D().body).innerText));
click("[data-act='cont-snap-del']");
await wait(600);
ok("Continuity: deleting removes the snapshot", ev("(JSON.parse(localStorage.getItem('nexora.snapshots')||'[]')).length") === snapN0);
ok("Continuity: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent));
