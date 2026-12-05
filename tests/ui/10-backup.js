  section("backup");
  /* 10. export / import round trip */
  const snap = ev("DB.exportJSON()");
  const countsBefore = ev("JSON.stringify([DB.data.customers.length,DB.data.tasks.length,DB.personal.tasks.length])");
  const imp = ev("JSON.stringify(DB.importJSON(" + JSON.stringify(snap) + "))");
  ok("Backup: export produces JSON", typeof snap === "string" && snap.length > 1000, (snap || "").length);
  ok("Backup: import restores data", imp.indexOf('"ok":true') > -1, imp.slice(0, 60));
  ok("Backup: counts preserved", ev("JSON.stringify([DB.data.customers.length,DB.data.tasks.length,DB.personal.tasks.length])") === countsBefore);
  ok("Backup: bad file rejected", ev('JSON.stringify(DB.importJSON("{\\"nope\\":1}"))').indexOf('"ok":false') > -1);

  /* purchase orders are a real collection, so they must survive the round trip too */
  ev("(function(){ if(!DB.data.purchases) DB.data.purchases=[]; DB.data.purchases.push({id:'po-bk-test',date:todayISO(),status:'open',lines:[{itemId:'itm-x',name:'test line',qty:2,unitCost:10,total:20}]}); return 1; })()");
  const withPo = ev("DB.exportJSON()");
  ev("DB.data.purchases = [];");
  const poBack = ev("JSON.stringify(DB.importJSON(" + JSON.stringify(withPo) + "))");
  ok("Backup: purchase orders survive export and import", poBack.indexOf('"ok":true') > -1 && ev("(DB.data.purchases||[]).length") === 1, poBack.slice(0, 50));
  ok("Backup: an order keeps its lines through the round trip", ev("((DB.data.purchases||[])[0].lines||[]).length") === 1 && ev("((DB.data.purchases||[])[0].lines||[])[0].qty") === 2);
