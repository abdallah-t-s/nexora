section("Ecosystem & marketplace (9.17): catalogue, manifest check, review, permissions, install and remove");

/* Module 9.17 on screen. The rules live in mkx.js and are tested in node; this drives
   the real screen: the catalogue, the review that has to happen before an install, the
   permissions granted one by one, the records the install really adds, and the removal
   that takes exactly those back. */
ev("(function(){window.__ecoErrs=[];window.addEventListener('error',function(e){try{window.__ecoErrs.push(String(e.message||''))}catch(x){}});return 1})()");
const ecoTasksBefore = ev("(DB.data.tasks||[]).length");
const ecoInstBefore = ev("(DB.data.mxExt||[]).length");

await go("#/eco", 1500);
await waitFor(() => ev("typeof viewEco === 'function'") === true, 200000);
await ev("renderPage()");
await waitFor(() => /المنظومة|Ecosystem/.test(D().body.textContent), 200000);
const ecTxt = () => ev("(document.getElementById('page')||{}).textContent||''");

ok("ECO: the nav lists the module", qa(".nav-item[data-nav='eco']").length === 1);
ok("ECO: the bundle defines the screen", ev("typeof viewEco === 'function'") === true);
ok("ECO: the screen raises no error while it renders", ev("JSON.stringify(window.__ecoErrs||[])") === "[]", ev("JSON.stringify(window.__ecoErrs||[])"));
ok("ECO: the module note states the real ceiling", !!q(".modnote") && /سيرفر|server/.test(q(".modnote").textContent), (q(".modnote") || {}).textContent);
ok("ECO: the catalogue shows all eight categories", ev("MKX.CATS.every(function(c){return MKX.all(DB.data).some(function(x){return x.cat===c})})") === true);
ok("ECO: every starter extension is drawn as a card", qa("[data-act='eco-review']").length >= 8, String(qa("[data-act='eco-review']").length));
ok("ECO: the KPI strip counts installs against the catalogue", /0 \/ 8/.test(ecTxt()), ecTxt().slice(0, 120));
ok("ECO: nothing on the screen reads NaN, undefined or a raw object", !/NaN|undefined/.test(ecTxt()) && ecTxt().indexOf("[object ") === -1);

/* the review has to happen before an install, and a permission left unticked stops it */
click("[data-act='eco-review'][data-id='mx-launch']"); await wait(400);
ok("ECO: review opens and lists one row per permission", qa("[data-act='eco-grant']").length === 1, String(qa("[data-act='eco-grant']").length));
click("[data-act='eco-install'][data-id='mx-launch']"); await wait(400);
ok("ECO: an install with nothing granted is refused", ev("(DB.data.mxExt||[]).length") === ecoInstBefore);
ev("UI.ecoGrants={};UI.ecoGrants['write.tasks']=true;1");
click("[data-act='eco-install'][data-id='mx-launch']"); await wait(600);
ok("ECO: a fully granted install is recorded", ev("(DB.data.mxExt||[]).length") === ecoInstBefore + 1, String(ev("(DB.data.mxExt||[]).length")));
ok("ECO: the install added the real records it carries", ev("(DB.data.tasks||[]).length") === ecoTasksBefore + 5, ecoTasksBefore + " -> " + ev("(DB.data.tasks||[]).length"));
ok("ECO: every added task is stamped with the extension that added it", ev("(DB.data.tasks||[]).filter(function(t){return t.mxId==='mx-launch'}).length") === 5);
ok("ECO: the permission is recorded with the install", ev("(DB.data.mxExt||[]).filter(function(r){return r.id==='mx-launch'})[0].granted.join(',')") === "write.tasks");
ok("ECO: the granted permission reads as allowed", ev("MKX.can('mx-launch','write.tasks',DB.data)") === true);
ok("ECO: the screen shows it as enabled", /شغّالة|Enabled/.test(ecTxt()));
ok("ECO: the install is in the installed table with its permissions", qa(".tbl tbody tr").length >= 1 && ecTxt().indexOf("write.tasks") > -1);

/* switching it off takes its permissions away, and back on returns them */
click("[data-act='eco-toggle'][data-id='mx-launch']"); await wait(400);
ok("ECO: switching it off stops its permissions", ev("MKX.can('mx-launch','write.tasks',DB.data)") === false);
click("[data-act='eco-toggle'][data-id='mx-launch']"); await wait(400);
ok("ECO: switching it back on returns them", ev("MKX.can('mx-launch','write.tasks',DB.data)") === true);

