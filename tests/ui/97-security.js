section("Security: trail, approvals, keys, retention");

/* Module 11 on screen. The bundle is fetched on first visit, so every step waits for the
   screen to be there rather than for a fixed slice of the virtual clock. */
const secTab = (id) => click("[data-act='sec-tab'][data-tab='" + id + "']");
const onSecurity = () => waitFor(() => !!q("[data-act='sec-tab'][data-tab='audit']"), 20000);

await go("#/security", 900);
await onSecurity();
ok("Security: the screen renders with its tabs", !!q("[data-act='sec-tab'][data-tab='audit']") && /الأمان والخصوصية|Security and privacy/.test(D().body.innerText));
ok("Security: the sidebar has the security item", qa(".nav-item[data-nav='security']").length === 1);
ok("Security: the module says what is complete and what needs a server", /محتاج|server/i.test(D().body.innerText));

/* a record write lands in the trail with who and which role */
const secBefore = ev("(DB.data.audit||[]).length");
ev("(function(){DB.add('notes',{id:'sec_n1',title:'اختبار السجل',body:'x',tags:'audit'});return 1})()");
const secLine = ev("(function(){var a=DB.data.audit||[];var e=a[a.length-1]||{};return JSON.stringify({n:a.length,act:e.act,coll:e.coll,role:e.role,h:!!e.h});})()");
ok("Security: a record write adds one line to the trail", ev("(DB.data.audit||[]).length") === secBefore + 1, secBefore + " -> " + ev("(DB.data.audit||[]).length"));
ok("Security: the line names the action, the collection, the role and carries a fingerprint", /"act":"created"/.test(secLine) && /"coll":"notes"/.test(secLine) && /"role":"owner"/.test(secLine) && /"h":true/.test(secLine), secLine);

await go("#/security", 700);
await onSecurity();
ok("Security: the trail table shows the line", /created/.test(D().body.innerText) && /notes/.test(D().body.innerText));
click("[data-act='sec-verify']");
await waitFor(() => !!q("#secVerify") && /سليمة|intact/i.test(q("#secVerify").textContent), 5000);
ok("Security: the chain check reports the trail intact", /سليمة|intact/i.test(q("#secVerify").textContent), q("#secVerify").textContent.slice(0, 60));

/* an edit after the fact has to show */
ev("(function(){var a=DB.data.audit;a[a.length-1].act='updated';return 1})()");
click("[data-act='sec-verify']");
await waitFor(() => /مش متسلسل|does not link/i.test(q("#secVerify").textContent), 5000);
ok("Security: an edited line is caught and its position named", /مش متسلسل|does not link/i.test(q("#secVerify").textContent), q("#secVerify").textContent.slice(0, 80));
ev("(function(){var a=DB.data.audit;a[a.length-1].act='created';return 1})()");

/* approvals: ask, then decide, and the decision is logged */
secTab("approvals");
await waitFor(() => !!q("#secApprNote"), 8000);
setv("#secApprNote", "حذف فواتير 2023 المدفوعة");
click("[data-act='sec-appr-new']");
await waitFor(() => ev("((DB.data.approvals||[]).filter(function(a){return a.status==='pending'})).length") === 1, 8000);
ok("Security: a request is logged and waits for a decision", ev("((DB.data.approvals||[]).filter(function(a){return a.status==='pending'})).length") === 1);
ok("Security: the request shows in the pending table", /حذف فواتير 2023/.test(D().body.innerText));
const secAp = ev("(function(){var a=(DB.data.approvals||[]).filter(function(x){return x.status==='pending'})[0];return a?a.id:''})()");
click("[data-act='sec-appr-ok'][data-id='" + secAp + "']");
await waitFor(() => ev("(function(){var a=(DB.data.approvals||[]).filter(function(x){return x.id==='" + secAp + "'})[0];return !!(a&&a.status==='approved'&&a.decidedBy)})()") === true, 8000);
ok("Security: approving records the decision and who made it", ev("(function(){var a=(DB.data.approvals||[]).filter(function(x){return x.id==='" + secAp + "'})[0];return !!(a&&a.status==='approved'&&a.decidedBy)})()") === true);
ok("Security: the decision is in the audit trail", ev("(DB.data.audit||[]).some(function(e){return e.act==='approval.approved'})") === true);

