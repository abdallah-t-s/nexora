  section("backup");
  /* 10. export / import round trip */
  const snap = ev("DB.exportJSON()");
  const countsBefore = ev("JSON.stringify([DB.data.customers.length,DB.data.tasks.length,DB.personal.tasks.length])");
  const imp = ev("JSON.stringify(DB.importJSON(" + JSON.stringify(snap) + "))");
  ok("Backup: export produces JSON", typeof snap === "string" && snap.length > 1000, (snap || "").length);
  ok("Backup: import restores data", imp.indexOf('"ok":true') > -1, imp.slice(0, 60));
  ok("Backup: counts preserved", ev("JSON.stringify([DB.data.customers.length,DB.data.tasks.length,DB.personal.tasks.length])") === countsBefore);
  ok("Backup: bad file rejected", ev('JSON.stringify(DB.importJSON("{\\"nope\\":1}"))').indexOf('"ok":false') > -1);
