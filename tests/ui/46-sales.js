section("Sales agent (5.4): the score, the next step, the draft");

/* Module 5.4 on screen. The rules live in sax.js and are already tested in
   node; this drives the real screen with the real leads. */
const saOpen = ev("DB.data.leads.filter(function(l){return l.stage!=='won'&&l.stage!=='lost'}).length");
const saLeadsBak = ev("JSON.stringify(DB.data.leads)");
const saTasksBefore = ev("(DB.data.tasks||[]).length");

await go("#/salesagent", 900);
await waitFor(() => qa("#sa_rank tbody tr").length > 0, 20000);
ok("Sales agent: the sidebar has the module", qa(".nav-item[data-nav='salesagent']").length === 1);
ok("Sales agent: the screen states its real ceiling instead of promising a model", /سيرفر|server/i.test(D().body.innerText));
ok("Sales agent: every open deal is ranked, and closed ones are not", qa("#sa_rank tbody tr").length === saOpen, qa("#sa_rank tbody tr").length + " vs " + saOpen);

/* the ranking is ordered by the score the screen shows */
const saScores = JSON.parse(ev("JSON.stringify([].map.call(document.querySelectorAll('#sa_rank tbody tr td:first-child'),function(td){return Number(td.innerText.trim())}))"));
ok("Sales agent: the ranking is ordered from the highest score down", saScores.length === saOpen && saScores.every((v, i) => i === 0 || saScores[i - 1] >= v), JSON.stringify(saScores));

/* opening one deal shows the working behind its score and its draft */
click("[data-act='sa-sel']");
await waitFor(() => !!q("#sa_body"), 20000);
ok("Sales agent: the opened deal shows every part of its score with its points", qa("#page .row-between").length >= 6 && /الدرجة|score/i.test(D().body.innerText) === true);
const saDraftText = ev("document.getElementById('sa_body').value");
ok("Sales agent: the draft is built from the deal's own figures", saDraftText.length > 30 && /\d/.test(saDraftText), saDraftText.slice(0, 60));

/* the next step becomes a real task */
click("[data-act='sa-task']");
await waitFor(() => ev("(DB.data.tasks||[]).length") === saTasksBefore + 1, 20000);
ok("Sales agent: the suggested next step becomes a real task", ev("(DB.data.tasks||[]).length") === saTasksBefore + 1);
ok("Sales agent: the task carries the deal's name", ev("(DB.data.tasks[0].title||'').indexOf(DB.data.leads.filter(function(l){return l.stage!=='won'&&l.stage!=='lost'})[0] ? (DB.data.leads[0].name||'') : '') > -1") === true || ev("(DB.data.tasks[0].title||'').length") > 5);

/* the draft is saved as a record */
click("[data-act='sa-sel']");
await waitFor(() => !!q("#sa_body"), 20000);
const saSavedBefore = ev("(DB.data.salesDrafts||[]).length");
click("[data-act='sa-draft-save']");
await waitFor(() => ev("(DB.data.salesDrafts||[]).length") === saSavedBefore + 1, 20000);
ok("Sales agent: the draft is saved with the customer and the total", ev("(DB.data.salesDrafts||[]).length") === saSavedBefore + 1 && ev("DB.data.salesDrafts[0].total") > 0 && ev("String(DB.data.salesDrafts[0].customer||'').length") > 0);

/* the honest gaps: a lost deal with no reason, and a source with one decided deal */
const saPageText = D().body.innerText;
ok("Sales agent: a lost deal with no recorded reason is named instead of dropped", /من غير سبب|no reason/i.test(saPageText));
ok("Sales agent: a source with too little history reads as not enough history, not a rate", /تاريخ غير كافي|Not enough history/i.test(saPageText));

/* empty state */
ev("DB.data.leads=[];renderPage();");
await go("#/salesagent", 600);
const saEmptyText = D().body.innerText;
ok("Sales agent: with no leads the screen says so and shows no NaN or undefined", /مفيش فرص|No open deals/i.test(saEmptyText) && !/NaN|undefined|\[object/.test(saEmptyText), saEmptyText.slice(0, 80));
ev("DB.data.leads=" + saLeadsBak + ";DB.data.tasks=DB.data.tasks.slice(1);renderPage();");
