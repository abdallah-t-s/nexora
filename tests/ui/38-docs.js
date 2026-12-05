section("Documents & knowledge");

ev("if (!Array.isArray(DB.data.docfiles)) DB.data.docfiles = []; DB.data.docfiles = []; DB.flush();");
await go("#/docs", 1500);
ok("Docs: the screen loads its own bundle", ev("typeof viewDocs") === "function", String(ev("typeof viewDocs")));
ok("Docs: the nav lists Documents", qa("a[href='#/docs']").length >= 1);
ok("Docs: the module note states it is complete", !!q(".modnote") && /Complete|مكتمل/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 50) : "none");
ok("Docs: the screen states what it does not read", /PDF|بي دي إف|Word/.test(D().body.innerText));
ok("Docs: the empty state explains what to add", /txt|نصي/.test(D().body.innerText));

async function dcAdd(name, text, type) {
  /* wait on the app's own read promise, and compare against the count before this add, so a
     second add cannot pass on the first one's row */
  const before = ev("(DB.data.docfiles||[]).length");
  for (let attempt = 0; attempt < 3; attempt++) {
    const dt = new (W().DataTransfer)();
    dt.items.add(new (W().File)([text], name, { type: type || "text/plain" }));
    const inp = q("#doc_file"); if (!inp) { await wait(200); continue; }
    inp.files = dt.files;
    click("[data-act='doc-add']");
    await ev("lastRead()");
    await wait(150);
    if (ev("(DB.data.docfiles||[]).length") > before) return;
  }
  await wait(200);
}

await dcAdd("policy.md", "# سياسة الخصم\nالحد الأقصى للخصم 12% للعقود السنوية.\nأي استثناء محتاج موافقة.");
ok("Docs: a text file is read and stored with its text", ev("(DB.data.docfiles||[]).length") === 1 && ev("DB.data.docfiles[0].kind") === "md" && ev("DB.data.docfiles[0].chars") > 20, ev("JSON.stringify((DB.data.docfiles||[]).map(function(d){return d.name+':'+d.kind+':'+d.chars}))"));
ok("Docs: the list shows the file with its kind badge", /policy\.md/.test(D().body.innerText) && qa("#page .badge").length >= 1);
ok("Docs: the counters move", /1/.test(D().body.innerText));

setv("#doc_q", "الخصم");
await wait(400);
ok("Docs: searching a word inside the document finds it", /policy\.md/.test(q("#doc_res").textContent) && /الخصم/.test(q("#doc_res").textContent), q("#doc_res").textContent.slice(0, 90));
ok("Docs: the result carries the words around the match", /12%|العقود/.test(q("#doc_res").textContent));
setv("#doc_q", "x");
await wait(300);
ok("Docs: one letter is not searched", /حرفين|two letters/.test(q("#doc_res").textContent));
setv("#doc_q", "");
await wait(200);

click("[data-act='doc-view']"); await wait(350);
ok("Docs: the text opens on the screen", !!q("#page pre") && /سياسة/.test(q("#page pre").textContent));
click("[data-act='doc-view']"); await wait(300);

/* the top search reaches inside the documents too */
setv("#gsearch", "الخصم");
await wait(500);
ok("Docs: the global search finds the document by a word inside it", !!q("#gresults") && /policy\.md/.test(q("#gresults").textContent), q("#gresults") ? q("#gresults").textContent.slice(0, 90) : "no box");
setv("#gsearch", "");
await wait(200);

/* an unsupported type is refused, not stored */
const dcBefore = ev("(DB.data.docfiles||[]).length");
const dtHtml = new (W().DataTransfer)();
dtHtml.items.add(new (W().File)(["<b>x</b>"], "page.html", { type: "text/html" }));
const dcInp = q("#doc_file"); if (dcInp) { dcInp.files = dtHtml.files; click("[data-act='doc-add']"); }
await wait(700);
ok("Docs: an unsupported file type is refused", ev("(DB.data.docfiles||[]).length") === dcBefore);

ok("Docs: the document is in the backup", ev("DB.exportJSON().indexOf('policy.md')") > -1);
ok("Docs: documents live in the business store next to the notes", ev("Array.isArray(DB.data.docfiles)") === true);

click("[data-act='doc-del']"); await wait(300); click("#overlay [data-submit]"); await wait(400);
ok("Docs: delete removes the document", ev("(DB.data.docfiles||[]).length") === 0);

click('[data-act="lang"]'); await wait(700);
ok("Docs: the screen is translated", /Documents & knowledge/.test(D().body.innerText));
if (ev("APP.lang") === "en") { click('[data-act="lang"]'); await wait(700); }
ev("DB.data.docfiles = []; DB.flush();");
