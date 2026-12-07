section("Operations agent (5.5): measuring against the standard, and a finding that becomes a task");

/* Module 5.5 on screen. The judgement lives in oax.js and is tested in node;
   this drives the real screen: fixtures go into the same collections the
   procedures and runs screens write, then the numbers on the page are read
   back and one finding is turned into a real task through the store. */
ev("(function(){window.__oaErrs=[];window.addEventListener('error',function(e){try{window.__oaErrs.push(String(e.message||'')+' @'+(e.filename||'')+':'+(e.lineno||''))}catch(x){}});window.addEventListener('unhandledrejection',function(e){try{window.__oaErrs.push('rej:'+String((e.reason&&e.reason.message)||e.reason))}catch(x){}});return 1})()");
const oaFullBak = ev("DB.exportJSON()");
const oaTasksLen = ev("(DB.data.tasks||[]).length");
const oaProcsBak = ev("JSON.stringify(DB.data.procedures||[])");
const oaRunsBak = ev("JSON.stringify(DB.data.opsRuns||[])");
const oaTasksBak = ev("JSON.stringify(DB.data.tasks||[])");
const oaProjectsBak = ev("JSON.stringify(DB.data.projects||[])");

ev("(function(){DB.data.procedures=[{id:'oa-p1',name:'تغليف تجريبي',stepsText:'استلام: 5\\nتغليف: 3\\nفحص: 2'}];"
  + "DB.data.opsRuns=[{id:'oa-r1',procedureId:'oa-p1',date:'2026-11-01',quantity:10,defectQty:0,stageMin:[50,90,20]},"
  + "{id:'oa-r2',procedureId:'oa-p1',date:'2026-11-10',quantity:10,defectQty:1,stageMin:[50,100,20]},"
  + "{id:'oa-r3',procedureId:'oa-p1',date:'2026-11-20',quantity:10,defectQty:3,stageMin:[50,110,20]}];"
  + "DB.data.tasks=[{id:'oa-t1',title:'مهمة متأخرة',status:'todo',assignee:'سارة',due:'2026-12-01',priority:'urgent'},"
  + "{id:'oa-t2',title:'ب',status:'todo',assignee:'سارة',due:'2026-12-20',priority:'high'},"
  + "{id:'oa-t3',title:'ج',status:'todo',assignee:'سارة',due:'2026-12-30',priority:'medium'},"
  + "{id:'oa-t5',title:'ه',status:'todo',assignee:'كريم',due:'2026-12-25',priority:'low'}];"
  + "DB.data.projects=[{id:'oa-pr1',name:'مشروع متأخر',status:'active',end:'2026-11-30',manager:'منى'}];"
  + "return 1})()");

await go("#/opsagent", 900);
await waitFor(() => /وكيل العمليات|Operations agent/.test(D().body.innerText) && qa("#page section.card").length > 0, 25000);
ok("Operations agent: the sidebar has the module", qa(".nav-item[data-nav='opsagent']").length === 1);
ok("Operations agent: the screen states its real ceiling instead of promising background monitoring", /مفيش مراقبة في الخلفية|no background monitoring/i.test(D().body.innerText));

const oaText = D().body.innerText;
ok("Operations agent: the screen raises no error while it renders", ev("JSON.stringify(window.__oaErrs||[])") === "[]", ev("JSON.stringify(window.__oaErrs||[])"));
ok("Operations agent: the indicators are on the screen", /وحدات|Units/.test(oaText) && /نسبة العيوب|Defect rate/.test(oaText) && /الالتزام بالمواعيد|On time/.test(oaText));
ok("Operations agent: the units figure is the 30 units that actually ran", /\b30\b/.test(oaText), oaText.slice(0, 120));

/* the bottleneck stage carries 59% of the time, at 10 minutes a unit against a standard of 3 */
ok("Operations agent: the bottleneck is named with its share and its gap", /تغليف/.test(oaText) && /59%/.test(oaText) && /\b10\b/.test(oaText), oaText.slice(0, 200));
/* the number of days is read from the domain logic rather than typed into the test:
   a fixed date in the fixture would go stale the moment the calendar moved on */
const oaDays = ev("(function(){try{var f=OAX.findings({procs:DB.data.procedures,runs:DB.data.opsRuns,tasks:DB.data.tasks,projects:DB.data.projects});var x=f.filter(function(y){return y.code==='late_tasks'})[0];return x?x.params.days:-1}catch(e){return -1}})()");
ok("Operations agent: the findings carry the days late, not just a label", oaDays > 0 && new RegExp("\\b" + oaDays + "\\s*(يوم|days)", "i").test(oaText), oaDays + " / " + oaText.slice(0, 200));

/* a finding becomes a real task */
const oaTasksBefore = ev("(DB.data.tasks||[]).length");
click("[data-act='oa-task']");
await waitFor(() => ev("(DB.data.tasks||[]).length") === oaTasksBefore + 1, 20000);
ok("Operations agent: a finding becomes a task through the store", ev("(DB.data.tasks||[]).length") === oaTasksBefore + 1);
const oaTaskTitle = ev("String((DB.data.tasks||[])[0].title||'')");
ok("Operations agent: the created task carries the finding's own words", oaTaskTitle.length > 8 && /متأخر|late/i.test(oaTaskTitle), oaTaskTitle);

/* an empty company gets no invented advice */
ev("(function(){DB.data.procedures=[];DB.data.opsRuns=[];DB.data.tasks=[];DB.data.projects=[];return 1})()");
await go("#/dashboard", 300);
await go("#/opsagent", 900);
await waitFor(() => qa("#page section.card").length > 0, 20000);
const oaEmpty = D().body.innerText;
ok("Operations agent: with no records it says nothing needs attention instead of advising", /مفيش حاجة محتاجة تدخل|Nothing needs attention/i.test(oaEmpty), oaEmpty.slice(0, 160));
ok("Operations agent: no figure on the empty screen is NaN or undefined", !/NaN|undefined/.test(oaEmpty));

ev("DB.data.procedures=" + oaProcsBak + ";DB.data.opsRuns=" + oaRunsBak
  + ";DB.data.tasks=" + oaTasksBak + ";DB.data.projects=" + oaProjectsBak + ";1");
ev("DB.importJSON(" + JSON.stringify(oaFullBak) + ")");
ok("Operations agent: the records are back as they were before the fixtures", ev("Array.isArray(DB.data.tasks)") && ev("(DB.data.tasks||[]).length") === oaTasksLen);
