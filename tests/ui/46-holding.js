section("Holding & group view (9.15)");

await go("#/holding", 1800);
ok("Holding: the screen loads its own bundle", ev("typeof viewHolding") === "function", String(ev("typeof viewHolding")));
ok("Holding: the nav lists holding under the system group", qa("a[href='#/holding']").length >= 1);
ok("Holding: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("Holding: the screen states that consolidated statements need a server", /سيرفر|server/i.test(D().body.innerText));
ok("Holding: the comparison table shows a group total row", /إجمالي المجموعة|Group total/.test((q("#page") || D().body).innerText));
ok("Holding: the companies on the device are listed", qa("#page table.tbl tbody tr").length >= 1, String(qa("#page table.tbl tbody tr").length));

/* the numbers on the screen have to be the numbers the rules return over the same records */
const hdNow = ev("(function(){var r=HOLDX.compute([{id:'a',name:'A',data:DB.data}],todayISO());return {rev:r.totals.revenue,exp:r.totals.expenses,net:r.totals.net,rows:r.rows.length};})()");
ok("Holding: the totals equal the rules run over the open company", hdNow && hdNow.rows === 1 && typeof hdNow.rev === "number" && hdNow.net === hdNow.rev - hdNow.exp, JSON.stringify(hdNow));

/* two synthetic companies exercise the consolidation without touching the real store */
const hdTwo = ev("(function(){var a={invoices:[{amount:100,status:'paid'}],expenses:[{amount:40}],customers:[{}]};var b={invoices:[{amount:300,status:'paid'},{amount:50,status:'sent',due:'2020-01-01'}],expenses:[{amount:60}]};var r=HOLDX.compute([{id:'a',name:'A',data:a},{id:'b',name:'B',data:b}],'2026-12-06');return {rev:r.totals.revenue,net:r.totals.net,over:r.totals.overdue,hhi:r.hhi,s0:r.rows[0].share,s1:r.rows[1].share,top:r.top.id,codes:r.findings.map(function(f){return f.code}).join(',')};})()");
ok("Holding: two companies add up to the group totals", hdTwo && hdTwo.rev === 400 && hdTwo.net === 300, JSON.stringify(hdTwo));
ok("Holding: overdue money is the unpaid past its due date", hdTwo && hdTwo.over === 50, JSON.stringify(hdTwo));
ok("Holding: each company's share is its part of collected revenue", hdTwo && hdTwo.s0 === 0.25 && hdTwo.s1 === 0.75 && hdTwo.top === "b", JSON.stringify(hdTwo));
ok("Holding: the concentration index follows the shares", hdTwo && Math.abs(hdTwo.hhi - 0.625) < 1e-9, JSON.stringify(hdTwo));
ok("Holding: overdue money, a dominant company and a concentrated group are all named", hdTwo && /overdue/.test(hdTwo.codes) && /dominates/.test(hdTwo.codes) && /concentrated/.test(hdTwo.codes), String(hdTwo && hdTwo.codes));
ok("Holding: a company with no records at all is named as empty", ev("HOLDX.compute([{id:'e',name:'E',data:null}],todayISO()).findings.map(function(f){return f.code}).join()") === "empty,noRevenue", String(ev("HOLDX.compute([{id:'e',name:'E',data:null}],todayISO()).findings.length")));

/* the refresh button re-reads the datasets instead of leaving a stale cache */
ev("HD_CACHE=null");
click("[data-act='hd-refresh']");
await wait(1200);
ok("Holding: refresh re-reads the companies and redraws", !!q("#page") && /الشركات القابضة|Holding/.test((q("#page") || D().body).innerText) && ev("!!HD_CACHE") === true);

section("Holding: the consolidated statement (9.15)");
await go("#/holding", 1500);
ok("Holding: the consolidated statement card is on the screen", /القوائم المجمّعة|Consolidated statement/.test((q("#page") || D().body).innerText));
ok("Holding: the statement splits receivables into current and past due", /لسه في موعدها|Current/.test((q("#page") || D().body).innerText) && /نسبة المتأخر|Past due share/.test((q("#page") || D().body).innerText));
ok("Holding: the statement is computed from the same company datasets", ev("HOLDX.statement(HD_CACHE.list || [], todayISO()).totals.collected") === ev("HOLDX.compute(HD_CACHE.list || [], todayISO()).totals.revenue"), String(ev("HOLDX.statement(HD_CACHE.list || [], todayISO()).totals.collected")));
ok("Holding: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent));
