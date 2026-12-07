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
    components: [], blobs: {}, links: [], branches: [{ id: "main", name: "main", parent: null, from: null }], timeline: [], versions: [],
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
  c.media = []; if (Array.isArray(d.media)) d.media.forEach(function (m) {
    var v = storyCheckMedia(m); if (!v.ok || c.media.length >= STORY_MAX_MEDIA) return;
    var ref = storyPutBlob(st, v.media);
    /* a media item can carry its own trim, volume and fades - an import must not drop them */
    if (m && m.clip) { var k = storyClip({ clip: m.clip }); if (k.end > 0 || k.start > 0 || k.gain !== 1 || k.fadeIn > 0 || k.fadeOut > 0) ref.clip = k; }
    c.media.push(ref);
  });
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
  storyGC(st); st.updated = new Date().toISOString();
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
  a.media = (a.media || []).concat((b.media || []).filter(function (m) { return !(a.media || []).some(function (x) { return x.hash === m.hash; }); })).slice(0, STORY_MAX_MEDIA);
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
  st.versions.push(v); while (st.versions.length > STORY_MAX_VERSIONS) st.versions.shift(); storyGC(st);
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
    timeline: st.timeline.filter(function (t) { return keep[t.component]; }), versions: full ? st.versions : [], blobs: storyExportBlobs(st, comps) }, null, 2);
}
function storyImportMedia(list, blobs) { return (Array.isArray(list) ? list : []).map(function (m) { return m && blobs && typeof blobs[m.hash] === "string" ? { kind: m.kind, name: m.name, data: blobs[m.hash], clip: m.clip } : null; }).filter(Boolean); }
function storyExportBlobs(st, comps) { var out = {}; comps.forEach(function (c) { (c.media || []).forEach(function (m) { if ((st.blobs || {})[m.hash]) out[m.hash] = st.blobs[m.hash]; }); }); return out; }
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
    var r = storyAddComponent(st, { type: c.type, name: c.name, customType: c.customType, category: c.category, tags: c.tags, body: c.body, layer: c.layer, props: c.props, media: storyImportMedia(c.media, p.blobs) });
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

/* ---- media: images (including drawings) and audio. The bytes live once in st.blobs as data URLs, keyed by a
   fingerprint; components and versions only hold small references, so versions do not copy the files. ---- */
var STORY_MAX_MEDIA = 4, STORY_IMAGE_CAP = 600 * 1024, STORY_AUDIO_CAP = 1500 * 1024, STORY_TOTAL_CAP = 12 * 1024 * 1024;
function storyDataBytes(url) { var i = String(url).indexOf(","); return i < 0 ? 0 : Math.floor((String(url).length - i - 1) * 0.75); }
function storyBlobKey(data) { var h = 0x811c9dc5; for (var i = 0; i < data.length; i++) { h ^= data.charCodeAt(i); h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0; } return h.toString(16) + "-" + data.length; }
function storyCheckMedia(m) {
  if (!m || typeof m.data !== "string") return { ok: false, reason: "media" };
  var mt = /^data:(image|audio)\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/=]+$/i.exec(m.data);
  if (!mt) return { ok: false, reason: "media" };
  var kind = mt[1].toLowerCase(), size = storyDataBytes(m.data);
  if (size > (kind === "image" ? STORY_IMAGE_CAP : STORY_AUDIO_CAP)) return { ok: false, reason: "size" };
  return { ok: true, media: { kind: kind, name: String(m.name || kind).slice(0, 80), data: m.data, size: size } };
}
function storyPutBlob(st, v) { st.blobs = st.blobs || {}; var k = storyBlobKey(v.data); st.blobs[k] = v.data; return { kind: v.kind, name: v.name, size: v.size, hash: k }; }
/* Drop blobs that no component and no version refers to any more. */
function storyGC(st) {
  var used = {}; function mark(list) { (list || []).forEach(function (c) { (c.media || []).forEach(function (m) { used[m.hash] = true; }); }); }
  mark(st.components); (st.versions || []).forEach(function (v) { mark(v.data.components); });
  Object.keys(st.blobs || {}).forEach(function (k) { if (!used[k]) delete st.blobs[k]; });
}
function storyMediaBytes(st) { var seen = {}, n = 0; st.components.forEach(function (c) { (c.media || []).forEach(function (m) { if (!seen[m.hash]) { seen[m.hash] = true; n += m.size || 0; } }); }); return n; }
function storyAttach(st, id, m) {
  var c = storyGet(st, id); if (!c) return { ok: false, reason: "missing" };
  c.media = c.media || [];
  if (c.media.length >= STORY_MAX_MEDIA) return { ok: false, reason: "count" };
  var v = storyCheckMedia(m); if (!v.ok) return v;
  if (storyMediaBytes(st) + v.media.size > STORY_TOTAL_CAP) return { ok: false, reason: "total" };
  var ref = storyPutBlob(st, v.media); c.media.push(ref); st.updated = new Date().toISOString(); return { ok: true, media: ref };
}
/* ---- recording: a recorded clip is audio bytes like any other file, so it goes through storyAttach. Two
   guards belong here rather than in the screen: the length cap (a stop the user forgot) and the byte cap,
   which storyCheckMedia already applies. ---- */
