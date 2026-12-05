section("Inventory purchasing");

/* The reorder workflow: a purchase order is built from the reorder plan, and receiving it
   is the only thing that moves stock. These assertions recompute the expected stock
   movement from the order lines instead of trusting the function's return value. */

const plan = JSON.parse(ev("JSON.stringify(reorderPlan())"));
ok("Reorder: only items at or below their reorder point are planned", plan.every((l) => l.qty > 0), plan.length + " lines");
const belowCount = ev("DB.data.inventory.filter(function(i){return Number(i.qty)<=Number(i.reorder)}).length");
ok("Reorder: the plan covers every item below its point", plan.length === belowCount, plan.length + " vs " + belowCount);

const stockBefore = JSON.parse(ev("JSON.stringify(DB.data.inventory.map(function(i){return {id:i.id,qty:Number(i.qty||0)}}))"));
const made = JSON.parse(ev(`(function(){
  var po = createPurchaseFromReorder();
  if (!po) return JSON.stringify({none:true});
  return JSON.stringify({id:po.id, lines:po.lines.length, status:po.status, total:purchaseTotal(po)});
})()`));
ok("Order: a draft is created from the plan", made.id && made.status === "open", JSON.stringify(made));
ok("Order: the draft carries every planned line", made.lines === plan.length, made.lines + " vs " + plan.length);
const sumLines = plan.reduce((a, l) => a + l.qty * l.unitCost, 0);
ok("Order: the total equals quantity times unit cost", Math.abs(made.total - sumLines) < 0.01, made.total + " vs " + sumLines);

const recv = JSON.parse(ev(`(function(){
  var before = {}; DB.data.inventory.forEach(function(i){ before[i.id]=Number(i.qty||0); });
  var r = receivePurchase('${made.id}');
  var after = {}; DB.data.inventory.forEach(function(i){ after[i.id]=Number(i.qty||0); });
  var po = DB.data.purchases.filter(function(p){return p.id==='${made.id}'})[0];
  return JSON.stringify({ok:r.ok, added:r.added.length, after:after, before:before, status:po.status, receivedAt:po.receivedAt});
})()`));
ok("Receive: the order is accepted once", recv.ok === true && recv.status === "received");
ok("Receive: the received date is stamped", !!recv.receivedAt);
const lineQty = {};
JSON.parse(ev("JSON.stringify(DB.data.purchases.filter(function(p){return p.id==='" + made.id + "'})[0].lines)")).forEach((l) => { lineQty[l.itemId] = l.qty; });
const movedRight = Object.keys(lineQty).every((id) => Math.round(recv.after[id] - recv.before[id]) === Math.round(lineQty[id]));
ok("Receive: each item gains exactly its ordered quantity", movedRight, JSON.stringify(lineQty));
const untouched = Object.keys(recv.before).filter((id) => !lineQty[id]).every((id) => recv.after[id] === recv.before[id]);
ok("Receive: items not on the order are not touched", untouched);

const twice = JSON.parse(ev(`(function(){
  var before = {}; DB.data.inventory.forEach(function(i){ before[i.id]=Number(i.qty||0); });
  var r = receivePurchase('${made.id}');
  var after = {}; DB.data.inventory.forEach(function(i){ after[i.id]=Number(i.qty||0); });
  var same = Object.keys(before).every(function(k){ return before[k]===after[k]; });
  return JSON.stringify({ok:r.ok, reason:r.reason, unchanged:same});
})()`));
ok("Receive: a second receive is refused", twice.ok === false && twice.reason === "already", JSON.stringify(twice));
ok("Receive: the refused receive moves no stock", twice.unchanged === true);
const missing = JSON.parse(ev("JSON.stringify(receivePurchase('po-does-not-exist'))"));
ok("Receive: an unknown order is refused, not crashed", missing.ok === false && missing.reason === "missing", JSON.stringify(missing));

/* the screen itself */
await go("#/inventory", 500);
ok("Purchasing UI: the purchase order card renders", qa('[data-act="po-draft"]').length === 1);
const stockNow = ev("DB.data.inventory.filter(function(i){return Number(i.qty)<=Number(i.reorder)}).length");
if (stockNow > 0) {
  const clicked = click('[data-act="po-draft"]');
  await wait(450);
  ok("Purchasing UI: the button drafts an order", clicked && qa('[data-act="po-receive"]').length >= 1, qa('[data-act="po-receive"]').length + " open orders");
  const before = JSON.parse(ev("JSON.stringify(DB.data.inventory.map(function(i){return Number(i.qty||0)}))"));
  click('[data-act="po-receive"]');
  await wait(450);
  const after = JSON.parse(ev("JSON.stringify(DB.data.inventory.map(function(i){return Number(i.qty||0)}))"));
  ok("Purchasing UI: receiving from the screen raises stock", after.some((v, i) => v > before[i]));
  ok("Purchasing UI: the open order turns into a received one", qa('[data-act="po-receive"]').length === 0);
} else {
  ok("Purchasing UI: the draft button is disabled when nothing is low", q('[data-act="po-draft"]').disabled === true);
}

await go("#/dashboard", 300);
