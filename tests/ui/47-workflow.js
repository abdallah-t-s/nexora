section("Workflow engine (7.2)");

/* ---- a schedule, an approver, and the owner a run hands the task to ---- */
ev("(function(){DB.data.workflows=[];DB.data.wfRuns=[];DB.flush();UI.wfDraft=null;return 1;})()");
await go("#/workflow", 1200);
click("[data-act='wf-new']");
await wait(400);
ok("Workflow: the builder carries a schedule control", qa("#wfSched").length === 1 && qa("#wfSchedTime").length === 1);
setv("#wfName", "متابعة أسبوعية");
setv("#wfKind", "approval");
await wait(300);
ok("Workflow: an approval step asks who decides it", qa("#wfWho").length === 1);
setv("#wfWho", "مدير التشغيل");
setv("#wfText", "موافقة على المتابعة");
click("[data-act='wf-add-step']");
await wait(400);
ok("Workflow: the approver is kept on the step", ev("(UI.wfDraft.steps[0]||{}).who") === "مدير التشغيل", JSON.stringify(ev("UI.wfDraft.steps[0]||{}")));
ev("(function(){UI.wfDraft=null;DB.data.workflows=[];DB.data.wfRuns=[];" +
   "DB.data.workflows.push({id:'wf_s1',name:'مسح يومي',target:'customers',onError:'stop',sched:{kind:'daily',time:'00:00',days:2,lastRun:''}," +
   "steps:[{kind:'assign',owner:'سارة',cond:{field:'',op:'eq',value:''}},{kind:'task',title:'متابعة {name}',cond:{field:'',op:'eq',value:''}}]});" +
   "DB.data.customers=DB.data.customers||[];if(!DB.data.customers.length)DB.data.customers.push({id:'c1',name:'شركة النور'});DB.flush();return 1;})()");
