section("Data lock");

/* The lock is the last module 11 gap: with it on, what sits in the browser storage is
   one sealed box. These steps turn it on, fake a reload, refuse the wrong passphrase,
   open with the right one, then turn it off again.
   Sealing is real PBKDF2/AES-GCM work, so every step waits for the storage to change
   (waitFor) instead of for a fixed slice of the virtual clock. */
const sealedReg = () => ev("(function(){try{var r=JSON.parse(localStorage.getItem('nexora.companies.v1'));return !!(r&&r.v===1&&r.ct);}catch(e){return false;}})()") === true;
const plainReg = () => ev("(function(){try{var r=JSON.parse(localStorage.getItem('nexora.companies.v1'));return Array.isArray(r);}catch(e){return false;}})()") === true;
const bizKeys = () => ev("(function(){try{return Object.keys(localStorage).filter(function(x){return x.indexOf('nexora.db.v1:')===0;}).join(',');}catch(e){return 'err';}})()");
const allBizSealed = () => ev("(function(){try{var ks=Object.keys(localStorage).filter(function(x){return x.indexOf('nexora.db.v1:')===0;});if(!ks.length)return false;return ks.every(function(k){var r=JSON.parse(localStorage.getItem(k));return !!(r&&r.v===1&&r.ct);});}catch(e){return false;}})()") === true;
const custs = () => String(ev("(function(){return (DB.data&&DB.data.customers||[]).length;})()"));

ev("(function(){localStorage.setItem('nexora.started','mine');return 1;})()");
await go("#/settings", 1200);
ok("Lock: the settings screen offers the lock", !!q("[data-act='lock-on']"), String(!!q("[data-act='lock-on']")));
ok("Lock: it warns that a forgotten passphrase cannot be recovered", /نسيت|forgotten/i.test(D().body.innerText));
ok("Lock: it says the lock clears the plaintext snapshots", /النسخ المحلية|recovery snapshots/i.test(D().body.innerText));

const lockBefore = custs();
setv("#lockOnPass", "correct horse");
setv("#lockOnPass2", "correct horse");
click("[data-act='lock-on']");
await waitFor(() => (sealedReg() && allBizSealed()) || ev("DB.lockOn") === false);
ok("Lock: turning it on reports success", ev("DB.lockOn") === true, String(ev("DB.lockOn")));
ok("Lock: the screen says the lock is on", /القفل شغال|lock is on/i.test(D().body.innerText));
ok("Lock: the stored registry is a sealed box, not company names", sealedReg(), "reg=" + String(ev("(function(){try{return (localStorage.getItem('nexora.companies.v1')||'').slice(0,40);}catch(e){return 'err';}})()")));
ok("Lock: every stored company dataset is sealed too", allBizSealed(), bizKeys());
ok("Lock: no record text survives in clear text in the storage", ev("(function(){try{return JSON.stringify(localStorage).indexOf('customers')===-1;}catch(e){return false;}})()") === true);
ok("Lock: the plaintext snapshots are gone", ev("(function(){try{return localStorage.getItem('nexora.snapshots')===null;}catch(e){return false;}})()") === true);
ok("Lock: the app keeps working with the lock on", custs() === lockBefore, custs());

/* a reload: drop the in-memory state and let the store find the sealed box */
/* the fake reload keeps the store on the same storage it is using now: an IndexedDB that
   an earlier hardening step switched off must not come back and hide the sealed copy */
ev("(function(){window.__nxIdbOpen=DB.idbOpen;DB.idbOpen=function(){return Promise.resolve(null);};DB.pass=null;DB.lockOn=false;DB.locked=false;DB.data=null;DB.personal=null;DB.init();return 1;})()");
await waitFor(() => ev("DB.locked") === true);
await wait(600);
ok("Lock: a sealed store comes back locked, lockBefore any write", ev("DB.locked") === true, String(ev("DB.locked")));
await ev("(function(){showLockScreen();return 1;})()");
await wait(300);
ok("Lock: the lock screen asks for the passphrase and shows no records", !!q("#lockPass") && !/customers|العملاء/.test(D().body.innerText));
setv("#lockPass", "wrong horse");
click("[data-act='lock-unlock']");
await waitFor(() => /غلط|wrong/i.test(D().body.innerText), 30000);
ok("Lock: the wrong passphrase is refused and says so", /غلط|wrong/i.test(D().body.innerText) && ev("DB.locked") === true);
ok("Lock: a refused passphrase leaves the sealed data untouched", sealedReg());
setv("#lockPass", "correct horse");
click("[data-act='lock-unlock']");
await waitFor(() => ev("DB.locked") === false && ev("(DB.data&&DB.data.customers||[]).length") > 0);
ok("Lock: the right passphrase opens the same records", ev("DB.locked") === false && custs() === lockBefore, custs());
ok("Lock: the app is back after unlocking", /settings|الإعدادات/.test(String(ev("location.hash"))) || qa(".nav-item").length > 0);

/* and off again: everything is written back in clear text */
await go("#/settings", 1000);
setv("#lockOffPass", "correct horse");
click("[data-act='lock-off']");
await waitFor(() => ev("DB.lockOn") === false && plainReg());
ok("Lock: removing it reports success", ev("DB.lockOn") === false, String(ev("DB.lockOn")));
ok("Lock: the registry is plain again after removal", plainReg());
ok("Lock: the records are still all there after the round trip", custs() === lockBefore, custs());
ev("(function(){if(window.__nxIdbOpen)DB.idbOpen=window.__nxIdbOpen;return 1;})()");
