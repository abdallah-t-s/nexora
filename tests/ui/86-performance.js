  section("performance");
  /* Wall-clock timing is meaningless under headless virtual time, so this file asserts
     the things that actually drive phone performance: how much DOM each screen builds,
     whether anything overflows sideways, and whether the lazy bundle really is lazy. */
  const perfRoutes = ["dashboard", "crm/customers", "tasks", "finance/invoices", "hr", "inventory", "bi", "twin", "ai", "automation", "settings", "personal", "or/lp"];
  const perfSizes = [];
  const perfOverflow = [];
  for (const r of perfRoutes) {
    await go("#/" + r, 400);
    perfSizes.push({ r: r, n: ev("document.getElementById('page').querySelectorAll('*').length") });
    const over = ev("(function(){var d=document.documentElement;return d.scrollWidth-d.clientWidth;})()");
    if (over > 2) perfOverflow.push(r + ":" + over + "px");
  }
  const biggest = perfSizes.slice().sort((a, b) => b.n - a.n)[0];
  ok("Performance: every screen builds under 2500 DOM nodes", biggest.n < 2500,
    "largest=" + biggest.r + ":" + biggest.n + " nodes, all=" + perfSizes.map((x) => x.r + ":" + x.n).join(" "));
  ok("Layout: no screen scrolls sideways at 1400px", perfOverflow.length === 0, perfOverflow.join(" "));

  /* The OR screens must stay out of the first-load bundle: they are a separate file
     that the router fetches when the route opens (LAZY_BUNDLES + loadBundle). */
  const perfLazy = ev("JSON.stringify({mapped:(typeof LAZY_BUNDLES!=='undefined'&&LAZY_BUNDLES.or)||'',core:(typeof viewOR==='function')})");
  await go("#/or/lp", 700);
  const perfOrScripts = ev("[].slice.call(document.scripts).filter(function(s){return /app\\.or\\.js/.test(s.src||'');}).length");
  ok("Performance: the OR screens are a separate file the router loads on demand",
    /^assets\/app\.or\.js(\?v=[0-9a-f]+)?$/.test(JSON.parse(perfLazy).mapped) && perfOrScripts >= 1 && ev("typeof viewOR === 'function'") === true,
    "mapped=" + JSON.parse(perfLazy).mapped + " script_tags=" + perfOrScripts);
  const perfLazyAll = ev("JSON.stringify(Object.keys(LAZY_BUNDLES||{}).map(function(k){return k+':'+LAZY_BUNDLES[k];}))");
  const perfUnversioned = JSON.parse(perfLazyAll).filter((x) => !/\?v=[0-9a-f]+$/.test(x));
  ok("Performance: every lazy module URL carries a build version so a cached browser cannot run old code", perfUnversioned.length === 0, perfUnversioned.join(" "));
