  section("personal");
  /* 9. personal isolation */
  const bizBefore = ev("DB.data.tasks.length");
  const perBefore = ev("DB.personal.tasks.length");
  await go("#/personal/tasks", 400);
  click('[data-act="new"][data-schema="ptasks"]');
  await wait(200);
  setv('#overlay input[name="title"]', "مهمة شخصية اختبار");
  click("#overlay [data-submit]");
  await wait(250);
  ok("Personal: personal task created", ev("DB.personal.tasks.length") === perBefore + 1);
  ok("Personal: business tasks untouched", ev("DB.data.tasks.length") === bizBefore, bizBefore + " vs " + ev("DB.data.tasks.length"));
  ok("Personal: isolation banner shown", D().body.innerText.indexOf("معزولة") > -1 || D().body.innerText.indexOf("isolated") > -1);
  await go("#/personal/habits", 400);
  const h0 = ev("(DB.personal.habits[0].logs||[]).length");
  click('[data-act="habit"]');
  await wait(250);
  ok("Personal: habit toggle writes", ev("(DB.personal.habits[0].logs||[]).length") !== h0, h0 + " -> " + ev("(DB.personal.habits[0].logs||[]).length"));