/* keys: refused without the lock, sealed and masked with it */
secTab("keys");
await waitFor(() => /القفل|lock/i.test(D().body.innerText), 8000);
ok("Security: with the lock off it refuses to store a key and says why", !q("#secKeyVal") && /القفل|lock/i.test(D().body.innerText));
ev("(function(){DB.setLock('correct horse');return 1})()");
await waitFor(() => ev("DB.lockOn") === true, 60000);
await go("#/security", 800);
await onSecurity();
secTab("keys");
await waitFor(() => !!q("#secKeyVal"), 8000);
ok("Security: with the lock on the key form is offered", !!q("#secKeyVal"));
setv("#secKeyName", "بوابة الدفع");
setv("#secKeyVal", "sk_live_ABCDEFGH12345678");
click("[data-act='sec-key-add']");
await waitFor(() => ev("(DB.data.intKeys||[]).length") === 1, 60000);
ok("Security: the key is stored masked, never in the clear", ev("(function(){var k=(DB.data.intKeys||[])[0];return !!(k&&k.mask&&k.mask.indexOf('ABCDEFGH')===-1)})()") === true, ev("(function(){var k=(DB.data.intKeys||[])[0];return k?k.mask:''})()"));
ok("Security: the raw key is nowhere in the browser storage", ev("(function(){return JSON.stringify(localStorage).indexOf('sk_live_ABCDEFGH')===-1})()") === true);
ok("Security: the key never goes into a backup file", ev("(function(){return DB.exportJSON().indexOf('sk_live_')===-1})()") === true);
ev("(function(){DB.removeLock('correct horse');return 1})()");
await waitFor(() => ev("DB.lockOn") === false, 60000);

/* retention: a preview, a confirmation, then a real deletion that logs itself */
ev("(function(){DB.data.audit=SECX.append(DB.data.audit,{at:'2020-01-01T00:00:00.000Z',who:'Owner',role:'owner',act:'created',coll:'customers',id:'old1',f:''});DB.flush();return 1})()");
await go("#/security", 700);
await onSecurity();
secTab("retention");
await waitFor(() => !!q("#secRetDays"), 8000);
setv("#secRetDays", "1");
click("[data-act='sec-ret-preview']");
await waitFor(() => /هتتحذف|would be deleted/i.test(D().body.innerText), 8000);
ok("Security: the preview says what a purge would delete", /1/.test(D().body.innerText) && /هتتحذف|would be deleted/i.test(D().body.innerText));
click("[data-act='sec-ret-run']");
await waitFor(() => !!q("#overlay [data-submit='1']"), 8000);
ok("Security: the purge asks before it deletes", !!q("#overlay [data-submit='1']"));
q("#overlay [data-submit='1']").click();
await waitFor(() => ev("(DB.data.audit||[]).filter(function(e){return Date.parse(e.at) < Date.now()-86400000}).length") === 0, 8000);
ok("Security: the purge really removes the old lines", ev("(DB.data.audit||[]).filter(function(e){return Date.parse(e.at) < Date.now()-86400000}).length") === 0);
ok("Security: the purge itself is in the trail", ev("(DB.data.audit||[]).some(function(e){return e.act==='retention.run'})") === true);

/* the limits tab is the honest ceiling, item by item */
secTab("limits");
await waitFor(() => /محتاج سيرفر|Needs a server/i.test(D().body.innerText), 8000);
ok("Security: the limits tab lists what needs a server", /محتاج سيرفر|Needs a server/i.test(D().body.innerText) && /المصادقة|authentication/i.test(D().body.innerText));

/* leave the store as the rest of the suite expects it */
ev("(function(){DB.remove('notes','sec_n1');DB.data.approvals=[];DB.data.intKeys=[];DB.flush();return 1})()");
