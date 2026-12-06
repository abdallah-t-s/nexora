section("Industry intelligence (9.16): thirteen packs, indicators from the records, procedures that install, a checklist that becomes tasks");

/* Module 9.16 on screen. The arithmetic lives in indx.js and is tested in node;
   this drives the real screen: fixtures go into the same collections the other
   screens write, the indicators are read back off the page, a pack is chosen,
   its procedures are installed into the operations module, and its checklist
   becomes real tasks - and a pack with no records says what is missing instead
   of printing a zero. */
ev("(function(){window.__indErrs=[];window.addEventListener('error',function(e){try{window.__indErrs.push(String(e.message||'')+' @'+(e.filename||'')+':'+(e.lineno||''))}catch(x){}});window.addEventListener('unhandledrejection',function(e){try{window.__indErrs.push('rej:'+String((e.reason&&e.reason.message)||e.reason))}catch(x){}});return 1})()");
const indBak = ev("DB.exportJSON()");
const indProcsBak = ev("JSON.stringify(DB.data.procedures||[])");
const indTasksBak = ev("JSON.stringify(DB.data.tasks||[])");
const indStateBak = ev("JSON.stringify(DB.data.industry||null)");

ev("(function(){DB.data.invoices=["
  + "{id:'ind-i1',number:'INV-1',customer:'A',issue:'2026-10-01',due:'2026-11-01',amount:1000,status:'paid'},"
  + "{id:'ind-i2',number:'INV-2',customer:'A',issue:'2026-11-20',due:'2026-12-20',amount:500,status:'sent'},"
  + "{id:'ind-i3',number:'INV-3',customer:'B',issue:'2026-10-15',due:'2026-11-15',amount:500,status:'overdue'}];"
  + "DB.data.expenses=[{id:'ind-e1',category:'rent',vendor:'مقر',date:'2026-11-05',amount:400}];"
  + "DB.data.inventory=[{id:'ind-k1',name:'صنف أ',qty:10,reorder:12,demand:365,cost:5,price:9},{id:'ind-k2',name:'صنف ب',qty:40,reorder:10,demand:730,cost:2,price:4}];"
  + "DB.data.procedures=[];DB.data.industry=null;DB.data.tasks=[];return 1})()");

await go("#/industry", 900);
await waitFor(() => /ذكاء القطاعات|Industry intelligence/.test(D().body.innerText), 25000);
ok("Industry intelligence: the sidebar has the module", qa(".nav-item[data-nav='industry']").length === 1);
ok("Industry intelligence: the screen raises no error while it renders", ev("JSON.stringify(window.__indErrs||[])") === "[]", ev("JSON.stringify(window.__indErrs||[])"));
ok("Industry intelligence: all thirteen industries are on the screen", qa("#page [data-act='in-pick']").length === 13, String(qa("#page [data-act='in-pick']").length));
ok("Industry intelligence: with no pack installed the screen says so instead of pretending one is", /مفيش قطاع مثبّت|No industry installed/.test(D().body.innerText));
ok("Industry intelligence: the indicators are computed from the records on the page", qa("#page .kpi").length >= 6, String(qa("#page .kpi").length));
const indText0 = ev("(document.getElementById('page')||{}).innerText||''");
ok("Industry intelligence: the margin on the screen is the one the invoices and expenses give", /60%/.test(indText0), indText0.slice(0, 300));
ok("Industry intelligence: the collection rate on the screen is paid over invoiced", /50%/.test(indText0), indText0.slice(0, 300));
ok("Industry intelligence: the indicator the device cannot compute names the missing record, not a zero", /بيحتاج سجلات|needs records/.test(indText0), indText0.slice(0, 400));
ok("Industry intelligence: no figure on the populated screen reads NaN or undefined", !/NaN|undefined/.test(indText0), indText0.slice(0, 300));
ok("Industry intelligence: the screen states its real ceiling", /الحد الحقيقي|The real ceiling/.test(D().body.innerText));

