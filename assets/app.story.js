/* ---- storyx.js ---- */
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
function storyAutoMerge(st) {
  var by = {}, merged = 0;
  st.components.slice().forEach(function (c) {
    var k = c.type + "|" + storyNorm(c.name);
    if (!by[k]) { by[k] = c.id; return; }
    if (storyMerge(st, by[k], c.id).ok) merged++;
  });
  return { merged: merged };
}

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
function storyBranchView(st, branchId) {
  var chain = {}, b = storyBranchGet(st, branchId);
  while (b) { chain[b.id] = true; b = b.parent ? storyBranchGet(st, b.parent) : null; }
  return st.components.filter(function (c) { return chain[c.branch]; });
}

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
function storyLayers(st, branchId) {
  var vis = {}; storyBranchView(st, branchId || "main").forEach(function (c) { vis[c.id] = true; });
  return st.timeline.filter(function (t) { return vis[t.component]; }).map(function (t) { return { item: t, c: storyGet(st, t.component) }; })
    .sort(function (x, y) { return (x.c.layer - y.c.layer) || (x.item.start - y.item.start); });
}
function storyFrameAt(st, time, branchId) {
  return storyLayers(st, branchId).filter(function (x) { return time >= x.item.start && time < x.item.start + x.item.duration; });
}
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

function storySnapshot(st, label) {
  var copy = JSON.parse(JSON.stringify({ title: st.title, components: st.components, links: st.links, branches: st.branches, timeline: st.timeline, members: st.members }));
  var v = { id: storyId("ver"), at: new Date().toISOString(), label: String(label || "").trim(), data: copy };
  st.versions.push(v); while (st.versions.length > STORY_MAX_VERSIONS) st.versions.shift(); storyGC(st);
  return { ok: true, version: v };
}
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

function storyHealth(st) {
  var ids = {}; st.components.forEach(function (c) { ids[c.id] = true; });
  var issues = [];
  st.links.forEach(function (l) { if (!ids[l.from] || !ids[l.to]) issues.push({ kind: "link", id: l.id }); });
  st.timeline.forEach(function (t) { if (!ids[t.component]) issues.push({ kind: "timeline", id: t.id }); });
  st.components.forEach(function (c) { if (!storyBranchGet(st, c.branch)) issues.push({ kind: "branch", id: c.id }); });
  return { ok: !issues.length, issues: issues };
}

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
function storyClip(m) {
  var t = (m && m.clip) || {}, num = function (v, d) { v = Number(v); return isNaN(v) ? d : v; }, fade = function (v) { return Math.min(STORY_FADE_MAX_SEC, Math.max(0, num(v, 0))); };
  return { start: Math.max(0, num(t.start, 0)), end: Math.max(0, num(t.end, 0)), gain: Math.min(2, Math.max(0, num(t.gain, 1))), fadeIn: fade(t.fadeIn), fadeOut: fade(t.fadeOut) };
}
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
function storyGainAt(clip, t, win) {
  var c = clip || {}, num = function (v, d) { v = Number(v); return isNaN(v) ? d : v; };
  var gain = Math.min(2, Math.max(0, num(c.gain, 1)));
  var fi = Math.min(STORY_FADE_MAX_SEC, Math.max(0, num(c.fadeIn, 0))), fo = Math.min(STORY_FADE_MAX_SEC, Math.max(0, num(c.fadeOut, 0)));
  var at = Math.max(0, num(t, 0)), w = Math.max(0, num(win, 0)), g = gain;
  if (fi > 0) g = Math.min(g, gain * (at / fi));
  if (fo > 0 && w > 0) g = Math.min(g, gain * ((w - at) / fo));
  return Math.max(0, Math.min(2, Math.round(g * 1000) / 1000));
}
function storyScrub(a, b, dur) {
  var d = Number(dur), lo = Math.min(Number(a), Number(b)), hi = Math.max(Number(a), Number(b));
  if (!(d > 0) || isNaN(lo) || isNaN(hi)) return { ok: false, reason: "range" };
  lo = Math.min(1, Math.max(0, lo)); hi = Math.min(1, Math.max(0, hi));
  var start = Math.round(lo * d * 100) / 100, end = Math.round(hi * d * 100) / 100;
  if (end - start < 0.05) return { ok: false, reason: "short" };
  return { ok: true, start: start, end: end };
}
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
var STORY_STORE_BUDGET = 5 * 1024 * 1024;
function storyTextBytes(st) {
  var copy = {}; Object.keys(st).forEach(function (k) { if (k !== "blobs") copy[k] = st[k]; });
  try { return JSON.stringify(copy).length; } catch (e) { return 0; }
}
function storyStoreUse(st) { return storyMediaBytes(st) + storyTextBytes(st); }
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

function storyStage(c) {
  var p = c.props || {}, cl = function (v, d, lo, hi) { v = Number(v); return isNaN(v) ? d : Math.max(lo, Math.min(hi, v)); };
  return { x: cl(p.x, 50, 0, 100), y: cl(p.y, 50, 0, 100), w: cl(p.w, 30, 5, 100) };
}
function storySetStage(st, id, x, y, w) {
  var c = storyGet(st, id); if (!c) return { ok: false, reason: "missing" };
  c.props = c.props || {}; var s = storyStage({ props: { x: x, y: y, w: w } });
  c.props.x = s.x; c.props.y = s.y; c.props.w = s.w; st.updated = new Date().toISOString(); return { ok: true, stage: s };
}
function storyMoveItem(st, itemId, start, duration) {
  var t = null; st.timeline.forEach(function (x) { if (x.id === itemId) t = x; });
  if (!t) return { ok: false, reason: "missing" };
  var s = Math.round(Number(start)); if (isNaN(s)) return { ok: false, reason: "range" };
  t.start = Math.max(0, s);
  if (duration !== undefined) { var d = Math.round(Number(duration)); if (!(d >= 1)) return { ok: false, reason: "range" }; t.duration = d; }
  st.updated = new Date().toISOString(); return { ok: true, item: t };
}

