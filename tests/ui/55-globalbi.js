section("Global business intelligence (9.14): markets, regions, concentration, the opportunity score and the report");

/* Module 9.14 on screen. The arithmetic lives in gbix.js and is tested in node;
   this drives the real screen: markets and their periods go in, the figures are
   read back off the page, a market and a period are added through the forms, and
   the report is generated from the same records. */
ev("(function(){window.__gbiErrs=[];window.addEventListener('error',function(e){try{window.__gbiErrs.push(String(e.message||'')+' @'+(e.lineno||''))}catch(x){}});return 1})()");
const gbiBak = ev("DB.exportJSON()");
const gbiMarketsBak = ev("JSON.stringify(DB.data.markets||[])");
const gbiPeriodsBak = ev("JSON.stringify(DB.data.marketPeriods||[])");

ev("(function(){DB.data.markets=["
  + "{id:'mk_1',name:'مصر',region:'MENA',status:'active'},"
  + "{id:'mk_2',name:'Kenya',region:'Africa',status:'active'},"
  + "{id:'mk_3',name:'UAE',region:'MENA',status:'exploring'}];"
  + "DB.data.marketPeriods=["
  + "{marketId:'mk_1',period:'2026-10',revenue:100000,cost:60000},"
  + "{marketId:'mk_1',period:'2026-11',revenue:120000,cost:70000,pipeline:50000},"
  + "{marketId:'mk_2',period:'2026-11',revenue:30000,cost:40000}];return 1})()");

await go("#/globalbi", 1200);
await waitFor(() => /الأسواق والتوسع الدولي|Markets & global/.test(D().body.innerText), 25000);
ok("GBI: the sidebar has the module", qa(".nav-item[data-nav='globalbi']").length === 1);
ok("GBI: the screen raises no error while it renders", ev("JSON.stringify(window.__gbiErrs||[])") === "[]", ev("JSON.stringify(window.__gbiErrs||[])"));

const gbiTxt = ev("(document.getElementById('page')||{}).innerText||''");
ok("GBI: the newest period of each market is the one on screen", /2026-11/.test(gbiTxt), gbiTxt.slice(0, 200));
ok("GBI: the market revenue is the record's own figure", /120,000/.test(gbiTxt), gbiTxt.slice(0, 300));
ok("GBI: the margin and its percentage are computed from revenue and cost", /50,000/.test(gbiTxt) && /41\.7%/.test(gbiTxt), gbiTxt.slice(0, 400));
ok("GBI: growth is measured against the period before", /20%/.test(gbiTxt));
ok("GBI: the market with no period says it has no record instead of showing zero", /من غير سجل|No record/.test(gbiTxt));
ok("GBI: the region cards carry each region's share of the revenue", /المناطق|Regions/.test(gbiTxt) && /MENA/.test(gbiTxt) && /80%/.test(gbiTxt), gbiTxt.slice(0, 600));
ok("GBI: the opportunity score is on the screen", /درجة الفرصة|Opportunity/.test(gbiTxt));
ok("GBI: the findings name the loss with its market", /Kenya/.test(gbiTxt) && /بيخسر|is losing money/.test(gbiTxt));
ok("GBI: the movement of the markets is drawn", /حركة الأسواق|How the markets moved/.test(gbiTxt));
ok("GBI: nothing on the screen reads NaN, undefined or a raw object", !/NaN|undefined/.test(gbiTxt) && gbiTxt.indexOf("[object ") === -1, gbiTxt.slice(0, 300));
ok("GBI: the screen states its real ceiling", /الحد الحقيقي|The real ceiling/.test(D().body.innerText));

const gbiMarketsBefore = ev("(DB.data.markets||[]).length");
setv("#gbi_name", "السعودية");
setv("#gbi_region", "MENA");
click("[data-act='gbi-add-market']");
await waitFor(() => ev("(DB.data.markets||[]).length") === gbiMarketsBefore + 1, 20000);
ok("GBI: adding a market through the form writes a real record", ev("(DB.data.markets||[]).length") === gbiMarketsBefore + 1);
ok("GBI: the record keeps the name and the region that were typed", ev("(DB.data.markets||[]).filter(function(x){return x.name==='السعودية'}).length") === 1 && ev("(DB.data.markets||[]).filter(function(x){return x.name==='السعودية'})[0].region") === "MENA");

