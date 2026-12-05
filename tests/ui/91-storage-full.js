section("Hardening: storage full");

/* If the device refuses the write (quota, private mode), the user must hear it
   instead of losing the last change silently. Everything here runs synchronously
   against the localStorage path, so no debounce timer can race the assertions. */
ev("(function(){window.__nxSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('quota')};return 1;})()");
const nxFailed = ev("(function(){DB.idb.db=null;DB.storage='localstorage';DB._dirty.business=true;DB._dirty.personal=false;DB.persistNow();return DB.saveFailed;})()");
const nxToastText = q("#toasts") ? q("#toasts").textContent : "";
ok("Hardening: a refused save says the storage is full", /مليت|full/.test(nxToastText), nxToastText.slice(0, 90));
ok("Hardening: the store records that the last save failed", nxFailed === true, String(nxFailed));
const nxRecovered = ev("(function(){Storage.prototype.setItem=window.__nxSetItem;DB._dirty.business=true;DB.persistNow();return DB.saveFailed;})()");
ok("Hardening: a later successful save clears the failed flag", nxRecovered === false, String(nxRecovered));