/* removal asks first, then takes back exactly what the install added */
click("[data-act='eco-remove'][data-id='mx-launch']"); await wait(300);
ok("ECO: removal asks before it removes", !!q("[data-act='eco-remove-yes']"));
click("[data-act='eco-remove-no']"); await wait(300);
ok("ECO: saying no keeps it installed", ev("(DB.data.mxExt||[]).length") === ecoInstBefore + 1);
click("[data-act='eco-remove'][data-id='mx-launch']"); await wait(300);
click("[data-act='eco-remove-yes']"); await wait(600);
ok("ECO: confirming removes the install", ev("(DB.data.mxExt||[]).length") === ecoInstBefore);
ok("ECO: removing it takes back exactly the records it added", ev("(DB.data.tasks||[]).length") === ecoTasksBefore, ecoTasksBefore + " vs " + ev("(DB.data.tasks||[]).length"));
ok("ECO: no task from that extension is left behind", ev("(DB.data.tasks||[]).filter(function(t){return t.mxId==='mx-launch'}).length") === 0);
ok("ECO: the removal is recorded in the review log", ev("(DB.data.mxReviews||[]).some(function(r){return r.id==='mx-launch'&&r.decision==='removed'})") === true);

/* a manifest from outside is checked before it is even offered */
setv("#ec_manifest", '{"id":"MX BAD","name":{"ar":"ا","en":"a"},"version":"1","category":"nope","kind":"tasks","permissions":["read.all"]}');
click("[data-act='eco-check']"); await wait(500);
ok("ECO: a broken manifest is refused and nothing is added", /مشاكل|problems/.test(ecTxt()) && ev("(DB.data.mxManifests||[]).length") === 0, ecTxt().slice(0, 200));
ok("ECO: the refusal names the fields it objected to", ev("(function(){var v=MKX.validate({id:'MX BAD',name:{ar:'ا',en:'a'},version:'1',category:'nope',kind:'tasks',permissions:['read.all']});return v.errors.map(function(e){return e.reason}).join(',')})()") === "id,category,version,permUnknown,items", ev("(function(){var v=MKX.validate({id:'MX BAD',name:{ar:'ا',en:'a'},version:'1',category:'nope',kind:'tasks',permissions:['read.all']});return v.errors.map(function(e){return e.reason}).join(',')})()"));
setv("#ec_manifest", '{"id":"mx-partner-kit","name":{"ar":"حزمة شريك","en":"Partner kit"},"version":"1.2.0","category":"partner","kind":"note","permissions":["read.crm"],"items":[{"title":{"ar":"عنوان","en":"Title"},"body":{"ar":"نص","en":"Text"}}]}');
click("[data-act='eco-check']"); await wait(500);
ok("ECO: a sound manifest is added to the catalogue for review", ev("(DB.data.mxManifests||[]).length") === 1);
ok("ECO: the imported manifest is drawn like any other extension", qa("[data-act='eco-review'][data-id='mx-partner-kit']").length === 1);
ok("ECO: the imported extension sits in its own category", ev("MKX.byId('mx-partner-kit',DB.data).cat") === "partner");

/* the export is a real file with the manifests and the grants */
click("[data-act='eco-export']"); await wait(400);
ok("ECO: the export runs with no error", ev("JSON.stringify(window.__ecoErrs||[])") === "[]", ev("JSON.stringify(window.__ecoErrs||[])"));

/* English render carries no Arabic sentence from the table */
ev("setLang('en')");
await go("#/eco", 1200);
await ev("renderPage()");
await waitFor(() => /Ecosystem|marketplace/.test(D().body.textContent), 200000);
ok("ECO: the English screen renders the same catalogue", /Review & install/.test(ecTxt()) && !/NaN|undefined/.test(ecTxt()), ecTxt().slice(0, 160));
ok("ECO: the English screen carries no Arabic sentence", !/راجع وثبّت|الكتالوج/.test(ecTxt()));
ev("setLang('ar')");
await go("#/eco", 800);

/* back to where the suite found it */
ev("(function(){DB.data.mxManifests=[];DB.data.mxExt=[];return 1})()");
await go("#/eco", 600);
ok("ECO: with nothing installed the screen says so instead of showing empty figures", /مفيش إضافات مثبتة|No add-ons installed/.test(ecTxt()), ecTxt().slice(0, 120));
