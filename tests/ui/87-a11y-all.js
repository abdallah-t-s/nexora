section("accessibility on every screen");
const aaIds = JSON.parse(ev("JSON.stringify(NAV.reduce(function(a,g){return a.concat(g.items.map(function(i){return i.id;}));},[]))"));
const aaBad = [];
for (const r of aaIds) {
  await go("#/" + r, 500);
  const o = JSON.parse(ev("JSON.stringify((function(){var o=[];document.querySelectorAll('#page button,#page [role=button],#page input,#page select,#page textarea').forEach(function(b){if(b.type==='hidden'||b.type==='file')return;var l=b.id&&document.querySelector('label[for=\"'+b.id+'\"]');var n=((b.tagName==='BUTTON'||b.getAttribute('role')==='button')?(b.textContent||'').trim():'')||b.getAttribute('aria-label')||b.getAttribute('title')||b.getAttribute('placeholder')||(l&&l.textContent.trim())||(b.closest('label')&&b.closest('label').textContent.trim());if(!n)o.push(b.outerHTML.slice(0,80));});return o;})())"));
  o.forEach((x) => aaBad.push(r + ":" + x));
}
ok("A11y: every control on all " + aaIds.length + " screens has an accessible name", aaBad.length === 0, aaBad.slice(0, 40).join(" | "));
const aaH1 = [];
for (const r of aaIds) { await go("#/" + r, 350); if (ev("document.querySelectorAll('#page h1').length") !== 1) aaH1.push(r); }
ok("A11y: every screen has exactly one page heading", aaH1.length === 0, aaH1.join(","));
await go("#/dashboard", 300);
