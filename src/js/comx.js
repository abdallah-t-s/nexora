/* ==========================================================================
   NEXORA communication rules (module 4.11). Pure functions over the messages,
   channels and meetings this device holds: mentions, unread counts, attachments,
   search, thread summaries and meeting checks. No DOM, no storage, no network.

   A member here is a label on this device with a role, exactly like the team
   screen: nobody signs in, so a conversation is one device's shared workspace,
   not a messenger between phones. Sending a message to a person who is not on
   this device needs accounts and a server, and the screen says so.
   ========================================================================== */
const COMX = (function () {
  "use strict";

  /* An attachment is carried inside the message as base64 so it really can be
     opened again from this device. The cap keeps one file from filling storage. */
  const MAX_ATTACH = 256 * 1024;
  const TYPES = ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain", "text/csv"];

  function norm(s) { return String(s == null ? "" : s).trim().replace(/\s+/g, " "); }

  /* A member can be mentioned by full name or by the first word of it, in either
     language, and the mention stops at the first character that cannot be part of a
     name so "@ليلى،" still mentions ليلى. */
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

  /* Who a message is addressed to: the mentions plus, on a direct thread, the other side. */
  function recipients(msg, ch, members) {
    const ids = (msg && Array.isArray(msg.mentions) ? msg.mentions.slice() : []);
    if (ch && ch.kind === "direct") (ch.members || []).forEach((id) => { if (id !== (msg && msg.from) && ids.indexOf(id) === -1) ids.push(id); });
    return ids.filter((id) => (members || []).some((m) => m.id === id));
  }

  function directKey(a, b) { return [String(a || ""), String(b || "")].sort().join("|"); }

  /* One direct thread per pair, whichever way round the two are picked. */
  function findDirect(channels, a, b) {
    const key = directKey(a, b);
    return (Array.isArray(channels) ? channels : []).filter((c) => c && c.kind === "direct" && directKey((c.members || [])[0], (c.members || [])[1]) === key)[0] || null;
  }

  /* Unread: messages in a channel the member belongs to, newer than the last time
     they opened it, and not written by them. A direct message counts even with no
     mention, because it is addressed to them by definition. */
  function unread(messages, chId, memberId, reads) {
    const seen = (reads && reads[chId]) || "";
    return (Array.isArray(messages) ? messages : []).filter((m) => m && m.chId === chId && m.from !== memberId && String(m.at || "") > String(seen)).length;
  }

  /* The mention inbox: every message that names the member, newest first, with the
     unread ones counted. */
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

  /* Attachments: a real file, capped, of a type the screen can show again. */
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

  /* A conversation that is tied to work carries the record it is about, so the same
     thread can be opened from the task or the project it belongs to. */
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

  /* A meeting is a real record: a title, a day, attendees, an agenda and notes. It is
     only valid with a title, a readable day and at least one attendee. */
  function meetingProblem(m) {
    const x = m || {};
    if (!norm(x.title)) return "title";
    if (!isFinite(Date.parse(String(x.at || "")))) return "at";
    if (!Array.isArray(x.attendees) || !x.attendees.length) return "attendees";
    return "";
  }

  /* Notes become decisions and actions: a line that starts with a marker the writer
     typed is filed as one, and everything else stays as the note it is. */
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
