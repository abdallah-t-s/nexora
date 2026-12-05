  section("crm-pipeline");
  /* 3. pipeline stage move */
  await go("#/crm/leads");
  const before = ev("DB.data.leads[0].stage");
  const lid = ev("DB.data.leads[0].id");
  click('[data-act="stage"][data-id="' + lid + '"][data-dir="1"]');
  await wait(250);
  const after = ev("DB.data.leads[0].stage");
  ok("CRM: pipeline stage advances", before !== after, before + " -> " + after);
