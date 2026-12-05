/* ==========================================================================
   NEXORA Story Mode logic (pure, no DOM). A story is one object holding its
   components, links, branches, timeline and saved versions, so a whole story
   exports, imports and versions as one unit. The screen (app12.js) only calls
   these functions; nothing here touches the store or the page.
   ========================================================================== */
var STORY_TYPES = ["character", "background", "tool", "effect", "sound", "music", "place", "scene", "chapter", "timeline", "custom"];
var STORY_MAX_VERSIONS = 20;
var STORY_FORMAT = "nexora-story";

function storyId(p) { return p + "-" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3) + Math.random().toString(36).slice(2, 4); }
function storyNorm(s) { return String(s || "").trim().toLowerCase().replace(/\s+/g, " "); }
function storyTags(v) { return (Array.isArray(v) ? v : String(v || "").split(",")).map(function (x) { return String(x).trim(); }).filter(Boolean); }

function storyNew(title, owner) {
  var now = new Date().toISOString();
  return { id: storyId("sty"), title: String(title || "").trim() || "Untitled", createdAt: now, updated: now,
    components: [], links: [], branches: [{ id: "main", name: "main", parent: null, from: null }], timeline: [], versions: [],
    members: owner ? [{ user: owner, role: "owner" }] : [] };
}

/* ---- components ---- */
function storyAddComponent(st, d) {
  d = d || {};
  var type = STORY_TYPES.indexOf(d.type) > -1 ? d.type : "custom";
  var name = String(d.name || "").trim();
  if (!name) return { ok: false, reason: "name" };
  var c = { id: storyId("cmp"), type: type, name: name, customType: type === "custom" ? String(d.customType || "").trim() : "",
    category: String(d.category || "").trim(), tags: storyTags(d.tags), body: String(d.body || ""), layer: Number(d.layer) || 0,
    branch: st.branches.some(function (b) { return b.id === d.branch; }) ? d.branch : "main", props: d.props && typeof d.props === "object" ? d.props : {},
    createdAt: new Date().toISOString() };
  st.components.push(c); st.updated = c.createdAt;
  return { ok: true, component: c };
}
function storyGet(st, id) { for (var i = 0; i < st.components.length; i++) if (st.components[i].id === id) return st.components[i]; return null; }
function storyUpdateComponent(st, id, patch) {
  var c = storyGet(st, id); if (!c) return { ok: false, reason: "missing" };
  patch = patch || {};
  if (patch.name !== undefined) { if (!String(patch.name).trim()) return { ok: false, reason: "name" }; c.name = String(patch.name).trim(); }
  if (patch.type !== undefined && STORY_TYPES.indexOf(patch.type) > -1) c.type = patch.type;
  ["category", "body", "customType"].forEach(function (k) { if (patch[k] !== undefined) c[k] = String(patch[k]); });
  if (patch.tags !== undefined) c.tags = storyTags(patch.tags);
  if (patch.layer !== undefined) c.layer = Number(patch.layer) || 0;
  if (patch.props && typeof patch.props === "object") c.props = Object.assign({}, c.props, patch.props);
  st.updated = new Date().toISOString();
  return { ok: true, component: c };
}
function storyRemoveComponent(st, id) {
  var n = st.components.length;
  st.components = st.components.filter(function (c) { return c.id !== id; });
  if (st.components.length === n) return { ok: false, reason: "missing" };
  var ln = st.links.length;
  st.links = st.links.filter(function (l) { return l.from !== id && l.to !== id; });
  st.timeline = st.timeline.filter(function (t) { return t.component !== id; });
  st.branches.forEach(function (b) { if (b.from === id) b.from = null; });
  st.updated = new Date().toISOString();
  return { ok: true, linksRemoved: ln - st.links.length };
}

/* ---- links: any component to any other, once per pair and kind, never to itself ---- */
function storyLink(st, from, to, kind) {
  if (from === to) return { ok: false, reason: "self" };
  if (!storyGet(st, from) || !storyGet(st, to)) return { ok: false, reason: "missing" };
  kind = String(kind || "related").trim() || "related";
  var dup = st.links.some(function (l) { return l.kind === kind && ((l.from === from && l.to === to) || (l.from === to && l.to === from)); });
  if (dup) return { ok: false, reason: "duplicate" };
  var l = { id: storyId("lnk"), from: from, to: to, kind: kind };
  st.links.push(l); st.updated = new Date().toISOString();
  return { ok: true, link: l };
}
function storyUnlink(st, id) {
  var n = st.links.length; st.links = st.links.filter(function (l) { return l.id !== id; });
  if (st.links.length === n) return { ok: false, reason: "missing" };
  st.updated = new Date().toISOString(); return { ok: true };
}
function storyLinksOf(st, id) {
  return st.links.filter(function (l) { return l.from === id || l.to === id; }).map(function (l) {
    var other = storyGet(st, l.from === id ? l.to : l.from); return { link: l, other: other };
  }).filter(function (x) { return x.other; });
}

