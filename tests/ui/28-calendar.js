section("Calendar appointments");

/* The calendar screen is a lazy bundle. The appointment form is the shared record form
   with one veto: the domain clash check runs on save, so an overlap cannot be stored. */

await go("#/calendar", 1200);
ok("Calendar: the screen loads its own bundle", ev("typeof viewCalendar") === "function", String(ev("typeof viewCalendar")));
ok("Calendar: the month grid is drawn", qa(".cal-cell").length > 20, qa(".cal-cell").length + " cells");
ok("Calendar: a new-appointment button is offered", qa("[data-act='cal-new']").length === 1);

const calDay = ev("(UI.calDay || todayISO())");
const calApt = JSON.parse(ev(`(function(){
  var r = { id: uid("apt"), title: "مراجعة عقد", date: "${calDay}", start: "10:00", end: "11:00", withWho: "العميل", place: "المكتب" };
  DB.add("appointments", r);
  return JSON.stringify(r);
})()`));
await go("#/calendar", 900);
ok("Calendar: a saved appointment appears in its day", qa("[data-cal='appts'] [data-act='cal-del']").length >= 1, qa("[data-cal='appts'] [data-act='cal-del']").length);
ok("Calendar: the appointment shows its time range", q(" [data-cal='appts']").textContent.indexOf("10:00") > -1);

/* the veto: an overlapping appointment must not reach the store */
const veto = ev(`(function(){
  var before = DB.data.appointments.length;
  var okv = SCHEMAS.appointments.onSave({ id: uid("apt"), title: "clash", date: "${calDay}", start: "10:30", end: "11:30" });
  return JSON.stringify({ allowed: okv, before: before, after: DB.data.appointments.length });
})()`);
const vetoObj = JSON.parse(veto);
ok("Calendar: an overlapping appointment is refused by the form", vetoObj.allowed === false, veto);
ok("Calendar: the refused appointment is not stored", vetoObj.before === vetoObj.after, vetoObj.before + " vs " + vetoObj.after);
const allow = ev(`SCHEMAS.appointments.onSave({ id: uid("apt"), title: "ok", date: "${calDay}", start: "11:00", end: "12:00" })`);
ok("Calendar: an appointment that only touches the previous one is allowed", allow === true, String(allow));
const badTime = ev(`SCHEMAS.appointments.onSave({ id: uid("apt"), title: "bad", date: "${calDay}", start: "12:00", end: "11:00" })`);
ok("Calendar: an end before its start is refused", badTime === false);

/* and the real form, driven the way a person drives it */
click("[data-act='cal-new']");
await wait(250);
ok("Calendar: the new-appointment form opens", !!q("[data-submit]"));
if (q("[data-submit]")) {
  setv("input[name='title']", "اجتماع فريق");
  setv("input[name='date']", calDay);
  setv("input[name='start']", "15:00");
  setv("input[name='end']", "16:00");
  const beforeForm = ev("DB.data.appointments.length");
  click("[data-submit]");
  await wait(350);
  ok("Calendar: saving the form stores one appointment", ev("DB.data.appointments.length") === beforeForm + 1, ev("DB.data.appointments.length") + " vs " + beforeForm);
  ok("Calendar: the stored appointment keeps its time", ev("(DB.data.appointments.filter(function(a){return a.title==='اجتماع فريق'})[0]||{}).start") === "15:00");
}

/* deleting it from the screen */
await go("#/calendar", 900);
const delCount = qa("[data-cal='appts'] [data-act='cal-del']").length;
if (delCount) {
  const totalBefore = ev("DB.data.appointments.length");
  click("[data-cal='appts'] [data-act='cal-del']");
  await wait(350);
  ok("Calendar: deleting from the day panel removes one appointment", ev("DB.data.appointments.length") === totalBefore - 1, ev("DB.data.appointments.length") + " vs " + totalBefore);
}

