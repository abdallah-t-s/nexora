section("Contracts: register, obligations, renewals, clauses");

/* Module 9.10 on screen. The rules are in clx.js and already tested in node; this
   drives the screen with real records. */
ev("(function(){DB.data.contracts=[];return 1})()");
await go("#/contracts", 900);
await waitFor(() => !!q("[data-act='ct-add']"), 20000);
ok("Contracts: the sidebar has the contracts item", qa(".nav-item[data-nav='contracts']").length === 1);
ok("Contracts: the module says it is not legal advice and what needs a server", /استشارة قانونية|legal advice/i.test(D().body.innerText) && /سيرفر|server/i.test(D().body.innerText));

setv("#ctTitle", "عقد إيجار المكتب");
setv("#ctParty", "شركة الرواد");
setv("#ctStart", "2026-01-01");
setv("#ctEnd", "2027-01-10");
setv("#ctNotice", "45");
setv("#ctValue", "120000");
click("[data-act='ct-add']");
await waitFor(() => ev("(DB.data.contracts||[]).length") === 1, 8000);
ok("Contracts: a contract is recorded with its party and dates", ev("(DB.data.contracts||[]).length") === 1 && /عقد إيجار المكتب/.test(D().body.innerText));
ok("Contracts: the register shows the state and the value", /قرب ينتهي|Expiring|ساري|Active/.test(D().body.innerText) && /120,000/.test(D().body.innerText));
const cid = ev("(DB.data.contracts||[{}])[0].id");

/* a record with no end date is named as incomplete, not quietly accepted */
setv("#ctTitle", "عقد بدون نهاية");
setv("#ctParty", "طرف تاني");
click("[data-act='ct-add']");
await waitFor(() => ev("(DB.data.contracts||[]).length") === 2, 8000);
ok("Contracts: a contract with no end date shows its gap", /end/.test(D().body.innerText));

/* the detail tab: notice day, an obligation, and the clause scan */
click("[data-act='ct-tab'][data-tab='detail']");
await waitFor(() => !!q("#ctObTitle"), 8000);
ok("Contracts: the last notice day is computed from the contract's own window", /2026-11-26/.test(D().body.innerText), D().body.innerText.slice(0, 120));
setv("#ctObTitle", "تجديد التأمين");
setv("#ctObDue", "2026-12-20");
click("[data-act='ct-ob-add'][data-id='" + cid + "']");
await waitFor(() => ev("((DB.data.contracts||[])[0].obligations||[]).length") === 1, 8000);
ok("Contracts: an obligation is saved with its date", ev("((DB.data.contracts||[])[0].obligations||[]).length") === 1 && /تجديد التأمين/.test(D().body.innerText));
click("[data-act='ct-ob-done'][data-id='" + cid + "']");
await waitFor(() => ev("((DB.data.contracts||[])[0].obligations||[])[0].done") === true, 8000);
ok("Contracts: marking an obligation done is recorded", ev("((DB.data.contracts||[])[0].obligations||[])[0].done") === true);
setv("#ctBody", "يلتزم الطرف الثاني بالسرية التامة\nالغرامة 10% عند الإنهاء");
click("[data-act='ct-scan'][data-id='" + cid + "']");
await waitFor(() => /confidentiality/.test(D().body.innerText), 8000);
ok("Contracts: the clause scan names the kinds it found", /confidentiality/.test(D().body.innerText) && /penalty/.test(D().body.innerText));
setv("#ctBody", "بند عادي مفيش فيه أي كلمة معروفة");
click("[data-act='ct-scan'][data-id='" + cid + "']");
await waitFor(() => /مش معناه|does not mean/i.test(D().body.innerText), 8000);
ok("Contracts: a scan that finds nothing says so without calling the contract clean", /مش معناه|does not mean/i.test(D().body.innerText));
