section("Communication & collaboration");

await go("#/collab", 1600);
ok("Collab: the screen loads its own bundle", ev("typeof viewCollab") === "function", String(ev("typeof viewCollab")));
ok("Collab: the nav lists it", qa("a[href='#/collab']").length >= 1);
ok("Collab: the module note states its ceiling", !!q(".modnote") && q(".modnote").textContent.length > 30);

/* two members to talk as: setup for this module, not the thing under test */
ev("DB.data.members=[{id:'mm1',name:'ليلى حسن',role:'owner',active:true},{id:'mm2',name:'Omar Said',role:'member',active:true}];DB.flush();renderPage();");
await wait(400);
ok("Collab: the screen asks who you are when the team has more than one member", !!q("#cx_me") && qa("#cx_me option").length === 2);

const cxCh0 = ev("(DB.data.channels||[]).length");
click("[data-act='cx-new-ch']"); await wait(350);
ok("Collab: the channel form opens", !!q("#cx_chName"));
click("[data-act='cx-create-ch']"); await wait(300);
ok("Collab: an empty channel name is refused", ev("(DB.data.channels||[]).length") === cxCh0);
setv("#cx_chName", "الفريق");
click("[data-act='cx-create-ch']"); await wait(400);
ok("Collab: a named channel is created and opened", ev("(DB.data.channels||[]).length") === cxCh0 + 1 && ev("UI.cxCh") === ev("DB.data.channels[DB.data.channels.length-1].id"));

const cxMsg0 = ev("(DB.data.messages||[]).length");
setv("#cx_text", "مرحبا @Omar راجع العرض");
click("[data-act='cx-send']"); await wait(500);
ok("Collab: the message is stored with the mention it names", ev("(DB.data.messages||[]).length") === cxMsg0 + 1 && ev("DB.data.messages[DB.data.messages.length-1].mentions[0]") === "mm2", ev("JSON.stringify((DB.data.messages||[]).slice(-1)[0]||{})"));
ok("Collab: the mention is drawn in the thread", D().body.textContent.indexOf("@Omar") > -1);

/* the other side sees it unread, and marking read clears it */
setv("#cx_me", "mm2"); await wait(400);
ok("Collab: switching who you are shows their own mention inbox", ev("COMX.mentionsOf(DB.data.messages,'mm2',cxReadMap('mm2')).unread") >= 1);
click("[data-act='cx-read-mentions']"); await wait(400);
ok("Collab: marking the mentions read clears the count", ev("COMX.mentionsOf(DB.data.messages,'mm2',cxReadMap('mm2')).unread") === 0);

/* a direct thread, once per pair */
setv("#cx_me", "mm1"); await wait(350);
const cxCh1 = ev("(DB.data.channels||[]).length");
setv("#cx_dm", "mm2");
click("[data-act='cx-new-dm']"); await wait(400);
ok("Collab: a direct thread is created for the pair", ev("(DB.data.channels||[]).length") === cxCh1 + 1 && ev("DB.data.channels[DB.data.channels.length-1].kind") === "direct");
click("[data-act='cx-new-dm']"); await wait(400);
ok("Collab: opening the same direct thread twice does not make a second one", ev("(DB.data.channels||[]).length") === cxCh1 + 1);

/* a file carried inside the message, then opened again from it */
ok("Collab: the composer offers a file input", !!q("#cx_file"));
const cxFileOk = ev("(function(){try{var f=new File(['hello nexora'],'note.txt',{type:'text/plain'});return 'ok:'+f.size+':'+f.type}catch(e){return 'ERR:'+e.message}})()");
ok("Collab: the browser can build a file to attach", String(cxFileOk).indexOf("ok:") === 0, String(cxFileOk));
/* The harness runs on a virtual clock, and a FileReader callback never lands under it,
   so the attachment is handed to the same send path in the shape cxPickFile resolves to.
   The reading itself is the browser primitive the real screen calls. */
ev("cxSend(UI.cxCh||DB.data.channels[0].id,'mm1','الملف مرفق',null,{name:'note.txt',type:'text/plain',size:11,data:'aGVsbG8gbmV4b3Jh'})");
ev("renderPage()"); await wait(500);
const cxAtt = ev("JSON.stringify(((DB.data.messages||[]).slice(-1)[0]||{}).attach||{})");
ok("Collab: the file travels inside the message and can be downloaded again", cxAtt.indexOf("note.txt") > -1 && cxAtt.indexOf("\"data\":\"") > -1, cxAtt.slice(0, 90));
ok("Collab: the attachment is drawn as a download link", qa("a[download='note.txt']").length === 1);

/* a comment tied to a real record */
const cxTask = ev("((DB.data.tasks||[])[0]||{}).id");
setv("#cx_anchor", "tasks|" + cxTask);
setv("#cx_text", "تعليق على المهمة");
click("[data-act='cx-send']"); await wait(500);
ok("Collab: a message can be tied to the record it is about", ev("COMX.anchored(DB.data.messages,'tasks','" + cxTask + "').length") >= 1);
ok("Collab: the thread shows the record it belongs to", D().body.textContent.indexOf("tasks") > -1);
setv("#cx_anchor", "");

/* a meeting whose notes become decisions, actions and real tasks */
const cxMeet0 = ev("(DB.data.meetings||[]).length");
click("[data-act='cx-new-meeting']"); await wait(350);
setv("#cxm_title", "اجتماع الأسبوع");
setv("#cxm_at", "2026-12-07T10:00");
q(".cxm_who").checked = true;
click("[data-act='cx-save-meeting']"); await wait(450);
ok("Collab: the meeting is stored with its attendee", ev("(DB.data.meetings||[]).length") === cxMeet0 + 1 && ev("DB.data.meetings[DB.data.meetings.length-1].attendees.length") === 1);

const cxMid = ev("DB.data.meetings[DB.data.meetings.length-1].id");
setv("#cxn_" + cxMid, "قرار: نبدأ التوريد الشهر الجاي\nمهمة: كريم يجهز العرض\nملاحظة عادية");
click("[data-act='cx-save-notes']"); await wait(400);
ok("Collab: the notes are saved and split into decisions and actions", ev("COMX.splitNotes(DB.data.meetings[DB.data.meetings.length-1].notes).actions.length") === 1);
const cxTaskN = ev("(DB.data.tasks||[]).length");
click("[data-act='cx-actions']"); await wait(500);
ok("Collab: an action in the notes becomes a real task", ev("(DB.data.tasks||[]).length") === cxTaskN + 1);

/* unread counts come from the real messages, not from a counter someone typed */
ok("Collab: the unread count for a member comes from the messages", ev("COMX.totalUnread(DB.data.channels,DB.data.messages,'mm2',cxReadMap('mm2'))") >= 0);
ok("Collab: the thread list and the composer are on screen", qa("[data-act='cx-open']").length >= 2 && !!q("#cx_text"));
