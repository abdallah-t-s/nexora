section("Integrations (7.5): consent, and real calendar and contact files");

/* Module 7.5 on screen. The formats live in intgx.js and are tested in node;
   this drives the real screen: a consent is granted and withdrawn, a calendar
   file is pasted in and its events become real appointments through the store. */
ev("(function(){window.__igErrs=[];window.addEventListener('error',function(e){try{window.__igErrs.push(String(e.message||''))}catch(x){}});return 1})()");
const igFullBak = ev("DB.exportJSON()");
const igConsentBak = ev("localStorage.getItem('nexora.integrations')||''");
ev("localStorage.removeItem('nexora.integrations')");

await go("#/integrations", 900);
await waitFor(() => /التكاملات|Integrations/.test(D().body.innerText) && qa("[data-act='ig-toggle']").length > 0, 25000);
ok("Integrations: the sidebar has the module", qa(".nav-item[data-nav='integrations']").length === 1);
ok("Integrations: all 15 services are listed", qa("[data-act='ig-toggle']").length === 15);
ok("Integrations: the screen states its ceiling instead of promising live sync", /سيرفر|server/i.test(D().body.innerText) && /OAuth/.test(D().body.innerText));

click("[data-act='ig-toggle']");
await waitFor(() => !!ev("localStorage.getItem('nexora.integrations')"), 20000);
ok("Integrations: granting a service stores a dated consent on the device", /"at":"\d{4}-\d{2}-\d{2}"/.test(ev("localStorage.getItem('nexora.integrations')")));
await waitFor(() => /موافق عليها منذ|Granted on/.test(D().body.innerText), 20000);
ok("Integrations: the card shows the consent date", /موافق عليها منذ|Granted on/.test(D().body.innerText));
click("[data-act='ig-toggle']");
await waitFor(() => ev("localStorage.getItem('nexora.integrations')") === "{}", 20000);
ok("Integrations: withdrawing removes it", ev("localStorage.getItem('nexora.integrations')") === "{}");

const igIcs = "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nBEGIN:VEVENT\r\nUID:x1\r\nSUMMARY:اجتماع المورد\r\nDTSTART;VALUE=DATE:20261215\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nUID:x2\r\nSUMMARY:Review\r\nDTSTART;VALUE=DATE:20261216\r\nEND:VEVENT\r\nEND:VCALENDAR";
ev("(function(){var t=document.getElementById('ig_in');t.value=" + JSON.stringify(igIcs) + ";return 1})()");
click("[data-act='ig-read']");
await waitFor(() => !!q("[data-act='ig-add']"), 20000);
ok("Integrations: a pasted calendar file is read and counted before anything is added", /2/.test(D().body.innerText) && !!q("[data-act='ig-add']"));
const igBefore = ev("(DB.data.appointments||[]).length");
click("[data-act='ig-add']");
await waitFor(() => ev("(DB.data.appointments||[]).length") === igBefore + 2, 20000);
ok("Integrations: the events become real appointments through the store", ev("(DB.data.appointments||[]).length") === igBefore + 2);
ok("Integrations: an imported appointment keeps its Arabic title and date", ev("(DB.data.appointments||[]).some(function(a){return a.title==='اجتماع المورد'&&a.date==='2026-12-15'})") === true);

await waitFor(() => !!document.getElementById("ig_in"), 20000);
ev("(function(){var t=document.getElementById('ig_in');t.value='not a file';return 1})()");
click("[data-act='ig-read']");
await waitFor(() => !q("[data-act='ig-add']"), 20000);
ok("Integrations: text that is not a calendar or contacts file adds nothing", !q("[data-act='ig-add']"));
ok("Integrations: no error was raised while the screen worked", ev("JSON.stringify(window.__igErrs||[])") === "[]", ev("JSON.stringify(window.__igErrs||[])"));

ev("DB.importJSON(" + JSON.stringify(igFullBak) + ")");
ev(igConsentBak ? "localStorage.setItem('nexora.integrations'," + JSON.stringify(igConsentBak) + ")" : "localStorage.removeItem('nexora.integrations')");
ok("Integrations: the records are back as they were", ev("(DB.data.appointments||[]).length") === igBefore);
