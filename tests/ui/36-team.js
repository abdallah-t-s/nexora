section("Team and roles");

ev("DB.data.members=[];Tenancy.setRole('owner');");
await go("#/team", 1500);
ok("Team: the screen loads its own bundle", ev("typeof viewTeam") === "function", String(ev("typeof viewTeam")));
ok("Team: the nav lists Team and roles", qa("a[href='#/team']").length >= 1);
ok("Team: the module note states the module is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("Team: the screen still names the real ceiling (accounts and security need a server)", /سيرفر|server/i.test(D().body.innerText));
ok("Team: the screen states what is enforced and what is not checked", D().body.innerText.toLowerCase().indexOf("not security") > -1 || D().body.innerText.indexOf("مش أمان") > -1);
ok("Team: the permissions table lists four roles", qa("#page table.matrix tbody tr").length === 4, qa("#page table.matrix tbody tr").length);

/* members */
setv("#tm_name", ""); click("[data-act='team-add']"); await wait(300);
ok("Team: adding a member with no name is refused", ev("DB.data.members.length") === 0);
setv("#tm_name", "Omar"); setv("#tm_role", "owner"); click("[data-act='team-add']"); await wait(350);
ok("Team: adding a member stores it with its role and tenant", ev("DB.data.members.length") === 1 && ev("DB.data.members[0].role") === "owner" && ev("DB.data.members[0].company_id") === ev("Tenancy.company.id"));
setv("#tm_name", "omar"); click("[data-act='team-add']"); await wait(300);
ok("Team: a duplicate name is refused", ev("DB.data.members.length") === 1);
const tmSel = q("[data-tm-role]"); tmSel.value = "viewer"; tmSel.dispatchEvent(new (W().Event)("change", { bubbles: true })); await wait(300);
ok("Team: the only owner cannot be demoted", ev("DB.data.members[0].role") === "owner");
click("[data-act='team-del']"); await wait(250); click("#overlay [data-submit]"); await wait(300);
ok("Team: the only owner cannot be removed", ev("DB.data.members.length") === 1);
setv("#tm_name", "Sara"); setv("#tm_role", "viewer"); click("[data-act='team-add']"); await wait(350);
ok("Team: a second member is added", ev("DB.data.members.length") === 2);
click("[data-act='team-toggle'][data-id='" + ev("DB.data.members[0].id") + "']"); await wait(300);
ok("Team: a member can be deactivated", ev("DB.data.members[0].active") === false);

/* the role this browser acts as */
const tmCust0 = ev("DB.data.customers.length");
click("[data-act='team-act'][data-role='viewer']"); await wait(300);
ok("Team: acting as viewer is saved on the device", ev("Tenancy.role()") === "viewer" && ev("localStorage.getItem('nexora.actAs')") === "viewer");
ok("Team: the screen hides the add form for a viewer", !q("#tm_name"));
ok("Team: the backup does not carry the acting role", ev("DB.exportJSON().indexOf('actAs')") === -1);
ok("Team: a viewer cannot add a record through the store", ev("DB.add('customers',{id:'x1',name:'X'})") === null && ev("DB.data.customers.length") === tmCust0);
ok("Team: a viewer cannot update or remove through the store", ev("DB.update('customers',DB.data.customers[0].id,{name:'Z'})") === false && ev("DB.remove('customers',DB.data.customers[0].id)") === false && ev("DB.data.customers.length") === tmCust0);
ok("Team: a viewer cannot reset or import", ev("DB.reset()") === false && ev("DB.importJSON('{}').reason") === "denied");
await go("#/crm/customers", 600);
click('[data-act="new"][data-schema="customers"]'); await wait(250);
setv('#overlay input[name="name"]', "viewer made"); setv('#overlay input[name="nameEn"]', "Viewer Made");
click("#overlay [data-submit]"); await wait(300);
ok("Team: a viewer's form says it is read-only, disables save and adds nothing", ev("DB.data.customers.length") === tmCust0 && !!q("#overlay [data-submit]") && q("#overlay [data-submit]").disabled === true && /قراءة/.test(q("#overlay .modal-b").textContent));
ev("closeModal()"); await wait(300);
const tmPaySnap = () => ev("JSON.stringify(DB.data.invoices.map(function(i){return i.status;}))");
await go("#/finance/invoices", 700);
const tmPay0 = tmPaySnap(); const tmPayBtn = q("[data-act='pay']");
if (tmPayBtn) { click("[data-act='pay']"); await wait(300); }
ok("Team: a viewer cannot mark an invoice paid", !!tmPayBtn && tmPaySnap() === tmPay0);
await go("#/tasks", 700);
const tmT0 = ev("JSON.stringify(DB.data.tasks.map(function(t){return t.status;}))"); const tmSelT = q("[data-act='taskStatus']");
if (tmSelT) { tmSelT.value = tmSelT.value === "done" ? "todo" : "done"; tmSelT.dispatchEvent(new (W().Event)("change", { bubbles: true })); await wait(300); }
ok("Team: a viewer cannot change a task status", !!tmSelT && ev("JSON.stringify(DB.data.tasks.map(function(t){return t.status;}))") === tmT0);
await go("#/crm/leads", 700);
const tmL0 = ev("JSON.stringify(DB.data.leads.map(function(l){return l.stage;}))"); const tmStage = q("[data-act='stage']");
if (tmStage) { click("[data-act='stage']"); await wait(300); }
ok("Team: a viewer cannot move a lead stage", !!tmStage && ev("JSON.stringify(DB.data.leads.map(function(l){return l.stage;}))") === tmL0);
ev("Tenancy.setRole('member')"); await wait(100);
ok("Team: a member can write but not delete", ev("DB.add('customers',{id:'tm_m1',name:'M',nameEn:'M'})") !== null && ev("DB.remove('customers','tm_m1')") === false);
ev("Tenancy.setRole('owner')"); ev("DB.remove('customers','tm_m1')");
ok("Team: an owner can delete again", ev("DB.data.customers.length") === tmCust0);
ev("Tenancy.setRole('admin')");
ok("Team: an admin can delete and import but cannot manage members", ev("Tenancy.can('delete')&&Tenancy.can('import')&&!Tenancy.can('manage_users')") === true);
ev("Tenancy.setRole('owner');DB.data.members=[];DB.save();");
await go("#/dashboard", 300);

section("Governance: the change log on the roles screen (5.8)");
await go("#/team", 1500);
ok("Governance: the change log card is on the roles screen", /الحكامة وسجل التغييرات|Governance and the change log/.test((q("#page") || D().body).innerText));
const govBefore = ev("(DB.data.evlog||[]).length");
ev("(function(){DB.add('customers',{id:'gov1',name:'عميل حكامة'});DB.update('customers','gov1',{name:'عميل حكامة ٢'});DB.remove('customers','gov1');return 1;})()");
await go("#/dashboard", 400);
await go("#/team", 1200);
ok("Governance: a real write appears in the log", ev("(DB.data.evlog||[]).length") === govBefore + 3, String(ev("(DB.data.evlog||[]).length")) + "/" + govBefore);
ok("Governance: the screen shows the create, update and remove it just did", /customers/.test((q("#page") || D().body).innerText) && /created|updated|removed/.test((q("#page") || D().body).innerText));
ok("Governance: the local engine policy is stated", /موديل بيتنادى|no model is called/.test((q("#page") || D().body).innerText));
ok("Governance: what is not built is named", /مش مبني|Not built/.test((q("#page") || D().body).innerText));
