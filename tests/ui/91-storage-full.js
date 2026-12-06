section("Hardening: storage full");

/* If the device refuses the write (quota, private mode), the user must hear it
   instead of losing the last change silently. Everything here runs synchronously
   against the localStorage path, so no debounce timer can race the assertions. */
ev("(function(){window.__nxSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('quota')};return 1;})()");
/* a save is a promise now (the store may seal before it writes), so the flags are read
   after it settles rather than in the same tick */
ev("(function(){DB.idb.db=null;DB.storage='localstorage';DB._dirty.business=true;DB._dirty.personal=false;DB.persistNow();return 1;})()");
await waitFor(() => ev("DB.saveFailed") === true, 5000);
const nxToastText = q("#toasts") ? q("#toasts").textContent : "";
ok("Hardening: a refused save says the storage is full", /مليت|full/.test(nxToastText), nxToastText.slice(0, 90));
ok("Hardening: the store records that the last save failed", ev("DB.saveFailed") === true, String(ev("DB.saveFailed")));
ev("(function(){Storage.prototype.setItem=window.__nxSetItem;DB._dirty.business=true;DB.persistNow();return 1;})()");
await waitFor(() => ev("DB.saveFailed") === false, 5000);
ok("Hardening: a later successful save clears the failed flag", ev("DB.saveFailed") === false, String(ev("DB.saveFailed")));
