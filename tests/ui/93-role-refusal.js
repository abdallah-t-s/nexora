section("Roles: a read-only role is told, not ignored");

const refMsgs = () => qa("#toasts .toast").map((x) => x.textContent.trim()).join(" | ");
ev("Tenancy.setRole('viewer');");
ok("Roles: the acting role can be set to viewer", ev("Tenancy.role()") === "viewer");

const refCount = ev("DB.data.customers.length");
ok("Roles: the store refuses a write from a viewer", ev("DB.add('customers',{name:'probe'}) === null") === true && ev("DB.data.customers.length") === refCount && ev("DB.denied") === "write");
await wait(250);
ok("Roles: the refusal shows a message that names the role", refMsgs().indexOf("مشاهد") > -1, refMsgs());

await go("#/crm", 500); ev("renderPage()"); await wait(400);
click("[data-act='new'][data-schema='customers']"); await wait(500);
ok("Roles: a viewer is told the form is read-only before filling it", !!q("#overlay .modal-b") && /قراءة/.test(q("#overlay .modal-b").textContent));
ok("Roles: and the save button is disabled", !!q("[data-submit='1']") && q("[data-submit='1']").disabled === true);
setv('[name="name"]', "عميل تجربة");
click("[data-submit='1']"); await wait(400);
ok("Roles: pressing it anyway writes nothing", ev("DB.data.customers.length") === refCount, String(ev("DB.data.customers.length")));
ev("document.getElementById('overlay').innerHTML='';");

ev("Tenancy.setRole('owner');"); await wait(250);
await go("#/crm", 400); ev("renderPage()"); await wait(400);
click("[data-act='new'][data-schema='customers']"); await wait(500);
ok("Roles: as owner the note is gone and save is enabled", !/قراءة/.test(q("#overlay .modal-b").textContent) && q("[data-submit='1']").disabled === false);
setv('[name="name"]', "عميل تجربة");
click("[data-submit='1']"); await wait(500);
ok("Roles: as owner the same form saves", ev("DB.data.customers.length") === refCount + 1, String(ev("DB.data.customers.length")));
ev("DB.data.customers = DB.data.customers.filter(function(c){return c.name !== 'عميل تجربة'});DB.flush();renderPage();");
ok("Roles: the probe record is gone and the role is back to owner", ev("DB.data.customers.filter(function(c){return c.name==='عميل تجربة'}).length") === 0 && ev("Tenancy.role()") === "owner");

/* a screen that changes the data directly instead of going through the store is stopped
   at the one point every write passes through */
ev("Tenancy.setRole('viewer');"); await wait(200);
const directBefore = ev("DB.data.customers.length");
ev("(function(){DB.data.customers.push({id:'probe_direct',name:'كتابة مباشرة'});DB.flush();return 1;})()");
await wait(500);
ok("Roles: a direct write from any screen is thrown away", ev("DB.data.customers.length") === directBefore && ev("(DB.data.customers||[]).some(function(c){return c.id==='probe_direct'})") === false, String(ev("DB.data.customers.length")));
ok("Roles: and the reader is told why", refMsgs().indexOf("مشاهد") > -1, refMsgs());
ev("Tenancy.setRole('owner');"); await wait(200);
ev("(function(){DB.data.customers.push({id:'probe_ok',name:'كتابة المالك'});DB.flush();return 1;})()");
await wait(500);
ok("Roles: as owner the same direct write is kept", ev("(DB.data.customers||[]).some(function(c){return c.id==='probe_ok'})") === true);
ev("(function(){DB.data.customers=DB.data.customers.filter(function(c){return c.id!=='probe_ok'});DB.flush();return 1;})()");
