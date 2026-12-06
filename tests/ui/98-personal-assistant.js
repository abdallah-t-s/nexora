section("Personal assistant: day plan, priorities, task by instruction");

/* Module 8.8: the personal assistant tab. It reads the personal space only, so the last
   check here is that nothing it does lands in the company audit trail. */
await go("#/personal/assistant", 900);
await waitFor(() => !!q("#pxCmd"), 20000);
ok("Personal assistant: the tab renders with its command bar", !!q("#pxCmd"));
ok("Personal assistant: the day plan and the priorities are on the screen", /Today's plan|خطة النهاردة/.test(D().body.innerText) && /Priorities|الأولويات/.test(D().body.innerText));
ok("Personal assistant: the commitments, the goals pace and the tips are there", /Commitments|الالتزامات/.test(D().body.innerText) && /Goals and the pace|الأهداف والوتيرة/.test(D().body.innerText) && /Time-management|تنظيم الوقت/.test(D().body.innerText));
ok("Personal assistant: the privacy rule is stated on the screen", /personal space only|المساحة الشخصية بس/.test(D().body.innerText));
ok("Personal assistant: the ceiling is stated too", /language model|موديل لغوي/.test(D().body.innerText));

const pxTasks0 = ev("(DB.personal.tasks||[]).length");
const pxAudit0 = ev("(DB.data.audit||[]).length");
setv("#pxCmd", "اعمل مهمة مراجعة خطة الأسبوع بكرة");
click("[data-act='px-add']");
await waitFor(() => (q("#pxPrev") ? /Add it|ضيفها/.test(q("#pxPrev").textContent) : false), 8000);
ok("Personal assistant: the sentence is shown as a task before anything is written", /مراجعة خطة الأسبوع/.test(q("#pxPrev").textContent), q("#pxPrev").textContent.slice(0, 80));
ok("Personal assistant: nothing is written before the second click", ev("(DB.personal.tasks||[]).length") === pxTasks0);
click("[data-act='px-add-ok']");
await waitFor(() => ev("(DB.personal.tasks||[]).length") === pxTasks0 + 1, 8000);
ok("Personal assistant: the personal task is added once confirmed", ev("(DB.personal.tasks||[]).length") === pxTasks0 + 1);
ok("Personal assistant: the task carries the date read out of the sentence", ev("(function(){var t=(DB.personal.tasks||[])[0];return !!t&&!!t.due&&/مراجعة خطة الأسبوع/.test(t.title||'')})()") === true);
ok("Personal assistant: a personal action never lands in the company audit trail", ev("(DB.data.audit||[]).length") === pxAudit0);

/* leave the personal space as it was */
ev("(function(){var t=(DB.personal.tasks||[])[0];if(t&&/مراجعة خطة الأسبوع/.test(t.title||''))DB.personal.tasks.shift();DB.flushPersonal();return 1})()");
