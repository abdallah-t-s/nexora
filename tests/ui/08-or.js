  section("or");
  /* 8. OR centre — every model */
  ok("Split: OR bundle is not loaded on first paint", ev("typeof viewOR") === "undefined", ev("typeof viewOR"));

  await go("#/or/lp", 500);
  click('[data-act="orsolve"][data-tab="lp"]');
  await wait(400);
  ok("OR/LP: simplex optimal", ev("OR_STATE.lp.result.status") === "optimal", ev("JSON.stringify(OR_STATE.lp.result.x)"));
  ok("OR/LP: profit rendered", D().body.innerText.indexOf("560,000") > -1);
  ok("OR/LP: shadow prices computed", ev("OR_STATE.lp.result.shadow.length") === 3, ev("JSON.stringify(OR_STATE.lp.result.shadow)"));

  await go("#/or/transport", 500);
  click('[data-act="orsolve"][data-tab="transport"]');
  await wait(400);
  ok("OR/Transport: solved", ev("OR_STATE.transport.result.status") === "optimal", ev("OR_STATE.transport.result.cost"));

  await go("#/or/assign", 500);
  click('[data-act="orsolve"][data-tab="assign"]');
  await wait(400);
  ok("OR/Assignment: hungarian", ev("OR_STATE.assign.result.pairs.length") === 4, ev("OR_STATE.assign.result.total"));

  await go("#/or/eoq", 500);
  click('[data-act="orsolve"][data-tab="eoq"]');
  await wait(400);
  ok("OR/EOQ: computed", Math.round(ev("OR_STATE.eoq.result.q")) === 456, ev("OR_STATE.eoq.result.q"));
  ok("OR/EOQ: reorder point", Math.round(ev("OR_STATE.eoq.result.rop")) === 74, ev("OR_STATE.eoq.result.rop"));

  await go("#/or/cpm", 500);
  click('[data-act="orsolve"][data-tab="cpm"]');
  await wait(400);
  ok("OR/CPM: project duration", ev("OR_STATE.cpm.result.projectEnd") === 32, ev("OR_STATE.cpm.result.projectEnd"));
  ok("OR/CPM: critical path", ev("OR_STATE.cpm.result.critical.join('-')") === "A-B-C-E-F", ev("OR_STATE.cpm.result.critical.join('-')"));

  await go("#/or/forecast", 500);
  click('[data-act="orsolve"][data-tab="forecast"]');
  await wait(400);
  ok("OR/Forecast: computed", ev("OR_STATE.forecast.result.status") === "ok", ev("JSON.stringify(OR_STATE.forecast.result.forecast.map(v=>Math.round(v)))"));

  await go("#/or/queue", 500);
  click('[data-act="orsolve"][data-tab="queue"]');
  await wait(400);
  ok("OR/Queue: M/M/1", ev("Math.round(OR_STATE.queue.result.Wq*10)/10") === 7.5, ev("OR_STATE.queue.result.Wq"));

  await go("#/or/knapsack", 500);
  click('[data-act="orsolve"][data-tab="knapsack"]');
  await wait(400);
  ok("OR/Knapsack: exact optimum for the default items", ev("OR_STATE.knapsack.result.value") === 7 && ev("OR_STATE.knapsack.result.weight") === 5, ev("JSON.stringify(OR_STATE.knapsack.result)"));
  ok("OR/Knapsack: the LP bound and the gap are shown, not hidden", ev("OR_STATE.knapsack.result.lpBound") > 7 && D().body.innerText.indexOf("7.5") > -1, ev("OR_STATE.knapsack.result.lpBound"));

  await go("#/or/game", 500);
  click('[data-act="orsolve"][data-tab="game"]');
  await wait(400);
  ok("OR/Game: value of the zero-sum game", Math.abs(ev("OR_STATE.game.result.value") - 1) < 1e-6, ev("OR_STATE.game.result.value"));
  ok("OR/Game: mixed strategies render as percentages", ev("OR_STATE.game.result.rowMixed.map(function(p){return Math.round(p*100);}).join('/')") === "60/40", ev("JSON.stringify(OR_STATE.game.result.rowMixed)"));

  await go("#/or/decision", 500);
  click('[data-act="orsolve"][data-tab="decision"]');
  await wait(400);
  ok("OR/Decision: EMV of the default alternatives", ev("OR_STATE.decision.result.emv.map(Math.round).join(',')") === "76,71", ev("JSON.stringify(OR_STATE.decision.result.emv)"));
  ok("OR/Decision: value of perfect information", ev("OR_STATE.decision.result.evpi") === 9, ev("OR_STATE.decision.result.evpi"));
  ok("OR/Decision: minimax regret alternative", ev("OR_STATE.decision.result.minimax") === 1, ev("OR_STATE.decision.result.minimax"));

  await go("#/or/sim", 500);
  click('[data-act="orsolve"][data-tab="sim"]');
  await wait(400);
  const simMean = ev("OR_STATE.sim.result.mean");
  ok("OR/Simulation: runs the requested trials", ev("OR_STATE.sim.result.trials") === 5000, ev("OR_STATE.sim.result.trials"));
  ok("OR/Simulation: quantiles ordered", ev("OR_STATE.sim.result.p10 < OR_STATE.sim.result.p50 && OR_STATE.sim.result.p50 < OR_STATE.sim.result.p90") === true);
  click('[data-act="orsolve"][data-tab="sim"]');
  await wait(400);
  ok("OR/Simulation: same seed gives the same result", ev("OR_STATE.sim.result.mean") === simMean, simMean + " -> " + ev("OR_STATE.sim.result.mean"));

  await go("#/or/network", 500);
  click('[data-act="orsolve"][data-tab="network"]');
  await wait(400);
  ok("OR/Network: shortest path cost", ev("OR_STATE.network.result.shortest.cost") === 7, ev("JSON.stringify(OR_STATE.network.result.shortest)"));
  ok("OR/Network: max flow equals the min cut capacity", ev("OR_STATE.network.result.flow.flow") === 2, ev("OR_STATE.network.result.flow.flow"));

  ok("Split: OR bundle loaded on demand", ev("typeof viewOR") === "function", ev("typeof viewOR"));