/* ---- merge: b folds into a. Same type only. Links of b are repointed to a (no self-links, no duplicates). ---- */
function storyMerge(st, aId, bId) {
  if (aId === bId) return { ok: false, reason: "same" };
  var a = storyGet(st, aId), b = storyGet(st, bId);
  if (!a || !b) return { ok: false, reason: "missing" };
  if (a.type !== b.type) return { ok: false, reason: "type" };
  a.tags = a.tags.concat(b.tags.filter(function (t) { return a.tags.indexOf(t) < 0; }));
  if (b.body && a.body.indexOf(b.body) < 0) a.body = a.body ? a.body + "\n\n" + b.body : b.body;
  if (!a.category) a.category = b.category;
  a.props = Object.assign({}, b.props, a.props);
  st.links.forEach(function (l) { if (l.from === bId) l.from = aId; if (l.to === bId) l.to = aId; });
  var seen = {}, kept = [];
  st.links.forEach(function (l) {
    if (l.from === l.to) return;
    var k = l.kind + "|" + [l.from, l.to].sort().join("|"); if (seen[k]) return; seen[k] = true; kept.push(l);
  });
  st.links = kept;
  st.timeline.forEach(function (t) { if (t.component === bId) t.component = aId; });
  st.branches.forEach(function (br) { if (br.from === bId) br.from = aId; });
  st.components = st.components.filter(function (c) { return c.id !== bId; });
  st.updated = new Date().toISOString();
  return { ok: true, component: a };
}
/* Automatic merge: components of the same type with the same normalised name. The first one found stays. */
function storyAutoMerge(st) {
  var by = {}, merged = 0;
  st.components.slice().forEach(function (c) {
    var k = c.type + "|" + storyNorm(c.name);
    if (!by[k]) { by[k] = c.id; return; }
    if (storyMerge(st, by[k], c.id).ok) merged++;
  });
  return { merged: merged };
}

/* ---- branches: a storyline can have any number of branches, each branch can have branches ---- */
function storyBranchGet(st, id) { for (var i = 0; i < st.branches.length; i++) if (st.branches[i].id === id) return st.branches[i]; return null; }
function storyAddBranch(st, name, parent, from) {
  name = String(name || "").trim(); if (!name) return { ok: false, reason: "name" };
  if (!storyBranchGet(st, parent)) return { ok: false, reason: "parent" };
  if (from && !storyGet(st, from)) return { ok: false, reason: "from" };
  var b = { id: storyId("br"), name: name, parent: parent, from: from || null };
  st.branches.push(b); st.updated = new Date().toISOString();
  return { ok: true, branch: b };
}
function storyRemoveBranch(st, id) {
  if (id === "main") return { ok: false, reason: "main" };
  var b = storyBranchGet(st, id); if (!b) return { ok: false, reason: "missing" };
  var drop = {}; drop[id] = true; var grew = true;
  while (grew) { grew = false; st.branches.forEach(function (x) { if (!drop[x.id] && drop[x.parent]) { drop[x.id] = true; grew = true; } }); }
  st.branches = st.branches.filter(function (x) { return !drop[x.id]; });
  st.components.forEach(function (c) { if (drop[c.branch]) c.branch = b.parent; });
  st.updated = new Date().toISOString();
  return { ok: true, removed: Object.keys(drop).length };
}
function storyBranchTree(st) {
  var out = [];
  (function walk(parent, depth) {
    st.branches.filter(function (b) { return b.parent === parent; }).forEach(function (b) {
      out.push({ branch: b, depth: depth, count: st.components.filter(function (c) { return c.branch === b.id; }).length });
      walk(b.id, depth + 1);
    });
  })(null, 0);
  return out;
}
function storyMoveToBranch(st, id, branchId) {
  var c = storyGet(st, id); if (!c || !storyBranchGet(st, branchId)) return { ok: false, reason: "missing" };
  c.branch = branchId; st.updated = new Date().toISOString(); return { ok: true };
}
/* The components visible on a branch: its own plus those of every ancestor. */
function storyBranchView(st, branchId) {
  var chain = {}, b = storyBranchGet(st, branchId);
  while (b) { chain[b.id] = true; b = b.parent ? storyBranchGet(st, b.parent) : null; }
  return st.components.filter(function (c) { return chain[c.branch]; });
}

