/* ---- comx.js ---- */
const COMX = (function () {
  "use strict";

  const MAX_ATTACH = 256 * 1024;
  const TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "text/csv"];

  function norm(s) { return String(s == null ? "" : s).trim().replace(/\s+/g, " "); }

  function parseMentions(text, members) {
    const body = String(text == null ? "" : text);
    const list = Array.isArray(members) ? members.filter((m) => m && m.active !== false) : [];
    const found = [];
    const hits = [];
    list.forEach((m) => {
      const name = norm(m.name);
      if (!name) return;
      const keys = [name, name.split(" ")[0]].filter((k, i, a) => k && a.indexOf(k) === i && k.length > 1);
      const hit = keys.some((k) => body.indexOf("@" + k) > -1);
      if (hit) { found.push(m.id); hits.push(name); }
    });
    return { ids: found, names: hits };
  }

  function recipients(msg, ch, members) {
    const ids = (msg && Array.isArray(msg.mentions) ? msg.mentions.slice() : []);
    if (ch && ch.kind === "direct") (ch.members || []).forEach((id) => { if (id !== (msg && msg.from) && ids.indexOf(id) === -1) ids.push(id); });
    return ids.filter((id) => (members || []).some((m) => m.id === id));
  }

  function directKey(a, b) { return [String(a || ""), String(b || "")].sort().join("|"); }

  function findDirect(channels, a, b) {
    const key = directKey(a, b);
    return (Array.isArray(channels) ? channels : []).filter((c) => c && c.kind === "direct" && directKey((c.members || [])[0], (c.members || [])[1]) === key)[0] || null;
  }

  function unread(messages, chId, memberId, reads) {
    const seen = (reads && reads[chId]) || "";
    return (Array.isArray(messages) ? messages : []).filter((m) => m && m.chId === chId && m.from !== memberId && String(m.at || "") > String(seen)).length;
  }

  function mentionsOf(messages, memberId, reads) {
    const seen = (reads && reads["m:" + memberId]) || "";
    const mine = (Array.isArray(messages) ? messages : []).filter((m) => m && m.from !== memberId && Array.isArray(m.mentions) && m.mentions.indexOf(memberId) > -1);
    const list = mine.slice().sort((a, b) => String(b.at).localeCompare(String(a.at)));
    return { list: list, unread: list.filter((m) => String(m.at || "") > String(seen)).length };
  }

  function totalUnread(channels, messages, memberId, reads) {
    return (Array.isArray(channels) ? channels : []).reduce((n, c) => {
      const inIt = (c.members || []).indexOf(memberId) > -1 || c.kind !== "direct";
      return n + (inIt ? unread(messages, c.id, memberId, reads) : 0);
    }, 0);
  }

  function attachProblem(f) {
    if (!f) return "name";
    const name = norm(f.name);
    if (!name) return "name";
    const size = Number(f.size);
    if (!isFinite(size) || size <= 0) return "size";
    if (size > MAX_ATTACH) return "too-big";
    const type = String(f.type || "");
    if (TYPES.indexOf(type) === -1) return "type";
    return "";
  }

  function attachSize(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return Math.round(n / 102.4) / 10 + " KB";
    return Math.round(n / 104857.6) / 10 + " MB";
  }

  function threadStats(messages, chId) {
    const list = (Array.isArray(messages) ? messages : []).filter((m) => m && m.chId === chId);
    const who = {};
    list.forEach((m) => { who[m.from] = (who[m.from] || 0) + 1; });
    const last = list.slice().sort((a, b) => String(a.at).localeCompare(String(b.at))).pop() || null;
    return { count: list.length, participants: Object.keys(who).length, by: who, lastAt: last ? last.at : "", lastFrom: last ? last.from : "" };
  }

  function anchored(messages, coll, id) {
    return (Array.isArray(messages) ? messages : []).filter((m) => m && m.anchor && m.anchor.coll === coll && m.anchor.id === id)
      .sort((a, b) => String(a.at).localeCompare(String(b.at)));
  }

  function search(messages, q, members) {
    const needle = norm(q).toLowerCase();
    if (!needle) return [];
    const names = {};
    (Array.isArray(members) ? members : []).forEach((m) => { names[m.id] = m.name; });
    return (Array.isArray(messages) ? messages : []).filter((m) => {
      const who = names[m.from] || "";
      return (String(m.text || "") + " " + who + " " + String((m.attach && m.attach.name) || "")).toLowerCase().indexOf(needle) > -1;
    }).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }

  function meetingProblem(m) {
    const x = m || {};
    if (!norm(x.title)) return "title";
    if (!isFinite(Date.parse(String(x.at || "")))) return "at";
    if (!Array.isArray(x.attendees) || !x.attendees.length) return "attendees";
    return "";
  }

  const DECIDE = ["قرار:", "decision:", "-قرار:", "•قرار:"];
  const ACTION = ["مهمة:", "action:", "-مهمة:", "•مهمة:"];
  function splitNotes(text) {
    const lines = String(text == null ? "" : text).split(/\r?\n/);
    const decisions = [], actions = [], rest = [];
    lines.forEach((line) => {
      const l = line.trim();
      if (!l) return;
      const low = l.toLowerCase();
      const isDec = DECIDE.some((k) => low.indexOf(k) === 0);
      const isAct = ACTION.some((k) => low.indexOf(k) === 0);
      if (isDec) decisions.push(l.replace(/^[-•\s]*(قرار|decision)\s*:\s*/i, ""));
      else if (isAct) actions.push(l.replace(/^[-•\s]*(مهمة|action)\s*:\s*/i, ""));
      else rest.push(l);
    });
    return { decisions: decisions, actions: actions, rest: rest };
  }

  function summary(messages, channels) {
    const ms = Array.isArray(messages) ? messages : [];
    const ch = Array.isArray(channels) ? channels : [];
    const withAttach = ms.filter((m) => m && m.attach).length;
    const mentioned = ms.filter((m) => m && Array.isArray(m.mentions) && m.mentions.length).length;
    return { channels: ch.length, messages: ms.length, withAttach: withAttach, mentioned: mentioned };
  }

  return {
    MAX_ATTACH: MAX_ATTACH, TYPES: TYPES, norm: norm, parseMentions: parseMentions, recipients: recipients,
    directKey: directKey, findDirect: findDirect, unread: unread, mentionsOf: mentionsOf, totalUnread: totalUnread,
    attachProblem: attachProblem, attachSize: attachSize, threadStats: threadStats, anchored: anchored,
    search: search, meetingProblem: meetingProblem, splitNotes: splitNotes, summary: summary
  };
})();

