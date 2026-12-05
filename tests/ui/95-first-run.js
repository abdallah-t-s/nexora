section("First run: empty platform, or a sample that is labelled");

ev("localStorage.removeItem('nexora.started');renderPage();"); await wait(400);
await go("#/dashboard", 400); ev("renderPage()"); await wait(400);
ok("First run: the platform opens on a start screen, not on numbers", !!q("[data-act='start-mine']") && !!q("[data-act='start-demo']") && qa(".kpi").length === 0);
ok("First run: no sample badge before a choice", !q("[data-act='demo-clear']"));
ok("First run: the module status chip is not on the start screen", qa(".modnote").length === 0, String(qa(".modnote").length));

ok("First run: the seed carries the example company name", ev("DB.data.company.name") === "شركة الرواد للتقنية", ev("DB.data.company.name"));
click("[data-act='start-mine']"); await wait(500);
ok("First run: choosing my data starts the platform empty", ev("DB.data.customers.length") === 0 && ev("DB.data.tasks.length") === 0 && ev("localStorage.getItem('nexora.started')") === "mine");
ok("First run: and no sample badge shows", !q("[data-act='demo-clear']"));
ok("First run: the module status chip comes back once the platform is started", qa(".modnote").length > 0);
ok("First run: the platform keeps its company and language", ev("!!DB.data.company && !!APP.lang") === true);
ok("First run: starting with my own data resets the company name to the default", ev("DB.data.company.name") === "NEXORA", ev("DB.data.company.name"));
ok("First run: the header shows the default name, not the example brand", document.body.innerText.indexOf("الرواد") === -1);
ok("First run: the companies list carries the default name too, not the example brand", ev("DB.companyList()[0].name") === "NEXORA", ev("DB.companyList()[0].name"));

ev("localStorage.removeItem('nexora.started');DB.reset();renderPage();"); await wait(400);
click("[data-act='start-demo']"); await wait(500);
ok("First run: choosing the example loads the sample rows", ev("DB.data.customers.length") > 0 && ev("localStorage.getItem('nexora.started')") === "demo");
ok("First run: the sample badge is on screen while the sample is showing", !!q("[data-act='demo-clear']"));
await go("#/crm", 400); await wait(300);
ok("First run: the badge follows across screens", !!q("[data-act='demo-clear']"));

ev("DB.add('notes',{title:'first real note'})"); await wait(250);
ev("renderPage()"); await wait(300);
ok("First run: entering real data removes the badge by itself", !q("[data-act='demo-clear']") && ev("localStorage.getItem('nexora.started')") === "mine");

ev("localStorage.setItem('nexora.started','demo');DB.reset();renderPage();"); await wait(400);
const frBefore = ev("JSON.stringify({company: !!DB.data.company, lang: APP.lang, theme: APP.theme})");
click("[data-act='demo-clear']"); await wait(400);
ok("First run: clearing the sample asks first", !!q("#overlay [data-submit]") && ev("DB.data.customers.length") > 0);
click("#overlay [data-submit]"); await wait(500);
ok("First run: confirming clears the sample rows", ev("DB.data.customers.length") === 0 && ev("DB.data.tasks.length") === 0);
ok("First run: clearing keeps the company, the language and the theme", ev("JSON.stringify({company: !!DB.data.company, lang: APP.lang, theme: APP.theme})") === frBefore, ev("JSON.stringify({company: !!DB.data.company, lang: APP.lang, theme: APP.theme})"));
ok("First run: clearing the sample resets the company name too", ev("DB.data.company.name") === "NEXORA", ev("DB.data.company.name"));
ok("First run: the badge is gone after clearing", !q("[data-act='demo-clear']"));

ev("DB.reset();localStorage.setItem('nexora.started','demo');renderPage();"); await wait(300);
ok("First run: the suite is left on a started app with data", ev("localStorage.getItem('nexora.started')") === "demo" && ev("DB.data.customers.length") > 0);
