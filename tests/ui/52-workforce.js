section("Agent workforce (5.7): one request, one report, a permission that stops an agent, and a suggestion that becomes a task");

/* Module 5.7 on screen. The arithmetic lives in awx.js and is tested in node;
   this drives the real screen: fixtures go into the same collections the
   invoices, leads and tasks screens write, the lead agent is asked for a
   report, the figures are read back off the page, a suggestion is turned into
   a real task through the store, and an agent is stopped from the permission
   card and named in the report instead of disappearing. */
ev("(function(){window.__awfErrs=[];window.addEventListener('error',function(e){try{window.__awfErrs.push(String(e.message||'')+' @'+(e.filename||'')+':'+(e.lineno||''))}catch(x){}});window.addEventListener('unhandledrejection',function(e){try{window.__awfErrs.push('rej:'+String((e.reason&&e.reason.message)||e.reason))}catch(x){}});return 1})()");
const awfBak = ev("DB.exportJSON()");
const awfTasksLen = ev("(DB.data.tasks||[]).length");
const awfInvoicesBak = ev("JSON.stringify(DB.data.invoices||[])");
const awfLeadsBak = ev("JSON.stringify(DB.data.leads||[])");
const awfTasksBak = ev("JSON.stringify(DB.data.tasks||[])");
const awfPermsBak = ev("JSON.stringify(DB.data.agentPerms||null)");

ev("(function(){DB.data.invoices=["
  + "{id:'awf-i1',number:'INV-1',customer:'شركة النور',issue:'2026-12-02',due:'2026-12-20',amount:1000,status:'sent'},"
  + "{id:'awf-i2',number:'INV-2',customer:'الشرق',issue:'2026-11-01',due:'2026-11-15',amount:4000,status:'sent'},"
  + "{id:'awf-i3',number:'INV-3',customer:'الشرق',issue:'2026-11-10',due:'2026-11-24',amount:2000,status:'paid'}];"
  + "DB.data.leads=[{id:'awf-l1',name:'فرصة',value:100000,stage:'proposal',probability:50,source:'إحالة',due:'2026-12-20'},"
  + "{id:'awf-l2',name:'فرصة تانية',value:50000,stage:'qualified',probability:20,source:'موقع',due:'2026-11-30'}];"
  + "DB.data.tasks=[];DB.data.agentPerms={};return 1})()");

await go("#/workforce", 900);
await waitFor(() => /فريق الوكلاء|Agent workforce/.test(D().body.innerText), 25000);
ok("Agent workforce: the sidebar has the module", qa(".nav-item[data-nav='workforce']").length === 1);
ok("Agent workforce: the screen states its real ceiling instead of promising agents that wake on their own", /مفيش تشغيل في الخلفية|no background execution/i.test(D().body.innerText));
ok("Agent workforce: the screen raises no error while it renders", ev("JSON.stringify(window.__awfErrs||[])") === "[]", ev("JSON.stringify(window.__awfErrs||[])"));
ok("Agent workforce: the permission card names every agent of the specification", qa("#page select[data-act='wf-perm']").length === 13, String(qa("#page select[data-act='wf-perm']").length));

