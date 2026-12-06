section("Procurement: requests, quotes on landed cost, orders, receipts");

/* Module 9.11 on screen. The rules are in prx.js and already tested in node;
   this drives the screen with real records. */
ev("(function(){DB.data.procurement={suppliers:[],requests:[],orders:[]};return 1})()");
await go("#/procurement", 900);
await waitFor(() => !!q("[data-act='pr-new-req']"), 20000);
ok("Procurement: the sidebar has the procurement item", qa(".nav-item[data-nav='procurement']").length === 1);
ok("Procurement: the screen states its real ceiling instead of promising a supplier portal", /سيرفر|server/i.test(D().body.innerText));

/* a supplier with its contact details */
click("[data-act='pr-new-sup']");
await waitFor(() => !!q("#pr_sup_name"), 8000);
setv("#pr_sup_name", "شركة التغليف");
setv("#pr_sup_email", "sales@pack.example");
click("[data-act='pr-save-sup']");
await waitFor(() => ev("(DB.data.procurement.suppliers||[]).length") === 1, 8000);
ok("Procurement: a supplier is saved with its contact", ev("(DB.data.procurement.suppliers||[]).length") === 1 && ev("DB.data.procurement.suppliers[0].email") === "sales@pack.example");

/* a request with two quotes: the cheaper unit price carries freight */
click("[data-act='pr-new-req']");
await waitFor(() => !!q("#pr_req_title"), 8000);
setv("#pr_req_title", "كراتين تغليف");
setv("#pr_req_need", "2026-12-20");
click("[data-act='pr-save-req']");
await waitFor(() => ev("(DB.data.procurement.requests||[]).length") === 1, 8000);
const rid = ev("DB.data.procurement.requests[0].id");
setv("#pr_q_sup_" + rid, "أرخص سعر");
setv("#pr_q_unit_" + rid, "9");
setv("#pr_q_qty_" + rid, "100");
setv("#pr_q_fr_" + rid, "200");
click("[data-act='pr-add-quote'][data-id='" + rid + "']");
await waitFor(() => ev("(DB.data.procurement.requests[0].quotes||[]).length") === 1, 8000);
setv("#pr_q_sup_" + rid, "أفضل تكلفة");
setv("#pr_q_unit_" + rid, "10");
setv("#pr_q_qty_" + rid, "100");
click("[data-act='pr-add-quote'][data-id='" + rid + "']");
await waitFor(() => ev("(DB.data.procurement.requests[0].quotes||[]).length") === 2, 8000);
ok("Procurement: both quotes are recorded on the request", ev("(DB.data.procurement.requests[0].quotes||[]).length") === 2);
ok("Procurement: the higher unit price wins because the landed cost is lower", ev("PRX.compare(DB.data.procurement.requests[0].quotes).best.supplier") === "أفضل تكلفة");
ok("Procurement: the screen marks the winning quote and offers to award it", /أفضل تكلفة/.test(D().body.innerText) && qa("[data-act='pr-award']").length === 2);

/* awarding a quote becomes a purchase order at the landed value */
click("[data-act='pr-award'][data-id='" + rid + "']");
await waitFor(() => ev("(DB.data.procurement.orders||[]).length") === 1, 8000);
ok("Procurement: awarding a quote turns it into a purchase order at its landed value", ev("DB.data.procurement.orders[0].value") === 1000 && ev("DB.data.procurement.orders[0].supplier") === "أفضل تكلفة");

/* a partial receipt leaves the rest outstanding */
click("[data-act='pr-tab'][data-tab='orders']");
await waitFor(() => !!q("#pr_recv_" + ev("DB.data.procurement.orders[0].id")), 8000);
const oid = ev("DB.data.procurement.orders[0].id");
setv("#pr_recv_" + oid, "40");
click("[data-act='pr-recv'][data-id='" + oid + "']");
await waitFor(() => ev("DB.data.procurement.orders[0].received") === 40, 8000);
ok("Procurement: a partial receipt is recorded and the rest stays outstanding", ev("DB.data.procurement.orders[0].received") === 40 && ev("PRX.orderState(DB.data.procurement.orders[0],'2026-12-06').outstanding") === 60);
ok("Procurement: the order shows as partial, not delivered", ev("PRX.orderState(DB.data.procurement.orders[0],'2026-12-06').state") === "partial");
