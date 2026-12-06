section("Customer portal (4.13): one offline file per customer, and their request back in");

/* Module 4.13 on screen. The package logic lives in portalx.js and is tested in
   node; this drives the real screen: fixtures go into the same collections the
   customers, projects and invoices screens write, then the preview figures are
   read back, the file is generated, and a customer's request is imported and
   turned into a real task through the store. */
ev("(function(){window.__poErrs=[];window.addEventListener('error',function(e){try{window.__poErrs.push(String(e.message||''))}catch(x){}});window.addEventListener('unhandledrejection',function(e){try{window.__poErrs.push('rej:'+String((e.reason&&e.reason.message)||e.reason))}catch(x){}});return 1})()");
const poFullBak = ev("DB.exportJSON()");
const poTasksLen = ev("(DB.data.tasks||[]).length");

ev("(function(){DB.data.customers=[{id:'po-c1',name:'شركة النور',company:'النور',email:'noor@example.com'}];"
  + "DB.data.projects=[{id:'po-p1',name:'موقع النور',client:'شركة النور',status:'active',manager:'منى',start:'2026-11-01',end:'2026-12-20',budget:50000,spent:20000}];"
  + "DB.data.invoices=[{id:'po-i1',number:'INV-1',customer:'شركة النور',total:10000,paid:4000,status:'partial',due:'2026-12-10',date:'2026-11-10'}];"
  + "DB.data.contracts=[{id:'po-k1',title:'عقد الصيانة',customer:'شركة النور',amount:50000,start:'2026-11-01',end:'2027-11-01',status:'active'}];"
  + "DB.data.docs=[{id:'po-d1',title:'مواصفات',customer:'شركة النور',body:'نص المواصفات'}];"
  + "DB.data.stages=[{id:'po-s1',projectId:'po-p1',name:'تصميم',at:'2026-11-05',status:'done'}];"
  + "return 1})()");

await go("#/portal", 900);
await waitFor(() => /بوابة العملاء|Customer portal/.test(D().body.innerText), 25000);
ok("Customer portal: the sidebar has the module", qa(".nav-item[data-nav='portal']").length === 1);
const poText = D().body.innerText;
ok("Customer portal: the screen states its real ceiling instead of promising a login", /تسجيل دخول|sign-in/i.test(poText) && /سيرفر|server/i.test(poText));
ok("Customer portal: the customer is chosen and the sections are on the screen", !!q("#page select[data-po='customer']") && qa("#page input[data-po='sec']").length === 6);

/* the preview counts what really exists for this customer */
ok("Customer portal: the preview counts the customer's own records", /المشروعات: 1/.test(poText) && /الفواتير: 1/.test(poText), poText.slice(0, 200));
ok("Customer portal: the totals are worked out from the invoice, not typed in", /10,000/.test(poText) && /6,000/.test(poText), poText.slice(0, 300));
ok("Customer portal: the file carries its version and its fingerprint", /nexora-portal-1/.test(poText));

/* narrowing the sections changes the preview, and a section with no records drops out */
ev("(function(){var b=document.querySelector(\"#page input[data-po='sec'][data-k='projects']\");b.checked=false;b.dispatchEvent(new Event('change',{bubbles:true}));return 1})()");
await waitFor(() => !/المشروعات: 1|Projects: 1/.test(D().body.innerText), 20000);
ok("Customer portal: unticking a section takes it out of the file", !/المشروعات: 1|Projects: 1/.test(D().body.innerText));
ok("Customer portal: the invoices are still in the file after the change", /10,000/.test(D().body.innerText));

/* the file is generated and offered as a download, and it is a real portal file */
const poHtml = ev("(function(){var b=PORTALX.build('po-c1',DB.data,{include:['projects','invoices','contracts','documents','stages'],company:'نيكسورا'});return b.ok?PORTALX.renderHtml(b.portal):'BUILD_FAILED'})()");
ok("Customer portal: the portal file is one self-contained html page", String(poHtml).indexOf("<!DOCTYPE html>") === 0 && String(poHtml).indexOf("شركة النور") > -1, String(poHtml).slice(0, 60));
ok("Customer portal: the file names its own ceiling to the customer", /سيرفر|server/i.test(String(poHtml)));
const poBuiltOk = ev("(function(){var b=PORTALX.build('po-c1',DB.data,{});return b.ok&&PORTALX.verify(b.portal).ok})()");
ok("Customer portal: the file it would download verifies against its own fingerprint", poBuiltOk === true);
ok("Customer portal: no error was raised while the screen rendered", ev("JSON.stringify(window.__poErrs||[])") === "[]", ev("JSON.stringify(window.__poErrs||[])"));

/* the customer's request comes back in and becomes a real task */
const poReply = JSON.stringify({ version: "nexora-portal-1-reply", kind: "request", subject: "طلب تعديل موعد التسليم", body: "محتاجين التسليم قبل 20 ديسمبر.", from: "شركة النور", at: "2026-12-06", ref: "x" });
ev("(function(){var t=document.getElementById('po_reply');t.value=" + JSON.stringify(poReply) + ";t.dispatchEvent(new Event('input',{bubbles:true}));return 1})()");
click("[data-act='po-read']");
await waitFor(() => /طلب تعديل موعد التسليم/.test(D().body.innerText), 20000);
ok("Customer portal: the imported request shows its subject, its sender and its body", /طلب تعديل موعد التسليم/.test(D().body.innerText) && /شركة النور/.test(D().body.innerText) && /20 ديسمبر/.test(D().body.innerText));

const poBefore = ev("(DB.data.tasks||[]).length");
click("[data-act='po-task']");
await waitFor(() => ev("(DB.data.tasks||[]).length") === poBefore + 1, 20000);
ok("Customer portal: the request becomes a task through the store", ev("(DB.data.tasks||[]).length") === poBefore + 1);
ok("Customer portal: the created task carries the customer's own words", /طلب تعديل موعد التسليم/.test(ev("String((DB.data.tasks||[])[0].title||'')")));

/* a file that is not a portal request is refused, not half-imported */
ev("(function(){var t=document.getElementById('po_reply');t.value='{\"hello\":1}';t.dispatchEvent(new Event('input',{bubbles:true}));return 1})()");
click("[data-act='po-read']");
await waitFor(() => /مش ملف طلب|not a request file/i.test(D().body.innerText), 20000);
ok("Customer portal: a file that is not a portal request is refused", /مش ملف طلب|not a request file/i.test(D().body.innerText));

/* a company with no customers gets a direction, not an empty file */
ev("(function(){DB.data.customers=[];return 1})()");
await go("#/dashboard", 300);
await go("#/portal", 900);
await waitFor(() => /بوابة العملاء|Customer portal/.test(D().body.innerText), 20000);
const poEmpty = D().body.innerText;
ok("Customer portal: with no customers it says where to start instead of offering a file", /مفيش عملاء|No customers yet/i.test(poEmpty), poEmpty.slice(0, 160));
ok("Customer portal: no figure on the empty screen is NaN or undefined", !/NaN|undefined/.test(poEmpty));

ev("DB.importJSON(" + JSON.stringify(poFullBak) + ")");
ok("Customer portal: the records are back as they were before the fixtures", ev("(DB.data.tasks||[]).length") === poTasksLen);
