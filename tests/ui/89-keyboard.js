section("keyboard access on every screen");
const kbIds = JSON.parse(ev("JSON.stringify(NAV.reduce(function(a,g){return a.concat(g.items.map(function(i){return i.id;}));},[]))"));
const kbBad = [];
for (const r of kbIds) {
  await go("#/" + r, 400);
  const bad = JSON.parse(ev("JSON.stringify((function(){var o=[];document.querySelectorAll('#page [data-act],#page [onclick]').forEach(function(e){var t=e.tagName;if(/^(BUTTON|A|INPUT|SELECT|TEXTAREA|LABEL|SUMMARY)$/.test(t))return;if(e.getAttribute('tabindex')!==null&&e.getAttribute('role'))return;o.push(t+'['+(e.getAttribute('data-act')||'onclick')+']');});return o.slice(0,4);})())"));
  bad.forEach((x) => kbBad.push(r + ":" + x));
}
ok("Keyboard: every clickable element on " + kbIds.length + " screens is a real control or has role and tabindex", kbBad.length === 0, kbBad.slice(0, 30).join(" | "));
const kbOff = [];
for (const r of kbIds) {
  await go("#/" + r, 300);
  const n = ev("(function(){var c=0;document.querySelectorAll('#page button,#page a[href],#page input,#page select,#page textarea').forEach(function(e){if(e.getAttribute('tabindex')==='-1'&&!e.disabled&&e.offsetParent)c++;});return c;})()");
  if (n) kbOff.push(r + ":" + n);
}
ok("Keyboard: no visible control is taken out of the tab order", kbOff.length === 0, kbOff.join(","));
await go("#/dashboard", 300);
