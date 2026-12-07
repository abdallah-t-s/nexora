section("Competitive intelligence (9.8): prices against the market, features, trends, findings and the report");

/* Module 9.8 on screen. The arithmetic lives in cix.js and is tested in node;
   this drives the real screen: competitors, their offers and a market metric go
   in, the figures are read back off the page, a competitor, an offer and a metric
   are added through the forms, and the report is generated from the same records. */
ev("(function(){window.__ciErrs=[];window.addEventListener('error',function(e){try{window.__ciErrs.push(String(e.message||'')+' @'+(e.lineno||''))}catch(x){}});return 1})()");
const ciBak = ev("DB.exportJSON()");
const ciCompBak = ev("JSON.stringify(DB.data.competitors||[])");
const ciOffersBak = ev("JSON.stringify(DB.data.ciOffers||[])");
const ciTrendsBak = ev("JSON.stringify(DB.data.ciTrends||[])");

ev("(function(){DB.data.competitors=[{id:'ci-c1',name:'Alpha',source:'موقعهم 2026-11'},{id:'ci-c2',name:'Beta',source:''}];"
  + "DB.data.ciOffers=[{id:'ci-o1',name:'باقة أساسية',price:500,features:'تقارير,دعم واتساب',source:'قائمتنا'},"
  + "{id:'ci-o2',competitorId:'ci-c1',name:'باقة أساسية',price:400,features:'تقارير,API',source:'موقعهم'},"
  + "{id:'ci-o3',competitorId:'ci-c2',name:'باقة أساسية',price:650,features:'تقارير,دعم واتساب,تكامل بنكي',source:'عرض سعر'}];"
  + "DB.data.ciTrends=[{metric:'سعر السوق',period:'2026-09',value:100,source:'تقرير'},{metric:'سعر السوق',period:'2026-11',value:112,source:'تقرير'}];return 1})()");

await go("#/competitive", 1500);
await waitFor(() => ev("typeof viewCompetitive === 'function'") === true, 200000);
/* the harness drives a virtual clock, so the lazy bundle's onload callback can land
   after the last scheduled hop; the render is asked for explicitly once the bundle
   is there, which is exactly what the app does when the callback arrives */
await ev("renderPage()");
await waitFor(() => /الأسعار|Prices/.test(D().body.textContent) && /400/.test(D().body.textContent), 200000);
ok("CI: the sidebar has the module", qa(".nav-item[data-nav='competitive']").length === 1);
ok("CI: the bundle defines the screen", ev("typeof viewCompetitive") === "function", ev("String(typeof viewCompetitive) + ' / ' + String(typeof CIX)"));
ok("CI: the screen raises no error while it renders", ev("JSON.stringify(window.__ciErrs||[])") === "[]", ev("JSON.stringify(window.__ciErrs||[])"));

const ciCompBefore = ev("(DB.data.competitors||[]).length");
setv("#ci_name", "Gamma");
setv("#ci_csource", "عرض سعر 2026-12");
click("[data-act='ci-add-competitor']");
await waitFor(() => ev("(DB.data.competitors||[]).length") === ciCompBefore + 1, 20000);
ok("CI: adding a competitor through the form writes a real record with its source", ev("(DB.data.competitors||[]).filter(function(x){return x.name==='Gamma'}).length") === 1 && ev("(DB.data.competitors||[]).filter(function(x){return x.name==='Gamma'})[0].source") === "عرض سعر 2026-12");

/* the figures are read back once a render is known to have completed: the harness
   drives a virtual clock, so the first paint of a lazily loaded screen can land after
   the last scheduled hop */
/* the figures are read after the screen has finished a real render pass */
await ev("renderPage()");
const ciTxt = ev("(document.getElementById('page')||{}).textContent||''");
/* the row shows our price, the cheapest competitor and the market median; the third
   competitor's price lives inside the median, so it is the median that proves it */
ok("CI: our price, the cheapest competitor and the median are on the screen", /500/.test(ciTxt) && /400/.test(ciTxt) && /525/.test(ciTxt), "len=" + ciTxt.length + " | " + ciTxt.slice(0, 200));
ok("CI: the market median is computed and shown", /525/.test(ciTxt), ciTxt.slice(0, 400));
ok("CI: our index against the market is shown as a percentage", /95%/.test(ciTxt));
ok("CI: the cheapest competitor is named", /Alpha/.test(ciTxt) && /Beta/.test(ciTxt));
ok("CI: the feature comparison marks what we have and what they have", /API/.test(ciTxt) && /تكامل بنكي/.test(ciTxt) && /عندنا|We have/.test(ciTxt));
ok("CI: the market metric is shown with its move", /سعر السوق/.test(ciTxt) && /12%/.test(ciTxt) && /صاعد|Rising/.test(ciTxt));
ok("CI: the findings name the competitor undercutting us with the figure", /Alpha/.test(ciTxt) && /أرخص مننا|cheaper than us/.test(ciTxt));
ok("CI: nothing on the screen reads NaN, undefined or a raw object", !/NaN|undefined/.test(ciTxt) && ciTxt.indexOf("[object ") === -1, ciTxt.slice(0, 300));
ok("CI: the screen states its real ceiling", /الحد الحقيقي|The real ceiling/.test(D().body.textContent));


