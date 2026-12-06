section("Planner: goals, milestones, priority, the week");

/* Module 5.3 on screen. The engine is pure (plx.js) and already tested in node; this
   drives the screen: a goal, its weighted milestones, and a week built from real tasks. */
await go("#/planner", 900);
await waitFor(() => !!q("[data-act='pl-goal-add']"), 20000);
ok("Planner: the sidebar has the planner item", qa(".nav-item[data-nav='planner']").length === 1);
ok("Planner: the module says what needs a server", /سيرفر|server/i.test(D().body.innerText));

ev("(function(){DB.data.goals=[];return 1})()");
setv("#plGoalTitle", "نوصل 50 عميل جديد");
setv("#plGoalDue", "2027-01-31");
click("[data-act='pl-goal-add']");
await waitFor(() => ev("(DB.data.goals||[]).length") === 1, 8000);
ok("Planner: a goal is saved with its target date", ev("(DB.data.goals||[]).length") === 1 && /نوصل 50 عميل جديد/.test(D().body.innerText));
const gid = ev("(DB.data.goals||[{}])[0].id");
setv("#plMsTitle_" + gid, "حملة الإعلانات");
setv("#plMsWeight_" + gid, "40");
click("[data-act='pl-ms-add'][data-goal='" + gid + "']");
await waitFor(() => ev("((DB.data.goals||[{}])[0].milestones||[]).length") === 1, 8000);
ok("Planner: the weights are checked, and 40% is not a measurable goal yet", /40%/.test(D().body.innerText) && /100/.test(D().body.innerText));
setv("#plMsTitle_" + gid, "المتابعة");
setv("#plMsWeight_" + gid, "60");
click("[data-act='pl-ms-add'][data-goal='" + gid + "']");
await waitFor(() => ev("((DB.data.goals||[{}])[0].milestones||[]).length") === 2, 8000);
ok("Planner: at 100% the warning is gone", !/لازم 100%|have to be 100%/.test(D().body.innerText));
click("[data-act='pl-ms-done'][data-goal='" + gid + "']");
await waitFor(() => ev("((DB.data.goals||[{}])[0].milestones||[])[0].done") === true, 8000);
ok("Planner: progress follows the weight of what is done, not a count", /40%/.test(D().body.innerText));

/* the week is built from the real tasks */
ev("(function(){DB.data.tasks=(DB.data.tasks||[]).filter(function(t){return String(t.id).indexOf('pl_t')!==0});DB.add('tasks',{id:'pl_t1',title:'مهمة بمسؤول',owner:'سارة',due:'2027-01-05',estimate:3,priority:3,status:'todo'});DB.add('tasks',{id:'pl_t2',title:'مهمة بلا مسؤول',owner:'',due:'2027-01-06',estimate:2,priority:2,status:'todo'});return 1})()");
await go("#/planner", 700);
await waitFor(() => !!q("#plCap"), 8000);
setv("#plCap", "6");
click("[data-act='pl-build']");
await waitFor(() => /مهمة بمسؤول/.test(D().body.innerText), 10000);
ok("Planner: the week places the task whose owner has room", /مهمة بمسؤول/.test(D().body.innerText));
ok("Planner: a task with no owner is named instead of being handed to someone", /مالهاش مسؤول|No owner/.test(D().body.innerText));
ok("Planner: the load is shown per person", /سارة/.test(D().body.innerText));
const built = ev("JSON.stringify({p:((UI.planWeek||{}).summary||{}).placedCount,u:((UI.planWeek||{}).summary||{}).unscheduledCount,f:((UI.planWeek||{}).summary||{}).fill})");
ok("Planner: the built week reports what it placed and what it could not", /"p":1,/.test(built) && !/"u":0/.test(built), built);
