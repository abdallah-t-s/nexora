/* ---- docx.js ---- */
var DOCX = (function () {
  const MAX_CHARS = 200000;   /* one document */
  const MAX_FILES = 40;       /* the whole library */
  const KINDS = { md: "md", markdown: "md", txt: "txt", text: "txt", csv: "csv", tsv: "csv", json: "json", log: "txt" };

  function ext(name) {
    const m = /\.([A-Za-z0-9]+)\s*$/.exec(String(name || ""));
    return m ? m[1].toLowerCase() : "";
  }
  function kind(name) {
    const e = ext(name);
    return KINDS[e] || "other";
  }
  function label(name) { return kind(name) === "other" ? ext(name) || "?" : kind(name); }

  function accept(name, text) {
    if (!String(name || "").trim()) return { ok: false, reason: "name" };
    if (kind(name) === "other") return { ok: false, reason: "type" };
    const body = String(text === undefined || text === null ? "" : text);
    if (!body.trim()) return { ok: false, reason: "empty" };
    if (body.length > MAX_CHARS) return { ok: false, reason: "big" };
    let bad = 0;
    const probe = body.slice(0, 4000);
    for (let i = 0; i < probe.length; i++) {
      const c = probe.charCodeAt(i);
      if (c === 0) return { ok: false, reason: "binary" };
      if (c < 9 || (c > 13 && c < 32)) bad++;
    }
    if (bad > probe.length / 50) return { ok: false, reason: "binary" };
    return { ok: true };
  }

  function list(store) { return Array.isArray(store) ? store : []; }

  function add(store, doc, now) {
    if (!Array.isArray(store)) return { ok: false, reason: "store" };
    if (list(store).length >= MAX_FILES) return { ok: false, reason: "full" };
    const v = accept(doc.name, doc.text);
    if (!v.ok) return v;
    const text = String(doc.text).replace(/\r\n/g, "\n").trim();
    const rec = {
      id: "doc-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name: String(doc.name).trim().slice(0, 80),
      kind: kind(doc.name),
      noteId: doc.noteId || "",
      chars: text.length,
      text: text,
      added: now || new Date().toISOString().slice(0, 10)
    };
    store.push(rec);
    return { ok: true, doc: rec };
  }

  function remove(store, id) {
    const i = list(store).findIndex(function (d) { return d.id === id; });
    if (i < 0) return { ok: false, reason: "missing" };
    store.splice(i, 1);
    return { ok: true };
  }

  function search(store, q, limit) {
    const needle = String(q || "").trim().toLowerCase();
    if (needle.length < 2) return [];
    const out = [];
    list(store).forEach(function (d) {
      const name = String(d.name || "").toLowerCase();
      const text = String(d.text || "");
      const lower = text.toLowerCase();
      let from = 0, hits = 0, first = -1;
      for (;;) {
        const at = lower.indexOf(needle, from);
        if (at < 0) break;
        if (first < 0) first = at;
        hits++;
        from = at + needle.length;
      }
      const inName = name.indexOf(needle) > -1;
      if (!hits && !inName) return;
      out.push({ id: d.id, name: d.name, noteId: d.noteId || "", hits: hits, snippet: first < 0 ? "" : context(text, first, needle.length) });
    });
    out.sort(function (a, b) { return b.hits - a.hits || String(a.name).localeCompare(String(b.name)); });
    return limit ? out.slice(0, limit) : out;
  }

  function context(text, at, len) {
    const before = 40, after = 60;
    const start = Math.max(0, at - before);
    const end = Math.min(text.length, at + len + after);
    return (start > 0 ? "…" : "") + text.slice(start, end).replace(/\s+/g, " ") + (end < text.length ? "…" : "");
  }

  function forNote(store, noteId) {
    return list(store).filter(function (d) { return (d.noteId || "") === (noteId || ""); });
  }

  function orphans(store, notes) {
    const ids = {};
    (Array.isArray(notes) ? notes : []).forEach(function (n) { if (n && n.id) ids[n.id] = true; });
    return list(store).filter(function (d) { return d.noteId && !ids[d.noteId]; });
  }

  function stats(store) {
    const rows = list(store);
    let chars = 0;
    const kinds = {};
    const notes = {};
    rows.forEach(function (d) {
      chars += Number(d.chars || 0);
      kinds[d.kind] = (kinds[d.kind] || 0) + 1;
      if (d.noteId) notes[d.noteId] = true;
    });
    return { files: rows.length, chars: chars, kb: Math.round(chars / 102.4) / 10, kinds: kinds, notes: Object.keys(notes).length, max: MAX_FILES, maxChars: MAX_CHARS };
  }

  return { kind: kind, label: label, accept: accept, add: add, remove: remove, search: search,
           context: context, forNote: forNote, orphans: orphans, stats: stats,
           MAX_CHARS: MAX_CHARS, MAX_FILES: MAX_FILES };
})();

