section("AI assistant: summary, instruction, meeting");

/* Modules 5.1 and 5.2 on screen: four tabs on the AI screen, each with a real local
   calculation behind it and no language model. */
const aiTab = (id) => click("[data-act='ai-tab'][data-tab='" + id + "']");
const onAI = () => waitFor(() => !!q("[data-act='ai-tab'][data-tab='summary']"), 20000);

await go("#/ai", 900);
await onAI();
ok("Assistant: the AI screen offers the four tabs", qa("[data-act='ai-tab']").length === 4);
ok("Assistant: the module note names what needs a server", /نموذج لغوي|language model/i.test(D().body.innerText));

/* the ask tab still answers a known question */
await go("#/ai", 400);
aiTab("ask");
await waitFor(() => !!q("#aiq"), 8000);
setv("#aiq", "الإيرادات");
click("[data-act='aiask']");
await waitFor(() => (q("#aiAnswer") ? q("#aiAnswer").textContent.length > 10 : false), 8000);
ok("Assistant: a question is still answered from the local data", q("#aiAnswer").textContent.length > 10, q("#aiAnswer").textContent.slice(0, 60));

/* the ask bar also reaches documents and notes, which the core engine does not carry */
setv("#aiq", "مستندات عن الصيانة");
click("[data-act='aiask']");
await waitFor(() => /مستند|document/i.test(q("#aiAnswer").textContent), 8000);
ok("Assistant: a document question is answered by the document search", /مستند|document/i.test(q("#aiAnswer").textContent), q("#aiAnswer").textContent.slice(0, 60));

/* the summary tab: totals with their sources, then weak points and improvements */
aiTab("summary");
await waitFor(() => !!q("[data-act='ai-sum']"), 8000);
click("[data-act='ai-sum'][data-k='company']");
await waitFor(() => (q("#aiSum") ? /Collected|المحصّل/.test(q("#aiSum").textContent) : false), 8000);
ok("Assistant: the company summary renders with its totals", /Collected|المحصّل/.test(q("#aiSum").textContent));
ok("Assistant: every summary row prints where its number comes from", /paid invoices|open invoices|in total/i.test(q("#aiSum").textContent));
ok("Assistant: the weak points and the improvement steps are under it", /Weak points|نقاط الضعف/.test(q("#aiSum").textContent) && /What to improve|فرص التحسين/.test(q("#aiSum").textContent));
click("[data-act='ai-sum'][data-k='month']");
await waitFor(() => (q("#aiSum") ? /Spending|المصروف/.test(q("#aiSum").textContent) : false), 8000);
ok("Assistant: the month summary compares against the month before", /Spending|المصروف/.test(q("#aiSum").textContent) && /%/.test(q("#aiSum").textContent));

/* an instruction is read first, then written only on the second click */
aiTab("cmd");
await waitFor(() => !!q("#aiCmd"), 8000);
const aiTasks0 = ev("(DB.data.tasks||[]).length");
setv("#aiCmd", "اعمل مهمة مراجعة العقد بكرة");
click("[data-act='ai-cmd']");
await waitFor(() => (q("#aiCmdOut") ? /Create it|أنشئها/.test(q("#aiCmdOut").textContent) : false), 8000);
ok("Assistant: an instruction is shown as the action it would take", /مراجعة العقد/.test(q("#aiCmdOut").textContent));
ok("Assistant: nothing is written before the second click", ev("(DB.data.tasks||[]).length") === aiTasks0);
click("[data-act='ai-cmd-ok']");
await waitFor(() => ev("(DB.data.tasks||[]).length") === aiTasks0 + 1, 8000);
ok("Assistant: the task is created once confirmed", ev("(DB.data.tasks||[]).length") === aiTasks0 + 1);
ok("Assistant: the created task carries the title that was read", ev("(function(){var t=(DB.data.tasks||[])[0];return !!t&&/مراجعة العقد/.test(t.title||'')})()") === true);
ok("Assistant: the assistant action is in the audit trail", ev("(DB.data.audit||[]).some(function(e){return e.act==='assistant.action'})") === true);

/* meeting notes: decisions and action items, with the rule named */
aiTab("meet");
await waitFor(() => !!q("#aiMeet"), 8000);
setv("#aiMeet", "قرار: نبدأ التوريد الشهر الجاي\nأحمد هيعمل مقارنة الأسعار\nالاجتماع 2026-12-10 والميزانية 5000 جنيه");
click("[data-act='ai-meet']");
await waitFor(() => (q("#aiMeetOut") ? /Decisions|قرارات/.test(q("#aiMeetOut").textContent) : false), 8000);
ok("Assistant: a meeting note is split into decisions and actions", /Decisions|قرارات/.test(q("#aiMeetOut").textContent) && /Action items|مهام مطلوبة/.test(q("#aiMeetOut").textContent));
ok("Assistant: the date and the amount are pulled out of the note", /2026-12-10/.test(q("#aiMeetOut").textContent) && /5000/.test(q("#aiMeetOut").textContent));

/* leave the sample data as it was */
ev("(function(){var t=(DB.data.tasks||[])[0];if(t&&/مراجعة العقد/.test(t.title||''))DB.data.tasks.shift();DB.flush();return 1})()");
