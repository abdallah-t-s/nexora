/* ==========================================================================
   NEXORA documents logic (module 4.10). Pure functions, no page access, so the
   node suite tests every rule directly. A document is the text of a file the
   user picked, kept in DB.data.docfiles next to the note it belongs to, so it
   travels in the backup and is searchable on this device. Only text files are
   read: PDF and DOCX need a parser, and nothing here pretends to read them.
   ========================================================================== */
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

  /* A file is refused rather than truncated: half a document that looks whole is
     worse than a clear refusal. Binary files are caught by counting control
     characters, which text files do not carry. */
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

  /* Search inside the text, not just the name. Each hit carries the words around
     it so a match can be judged without opening the file. */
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

  /* A file whose note was deleted stays in the library but says so, rather than
     disappearing or blocking the note's removal. */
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
