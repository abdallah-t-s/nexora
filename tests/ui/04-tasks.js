  section("tasks");
  /* 4. task status via inline select */
  await go("#/tasks");
  const tid = ev("DB.data.tasks[0].id");
  setv('select[data-act="taskStatus"][data-id="' + tid + '"]', "done");
  await wait(250);
  ok("Tasks: inline status change persists", ev("DB.data.tasks.find(t=>t.id==='" + tid + "').status") === "done");
  const openBefore = ev("DB.data.tasks.filter(t=>t.status!=='done').length");
  ok("Tasks: counters recomputed", D().body.innerText.indexOf(String(openBefore)) > -1);
  const tk0 = ev("DB.data.tasks.length");
  click('[data-act="new"][data-schema="tasks"]'); await wait(200);
  setv('#overlay input[name="title"]', "مهمة اختبار واجهة");
  setv('#overlay input[name="due"]', "2020-01-01");
  click("#overlay [data-submit]"); await wait(250);
  ok("Tasks: create task through the form", ev("DB.data.tasks.length") === tk0 + 1);
  ok("Tasks: a past due date makes it overdue in the stats", ev("taskStats().overdueList.filter(function(x){return x.title==='مهمة اختبار واجهة';}).length") === 1);
  ok("Tasks: the new task carries tenant fields", ev("DB.data.tasks.filter(function(x){return x.title==='مهمة اختبار واجهة';}).every(function(x){return !!x.company_id && !!x.owner_id;})") === true);
  ok("Tasks: the new task is shown in the table", D().body.innerText.indexOf("مهمة اختبار واجهة") > -1);
