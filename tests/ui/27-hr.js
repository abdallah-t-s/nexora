section("HR attendance and leave");

/* The register and the leave workflow, driven through the real screens. The check-in
   assertions pass an explicit date so the result does not depend on the day the suite
   runs; the screen itself always uses today. */

await go("#/hr/attendance", 1200);
ok("HR: the screen loads its own bundle", ev("typeof viewHR") === "function", String(ev("typeof viewHR")));
ok("HR: the attendance tab shows the three HR tabs", qa(".tabs .tab").length === 3, qa(".tabs .tab").length);
const hrActive = ev("DB.data.employees.filter(function(e){return e.status!=='ended'}).length");
ok("HR: today's register lists every active employee", qa("[data-hr='today'] tbody tr").length === hrActive, qa("[data-hr='today'] tbody tr").length + " vs " + hrActive);
ok("HR: the 30-day summary lists every active employee", qa("[data-hr='sum'] tbody tr").length === hrActive, qa("[data-hr='sum'] tbody tr").length + " vs " + hrActive);

const hrEmp = ev("DB.data.employees[0].id");
/* the demo register may already carry a row for that day (it is seeded up to today),
   so the day is cleared first and the count is taken after the clear */
ev(`(function(){DB.data.attendance=(DB.data.attendance||[]).filter(function(a){return !(a.empId==='${hrEmp}'&&a.date==='2026-12-06')});DB.save();return 1;})()`);
const hrAttBefore = ev("(DB.data.attendance||[]).length");
const hrFirst = JSON.parse(ev(`JSON.stringify(checkIn('${hrEmp}','09:12','2026-12-06'))`));
ok("HR: a check-in on a working day is recorded", hrFirst.ok === true && hrFirst.record.date === "2026-12-06", JSON.stringify(hrFirst).slice(0, 80));
ok("HR: the register grew by exactly one record", ev("(DB.data.attendance||[]).length") === hrAttBefore + 1);
ok("HR: an arrival after the shift start is marked late", hrFirst.ok === true && hrFirst.record.status === "late", hrFirst.ok ? hrFirst.record.status : "");
const hrTwice = JSON.parse(ev(`JSON.stringify(checkIn('${hrEmp}','09:20','2026-12-06'))`));
ok("HR: a second check-in on the same day is refused", hrTwice.ok === false && hrTwice.reason === "already", JSON.stringify(hrTwice));
const hrFri = JSON.parse(ev(`JSON.stringify(checkIn('${hrEmp}','09:00','2026-12-04'))`));
ok("HR: a Friday is refused as a working day", hrFri.ok === false && hrFri.reason === "weekend", JSON.stringify(hrFri));
const hrOut1 = JSON.parse(ev(`JSON.stringify(checkOut('${hrEmp}','17:42','2026-12-06'))`));
ok("HR: the check-out turns the two times into hours", hrOut1.ok === true && Math.abs(hrOut1.hours - 8.5) < 0.001, JSON.stringify(hrOut1));
const hrOut2 = JSON.parse(ev(`JSON.stringify(checkOut('${hrEmp}','18:00','2026-12-06'))`));
ok("HR: a second check-out is refused", hrOut2.ok === false && hrOut2.reason === "already", JSON.stringify(hrOut2));

await go("#/hr/leave");
ok("HR: the leave tab keeps the three HR tabs", qa(".tabs .tab").length === 3);
const hrPend = ev("DB.data.leaves.filter(function(l){return l.status==='pending'}).length");
ok("HR: every pending request offers approve and reject", qa("[data-hr='pending'] [data-act='hr-leave-ok']").length === hrPend && qa("[data-hr='pending'] [data-act='hr-leave-no']").length === hrPend, qa("[data-hr='pending'] [data-act='hr-leave-ok']").length + " vs " + hrPend);
ok("HR: every active employee has a balance row", qa("[data-hr='bal'] tbody tr").length === hrActive, qa("[data-hr='bal'] tbody tr").length + " vs " + hrActive);
ok("HR: the request history lists every request", qa("[data-hr='hist'] tbody tr").length === ev("DB.data.leaves.length"), qa("[data-hr='hist'] tbody tr").length);