/* ---- app12.js ---- */
if (typeof I18N !== "undefined") {
  const STORY_NOTE = {
    ar: "كتابة وربط ودمج وتفريع وإصدارات وصور وصوت ورسم وتسجيل صوت من المتصفح، وتقصيص مقاطع الصوت وضبط مستواها وتلاشيها ومزجها في مسار واحد، وتصدير لقصة من مكونات، كله على جهازك. الملفات محدودة الحجم والتسجيل بيقف عند دقيقتين. اللي ناقص: مشاركة حقيقية بين مستخدمين، وده محتاج سيرفر.",
    en: "Write, link, merge, branch, version, draw, attach images and audio, record a clip in the browser, trim clips, set their level and fades, mix them into one track, and export a story of components, all on this device. Files are size-limited and a recording stops at two minutes. What is missing: real sharing between users, which needs a server."
  };
  Object.keys(STORY_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.story"] = STORY_NOTE[lang]; });
}
var STORY = { id: "", tab: "components", sel: "", branch: "main", q: "", type: "", tag: "", cat: "", limit: 60, drag: "", time: 0 };
var STORY_LIB = [
  { type: "character", ar: "البطل", en: "The hero", tags: "hero,lead", bar: "شخصية رئيسية بهدف واضح وعيب يعطلها.", ben: "A lead with a clear goal and a flaw that gets in the way." },
  { type: "character", ar: "المرشد", en: "The mentor", tags: "mentor", bar: "حد أكبر بيدّي البطل أداة أو نصيحة وبعدين يختفي.", ben: "An older figure who gives the hero a tool or advice, then steps aside." },
  { type: "character", ar: "الخصم", en: "The rival", tags: "rival,antagonist", bar: "حد عايز نفس الحاجة بطريقة مختلفة.", ben: "Someone who wants the same thing by a different road." },
  { type: "place", ar: "مدينة قديمة", en: "Old city", tags: "city,urban", bar: "شوارع ضيقة، أسواق، وبيوت متلاصقة.", ben: "Narrow streets, markets, and houses packed together." },
  { type: "place", ar: "صحراء", en: "Desert", tags: "desert,remote", bar: "مساحة مفتوحة، مفيش مياه، والمسافات بتخدع.", ben: "Open space, no water, and distances that lie." },
  { type: "background", ar: "فجر", en: "Dawn", tags: "light,morning", bar: "ضوء رمادي بيتحول لدهبي.", ben: "Grey light turning gold." },
  { type: "background", ar: "ليل ممطر", en: "Rainy night", tags: "night,rain", bar: "أنوار الشارع منعكسة على الأسفلت المبلول.", ben: "Street lights reflected on wet asphalt." },
  { type: "tool", ar: "خريطة", en: "Map", tags: "navigation", bar: "ناقصها جزء، والجزء ده هو الأهم.", ben: "A part is missing, and it is the part that matters." },
  { type: "tool", ar: "مفتاح", en: "Key", tags: "access", bar: "بيفتح حاجة مش واضح إيه هي.", ben: "Opens something nobody can name yet." },
  { type: "effect", ar: "ضباب", en: "Fog", tags: "atmosphere", bar: "الرؤية بتقل والصوت بيتغير.", ben: "Sight shrinks and sound changes." },
  { type: "effect", ar: "برق", en: "Lightning flash", tags: "storm", bar: "لحظة كشف قصيرة.", ben: "A short moment of reveal." },
  { type: "sound", ar: "خطوات على حصى", en: "Steps on gravel", tags: "footsteps", bar: "بطيئة وبعدين أسرع.", ben: "Slow, then faster." },
  { type: "music", ar: "ثيمة التوتر", en: "Tension theme", tags: "tension", bar: "وتر منخفض متكرر يعلى تدريجيًا.", ben: "A low repeating string that swells." },
  { type: "scene", ar: "المقدمة", en: "Opening scene", tags: "opening", bar: "نشوف حياة البطل العادية قبل ما تتغير.", ben: "We see the hero's ordinary life before it changes." },
  { type: "scene", ar: "نقطة التحول", en: "Turning point", tags: "plot", bar: "قرار مفيش رجوع بعده.", ben: "A decision with no way back." },
  { type: "chapter", ar: "الفصل الأول", en: "Chapter one", tags: "chapter", bar: "", ben: "" },
  { type: "character", ar: "الصديق المخلص", en: "The loyal friend", tags: "friend,support", bar: "بيقف مع البطل حتى لما يغلط.", ben: "Stands by the hero even when the hero is wrong." },
  { type: "character", ar: "الغريب", en: "The stranger", tags: "mystery", bar: "يظهر في وقت غريب ومعاه معلومة ناقصة.", ben: "Appears at a strange time with half the information." },
  { type: "character", ar: "الطفل الفضولي", en: "The curious child", tags: "child", bar: "بيسأل السؤال اللي الكل بيتجنبه.", ben: "Asks the question everyone avoids." },
  { type: "place", ar: "قرية على النيل", en: "Village on the Nile", tags: "village,river", bar: "بيوت طين، مراكب، وليل هادي.", ben: "Mud-brick houses, boats and a quiet night." },
  { type: "place", ar: "سفينة", en: "Ship", tags: "sea,travel", bar: "عالم صغير مقفول وسط ماية.", ben: "A small closed world in open water." },
  { type: "place", ar: "مكتبة مهجورة", en: "Abandoned library", tags: "books,quiet", bar: "تراب، رفوف مكسورة، وكتاب واحد مفتوح.", ben: "Dust, broken shelves and one open book." },
  { type: "background", ar: "غروب", en: "Sunset", tags: "light,evening", bar: "برتقالي ثقيل وضلال طويلة.", ben: "Heavy orange and long shadows." },
  { type: "background", ar: "عاصفة رملية", en: "Sandstorm", tags: "weather,desert", bar: "الشمس بقت قرص باهت.", ben: "The sun turns into a pale disc." },
  { type: "tool", ar: "رسالة قديمة", en: "Old letter", tags: "clue", bar: "الخط مبهم والتاريخ مقطوع.", ben: "Faded handwriting and a torn date." },
  { type: "tool", ar: "كاميرا", en: "Camera", tags: "evidence", bar: "فيها صورة واحدة محدش فاكر مين صوّرها.", ben: "One photo nobody remembers taking." },
  { type: "effect", ar: "مطر", en: "Rain", tags: "weather", bar: "بيغطي أي صوت تاني.", ben: "Covers every other sound." },
  { type: "sound", ar: "جرس باب", en: "Doorbell", tags: "interrupt", bar: "في أسوأ لحظة ممكنة.", ben: "At the worst possible moment." },
  { type: "music", ar: "ثيمة الأمل", en: "Hope theme", tags: "hope", bar: "بيانو بسيط يعلى لما الحل يقرب.", ben: "Simple piano that swells as the answer nears." },
  { type: "scene", ar: "المواجهة", en: "Confrontation", tags: "climax", bar: "الاتنين في نفس الأوضة ومحدش هيتراجع.", ben: "Both in one room and neither will back down." },
  { type: "scene", ar: "الخاتمة", en: "Ending", tags: "ending", bar: "اللي اتغير في البطل بيبان من حاجة صغيرة.", ben: "What changed in the hero shows in something small." },
  { type: "chapter", ar: "الفصل الأخير", en: "Final chapter", tags: "chapter", bar: "", ben: "" }
];
function stStories() { DB.data.stories = Array.isArray(DB.data.stories) ? DB.data.stories : []; return DB.data.stories; }
function stCur() { const l = stStories(); for (let i = 0; i < l.length; i++) if (l[i].id === STORY.id) return l[i]; return null; }
function stSave() { DB.save(); renderPage(); }
function stCan(act) { const s = stCur(); return !s || storyCan(s, Tenancy.user.id, act); }
function stTypeName(ty) { const m = { character: ["شخصية", "Character"], background: ["خلفية", "Background"], tool: ["أداة", "Tool"], effect: ["مؤثر", "Effect"], sound: ["صوت", "Sound"], music: ["موسيقى", "Music"], place: ["مكان", "Place"], scene: ["مشهد", "Scene"], chapter: ["فصل", "Chapter"], timeline: ["تايم لاين", "Timeline"], custom: ["مخصص", "Custom"] }; return L(m[ty][0], m[ty][1]); }
function stReason(r) { const m = { name: ["الاسم مطلوب", "A name is required"], self: ["مينفعش تربط المكون بنفسه", "A component cannot link to itself"], duplicate: ["الربط ده موجود", "That link already exists"], type: ["الدمج بين نفس النوع بس", "Merge works within one type"], same: ["ده نفس المكون", "That is the same component"], range: ["المدى مش صحيح", "Invalid range"], main: ["الفرع الرئيسي مينفعش يتحذف", "The main branch cannot be deleted"], denied: ["مفيش صلاحية", "Not allowed"], missing: ["مش موجود", "Not found"], parent: ["الفرع الأب مش موجود", "Parent branch not found"], role: ["دور مش معروف", "Unknown role"], media: ["الملف مش صورة أو صوت صالح", "Not a valid image or audio file"], long: ["التسجيل أطول من دقيقتين", "A recording is longer than two minutes"], gain: ["الصوت لازم يكون بين 0% و200%", "Volume has to be between 0% and 200%"], none: ["محتاج مقطعين صوت على الأقل", "Two audio clips at least"], busy: ["فيه مزيج شغال دلوقتي", "A mix is already running"], fade: ["التلاشي لازم يكون بين 0 و10 ثواني", "A fade has to be between 0 and 10 seconds"], mixlong: ["المزيج أطول من 3 دقائق", "The mix is longer than three minutes"], size: ["الملف أكبر من الحد المسموح (صورة 600 ك.ب، صوت 1.5 م.ب)", "File is over the limit (image 600 KB, audio 1.5 MB)"], count: ["الحد الأقصى 4 ملفات للمكون", "At most 4 files per component"], total: ["وصلت للحد الأقصى لملفات القصة (12 م.ب)", "The story reached its file limit (12 MB)"] }; return m[r] ? L(m[r][0], m[r][1]) : String(r); }
var STORY_REC = { rec: null, chunks: [], t0: 0, timer: null };
var STORY_WAVE = {}, STORY_WAVECTX = null;
function stWaveCtx() {
  if (!STORY_WAVECTX) { const AC = window.AudioContext || window.webkitAudioContext; STORY_WAVECTX = AC ? new AC() : null; }
  return STORY_WAVECTX;
}
function stPaintWave(cv, peaks, dur, clip) {
  const w = 96, h = 26, dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const g = cv.getContext("2d"); if (!g) return;
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const from = dur > 0 ? Math.min(1, Math.max(0, (clip.start || 0) / dur)) : 0;
  const to = dur > 0 && clip.end > 0 ? Math.min(1, clip.end / dur) : 1;
  const n = peaks.length || 1, bw = w / n;
  for (let i = 0; i < n; i++) {
    const mid = (i + 0.5) / n, v = Math.max(0.04, peaks[i] || 0), hh = Math.max(1, v * (h - 4));
    g.fillStyle = mid >= from && mid <= to ? "rgba(150,120,255,.95)" : "rgba(255,255,255,.26)";
    g.fillRect(i * bw, (h - hh) / 2, Math.max(1, bw - 0.4), hh);
  }
}
function stDrawWaves() {
  const s = stCur(); if (!s) return;
  const list = document.querySelectorAll("canvas.st-wave"); if (!list.length) return;
  const med = {}; (s.components || []).forEach((c) => (c.media || []).forEach((m) => { if (m && m.hash) med[m.hash] = m; }));
  Array.prototype.forEach.call(list, (cv) => {
    if (!cv.onpointerdown) cv.onpointerdown = stWaveDown;
    if (cv.dataset.drawn) return;
    const m = med[cv.dataset.h]; if (!m) return;
    const cached = STORY_WAVE[cv.dataset.h];
    if (cached) { stPaintWave(cv, cached.peaks, cached.dur, storyClip(m)); cv.dataset.drawn = "1"; return; }
    const ctx = stWaveCtx(); if (!ctx) return;
    fetch(storyMediaData(s, m)).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buf) => {
      const peaks = storyPeaks(buf.getChannelData(0), 96);
      if (Object.keys(STORY_WAVE).length > 60) STORY_WAVE = {};
      STORY_WAVE[cv.dataset.h] = { peaks: peaks, dur: buf.duration };
      Array.prototype.forEach.call(document.querySelectorAll("canvas.st-wave[data-h='" + cv.dataset.h + "']"), (again) => {
        if (again.dataset.drawn) return;
        stPaintWave(again, peaks, buf.duration, storyClip(m)); again.dataset.drawn = "1";
      });
    }).catch(() => {});
  });
}
var ST_WAVE_DRAG = null;
function stWaveFrac(cv, x) {
  const r = cv.getBoundingClientRect(), w = r.width || 1;
  return Math.min(1, Math.max(0, (x - r.left) / w));
}
function stWaveAt(h) {
  const s = stCur(); if (!s) return null;
  const comps = s.components || [];
  for (let i = 0; i < comps.length; i++) {
    const md = comps[i].media || [];
    for (let j = 0; j < md.length; j++) if (md[j] && md[j].hash === h) return { s: s, comp: comps[i], idx: j, m: md[j] };
  }
  return null;
}
function stWaveDown(e) {
  const cv = e.currentTarget, c = STORY_WAVE[cv.dataset.h], hit = stWaveAt(cv.dataset.h);
  if (!c || !hit || !stCan("write")) return;
  e.preventDefault();
  ST_WAVE_DRAG = { cv: cv, c: c, hit: hit, a: stWaveFrac(cv, e.clientX), b: stWaveFrac(cv, e.clientX) };
  if (cv.setPointerCapture && e.pointerId !== undefined) { try { cv.setPointerCapture(e.pointerId); } catch (err) { /* no capture, the window listeners still fire */ } }
  cv.addEventListener("pointermove", stWaveMove);
  cv.addEventListener("pointerup", stWaveUp);
  cv.addEventListener("pointercancel", stWaveUp);
}
function stWaveMove(e) {
  const d = ST_WAVE_DRAG; if (!d) return;
  d.b = stWaveFrac(d.cv, e.clientX);
  stPaintWave(d.cv, d.c.peaks, d.c.dur, { start: Math.min(d.a, d.b) * d.c.dur, end: Math.max(d.a, d.b) * d.c.dur });
}
function stWaveUp() {
  const d = ST_WAVE_DRAG; if (!d) return;
  d.cv.removeEventListener("pointermove", stWaveMove);
  d.cv.removeEventListener("pointerup", stWaveUp);
  d.cv.removeEventListener("pointercancel", stWaveUp);
  ST_WAVE_DRAG = null;
  const w = storyScrub(d.a, d.b, d.c.dur);
  const r = w.ok ? storyClipSet(d.hit.s, d.hit.comp.id, d.hit.idx, { start: w.start, end: w.end }) : { ok: false };
  if (r.ok) stSave(); else renderPage();
}
var ST_MIXING = "";
function stWavEncode(buffer) {
  const len = buffer.length, rate = buffer.sampleRate;
  const view = new DataView(new ArrayBuffer(44 + len * 2));
  const tag = (o, str) => { for (let i = 0; i < str.length; i++) view.setUint8(o + i, str.charCodeAt(i)); };
  tag(0, "RIFF"); view.setUint32(4, 36 + len * 2, true); tag(8, "WAVE"); tag(12, "fmt ");
  view.setUint32(16, 16, true); view.setUint16(20, 1, true); view.setUint16(22, 1, true);
  view.setUint32(24, rate, true); view.setUint32(28, rate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
  tag(36, "data"); view.setUint32(40, len * 2, true);
  const src = buffer.getChannelData(0);
  for (let i = 0, o = 44; i < len; i++, o += 2) { const v = Math.max(-1, Math.min(1, src[i])); view.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); }
  return new Blob([view.buffer], { type: "audio/wav" });
}
function stMixClips(s, c) {
  if (!s || !c) { toast(stReason("missing"), "err"); return; }
  if (!storyCan(s, Tenancy.user.id, "write")) { toast(stReason("denied"), "err"); return; }
  const audio = (c.media || []).filter((m) => m.kind === "audio");
  if (audio.length < 2) { toast(stReason("none"), "err"); return; }
  const AC = window.AudioContext || window.webkitAudioContext, OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (!AC || !OC) { toast(L("المتصفح ده مش بيدعم الدمج", "This browser cannot mix audio"), "err"); return; }
  if (ST_MIXING) { toast(stReason("busy"), "err"); return; }
  ST_MIXING = c.id; renderPage();
  const ctx = new AC();
  (async function () {
    try {
      const bufs = [];
      for (let i = 0; i < audio.length; i++) {
        const res = await fetch(storyMediaData(s, audio[i]));
        bufs.push(await ctx.decodeAudioData(await res.arrayBuffer()));
      }
      const plan = storyMixPlan(audio.map((m, i) => Object.assign({}, m, { dur: bufs[i].duration })), STORY_MIX_MAX_SEC);
      if (!plan.ok) { toast(stReason(plan.reason), "err"); return; }
      const rate = bufs[0].sampleRate || 44100;
      const off = new OC(1, Math.ceil(plan.duration * rate), rate);
      plan.tracks.forEach((t) => {
        const src = off.createBufferSource(), gain = off.createGain();
        src.buffer = bufs[t.index];
        if (t.fadeIn > 0 || t.fadeOut > 0) {
          gain.gain.setValueAtTime(t.fadeIn > 0 ? 0 : t.gain, 0);
          if (t.fadeIn > 0) gain.gain.linearRampToValueAtTime(t.gain, t.fadeIn);
          if (t.fadeOut > 0) {
            gain.gain.setValueAtTime(t.gain, Math.max(t.fadeIn, t.dur - t.fadeOut));
            gain.gain.linearRampToValueAtTime(0, t.dur);
          }
        } else { gain.gain.value = t.gain; }
        src.connect(gain); gain.connect(off.destination); src.start(0, t.from, t.dur);
      });
      const rendered = await off.startRendering();
      const data = await readFileDataURL(stWavEncode(rendered));
      const r = storyAttach(s, c.id, { name: storyMixName(Date.now()), data: data });
      if (!r.ok) { toast(stReason(r.reason), "err"); return; }
      const made = (storyGet(s, c.id) || {}).media || [], last = made[made.length - 1];
      if (last) last.mix = { sig: storyMixSig(made.filter((x) => x !== last && x.kind === "audio")) };
      DB.save(); toast(L("المزيج اتضاف", "Mix added")); renderPage();
    } catch (e) {
      toast(L("الملفات دي مش قابلة للدمج", "These files cannot be mixed"), "err");
    } finally { try { ctx.close(); } catch (e) {} ST_MIXING = ""; renderPage(); }
  })();
}
function stRecSupported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder); }
function stRecSec() { return STORY_REC.t0 ? Math.round((Date.now() - STORY_REC.t0) / 1000) : 0; }
function stRecTick() {
  const el = document.getElementById("st_rectime");
  if (el && STORY_REC.rec) el.textContent = L("بيسجل · ", "Recording · ") + stRecSec() + "s / " + STORY_REC_MAX_SEC + "s";
  if (STORY_REC.rec && stRecSec() >= STORY_REC_MAX_SEC) stRecStop();
}
function stRecStart() {
  const s = stCur();
  if (!s || !STORY.sel) { toast(L("اختار مكون الأول", "Pick a component first"), "err"); return; }
  if (!storyCan(s, Tenancy.user.id, "write")) { toast(stReason("denied"), "err"); return; }
  if (!stRecSupported()) { toast(L("المتصفح ده مش بيدعم التسجيل", "This browser cannot record audio"), "err"); return; }
  navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
    const id = STORY.sel, sid = STORY.id, rec = new MediaRecorder(stream);
    STORY_REC.rec = rec; STORY_REC.chunks = []; STORY_REC.t0 = Date.now();
    rec.ondataavailable = function (e) { if (e.data && e.data.size) STORY_REC.chunks.push(e.data); };
    rec.onstop = function () {
      stream.getTracks().forEach(function (t) { t.stop(); });
      const sec = stRecSec(), at = Date.now();
      const type = (STORY_REC.chunks[0] && STORY_REC.chunks[0].type) || "audio/webm";
      const blob = new Blob(STORY_REC.chunks, { type: type });
      STORY_REC.chunks = []; STORY_REC.rec = null; STORY_REC.t0 = 0;
      if (STORY_REC.timer) { clearInterval(STORY_REC.timer); STORY_REC.timer = null; }
      trackRead(readFileDataURL(blob).then(function (data) {
        const s2 = stStories().filter(function (x) { return x.id === sid; })[0], r = s2 ? storyRecAttach(s2, id, { data: data, sec: sec, at: at }) : { ok: false, reason: "missing" };
        if (!r.ok) { toast(stReason(r.reason), "err"); renderPage(); return; }
        DB.save(); toast(L("التسجيل اتضاف", "Recording added")); renderPage();
      }).catch(function () { toast(stReason("media"), "err"); renderPage(); }));
    };
    rec.start(); STORY_REC.timer = setInterval(stRecTick, 500); renderPage();
  }).catch(function () { toast(L("محتاج إذن الميكروفون عشان يسجل", "Microphone permission is needed to record"), "err"); });
}
function stRecStop() {
  const rec = STORY_REC.rec; if (!rec) return;
  if (STORY_REC.timer) { clearInterval(STORY_REC.timer); STORY_REC.timer = null; }
  try { rec.stop(); } catch (e) { STORY_REC.rec = null; }
}
function stThumb(s, c) { const im = storyFirstImage(s, c); const au = storyAudio(s, c).length; return (im ? '<img alt="" class="st-thumb" src="' + im + '" style="width:100%;height:84px;object-fit:cover;border-radius:8px;margin-top:6px">' : "") + (au ? '<div class="small muted">♪ ' + au + "</div>" : ""); }
function stOpt(val, label, cur) { return '<option value="' + esc(val) + '"' + (val === cur ? " selected" : "") + ">" + esc(label) + "</option>"; }
function stVal(id) { const el = document.getElementById(id); return el ? el.value : ""; }
function stDownload(name, text) { const b = new Blob([text], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); }

