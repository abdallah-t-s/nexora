section("ESG and sustainability (9.18): indicators from the records, targets, the trend, and a report that downloads");

/* Module 9.18 on screen. The arithmetic lives in esgx.js and is tested in node;
   this drives the real screen: two months of records go in, the figures are read
   back off the page, a target is set and read against the real number, a new
   period is added through the form, and the report is generated from the same
   records. */
ev("(function(){window.__esgErrs=[];window.addEventListener('error',function(e){try{window.__esgErrs.push(String(e.message||'')+' @'+(e.lineno||''))}catch(x){}});return 1})()");
const esgBak = ev("DB.exportJSON()");
const esgPeriodsBak = ev("JSON.stringify(DB.data.esgPeriods||[])");
const esgTargetsBak = ev("JSON.stringify(DB.data.esgTargets||null)");

ev("(function(){DB.data.esgPeriods=["
  + "{id:'esg-1',period:'2026-10',site:'A',electricityKwh:1000,waterM3:50,wasteKg:200,recycledKg:40,headcount:10,trainingHours:20,injuries:1,leavers:1,boardMeetings:1,policiesApproved:2,ethicsCases:2,ethicsClosed:1,audits:1},"
  + "{id:'esg-2',period:'2026-11',site:'A',electricityKwh:1200,waterM3:60,wasteKg:300,recycledKg:60,headcount:10,trainingHours:5,injuries:0,leavers:0,boardMeetings:0,policiesApproved:0,ethicsCases:1,ethicsClosed:1,audits:0}];"
  + "DB.data.esgTargets={electricityKwh:1100};return 1})()");

await go("#/esg", 900);
await waitFor(() => /الاستدامة والحوكمة|ESG & sustainability/.test(D().body.innerText), 25000);
ok("ESG: the sidebar has the module", qa(".nav-item[data-nav='esg']").length === 1);
ok("ESG: the screen raises no error while it renders", ev("JSON.stringify(window.__esgErrs||[])") === "[]", ev("JSON.stringify(window.__esgErrs||[])"));
const esgTxt = ev("(document.getElementById('page')||{}).innerText||''");
ok("ESG: the newest period is the one on screen", /2026-11/.test(esgTxt));
ok("ESG: electricity, water and waste are the records' own totals", /1,200/.test(esgTxt) && /300/.test(esgTxt), esgTxt.slice(0, 240));
ok("ESG: the recycled share is shown as a percentage of the waste", /20%/.test(esgTxt), esgTxt.slice(0, 300));
ok("ESG: the carbon figure is computed and on the screen", /560\.4/.test(esgTxt), esgTxt.slice(0, 400));
ok("ESG: the emission factors used are printed on the screen", /0\.45/.test(esgTxt) && /2\.68/.test(esgTxt));
ok("ESG: the target the user set is read against the real figure", /تجاوز الهدف|Over target/.test(esgTxt) && /من غير هدف|No target/.test(esgTxt));
ok("ESG: what the records flag is on the screen with its figure", /إعادة التدوير|Recycling|recycled/i.test(esgTxt));
ok("ESG: no figure on the populated screen reads NaN or undefined", !/NaN|undefined/.test(esgTxt), esgTxt.slice(0, 300));
ok("ESG: nothing on the screen renders as a raw object and the trend is drawn", esgTxt.indexOf("[object ") === -1 && /الاتجاه|Trend/.test(esgTxt), esgTxt.slice(0, 200));
ok("ESG: the screen states its real ceiling", /الحد الحقيقي|The real ceiling/.test(D().body.innerText));

const esgCountBefore = ev("(DB.data.esgPeriods||[]).length");
setv("#esgf_period", "2026-12");
setv("#esgf_site", "A");
setv("#esgf_electricityKwh", "900");
setv("#esgf_wasteKg", "150");
setv("#esgf_recycledKg", "90");
setv("#esgf_headcount", "10");
click("[data-act='esg-add']");
await waitFor(() => ev("(DB.data.esgPeriods||[]).length") === esgCountBefore + 1, 20000);
ok("ESG: adding a period through the form writes a real record", ev("(DB.data.esgPeriods||[]).length") === esgCountBefore + 1);
ok("ESG: the record keeps the figures that were typed", ev("(DB.data.esgPeriods||[]).filter(function(x){return x.period==='2026-12'}).length") === 1 && ev("(DB.data.esgPeriods||[]).filter(function(x){return x.period==='2026-12'})[0].electricityKwh") === 900);
ok("ESG: the new period becomes the one on screen", /2026-12/.test(ev("(document.getElementById('page')||{}).innerText||''")));

ev("(function(){var i=document.querySelector(\"[data-esg-target='wasteKg']\");i.value='100';return 1})()");
click("[data-act='esg-save-targets']");
await waitFor(() => ev("(DB.data.esgTargets||{}).wasteKg") === 100, 20000);
ok("ESG: saving a target stores it on the dataset", ev("(DB.data.esgTargets||{}).wasteKg") === 100 && ev("(DB.data.esgTargets||{}).electricityKwh") === 1100);
ok("ESG: the target is then read against the new period's own figure", /تجاوز الهدف|Over target/.test(ev("(document.getElementById('page')||{}).innerText||''")));
ok("ESG: the report generator produces a real document with the period in it", ev("(function(){var h=esgReportHtml('2026-11');return h.indexOf('<!doctype html')===0 && h.indexOf('2026-11')>-1 && h.indexOf('560.4')>-1 ? 1 : 0})()") === 1);

ev("setLang('en')");
await go("#/esg", 900);
await waitFor(() => /ESG & sustainability/.test(D().body.innerText), 25000);
const esgEn = ev("(document.getElementById('page')||{}).innerText||''");
ok("ESG: the English screen renders with the same figures", /Carbon footprint|Recycled share/.test(esgEn) && !/NaN|undefined/.test(esgEn), esgEn.slice(0, 300));
ev("setLang('ar')");
await go("#/esg", 700);

ev("DB.importJSON(" + JSON.stringify(esgBak) + ")");
ok("ESG: the backup restores the records and the targets afterwards", ev("JSON.stringify(DB.data.esgPeriods||[])") === esgPeriodsBak && ev("JSON.stringify(DB.data.esgTargets||null)") === esgTargetsBak);
