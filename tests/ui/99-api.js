section("API platform: endpoints, keys, console, log");

/* Module 7.3 on screen: the dispatcher is real, so every step here is a real call
   answered with a real status, not a mock. */
await go("#/api", 900);
await waitFor(() => !!q("[data-act='api-tab'][data-tab='endpoints']"), 20000);
ok("API: the sidebar has the API item", qa(".nav-item[data-nav='api']").length === 1);
ok("API: the screen renders its four tabs", qa("[data-act='api-tab']").length === 4);
ok("API: the module states its real ceiling", /سيرفر|server/i.test(D().body.innerText));
ok("API: every endpoint is listed with a try button", qa("[data-act='api-try']").length === 9, String(qa("[data-act='api-try']").length));

/* keys: the token is shown once and the device keeps the fingerprint */
click("[data-act='api-tab'][data-tab='keys']");
await waitFor(() => !!q("#apiKeyName"), 8000);
setv("#apiKeyName", "نظام المحاسبة");
click("[data-act='api-key-add']");
await waitFor(() => !!q("#apiNewToken"), 10000);
const axTok = q("#apiNewToken") ? q("#apiNewToken").textContent : "";
ok("API: creating a key shows the token once", /nx_test_[0-9a-f]{40}/.test(axTok));
ok("API: the key is stored as a fingerprint only", ev("(DB.data.apiKeys||[]).length") === 1 && ev("String((DB.data.apiKeys||[{}])[0].hash||'').length") === 16);
ok("API: the token itself is not in the storage", ev("JSON.stringify(localStorage).indexOf('nx_test_')") === -1);

/* console: a read call and a write call, each answered with its real status */
click("[data-act='api-tab'][data-tab='console']");
await waitFor(() => !!q("#apiPath"), 8000);
setv("#apiPath", "/customers");
setv("#apiParams", '{"limit":2}');
click("[data-act='api-run']");
await waitFor(() => !!q("#apiResult") && /200/.test(q("#apiResult").textContent), 20000);
ok("API: the console answers with a real status and a real body", /200/.test(q("#apiResult").textContent) && /"count"/.test(q("#apiResult").textContent));
setv("#apiPath", "/tasks/create");
setv("#apiParams", '{"title":"مهمة من الكونسول"}');
click("[data-act='api-run']");
await waitFor(() => /201/.test((q("#apiResult") || {}).textContent || ""), 20000);
ok("API: a write call creates the task for real", ev("(DB.data.tasks||[]).some(function(t){return t.title==='مهمة من الكونسول'})") === true);
ok("API: the created task is marked as coming from the API", ev("(DB.data.tasks||[]).filter(function(t){return t.title==='مهمة من الكونسول'})[0].source") === "api");

/* log: the calls are there with their own status */
click("[data-act='api-tab'][data-tab='log']");
await waitFor(() => /tasks\/create/.test(D().body.innerText), 8000);
ok("API: the log shows the calls with their real status", /tasks\/create/.test(D().body.innerText) && /201/.test(D().body.innerText));

/* a bad call is refused with the honest code, not a friendly empty answer */
const axBad = ev("(function(){var r=APIX.call({data:DB.data,allow:function(){return true},add:function(){}},{token:'nx_test_bad',method:'GET',path:'/customers'});return r.status})()");
ok("API: a bad token answers 401 on screen too", axBad === 401, String(axBad));
