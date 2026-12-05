section("Personal calendar");

ev("Tenancy.setRole('owner'); if (DB.personal) DB.personal.events = [];");
await go("#/pcal", 1500);
ok("PCal: the screen loads its own bundle", ev("typeof viewPcal") === "function", String(ev("typeof viewPcal")));
ok("PCal: the nav lists the personal calendar", qa("a[href='#/pcal']").length >= 1);
ok("PCal: the module note states it is complete", !!q(".modnote") && /Complete|مكتمل/.test(q(".modnote").textContent), q(".modnote") ? q(".modnote").textContent.slice(0, 60) : "none");
const pcalCells = qa("[data-act='pcal-day']").length;
ok("PCal: the month grid is a whole number of weeks", pcalCells === 35 || pcalCells === 42, String(pcalCells));
ok("PCal: the screen states the ceiling in the same place as the rest", /server|سيرفر/.test(D().body.innerText));

/* an event that is refused, then one that is kept */
click("[data-act='pcal-new']"); await wait(300);
ok("PCal: the new event form opens", !!q("#pcal_title") && !!q("#pcal_date"));
setv("#pcal_title", ""); setv("#pcal_date", "2026-03-02"); setv("#pcal_start", "09:00"); setv("#pcal_end", "10:00");
click("[data-act='pcal-save']"); await wait(300);
ok("PCal: an event with no name is refused", ev("DB.personal.events.length") === 0);
setv("#pcal_title", "Standup"); setv("#pcal_start", "11:00"); setv("#pcal_end", "10:00");
click("[data-act='pcal-save']"); await wait(300);
ok("PCal: an event that ends before it starts is refused", ev("DB.personal.events.length") === 0);
setv("#pcal_start", "09:00"); setv("#pcal_end", "10:30"); setv("#pcal_place", "Office");
click("[data-act='pcal-save']"); await wait(400);
ok("PCal: a valid event is stored with its date, times and place", ev("DB.personal.events.length") === 1 && ev("DB.personal.events[0].date") === "2026-03-02" && ev("DB.personal.events[0].start") === "09:00" && ev("DB.personal.events[0].end") === "10:30" && ev("DB.personal.events[0].place") === "Office", ev("JSON.stringify(DB.personal.events)"));
ok("PCal: the calendar jumps to the month and day of the new event", ev("PCAL_UI.month") === "2026-03" && ev("PCAL_UI.day") === "2026-03-02");
ok("PCal: the day agenda shows the event with its times", /Standup/.test(D().body.innerText) && /09:00/.test(D().body.innerText));

/* a clash is shown, not silently allowed */
click("[data-act='pcal-new']"); await wait(250);
setv("#pcal_title", "Overlap"); setv("#pcal_date", "2026-03-02"); setv("#pcal_start", "10:00"); setv("#pcal_end", "11:00");
click("[data-act='pcal-save']"); await wait(400);
ok("PCal: an overlapping event is still saved, so nothing is lost", ev("DB.personal.events.length") === 2);
ok("PCal: the clash is named on the agenda", /Clashes with|تعارض مع/.test(D().body.innerText), D().body.innerText.slice(0, 80));
ok("PCal: the month cell marks the clashing day", qa("[data-act='pcal-day'][data-date='2026-03-02']").length === 1 && /⚠/.test(q("[data-act='pcal-day'][data-date='2026-03-02']").textContent));
ok("PCal: the clash count is on the screen", /Clashes|تعارضات/.test(D().body.innerText));

/* move and delete */
const pcalFirst = String(ev("(DB.personal.events[0]||{}).id||\"\""));
ok("PCal: the first event has an id to work with", pcalFirst.length > 2, pcalFirst);
click("[data-act='pcal-later'][data-id='" + pcalFirst + "']"); await wait(400);
ok("PCal: moving an event a day later changes its date", ev("DB.personal.events.find(function(e){return e.id==='" + pcalFirst + "';}).date") === "2026-03-03");
click("[data-act='pcal-earlier'][data-id='" + pcalFirst + "']"); await wait(400);
ok("PCal: moving it back restores the date", ev("DB.personal.events.find(function(e){return e.id==='" + pcalFirst + "';}).date") === "2026-03-02");
click("[data-act='pcal-del'][data-id='" + pcalFirst + "']"); await wait(250); click("#overlay [data-submit]"); await wait(400);
ok("PCal: delete removes only that event", ev("DB.personal.events.length") === 1 && ev("DB.personal.events[0].title") === "Overlap");

/* the personal store is the one that carries it, and it is in the backup */
ok("PCal: events live in the personal store, not the business store", ev("DB.data.events === undefined || !DB.data.events.length") && ev("DB.personal.events.length") === 1);
ok("PCal: the backup carries the personal events", ev("DB.exportJSON().indexOf('Overlap')") > -1);

/* month navigation and language */
const pcalMonth0 = ev("PCAL_UI.month");
click("[data-act='pcal-next']"); await wait(300);
ok("PCal: the next month button moves the grid", ev("PCAL_UI.month") !== pcalMonth0, ev("PCAL_UI.month"));
click("[data-act='pcal-today']"); await wait(300);
ok("PCal: the today button returns to this month", ev("PCAL_UI.month") === ev("PCAL.isoOf(new Date()).slice(0,7)"));
click('[data-act="lang"]'); await wait(700);
ok("PCal: the screen is translated", /Personal calendar/.test(D().body.innerText));
if (ev("APP.lang") === "en") { click('[data-act="lang"]'); await wait(700); }
ok("PCal: and back to Arabic", /التقويم الشخصي/.test(D().body.innerText));
ev("DB.personal.events = []; DB.flushPersonal();");
