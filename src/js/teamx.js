/* ==========================================================================
   NEXORA team and roles logic (own bundle, assets/app.team.js).
   Pure functions over a list of members and the role table. No screen code.
   A member here is a label on this device: a name and a role. It cannot sign in.
   ========================================================================== */
var TEAM_ROLES = ["owner", "admin", "member", "viewer"];
var TEAM_ACTIONS = ["read", "write", "delete", "manage_users", "manage_settings", "export", "import", "reset"];

function teamRoleCan(roles, role, action) {
  var r = roles && roles[role];
  return !!r && r.can.indexOf(action) !== -1;
}
/* roles x actions table: [{role, cells:[{action, yes}]}] */
function teamMatrix(roles) {
  return TEAM_ROLES.filter(function (k) { return roles[k]; }).map(function (k) {
    return { role: k, cells: TEAM_ACTIONS.map(function (a) { return { action: a, yes: teamRoleCan(roles, k, a) }; }) };
  });
}
function teamOwners(list) { return list.filter(function (m) { return m.role === "owner" && m.active !== false; }); }
function teamId() { return "mem_" + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }

function teamAdd(list, input) {
  var name = String((input && input.name) || "").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, reason: "name" };
  if (name.length > 60) return { ok: false, reason: "long" };
  var role = TEAM_ROLES.indexOf(input.role) > -1 ? input.role : "member";
  var key = name.toLowerCase();
  if (list.some(function (m) { return String(m.name).toLowerCase() === key; })) return { ok: false, reason: "duplicate" };
  var note = String((input && input.note) || "").trim().slice(0, 120);
  var m = { id: teamId(), name: name, role: role, note: note, active: true, added: new Date().toISOString() };
  list.unshift(m);
  return { ok: true, member: m };
}
function teamFind(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }

function teamSetRole(list, id, role) {
  var m = teamFind(list, id);
  if (!m) return { ok: false, reason: "missing" };
  if (TEAM_ROLES.indexOf(role) === -1) return { ok: false, reason: "role" };
  if (m.role === "owner" && role !== "owner" && m.active !== false && teamOwners(list).length < 2) return { ok: false, reason: "last_owner" };
  m.role = role;
  return { ok: true, member: m };
}
function teamSetActive(list, id, active) {
  var m = teamFind(list, id);
  if (!m) return { ok: false, reason: "missing" };
  if (!active && m.role === "owner" && m.active !== false && teamOwners(list).length < 2) return { ok: false, reason: "last_owner" };
  m.active = !!active;
  return { ok: true, member: m };
}
function teamRemove(list, id) {
  var i = list.findIndex(function (m) { return m.id === id; });
  if (i < 0) return { ok: false, reason: "missing" };
  var m = list[i];
  if (m.role === "owner" && m.active !== false && teamOwners(list).length < 2) return { ok: false, reason: "last_owner" };
  list.splice(i, 1);
  return { ok: true };
}
/* counts per role among active members */
function teamCounts(list) {
  var c = { owner: 0, admin: 0, member: 0, viewer: 0, inactive: 0 };
  list.forEach(function (m) { if (m.active === false) c.inactive++; else if (c[m.role] !== undefined) c[m.role]++; });
  return c;
}

/* AI governance reads the same event log the store writes on every create, update and
   remove, so what the platform did is a record with a time, not a claim. */
const TMGOV = {
  rows(log, limit) {
    const list = Array.isArray(log) ? log : [];
    return list.slice(-(limit || 30)).reverse().map((e) => ({
      at: String((e && e.at) || ""), coll: String((e && e.coll) || ""),
      act: String((e && e.act) || ""), id: String((e && e.id) || ""), f: String((e && e.f) || "")
    }));
  },
  /* The log stores UTC; the screen shows the reader's own clock, so a time is never read
     as if it were local when it is not. */
  when(iso) {
    const d = new Date(String(iso || ""));
    if (isNaN(d.getTime())) return String(iso || "");
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  },
  summary(log) {
    const out = { created: 0, updated: 0, removed: 0, total: 0, colls: {}, busiest: "", busiestN: 0 };
    (Array.isArray(log) ? log : []).forEach((e) => {
      if (!e || !e.coll) return;
      out.total++;
      if (out[e.act] !== undefined) out[e.act]++;
      out.colls[e.coll] = (out.colls[e.coll] || 0) + 1;
    });
    Object.keys(out.colls).forEach((k) => { if (out.colls[k] > out.busiestN) { out.busiest = k; out.busiestN = out.colls[k]; } });
    return out;
  }
};

if (typeof module !== "undefined" && module.exports) module.exports = { TMGOV: TMGOV };
