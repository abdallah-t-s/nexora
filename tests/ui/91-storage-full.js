section("Hardening: storage full");

/* If the device refuses the write (quota, private mode), the user must hear it
   instead of losing the last change silently. */
ev("(function(){window.__nxSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(){throw new Error('quota')};return 1;})()");
ev("(function(){DB.idb.db=null;DB.storage='localstorage';DB._dirty.business=true;DB.persistNow();return 1;})()");
await wait(600);
const nxToastText = q("#toasts") ? q("#toasts").textContent : "";
ok("Hardening: a refused save says the storage is full", /مليت|full/.test(nxToastText), nxToastText.slice(0, 90));
ok("Hardening: the store records that the last save failed", ev("DB.saveFailed === true") === true);
ev("(function(){Storage.prototype.setItem=window.__nxSetItem;DB._dirty.business=true;DB.save();return 1;})()");
await wait(700);
ok("Hardening: a later successful save clears the failed flag", ev("DB.saveFailed === false") === true);