/* ---- timeline and layers ---- */
function storyPlace(st, componentId, start, duration) {
  if (!storyGet(st, componentId)) return { ok: false, reason: "missing" };
  var s = Number(start), d = Number(duration);
  if (!(s >= 0) || !(d > 0)) return { ok: false, reason: "range" };
  var t = { id: storyId("tl"), component: componentId, start: s, duration: d };
  st.timeline.push(t); st.updated = new Date().toISOString(); return { ok: true, item: t };
}
function storyUnplace(st, id) {
  var n = st.timeline.length; st.timeline = st.timeline.filter(function (t) { return t.id !== id; });
  return st.timeline.length === n ? { ok: false, reason: "missing" } : { ok: true };
}
function storyTimelineEnd(st) { return st.timeline.reduce(function (m, t) { return Math.max(m, t.start + t.duration); }, 0); }
/* Layers draw back to front: lower layer first, then timeline start. */
function storyLayers(st, branchId) {
  var vis = {}; storyBranchView(st, branchId || "main").forEach(function (c) { vis[c.id] = true; });
  return st.timeline.filter(function (t) { return vis[t.component]; }).map(function (t) { return { item: t, c: storyGet(st, t.component) }; })
    .sort(function (x, y) { return (x.c.layer - y.c.layer) || (x.item.start - y.item.start); });
}
/* What is on screen at a given time: every placed component whose span covers it, in layer order. */
function storyFrameAt(st, time, branchId) {
  return storyLayers(st, branchId).filter(function (x) { return time >= x.item.start && time < x.item.start + x.item.duration; });
}
/* The written story: chapter and scene components of a branch in timeline order, then any not placed, in creation order. */
function storyText(st, branchId) {
  var vis = storyBranchView(st, branchId || "main").filter(function (c) { return c.type === "chapter" || c.type === "scene"; });
  var start = {}; st.timeline.forEach(function (t) { if (start[t.component] === undefined || t.start < start[t.component]) start[t.component] = t.start; });
  var idx = {}; st.components.forEach(function (c, i) { idx[c.id] = i; });
  vis.sort(function (a, b) {
    var sa = start[a.id] === undefined ? Infinity : start[a.id], sb = start[b.id] === undefined ? Infinity : start[b.id];
    return sa === sb ? idx[a.id] - idx[b.id] : sa - sb;
  });
  return vis.map(function (c) { return (c.type === "chapter" ? "# " : "## ") + c.name + (c.body ? "\n" + c.body : ""); }).join("\n\n");
}

/* ---- search: by name or text, tag, type, category; all given filters must match ---- */
function storySearch(st, f) {
  f = f || {}; var q = storyNorm(f.q), tag = storyNorm(f.tag), cat = storyNorm(f.category);
  return st.components.filter(function (c) {
    if (f.type && c.type !== f.type) return false;
    if (cat && storyNorm(c.category) !== cat) return false;
    if (tag && !c.tags.some(function (t) { return storyNorm(t) === tag; })) return false;
    if (q && (storyNorm(c.name) + " " + storyNorm(c.body) + " " + storyNorm(c.tags.join(" ")) + " " + storyNorm(c.customType)).indexOf(q) < 0) return false;
    return true;
  });
}
function storyFacets(st) {
  var tags = {}, cats = {}, types = {};
  st.components.forEach(function (c) { types[c.type] = (types[c.type] || 0) + 1; if (c.category) cats[c.category] = (cats[c.category] || 0) + 1; c.tags.forEach(function (t) { tags[t] = (tags[t] || 0) + 1; }); });
  return { tags: tags, categories: cats, types: types };
}

/* ---- versions: full snapshots of everything except the versions themselves ---- */
function storySnapshot(st, label) {
  var copy = JSON.parse(JSON.stringify({ title: st.title, components: st.components, links: st.links, branches: st.branches, timeline: st.timeline, members: st.members }));
  var v = { id: storyId("ver"), at: new Date().toISOString(), label: String(label || "").trim(), data: copy };
  st.versions.push(v); while (st.versions.length > STORY_MAX_VERSIONS) st.versions.shift();
  return { ok: true, version: v };
}
/* Restoring saves the current state first, so a restore can itself be undone. */
function storyRestore(st, versionId) {
  var v = null; st.versions.forEach(function (x) { if (x.id === versionId) v = x; });
  if (!v) return { ok: false, reason: "missing" };
  storySnapshot(st, "before restore");
  var d = JSON.parse(JSON.stringify(v.data));
  st.title = d.title; st.components = d.components; st.links = d.links; st.branches = d.branches; st.timeline = d.timeline; st.members = d.members || [];
  st.updated = new Date().toISOString();
  return { ok: true };
}
function storyDiff(st, versionId) {
  var v = null; st.versions.forEach(function (x) { if (x.id === versionId) v = x; });
  if (!v) return null;
  var old = {}, cur = {}; v.data.components.forEach(function (c) { old[c.id] = c; }); st.components.forEach(function (c) { cur[c.id] = c; });
  var added = [], removed = [], changed = [];
  Object.keys(cur).forEach(function (id) { if (!old[id]) added.push(id); else if (JSON.stringify(old[id]) !== JSON.stringify(cur[id])) changed.push(id); });
  Object.keys(old).forEach(function (id) { if (!cur[id]) removed.push(id); });
  return { added: added, removed: removed, changed: changed };
}