if (typeof module !== "undefined" && module.exports) module.exports = COMX;

/* ---- app30.js ---- */
const CX_T = {
  title: ["التواصل والتعاون", "Communication & collaboration"],
  sub: ["قنوات ومحادثات داخلية، وتعليقات مربوطة بسجل معيّن، وإشارات لأعضاء الفريق بصندوق خاص وعدّاد غير مقروء، وملفات جوّه الرسالة، واجتماعات بملاحظات بتتفرّز قرارات ومهام.", "Channels and direct threads, comments tied to a record, mentions of team members with their own inbox and unread count, files carried inside the message, and meetings whose notes split into decisions and actions."],
  me: ["أنا", "I am"], needTeam: ["ضيف أعضاء الفريق الأول من شاشة الفريق، وبعدها القنوات والمحادثات بتشتغل.", "Add team members on the Team screen first; channels and threads start working after that."],
  channels: ["القنوات", "Channels"], newCh: ["قناة جديدة", "New channel"], newDm: ["محادثة مباشرة", "Direct thread"],
  chName: ["اسم القناة", "Channel name"], pickMember: ["اختار عضو", "Pick a member"], create: ["إنشاء", "Create"],
  noCh: ["مفيش قنوات لسه.", "No channels yet."], pickCh: ["اختار قناة من الشمال", "Pick a channel on the left"],
  msgPlaceholder: ["اكتب رسالة… استخدم @ قبل الاسم عشان تشاور على حد", "Write a message… use @ before a name to mention someone"],
  send: ["إرسال", "Send"], attach: ["ملف", "File"], anchorL: ["مربوطة بـ", "Tied to"], noAnchor: ["من غير سجل", "No record"],
  you: ["إنت", "You"], unreadL: ["غير مقروء", "unread"],
  mentionL: ["الإشارات اللي عليك", "Mentions of you"], noMention: ["مفيش إشارات ليك.", "No mentions of you."],
  markRead: ["علّم إنه مقروء", "Mark as read"],
  meetingsL: ["الاجتماعات", "Meetings"], newMeeting: ["اجتماع جديد", "New meeting"],
  mTitle: ["الموضوع", "Subject"], mAt: ["الميعاد", "When"], mWho: ["الحضور", "Attendees"], agendaL: ["جدول الأعمال", "Agenda"],
  notesL: ["الملاحظات", "Notes"], saveNotes: ["احفظ الملاحظات", "Save notes"],
  decisionsL: ["قرارات", "Decisions"], actionsL: ["مهام", "Actions"], fromActions: ["اعمل مهام من دي", "Create tasks from these"],
  noMeetings: ["مفيش اجتماعات لسه.", "No meetings yet."],
  saved: ["اتحفظ", "Saved"], sent: ["اتبعتت", "Sent"], created: ["اتعمل", "Created"], made: ["مهمة اتعملت", "tasks created"],
  r_title: ["الموضوع ناقص", "the subject is missing"], r_at: ["الميعاد مش مقروء", "the time is not readable"], r_attendees: ["اختار حد يحضر", "pick at least one attendee"],
  r_name: ["اسم الملف ناقص", "the file has no name"], r_size: ["الملف فاضي", "the file is empty"], r_tooBig: ["الملف أكبر من ٢٥٦ كيلوبايت", "the file is larger than 256 KB"], r_type: ["نوع الملف مش مدعوم", "that file type is not supported"],
  needName: ["اكتب اسم القناة.", "Type the channel name."],
  cancel: ["إلغاء", "Cancel"], noMsgs: ["مفيش رسائل لسه", "No messages yet"],
  ceiling: ["الحد الحقيقي: القنوات والرسائل والإشارات والملفات والاجتماعات كلهم حقيقيين ومحفوظين على الجهاز ده، والملف بيتفتح تاني من الرسالة. اللي محتاج سيرفر: إن حد تاني على جهاز تاني يستلم رسالة أو إشارة — مفيش حسابات ولا دخول، فالعضو هنا اسم ودور على نفس الجهاز. الاجتماعات بتتسجل هنا ومش بتتبعت لدعوة برّه.", "The real ceiling: channels, messages, mentions, files and meetings are real and stored on this device, and a file opens again from the message. What needs a server: another person on another device receiving a message or a mention - there are no accounts and no sign-in, so a member here is a name and a role on the same device. A meeting is recorded here and does not send an invitation outside."],
  sumCh: ["قناة", "channels"], sumMsg: ["رسالة", "messages"], sumUnread: ["غير مقروء", "unread"], sumFiles: ["ملف", "files"],
  dmWith: ["محادثة مع", "Direct thread with"], anchoredTo: ["مربوطة بـ", "on"], openRec: ["افتح السجل", "Open the record"]
};
if (typeof I18N !== "undefined") {
  const CX_NOTE = {
    ar: "قنوات ومحادثات داخلية على الجهاز ده، وتعليقات مربوطة بمهمة أو مشروع أو عميل أو فاتورة، وإشارات @ بتظهر في صندوق خاص بعدّاد غير مقروء، وملفات جوّه الرسالة بتتفتح تاني، واجتماعات بملاحظات بتتفرّز قرارات ومهام وتتحوّل مهام حقيقية. مفيش حسابات: العضو اسم ودور على نفس الجهاز، والتواصل بين أجهزة مختلفة محتاج سيرفر.",
    en: "Channels and direct threads on this device, comments tied to a task, project, customer or invoice, @mentions that land in their own inbox with an unread count, files carried inside the message that open again, and meetings whose notes split into decisions and actions that become real tasks. No accounts: a member is a name and a role on this device, and reaching another device needs a server."
  };
  Object.keys(CX_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.collab"] = CX_NOTE[lang]; });
}
function cx(k) { const v = CX_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function cxEsc(v) { return esc(String(v === undefined || v === null ? "" : v)); }
function cxList(k) { if (!Array.isArray(DB.data[k])) DB.data[k] = []; return DB.data[k]; }
function cxChannels() { return cxList("channels"); }
function cxMessages() { return cxList("messages"); }
function cxMeetings() { return cxList("meetings"); }
function cxReads() { return cxList("chatReads"); }
function cxTeam() { return (DB.data.members || []).filter(function (m) { return m && m.active !== false; }); }
function cxName(id) { const m = (DB.data.members || []).find(function (x) { return x.id === id; }); return m ? m.name : String(id || "?"); }
function cxMe() {
  const team = cxTeam();
  if (!team.length) return null;
  const found = team.find(function (m) { return m.id === UI.cxMe; });
  return found || team[0];
}
function cxReadMap(memberId) {
  const out = {};
  cxReads().forEach(function (r) { if (r && r.memberId === memberId) out[r.chId] = r.at; });
  return out;
}
function cxMarkRead(chId, memberId) {
  const list = cxReads();
  const now = new Date().toISOString();
  const hit = list.find(function (r) { return r.memberId === memberId && r.chId === chId; });
  if (hit) hit.at = now; else list.push({ memberId: memberId, chId: chId, at: now });
  DB.data.chatReads = list.slice(-200);
  DB.flush();
}
function cxAnchorLabel(a) {
  if (!a) return "";
  return (a.label || a.id) + " · " + a.coll;
}
function cxHref(a) {
  if (!a) return "";
  if (a.coll === "tasks") return "#/tasks";
  if (a.coll === "projects") return "#/projects";
  if (a.coll === "customers") return "#/crm/customer/" + a.id;
  if (a.coll === "invoices") return "#/finance";
  return "#/dashboard";
}
function cxRecords() {
  const out = [];
  ["tasks", "projects", "customers", "invoices"].forEach(function (coll) {
    (DB.data[coll] || []).slice(0, 60).forEach(function (r) {
      out.push({ coll: coll, id: r.id, label: r.title || r.name || r.number || r.id });
    });
  });
  return out;
}

function cxTime(iso) { return '<bdi dir="ltr">' + cxEsc(String(iso || "").replace("T", " ").slice(0, 16)) + "</bdi>"; }

function cxText(m) {
  let body = cxEsc(m.text || "");
  (m.mentions || []).forEach(function (id) {
    const name = cxName(id);
    if (!name) return;
    [name, name.split(" ")[0]].forEach(function (k) {
      if (!k || k.length < 2) return;
      body = body.split("@" + cxEsc(k)).join('<span class="badge b-muted">@' + cxEsc(k) + "</span>");
    });
  });
  return body;
}

function cxAttachChip(m) {
  const a = m.attach;
  if (!a) return "";
  const href = a.data ? "data:" + a.type + ";base64," + a.data : "";
  return '<div style="margin-top:6px"><a class="btn btn-ghost btn-sm" download="' + cxEsc(a.name) + '" href="' + cxEsc(href) + '">' +
    icon("download", 13) + cxEsc(a.name) + ' <span class="muted small">' + cxEsc(COMX.attachSize(a.size)) + "</span></a></div>";
}

function cxMsgRow(m, me) {
  const mine = m.from === (me && me.id);
  return '<div class="row" style="gap:8px;align-items:flex-start;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.05)">' +
    '<div style="flex:1"><div class="small"><b>' + cxEsc(mine ? cx("you") : cxName(m.from)) + '</b> <span class="muted">' + cxTime(m.at) + "</span>" +
    (m.anchor ? ' <span class="badge b-muted">' + cxEsc(cx("anchoredTo")) + " " + cxEsc(m.anchor.label || m.anchor.id) + "</span>" : "") + "</div>" +
    '<div style="margin-top:3px;font-size:13px;line-height:1.6">' + cxText(m) + "</div>" + cxAttachChip(m) + "</div></div>";
}

function cxChannelRow(c, me, reads, unreadN) {
  const stats = COMX.threadStats(cxMessages(), c.id);
  const last = cxMessages().filter(function (m) { return m.chId === c.id; }).slice(-1)[0];
  return '<button class="row-between" data-act="cx-open" data-id="' + cxEsc(c.id) + '" style="width:100%;background:none;border:0;color:inherit;text-align:start;padding:9px 10px;border-radius:10px;cursor:pointer;' +
    (UI.cxCh === c.id ? "background:rgba(124,140,255,.14)" : "") + '">' +
    '<span><span class="small" style="font-weight:600">' + cxEsc(c.kind === "direct" ? cx("dmWith") + " " + cxName((c.members || []).find(function (x) { return x !== (me && me.id); }) || "") : c.name) + "</span>" +
    '<div class="small muted" style="margin-top:2px">' + (last ? cxEsc(String(last.text || "").slice(0, 34)) : cxEsc(cx("noMsgs"))) + "</div></span>" +
    '<span class="badge ' + (unreadN ? "b-warn" : "b-muted") + '">' + (unreadN || stats.count) + "</span></button>";
}

function viewCollab() {
  const team = cxTeam();
  const me = cxMe();
  const head = '<div class="page-head"><div><h1>' + cxEsc(cx("title")) + '</h1><p class="sub">' + cxEsc(cx("sub")) + "</p></div>" +
    '<div class="page-actions">' + (team.length > 1 ? '<label class="small muted" style="margin-inline-end:8px">' + cxEsc(cx("me")) +
      '<select class="input" id="cx_me" style="max-width:170px;margin-inline-start:6px">' + team.map(function (m) {
        return '<option value="' + cxEsc(m.id) + '"' + (me && me.id === m.id ? " selected" : "") + ">" + cxEsc(m.name) + "</option>";
      }).join("") + "</select></label>" : "") +
    '<button class="btn btn-primary" data-act="cx-new-ch">' + icon("plus", 15) + cxEsc(cx("newCh")) + "</button></div></div>";
  if (!team.length) return head + '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + cxEsc(cx("needTeam")) + "</span></div>";

  const reads = cxReadMap(me.id);
  const channels = cxChannels();
  const msgs = cxMessages();
  const sum = COMX.summary(msgs, channels);
  const unreadTotal = COMX.totalUnread(channels, msgs, me.id, reads);
  const mentions = COMX.mentionsOf(msgs, me.id, reads);
  const strip = '<div class="grid g4" style="gap:10px;margin-top:4px">' +
    [["sumCh", sum.channels], ["sumMsg", sum.messages], ["sumUnread", unreadTotal], ["sumFiles", sum.withAttach]].map(function (x) {
      return '<section class="card" style="padding:12px"><div style="display:flex;flex-direction:column;align-items:flex-start;gap:2px"><div class="small muted">' + cxEsc(cx(x[0])) + '</div><div style="font-size:20px;font-weight:600">' + x[1] + "</div></div></section>";
    }).join("") + "</div>";

  const list = channels.length ? channels.map(function (c) { return cxChannelRow(c, me, reads, COMX.unread(msgs, c.id, me.id, reads)); }).join("")
    : '<div class="small muted" style="padding:8px">' + cxEsc(cx("noCh")) + "</div>";
  const ch = channels.find(function (c) { return c.id === UI.cxCh; }) || channels[0] || null;
  const thread = ch ? msgs.filter(function (m) { return m.chId === ch.id; }) : [];
  const recs = cxRecords();
  const threadHead = ch ? '<div class="row-between" style="gap:8px;align-items:center"><b style="font-size:13px">' +
    cxEsc(ch.kind === "direct" ? cx("dmWith") + " " + cxName((ch.members || []).find(function (x) { return x !== me.id; }) || "") : ch.name) + "</b>" +
    '<span class="small muted">' + thread.length + "</span></div>" : "";
  const composer = ch ? '<div style="margin-top:10px"><textarea class="input" id="cx_text" rows="2" aria-label="' + cxEsc(cx("msgPlaceholder")) + '" placeholder="' + cxEsc(cx("msgPlaceholder")) + '"></textarea>' +
    '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center">' +
    '<select class="input" id="cx_anchor" style="max-width:220px"><option value="">' + cxEsc(cx("noAnchor")) + "</option>" +
    recs.map(function (r) { return '<option value="' + cxEsc(r.coll + "|" + r.id) + '">' + cxEsc(r.label) + " · " + cxEsc(r.coll) + "</option>"; }).join("") + "</select>" +
    '<label class="btn btn-ghost btn-sm" for="cx_file" style="cursor:pointer">' + icon("download", 13) + cxEsc(cx("attach")) + "</label>" +
    '<input id="cx_file" type="file" style="display:none" aria-label="' + cxEsc(cx("attach")) + '">' +
    '<button class="btn btn-primary btn-sm" data-act="cx-send">' + cxEsc(cx("send")) + "</button></div></div>" : "";
  const main = '<section class="card" style="padding:14px">' + (ch ? threadHead + '<div style="margin-top:8px;max-height:420px;overflow:auto">' +
    (thread.length ? thread.map(function (m) { return cxMsgRow(m, me); }).join("") : '<div class="small muted">' + cxEsc(cx("noCh")) + "</div>") + "</div>" + composer
    : '<div class="small muted">' + cxEsc(cx("pickCh")) + "</div>") + "</section>";
  const chForm = UI.cxNewCh ? '<div class="row" style="gap:6px;margin-bottom:8px"><input class="input" id="cx_chName" aria-label="' + cxEsc(cx("chName")) + '" placeholder="' + cxEsc(cx("chName")) + '">' +
    '<button class="btn btn-primary btn-sm" data-act="cx-create-ch">' + cxEsc(cx("create")) + '</button><button class="btn btn-ghost btn-sm" data-act="cx-cancel-ch">' + cxEsc(cx("cancel")) + "</button></div>" : "";
  const left = '<section class="card" style="padding:10px">' + chForm + list +
    '<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><select class="input" id="cx_dm" style="max-width:200px"><option value="">' + cxEsc(cx("pickMember")) + "</option>" +
    team.filter(function (m) { return m.id !== me.id; }).map(function (m) { return '<option value="' + cxEsc(m.id) + '">' + cxEsc(m.name) + "</option>"; }).join("") + "</select>" +
    '<button class="btn btn-ghost btn-sm" data-act="cx-new-dm">' + cxEsc(cx("newDm")) + "</button></div></section>";

  const inbox = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="align-items:center"><b style="font-size:13px">' + cxEsc(cx("mentionL")) +
    '</b><span class="badge ' + (mentions.unread ? "b-warn" : "b-muted") + '">' + mentions.unread + "</span></div>" +
    (mentions.list.length ? mentions.list.slice(0, 8).map(function (m) { return cxMsgRow(m, me); }).join("") +
      '<div class="row" style="margin-top:8px"><button class="btn btn-ghost btn-sm" data-act="cx-read-mentions">' + cxEsc(cx("markRead")) + "</button></div>"
      : '<div class="small muted" style="margin-top:6px">' + cxEsc(cx("noMention")) + "</div>") + "</section>";

  const meetingList = cxMeetings().slice().reverse();
  const meetings = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="align-items:center"><b style="font-size:13px">' + cxEsc(cx("meetingsL")) +
    '</b><button class="btn btn-ghost btn-sm" data-act="cx-new-meeting">' + icon("plus", 14) + cxEsc(cx("newMeeting")) + "</button></div>" +
    (UI.cxMeeting ? cxMeetingForm(team) : "") +
    (meetingList.length ? meetingList.slice(0, 6).map(function (mt) { return cxMeetingCard(mt, team); }).join("") : '<div class="small muted" style="margin-top:8px">' + cxEsc(cx("noMeetings")) + "</div>") + "</section>";

  return head + strip + '<div class="grid" style="grid-template-columns:260px 1fr;gap:12px;margin-top:14px;align-items:start">' + left + main + "</div>" + inbox + meetings +
    '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + cxEsc(cx("ceiling")) + "</span></div>";
}

function cxMeetingForm(team) {
  return '<section class="card" style="padding:12px;margin-top:10px"><div class="grid g3" style="gap:10px">' +
    '<label class="small">' + cxEsc(cx("mTitle")) + '<input class="input" id="cxm_title" aria-label="' + cxEsc(cx("mTitle")) + '"></label>' +
    '<label class="small">' + cxEsc(cx("mAt")) + '<input class="input" id="cxm_at" type="datetime-local" aria-label="' + cxEsc(cx("mAt")) + '"></label>' +
    '<label class="small">' + cxEsc(cx("mWho")) + '<span class="row" style="gap:6px;flex-wrap:wrap;margin-top:4px">' + team.map(function (m) {
      return '<label class="small" style="display:flex;gap:4px;align-items:center"><input type="checkbox" class="cxm_who" value="' + cxEsc(m.id) + '">' + cxEsc(m.name) + "</label>";
    }).join("") + "</span></label></div>" +
    '<label class="small" style="display:block;margin-top:8px">' + cxEsc(cx("agendaL")) + '<textarea class="input" id="cxm_agenda" rows="2"></textarea></label>' +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-primary btn-sm" data-act="cx-save-meeting">' + cxEsc(cx("create")) + "</button>" +
    '<button class="btn btn-ghost btn-sm" data-act="cx-cancel-meeting">' + cxEsc(cx("cancel")) + "</button></div></section>";
}

function cxMeetingCard(mt, team) {
  const split = COMX.splitNotes(mt.notes || "");
  const who = (mt.attendees || []).map(cxName).join("، ");
  return '<div style="padding:10px 0;border-top:1px solid rgba(255,255,255,.06)"><div class="row-between" style="gap:8px;align-items:flex-start"><div>' +
    '<b class="small">' + cxEsc(mt.title) + '</b> <span class="muted small">' + cxTime(mt.at) + "</span>" +
    '<div class="small muted">' + cxEsc(who) + (mt.agenda ? " · " + cxEsc(String(mt.agenda).slice(0, 80)) : "") + "</div></div></div>" +
    '<label class="small" style="display:block;margin-top:6px">' + cxEsc(cx("notesL")) + '<textarea class="input" id="cxn_' + cxEsc(mt.id) + '" rows="3">' + cxEsc(mt.notes || "") + "</textarea></label>" +
    ((split.decisions.length || split.actions.length) ? '<div class="small" style="margin-top:6px">' +
      (split.decisions.length ? '<div><b>' + cxEsc(cx("decisionsL")) + ":</b> " + split.decisions.map(cxEsc).join(" · ") + "</div>" : "") +
      (split.actions.length ? '<div><b>' + cxEsc(cx("actionsL")) + ":</b> " + split.actions.map(cxEsc).join(" · ") + "</div>" : "") + "</div>" : "") +
    '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="cx-save-notes" data-id="' + cxEsc(mt.id) + '">' + cxEsc(cx("saveNotes")) + "</button>" +
    (split.actions.length ? '<button class="btn btn-ghost btn-sm" data-act="cx-actions" data-id="' + cxEsc(mt.id) + '">' + cxEsc(cx("fromActions")) + "</button>" : "") + "</div></div>";
}

function cxVal(sel) { const el = document.querySelector(sel); return el ? el.value : ""; }
function cxPush(kind, obj) { const list = cxList(kind); list.push(obj); DB.data[kind] = list; if (typeof DB._ev === "function") DB._ev(kind, obj.id, "created", ""); DB.flush(); return obj; }
function cxNewId(p) { return p + "_" + Date.now().toString(36) + Math.floor(Math.random() * 1000).toString(36); }

function cxSend(chId, fromId, text, anchor, attach) {
  const body = String(text || "").trim();
  if (!body && !attach) return null;
  const found = COMX.parseMentions(body, cxTeam());
  const msg = {
    id: cxNewId("msg"), chId: chId, from: fromId, at: new Date().toISOString(),
    text: body, mentions: found.ids, anchor: anchor || null, attach: attach || null
  };
  cxPush("messages", msg);
  return msg;
}

document.addEventListener("change", function (e) {
  if (!e.target) return;
  if (e.target.id === "cx_me") { UI.cxMe = e.target.value; renderPage(); }
});

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el || String(el.dataset.act).indexOf("cx-") !== 0) return;
  const act = el.dataset.act;
  const me = cxMe();
  e.preventDefault();
  if (act === "cx-open") { UI.cxCh = el.dataset.id; if (me) cxMarkRead(el.dataset.id, me.id); renderPage(); return; }
  if (act === "cx-new-ch") { UI.cxNewCh = !UI.cxNewCh; renderPage(); return; }
  if (act === "cx-cancel-ch") { UI.cxNewCh = false; renderPage(); return; }
  if (act === "cx-create-ch") {
    const name = cxVal("#cx_chName");
    if (!String(name || "").trim()) { toast(cx("needName"), "err"); return; }
    const c = cxPush("channels", { id: cxNewId("ch"), kind: "channel", name: String(name).trim(), members: [], created: new Date().toISOString() });
    UI.cxCh = c.id; UI.cxNewCh = false; toast(cx("created"), "ok"); renderPage(); return;
  }
  if (act === "cx-new-dm") {
    const other = cxVal("#cx_dm");
    if (!other || !me) { toast(cx("pickMember"), "err"); return; }
    let c = COMX.findDirect(cxChannels(), me.id, other);
    if (!c) c = cxPush("channels", { id: cxNewId("dm"), kind: "direct", name: "", members: [me.id, other], created: new Date().toISOString() });
    UI.cxCh = c.id; renderPage(); return;
  }
  if (act === "cx-send") {
    if (!me || !UI.cxCh && !cxChannels()[0]) return;
    const chId = UI.cxCh || cxChannels()[0].id;
    const a = cxVal("#cx_anchor");
    const anchor = a ? { coll: a.split("|")[0], id: a.split("|")[1], label: (cxRecords().find(function (r) { return r.id === a.split("|")[1]; }) || {}).label || a.split("|")[1] } : null;
    const sent = cxSend(chId, me.id, cxVal("#cx_text"), anchor, UI.cxPending || null);
    UI.cxPending = null;
    if (!sent) { toast(cx("needName"), "err"); return; }
    cxMarkRead(chId, me.id);
    toast(cx("sent"), "ok"); renderPage(); return;
  }
  if (act === "cx-read-mentions") { if (me) { cxMarkRead("m:" + me.id, me.id); toast(cx("saved"), "ok"); renderPage(); } return; }
  if (act === "cx-new-meeting") { UI.cxMeeting = true; renderPage(); return; }
  if (act === "cx-cancel-meeting") { UI.cxMeeting = false; renderPage(); return; }
  if (act === "cx-save-meeting") {
    const who = Array.prototype.slice.call(document.querySelectorAll(".cxm_who")).filter(function (x) { return x.checked; }).map(function (x) { return x.value; });
    const m = { id: cxNewId("mt"), title: cxVal("#cxm_title"), at: cxVal("#cxm_at") ? new Date(cxVal("#cxm_at")).toISOString() : "", attendees: who, agenda: cxVal("#cxm_agenda"), notes: "", created: new Date().toISOString() };
    const bad = COMX.meetingProblem(m);
    if (bad) { toast(cx("r_" + bad), "err"); return; }
    cxPush("meetings", m); UI.cxMeeting = false; toast(cx("created"), "ok"); renderPage(); return;
  }
  if (act === "cx-save-notes") {
    const mt = cxMeetings().find(function (x) { return x.id === el.dataset.id; });
    if (!mt) return;
    mt.notes = cxVal("#cxn_" + mt.id);
    DB.flush(); toast(cx("saved"), "ok"); renderPage(); return;
  }
  if (act === "cx-actions") {
    const mt = cxMeetings().find(function (x) { return x.id === el.dataset.id; });
    if (!mt) return;
    const split = COMX.splitNotes(mt.notes || "");
    let made = 0;
    split.actions.forEach(function (a) {
      DB.add("tasks", { title: a, status: "open", due: "", owner: "", note: mt.title });
      made++;
    });
    toast(made + " " + cx("made"), made ? "ok" : "err"); renderPage(); return;
  }
});

function cxPickFile(input) {
  return new Promise(function (resolve) {
    const f = input && input.files && input.files[0];
    if (!f) return resolve(null);
    const bad = COMX.attachProblem(f);
    if (bad) { toast(cx({ name: "r_name", size: "r_size", "too-big": "r_tooBig", type: "r_type" }[bad] || "r_type"), "err"); return resolve(null); }
    const reader = new FileReader();
    reader.onload = function () {
      const data = String(reader.result || "").split(",")[1] || "";
      resolve({ name: f.name, type: f.type, size: f.size, data: data });
    };
    reader.onerror = function () { resolve(null); };
    reader.readAsDataURL(f);
  });
}
document.addEventListener("change", function (e) {
  if (e.target && e.target.id === "cx_file") {
    cxPickFile(e.target).then(function (att) { UI.cxPending = att; if (att) toast(att.name + " · " + COMX.attachSize(att.size), "ok"); });
  }
});
