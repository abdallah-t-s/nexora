section("Knowledge agent (5.6): quoting sources, summarising, conflicts");

/* Module 5.6 on screen. Retrieval and extraction live in kax.js and are already
   tested in node; this drives the real screen over the demo records. */
const kaNotesBak = ev("JSON.stringify(DB.data.notes||[])");
const kaContractsBak = ev("JSON.stringify(DB.data.contracts||[])");
const kaDocsBak = ev("JSON.stringify(DB.data.docs||[])");

await go("#/knowledgeagent", 900);
await waitFor(() => !!q("#ka_q"), 20000);
ok("Knowledge agent: the sidebar has the module", qa(".nav-item[data-nav='knowledgeagent']").length === 1);
ok("Knowledge agent: the screen states its real ceiling instead of promising a model", /سيرفر|server/i.test(D().body.innerText));

/* a word taken from the first record, so the search has something real to find */
const kaWord = ev("(function(){var n=(DB.data.notes||[])[0]||{};var t=String(n.body||n.title||'').split(/\\s+/).filter(function(x){return x.length>4});return t[0]||''})()");
ok("Knowledge agent: there is a record to search", typeof kaWord === "string" && kaWord.length > 3, String(kaWord));

ev("(function(){var el=document.getElementById('ka_q');el.value=" + JSON.stringify(kaWord) + ";el.dispatchEvent(new Event('input',{bubbles:true}));return 1})()");
click("[data-act='ka-go']");
await waitFor(() => /الجواب من المصادر|The answer, from the sources|مفيش مصدر|No record/i.test(D().body.innerText), 20000);
const kaAnswerText = D().body.innerText;
ok("Knowledge agent: the answer names the record it came from", /الجواب من المصادر|The answer, from the sources/i.test(kaAnswerText) && qa("#page section.card div[style*='border-inline-start']").length > 0, kaAnswerText.slice(0, 80));

/* a question nothing answers is refused, not invented */
ev("(function(){var el=document.getElementById('ka_q');el.value='زززززززز';el.dispatchEvent(new Event('input',{bubbles:true}));return 1})()");
click("[data-act='ka-go']");
await waitFor(() => /مفيش مصدر|No record/i.test(D().body.innerText), 20000);
ok("Knowledge agent: a question with no source is refused instead of answered", /مفيش مصدر|No record/i.test(D().body.innerText));

/* one record: summary, extracted facts, related records */
click("[data-act='ka-pick']");
await waitFor(() => /معلومات مستخرجة|Extracted information/i.test(D().body.innerText), 20000);
const kaDetailText = D().body.innerText;
ok("Knowledge agent: the record shows a summary, the extracted facts and related records", /الملخص|The summary/i.test(kaDetailText) && /معلومات مستخرجة|Extracted information/i.test(kaDetailText) && /سجلات مرتبطة|Related records/i.test(kaDetailText));
ok("Knowledge agent: the summary says how many sentences it kept of how many", /جملة من|sentences of/i.test(kaDetailText));

/* the summary becomes a real note */
const kaNotesBefore = ev("(DB.data.notes||[]).length");
click("[data-act='ka-note']");
await waitFor(() => ev("(DB.data.notes||[]).length") === kaNotesBefore + 1, 20000);
ok("Knowledge agent: the summary is saved as a note through the store", ev("(DB.data.notes||[]).length") === kaNotesBefore + 1);
ok("Knowledge agent: the saved note carries the summary text", ev("String((DB.data.notes||[])[0].body||'').length") > 20);

/* duplicates and conflicts are reported, or said to be none */
const kaCmpText = D().body.innerText;
ok("Knowledge agent: duplicates and conflicts have their own sections", /تكرار|Duplicates/i.test(kaCmpText) && /تعارض|Conflicts/i.test(kaCmpText));

/* empty state */
ev("DB.data.notes=[];DB.data.contracts=[];if(DB.data.docs)DB.data.docs=[];UI.ka={q:'',ans:null,id:''};renderPage();");
await go("#/knowledgeagent", 600);
const kaEmpty = D().body.innerText;
ok("Knowledge agent: with nothing to index the screen says so without NaN or undefined", /مفيش نصوص مفهرسة|Nothing indexed/i.test(kaEmpty) && !/NaN|undefined|\[object/.test(kaEmpty), kaEmpty.slice(0, 60));

ev("DB.data.notes=" + kaNotesBak + ";DB.data.contracts=" + kaContractsBak + ";if(DB.data.docs)DB.data.docs=" + kaDocsBak + ";DB.data.notes=DB.data.notes.slice(1);renderPage();");
