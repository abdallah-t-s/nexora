  section("inventory");
  /* 7. inventory create + EOQ column */
  await go("#/inventory");
  const i0 = ev("DB.data.inventory.length");
  click('[data-act="new"][data-schema="inventory"]');
  await wait(200);
  setv('#overlay input[name="name"]', "صنف اختبار");
  setv('#overlay input[name="qty"]', "5");
  setv('#overlay input[name="reorder"]', "10");
  setv('#overlay input[name="cost"]', "100");
  setv('#overlay input[name="demand"]', "1200");
  setv('#overlay input[name="orderCost"]', "300");
  setv('#overlay input[name="holdCost"]', "24");
  click("#overlay [data-submit]");
  await wait(300);
  ok("Inventory: create item", ev("DB.data.inventory.length") === i0 + 1);
  ok("Inventory: low-stock flag", D().body.innerText.indexOf("منخفض") > -1 || D().body.innerText.indexOf("Low") > -1);
  ok("Inventory: EOQ computed per item", ev("Math.round(OR.eoq({demand:1200,orderCost:300,holdCost:24,lead:0,dev:0,service:95}).q)") === 173);
