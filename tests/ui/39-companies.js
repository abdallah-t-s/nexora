section("Companies: several businesses on one device, and the migration from a single dataset");

/* one small helper inside the app frame: read and write a raw storage key whichever
   driver the store ended up on (IndexedDB, or the localStorage fallback) */
/* the store keeps its keys in two different namespaces: IndexedDB object-store keys and
   localStorage keys. This helper speaks whichever driver the store actually opened. */
ev("window.__kv = (function(){ const idb = () => DB.storage==='indexeddb' && DB.idb.db; return { async putBiz(id,v){ if (idb()) return DB.idbPut(id ? DB.bizKey(id) : 'business', v); localStorage.setItem(id ? DB.keys.business + ':' + id : DB.keys.business, JSON.stringify(v)); return true; }, async getBiz(id){ if (idb()) return DB.idbGet(id ? DB.bizKey(id) : 'business'); try { return JSON.parse(localStorage.getItem(id ? DB.keys.business + ':' + id : DB.keys.business)); } catch(e) { return null; } }, async delBiz(id){ if (idb()) return DB.idbDelete(id ? DB.bizKey(id) : 'business'); localStorage.removeItem(id ? DB.keys.business + ':' + id : DB.keys.business); return true; }, async delReg(){ if (idb()) { await DB.idbDelete('companies'); return DB.idbDelete('activeCompany'); } localStorage.removeItem(DB.keys.companies); localStorage.removeItem(DB.keys.active); return true; } }; })();");

/* ---- migration: an older store holds one unsuffixed dataset ---- */
const mig = await ev("(async () => {\
  const old = { version: 1, createdAt: '2026-01-01', company: { id: 'cmp_old_1', name: 'Old Co', nameEn: 'Old Co' }, customers: [{ id: 'c1', name: 'عميل قديم' }], tasks: [{ id: 't1', title: 'مهمة قديمة' }], projects: [] };\
  await __kv.delReg();\
  for (const c of (DB.companies || [])) await __kv.delBiz(c.id);\
  await __kv.putBiz(null, old);\
  DB.companies = []; DB.activeId = null;\
  const d = await DB.loadCompanies();\
  const stillOld = await __kv.getBiz(null);\
  const moved = await __kv.getBiz('cmp_old_1');\
  return JSON.stringify({ id: DB.activeId, n: DB.companies.length, name: d && d.company && d.company.name, rows: d && d.customers ? d.customers.length : -1, oldGone: stillOld === null || stillOld === undefined, movedRows: moved && moved.customers ? moved.customers.length : -1, migrated: DB.migrated });\
})()");
const M = JSON.parse(mig);
ok("Companies: an older single dataset becomes company one", M.n === 1 && M.id === "cmp_old_1", mig);
ok("Companies: the migrated dataset keeps its rows and its name", M.name === "Old Co" && M.rows === 1);
ok("Companies: the old unsuffixed key is gone and the data sits under the company key", M.oldGone === true && M.movedRows === 1);
ok("Companies: the migration is recorded", M.migrated === true);

/* ---- adding, switching, renaming, deleting ---- */
ev("DB.data = DB.emptyBiz({id:'cmp_a', name:'الأولى', nameEn:'First'}); DB.activeId='cmp_a'; DB.companies=[{id:'cmp_a',name:'الأولى',nameEn:'First'}]; DB.registerActive(); DB.add('customers',{id:'ca1',name:'عميل الشركة الأولى'});");
await wait(200);
const newId = await ev("DB.addCompany('الثانية','Second')");
ok("Companies: adding a company returns its id and registers it", typeof newId === "string" && newId.indexOf("cmp_") === 0 && ev("DB.companyList().length") === 2, String(newId));
ok("Companies: the new company starts empty", (await ev("(async()=>{const d=await __kv.getBiz('" + newId + "'); return d && d.customers ? d.customers.length : -1;})()")) === 0);

await ev("DB.switchCompany('" + newId + "')"); await wait(300);
ok("Companies: switching moves the open dataset to the other company", ev("DB.data.company.id") === newId && ev("DB.data.customers.length") === 0, ev("DB.data.company.id"));
ev("DB.add('customers',{id:'cb1',name:'عميل الشركة التانية'})"); await wait(200);
ok("Companies: a row written in the second company stays there", ev("DB.data.customers.length") === 1);

await ev("DB.switchCompany('cmp_a')"); await wait(300);
ok("Companies: switching back finds the first company's own rows", ev("DB.data.customers.length") === 1 && ev("DB.data.customers[0].id") === "ca1");
ok("Companies: the two datasets are stored under different keys", (await ev("(async()=>{const a=await __kv.getBiz('cmp_a'); const b=await __kv.getBiz('" + newId + "'); return !!(a&&b&&a.customers[0].id==='ca1'&&b.customers[0].id==='cb1');})()")) === true);

ok("Companies: renaming the open company updates the registry", (await ev("DB.renameCompany('cmp_a','الاسم الجديد','New Name')")) === true && ev("DB.companyList()[0].name") === "الاسم الجديد");
await wait(200);
await go("#/dashboard", 350); ev("renderPage()"); await wait(250);
ok("Companies: and the header follows the new name", ev("DB.data.company.name") === "الاسم الجديد" && D().body.innerText.indexOf("الاسم الجديد") > -1);
ok("Companies: the last company cannot be deleted", (await ev("(async()=>{const r=await DB.deleteCompany('" + newId + "'); const r2=await DB.deleteCompany('cmp_a'); return JSON.stringify([r,r2]);})()")) === '[{"ok":true},{"ok":false,"reason":"last"}]');
ok("Companies: deleting a company removes its stored dataset", (await ev("(async()=>{const d=await __kv.getBiz('" + newId + "'); return d===null||d===undefined;})()")) === true);
ok("Companies: one company is left and it still holds its rows", ev("DB.companyList().length") === 1 && ev("DB.data.customers.length") === 1);

/* ---- a backup carries every company ---- */
const exp = await ev("DB.exportAllJSON()");
const E = JSON.parse(exp);
ok("Companies: the backup is the new schema and carries the registry", E.schema === 2 && Array.isArray(E.companies) && E.companies.length === 1 && !!E.businesses && Object.keys(E.businesses).length === 1);
ok("Companies: the backup holds the open company's rows", E.businesses[E.active].customers.length === 1);

ev("DB.reset();localStorage.setItem('nexora.started','demo');renderPage();"); await wait(300);