function viewStoryList() {
  const list = stStories();
  const cards = list.length ? '<div class="grid g3">' + list.map((s) => '<div class="card"><div class="card-title">' + esc(s.title) + '</div><div class="card-sub">' + esc(s.components.length + " " + L("مكون", "components") + " · " + s.branches.length + " " + L("فرع", "branches") + " · " + s.versions.length + " " + L("نسخة", "versions")) + '</div><div class="card-sub">' + esc(fmtDate(s.updated)) + '</div><div class="row" style="gap:8px;margin-top:12px"><button class="btn btn-primary btn-sm" data-act="st-open" data-id="' + esc(s.id) + '">' + esc(L("افتح", "Open")) + '</button><button class="btn btn-ghost btn-sm" data-act="st-del" data-id="' + esc(s.id) + '">' + esc(L("احذف", "Delete")) + "</button></div></div>").join("") + "</div>"
    : emptyState(L("مفيش قصص لسه", "No stories yet"), L("ابدأ قصة جديدة أو استورد ملف قصة.", "Start a new story or import a story file."), "book");
  return '<div class="page-head"><div><h1>' + esc(L("وضع القصة", "Story Mode")) + '</h1><p class="sub">' + esc(L("قصة مكتوبة ومرسومة من مكونات منفصلة: شخصيات، أماكن، مشاهد وفصول، مربوطة ومتفرعة.", "A story built from separate components: characters, places, scenes and chapters, linked and branching.")) + "</p></div></div>" +
    card(L("قصة جديدة", "New story"), "", '<div class="row" style="gap:10px;flex-wrap:wrap"><input id="st_title" class="input" style="max-width:300px" placeholder="' + esc(L("عنوان القصة", "Story title")) + '"><button class="btn btn-primary" data-act="st-new">' + esc(L("إنشاء", "Create")) + '</button><span class="spacer"></span><label class="btn btn-ghost" style="cursor:pointer">' + esc(L("استيراد ملف قصة", "Import a story file")) + '<input id="st_import" type="file" accept="application/json,.json" style="display:none"></label></div>') +
    '<div style="margin-top:16px">' + (function () { const u = storyAllStoreUse(list), kb = (n) => Math.round(n / 1024) + " KB"; return '<div class="small muted" id="st_liststore" style="margin:4px 0 12px">' + esc(L("المساحة المستخدمة في المتصفح: ", "Browser storage used: ")) + '<bdi dir="ltr">' + kb(u.used) + " / " + kb(u.budget) + " · " + u.pct + "%</bdi>" + (u.band === "full" ? ' · ' + esc(L("وصلت لحد المتصفح", "the browser store is full")) : u.band === "near" ? ' · ' + esc(L("قربت من الحد", "close to the limit")) : "") + "</div>"; })() + cards + "</div>";
}