await go("#/dashboard", 500);
await go("#/workflow", 1800);
ok("Workflow: a due schedule runs by itself when the app is open", ev("(DB.data.wfRuns||[]).length") === 1 && ev("DB.data.wfRuns[0].trigger") === "sched", JSON.stringify(ev("(DB.data.wfRuns[0]||{}).trigger")));
ok("Workflow: the day is marked so it does not run twice", ev("(DB.data.workflows[0].sched||{}).lastRun") === ev("WFX.dayKey(new Date())"), String(ev("(DB.data.workflows[0].sched||{}).lastRun")));
ok("Workflow: the task it created is handed to the owner the run set", ev("(DB.data.tasks||[]).some(function(x){return /متابعة/.test(x.title)&&x.owner==='سارة';})") === true, JSON.stringify(ev("(DB.data.tasks||[]).slice(-1)[0]||{}")));
await go("#/dashboard", 400);
await go("#/workflow", 1500);
ok("Workflow: opening the screen again the same day does not run it twice", ev("(DB.data.wfRuns||[]).length") === 1, String(ev("(DB.data.wfRuns||[]).length")));
ev("(function(){DB.data.workflows=[];DB.data.wfRuns=[];DB.flush();UI.wfDraft=null;return 1;})()");
await go("#/workflow", 1800);
ok("Workflow: the screen loads its own bundle", ev("typeof viewWorkflow") === "function", String(ev("typeof viewWorkflow")));
ok("Workflow: the nav lists workflow next to automation", qa("a[href='#/workflow']").length >= 1);
ok("Workflow: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("Workflow: the screen still names the real ceiling (a run while the app is closed needs a server)", /سيرفر|server/i.test(D().body.innerText));
ok("Workflow: an empty engine says so", /مفيش سير عمل|No workflows defined/.test((q("#page") || D().body).innerText));

click("[data-act='wf-new']");
await wait(400);
setv("#wfName", "تأهيل عميل جديد");
setv("#wfTarget", "customers");
setv("#wfKind", "task");
await wait(300);
setv("#wfTitle", "اتصل بالعميل الجديد");
click("[data-act='wf-add-step']");
await wait(400);
ok("Workflow: a step is added to the draft", ev("(UI.wfDraft.steps||[]).length") === 1, String(ev("(UI.wfDraft.steps||[]).length")));
setv("#wfKind", "approval");
await wait(300);
setv("#wfText", "موافقة مدير المبيعات");
click("[data-act='wf-add-step']");
await wait(400);
ok("Workflow: a second step of another kind is added", ev("(UI.wfDraft.steps||[]).length") === 2 && ev("UI.wfDraft.steps[1].kind") === "approval", JSON.stringify(ev("UI.wfDraft.steps")));
click("[data-act='wf-save']");
await wait(600);
ok("Workflow: saving stores the workflow with its steps", ev("(DB.data.workflows||[]).length") === 1 && ev("(DB.data.workflows[0].steps||[]).length") === 2, String(ev("(DB.data.workflows||[]).length")));
ok("Workflow: the saved workflow is listed on the screen", /تأهيل عميل جديد/.test((q("#page") || D().body).innerText));

const wfBefore = ev("(DB.data.tasks||[]).length");
click("[data-act='wf-run']");
await wait(700);
ok("Workflow: running creates the run and stops at the approval", ev("(DB.data.wfRuns||[]).length") === 1 && ev("DB.data.wfRuns[0].status") === "waiting", String(ev("(DB.data.wfRuns[0]||{}).status")));
ok("Workflow: the task step produced a real task", ev("(DB.data.tasks||[]).length") === wfBefore + 1 && ev("(DB.data.tasks||[]).some(function(x){return x.title===\"اتصل بالعميل الجديد\";})") === true, ev("(DB.data.tasks||[]).length") + "/" + wfBefore);
ok("Workflow: the run log shows the run with its steps", /تأهيل عميل جديد/.test((q("#page") || D().body).innerText) && qa("[data-act='wf-approve']").length >= 1);
ok("Workflow: the approvals inbox lists the run that is holding", /الموافقات المستنية|Approvals waiting/.test((q("#page") || D().body).innerText));

click("[data-act='wf-approve']");
await wait(700);
ok("Workflow: approving the waiting step finishes the run", ev("DB.data.wfRuns[0].status") === "done" && ev("DB.data.wfRuns[0].steps[1].status") === "done", String(ev("DB.data.wfRuns[0].status")));
ok("Workflow: a finished run offers no approval button", qa("[data-act='wf-approve']").length === 0);

/* ---- a schedule, an approver, and the owner a run hands the task to ---- */
ev("(function(){DB.data.workflows=[];DB.data.wfRuns=[];DB.flush();UI.wfDraft=null;return 1;})()");
await go("#/workflow", 1200);
click("[data-act='wf-new']");
await wait(400);
ok("Workflow: the builder carries a schedule control", qa("#wfSched").length === 1 && qa("#wfSchedTime").length === 1);
setv("#wfName", "متابعة أسبوعية");
setv("#wfKind", "approval");
await wait(300);
ok("Workflow: an approval step asks who decides it", qa("#wfWho").length === 1);
setv("#wfWho", "مدير التشغيل");
setv("#wfText", "موافقة على المتابعة");
click("[data-act='wf-add-step']");
await wait(400);
ok("Workflow: the approver is kept on the step", ev("(UI.wfDraft.steps[0]||{}).who") === "مدير التشغيل", JSON.stringify(ev("UI.wfDraft.steps[0]||{}")));
ev("(function(){UI.wfDraft=null;DB.data.workflows=[];DB.data.wfRuns=[];" +
   "DB.data.workflows.push({id:'wf_s1',name:'مسح يومي',target:'customers',onError:'stop',sched:{kind:'daily',time:'00:00',days:2,lastRun:''}," +
   "steps:[{kind:'assign',owner:'سارة',cond:{field:'',op:'eq',value:''}},{kind:'task',title:'متابعة {name}',cond:{field:'',op:'eq',value:''}}]});" +
   "DB.data.customers=DB.data.customers||[];if(!DB.data.customers.length)DB.data.customers.push({id:'c1',name:'شركة النور'});DB.flush();return 1;})()");
await go("#/dashboard", 500);
await go("#/workflow", 1800);
ok("Workflow: a due schedule runs by itself when the app is open", ev("(DB.data.wfRuns||[]).length") === 1 && ev("DB.data.wfRuns[0].trigger") === "sched", JSON.stringify(ev("(DB.data.wfRuns[0]||{}).trigger")));
ok("Workflow: the day is marked so it does not run twice", ev("(DB.data.workflows[0].sched||{}).lastRun") === ev("WFX.dayKey(new Date())"), String(ev("(DB.data.workflows[0].sched||{}).lastRun")));
ok("Workflow: the task it created is handed to the owner the run set", ev("(DB.data.tasks||[]).some(function(x){return /متابعة/.test(x.title)&&x.owner==='سارة';})") === true, JSON.stringify(ev("(DB.data.tasks||[]).slice(-1)[0]||{}")));
await go("#/dashboard", 400);
await go("#/workflow", 1500);
ok("Workflow: opening the screen again the same day does not run it twice", ev("(DB.data.wfRuns||[]).length") === 1, String(ev("(DB.data.wfRuns||[]).length")));
ev("(function(){DB.data.workflows=[];DB.data.wfRuns=[];DB.flush();UI.wfDraft=null;return 1;})()");