const hrLvId = q("[data-hr='pending'] [data-act='hr-leave-ok']").dataset.id;
const hrLv = JSON.parse(ev(`JSON.stringify(DB.data.leaves.filter(function(l){return l.id==='${hrLvId}'})[0])`));
const hrLvEmp = hrLv.empId, hrLvType = hrLv.type;
const hrBalOf = `leaveBalance(DB.data.employees.filter(function(e){return e.id==='${hrLvEmp}'})[0], DB.data.leaves, todayISO())`;
const hrBalBefore = JSON.parse(ev("JSON.stringify(" + hrBalOf + ")"));
const hrDays = ev(`leaveDays(DB.data.leaves.filter(function(l){return l.id==='${hrLvId}'})[0])`);
click("[data-hr='pending'] [data-act='hr-leave-ok']");
await wait(320);
ok("HR: approving from the screen sets the request to approved", ev(`(DB.data.leaves.filter(function(l){return l.id==='${hrLvId}'})[0]||{}).status`) === "approved", ev(`(DB.data.leaves.filter(function(l){return l.id==='${hrLvId}'})[0]||{}).status`));
ok("HR: the decision is stamped with a date", !!ev(`(DB.data.leaves.filter(function(l){return l.id==='${hrLvId}'})[0]||{}).decided`));
ok("HR: the decided request leaves the pending list", qa("[data-hr='pending'] [data-act='hr-leave-ok']").length === hrPend - 1, qa("[data-hr='pending'] [data-act='hr-leave-ok']").length + " vs " + (hrPend - 1));
const hrBalAfter = JSON.parse(ev("JSON.stringify(" + hrBalOf + ")"));
if (hrLvType === "annual") ok("HR: approving annual leave lowers the balance by its working days", Math.abs((hrBalBefore.remaining - hrBalAfter.remaining) - hrDays) < 0.001 || hrBalAfter.remaining === 0, hrBalBefore.remaining + " -> " + hrBalAfter.remaining + " (" + hrDays + " days)");
else ok("HR: approving non-annual leave leaves the annual balance alone", hrBalAfter.remaining === hrBalBefore.remaining, hrBalBefore.remaining + " -> " + hrBalAfter.remaining);
const hrAgain = JSON.parse(ev(`JSON.stringify(decideLeave('${hrLvId}','rejected'))`));
ok("HR: a decided request cannot be decided again", hrAgain.ok === false && hrAgain.reason === "decided", JSON.stringify(hrAgain));

const hrRejId = ev("(DB.data.leaves.filter(function(l){return l.status==='pending'})[0]||{}).id");
if (hrRejId) {
  const hrRejEmp = ev(`(DB.data.leaves.filter(function(l){return l.id==='${hrRejId}'})[0]||{}).empId`);
  const hrRejBal = `leaveBalance(DB.data.employees.filter(function(e){return e.id==='${hrRejEmp}'})[0], DB.data.leaves, todayISO())`;
  const hrRejBefore = JSON.parse(ev("JSON.stringify(" + hrRejBal + ")"));
  click("[data-hr='pending'] [data-act='hr-leave-no']");
  await wait(320);
  ok("HR: rejecting from the screen sets the request to rejected", ev(`(DB.data.leaves.filter(function(l){return l.id==='${hrRejId}'})[0]||{}).status`) === "rejected");
  const hrRejAfter = JSON.parse(ev("JSON.stringify(" + hrRejBal + ")"));
  ok("HR: a rejected request leaves the balance untouched", hrRejAfter.remaining === hrRejBefore.remaining, hrRejBefore.remaining + " -> " + hrRejAfter.remaining);
}

/* the register has to survive the backup, or the record is not really the user's */
const hrAttCount = ev("(DB.data.attendance||[]).length");
const hrLvCount = ev("DB.data.leaves.length");
const hrRound = JSON.parse(ev(`(function(){
  var s = DB.exportJSON();
  DB.data.attendance = []; DB.data.leaves = [];
  DB.importJSON(s);
  return JSON.stringify({ a: (DB.data.attendance||[]).length, l: (DB.data.leaves||[]).length });
})()`));
ok("HR: attendance survives a full backup round trip", hrRound.a === hrAttCount, hrRound.a + " vs " + hrAttCount);
ok("HR: leave requests survive a full backup round trip", hrRound.l === hrLvCount, hrRound.l + " vs " + hrLvCount);
