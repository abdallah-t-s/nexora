section("no raw translation keys on screen");
const klIds = JSON.parse(ev("JSON.stringify(NAV.reduce(function(a,g){return a.concat(g.items.map(function(i){return i.id;}));},[]).concat(['crm/customers','finance/invoices','personal/tasks']))"));
const klOld = ev("APP.lang");
for (const lg of ["ar", "en"]) {
  ev("APP.lang='" + lg + "'");
  const leaks = [];
  for (const r of klIds) {
    await go("#/" + r, 380);
    const bad = JSON.parse(ev("JSON.stringify((function(){var keys=I18N.ar,out=[];var txt=document.getElementById('page').innerText+'\\n'+document.getElementById('page').innerHTML.replace(/<[^>]*>/g,'\\n');txt.split(/[\\n\\t]+/).forEach(function(l){l=l.trim();if(l&&/^[a-z]{1,8}\\.[a-z0-9_.]+$/.test(l)&&keys[l]!==undefined)out.push(l);});return out.slice(0,5);})())"));
    bad.forEach((x) => leaks.push(r + ":" + x));
  }
  ok("Keys: no raw translation key shows on " + klIds.length + " screens in " + lg, leaks.length === 0, leaks.join(" | "));
}
ev("APP.lang='" + klOld + "'");
const klMiss = JSON.parse(ev("JSON.stringify(Object.keys(I18N.ar).filter(function(k){return I18N.en[k]===undefined;}).concat(Object.keys(I18N.en).filter(function(k){return I18N.ar[k]===undefined;})).slice(0,20))"));
ok("Keys: every key exists in both Arabic and English", klMiss.length === 0, klMiss.join(","));
await go("#/dashboard", 300);
