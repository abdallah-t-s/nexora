  section("shell");
  /* 1. shell */
  ok("shell: nav items rendered", qa(".nav-item").length >= 12, qa(".nav-item").length);
  ok("shell: dashboard KPI cards", qa(".kpi").length === 4, qa(".kpi").length);
  ok("shell: charts are SVG", qa(".card svg").length >= 3, qa(".card svg").length);
  ok("shell: no untranslated keys visible", !/\[object Object\]/.test(D().body.innerText) && D().body.innerText.indexOf("undefined") === -1);
