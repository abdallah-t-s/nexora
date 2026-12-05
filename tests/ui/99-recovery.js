  section("recovery");
  /* 17. recovery: a full backup restores everything after a wipe */
  ev("DB.add('customers', {id:'restore_probe', name:'RECOVERY', nameEn:'RECOVERY', value:1});");
  const backup = ev("DB.exportJSON()");
  const cntBefore = ev("JSON.stringify([DB.data.customers.length, DB.data.invoices.length, DB.data.tasks.length, DB.personal.tasks.length])");
  ev("DB.reset()");
  ok("Recovery: reset clears the probe record", ev("DB.data.customers.filter(function(c){return c.id==='restore_probe';}).length") === 0);
  const res = ev("JSON.stringify(DB.importJSON(" + JSON.stringify(backup) + "))");
  const cntAfter = ev("JSON.stringify([DB.data.customers.length, DB.data.invoices.length, DB.data.tasks.length, DB.personal.tasks.length])");
  ok("Recovery: import reports success", JSON.parse(res).ok === true, res);
  ok("Recovery: every collection count restored", cntBefore === cntAfter, cntBefore + " vs " + cntAfter);
  ok("Recovery: the probe record came back", ev("DB.data.customers.filter(function(c){return c.id==='restore_probe';}).length") === 1);
  ok("Recovery: restored records still carry the tenant fields", ev("DB.data.customers.every(function(c){return !!c.company_id;})") === true);