/* choosing another pack recomputes its own indicators */
click("[data-act='in-pick'][data-id='trade']");
await waitFor(() => qa("[data-act='in-install'][data-id='trade']").length === 1, 20000);
const indText1 = ev("(document.getElementById('page')||{}).innerText||''");
ok("Industry intelligence: choosing the trade pack shows its own indicators, not the software ones", /قيمة المخزون|Stock value/.test(indText1), indText1.slice(0, 300));
ok("Industry intelligence: stock value on the screen is quantity times cost", /130/.test(indText1), indText1.slice(0, 300));
ok("Industry intelligence: the chosen pack's procedures are listed with their standard times", qa("#page .card .card-title").length >= 3 && /دقيقة|min/.test(indText1));

/* installing writes real procedures into the operations module */
const indProcsBefore = ev("(DB.data.procedures||[]).length");
click("[data-act='in-install'][data-id='trade']");
await waitFor(() => ev("(DB.data.procedures||[]).length") === indProcsBefore + 3, 20000);
ok("Industry intelligence: installing a pack writes its three procedures into the store", ev("(DB.data.procedures||[]).length") === indProcsBefore + 3, String(ev("(DB.data.procedures||[]).length")));
ok("Industry intelligence: the installed procedures carry the pack's own steps", ev("(DB.data.procedures||[]).filter(function(p){return /:/.test(p.stepsText||'')}).length") === 3);
ok("Industry intelligence: the operations module can parse the installed steps", ev("OPSX.steps((DB.data.procedures||[])[0]).length") >= 4, String(ev("OPSX.steps((DB.data.procedures||[])[0]).length")));
ok("Industry intelligence: the installed pack is recorded on the dataset with its date", ev("(DB.data.industry||{}).id") === "trade" && /^\d{4}-\d{2}-\d{2}$/.test(ev("(DB.data.industry||{}).at") || ""), ev("JSON.stringify(DB.data.industry||{})"));
click("[data-act='in-install'][data-id='trade']");
await waitFor(() => /كل إجراءات القطاع موجودة|already here/.test(D().body.innerText), 20000);
ok("Industry intelligence: a second install adds nothing and says so", ev("(DB.data.procedures||[]).length") === indProcsBefore + 3 && /كل إجراءات القطاع موجودة|already here/.test(D().body.innerText));

/* the checklist is real state, and it becomes real tasks */
const indTasksBefore = ev("(DB.data.tasks||[]).length");
ev("(function(){var b=document.querySelector(\"[data-act='in-check'][data-key='c0']\");b.checked=true;b.dispatchEvent(new Event('change',{bubbles:true}));return 1})()");
await waitFor(() => ev("((DB.data.industry||{}).done||{}).c0") === 1, 20000);
ok("Industry intelligence: ticking a checklist item is stored on the dataset", ev("((DB.data.industry||{}).done||{}).c0") === 1);
ok("Industry intelligence: the ticked item survives a redraw", /line-through/.test(ev("(document.getElementById('page')||{}).innerHTML||''")));
click("[data-act='in-tasks'][data-id='trade']");
await waitFor(() => ev("(DB.data.tasks||[]).length") > indTasksBefore, 20000);
ok("Industry intelligence: the unticked checklist items become real tasks", ev("(DB.data.tasks||[]).length") === indTasksBefore + 5, String(ev("(DB.data.tasks||[]).length")));
ok("Industry intelligence: the tasks it creates say which module and pack they came from", /9\.16/.test(ev("((DB.data.tasks||[])[0]||{}).desc || ''")), ev("((DB.data.tasks||[])[0]||{}).desc || ''"));

/* the same screen in English */
ev("setLang('en')");
await go("#/industry", 900);
await waitFor(() => /Industry intelligence/.test(D().body.innerText), 25000);
const indEn = ev("(document.getElementById('page')||{}).innerText||''");
ok("Industry intelligence: the English screen renders with the same thirteen packs", qa("#page [data-act='in-pick']").length === 13 && /Software & technology/.test(indEn));
ok("Industry intelligence: the English screen has no NaN or undefined", !/NaN|undefined/.test(indEn), indEn.slice(0, 300));
ev("setLang('ar')");
await go("#/industry", 700);

ev("DB.importJSON(" + JSON.stringify(indBak) + ")");
ok("Industry intelligence: the backup restores the procedures and tasks afterwards", ev("JSON.stringify(DB.data.procedures||[])") === indProcsBak && ev("JSON.stringify(DB.data.tasks||[])") === indTasksBak);
ev("DB.data.industry=" + (indStateBak === "null" ? "null" : indStateBak) + ";DB.save();1");
