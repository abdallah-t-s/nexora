section("AI + operations research (6.16): a written problem becomes a solved model and a plan");

/* Module 6.16 on screen. The reading and the model are in aiox.js and already
   tested in node; this drives the real screen with a real problem statement. */
const TXT = "شركة توزيع عندها مخازن وعملاء. المخزون: 140, 180, 120. الطلب: 120, 160, 140. تكلفة الشحن للوحدة: 9, 12, 7 / 8, 6, 11 / 13, 10, 5. مدة التوريد بالأيام: 2, 1, 3 / 1, 2, 1 / 3, 2, 1. لازم التسليم خلال 2 يوم.";
const typeText = (t) => ev("(function(){var el=document.getElementById('aior_text');el.value=" + JSON.stringify(t) + ";el.dispatchEvent(new Event('input',{bubbles:true}));return el.value.length})()");

ev("(function(){UI.aior={text:'',parsed:null,solved:null,projectId:''};return 1})()");
await go("#/aior", 900);
await waitFor(() => !!q("#aior_text"), 20000);
ok("AIOR: the sidebar has the module", qa(".nav-item[data-nav='aior']").length === 1);
ok("AIOR: the screen states its real ceiling instead of promising a language model", /سيرفر|server/i.test(D().body.innerText));

/* reading: the figures the parser took from the text are shown by name */
ok("AIOR: the text box is on screen and empty to start with", ev("document.getElementById('aior_text').value") === "");
typeText(TXT);
click("[data-act='aior-read']");
await waitFor(() => /140/.test(ev("(document.getElementById('page')||{}).innerText||''")), 20000);
const readText = ev("(document.getElementById('page')||{}).innerText||''");
ok("AIOR: what was read is shown by name, with the figures it took", /140/.test(readText) && /180/.test(readText) && /المخزون|Stock/i.test(readText), readText.slice(0, 120));
ok("AIOR: the deadline read from the text is shown as a figure", ev("JSON.stringify(UI.aior.parsed.deadline)") === "2", ev("String(UI.aior.parsed.deadline)"));
ok("AIOR: the reading keeps the numbers typed in the text, not invented ones", ev("JSON.stringify(UI.aior.parsed.cost)") === "[[9,12,7],[8,6,11],[13,10,5]]");

/* solving: a real engine result with a lane table and the binding constraints */
click("[data-act='aior-solve']");
await waitFor(() => ev("!!(UI.aior.solved && UI.aior.solved.status)"), 20000);
const solvedCost = ev("UI.aior.solved.cost");
ok("AIOR: the solve produces an optimal result from the engine", ev("UI.aior.solved.status") === "optimal" && typeof solvedCost === "number" && solvedCost > 0, String(solvedCost));
ok("AIOR: the lane table is drawn with one row per used lane", qa("#page table tbody tr").length === ev("UI.aior.solved.lanes.length") + 1);
ok("AIOR: the result names the constraints that bound it", ev("UI.aior.solved.binding.length") > 0 && /حدّت الحل|bounds the solution/i.test(ev("(document.getElementById('page')||{}).innerText||''")));
ok("AIOR: no lane longer than the deadline is in the plan", ev("UI.aior.solved.lanes.every(function(l){return UI.aior.parsed.lead[l.i][l.j]<=2})") === true);
ok("AIOR: the comparison against the hand-built plan is a computed figure", ev("UI.aior.solved.savings") === 240, String(ev("UI.aior.solved.savings")));

/* the decision becomes real records through the store */
const projBefore = ev("(DB.data.projects||[]).length");
const taskBefore = ev("(DB.data.tasks||[]).length");
click("[data-act='aior-plan']");
await waitFor(() => ev("(DB.data.projects||[]).length") === projBefore + 1, 20000);
ok("AIOR: turning the decision into a plan creates one project", ev("(DB.data.projects||[]).length") === projBefore + 1);
ok("AIOR: the project carries the computed cost as its budget", ev("DB.data.projects[0].budget") === solvedCost, ev("String(DB.data.projects[0].budget)"));
ok("AIOR: one task per lane is created and linked to the project", ev("(DB.data.tasks||[]).length") === taskBefore + ev("UI.aior.solved.lanes.length") && ev("DB.data.tasks.filter(function(t){return t.projectId===DB.data.projects[0].id}).length") === ev("UI.aior.solved.lanes.length"));
ok("AIOR: the screen links to the project it created", ev("(document.querySelector('#page a[href=\"#/projects\"]')||{}).innerText||''").length > 0);

/* a text outside the grammar is refused, and nothing is invented from it */
ev("(function(){UI.aior={text:'',parsed:null,solved:null,projectId:''};return 1})()");
await go("#/aior", 700);
typeText("ابني لي تطبيق موبايل حلو");
click("[data-act='aior-read']");
await waitFor(() => /القواعد|grammar/i.test(ev("(document.getElementById('page')||{}).innerText||''")), 20000);
const refusal = ev("(document.getElementById('page')||{}).innerText||''");
ok("AIOR: text outside the grammar is refused with a reason on screen", /القواعد|grammar/i.test(refusal));
ok("AIOR: the refused text produces no model and no figure", ev("UI.aior.parsed.ok") === false && ev("UI.aior.solved") === null);
ok("AIOR: the refused screen shows no NaN, undefined or [object", !/NaN|undefined|\[object/.test(refusal));

/* empty state */
ev("(function(){UI.aior={text:'',parsed:null,solved:null,projectId:''};return 1})()");
await go("#/aior", 600);
const emptyText = ev("(document.getElementById('page')||{}).innerText||''");
ok("AIOR: with nothing typed the screen renders its own text without NaN or undefined", emptyText.length > 40 && !/NaN|undefined|\[object/.test(emptyText));
ok("AIOR: in Arabic the screen is right to left and the box exists", ev("document.documentElement.dir") === "rtl" && !!q("#aior_text"));
