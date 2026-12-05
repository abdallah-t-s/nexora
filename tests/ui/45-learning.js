section("Learning & knowledge (8.7)");

ev("(function(){var p=DB.personal;p.studyPlans=[];p.lnotes=[];p.resources=[];p.skills=[];DB.flushPersonal();return 1;})()");
await go("#/learning", 1800);
ok("Learn: the screen loads its own bundle", ev("typeof viewLearning") === "function", String(ev("typeof viewLearning")));
ok("Learn: the nav lists learning in the personal space", qa("a[href='#/learning']").length >= 1);
ok("Learn: the module note says it is limited", !!q(".modnote") && /Limited|محدود/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 40) : "none");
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