/* ---- export and import. Parts: pass component ids (or types) to export a slice; links keep only when both ends are in. ---- */
function storyExport(st, part) {
  var comps = st.components;
  if (part && (part.ids || part.types)) {
    var ids = {}; (part.ids || []).forEach(function (i) { ids[i] = true; });
    comps = comps.filter(function (c) { return ids[c.id] || (part.types && part.types.indexOf(c.type) > -1); });
  }
  var keep = {}; comps.forEach(function (c) { keep[c.id] = true; });
  var full = !part || !(part.ids || part.types);
  return JSON.stringify({ format: STORY_FORMAT, schema: 1, part: !full, title: st.title, exportedAt: new Date().toISOString(),
    components: comps, links: st.links.filter(function (l) { return keep[l.from] && keep[l.to]; }),
    branches: full ? st.branches : [{ id: "main", name: "main", parent: null, from: null }],
    timeline: st.timeline.filter(function (t) { return keep[t.component]; }), versions: full ? st.versions : [] }, null, 2);
}
/* Import always creates fresh ids, so importing twice never collides. */
function storyImport(text) {
  var p; try { p = JSON.parse(text); } catch (e) { return { ok: false, reason: "parse" }; }
  if (!p || p.format !== STORY_FORMAT || !Array.isArray(p.components)) return { ok: false, reason: "format" };
  var st = storyNew(p.title || "Imported"), map = {}, bmap = { main: "main" }, skipped = 0;
  (Array.isArray(p.branches) ? p.branches : []).forEach(function (b) { if (b && b.id && b.id !== "main") bmap[b.id] = storyId("br"); });
  (Array.isArray(p.branches) ? p.branches : []).forEach(function (b) {
    if (b && b.id && b.id !== "main") st.branches.push({ id: bmap[b.id], name: String(b.name || "branch"), parent: bmap[b.parent] || "main", from: null });
  });
  p.components.forEach(function (c) {
    if (!c || typeof c !== "object" || !c.id || !String(c.name || "").trim()) { skipped++; return; }
    var r = storyAddComponent(st, { type: c.type, name: c.name, customType: c.customType, category: c.category, tags: c.tags, body: c.body, layer: c.layer, props: c.props });
    r.component.branch = bmap[c.branch] || "main"; map[c.id] = r.component.id;
  });
  (Array.isArray(p.branches) ? p.branches : []).forEach(function (b) { if (b && b.from && map[b.from] && bmap[b.id] && bmap[b.id] !== "main") storyBranchGet(st, bmap[b.id]).from = map[b.from]; });
  (Array.isArray(p.links) ? p.links : []).forEach(function (l) { if (l && map[l.from] && map[l.to]) storyLink(st, map[l.from], map[l.to], l.kind); });
  (Array.isArray(p.timeline) ? p.timeline : []).forEach(function (t) { if (t && map[t.component]) storyPlace(st, map[t.component], t.start, t.duration); });
  return { ok: true, story: st, imported: st.components.length, skipped: skipped, partial: !!p.part };
}

/* ---- permissions: per-story member list, enforced locally; a server replaces the list, not the callers ---- */
var STORY_ROLES = { owner: ["read", "write", "delete", "manage", "export"], editor: ["read", "write", "export"], viewer: ["read", "export"] };
function storyCan(st, user, action) {
  if (!st.members || !st.members.length) return true; /* a story with no member list belongs to whoever has the browser */
  var m = st.members.filter(function (x) { return x.user === user; })[0];
  return !!m && (STORY_ROLES[m.role] || []).indexOf(action) > -1;
}
function storyInvite(st, actor, user, role) {
  if (!storyCan(st, actor, "manage")) return { ok: false, reason: "denied" };
  if (!STORY_ROLES[role]) return { ok: false, reason: "role" };
  var m = st.members.filter(function (x) { return x.user === user; })[0];
  if (m) m.role = role; else st.members.push({ user: user, role: role });
  return { ok: true };
}

/* ---- health: dangling links, timeline items and branches ---- */
function storyHealth(st) {
  var ids = {}; st.components.forEach(function (c) { ids[c.id] = true; });
  var issues = [];
  st.links.forEach(function (l) { if (!ids[l.from] || !ids[l.to]) issues.push({ kind: "link", id: l.id }); });
  st.timeline.forEach(function (t) { if (!ids[t.component]) issues.push({ kind: "timeline", id: t.id }); });
  st.components.forEach(function (c) { if (!storyBranchGet(st, c.branch)) issues.push({ kind: "branch", id: c.id }); });
  return { ok: !issues.length, issues: issues };
}
