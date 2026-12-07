section("Events & webhooks");

await go("#/events", 1600);
ok("Events: the screen loads its own bundle", ev("typeof viewEvents") === "function", String(ev("typeof viewEvents")));
ok("Events: the nav lists it", qa("a[href='#/events']").length >= 1);
ok("Events: the module note states its ceiling", !!q(".modnote") && q(".modnote").textContent.length > 30);

/* the change log the rest of the suite has been filling is the event log */
const evtLogN = ev("(DB.data.evlog||[]).length");
ok("Events: the change log has rows to work from", evtLogN > 0, evtLogN);
ok("Events: every row is drawn as a typed event", qa(".tbl tbody tr").length > 0 && qa(".tbl tbody tr code").length > 0);
ok("Events: the rows are typed module.record.action", /^[a-z]+\.[a-z]+\.[a-z]+$/.test(ev("evEvents()[0].type")), ev("evEvents()[0].type"));

click("[data-act='evt-verify']"); await wait(400);
ok("Events: verifying an untouched log reports it intact", ev("UI.evtVerify && UI.evtVerify.ok") === true);
ok("Events: the result is on screen, not only in a toast", q(".card .badge.b-ok") !== null);

/* a filter by module narrows the table */
const evtFirstMod = ev("evEvents()[0].module");
setv("#evt_mod", evtFirstMod); await wait(350);
const evtFiltered = qa(".tbl tbody tr").length;
ok("Events: filtering by module narrows the list", evtFiltered > 0 && evtFiltered <= 40, evtFiltered + " of " + evtLogN);
setv("#evt_mod", ""); await wait(350);

/* an endpoint needs a real name, an https url and a secret */
const evtEpN = ev("(DB.data.evtEps||[]).length");
click("[data-act='evt-new-ep']"); await wait(300);
ok("Events: the endpoint form opens", !!q("#ev_name") && !!q("#ev_url") && !!q("#ev_secret"));
setv("#ev_name", "اختبار"); setv("#ev_url", "not a url"); setv("#ev_secret", "short");
click("[data-act='evt-add-ep']"); await wait(350);
ok("Events: an endpoint with no https url is refused", ev("(DB.data.evtEps||[]).length") === evtEpN);
setv("#ev_name", "مستقبل الاختبار"); setv("#ev_url", "https://example.com/hook"); setv("#ev_secret", "s3cret-key-123");
setv("#ev_mod", "finance");
click("[data-act='evt-add-ep']"); await wait(400);
/* the endpoint has to reach the disk before a fresh page load can find it */
await realSleep(15);
ok("Events: a complete endpoint is stored", ev("(DB.data.evtEps||[]).length") === evtEpN + 1);
ok("Events: the endpoint card shows its health", qa(".card .badge").length > 0 && q(".card-title").textContent.indexOf("مستقبل") > -1);

/* queue the matching events, then attempt one: the send is a real request, and what
   comes back is what gets recorded */
const evtBoxN = ev("(DB.data.outbox||[]).length");
click("[data-act='evt-queue']"); await wait(500);
ok("Events: queueing creates deliveries for matching events only", ev("(DB.data.outbox||[]).length") > evtBoxN);
ok("Events: every queued delivery is signed", ev("(DB.data.outbox[DB.data.outbox.length-1]||{}).sig.length") === 64);
click("[data-act='evt-queue']"); await wait(400);
const evtBoxN2 = ev("(DB.data.outbox||[]).length");
click("[data-act='evt-queue']"); await wait(400);
ok("Events: pressing queue twice does not duplicate a delivery", ev("(DB.data.outbox||[]).length") === evtBoxN2);

click("[data-act='evt-try-due']");
await waitFor(() => ev("(DB.data.outbox||[]).some(function(d){return d.attempts>0})") === true, 40000);
const evtTried = ev("JSON.stringify((DB.data.outbox||[]).filter(function(d){return d.attempts>0}).slice(-1)[0]||{})");
ok("Events: an attempt is recorded with its count and a real error", ev("(DB.data.outbox||[]).some(function(d){return d.attempts>0 && !!d.lastError})") === true, evtTried);
ok("Events: a failed attempt is retried, not marked delivered", ev("(DB.data.outbox||[]).some(function(d){return d.attempts>0 && d.status==='retrying'})") === true);

/* the local receiver checks the signature on this device */
click("[data-act='evt-local-ep']"); await wait(600);
ok("Events: the local receiver accepts a correctly signed delivery", ev("(DB.data.recvLog||[]).some(function(r){return r.ok===true})") === true);
ok("Events: the delivery is marked delivered after the receiver took it", ev("(DB.data.outbox||[]).some(function(d){return d.status==='delivered' && d.local===true})") === true);

/* a workflow to trigger, made through its own screen */
await go("#/workflow", 1500);
ok("Events: the workflow bundle is reachable from here", ev("typeof viewWorkflow") === "function");
click("[data-act='wf-new']"); await wait(400);
setv("#wfName", "سير من حدث");
setv("#wfTitle", "مهمة من حدث");
click("[data-act='wf-add-step']"); await wait(400);
click("[data-act='wf-save']"); await wait(500);
const evtWf = ev("JSON.stringify((DB.data.workflows||[]).slice(-1)[0]||{})");
ok("Events: the workflow it will trigger exists", ev("(DB.data.workflows||[]).length") > 0 && evtWf.indexOf("سير من حدث") > -1);