function stFiltered(s) {
  const vis = {}; storyBranchView(s, STORY.branch).forEach((c) => { vis[c.id] = true; });
  return storySearch(s, { q: STORY.q, type: STORY.type, tag: STORY.tag, category: STORY.cat }).filter((c) => vis[c.id]);
}
function stComponentsTab(s) {
  const items = stFiltered(s), fac = storyFacets(s), shown = items.slice(0, STORY.limit), w = stCan("write");
  const filters = '<div class="toolbar" style="flex-wrap:wrap;gap:10px"><input id="st_q" class="input search-input" placeholder="' + esc(L("ابحث بالاسم أو النص", "Search name or text")) + '" value="' + esc(STORY.q) + '">' +
    '<select id="st_ftype" aria-label="' + esc(L("تصفية بالنوع", "Filter by type")) + '" class="input" style="max-width:160px"><option value="">' + esc(L("كل الأنواع", "All types")) + "</option>" + STORY_TYPES.map((x) => stOpt(x, stTypeName(x), STORY.type)).join("") + "</select>" +
    '<select id="st_ftag" aria-label="' + esc(L("تصفية بالوسم", "Filter by tag")) + '" class="input" style="max-width:160px"><option value="">' + esc(L("كل الوسوم", "All tags")) + "</option>" + Object.keys(fac.tags).sort().map((x) => stOpt(x, x + " (" + fac.tags[x] + ")", STORY.tag)).join("") + "</select>" +
    '<select id="st_fcat" aria-label="' + esc(L("تصفية بالتصنيف", "Filter by category")) + '" class="input" style="max-width:160px"><option value="">' + esc(L("كل الفئات", "All categories")) + "</option>" + Object.keys(fac.categories).sort().map((x) => stOpt(x, x, STORY.cat)).join("") + "</select>" +
    '<span class="small muted">' + esc(items.length + " / " + s.components.length) + "</span></div>";
  const add = w ? card(L("إضافة مكون", "Add a component"), "", '<div class="row" style="gap:10px;flex-wrap:wrap"><select id="sc_type" aria-label="' + esc(L("نوع المكون", "Component type")) + '" class="input" style="max-width:150px">' + STORY_TYPES.map((x) => stOpt(x, stTypeName(x), "character")).join("") + '</select><input id="sc_name" class="input" style="max-width:220px" placeholder="' + esc(L("الاسم", "Name")) + '"><input id="sc_custom" class="input" style="max-width:150px" placeholder="' + esc(L("نوع مخصص", "Custom type")) + '"><input id="sc_cat" class="input" style="max-width:130px" placeholder="' + esc(L("فئة", "Category")) + '"><input id="sc_tags" class="input" style="max-width:170px" placeholder="' + esc(L("وسوم بفاصلة", "Tags, comma separated")) + '"><button class="btn btn-primary" data-act="st-add">' + esc(L("إضافة", "Add")) + '</button></div><textarea id="sc_body" class="input" rows="2" style="margin-top:10px;width:100%" placeholder="' + esc(L("وصف أو نص", "Description or text")) + '"></textarea>') : "";
  const grid = shown.length ? '<div class="grid g3" id="stGrid">' + shown.map((c) => '<div class="card" draggable="' + (w ? "true" : "false") + '" data-cid="' + esc(c.id) + '" style="' + (c.id === STORY.sel ? "outline:2px solid var(--accent);" : "") + 'cursor:grab"><div class="row-between"><span class="badge b-muted">' + esc(c.type === "custom" && c.customType ? c.customType : stTypeName(c.type)) + '</span><span class="small muted">L' + c.layer + "</span></div>" +
    '<div class="card-title" style="margin-top:8px">' + esc(c.name) + '</div>' + stThumb(s, c) + '<p class="small muted" style="margin:6px 0">' + esc(c.body.slice(0, 90)) + "</p>" +
    '<div class="row" style="gap:5px;flex-wrap:wrap;margin-bottom:8px">' + c.tags.map((x) => '<span class="badge b-muted">' + esc(x) + "</span>").join("") + '</div><div class="row" style="gap:6px"><button class="btn btn-ghost btn-sm" data-act="st-sel" data-id="' + esc(c.id) + '">' + esc(L("تعديل وربط", "Edit and link")) + "</button>" + (w ? '<button class="btn btn-ghost btn-sm" data-act="st-rm" data-id="' + esc(c.id) + '">' + esc(L("حذف", "Delete")) + "</button>" : "") + "</div></div>").join("") + "</div>" +
    (items.length > shown.length ? '<div style="text-align:center;margin-top:12px"><button class="btn btn-ghost" data-act="st-more">' + esc(L("اعرض أكتر", "Show more")) + " (" + (items.length - shown.length) + ")</button></div>" : "") : emptyState(L("مفيش مكونات مطابقة", "No matching components"), "", "book");
  const tools = '<div class="row" style="gap:8px;margin:12px 0;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="st-automerge">' + esc(L("دمج تلقائي للمتكرر", "Auto-merge duplicates")) + '</button><button class="btn btn-ghost btn-sm" data-act="st-exportres">' + esc(L("تصدير النتائج الحالية", "Export these results")) + '</button><label class="btn btn-ghost btn-sm" style="cursor:pointer">' + esc(L("استيراد مكونات", "Import components")) + '<input id="st_importparts" type="file" accept="application/json,.json" style="display:none"></label><span class="small muted">' + esc(L("اسحب مكون وسيبه فوق مكون تاني من نفس النوع لدمجهم.", "Drag a component onto another of the same type to merge them.")) + "</span></div>";
  return filters + tools + add + '<div style="margin-top:16px">' + grid + "</div>" + stSelPanel(s);
}
function stSelPanel(s) {
  const c = storyGet(s, STORY.sel); if (!c) return "";
  const w = stCan("write"), links = storyLinksOf(s, c.id);
  const others = s.components.filter((x) => x.id !== c.id);
  return '<div style="margin-top:16px" id="stPanel">' + card(L("تعديل: ", "Edit: ") + c.name, "",
    '<div class="row" style="gap:10px;flex-wrap:wrap"><input id="se_name" aria-label="' + esc(L("الاسم", "Name")) + '" class="input" style="max-width:220px" value="' + esc(c.name) + '"><select id="se_type" aria-label="' + esc(L("النوع", "Type")) + '" class="input" style="max-width:150px">' + STORY_TYPES.map((x) => stOpt(x, stTypeName(x), c.type)).join("") + '</select><input id="se_cat" class="input" style="max-width:130px" value="' + esc(c.category) + '" placeholder="' + esc(L("فئة", "Category")) + '"><input id="se_tags" aria-label="' + esc(L("الوسوم", "Tags")) + '" class="input" style="max-width:200px" value="' + esc(c.tags.join(", ")) + '"><input id="se_layer" class="input" type="number" style="max-width:90px" value="' + c.layer + '" title="' + esc(L("الطبقة", "Layer")) + '"></div>' +
    '<textarea id="se_body" aria-label="' + esc(L("النص", "Text")) + '" class="input" rows="4" style="margin-top:10px;width:100%">' + esc(c.body) + "</textarea>" +
    (w ? '<div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-primary btn-sm" data-act="st-saveedit">' + esc(L("حفظ التعديل", "Save changes")) + '</button><select id="se_branch" aria-label="' + esc(L("الفرع", "Branch")) + '" class="input" style="max-width:180px">' + s.branches.map((b) => stOpt(b.id, b.name, c.branch)).join("") + '</select><button class="btn btn-ghost btn-sm" data-act="st-tobranch">' + esc(L("انقل للفرع", "Move to branch")) + "</button></div>" : "") +
    stMediaPanel(s, c, w) +
    '<h4 style="margin:16px 0 8px">' + esc(L("الروابط", "Links")) + "</h4>" +
    (links.length ? "<ul class='small'>" + links.map((x) => "<li>" + esc(x.link.kind + " → " + x.other.name + " (" + stTypeName(x.other.type) + ")") + (w ? ' <button class="btn btn-ghost btn-sm" data-act="st-unlink" data-id="' + esc(x.link.id) + '">×</button>' : "") + "</li>").join("") + "</ul>" : '<p class="small muted">' + esc(L("مفيش روابط", "No links")) + "</p>") +
    (w && others.length ? '<div class="row" style="gap:8px;flex-wrap:wrap"><select id="sl_to" aria-label="' + esc(L("اربط بـ", "Link to")) + '" class="input" style="max-width:240px">' + others.map((x) => stOpt(x.id, x.name + " (" + stTypeName(x.type) + ")", "")).join("") + '</select><input id="sl_kind" class="input" style="max-width:160px" placeholder="' + esc(L("نوع الرابط", "Link kind")) + '"><button class="btn btn-ghost btn-sm" data-act="st-link">' + esc(L("اربط", "Link")) + '</button><button class="btn btn-ghost btn-sm" data-act="st-mergeinto">' + esc(L("ادمج المختار هنا", "Merge selected into this")) + "</button></div>" : "")) + "</div>";
}
function stPadCanvases() {
  const ps = stPadState();
  const cvs = ps.layers.map((lay, i) => '<canvas ' + (i === ps.active ? 'id="st_pad" ' : '') + 'data-padcanvas="' + i + '" width="360" height="220" style="position:absolute;inset:0;width:100%;height:100%;border-radius:10px;touch-action:none;cursor:crosshair;pointer-events:' + (i === ps.active ? "auto" : "none") + ';opacity:' + (lay.op == null ? 1 : lay.op) + '"></canvas>').join("");
  return '<div id="st_padWrap" style="position:relative;width:360px;max-width:100%;aspect-ratio:360/220;background:#f4f1ea;border-radius:10px;overflow:hidden">' + cvs + '</div>';
}
function stPadPaintAll() {
  const ps = stPadState();
  document.querySelectorAll("[data-padcanvas]").forEach((cv) => {
    const i = Number(cv.dataset.padcanvas), lay = ps.layers[i];
    if (!lay) return;
    const ctx = cv.getContext("2d");
    ctx.clearRect(0, 0, cv.width, cv.height);
    if (lay.data && lay.visible) ctx.putImageData(lay.data, 0, 0);
  });
  const act = document.getElementById("st_pad");
  if (act) { act.style.pointerEvents = "auto"; act.style.cursor = "crosshair"; }
}
function stPadState() {
  if (!STORY.padState) STORY.padState = { layers: [{ name: L("طبقة", "Layer") + " 1", visible: true, data: null }], active: 0 };
  return STORY.padState;
}
function stPadCommit() {
  const cv = document.getElementById("st_pad"); if (!cv) return;
  const ps = stPadState(), lay = ps.layers[ps.active]; if (!lay) return;
  lay.data = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height);
  if (lay.data.data.some((v, i) => i % 4 === 3 && v > 0)) STORY.padInk = true;
}
function stPadLoad() { stPadPaintAll(); }
function stPadComposite() {
  const cv = document.getElementById("st_pad"), ps = stPadState();
  const out = document.createElement("canvas"); out.width = cv.width; out.height = cv.height;
  const oc = out.getContext("2d");
  const tmp = document.createElement("canvas"); tmp.width = cv.width; tmp.height = cv.height;
  const tc = tmp.getContext("2d");
  ps.layers.forEach((lay) => { if (!lay.visible || !lay.data) return; tc.clearRect(0, 0, tmp.width, tmp.height); tc.putImageData(lay.data, 0, 0); oc.globalAlpha = lay.op == null ? 1 : lay.op; oc.drawImage(tmp, 0, 0); });
  oc.globalAlpha = 1;
  return out;
}
function stPadLayerHTML() {
  const ps = stPadState();
  const chips = ps.layers.map((lay, i) => '<button class="btn btn-ghost btn-sm" data-act="st-padlayer" data-i="' + i + '" style="' + (i === ps.active ? "outline:2px solid #7c5cff" : "") + '" aria-label="' + esc(L("طبقة", "Layer") + " " + (i + 1)) + '">' + esc(lay.name) + '</button><button class="btn btn-ghost btn-sm" data-act="st-padlayervis" data-i="' + i + '" aria-label="' + esc(L("إظهار أو إخفاء", "Show or hide") + " " + (i + 1)) + '">' + (lay.visible ? "👁" : "🚫") + '</button><button class="btn btn-ghost btn-sm" data-act="st-padlayerup" data-i="' + i + '" aria-label="' + esc(L("طلّع فوق", "Raise") + " " + (i + 1)) + '">▲</button><button class="btn btn-ghost btn-sm" data-act="st-padlayerdown" data-i="' + i + '" aria-label="' + esc(L("نزّل تحت", "Lower") + " " + (i + 1)) + '">▼</button>' + (ps.layers.length > 1 ? '<button class="btn btn-ghost btn-sm" data-act="st-padlayerdel" data-i="' + i + '" aria-label="' + esc(L("احذف", "Delete") + " " + (i + 1)) + '">✕</button>' : "")).join("");
  const aop = Math.round(((ps.layers[ps.active] || {}).op == null ? 1 : ps.layers[ps.active].op) * 100);
  setTimeout(stPadPaintAll, 0);
  return '<div class="small muted" style="margin-top:6px">' + esc(L("كل الطبقات الظاهرة بتظهر على اللوحة. الحفظ بيجمع الطبقات الظاهرة.", "Every visible layer shows on the pad. Saving combines the visible layers.")) + '</div><div class="row" id="st_padLayers" style="gap:6px;flex-wrap:wrap;margin-top:8px;align-items:center">' + chips + '<button class="btn btn-ghost btn-sm" data-act="st-padlayeradd" aria-label="' + esc(L("طبقة جديدة", "New layer")) + '">' + esc(L("طبقة جديدة", "New layer")) + '</button></div>' + '<div class="row" style="gap:8px;margin-top:8px;align-items:center"><span class="small muted">' + esc(L("شفافية الطبقة الحالية", "Active layer opacity")) + '</span><input id="st_layop" type="range" min="10" max="100" step="5" value="' + aop + '" aria-label="' + esc(L("شفافية الطبقة الحالية", "Active layer opacity")) + '"><span class="small muted" id="st_layopv">' + aop + '%</span></div>';
}
function stMediaPanel(s, c, w) {
  const st = storyStage(c), staleMix = storyMixStale(c), list = (c.media || []).map((m, i) => '<div class="row" style="gap:8px;align-items:center;margin:6px 0">' + (m.kind === "image" ? '<img alt="" class="st-media" src="' + storyMediaData(s, m) + '" style="height:48px;border-radius:6px">' : '<audio class="st-media" controls preload="none" src="' + storyMediaData(s, m) + '" data-clip="' + esc(JSON.stringify(storyClip(m))) + '" style="height:36px"></audio><canvas class="st-wave" data-h="' + esc(m.hash) + '" width="96" height="26" aria-hidden="true" style="width:96px;height:26px;flex:0 0 auto;border-radius:4px;background:rgba(255,255,255,.06);cursor:ew-resize;touch-action:none"></canvas>') + '<span class="small muted">' + esc(m.name + " · " + Math.round(m.size / 1024) + " KB") + "</span>" + (w && m.kind === "audio" ? (function () { const cp = storyClip(m); return '<span class="small muted">' + esc(L("من", "From")) + '</span><input class="input" id="st_tr' + i + '" type="number" min="0" step="0.1" value="' + cp.start + '" style="max-width:80px" aria-label="' + esc(L("من ثانية", "From second")) + '" title="' + esc(L("من ثانية", "From second")) + '"><span class="small muted">' + esc(L("لـ", "To")) + '</span><input class="input" id="st_te' + i + '" type="number" min="0" step="0.1" value="' + cp.end + '" style="max-width:80px" aria-label="' + esc(L("لثانية", "To second")) + '" title="' + esc(L("لثانية", "To second")) + '"><input id="st_tg' + i + '" type="range" min="0" max="200" step="10" value="' + Math.round(cp.gain * 100) + '" aria-label="' + esc(L("الصوت %", "Volume %")) + '"><span class="small muted" id="st_tgv' + i + '">' + Math.round(cp.gain * 100) + '%</span>' + '<span class="small muted">' + esc(L("تلاشي", "Fade")) + '</span><input class="input" id="st_tf' + i + '" type="number" min="0" max="10" step="0.1" value="' + cp.fadeIn + '" style="max-width:70px" aria-label="' + esc(L("تلاشي ثانية", "Fade seconds")) + '" title="' + esc(L("تلاشي في الأول والآخر، بالثواني", "Fade in and out, in seconds")) + '">'; })() : "") + (w ? '<button class="btn btn-ghost btn-sm" data-act="st-detach" data-i="' + i + '">×</button>' : "") + "</div>").join("");
  return '<h4 style="margin:16px 0 8px">' + esc(L("صور وصوت ورسم", "Images, audio and drawing")) + '</h4>' + (list || '<p class="small muted">' + esc(L("مفيش ملفات", "No files")) + "</p>") +
    (function () { const u = storyStoreBand(s), kb = (n) => Math.round(n / 1024) + " KB"; return '<div class="small muted" id="st_store" style="margin-top:6px">' + esc(L("المساحة المستخدمة في المتصفح: ", "Browser storage used: ")) + '<bdi dir="ltr">' + kb(u.used) + " / " + kb(u.budget) + " · " + u.pct + "%</bdi>" + (u.band === "full" ? ' · ' + esc(L("وصلت لحد المتصفح", "the browser store is full")) : u.band === "near" ? ' · ' + esc(L("قربت من الحد", "close to the limit")) : "") + "</div>"; })() +
    ((c.media || []).some((m) => m.kind === "audio") ? '<div class="small muted" style="margin-top:4px">' + esc(L("اسحب على الموجة تحدد بداية المقطع ونهايته.", "Drag across a waveform to set the clip's start and end.")) + "</div>" : "") +
    (staleMix.length ? '<div class="small" style="margin-top:4px;color:var(--warn,#e0a030)">' + esc(L("المزيج قديم: غيّرت الملفات اللي اتعمل منها. اضغط «دمج المقاطع» تاني.", "A mix is out of date: its source clips changed. Press Mix clips again to update it.")) + "</div>" : "") +
    (w ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><label class="btn btn-ghost btn-sm" style="cursor:pointer">' + esc(L("إضافة صورة أو صوت", "Add image or audio")) + '<input id="se_media" type="file" accept="image/*,audio/*" style="display:none"></label>' + (stRecSupported() ? '<button class="btn btn-ghost btn-sm" data-act="st-rec">' + esc(STORY_REC.rec ? L("وقّف التسجيل", "Stop recording") : L("سجّل صوت", "Record audio")) + '</button><span id="st_rectime" class="small muted"></span>' + ((c.media || []).filter((m) => m.kind === "audio").length > 1 ? '<button class="btn btn-ghost btn-sm" data-act="st-mix"' + (ST_MIXING === c.id ? ' disabled' : '') + '>' + esc(ST_MIXING === c.id ? L("بيدمج…", "Mixing…") : L("دمج المقاطع", "Mix clips")) + '</button>' : '') : '<span class="small muted">' + esc(L("المتصفح ده مش بيدعم التسجيل", "This browser cannot record audio")) + '</span>') + '<span class="small muted">' + esc(L("حتى 4 ملفات، صورة 600 ك.ب وصوت 1.5 م.ب", "Up to 4 files, image 600 KB, audio 1.5 MB")) + "</span></div>" +
    '<div style="margin-top:12px">' + stPadCanvases() + stPadLayerHTML() + '<div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap;align-items:center"><select id="st_tool" class="input" style="max-width:130px" aria-label="' + esc(L("الأداة", "Tool")) + '"><option value="free">' + esc(L("حر", "Freehand")) + '</option><option value="line">' + esc(L("خط", "Line")) + '</option><option value="rect">' + esc(L("مستطيل", "Rectangle")) + '</option><option value="ellipse">' + esc(L("بيضاوي", "Ellipse")) + '</option><option value="text">' + esc(L("نص", "Text")) + '</option><option value="fill">' + esc(L("تلوين", "Fill")) + '</option></select><input id="st_ink" type="color" value="#1a1a2e" title="' + esc(L("اللون", "Colour")) + '"><input id="st_brush" type="range" min="1" max="24" value="4" title="' + esc(L("حجم الفرشاة", "Brush size")) + '"><input id="st_text" class="input" style="max-width:150px" placeholder="' + esc(L("نص على الرسمة", "Text on the drawing")) + '" aria-label="' + esc(L("نص على الرسمة", "Text on the drawing")) + '"><button class="btn btn-ghost btn-sm" data-act="st-padundo">' + esc(L("تراجع", "Undo")) + '</button><button class="btn btn-ghost btn-sm" data-act="st-padredo">' + esc(L("إعادة", "Redo")) + '</button><button class="btn btn-ghost btn-sm" data-act="st-padclear">' + esc(L("امسح", "Clear")) + '</button><button class="btn btn-primary btn-sm" data-act="st-padsave">' + esc(L("احفظ الرسمة كصورة", "Save drawing as image")) + "</button></div></div>" +
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px;align-items:center"><span class="small muted">' + esc(L("مكانه على المسرح %", "Stage position %")) + '</span><input id="se_x" class="input" type="number" min="0" max="100" style="max-width:80px" value="' + st.x + '" title="x"><input id="se_y" class="input" type="number" min="0" max="100" style="max-width:80px" value="' + st.y + '" title="y"><input id="se_w" class="input" type="number" min="5" max="100" style="max-width:80px" value="' + st.w + '" title="' + esc(L("العرض", "Width")) + '"><button class="btn btn-ghost btn-sm" data-act="st-stage">' + esc(L("حفظ المكان", "Save position")) + "</button></div>" : "");
}
function stEditorTab(s) {
  const end = Math.max(10, storyTimelineEnd(s)), layers = storyLayers(s, STORY.branch), w = stCan("write");
  const at = Math.min(STORY.time, end), frame = storyFrameAt(s, at, STORY.branch);
  const bars = layers.length ? layers.map((x) => '<div class="row" style="gap:8px;align-items:center;margin:4px 0"><span class="small muted" style="width:130px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis">L' + x.c.layer + " · " + esc(x.c.name) + '</span><div class="st-track" data-end="' + end + '" style="position:relative;flex:1;height:22px;background:var(--surface-2,#1b2140);border-radius:6px"><div title="' + esc(x.c.name) + '" data-tl="' + esc(x.item.id) + '" data-start="' + x.item.start + '" style="touch-action:none;cursor:grab;position:absolute;inset-inline-start:' + (x.item.start / end * 100) + "%;width:" + Math.max(2, x.item.duration / end * 100) + '%;height:100%;border-radius:6px;background:linear-gradient(90deg,#7545E8,#00C9E8)"></div></div><span class="small muted">' + x.item.start + "–" + (x.item.start + x.item.duration) + "</span>" + (w ? '<button class="btn btn-ghost btn-sm" data-act="st-unplace" data-id="' + esc(x.item.id) + '">×</button>' : "") + "</div>").join("") : '<p class="small muted">' + esc(L("التايم لاين فاضي. حط مكونات عليه من تحت.", "The timeline is empty. Place components on it below.")) + "</p>";
  const place = w ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><select id="tl_c" aria-label="' + esc(L("المكون", "Component")) + '" class="input" style="max-width:240px">' + storyBranchView(s, STORY.branch).map((c) => stOpt(c.id, c.name + " (" + stTypeName(c.type) + ")", STORY.sel)).join("") + '</select><input id="tl_s" class="input" type="number" min="0" style="max-width:90px" value="0" title="' + esc(L("البداية", "Start")) + '"><input id="tl_d" class="input" type="number" min="1" style="max-width:90px" value="5" title="' + esc(L("المدة", "Duration")) + '"><button class="btn btn-primary btn-sm" data-act="st-place">' + esc(L("حطّ على التايم لاين", "Place on timeline")) + "</button></div>" : "";
  const writer = w ? card(L("صندوق الكتابة", "Writing box"), L("اكتب مشهد أو فصل جديد، أو عدّل نص المكون المختار.", "Write a new scene or chapter, or edit the selected component's text."),
    '<div class="row" style="gap:8px;flex-wrap:wrap;margin-bottom:8px"><select id="wr_type" aria-label="' + esc(L("النوع", "Type")) + '" class="input" style="max-width:130px">' + stOpt("scene", stTypeName("scene"), "scene") + stOpt("chapter", stTypeName("chapter"), "scene") + '</select><input id="wr_name" class="input" style="max-width:240px" placeholder="' + esc(L("عنوان", "Title")) + '"></div><textarea id="wr_body" class="input" rows="5" style="width:100%" placeholder="' + esc(L("اكتب هنا...", "Write here...")) + '"></textarea><button class="btn btn-primary btn-sm" style="margin-top:8px" data-act="st-write">' + esc(L("أضف للقصة", "Add to story")) + "</button>") : "";
  const preview = card(L("معاينة", "Preview"), "",
    '<div class="row" style="gap:10px;align-items:center"><input id="st_time" aria-label="' + esc(L("وقت المعاينة", "Preview time")) + '" type="range" min="0" max="' + end + '" step="1" value="' + at + '" style="flex:1"><span class="small muted">t = ' + at + " / " + end + "</span></div>" +
    '<div id="stFrame" style="margin-top:10px;min-height:60px">' + stFrameHTML(s, frame) + '</div><h4 style="margin:14px 0 6px">' + esc(L("النص المكتوب", "Written text")) + '</h4><pre class="small" id="stText" style="white-space:pre-wrap;margin:0;font-family:inherit">' + esc(storyText(s, STORY.branch) || L("لسه مفيش مشاهد أو فصول", "No scenes or chapters yet")) + "</pre>");
  return writer + '<div style="margin-top:16px">' + card(L("التايم لاين والطبقات", "Timeline and layers"), L("الطبقة الأقل بتترسم الأول. غيّر طبقة المكون من شاشة التعديل.", "Lower layers draw first. Change a component's layer in its edit panel."), bars + place) + '</div><div style="margin-top:16px">' + preview + "</div>";
}
function stFrameHTML(s, frame) {
  const stage = '<div class="st-stage" style="position:relative;aspect-ratio:16/9;width:100%;max-width:640px;background:linear-gradient(160deg,#0b1230,#17204a);border-radius:12px;overflow:hidden;border:1px solid var(--border,#26305f)">' + frame.map((x, i) => { const g = storyStage(x.c), im = storyFirstImage(s, x.c); return '<div class="st-actor" data-actor="' + esc(x.c.id) + '" style="position:absolute;left:' + g.x + "%;top:" + g.y + "%;width:" + g.w + "%;transform:translate(-50%,-50%);z-index:" + (i + 1) + ';text-align:center">' + (im ? '<img alt="' + esc(x.c.name) + '" src="' + im + '" style="width:100%;display:block;border-radius:6px">' : '<div style="background:rgba(117,69,232,.55);border-radius:8px;padding:4px 6px;font-size:12px;line-height:1.3">' + esc(x.c.name) + "</div>") + "</div>"; }).join("") + "</div>";
  const audio = frame.reduce((a, x) => a.concat(storyAudio(s, x.c).map((m) => '<div class="row" style="gap:8px;align-items:center;margin-top:6px"><span class="small muted">' + esc(x.c.name) + '</span><audio controls preload="none" src="' + m.data + '" style="height:32px"></audio></div>')), []).join("");
  if (!frame.length) return stage + '<p class="small muted">' + esc(L("مفيش حاجة على الشاشة في اللحظة دي", "Nothing on screen at this moment")) + "</p>";
  return stage + audio + frame.map((x) => '<div class="card" style="margin:6px 0;padding:10px"><b>' + esc(x.c.name) + '</b> <span class="small muted">' + esc(stTypeName(x.c.type) + " · L" + x.c.layer) + "</span>" + (x.c.body ? '<div class="small">' + esc(x.c.body.slice(0, 160)) + "</div>" : "") + "</div>").join("");
}
function stBranchesTab(s) {
  const tree = storyBranchTree(s), w = stCan("write");
  return card(L("الفروع", "Branches"), L("كل خط قصة ممكن يتفرع لأكتر من فرع، وكل فرع ممكن يتفرع.", "Every storyline can split into several branches, and each branch can split again."),
    '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("الفرع", "Branch")) + "</th><th>" + esc(L("مكونات", "Components")) + "</th><th>" + esc(L("بيتفرع من", "Splits from")) + "</th><th></th></tr></thead><tbody>" +
    tree.map((x) => { const f = x.branch.from ? storyGet(s, x.branch.from) : null; return "<tr><td style='padding-inline-start:" + (12 + x.depth * 22) + "px'><b>" + esc(x.branch.name) + (x.branch.id === STORY.branch ? " ✓" : "") + "</b></td><td>" + x.count + "</td><td>" + esc(f ? f.name : "—") + '</td><td><button class="btn btn-ghost btn-sm" data-act="st-viewbranch" data-id="' + esc(x.branch.id) + '">' + esc(L("اعرض", "View")) + "</button>" + (w && x.branch.id !== "main" ? ' <button class="btn btn-ghost btn-sm" data-act="st-rmbranch" data-id="' + esc(x.branch.id) + '">' + esc(L("احذف", "Delete")) + "</button>" : "") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
    (w ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:14px"><input id="sb_name" class="input" style="max-width:220px" placeholder="' + esc(L("اسم الفرع", "Branch name")) + '"><select id="sb_parent" aria-label="' + esc(L("الفرع الأصل", "Parent branch")) + '" class="input" style="max-width:200px">' + s.branches.map((b) => stOpt(b.id, b.name, STORY.branch)).join("") + '</select><select id="sb_from" aria-label="' + esc(L("ابدأ من", "Start from")) + '" class="input" style="max-width:220px"><option value="">' + esc(L("من غير نقطة تفرع", "No split point")) + "</option>" + s.components.filter((c) => c.type === "scene" || c.type === "chapter").map((c) => stOpt(c.id, c.name, "")).join("") + '</select><button class="btn btn-primary btn-sm" data-act="st-addbranch">' + esc(L("إضافة فرع", "Add branch")) + "</button></div>" : ""));
}
function stVersionsTab(s) {
  const w = stCan("write"), vs = s.versions.slice().reverse();
  return card(L("الإصدارات", "Versions"), L("خد نسخة قبل أي تغيير كبير. الرجوع لنسخة بيحفظ الحالة الحالية الأول، فتقدر تتراجع.", "Save a copy before a big change. Restoring saves the current state first, so you can undo it."),
    (w ? '<div class="row" style="gap:8px;margin-bottom:14px"><input id="sv_label" class="input" style="max-width:260px" placeholder="' + esc(L("اسم النسخة", "Version label")) + '"><button class="btn btn-primary btn-sm" data-act="st-snap">' + esc(L("احفظ نسخة", "Save version")) + "</button></div>" : "") +
    (vs.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("التاريخ", "Date")) + "</th><th>" + esc(L("الاسم", "Label")) + "</th><th>" + esc(L("الفرق عن الحالي", "Change from now")) + "</th><th></th></tr></thead><tbody>" + vs.map((v) => { const d = storyDiff(s, v.id); return "<tr><td>" + esc(new Date(v.at).toLocaleString(isAr() ? "ar-EG" : "en-GB")) + "</td><td>" + esc(v.label || "—") + "</td><td class='small'>+" + d.added.length + " / −" + d.removed.length + " / ~" + d.changed.length + "</td><td>" + (w ? '<button class="btn btn-ghost btn-sm" data-act="st-restore" data-id="' + esc(v.id) + '">' + esc(L("ارجع لها", "Restore")) + "</button>" : "") + "</td></tr>"; }).join("") + "</tbody></table></div>" : '<p class="small muted">' + esc(L("مفيش نسخ محفوظة", "No saved versions")) + "</p>"));
}
function stLibraryTab(s) {
  const w = stCan("write");
  return card(L("مكتبة المحتوى الجاهز", "Ready content library"), L("قوالب بداية مكتوبة لـ NEXORA. أضفها وعدّل عليها زي أي مكون. مش محتوى مرخّص من حد.", "Starter templates written for NEXORA. Add them and edit them like any component. Not third-party content."),
    '<div class="grid g3">' + STORY_LIB.map((x, i) => '<div class="card"><span class="badge b-muted">' + esc(stTypeName(x.type)) + '</span><div class="card-title" style="margin-top:8px">' + esc(L(x.ar, x.en)) + '</div><p class="small muted">' + esc(L(x.bar, x.ben)) + "</p>" + (w ? '<button class="btn btn-ghost btn-sm" data-act="st-lib" data-i="' + i + '">' + esc(L("أضف للقصة", "Add to story")) + "</button>" : "") + "</div>").join("") + "</div>");
}
function stMembersTab(s) {
  const mine = Tenancy.user.id, can = storyCan(s, mine, "manage"), roleName = { owner: ["مالك", "Owner"], editor: ["محرر", "Editor"], viewer: ["قارئ", "Viewer"] };
  return card(L("الأعضاء والصلاحيات", "Members and permissions"), L("الصلاحيات بتتطبق محليًا على القصة. تعدد المستخدمين الحقيقي (حسابات ومزامنة) محتاج سيرفر.", "Permissions are enforced locally per story. Real multi-user (accounts and sync) needs a server."),
    '<div class="table-wrap"><table class="tbl"><thead><tr><th>' + esc(L("المستخدم", "User")) + "</th><th>" + esc(L("الدور", "Role")) + "</th></tr></thead><tbody>" + (s.members.length ? s.members.map((m) => "<tr><td>" + esc(m.user) + (m.user === mine ? " (" + L("أنت", "you") + ")" : "") + "</td><td>" + esc(L(roleName[m.role][0], roleName[m.role][1])) + "</td></tr>").join("") : '<tr><td colspan="2" class="small muted">' + esc(L("القصة من غير قائمة أعضاء: متاحة لأي حد على المتصفح ده.", "This story has no member list: open to whoever uses this browser.")) + "</td></tr>") + "</tbody></table></div>" +
    (can ? '<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:14px"><input id="sm_user" class="input" style="max-width:220px" placeholder="' + esc(L("معرّف المستخدم", "User id")) + '"><select id="sm_role" aria-label="' + esc(L("الدور", "Role")) + '" class="input" style="max-width:140px">' + Object.keys(roleName).map((r) => stOpt(r, L(roleName[r][0], roleName[r][1]), "editor")).join("") + '</select><button class="btn btn-primary btn-sm" data-act="st-invite">' + esc(L("أضف أو غيّر الدور", "Add or change role")) + "</button></div>" : ""));
}
function viewStory() {
  const s = stCur(); if (!s) { STORY.id = ""; return viewStoryList(); }
  const tabs = [["components", L("المكونات", "Components")], ["editor", L("المحرر", "Editor")], ["branches", L("الفروع", "Branches")], ["versions", L("الإصدارات", "Versions")], ["library", L("المكتبة", "Library")], ["members", L("الأعضاء", "Members")]];
  const body = { components: stComponentsTab, editor: stEditorTab, branches: stBranchesTab, versions: stVersionsTab, library: stLibraryTab, members: stMembersTab }[STORY.tab](s);
  const hlt = storyHealth(s);
  return '<div class="page-head"><div><h1>' + esc(s.title) + '</h1><p class="sub">' + esc(s.components.length + " " + L("مكون", "components") + " · " + s.links.length + " " + L("رابط", "links") + " · " + L("الفرع: ", "Branch: ") + ((storyBranchGet(s, STORY.branch) || {}).name || "main") + (hlt.ok ? "" : " · " + L("فيه روابط مكسورة", "broken references found"))) + '</p></div><div class="page-actions"><button class="btn btn-ghost" data-act="st-back">' + esc(L("كل القصص", "All stories")) + '</button><button class="btn btn-ghost" data-act="st-export">' + esc(L("تصدير القصة", "Export story")) + "</button></div></div>" +
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:16px">' + tabs.map((x) => '<button class="btn ' + (STORY.tab === x[0] ? "btn-primary" : "btn-ghost") + ' btn-sm" data-act="st-tab" data-id="' + x[0] + '">' + esc(x[1]) + "</button>").join("") + "</div>" + body;
}
function viewStoryMode() { const html = STORY.id && stCur() ? viewStory() : viewStoryList(); setTimeout(stDrawWaves, 30); return html; }

function stDo(r, okMsg) { if (r && r.ok === false) { toast(stReason(r.reason), "err"); return false; } DB.save(); if (okMsg) toast(okMsg); renderPage(); return true; }
document.addEventListener("click", (e) => {
  const el = e.target.closest ? e.target.closest("[data-act^='st-']") : null; if (!el) return;
  const act = el.dataset.act, id = el.dataset.id, s = stCur();
  if (act === "st-new") { const n = storyNew(stVal("st_title") || L("قصة جديدة", "New story"), Tenancy.user.id); n.company_id = DB.data.company && DB.data.company.id; stStories().push(n); STORY.id = n.id; STORY.tab = "components"; STORY.branch = "main"; STORY.sel = ""; stSave(); return; }
  if (act === "st-open") { STORY.id = id; STORY.tab = "components"; STORY.branch = "main"; STORY.sel = ""; renderPage(); return; }
  if (act === "st-back") { STORY.id = ""; renderPage(); return; }
  if (act === "st-del") { if (!window.confirm(L("تحذف القصة كلها؟", "Delete the whole story?"))) return; DB.data.stories = stStories().filter((x) => x.id !== id); stSave(); return; }
  if (!s) return;
  const w = (a) => { if (!storyCan(s, Tenancy.user.id, a || "write")) { toast(stReason("denied"), "err"); return false; } return true; };
  if (act === "st-tab") { STORY.tab = id; renderPage(); return; }
  if (act === "st-sel") { STORY.sel = id; renderPage(); const p = document.getElementById("stPanel"); if (p && p.scrollIntoView) p.scrollIntoView({ block: "nearest" }); return; }
  if (act === "st-more") { STORY.limit += 60; renderPage(); return; }
  if (act === "st-export") { if (!w("export")) return; stDownload("story-" + s.id + ".json", storyExport(s)); return; }
  if (act === "st-exportres") { if (!w("export")) return; stDownload("story-parts-" + s.id + ".json", storyExport(s, { ids: stFiltered(s).map((c) => c.id) })); return; }
  if (!w()) return;
  if (act === "st-add") { stDo(storyAddComponent(s, { type: stVal("sc_type"), name: stVal("sc_name"), customType: stVal("sc_custom"), category: stVal("sc_cat"), tags: stVal("sc_tags"), body: stVal("sc_body"), branch: STORY.branch }), L("اتضاف", "Added")); return; }
  if (act === "st-rm") { storyRemoveComponent(s, id); if (STORY.sel === id) STORY.sel = ""; stDo({}, L("اتحذف", "Deleted")); return; }
  if (act === "st-saveedit") { stDo(storyUpdateComponent(s, STORY.sel, { name: stVal("se_name"), type: stVal("se_type"), category: stVal("se_cat"), tags: stVal("se_tags"), layer: stVal("se_layer"), body: stVal("se_body") }), L("اتحفظ", "Saved")); return; }
  if (act === "st-tobranch") { stDo(storyMoveToBranch(s, STORY.sel, stVal("se_branch"))); return; }
  if (act === "st-link") { stDo(storyLink(s, STORY.sel, stVal("sl_to"), stVal("sl_kind")), L("اتربط", "Linked")); return; }
  if (act === "st-unlink") { stDo(storyUnlink(s, id)); return; }
  if (act === "st-mergeinto") { storySnapshot(s, "before merge"); stDo(storyMerge(s, STORY.sel, stVal("sl_to")), L("اندمجوا", "Merged")); return; }
  if (act === "st-automerge") { storySnapshot(s, "before auto-merge"); const r = storyAutoMerge(s); stDo({}, r.merged + " " + L("دمج", "merged")); return; }
  if (act === "st-lib") { const x = STORY_LIB[Number(el.dataset.i)]; if (x) stDo(storyAddComponent(s, { type: x.type, name: L(x.ar, x.en), tags: x.tags, body: L(x.bar, x.ben), branch: STORY.branch }), L("اتضاف", "Added")); return; }
  if (act === "st-place") { stDo(storyPlace(s, stVal("tl_c"), stVal("tl_s"), stVal("tl_d"))); return; }
  if (act === "st-unplace") { stDo(storyUnplace(s, id)); return; }
  if (act === "st-write") { const r = storyAddComponent(s, { type: stVal("wr_type"), name: stVal("wr_name"), body: stVal("wr_body"), branch: STORY.branch }); if (r.ok) { const end = storyTimelineEnd(s); storyPlace(s, r.component.id, end, 5); } stDo(r, L("اتضاف", "Added")); return; }
  if (act === "st-detach") { stDo(storyDetach(s, STORY.sel, Number(el.dataset.i))); return; }
  if (act === "st-stage") { stDo(storySetStage(s, STORY.sel, stVal("se_x"), stVal("se_y"), stVal("se_w")), L("اتحفظ", "Saved")); return; }
  if (act === "st-padlayeradd") { stPadCommit(); const ps = stPadState(); ps.layers.push({ name: L("طبقة", "Layer") + " " + (ps.layers.length + 1), visible: true, data: null }); ps.active = ps.layers.length - 1; STORY.padHist = []; renderPage(); stPadLoad(); return; }
  if (act === "st-padlayer") { stPadCommit(); const ps = stPadState(); ps.active = Math.max(0, Math.min(ps.layers.length - 1, Number(el.dataset.i) || 0)); STORY.padHist = []; renderPage(); stPadLoad(); return; }
  if (act === "st-padlayervis") { stPadCommit(); const ps = stPadState(), li = Number(el.dataset.i) || 0; if (ps.layers[li]) ps.layers[li].visible = !ps.layers[li].visible; renderPage(); stPadLoad(); return; }
  if (act === "st-padlayerdel") { stPadCommit(); const ps = stPadState(); if (ps.layers.length > 1) { ps.layers.splice(Number(el.dataset.i) || 0, 1); ps.active = Math.min(ps.active, ps.layers.length - 1); } STORY.padHist = []; renderPage(); stPadLoad(); return; }
  if (act === "st-padlayerup" || act === "st-padlayerdown") { stPadCommit(); const ps = stPadState(), i = Number(el.dataset.i) || 0, j = act === "st-padlayerup" ? i + 1 : i - 1; if (ps.layers[i] && ps.layers[j]) { const t = ps.layers[i]; ps.layers[i] = ps.layers[j]; ps.layers[j] = t; if (ps.active === i) ps.active = j; else if (ps.active === j) ps.active = i; } STORY.padHist = []; renderPage(); stPadLoad(); return; }
  if (act === "st-padundo") { const cv = document.getElementById("st_pad"), h = STORY.padHist || []; if (cv && h.length) { STORY.padRedo = STORY.padRedo || []; STORY.padRedo.push(cv.getContext("2d").getImageData(0, 0, cv.width, cv.height)); if (STORY.padRedo.length > 20) STORY.padRedo.shift(); cv.getContext("2d").putImageData(h.pop(), 0, 0); STORY.padInk = h.length > 0; stPadCommit(); } return; }
  if (act === "st-padredo") { const cv = document.getElementById("st_pad"), r = STORY.padRedo || []; if (cv && r.length) { STORY.padHist = STORY.padHist || []; STORY.padHist.push(cv.getContext("2d").getImageData(0, 0, cv.width, cv.height)); if (STORY.padHist.length > 20) STORY.padHist.shift(); cv.getContext("2d").putImageData(r.pop(), 0, 0); STORY.padInk = true; stPadCommit(); } return; }
  if (act === "st-padclear") { STORY.padHist = []; STORY.padRedo = []; const cv = document.getElementById("st_pad"); if (cv) cv.getContext("2d").clearRect(0, 0, cv.width, cv.height); STORY.padInk = false; stPadCommit(); return; }
  if (act === "st-padsave") { const cv = document.getElementById("st_pad"); if (!cv || !STORY.padInk) { toast(L("ارسم حاجة الأول", "Draw something first"), "err"); return; } stDo(storyAttach(s, STORY.sel, { name: "drawing.png", data: stPadComposite().toDataURL("image/png") }), L("اتحفظت الرسمة", "Drawing saved")); STORY.padInk = false; stPadLoad(); return; }
  if (act === "st-viewbranch") { STORY.branch = id; renderPage(); return; }
  if (act === "st-addbranch") { stDo(storyAddBranch(s, stVal("sb_name"), stVal("sb_parent"), stVal("sb_from")), L("اتضاف فرع", "Branch added")); return; }
  if (act === "st-rmbranch") { if (STORY.branch === id) STORY.branch = "main"; stDo(storyRemoveBranch(s, id)); return; }
  if (act === "st-mix") { stMixClips(stCur(), storyGet(stCur(), STORY.sel)); return; }
  if (act === "st-rec") { if (STORY_REC.rec) stRecStop(); else stRecStart(); return; }
  if (act === "st-snap") { stDo(storySnapshot(s, stVal("sv_label")), L("اتحفظت نسخة", "Version saved")); return; }
  if (act === "st-restore") { stDo(storyRestore(s, id), L("اترجعت النسخة", "Version restored")); return; }
  if (act === "st-invite") { const r = storyInvite(s, Tenancy.user.id, stVal("sm_user").trim(), stVal("sm_role")); if (!stVal("sm_user").trim()) { toast(stReason("name"), "err"); return; } stDo(r); return; }
});
function stClipOf(el) { try { return JSON.parse(el.dataset.clip || "{}"); } catch (e) { return {}; } }
var ST_FADE_RAF = 0, ST_FADE_EL = null;
function stClipWin(el) {
  const c = stClipOf(el), start = Number(c.start) || 0, end = Number(c.end) || 0;
  const dur = isFinite(el.duration) ? el.duration : 0;
  const win = end > 0 ? end - start : (dur > start ? dur - start : 0);
  return { c: c, start: start, win: win };
}
function stFadeTick() {
  const el = ST_FADE_EL;
  if (!el) { ST_FADE_RAF = 0; return; }
  if (el.paused || el.ended) { ST_FADE_RAF = 0; return; }
  const w = stClipWin(el);
  el.volume = Math.min(1, Math.max(0, storyGainAt(w.c, Math.max(0, el.currentTime - w.start), w.win)));
  ST_FADE_RAF = requestAnimationFrame(stFadeTick);
}
function stFadeStart(el) {
  ST_FADE_EL = el;
  const w = stClipWin(el);
  el.volume = Math.min(1, Math.max(0, storyGainAt(w.c, 0, w.win)));
  if (!ST_FADE_RAF) ST_FADE_RAF = requestAnimationFrame(stFadeTick);
}
document.addEventListener("play", function (e) {
  const el = e.target; if (!el || el.tagName !== "AUDIO" || !el.dataset.clip) return;
  const c = stClipOf(el);
  if (Number(c.start) > 0 && el.currentTime < Number(c.start) - 0.05) el.currentTime = Number(c.start);
  stFadeStart(el);
}, true);
document.addEventListener("pause", function (e) {
  const el = e.target; if (!el || el.tagName !== "AUDIO" || !el.dataset.clip) return;
  if (ST_FADE_EL === el) { ST_FADE_EL = null; if (ST_FADE_RAF) { cancelAnimationFrame(ST_FADE_RAF); ST_FADE_RAF = 0; } }
}, true);
document.addEventListener("timeupdate", function (e) {
  const el = e.target; if (!el || el.tagName !== "AUDIO" || !el.dataset.clip) return;
  const c = stClipOf(el), end = Number(c.end) || 0;
  if (end > 0 && el.currentTime >= end) { el.pause(); el.currentTime = end; }
}, true);
document.addEventListener("seeked", function (e) {
  const el = e.target; if (!el || el.tagName !== "AUDIO" || !el.dataset.clip) return;
  const c = stClipOf(el), start = Number(c.start) || 0;
  if (start > 0 && el.currentTime < start) el.currentTime = start;
}, true);
document.addEventListener("change", (e) => {
  const el = e.target; if (!el || !el.id) return;
  if (el.id === "st_ftype") { STORY.type = el.value; STORY.limit = 60; renderPage(); }
  else if (el.id === "st_ftag") { STORY.tag = el.value; STORY.limit = 60; renderPage(); }
  else if (el.id === "st_fcat") { STORY.cat = el.value; STORY.limit = 60; renderPage(); }
  else if (el.id === "se_media") {
    const f = el.files && el.files[0], s = stCur(); if (!f || !s || !STORY.sel) return;
    if (!storyCan(s, Tenancy.user.id, "write")) { toast(stReason("denied"), "err"); return; }
    trackRead(readFileDataURL(f).then((data) => { const r = storyAttach(s, STORY.sel, { name: f.name, data: data }); if (!r.ok) { toast(stReason(r.reason), "err"); return; } DB.save(); toast(L("اتضاف الملف", "File added")); renderPage(); }).catch(() => toast(stReason("read"), "err")));
  } else if (/^st_t(?:r|e|g|f)\d+$/.test(el.id)) {
    const s = stCur(), i = Number(el.id.replace(/^st_t(?:r|e|g|f)/, "")); if (!s) return;
    if (!storyCan(s, Tenancy.user.id, "write")) { toast(stReason("denied"), "err"); return; }
    const num = (id) => { const n = document.getElementById(id); return n ? n.value : ""; };
    const r = storyClipSet(s, STORY.sel, i, { start: num("st_tr" + i), end: num("st_te" + i), gain: Number(num("st_tg" + i)) / 100, fadeIn: num("st_tf" + i), fadeOut: num("st_tf" + i) });
    if (!r.ok) { toast(stReason(r.reason), "err"); return; }
    DB.save(); renderPage();
  } else if (el.id === "st_import" || el.id === "st_importparts") {
    const f = el.files && el.files[0]; if (!f) return; const parts = el.id === "st_importparts";
    trackRead(readFileText(f).then((txt) => {
      const r = storyImport(txt); if (!r.ok) { toast(L("الملف مش قصة صالحة", "Not a valid story file"), "err"); return; }
      const cur = stCur();
      if (parts && cur) {
        const idmap = {}; r.story.components.forEach((c) => { const a = storyAddComponent(cur, c); a.component.branch = "main"; idmap[c.id] = a.component.id; });
        r.story.links.forEach((l) => storyLink(cur, idmap[l.from], idmap[l.to], l.kind));
        DB.save(); toast(r.imported + " " + L("مكون اتستورد", "components imported")); renderPage();
      } else { r.story.company_id = DB.data.company && DB.data.company.id; r.story.members = [{ user: Tenancy.user.id, role: "owner" }]; stStories().push(r.story); STORY.id = r.story.id; DB.save(); toast(r.imported + " " + L("مكون اتستورد", "components imported")); renderPage(); }
    }).catch(() => toast(L("الملف مش قصة صالحة", "Not a valid story file"), "err")));
  }
});
document.addEventListener("input", (e) => {
  const el = e.target; if (!el || !el.id) return;
  if (el.id === "st_q") { STORY.q = el.value; STORY.limit = 60; renderPage("st_q"); }
  else if (el.id === "st_layop") {
    const ps = stPadState(), lay = ps.layers[ps.active]; if (!lay) return;
    lay.op = Math.max(0.1, Math.min(1, (Number(el.value) || 100) / 100));
    const v = document.getElementById("st_layopv"); if (v) v.textContent = Math.round(lay.op * 100) + "%";
    document.querySelectorAll("[data-padcanvas]").forEach((cv) => { const l = ps.layers[Number(cv.dataset.padcanvas)]; if (l) cv.style.opacity = l.op == null ? 1 : l.op; });
  }
  else if (el.id === "st_time") {
    const s = stCur(); if (!s) return; STORY.time = Number(el.value) || 0;
    const f = document.getElementById("stFrame"); if (f) f.innerHTML = stFrameHTML(s, storyFrameAt(s, STORY.time, STORY.branch));
  }
});
document.addEventListener("dragstart", (e) => { const c = e.target.closest && e.target.closest("[data-cid]"); if (!c) return; STORY.drag = c.dataset.cid; try { e.dataTransfer.setData("text/plain", STORY.drag); e.dataTransfer.effectAllowed = "move"; } catch (x) {} });
document.addEventListener("dragover", (e) => { if (STORY.drag && e.target.closest && e.target.closest("[data-cid]")) e.preventDefault(); });
document.addEventListener("drop", (e) => {
  const t = e.target.closest && e.target.closest("[data-cid]"); const s = stCur(); if (!t || !s || !STORY.drag) return;
  e.preventDefault(); const from = STORY.drag; STORY.drag = "";
  if (!storyCan(s, Tenancy.user.id, "write")) { toast(stReason("denied"), "err"); return; }
  if (from === t.dataset.cid) return;
  storySnapshot(s, "before merge");
  const r = storyMerge(s, t.dataset.cid, from);
  if (!r.ok) { s.versions.pop(); toast(stReason(r.reason), "err"); return; }
  DB.save(); toast(L("اندمجوا", "Merged")); renderPage();
});

document.addEventListener("pointerdown", (e) => {
  const cv = e.target && e.target.id === "st_pad" ? e.target : null;
  if (cv) {
    const r = cv.getBoundingClientRect(), k = cv.width / r.width, ctx = cv.getContext("2d");
    STORY.pad = { cv, ctx, k, rx: r.left, ry: r.top }; STORY.padRedo = []; STORY.padHist = STORY.padHist || []; STORY.padHist.push(ctx.getImageData(0, 0, cv.width, cv.height)); if (STORY.padHist.length > 20) STORY.padHist.shift(); STORY.pad.tool = stVal("st_tool") || "free"; STORY.pad.x0 = (e.clientX - r.left) * k; STORY.pad.y0 = (e.clientY - r.top) * k; STORY.pad.snap = STORY.padHist[STORY.padHist.length - 1]; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = stVal("st_ink") || "#1a1a2e"; ctx.lineWidth = Number(stVal("st_brush")) || 4;
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k;
    if (STORY.pad.tool === "fill") {
      const W = cv.width, H = cv.height, sx = Math.round(x), sy = Math.round(y);
      if (sx >= 0 && sy >= 0 && sx < W && sy < H) {
        const img = ctx.getImageData(0, 0, W, H), d = img.data, si = (sy * W + sx) * 4;
        const tc = [d[si], d[si + 1], d[si + 2], d[si + 3]], hx = String(ctx.strokeStyle || "#1a1a2e").replace("#", "");
        const r = parseInt(hx.slice(0, 2), 16) || 0, g = parseInt(hx.slice(2, 4), 16) || 0, bl = parseInt(hx.slice(4, 6), 16) || 0;
        if (!(tc[0] === r && tc[1] === g && tc[2] === bl && tc[3] === 255)) {
          const seen = new Uint8Array(W * H), stack = [[sx, sy]];
          while (stack.length) {
            const pt = stack.pop(), px = pt[0], py = pt[1];
            if (px < 0 || py < 0 || px >= W || py >= H) continue;
            const p = py * W + px;
            if (seen[p]) continue;
            seen[p] = 1;
            const i = p * 4;
            if (d[i] !== tc[0] || d[i + 1] !== tc[1] || d[i + 2] !== tc[2] || d[i + 3] !== tc[3]) continue;
            d[i] = r; d[i + 1] = g; d[i + 2] = bl; d[i + 3] = 255;
            stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
          }
          ctx.putImageData(img, 0, 0);
        }
      }
      STORY.pad = null; STORY.padInk = true; stPadCommit(); return;
    }
    if (STORY.pad.tool === "text") { const tb = document.getElementById("st_text"), tx = tb ? String(tb.value || "").trim() : ""; if (tx) { ctx.font = "600 " + ((Number(stVal("st_brush")) || 4) * 4 + 8) + "px system-ui, sans-serif"; ctx.fillStyle = ctx.strokeStyle; ctx.textBaseline = "middle"; ctx.direction = "ltr"; ctx.textAlign = "left"; ctx.fillText(tx, x, y); } STORY.pad = null; STORY.padInk = true; stPadCommit(); return; }
    ctx.beginPath(); ctx.moveTo(x, y); if (STORY.pad.tool === "free") { ctx.lineTo(x + 0.01, y + 0.01); ctx.stroke(); } STORY.padInk = true; return;
  }
  const actor = e.target.closest && e.target.closest(".st-actor");
  if (actor) { const sg = actor.parentNode, r = sg.getBoundingClientRect(), s0 = stCur(); if (s0 && storyCan(s0, Tenancy.user.id, "write")) { STORY.act = { el: actor, id: actor.dataset.actor, r, x: null, y: null }; e.preventDefault(); return; } }
  const bar = e.target.closest && e.target.closest("[data-tl]");
  if (bar) { const tr = bar.parentNode; STORY.bar = { bar, id: bar.dataset.tl, x0: e.clientX, start0: Number(bar.dataset.start), w: tr.getBoundingClientRect().width, end: Number(tr.dataset.end) || 10, moved: false, start: Number(bar.dataset.start) }; e.preventDefault(); }
});
document.addEventListener("pointermove", (e) => {
  if (STORY.pad) { const p = STORY.pad, x = (e.clientX - p.rx) * p.k, y = (e.clientY - p.ry) * p.k; if (p.tool === "free") { p.ctx.lineTo(x, y); p.ctx.stroke(); return; } p.ctx.putImageData(p.snap, 0, 0); p.ctx.beginPath(); if (p.tool === "line") { p.ctx.moveTo(p.x0, p.y0); p.ctx.lineTo(x, y); } else if (p.tool === "rect") p.ctx.rect(Math.min(p.x0, x), Math.min(p.y0, y), Math.abs(x - p.x0), Math.abs(y - p.y0)); else p.ctx.ellipse((p.x0 + x) / 2, (p.y0 + y) / 2, Math.max(0.5, Math.abs(x - p.x0) / 2), Math.max(0.5, Math.abs(y - p.y0) / 2), 0, 0, Math.PI * 2); p.ctx.stroke(); return; }
  if (STORY.act) { const a = STORY.act; a.x = Math.round(Math.min(100, Math.max(0, (e.clientX - a.r.left) / a.r.width * 100))); a.y = Math.round(Math.min(100, Math.max(0, (e.clientY - a.r.top) / a.r.height * 100))); a.el.style.left = a.x + "%"; a.el.style.top = a.y + "%"; return; }
  const b = STORY.bar; if (!b) return;
  const dir = document.documentElement.getAttribute("dir") === "rtl" ? -1 : 1;
  const dt = Math.round((e.clientX - b.x0) * dir / Math.max(1, b.w) * b.end); const st = Math.max(0, b.start0 + dt);
  if (st !== b.start) { b.start = st; b.moved = true; b.bar.style.insetInlineStart = (st / b.end * 100) + "%"; }
});
document.addEventListener("pointerup", () => {
  if (STORY.pad) { STORY.pad = null; stPadCommit(); return; }
  if (STORY.act) { const a = STORY.act; STORY.act = null; const s1 = stCur(); if (a.x !== null && s1) { const c1 = (s1.components || []).find((c) => c.id === a.id), g = c1 ? storyStage(c1) : { w: 20 }; stDo(storySetStage(s1, a.id, a.x, a.y, g.w), L("اتحفظ", "Saved")); } return; }
  const b = STORY.bar; STORY.bar = null; if (!b) return;
  const s = stCur(); if (b.moved && s && storyCan(s, Tenancy.user.id, "write")) { storyMoveItem(s, b.id, b.start); DB.save(); renderPage(); }
});