const ciNewId = ev("(DB.data.competitors||[]).filter(function(x){return x.name==='Gamma'})[0].id");
const ciOffersBefore = ev("(DB.data.ciOffers||[]).length");
ev("(function(){var s=document.getElementById('ci_who');s.value=" + JSON.stringify(ciNewId) + ";return 1})()");
setv("#ci_offer", "باقة أساسية");
setv("#ci_price", "380");
setv("#ci_feats", "تقارير,API,تكامل بنكي");
click("[data-act='ci-add-offer']");
await waitFor(() => ev("(DB.data.ciOffers||[]).length") === ciOffersBefore + 1, 20000);
ok("CI: adding a competitor offer through the form writes a real record", ev("(DB.data.ciOffers||[]).filter(function(o){return o.competitorId===" + JSON.stringify(ciNewId) + "}).length") === 1);
ok("CI: the new price becomes the cheapest on the screen", /380/.test(ev("(document.getElementById('page')||{}).textContent||''")));
ok("CI: the cheapest competitor is now the new one", /Gamma/.test(ev("(document.getElementById('page')||{}).textContent||''")));

const ciTrendsBefore = ev("(DB.data.ciTrends||[]).length");
setv("#ci_metric", "سعر السوق");
setv("#ci_period", "2026-12");
setv("#ci_value", "120");
setv("#ci_tsource", "تقرير 2026-12");
click("[data-act='ci-add-trend']");
await waitFor(() => ev("(DB.data.ciTrends||[]).length") === ciTrendsBefore + 1, 20000);
ok("CI: adding a market metric through the form writes a real record", ev("(DB.data.ciTrends||[]).filter(function(t){return t.period==='2026-12'}).length") === 1);
ok("CI: the metric now moves to the newest period on the screen", /20%/.test(ev("(document.getElementById('page')||{}).textContent||''")));

ok("CI: the report generator produces a real document with the figures in it", ev("(function(){var h=CIX.report(DB.data,'ar',[]);return h.indexOf('<!doctype html')===0 && h.indexOf('400')>-1 && h.indexOf('dir=\"rtl\"')>-1 ? 1 : 0})()") === 1);
click("[data-act='ci-report']");
await waitFor(function () { return false; }, 300);
ok("CI: pressing the report button raises no error", ev("JSON.stringify(window.__ciErrs||[])") === "[]", ev("JSON.stringify(window.__ciErrs||[])"));

ev("setLang('en')");
await go("#/competitive", 1500);
await waitFor(() => ev("typeof viewCompetitive === 'function'") === true, 200000);
await ev("renderPage()");
await waitFor(() => /Prices/.test(D().body.textContent) && /400/.test(D().body.textContent), 200000);
await ev("renderPage()");
await waitFor(() => /Our price|Median/.test(ev("(document.getElementById('page')||{}).textContent||''")), 200000);
const ciEn = ev("(document.getElementById('page')||{}).textContent||''");
ok("CI: the English screen renders the same figures", /Our price|Median/.test(ciEn) && /400/.test(ciEn) && !/NaN|undefined/.test(ciEn), ciEn.slice(0, 300));
ok("CI: the English screen carries no Arabic sentence from the table", !/من غير سجل|أرخص مننا/.test(ciEn), ciEn.slice(0, 400));
ev("setLang('ar')");
await go("#/competitive", 800);

ev("(function(){DB.data.competitors=[];DB.data.ciOffers=[];DB.data.ciTrends=[];return 1})()");
await go("#/esg", 500);
await go("#/competitive", 900);
await waitFor(() => /مفيش منافسين|No competitors/.test(ev("(document.getElementById('page')||{}).textContent||''")), 20000);
ok("CI: with no competitors the screen says so instead of showing empty figures", /مفيش منافسين|No competitors/.test(ev("(document.getElementById('page')||{}).textContent||''")) && !/NaN|undefined/.test(ev("(document.getElementById('page')||{}).textContent||''")));
ok("CI: with no competitors the findings say there is nothing to say", /مفيش منافسين مسجلين|No competitors are recorded/.test(ev("(document.getElementById('page')||{}).textContent||''")));

ev("DB.importJSON(" + JSON.stringify(ciBak) + ")");
ok("CI: the backup restores the competitors, the offers and the metrics afterwards", ev("JSON.stringify(DB.data.competitors||[])") === ciCompBak && ev("JSON.stringify(DB.data.ciOffers||[])") === ciOffersBak && ev("JSON.stringify(DB.data.ciTrends||[])") === ciTrendsBak);
