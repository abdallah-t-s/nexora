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