const gbiNewId = ev("(DB.data.markets||[]).filter(function(x){return x.name==='السعودية'})[0].id");
const gbiPeriodsBefore = ev("(DB.data.marketPeriods||[]).length");
ev("(function(){var s=document.getElementById('gbi_market');s.value=" + JSON.stringify(gbiNewId) + ";return 1})()");
setv("#gbi_period", "2026-11");
setv("#gbi_rev", "45000");
setv("#gbi_cost", "25000");
click("[data-act='gbi-add-period']");
await waitFor(() => ev("(DB.data.marketPeriods||[]).length") === gbiPeriodsBefore + 1, 20000);
ok("GBI: adding a period through the form writes a real record with the typed figures", ev("(DB.data.marketPeriods||[]).filter(function(p){return p.marketId===" + JSON.stringify(gbiNewId) + "}).length") === 1 && ev("(DB.data.marketPeriods||[]).filter(function(p){return p.marketId===" + JSON.stringify(gbiNewId) + "})[0].revenue") === 45000);
ok("GBI: the new market is then on the screen with its own figures", /السعودية/.test(ev("(document.getElementById('page')||{}).innerText||''")) && /45,000/.test(ev("(document.getElementById('page')||{}).innerText||''")));

ev("(function(){var s=document.getElementById('gbi_market');s.value=" + JSON.stringify(gbiNewId) + ";return 1})()");
setv("#gbi_period", "2026-11");
setv("#gbi_rev", "50000");
click("[data-act='gbi-add-period']");
await waitFor(() => ev("(DB.data.marketPeriods||[]).filter(function(p){return p.marketId===" + JSON.stringify(gbiNewId) + "})[0].revenue") === 50000, 20000);
ok("GBI: recording the same market and month again updates the record instead of duplicating it", ev("(DB.data.marketPeriods||[]).filter(function(p){return p.marketId===" + JSON.stringify(gbiNewId) + "}).length") === 1 && ev("(DB.data.marketPeriods||[]).filter(function(p){return p.marketId===" + JSON.stringify(gbiNewId) + "})[0].revenue") === 50000);

ok("GBI: the report generator produces a real document with the figures in it", ev("(function(){var h=GBIX.report(DB.data,'ar',[]);return h.indexOf('<!doctype html')===0 && h.indexOf('120,000')>-1 && h.indexOf('dir=\"rtl\"')>-1 ? 1 : 0})()") === 1);
click("[data-act='gbi-report']");
await waitFor(function () { return false; }, 300);
ok("GBI: pressing the report button raises no error", ev("JSON.stringify(window.__gbiErrs||[])") === "[]", ev("JSON.stringify(window.__gbiErrs||[])"));

ev("setLang('en')");
await go("#/globalbi", 1000);
await waitFor(() => /Markets & global/.test(D().body.innerText), 25000);
const gbiEn = ev("(document.getElementById('page')||{}).innerText||''");
ok("GBI: the English screen renders the same figures", /Revenue/.test(gbiEn) && /120,000/.test(gbiEn) && !/NaN|undefined/.test(gbiEn), gbiEn.slice(0, 300));
ok("GBI: the English screen carries no Arabic sentence from the table", !/من غير سجل|بيخسر/.test(gbiEn), gbiEn.slice(0, 400));
ev("setLang('ar')");
await go("#/globalbi", 800);

ev("(function(){DB.data.markets=[];DB.data.marketPeriods=[];return 1})()");
await go("#/esg", 500);
await go("#/globalbi", 900);
await waitFor(() => /مفيش أسواق|No markets yet/.test(ev("(document.getElementById('page')||{}).innerText||''")), 20000);
ok("GBI: with no markets the screen says so instead of showing empty figures", /مفيش أسواق|No markets yet/.test(ev("(document.getElementById('page')||{}).innerText||''")) && !/NaN|undefined/.test(ev("(document.getElementById('page')||{}).innerText||''")));
ok("GBI: with no markets the findings say there is nothing to say", /مفيش أسواق مسجلة|No markets are recorded/.test(ev("(document.getElementById('page')||{}).innerText||''")));

ev("DB.importJSON(" + JSON.stringify(gbiBak) + ")");
ok("GBI: the backup restores the markets and the periods afterwards", ev("JSON.stringify(DB.data.markets||[])") === gbiMarketsBak && ev("JSON.stringify(DB.data.marketPeriods||[])") === gbiPeriodsBak);