/* one request, one report */
setv("#wfReq", "راجع المالية");
click("[data-act='wf-run']");
await waitFor(() => /تقرير الوكيل الرئيسي|lead agent's report/.test(D().body.innerText) && qa("[data-act='wf-task']").length > 0, 25000);
const awfText = ev("(document.getElementById('page')||{}).innerText||''");
ok("Agent workforce: the lead agent routes the request to the finance agent", /وكيل المالية|Financial agent/.test(awfText), awfText.slice(0, 140));
ok("Agent workforce: the collection rate on the screen is the one the invoices give", /28\.57/.test(awfText), awfText.slice(0, 200));
ok("Agent workforce: the overdue invoice is on the screen with its value", /INV-2/.test(awfText) && /4000|4,000/.test(awfText), awfText.slice(0, 200));
ok("Agent workforce: every finding is labelled a fact, an estimate or a suggestion", /حقيقة من سجلاتك|fact from your records/.test(awfText) && /اقتراح|suggestion/i.test(awfText));
ok("Agent workforce: the report states how many agents ran and how many findings came back", /وكيل اشتغل|agents ran/.test(awfText) && /نتيجة|findings/.test(awfText));
ok("Agent workforce: no figure or month on the populated report reads NaN or undefined", !/NaN|undefined/.test(awfText), awfText.slice(0, 200));

/* a suggestion becomes a real task through the store, and only when pressed */
const awfBefore = ev("(DB.data.tasks||[]).length");
click("[data-act='wf-task']");
await waitFor(() => ev("(DB.data.tasks||[]).length") === awfBefore + 1, 20000);
ok("Agent workforce: a suggestion becomes a task through the store", ev("(DB.data.tasks||[]).length") === awfBefore + 1);
ok("Agent workforce: the created task carries the record the agent named", /INV-2/.test(ev("String((DB.data.tasks||[])[0].title||'')")), ev("String((DB.data.tasks||[])[0].title||'')"));
ok("Agent workforce: the run is written to the audit trail", ev("((DB.data.audit||[]).filter(function(a){return String(a.act||'').indexOf('workforce.run')===0}).length)") > 0);

/* a permission stops an agent, and the report says so instead of hiding it */
setv("select[data-act='wf-perm'][data-id='finance']", "off");
await waitFor(() => ev("String((DB.data.agentPerms||{}).finance||'')") === "off", 15000);
ok("Agent workforce: the permission card writes the level it was set to", ev("String((DB.data.agentPerms||{}).finance||'')") === "off");
await go("#/dashboard", 300);
await go("#/workforce", 700);
setv("#wfReq", "راجع المالية");
click("[data-act='wf-run']");
await waitFor(() => /متوقفين|stopped/i.test(D().body.innerText), 25000);
const awfStopped = ev("(document.getElementById('page')||{}).innerText||''");
ok("Agent workforce: a stopped agent is named in the report instead of quietly disappearing", /متوقفين|Agents stopped/i.test(awfStopped) && /وكيل المالية|Financial agent/.test(awfStopped), awfStopped.slice(0, 200));
ok("Agent workforce: a stopped agent produces no findings", qa("[data-act='wf-task']").length === 0);

/* a request no agent covers says so instead of inventing a report */
ev("(function(){DB.data.agentPerms={};return 1})()");
setv("#wfReq", "اطبخ لي عشاء");
click("[data-act='wf-run']");
await waitFor(() => /مفيش وكيل متخصص|No specialist agent/.test(D().body.innerText), 25000);
ok("Agent workforce: a request outside every agent's scope is refused, not answered", /مفيش وكيل متخصص|No specialist agent/.test(ev("(document.getElementById('page')||{}).innerText||''")));

/* with no records at all, nothing is invented */
ev("(function(){DB.data.invoices=[];DB.data.leads=[];DB.data.tasks=[];return 1})()");
await go("#/dashboard", 300);
await go("#/workforce", 700);
click("[data-act='wf-all']");
await waitFor(() => /مفيش سجلات للقراءة|no records to read/i.test(D().body.innerText), 25000);
const awfEmpty = ev("(document.getElementById('page')||{}).innerText||''");
ok("Agent workforce: with no records every agent says it has nothing to read instead of advising", /مفيش سجلات للقراءة|no records to read/i.test(awfEmpty));
ok("Agent workforce: no figure on the empty screen is NaN or undefined", !/NaN|undefined/.test(awfEmpty), awfEmpty.slice(0, 160));

ev("DB.data.invoices=" + awfInvoicesBak + ";DB.data.leads=" + awfLeadsBak + ";DB.data.tasks=" + awfTasksBak + ";DB.data.agentPerms=" + awfPermsBak + ";1");
ev("DB.importJSON(" + JSON.stringify(awfBak) + ")");
ok("Agent workforce: the records are back as they were before the fixtures", ev("(DB.data.tasks||[]).length") === awfTasksLen);