if (typeof module !== "undefined") module.exports = DOCX;

/* ---- app15.js ---- */
var DOCS_T = {
  title: ["المستندات والمعرفة", "Documents & knowledge"],
  sub: ["ملفات نصية بتتقرأ على الجهاز وتفضل قابلة للبحث بعدين، مربوطة بالملاحظات.",
        "Text files read on this device, kept searchable, and linked to your notes."],
  add: ["أضف مستند", "Add a document"],
  pick: ["اختار ملف نصي", "Choose a text file"],
  noFile: ["مافيش ملف مختار", "No file chosen"],
  note: ["الملاحظة", "Note"],
  unfiled: ["من غير ملاحظة", "No note"],
  files: ["مستندات", "Documents"],
  size: ["حجم النص", "Text size"],
  covered: ["ملاحظات مربوطة", "Notes with files"],
  kinds: ["أنواع", "Kinds"],
  search: ["ابحث جوه المستندات", "Search inside the documents"],
  searchHint: ["اكتب حرفين على الأقل", "Type at least two letters"],
  noResults: ["مفيش نتيجة جوه المستندات.", "Nothing matches inside the documents."],
  empty: ["مفيش مستندات لسه. أضف ملف نصي (txt أو md أو csv أو json).", "No documents yet. Add a text file (txt, md, csv or json)."],
  open: ["اعرض النص", "Show the text"],
  del: ["حذف", "Delete"],
  deleted: ["اتشال", "Deleted"],
  added: ["اتضاف", "Added"],
  orphan: ["الملاحظة اللي كان مربوط بيها اتشالت", "Its note was deleted"],
  hits: ["نتائج", "matches"],
  rName: ["الملف مش متعرف.", "That file is not recognised."],
  rType: ["النوع ده مش مدعوم. المسموح: txt، md، csv، json.", "That type is not supported. Allowed: txt, md, csv, json."],
  rEmpty: ["الملف فاضي.", "That file is empty."],
  rBig: ["الملف أكبر من الحد (٢٠٠ ألف حرف).", "The file is over the limit (200,000 characters)."],
  rBinary: ["الملف مش نص، فمش هيتقرأ.", "That file is not text, so it is not read."],
  rFull: ["المكتبة وصلت الحد (٤٠ مستند). امسح واحد الأول.", "The library is at its limit (40 documents). Delete one first."],
  rMissing: ["المستند مش موجود.", "That document is not there."],
  rStore: ["التخزين مش متاح.", "Storage is not available."],
  rSave: ["مساحة المتصفح اتملّت — نزّل نسخة احتياطية وبعدين امسح حاجة.", "Browser storage is full. Download a backup, then free something up."],
  ceiling: ["المدعوم: ملفات نصية (txt، md، csv، json) لحد ٢٠٠ ألف حرف للملف و٤٠ مستند. ملفات PDF و Word محتاجة مكتبة قراءة، فمش مقروءة هنا ومش بندّعي إنها مقروءة. مشاركة المستندات بين جهازين أو بين ناس محتاجة سيرفر.",
            "Supported: text files (txt, md, csv, json) up to 200,000 characters each and 40 documents. PDF and Word files need a parser, so they are not read here and nothing pretends they are. Sharing documents across devices or between people needs a server."]
};
var DOCS_UI = { q: "", open: "" };
function dc(key) { const v = DOCS_T[key]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : key; }
function dcReason(r) {
  const m = { name: "rName", type: "rType", empty: "rEmpty", big: "rBig", binary: "rBinary", full: "rFull", missing: "rMissing", store: "rStore" };
  return m[r] ? dc(m[r]) : String(r || "");
}
function docsStore() {
  if (!Array.isArray(DB.data.docfiles)) DB.data.docfiles = [];
  return DB.data.docfiles;
}
function docsPersist(msg) {
  DB.flush();
  setTimeout(function () {
    if (DB.saveFailed) toast(dc("rSave"), "err"); else if (msg) toast(msg);
  }, 40);
  renderPage();
}
function docsNoteName(id) {
  const n = (DB.data.notes || []).find(function (x) { return x.id === id; });
  return n ? (n.title || "") : "";
}
function docsSize(chars) {
  const kb = Number(chars || 0) / 1024;
  return (kb < 1 ? Math.round(Number(chars || 0)) + (APP.lang === "ar" ? " حرف" : " chars") : Math.round(kb * 10) / 10 + " KB");
}
function docsResultsHTML() {
  const q = String(DOCS_UI.q || "").trim();
  if (q.length < 2) return '<p class="small muted">' + esc(dc("searchHint")) + "</p>";
  const found = DOCX.search(docsStore(), q, 8);
  if (!found.length) return '<p class="small muted">' + esc(dc("noResults")) + "</p>";
  return found.map(function (r) {
    return '<div style="border-bottom:1px solid var(--line);padding:8px 0">' +
      "<b>" + esc(r.name) + "</b>" +
      '<span class="badge b-muted" style="margin-inline-start:8px">' + r.hits + " " + esc(dc("hits")) + "</span>" +
      (r.snippet ? '<div class="small muted" style="margin-top:4px">' + esc(r.snippet) + "</div>" : "") +
      "</div>";
  }).join("");
}
function viewDocs() {
  const files = docsStore();
  const st = DOCX.stats(files);
  const notes = (DB.data.notes || []);
  const orphanIds = {};
  DOCX.orphans(files, notes).forEach(function (d) { orphanIds[d.id] = true; });

  const head = '<div class="page-head"><div><h1>' + esc(dc("title")) + '</h1><p class="sub">' + esc(dc("sub")) + "</p></div></div>";
  const kpis = '<div class="grid g4">' +
    kpi(dc("files"), String(st.files), st.max + (APP.lang === "ar" ? " الحد" : " max")) +
    kpi(dc("size"), '<bdi dir="ltr">' + st.kb + " KB</bdi>", String(st.chars) + (APP.lang === "ar" ? " حرف" : " chars")) +
    kpi(dc("covered"), String(st.notes), String(notes.length) + (APP.lang === "ar" ? " ملاحظة" : " notes")) +
    kpi(dc("kinds"), String(Object.keys(st.kinds).length), Object.keys(st.kinds).map(function (k) { return k + ":" + st.kinds[k]; }).join(" · ") || "—") +
    "</div>";

  const noteOpts = '<option value="">' + esc(dc("unfiled")) + "</option>" + notes.map(function (n) {
    return '<option value="' + esc(n.id) + '">' + esc(n.title || n.id) + "</option>";
  }).join("");
  const form = card(dc("add"), "",
    '<div class="row" style="gap:8px;flex-wrap:wrap">' +
    '<select class="input" id="doc_note" aria-label="' + esc(dc("note")) + '" style="max-width:240px">' + noteOpts + "</select>" +
    '<label class="btn btn-ghost" style="cursor:pointer">' + esc(dc("pick")) + '<input id="doc_file" type="file" accept=".txt,.md,.csv,.tsv,.json,.log,text/plain" style="display:none"></label>' +
    '<span class="small muted" id="doc_file_name" style="align-self:center">' + esc(dc("noFile")) + '</span>' +
    '<button class="btn btn-primary" data-act="doc-add">' + esc(dc("add")) + "</button></div>");

  const search = card(dc("search"), "",
    '<input class="input" id="doc_q" type="search" aria-label="' + esc(dc("search")) + '" placeholder="' + esc(dc("search")) + '" value="' + esc(DOCS_UI.q || "") + '">' +
    '<div id="doc_res" style="margin-top:10px">' + docsResultsHTML() + "</div>");

  const rows = files.length ? files.map(function (d) {
    const noteName = docsNoteName(d.noteId);
    return '<div style="border-bottom:1px solid var(--line);padding:10px 0">' +
      '<div class="row-between" style="gap:10px;align-items:flex-start">' +
      "<div><b>" + esc(d.name) + '</b><span class="badge b-muted" style="margin-inline-start:8px">' + esc(DOCX.label(d.name)) + "</span>" +
      '<div class="small muted">' + esc(docsSize(d.chars)) + " · " + esc(String(d.added || "")) +
      (d.noteId ? " · " + esc(noteName || d.noteId) : " · " + esc(dc("unfiled"))) +
      (orphanIds[d.id] ? ' · <span style="color:var(--warn)">' + esc(dc("orphan")) + "</span>" : "") + "</div></div>" +
      '<div class="t-actions row" style="gap:4px">' +
      '<button class="btn btn-ghost btn-sm" data-act="doc-view" data-id="' + esc(d.id) + '">' + esc(dc("open")) + "</button>" +
      '<button class="btn btn-danger btn-sm" data-act="doc-del" data-id="' + esc(d.id) + '">' + esc(dc("del")) + "</button>" +
      "</div></div>" +
      (DOCS_UI.open === d.id ? '<pre class="small" style="white-space:pre-wrap;max-height:220px;overflow:auto;margin:8px 0 0;padding:8px;border:1px solid var(--line);border-radius:8px">' + esc(String(d.text || "").slice(0, 4000)) + "</pre>" : "") +
      "</div>";
  }).join("") : '<p class="muted small">' + esc(dc("empty")) + "</p>";

  return head + kpis + '<div style="margin-top:16px">' + form + "</div>" +
    '<div style="margin-top:16px">' + search + "</div>" +
    '<div style="margin-top:16px">' + card(dc("files"), "", rows) + "</div>" +
    '<p class="small muted" style="margin-top:12px">' + esc(dc("ceiling")) + "</p>";
}

