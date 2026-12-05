section("Notifications & alerts");

/* the rules read the live store, so seed the conditions that must produce an
   alert and check what the screen actually renders */
ev("(function(){var d=DB.data;d.tasks=[{id:'nft1',title:'مهمة متأخرة',due:'2020-01-01',status:'open'}];d.inventory=[{id:'nfi1',name:'صنف ناقص',qty:1,reorder:5,cost:10,price:20,sku:'NF-1'}];d.appointments=[{id:'nfa1',title:'موعد النهاردة',date:todayISO()}];d.notifications=[];d.notifSettings=null;DB.save();return 1;})()");
await go("#/notifications", 1500);
ok("Notif: the screen loads its own bundle", ev("typeof viewNotifications") === "function", String(ev("typeof viewNotifications")));
ok("Notif: the nav lists notifications", qa("a[href='#/notifications']").length >= 1);
ok("Notif: the module note says it is limited", !!q(".modnote") && /Limited|محدود/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 60) : "none");
ok("Notif: an overdue task and low stock produce alerts", ev("nfItems().length") >= 2, String(ev("nfItems().length")));
ok("Notif: every alert carries a kind and a priority", ev("nfItems().every(function(n){return !!n.kind && !!n.priority;})") === true);
ok("Notif: the twelve kinds are all offered as settings", qa("[data-act='nf-type']").length === 12, String(qa("[data-act='nf-type']").length));
ok("Notif: the screen states which kinds need a server", /سيرفر|server/i.test(D().body.innerText));
ok("Notif: the list shows an alert with its kind badge", /NF|مهمة|صنف/.test((q("#page") || D().body).innerText));

click("[data-act='nf-type'][data-v='task']");
await wait(350);
ok("Notif: switching a kind off hides exactly those alerts", ev("NOTIFX.filter(nfItems(),NOTIFX.settings(DB.data.notifSettings)).filter(function(n){return n.kind==='task';}).length") === 0, String(ev("nfItems().filter(function(n){return n.kind==='task';}).length")));
ok("Notif: the setting is saved on the device", ev("DB.data.notifSettings.types.task") === false);

click("[data-act='nf-pri'][data-v='high']");
await wait(350);
ok("Notif: the priority floor drops everything below high", ev("NOTIFX.filter(nfItems(),NOTIFX.settings(DB.data.notifSettings)).every(function(n){return n.priority==='high';})") === true);
ok("Notif: the priority floor is saved", ev("DB.data.notifSettings.minPriority") === "high");

click("[data-act='nf-channel'][data-v='email']");
await wait(350);
ok("Notif: an email channel is refused because it needs a server", ev("!!DB.data.notifSettings.channels.email") === false);
ok("Notif: the in-app channel stays on", ev("DB.data.notifSettings.channels.inapp") === true);

click("[data-act='nf-reset']");
await wait(350);
ok("Notif: reset returns every kind and the priority floor", ev("NOTIFX.settings(DB.data.notifSettings).minPriority") === "low" && ev("NOTIFX.settings(DB.data.notifSettings).types.task") === true);

ev("(function(){DB.data.notifSettings=null;DB.save();return 1;})()");
