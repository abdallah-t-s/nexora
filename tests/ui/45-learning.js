section("Learning & knowledge (8.7)");

ev("(function(){var p=DB.personal;p.studyPlans=[];p.lnotes=[];p.resources=[];p.skills=[];DB.flushPersonal();return 1;})()");
await go("#/learning", 1800);
ok("Learn: the screen loads its own bundle", ev("typeof viewLearning") === "function", String(ev("typeof viewLearning")));
ok("Learn: the nav lists learning in the personal space", qa("a[href='#/learning']").length >= 1);
ok("Learn: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent), q(".modnote-complete") ? q(".modnote-complete").textContent.slice(0, 40) : "none");
ok("Learn: an empty space says so instead of showing numbers", /مفيش خطط|No study plans/.test((q("#page") || D().body).innerText));
ok("Learn: the screen states that courses from outside platforms need a server", /سيرفر|server/i.test(D().body.innerText));

click("[data-act='new'][data-schema='studyPlans']");
await wait(400);
setv("#overlay [name='title']", "أساسيات تحليل البيانات");
setv("#overlay [name='subject']", "بيانات");
setv("#overlay [name='targetDate']", "2026-12-20");
setv("#overlay [name='topicsText']", "مقدمة: 4\nتنظيف البيانات: 6\nلوحات: 8");
click("#overlay [data-submit='1']");
await wait(700);
ok("Learn: saving a study plan stores its topics", ev("(DB.personal.studyPlans||[]).length") === 1 && /لوحات/.test(ev("(DB.personal.studyPlans[0]||{}).topicsText") || ""), String(ev("(DB.personal.studyPlans||[]).length")));
ok("Learn: the plan shows its topics and the hours", /مقدمة/.test((q("#page") || D().body).innerText) && /18/.test((q("#page") || D().body).innerText));

click("[data-act='lr-topic'][data-i='0']");
await wait(600);
ok("Learn: ticking a topic stores it on the plan", ev("(DB.personal.studyPlans[0].topics||[])[0].done") === true, JSON.stringify(ev("(DB.personal.studyPlans[0].topics||[])[0]")));
ok("Learn: the plan progress follows the ticked topics", ev("LEARNX.planProgress(DB.personal.studyPlans[0]).pct") === 1 / 3, String(ev("LEARNX.planProgress(DB.personal.studyPlans[0]).pct")));

click("[data-act='new'][data-schema='skills']");
await wait(400);
setv("#overlay [name='name']", "SQL");
setv("#overlay [name='level']", "3");
setv("#overlay [name='target']", "4");
click("#overlay [data-submit='1']");
await wait(700);
ok("Learn: saving a skill stores its level and target", ev("(DB.personal.skills||[]).length") === 1 && ev("DB.personal.skills[0].target") === 4);
ok("Learn: the skill progress is computed against the target", ev("LEARNX.skillProgress(DB.personal.skills[0]).pct") === 0.75 && /75%/.test((q("#page") || D().body).innerText));

click("[data-act='new'][data-schema='lnotes']");
await wait(400);
setv("#overlay [name='title']", "تنظيف البيانات خطوة بخطوة");
setv("#overlay [name='topic']", "تنظيف البيانات");
setv("#overlay [name='body']", "القيم الناقصة تتعامل بالوسيط قبل الحذف.");
click("#overlay [data-submit='1']");
await wait(700);
ok("Learn: saving a learning note stores its topic", ev("(DB.personal.lnotes||[]).length") === 1 && ev("DB.personal.lnotes[0].topic") === "تنظيف البيانات");
ok("Learn: the knowledge topics count the notes by topic", /تنظيف البيانات \(1\)/.test((q("#page") || D().body).innerText), (q("#page") || D().body).innerText.slice(0, 120));

click("[data-act='new'][data-schema='resources']");
await wait(400);
setv("#overlay [name='title']", "كتاب تحليل البيانات");
setv("#overlay [name='type']", "book");
setv("#overlay [name='url']", "https://example.com/book");
click("#overlay [data-submit='1']");
await wait(700);
ok("Learn: saving a resource stores its type and link", ev("(DB.personal.resources||[]).length") === 1 && ev("DB.personal.resources[0].type") === "book");
ok("Learn: a plan with no resource linked is named as a finding", /مصدر مربوط|resource linked/.test((q("#page") || D().body).innerText), (q("#page") || D().body).innerText.slice(-160));

setv("#lrQ", "تنظيف");
await wait(500);
ok("Learn: the note search narrows the list", qa("#page .card-title").length >= 1 && ev("UI.lrQ") === "تنظيف");
setv("#lrQ", "");
await wait(400);

ev("(function(){var p=DB.personal;p.studyPlans=[];p.lnotes=[];p.resources=[];p.skills=[];DB.flushPersonal();return 1;})()");

section("Learning: spaced repetition (8.7)");
ev("(function(){var P=DB.personal;P.studyPlans=[{id:'pl-x',title:'خطة تجريبية',subject:'حساب',targetDate:'2027-06-01',topics:[{name:'موضوع أ',hours:2,done:false},{name:'موضوع ب',hours:1,done:false}]}];DB.flushPersonal();return 1;})()");
await go("#/learning", 1500);
ok("Learning: the review card is on the screen", /المراجعة المتباعدة|Spaced repetition/.test((q("#page") || D().body).innerText));
ok("Learning: every topic has a start-review button", qa("[data-act='lr-seed']").length >= 1, qa("[data-act='lr-seed']").length);
click("[data-act='lr-seed']");
await wait(700);
ok("Learning: starting a review puts the topic in the due list", ev("LEARNX.reviewDue(DB.personal.studyPlans||[], todayISO()).length") >= 1, String(ev("LEARNX.reviewDue(DB.personal.studyPlans||[], todayISO()).length")));
ok("Learning: the due row offers the four grades", qa("[data-act='lr-grade']").length >= 4, qa("[data-act='lr-grade']").length);
const lrDueBefore = ev("LEARNX.reviewDue(DB.personal.studyPlans||[], todayISO()).length");
click("[data-act='lr-grade'][data-g='4']");
await wait(700);
ok("Learning: grading records a next review date on the topic", ev("(function(){var P=DB.personal;var d='';(P.studyPlans||[]).forEach(function(p){(p.topics||[]).forEach(function(t){if(t.review&&t.review.interval===1) d=t.review.due;});});return d;})()") !== "");
ok("Learning: a graded topic leaves the due list", ev("LEARNX.reviewDue(DB.personal.studyPlans||[], todayISO()).length") < lrDueBefore, String(ev("LEARNX.reviewDue(DB.personal.studyPlans||[], todayISO()).length")) + " vs " + String(lrDueBefore));
ok("Learning: the module note says it is complete", !!q(".modnote-complete") && /Complete|مكتمل/.test(q(".modnote-complete").textContent));
ev("(function(){DB.personal.studyPlans=[];DB.flushPersonal();return 1;})()");