document.addEventListener("input", function (e) {
  const el = e.target;
  if (!el || el.id !== "doc_q") return;
  DOCS_UI.q = el.value;
  const box = document.getElementById("doc_res");
  if (box) box.innerHTML = docsResultsHTML();
});

document.addEventListener("change", function (e) {
  if (!e.target || e.target.id !== "doc_file") return;
  const span = document.getElementById("doc_file_name");
  const f = e.target.files && e.target.files[0];
  if (span) span.textContent = f ? f.name : dc("noFile");
});

document.addEventListener("click", function (e) {
  const el = e.target.closest ? e.target.closest("[data-act^='doc-']") : null;
  if (!el) return;
  const act = el.dataset.act;
  const store = docsStore();
  if (act === "doc-view") { DOCS_UI.open = DOCS_UI.open === el.dataset.id ? "" : el.dataset.id; renderPage(); return; }
  if (act === "doc-add") {
    const inp = document.getElementById("doc_file");
    const noteSel = document.getElementById("doc_note");
    const file = inp && inp.files && inp.files[0];
    if (!file) { toast(dc("rName"), "err"); return; }
    trackRead(readFileText(file).then(function (txt) {
      const r = DOCX.add(store, { name: file.name, text: txt, noteId: noteSel ? noteSel.value : "" });
      if (!r.ok) { toast(dcReason(r.reason), "err"); return; }
      docsPersist(dc("added"));
    }).catch(function () { toast(dc("rName"), "err"); }));
    return;
  }
  if (act === "doc-del") {
    const id = el.dataset.id;
    confirmDialog(dc("del"), (APP.lang === "ar" ? "متأكد؟" : "Are you sure?"), function () {
      const r = DOCX.remove(store, id);
      if (!r.ok) { toast(dcReason(r.reason), "err"); return; }
      docsPersist(dc("deleted"));
    });
  }
});
