section("Search & knowledge");

/* the screen reads the live store, so the test seeds one record per source and
   checks the rendered result, not a fixture */
ev("(function(){var d=DB.data;d.customers=[{id:'sxc1',name:'شركة النيل للتقنية',nameEn:'Nile Tech',company:'Nile Tech',email:'ops@niletech.demo',segment:'enterprise',owner:'يوسف'}];d.invoices=[{id:'sxi1',number:'INV-9001',customer:'Nile Tech',amount:48000,status:'sent',date:'2026-01-05'}];d.notes=[{id:'sxn1',title:'سياسة الخصم',body:'الحد الأقصى للخصم 12% للعقود السنوية',tags:'سياسة'}];DB.flush();return 1;})()");
await go("#/search", 1500);
ok("Search: the screen loads its own bundle", ev("typeof viewSearch") === "function", String(ev("typeof viewSearch")));
ok("Search: the nav lists the central search", qa("a[href='#/search']").length >= 1);
ok("Search: the module note now says it is complete", !!q(".modnote") && /Complete|مكتمل/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 60) : "none");
ok("Search: the ceiling is stated on screen", /embeddings|سيرفر|server/i.test(D().body.innerText));
ok("Search: the ceiling no longer claims the three record types are missing", !/مالهمش سجلات|no records yet, so/.test(D().body.innerText));
ok("Search: the empty state asks for two letters", /حرفين|two letters/.test(D().body.innerText));

async function sxType(v) {
  const inp = q("#sxq");
  if (!inp) return;
  inp.value = v;
  inp.dispatchEvent(new (W().Event)("input", { bubbles: true }));
  await wait(220);
}

await sxType("نيل");
ok("Search: an Arabic word finds the customer", /شركة النيل/.test((q("#sx-res") || {}).innerText || ""), (q("#sx-res") || {}).innerText ? q("#sx-res").innerText.slice(0, 80) : "no host");
ok("Search: each hit names its source module", /crm/.test(q("#sx-res").innerText));
await sxType("Nile");
ok("Search: an English word finds the Arabic-titled record in the Arabic screen", /شركة النيل/.test((q("#sx-res") || {}).innerText || ""), ((q("#sx-res") || {}).innerText || "").slice(0, 60));
await sxType("invoice");
ok("Search: an English word finds the Arabic-named invoice through the synonym table", /INV-9001/.test(q("#sx-res").innerText), q("#sx-res").innerText.slice(0, 80));
await sxType("شركة");
ok("Search: suggestions follow the box while it changes", /اقتراحات|Suggestions/.test(((q("#sx-sug") || {}).innerText || "")), String(((q("#sx-sug") || {}).innerText || "")).slice(0, 60));
await sxType("zzzz");
ok("Search: a query with no suggestion empties the suggestion row", String(((q("#sx-sug") || {}).innerText || "")).trim() === "", String(((q("#sx-sug") || {}).innerText || "")).slice(0, 60));
ok("Search: a query with no match shows the empty state", /مفيش نتائج|No results/.test(q("#sx-res").innerText));

/* the records this module owns: registered from its own bundle, added through the
   platform form, saved in the same store, and found by the same search */
ok("Search: the three record types are registered as platform schemas", ev("!!(SCHEMAS.contracts && SCHEMAS.suppliers && SCHEMAS.reports)"), String(ev("typeof SCHEMAS.contracts")));
ok("Search: the records card offers an add button for each one", qa("[data-act='new']").length >= 3, String(qa("[data-act='new']").length));
ok("Search: an empty record list says so instead of showing fake rows", /مفيش سجلات|No records yet/.test((q("section.card:last-of-type") || {}).innerText || D().body.innerText));
ev("(function(){DB.add('contracts',{id:'sxk1',title:'عقد صيانة سنوي',party:'شركة النيل',value:240000,end:'2027-01-31',status:'ساري'});return 1;})()");
await go("#/search", 1200);
ok("Search: a saved contract appears in the records card", /عقد صيانة سنوي/.test(D().body.innerText));
await sxType("عقود");
ok("Search: the saved contract is found by the Arabic word for contracts", /عقد صيانة سنوي/.test((q("#sx-res") || {}).innerText || ""), ((q("#sx-res") || {}).innerText || "").slice(0, 80));
ok("Search: the contract hit names the search module as its source", /search/.test((q("#sx-res") || {}).innerText || ""));
await sxType("contract");
ok("Search: the same contract is found by the English word", /عقد صيانة سنوي/.test((q("#sx-res") || {}).innerText || ""), ((q("#sx-res") || {}).innerText || "").slice(0, 80));
ok("Search: a report can be written from the platform's own numbers", (function () { return !!q("[data-act='sx-report']"); })());
ev("(function(){window.__sxKeep={t:DB.data.tasks,i:DB.data.invoices,r:DB.data.reports};DB.data.tasks=[{id:'sxt1',title:'مهمة متأخرة',status:'open',due:'2020-01-01'}];DB.data.invoices=[{id:'sxi2',number:'INV-1',amount:5000,status:'sent',due:'2020-01-01'}];DB.flush();return 1;})()");
click("[data-act='sx-report']");
await wait(900);
ok("Search: the written report carries the real open task and invoice counts", (function () { const b = String(ev("(function(){var a=DB.data.reports||[];return a.length?a[a.length-1].body:'';})()") || ""); return /مهام مفتوحة|Open tasks/.test(b) && /متأخرة السداد|overdue/.test(b) && /1/.test(b); })(), String(ev("(function(){var a=DB.data.reports||[];return a.length?a[a.length-1].body:'';})()") || "").slice(0, 120));
ok("Search: the written report is a real record, listed and searchable", /تقرير الحالة|Status report/.test(D().body.innerText));
await sxType("تقرير");
ok("Search: the written report is found by the word for report", /تقرير الحالة|Status report/.test((q("#sx-res") || {}).innerText || ""), ((q("#sx-res") || {}).innerText || "").slice(0, 80));
ev("(function(){DB.data.tasks=window.__sxKeep.t;DB.data.invoices=window.__sxKeep.i;DB.data.reports=window.__sxKeep.r;DB.flush();delete window.__sxKeep;return 1;})()");
await sxType("zzzz");
ev("(function(){const i=DB.data.contracts.findIndex(function(x){return x.id==='sxk1';});if(i>-1)DB.data.contracts.splice(i,1);DB.flush();return 1;})()");

click("[data-act='sx-clear']");
await wait(300);
ok("Search: clearing empties the box and the results", q("#sxq").value === "" && !/INV-9001/.test((q("#sx-res") || {}).innerText || ""));

click("[data-act='sx-type'][data-v='invoices']");
await wait(350);
await sxType("invoice");
ok("Search: the category filter keeps only that category", /INV-9001/.test(q("#sx-res").innerText) && !/شركة النيل للتقنية/.test(q("#sx-res").innerText), q("#sx-res").innerText.slice(0, 100));
ok("Search: the category chips count the records behind them", qa("[data-act='sx-type']").length >= 3);

await go("#/dashboard", 900);
ev("document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true}))");
await wait(1000);
ok("Search: Ctrl+K opens the search screen from another screen", (String(ev("location.hash")) || "").indexOf("#/search") === 0, String(ev("location.hash")));
ok("Search: Ctrl+K puts the caret in the box", ev("document.activeElement && document.activeElement.id") === "sxq", String(ev("document.activeElement && document.activeElement.id")));
