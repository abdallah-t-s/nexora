section("Workflow engine (7.2)");

ev("(function(){DB.data.workflows=[];DB.data.wfRuns=[];DB.flush();UI.wfDraft=null;return 1;})()");
await go("#/workflow", 1800);
ok("Workflow: the screen loads its own bundle", ev("typeof viewWorkflow") === "function", String(ev("typeof viewWorkflow")));
ok("Workflow: the nav lists workflow next to automation", qa("a[href='#/workflow']").length >= 1);
ok("Workflow: the module note says it is limited", !!q(".modnote") && /Limited|محدود/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 40) : "none");
ok("Workflow: the screen states that background runs need a server", /سيرفر|server/i.test(D().body.innerText));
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
ok("Workflow: the run log shows the run with its steps", /تأهيل عميل جديد/.test((q("#page") || D().body).innerText) && qa("[data-act='wf-approve']").length === 1);

click("[data-act='wf-approve']");
await wait(700);
ok("Workflow: approving the waiting step finishes the run", ev("DB.data.wfRuns[0].status") === "done" && ev("DB.data.wfRuns[0].steps[1].status") === "done", String(ev("DB.data.wfRuns[0].status")));
ok("Workflow: a finished run offers no approval button", qa("[data-act='wf-approve']").length === 0);

ev("(function(){DB.data.workflows=[];DB.data.wfRuns=[];DB.flush();UI.wfDraft=null;return 1;})()");
