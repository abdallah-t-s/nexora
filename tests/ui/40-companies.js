section("Companies screen: add, open, rename and delete a second business");

await go("#/companies", 400); ev("renderPage()");
/* the companies screen travels in the team bundle, so wait for the screen itself instead
   of a fixed slice of the virtual clock */
await waitFor(() => /شركات|ompanies/.test(((q(".page-head h1") || {}).textContent || "")), 20000);
await wait(300);
ok("Companies screen: the nav item exists and opens the screen", !!q("[data-nav='companies']") && D().body.innerText.indexOf("الشركات") > -1);
ok("Companies screen: the open company is listed with its rows", qa(".tbl tbody tr").length >= 1 && ev("DB.companyList().length") >= 1, String(qa(".tbl tbody tr").length));
ok("Companies screen: the add form is there", !!q("#cp_name") && !!q("[data-act='comp-add']"));
ok("Companies screen: the ceiling is stated on the screen, not hidden", D().body.innerText.indexOf("محتاجين سيرفر") > -1 || D().body.innerText.indexOf("محتاج سيرفر") > -1);
ok("Companies screen: the status chip says the module is complete", qa(".modnote-complete").length === 1);

const nBefore = ev("DB.companyList().length");
setv("#cp_name", "شركة تانية"); setv("#cp_name_en", "Second Co");
click("[data-act='comp-add']"); await wait(700);
ok("Companies screen: adding from the screen registers the company", ev("DB.companyList().length") === nBefore + 1, String(ev("DB.companyList().length")));
ok("Companies screen: the new row is on the table", qa(".tbl tbody tr").length === nBefore + 1);

const idNew = ev("DB.companyList().filter(function(c){return c.name==='شركة تانية';})[0].id");
click("[data-act='comp-switch'][data-id='" + idNew + "']"); await wait(900);
ok("Companies screen: opening it switches the open company and goes to the dashboard", ev("DB.activeCompany()") === idNew && ev("location.hash").indexOf("dashboard") > -1, ev("location.hash"));
ok("Companies screen: the open company starts with no rows", ev("DB.data.customers.length") === 0 && ev("DB.data.tasks.length") === 0);
ok("Companies screen: the header shows the company that is open", D().body.innerText.indexOf("شركة تانية") > -1);

await go("#/companies", 400); ev("renderPage()");
await waitFor(() => /شركات|ompanies/.test(((q(".page-head h1") || {}).textContent || "")), 20000);
await wait(300);
setv("#cp_rname", "شركة تالتة"); click("[data-act='comp-rename']"); await wait(700);
ok("Companies screen: renaming from the screen changes the stored name", ev("DB.companyList().filter(function(c){return c.id===DB.activeCompany();})[0].name") === "شركة تالتة", ev("DB.companyList()[0].name"));

await ev("DB.switchCompany(DB.companyList().filter(function(c){return c.id!=='" + idNew + "';})[0].id)"); await wait(500);
await go("#/companies", 400); ev("renderPage()");
/* the companies screen travels in the team bundle, so wait for the screen itself instead
   of a fixed slice of the virtual clock */
await waitFor(() => /شركات|ompanies/.test(((q(".page-head h1") || {}).textContent || "")), 20000);
await wait(300);
ok("Companies screen: only a company that is not open gets a delete button", qa("[data-act='comp-del']").length === 1, String(qa("[data-act='comp-del']").length));
click("[data-act='comp-del'][data-id='" + idNew + "']"); await wait(400);
ok("Companies screen: deleting asks first", !!q("#overlay [data-submit]"));
click("#overlay [data-submit]"); await wait(800);
ok("Companies screen: confirming deletes the company and leaves one", ev("DB.companyList().length") === 1, String(ev("DB.companyList().length")));
ok("Companies screen: the last company has no delete button", qa("[data-act='comp-del']").length === 0);

ev("DB.reset();localStorage.setItem('nexora.started','demo');renderPage();"); await wait(300);