var STORY_REC_MAX_SEC = 120;
function storyRecName(at) {
  var d = at ? new Date(at) : new Date();
  function p(n) { return (n < 10 ? "0" : "") + n; }
  return "recording-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}
function storyRecAttach(st, id, clip) {
  clip = clip || {};
  var sec = Number(clip.sec);
  if (clip.sec === undefined || isNaN(sec) || sec < 0) return { ok: false, reason: "media" };
  if (sec > STORY_REC_MAX_SEC) return { ok: false, reason: "long" };
  return storyAttach(st, id, { name: clip.name || storyRecName(clip.at), data: clip.data });
}
function storyDetach(st, id, index) {
  var c = storyGet(st, id); if (!c || !c.media || !c.media[index]) return { ok: false, reason: "missing" };
  c.media.splice(index, 1); storyGC(st); st.updated = new Date().toISOString(); return { ok: true };
}
/* ---- a clip's edit: where playback starts and stops, and how loud. The bytes are never re-encoded, so
   export, versions and the byte caps keep seeing the original file; the edit rides on the reference. ---- */
function storyClip(m) {
  var t = (m && m.clip) || {}, num = function (v, d) { v = Number(v); return isNaN(v) ? d : v; }, fade = function (v) { return Math.min(STORY_FADE_MAX_SEC, Math.max(0, num(v, 0))); };
  return { start: Math.max(0, num(t.start, 0)), end: Math.max(0, num(t.end, 0)), gain: Math.min(2, Math.max(0, num(t.gain, 1))), fadeIn: fade(t.fadeIn), fadeOut: fade(t.fadeOut) };
}
/* Peaks for a waveform: one number per bucket, the loudest sample in it, 0 to 1. Pure maths so the
   drawing code has nothing to decide and a test can check it without a browser. */
function storyPeaks(samples, buckets) {
  var n = samples ? samples.length : 0, b = Math.max(1, Math.floor(Number(buckets)) || 1), out = [], i, j, peak, from, to, step;
  if (!n) { for (i = 0; i < b; i++) out.push(0); return out; }
  step = n / b;
  for (i = 0; i < b; i++) {
    from = Math.floor(i * step); to = Math.min(n, Math.floor((i + 1) * step));
    if (to <= from) to = Math.min(n, from + 1);
    peak = 0;
    for (j = from; j < to; j++) { var v = samples[j] < 0 ? -samples[j] : samples[j]; if (v > peak) peak = v; }
    out.push(Math.round(peak * 1000) / 1000);
  }
  return out;
}
/* A mix is rendered once, so it can fall behind the clips it was made from. The signature records
   the source clips' windows, volumes and fades in order; a mix whose signature no longer matches is
   out of date, and the screen says so instead of letting a stale file pass as current. */
function storyMixSig(clips) {
  return (clips || []).map(function (m) { var c = storyClip(m); return [c.start, c.end, c.gain, c.fadeIn, c.fadeOut].join("/"); }).join("|");
}
function storyMixStale(comp) {
  var md = (comp && comp.media) || [], out = [];
  md.forEach(function (m) {
    if (!m || !m.mix) return;
    var srcs = md.filter(function (x) { return x && x !== m && x.kind === "audio"; });
    if (storyMixSig(srcs) !== m.mix.sig) out.push(m.hash);
  });
  return out;
}
/* The volume a clip should be at, t seconds into its window, with a window that is win seconds long
   (0 when the length is not known yet). The mix renders the same two ramps, and the plain player
   follows this rule too, so a fade is heard wherever the clip is played. Pure maths, so a test can
   check it without a browser. */
function storyGainAt(clip, t, win) {
  var c = clip || {}, num = function (v, d) { v = Number(v); return isNaN(v) ? d : v; };
  var gain = Math.min(2, Math.max(0, num(c.gain, 1)));
  var fi = Math.min(STORY_FADE_MAX_SEC, Math.max(0, num(c.fadeIn, 0))), fo = Math.min(STORY_FADE_MAX_SEC, Math.max(0, num(c.fadeOut, 0)));
  var at = Math.max(0, num(t, 0)), w = Math.max(0, num(win, 0)), g = gain;
  if (fi > 0) g = Math.min(g, gain * (at / fi));
  if (fo > 0 && w > 0) g = Math.min(g, gain * ((w - at) / fo));
  return Math.max(0, Math.min(2, Math.round(g * 1000) / 1000));
}
/* Turn a drag across a waveform into a clip window. a and b are fractions of the file's duration;
   the smaller one is the start. A window shorter than a twentieth of a second is a click, not a
   drag, so it is refused and the clip keeps the window it had. Pure maths, so a test can check it. */
function storyScrub(a, b, dur) {
  var d = Number(dur), lo = Math.min(Number(a), Number(b)), hi = Math.max(Number(a), Number(b));
  if (!(d > 0) || isNaN(lo) || isNaN(hi)) return { ok: false, reason: "range" };
  lo = Math.min(1, Math.max(0, lo)); hi = Math.min(1, Math.max(0, hi));
  var start = Math.round(lo * d * 100) / 100, end = Math.round(hi * d * 100) / 100;
  if (end - start < 0.05) return { ok: false, reason: "short" };
  return { ok: true, start: start, end: end };
}
/* A fade is a ramp at the start and at the end of the clip's own window. It only takes effect when the
   clips are mixed: the browser's own player has no fade, and pretending otherwise would be a lie. */
var STORY_FADE_MAX_SEC = 10;
function storyClipSet(st, id, index, clip) {
  var c = storyGet(st, id); if (!c || !c.media || !c.media[index]) return { ok: false, reason: "missing" };
  var m = c.media[index]; if (m.kind !== "audio") return { ok: false, reason: "media" };
  var start = Number(clip && clip.start), end = Number(clip && clip.end), was = storyClip(m);
  var gain = clip && clip.gain !== undefined ? Number(clip.gain) : was.gain;
  var fadeIn = clip && clip.fadeIn !== undefined ? Number(clip.fadeIn) : was.fadeIn;
  var fadeOut = clip && clip.fadeOut !== undefined ? Number(clip.fadeOut) : was.fadeOut;
  if (isNaN(start) || isNaN(end) || start < 0 || end < 0) return { ok: false, reason: "range" };
  if (end > 0 && end <= start) return { ok: false, reason: "range" };
  if (isNaN(gain) || gain < 0 || gain > 2) return { ok: false, reason: "gain" };
  if (isNaN(fadeIn) || isNaN(fadeOut) || fadeIn < 0 || fadeOut < 0 || fadeIn > STORY_FADE_MAX_SEC || fadeOut > STORY_FADE_MAX_SEC) return { ok: false, reason: "fade" };
  m.clip = { start: start, end: end, gain: gain, fadeIn: fadeIn, fadeOut: fadeOut };
  st.updated = new Date().toISOString();
  return { ok: true, clip: m.clip };
}
function storyMediaData(st, m) { return (st.blobs || {})[m.hash] || ""; }
function storyFirstImage(st, c) { var m = (c.media || []).filter(function (x) { return x.kind === "image" && storyMediaData(st, x); })[0]; return m ? storyMediaData(st, m) : ""; }
/* ---- how much of the browser store the stories use. The real cap belongs to the browser, so the screen
   measures against a budget we plan for and names the ceiling when it is reached instead of failing blind. ---- */
var STORY_STORE_BUDGET = 5 * 1024 * 1024;
function storyTextBytes(st) {
  var copy = {}; Object.keys(st).forEach(function (k) { if (k !== "blobs") copy[k] = st[k]; });
  try { return JSON.stringify(copy).length; } catch (e) { return 0; }
}
function storyStoreUse(st) { return storyMediaBytes(st) + storyTextBytes(st); }
/* ---- mixing: several clips layered from zero into one track. The plan is pure so the refusals can be
   tested without audio hardware; the screen decodes, renders and attaches the result. ---- */
var STORY_MIX_MAX_SEC = 180;
function storyMixName(at) {
  var d = at ? new Date(at) : new Date();
  function p(n) { return (n < 10 ? "0" : "") + n; }
  return "mix-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
}
function storyMixPlan(clips, cap) {
  var list = clips || [], c = Number(cap) > 0 ? Number(cap) : STORY_MIX_MAX_SEC, tracks = [], longest = 0, i;
  if (list.length < 2) return { ok: false, reason: "none" };
  for (i = 0; i < list.length; i++) {
    var m = list[i], k = storyClip(m), dur = Number(m && m.dur);
    if (!m || m.kind !== "audio" || isNaN(dur) || dur <= 0) return { ok: false, reason: "media" };
    var from = k.start > 0 ? k.start : 0, to = k.end > 0 ? k.end : dur;
    if (to <= from || to > dur + 0.01) return { ok: false, reason: "range" };
    var len = to - from, fi = Math.min(k.fadeIn, len), fo = Math.min(k.fadeOut, Math.max(0, len - fi));
    tracks.push({ index: i, from: from, dur: len, gain: k.gain, fadeIn: fi, fadeOut: fo });
    if (to - from > longest) longest = to - from;
  }
  if (longest > c) return { ok: false, reason: "mixlong" };
  return { ok: true, tracks: tracks, duration: longest, count: tracks.length };
}
/* The list screen needs the same measure over every story, before one is opened. */
function storyAllStoreUse(list, budget) {
  var l = list || [], used = 0, i;
  for (i = 0; i < l.length; i++) used += storyStoreUse(l[i]);
  var b = Number(budget) > 0 ? Number(budget) : STORY_STORE_BUDGET;
  var pct = Math.min(100, Math.round(used * 100 / b));
  return { used: used, budget: b, pct: pct, band: used >= b ? "full" : used >= b * 0.8 ? "near" : "ok", count: l.length };
}
function storyStoreBand(st, budget) {
  var b = Number(budget) > 0 ? Number(budget) : STORY_STORE_BUDGET, used = storyStoreUse(st);
  var pct = Math.min(100, Math.round(used * 100 / b));
  return { used: used, budget: b, pct: pct, band: used >= b ? "full" : used >= b * 0.8 ? "near" : "ok" };
}
function storyAudio(st, c) { return (c.media || []).filter(function (x) { return x.kind === "audio" && storyMediaData(st, x); }).map(function (x) { return { name: x.name, data: storyMediaData(st, x) }; }); }

/* ---- stage position of a component in the preview, in percent of the stage ---- */
function storyStage(c) {
  var p = c.props || {}, cl = function (v, d, lo, hi) { v = Number(v); return isNaN(v) ? d : Math.max(lo, Math.min(hi, v)); };
  return { x: cl(p.x, 50, 0, 100), y: cl(p.y, 50, 0, 100), w: cl(p.w, 30, 5, 100) };
}
function storySetStage(st, id, x, y, w) {
  var c = storyGet(st, id); if (!c) return { ok: false, reason: "missing" };
  c.props = c.props || {}; var s = storyStage({ props: { x: x, y: y, w: w } });
  c.props.x = s.x; c.props.y = s.y; c.props.w = s.w; st.updated = new Date().toISOString(); return { ok: true, stage: s };
}
/* Moving a timeline item keeps its length; the start never goes below zero. Optionally change the duration (at least 1). */
function storyMoveItem(st, itemId, start, duration) {
  var t = null; st.timeline.forEach(function (x) { if (x.id === itemId) t = x; });
  if (!t) return { ok: false, reason: "missing" };
  var s = Math.round(Number(start)); if (isNaN(s)) return { ok: false, reason: "range" };
  t.start = Math.max(0, s);
  if (duration !== undefined) { var d = Math.round(Number(duration)); if (!(d >= 1)) return { ok: false, reason: "range" }; t.duration = d; }
  st.updated = new Date().toISOString(); return { ok: true, item: t };
}
