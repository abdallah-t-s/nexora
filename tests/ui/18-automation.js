section("Automation rule builder");

/* The automation screen is its own lazy bundle. The builder is the shared record form
   with one veto from the rule engine, and everything the engine does lands in Tasks,
   Notes or the run log, so the screen never claims something it did not do. */

await go("#/automation", 1500);
ok("Automation: the screen loads its own bundle", ev("typeof viewAutomation") === "function", String(ev("typeof viewAutomation")));
const autoRows = qa("tbody [data-act='autotoggle']").length;
ok("Automation: the five starter rules are listed", autoRows === 5, autoRows);
ok("Automation: every starter rule is off until someone turns it on", ev("automationList().every(function(a){return !a.enabled;})") === true);
ok("Automation: the new-rule button is offered", qa("[data-act='new'][data-schema='automations']").length === 1);
ok("Automation: each rule has edit and delete actions", qa("tbody [data-act='del'][data-schema='automations']").length === autoRows, qa("tbody [data-act='del'][data-schema='automations']").length);
ok("Automation: the four headline figures are drawn", qa(".kpi").length === 4, qa(".kpi").length);

const autoOff = JSON.parse(ev("JSON.stringify(runAutomations())"));
ok("Automation: running with nothing enabled changes nothing", autoOff.rules === 0 && autoOff.created === 0, JSON.stringify(autoOff));

const autoLateInv = ev("DB.data.invoices.filter(function(i){return i.status!=='paid' && i.due && i.due < todayISO();}).length");
const autoLowStk = ev("DB.data.inventory.filter(function(i){return Number(i.qty)<=Number(i.reorder);}).length");
const autoLateTasks = ev("DB.data.tasks.filter(function(x){return x.status!=='done' && x.due && x.due < todayISO() && x.priority!=='urgent';}).length");
const autoTasks0 = ev("DB.data.tasks.length");
ev("setAutomation('aut_overdue_invoice', true); setAutomation('aut_low_stock', true); setAutomation('aut_overdue_task', true);");
const autoR1 = JSON.parse(ev("JSON.stringify(runAutomations())"));
ok("Automation: one run creates a task per late invoice and low-stock item", autoR1.created === autoLateInv + autoLowStk && ev("DB.data.tasks.length") === autoTasks0 + autoLateInv + autoLowStk, JSON.stringify(autoR1) + " expected " + (autoLateInv + autoLowStk));
ok("Automation: the late tasks are raised to urgent", ev("DB.data.tasks.filter(function(x){return x.status!=='done' && x.due && x.due < todayISO() && x.priority!=='urgent';}).length") === 0, "was " + autoLateTasks);
const autoR2 = JSON.parse(ev("JSON.stringify(runAutomations())"));
ok("Automation: a second run creates no duplicates", autoR2.created === 0 && autoR2.changed === 0 && autoR2.skipped > 0, JSON.stringify(autoR2));
ok("Automation: the created tasks keep the rule marker", ev("DB.data.tasks.filter(function(x){return x.autoKey;}).every(function(x){return x.autoKey.indexOf('rl:')===0;})") === true);

/* the screen renders what the engine just computed */
await go("#/tasks", 400);
await go("#/automation", 1200);
ok("Automation: the run log shows the runs", qa("[data-autolog]").length >= 2, qa("[data-autolog]").length);
ok("Automation: the match count is on the page", q("body").textContent.indexOf(String(autoLateInv)) > -1);

/* the builder: a real form, saved through the shared record form */
click("[data-act='new'][data-schema='automations']");
await wait(300);
ok("Automation: the builder form opens", !!q("[data-submit]"));
if (q("[data-submit]")) {
  setv("input[name='name']", "قاعدة اختبار");
  setv("select[name='trigger']", "invoice_amount");
  setv("input[name='param']", "100");
  setv("select[name='action']", "create_task");
  const autoBefore = ev("DB.data.automations.length");
  click("[data-submit]");
  await wait(400);
  ok("Automation: the form stores a rule with its condition and action", ev("DB.data.automations.length") === autoBefore + 1 && ev("DB.data.automations.filter(function(a){return a.name==='قاعدة اختبار'})[0].trigger") === "invoice_amount", ev("DB.data.automations.length") + " vs " + autoBefore);
  ok("Automation: a new rule starts enabled and carries a tenant stamp", ev("(function(){var r = DB.data.automations.filter(function(a){return a.name==='قاعدة اختبار'})[0] || {}; return r.enabled === true && !!r.company_id;})()") === true, ev("JSON.stringify(DB.data.automations.filter(function(a){return a.name==='قاعدة اختبار'})[0]||{})").slice(0, 120));
}

/* the veto: a pair the engine cannot run never reaches the store */
const autoVeto = ev("SCHEMAS.automations.onSave({ name:'x', trigger:'stock_low', action:'raise_priority', param:0 })");
ok("Automation: the form refuses a pair the engine cannot run", autoVeto === false, String(autoVeto));
const autoAllow = ev("SCHEMAS.automations.onSave({ name:'x', trigger:'stock_low', action:'create_task', param:0 })");
ok("Automation: a runnable pair passes the form", autoAllow === true, String(autoAllow));

/* the switch on the screen flips the stored rule */
const autoOnBefore = ev("automationList().filter(function(a){return a.enabled;}).length");
click("tbody [data-act='autotoggle']");
await wait(400);
ok("Automation: clicking a rule switch changes its stored state", ev("automationList().filter(function(a){return a.enabled;}).length") !== autoOnBefore, String(ev("automationList().filter(function(a){return a.enabled;}).length")) + " vs " + autoOnBefore);

/* the note action is visible in the notes module, not just in a toast */
ev("DB.data.automations.push({ id:'aut_note_ui', name:'ملاحظة مخزون', nameEn:'Stock note', trigger:'stock_low', param:0, action:'create_note', enabled:true });");
const autoNotes0 = ev("(DB.data.notes||[]).length");
const autoR3 = JSON.parse(ev("JSON.stringify(runAutomations())"));
ok("Automation: the note rule writes a note into the knowledge module", autoR3.created >= 1 && ev("(DB.data.notes||[]).length") > autoNotes0 && ev("DB.data.notes.some(function(n){return n.tags==='automation';})") === true, JSON.stringify(autoR3));
await go("#/knowledge", 900);
ok("Automation: the written note is on the knowledge screen", q("body").textContent.indexOf("ملاحظة:") > -1, q("body").textContent.indexOf("ملاحظة:"));
