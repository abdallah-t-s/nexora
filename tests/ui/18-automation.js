  section("automation");
  /* 18. automation rules */
  const lateInv = ev("DB.data.invoices.filter(function(i){return i.status!=='paid' && i.due && i.due < todayISO();}).length");
  const lowStk = ev("DB.data.inventory.filter(function(i){return Number(i.qty)<=Number(i.reorder);}).length");
  const lateTasks = ev("DB.data.tasks.filter(function(x){return x.status!=='done' && x.due && x.due < todayISO() && x.priority!=='urgent';}).length");
  const tasks0 = ev("DB.data.tasks.length");
  ok("Automation: three rules listed, all off by default", ev("automationList().length === 3 && automationList().every(function(a){return !a.enabled;})") === true);
  ok("Automation: running with all rules off changes nothing", ev("JSON.stringify(runAutomations())") === '{"created":0,"changed":0,"ran":0}' && ev("DB.data.tasks.length") === tasks0);
  ev("AUTO_RULES.forEach(function(r){setAutomation(r.key,true);})");
  const r1 = JSON.parse(ev("JSON.stringify(runAutomations())"));
  ok("Automation: tasks created equal overdue invoices plus low-stock items", r1.created === lateInv + lowStk && ev("DB.data.tasks.length") === tasks0 + lateInv + lowStk, JSON.stringify(r1) + " expected " + (lateInv + lowStk));
  ok("Automation: overdue tasks raised to urgent", r1.changed >= 0 && ev("DB.data.tasks.filter(function(x){return x.status!=='done' && x.due && x.due < todayISO() && x.priority!=='urgent';}).length") === 0, "late before=" + lateTasks);
  const r2 = JSON.parse(ev("JSON.stringify(runAutomations())"));
  ok("Automation: a second run creates no duplicates", r2.created === 0 && r2.changed === 0, JSON.stringify(r2));
  ok("Automation: created tasks carry tenant fields and autoKey", ev("DB.data.tasks.filter(function(x){return x.autoKey;}).every(function(x){return !!x.company_id;})") === true);
  ok("Automation: run log recorded", ev("DB.data.autoLog.length") === r1.created + r1.changed, ev("DB.data.autoLog.length"));
  await go("#/automation", 600);
  ok("Automation: page renders rules and log", qa("[data-act=autotoggle]").length === 3 && qa("[data-act=autorun]").length === 1, qa("[data-act=autotoggle]").length);
