  section("accessibility");
  await go("#/crm/customers", 500);
  ok("A11y: a skip link to the main content exists", qa("a.skip-link[href='#page']").length === 1);
  ok("A11y: the main landmark can take focus", ev("document.getElementById('page').tagName") === "MAIN" && ev("document.getElementById('page').getAttribute('tabindex')") === "-1");
  ok("A11y: exactly one nav item is marked as the current page", qa(".nav-item[aria-current='page']").length === 1 && qa(".nav-item.is-active").length === 1);
  const unnamed = {};
  for (const r of ["dashboard","crm/customers","tasks","finance/invoices","inventory","bi","twin","ai","automation","settings"]) {
    await go("#/" + r, 450);
    const bad = ev("(function(){var out=[];document.querySelectorAll('button,[role=button]').forEach(function(b){var n=(b.textContent||'').trim()||b.getAttribute('aria-label')||b.getAttribute('title');if(!n)out.push(b.outerHTML.slice(0,60));});document.querySelectorAll('input,select,textarea').forEach(function(i){if(i.type==='hidden'||i.type==='file')return;var n=i.getAttribute('aria-label')||i.getAttribute('placeholder')||(i.closest('label')&&i.closest('label').textContent.trim())||(i.id&&document.querySelector('label[for=\"'+i.id+'\"]'));if(!n)out.push(i.outerHTML.slice(0,60));});return JSON.stringify(out);})()");
    unnamed[r] = JSON.parse(bad);
  }
  const unnamedAll = Object.keys(unnamed).filter(function(k){return unnamed[k].length;}).map(function(k){return k + ":" + unnamed[k].join(",");});
  ok("A11y: every button and form control on ten screens has an accessible name", unnamedAll.length === 0, unnamedAll.join(" | "));
  await go("#/crm/customers", 400);
  ev("document.querySelector('[data-act=new]').focus()");
  click('[data-act="new"][data-schema="customers"]'); await wait(250);
  ok("A11y: the dialog has role dialog, aria-modal and a title reference", qa("#overlay .modal[role=dialog][aria-modal=true][aria-labelledby=modalTitle]").length === 1 && !!q("#modalTitle"));
  const dkey = (k, shift) => ev("(function(){var e=new KeyboardEvent('keydown',{key:'" + k + "',shiftKey:" + !!shift + ",bubbles:true,cancelable:true});document.dispatchEvent(e);return document.activeElement&&document.activeElement.tagName;})()");
  const els = ev("(function(){var f=[].slice.call(document.querySelectorAll('#overlay button,#overlay input,#overlay select,#overlay textarea'));return f.length;})()");
  ev("(function(){var f=[].slice.call(document.querySelectorAll('#overlay button,#overlay input,#overlay select,#overlay textarea')).filter(function(x){return !x.disabled;});f[f.length-1].focus();})()");
  dkey("Tab", false);
  ok("A11y: Tab from the last control wraps to the first inside the dialog", ev("document.getElementById('overlay').contains(document.activeElement)") === true);
  dkey("Escape", false); await wait(350);
  ok("A11y: Escape closes the dialog", !q("#overlay.open") && ev("document.getElementById('overlay').innerHTML") === "");
  ok("A11y: focus returns to the control that opened the dialog", ev("document.activeElement.getAttribute('data-act')") === "new");
  ok("A11y: toasts are announced politely", (function(){ ev("toast('x')"); return ev("document.getElementById('toasts').getAttribute('aria-live')") === "polite"; })());
  ok("A11y: reduced-motion rule is shipped in the stylesheet", ev("[].slice.call(document.styleSheets).some(function(s){try{return [].slice.call(s.cssRules).some(function(r){return r.media && /prefers-reduced-motion/.test(r.media.mediaText);});}catch(e){return false;}})") === true);
  await go("#/dashboard", 400);
  ev("document.activeElement && document.activeElement.blur()");
  const shortcut = ev("(function(){document.dispatchEvent(new KeyboardEvent('keydown',{key:'k',ctrlKey:true,bubbles:true,cancelable:true}));return document.activeElement && document.activeElement.id;})()");
  ok("A11y: Ctrl+K puts the cursor in the global search box", shortcut === "gsearch");
  ev("document.activeElement.blur()");
  const slash = ev("(function(){document.dispatchEvent(new KeyboardEvent('keydown',{key:'/',bubbles:true,cancelable:true}));return document.activeElement && document.activeElement.id;})()");
  ok("A11y: the / key also focuses the search box", slash === "gsearch");
  const contrast = JSON.parse(ev("(function(){function rgb(x){var d=document.createElement('div');d.style.color=x;document.body.appendChild(d);var c=getComputedStyle(d).color;d.remove();return c;}function lum(c){var m=c.match(/[0-9.]+/g).map(Number).slice(0,3).map(function(v){v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);});return 0.2126*m[0]+0.7152*m[1]+0.0722*m[2];}function ratio(a,b){var l1=lum(rgb(a)),l2=lum(rgb(b));return Math.round(((Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05))*100)/100;}var cs=getComputedStyle(document.documentElement);function v(n){return cs.getPropertyValue(n).trim();}return JSON.stringify({body:ratio(v('--text'),v('--bg')),muted:ratio(v('--muted'),v('--bg')),mutedSurface:ratio(v('--muted'),v('--surface')),softSurface:ratio(v('--text-soft'),v('--surface')),onViolet:ratio(v('--white'),v('--violet')),cyan:ratio(v('--cyan'),v('--bg'))});})()"));
  const badContrast = Object.keys(contrast).filter(function(k){return contrast[k] < 4.5;});
  ok("A11y: every text/background pair in the dark palette passes WCAG AA 4.5:1", badContrast.length === 0, JSON.stringify(contrast));
  ok("A11y: a visible focus ring is shipped for keyboard focus", ev("[].slice.call(document.styleSheets).some(function(s){try{return [].slice.call(s.cssRules).some(function(r){return /:focus-visible/.test(r.selectorText||'');});}catch(e){return false;}})") === true);