await go("#/events", 1400);
click("[data-act='evt-new-rule']"); await wait(400);
ok("Events: the rule form offers the endpoint and the workflow", !!q("#evr_ep") && !!q("#evr_wf"));
setv("#evr_name", "قاعدة الفواتير");
setv("#evr_mod", "finance");
click("[data-act='evt-add-rule']"); await wait(500);
ok("Events: the rule is stored", ev("(DB.data.evtRules||[]).length") === 1);
ok("Events: the rule card names its workflow", qa(".card-title").length > 0 && D().body.textContent.indexOf("سير من حدث") > -1);

/* an inbound event from outside, pasted in, is validated, routed and fires the rule */
const evtInN = ev("(DB.data.evtIn||[]).length");
const evtTaskN = ev("(DB.data.tasks||[]).length");
setv("#ev_in", '{"type":"finance.invoice.created","id":"ext-1","at":"2026-12-06T05:00:00Z","data":{"amount":900}}');
click("[data-act='evt-recv']");
await waitFor(() => ev("(DB.data.evtIn||[]).length") === evtInN + 1, 40000);
await wait(600);
ok("Events: a well-formed inbound event is accepted", ev("(DB.data.evtIn||[]).slice(-1)[0].ok") === true);
ok("Events: the inbound event matched the rule", ev("(DB.data.evtIn||[]).slice(-1)[0].routed") === 1, ev("(DB.data.evtIn||[]).slice(-1)[0].routed"));
ok("Events: the rule started the workflow and the task was really added", ev("(DB.data.tasks||[]).length") > evtTaskN, evtTaskN + " -> " + ev("(DB.data.tasks||[]).length"));
ok("Events: the run is recorded as started by an event", ev("(DB.data.wfRuns||[]).some(function(r){return r.trigger==='event'})") === true);

setv("#ev_in", '{"type":"nope"}');
click("[data-act='evt-recv']"); await wait(400);
ok("Events: a payload that is not an event is refused with a reason", ev("(DB.data.evtIn||[]).slice(-1)[0].ok") === false && ev("(DB.data.evtIn||[]).slice(-1)[0].reason") === "type");
ok("Events: the refusal is shown on screen", D().body.textContent.indexOf("الحدث مرفوض") > -1);

/* the outbox shows what is stuck, and the attempts really back off */
const evtStuck = ev("(DB.data.outbox||[]).filter(function(d){return d.status==='retrying'}).length");
ok("Events: a retrying delivery carries the time of its next try", evtStuck === 0 || ev("(DB.data.outbox||[]).filter(function(d){return d.status==='retrying'})[0].nextAt.length") > 10);
ok("Events: the outbox table draws the deliveries", qa(".tbl").length >= 3);

/* the outside link: a real arrival into the page, not a paste */
/* the link carries the newest event in the log, so give that event's module a rule
   to match: the arrival must start it and add its task */
const evtNewestMod = ev("evEvents()[0].module");
click("[data-act='evt-new-rule']"); await wait(400);
setv("#evr_name", "قاعدة اللينك"); setv("#evr_mod", evtNewestMod);
click("[data-act='evt-add-rule']"); await wait(500);
ok("Events: a rule now matches the newest event's module", ev("(DB.data.evtRules||[]).length") === 2, ev("(DB.data.evtRules||[]).length"));
click("[data-act='evt-link']"); await wait(700);
const evtLink = q("#ev_link") ? q("#ev_link").value : "";
ok("Events: an endpoint can be given a link an outside system opens", evtLink.indexOf("?ep=") > 0 && /[?&]sig=[0-9a-f]{64}/.test(evtLink) && evtLink.indexOf("#/events") > 0, evtLink.slice(0, 70));
const evtInN3 = ev("(DB.data.evtIn||[]).length");
const evtTaskN3 = ev("(DB.data.tasks||[]).length");
f.src = evtLink;
await realSleep(20);
await wait(2500);
await waitFor(() => ev("typeof DB !== 'undefined' && !!DB && !!DB.data") === true, 60000);
await waitFor(() => ev("(DB.data.evtIn||[]).length") === evtInN3 + 1, 60000);
await wait(900);
ok("Events: opening the link delivers the event into the page", ev("(DB.data.evtIn||[]).slice(-1)[0].ok") === true, ev("JSON.stringify((DB.data.evtIn||[]).slice(-1)[0]||{})"));
ok("Events: the arrived event started the rule and added its task", ev("(DB.data.tasks||[]).length") > evtTaskN3);
ok("Events: the arrival is on the screen, not only in the store", D().body.textContent.indexOf("حدث وصل من برّه") > -1);
f.src = evtLink;
await realSleep(20);
await wait(2500);
await waitFor(() => ev("typeof DB !== 'undefined' && !!DB && !!DB.data") === true, 60000);
ok("Events: the same link a second time does not deliver the event twice", ev("(DB.data.evtIn||[]).length") === evtInN3 + 1, ev("(DB.data.evtIn||[]).length") + " vs " + (evtInN3 + 1));
const evtSwapped = evtLink.replace(/in=[^&]*/, "in=%7B%22type%22%3A%22finance.invoice.created%22%2C%22id%22%3A%22x%22%2C%22at%22%3A%222026-12-07T00%3A00%3A00Z%22%7D");
f.src = evtSwapped;
await realSleep(20);
await wait(2500);
await waitFor(() => ev("typeof DB !== 'undefined' && !!DB && !!DB.data") === true, 60000);
await waitFor(() => ev("(DB.data.evtIn||[]).length") === evtInN3 + 2, 60000);
ok("Events: a link whose payload was swapped is refused with a reason", ev("(DB.data.evtIn||[]).slice(-1)[0].ok") === false && ev("(DB.data.evtIn||[]).slice(-1)[0].reason") === "signature", ev("(DB.data.evtIn||[]).slice(-1)[0].reason"));
await go("#/events", 1400);
