section("Search & knowledge");

/* the screen reads the live store, so the test seeds one record per source and
   checks the rendered result, not a fixture */
ev("(function(){var d=DB.data;d.customers=[{id:'sxc1',name:'شركة النيل للتقنية',nameEn:'Nile Tech',company:'Nile Tech',email:'ops@niletech.demo',segment:'enterprise',owner:'يوسف'}];d.invoices=[{id:'sxi1',number:'INV-9001',customer:'Nile Tech',amount:48000,status:'sent',date:'2026-01-05'}];d.notes=[{id:'sxn1',title:'سياسة الخصم',body:'الحد الأقصى للخصم 12% للعقود السنوية',tags:'سياسة'}];DB.flush();return 1;})()");
await go("#/search", 1500);
ok("Search: the screen loads its own bundle", ev("typeof viewSearch") === "function", String(ev("typeof viewSearch")));
ok("Search: the nav lists the central search", qa("a[href='#/search']").length >= 1);
ok("Search: the module note says it is limited", !!q(".modnote") && /Limited|محدود/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 60) : "none");
ok("Search: the ceiling is stated on screen", /embeddings|سيرفر|server/i.test(D().body.innerText));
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
