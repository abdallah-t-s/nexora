section("Project schedule");

/* The schedule tab is a real forward/backward pass over the project's tasks:
   earliest start/finish from the dependencies, slack from the backward pass, and the
   critical path as the tasks with zero slack. These assertions recompute the expected
   numbers from the stored tasks instead of trusting the function's own output. */

const pid = ev("(DB.data.projects[0]||{}).id");
const sc = JSON.parse(ev("JSON.stringify(scheduleProject('" + pid + "'))"));
ok("Schedule: computes for the first project", sc.ok === true, sc.ok ? "" : sc.reason);
ok("Schedule: every task appears once", sc.rows.length === ev("DB.data.tasks.filter(function(t){return t.projectId==='" + pid + "'}).length"), sc.rows.length);

/* expected total: longest chain of days following the dependencies */
const expected = JSON.parse(ev(`(function(){
  var ts=DB.data.tasks.filter(function(t){return t.projectId==='${pid}';});
  var by={}; ts.forEach(function(t){by[t.id]=t;});
  var memo={};
  function fin(id){ if(memo[id]!=null) return memo[id]; var t=by[id]; var d=Number(t.days)>0?Math.round(Number(t.days)):1;
    var deps=(t.deps||[]).filter(function(x){return by[x];});
    memo[id]=(deps.length?Math.max.apply(null,deps.map(fin)):0)+d; return memo[id]; }
  var best=0; ts.forEach(function(t){ best=Math.max(best,fin(t.id)); });
  return JSON.stringify(best);
})()`));
ok("Schedule: project duration equals the longest dependency chain", sc.total === expected, sc.total + " vs " + expected);

const bad = sc.rows.filter((r) => r.es + r.days !== r.ef);
ok("Schedule: every finish equals start plus duration", bad.length === 0, bad.length + " rows off");

const rowsById = {};
sc.rows.forEach((r) => { rowsById[r.id] = r; });
const depsOk = ev(`(function(){
  var ts=DB.data.tasks.filter(function(t){return t.projectId==='${pid}';});
  var ef={}; var rows=${JSON.stringify(sc.rows)}; var by={}; rows.forEach(function(r){by[r.id]=r;});
  var bad=[];
  ts.forEach(function(t){ var d=(t.deps||[]).filter(function(x){return by[x];});
    var want=d.length?Math.max.apply(null,d.map(function(x){return by[x].ef;})):0;
    if(by[t.id] && by[t.id].es!==want) bad.push(t.title); });
  return JSON.stringify(bad);
})()`);
ok("Schedule: each start is the latest finish of its dependencies", JSON.parse(depsOk).length === 0, depsOk);

const crit = sc.rows.filter((r) => r.critical);
ok("Schedule: a critical path exists", crit.length > 0, crit.length + " tasks");
ok("Schedule: critical tasks have zero slack", crit.every((r) => r.slack === 0));
ok("Schedule: every non-critical task has slack above zero", sc.rows.filter((r) => !r.critical).every((r) => r.slack > 0));

/* A known network, so the numbers are checked against arithmetic and not against the
   seed data: A(3) -> B(4) -> C(2) is the critical path at 9 days; D(1) starts after B,
   finishes on day 8, so it carries one day of slack and is not critical. */
const syn = JSON.parse(ev(`(function(){
  var p={id:'tmp-syn',name:'tmp',start:'2026-01-05'};
  var t=[{id:'s-a',title:'A',projectId:'tmp-syn',deps:[],days:3},
         {id:'s-b',title:'B',projectId:'tmp-syn',deps:['s-a'],days:4},
         {id:'s-c',title:'C',projectId:'tmp-syn',deps:['s-b'],days:2},
         {id:'s-d',title:'D',projectId:'tmp-syn',deps:['s-b'],days:1}];
  var n=DB.data.tasks.length, m=DB.data.projects.length;
  t.forEach(function(x){DB.data.tasks.push(x);}); DB.data.projects.push(p);
  var r=scheduleProject('tmp-syn');
  DB.data.tasks.length=n; DB.data.projects.length=m;
  var out={total:r.total,rows:{}};
  (r.rows||[]).forEach(function(x){ out.rows[x.id]={es:x.es,ef:x.ef,slack:x.slack,critical:x.critical,esDate:x.esDate}; });
  return JSON.stringify(out);
})()`));
ok("Schedule: known network runs 9 days", syn.total === 9, syn.total);
ok("Schedule: chain starts at zero and stacks", syn.rows["s-b"].es === 3 && syn.rows["s-c"].es === 7, JSON.stringify(syn.rows["s-b"]) + JSON.stringify(syn.rows["s-c"]));
ok("Schedule: the shorter branch carries one day of slack", syn.rows["s-d"].slack === 1 && syn.rows["s-d"].critical === false, JSON.stringify(syn.rows["s-d"]));
ok("Schedule: the chain is the critical path", syn.rows["s-a"].critical && syn.rows["s-b"].critical && syn.rows["s-c"].critical);
ok("Schedule: dates are real calendar dates from the project start", syn.rows["s-c"].esDate === "2026-01-12", syn.rows["s-c"].esDate);

/* a loop must be reported, not silently scheduled */
const cyc = JSON.parse(ev(`(function(){
  var p={id:'tmp-cyc',name:'tmp',start:todayISO()};
  var a={id:'tmp-a',title:'A',projectId:'tmp-cyc',deps:['tmp-c'],days:2};
  var b={id:'tmp-b',title:'B',projectId:'tmp-cyc',deps:['tmp-a'],days:2};
  var c={id:'tmp-c',title:'C',projectId:'tmp-cyc',deps:['tmp-b'],days:2};
  var before=DB.data.tasks.length, beforeP=DB.data.projects.length;
  DB.data.tasks.push(a,b,c); DB.data.projects.push(p);
  var r=scheduleProject('tmp-cyc');
  DB.data.tasks.length=before; DB.data.projects.length=beforeP;
  return JSON.stringify({ok:r.ok,reason:r.reason,stuck:(r.stuck||[]).length});
})()`));
ok("Schedule: a dependency loop is reported, not scheduled", cyc.ok === false && cyc.reason === "cycle", JSON.stringify(cyc));
ok("Schedule: the loop names the stuck tasks", cyc.stuck === 3, cyc.stuck);

/* the tab itself renders and marks the critical rows */
await go("#/projects/" + pid + "/schedule", 500);
const tabActive = qa(".tab.is-active").map((x) => x.textContent.trim())[0] || "";
ok("Schedule tab: opens from the project", !!q(".tab.is-active"), tabActive);
const rowsRendered = qa(".card .row-between").length;
ok("Schedule tab: renders a row per task", rowsRendered >= sc.rows.length, rowsRendered + " rows");
const critBadges = qa(".badge.b-warn").length;
ok("Schedule tab: marks the critical rows", critBadges === crit.length, critBadges + " badges vs " + crit.length + " critical tasks");
ok("Schedule tab: prints the project duration", q(".card").textContent.indexOf(String(sc.total)) > -1);

await go("#/projects/" + pid, 400);
