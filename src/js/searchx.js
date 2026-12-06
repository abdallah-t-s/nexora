/* ==========================================================================
   Search & knowledge engine (module 13). Pure functions, no DOM.
   The screen hands it a flat list of records; it returns ranked, grouped hits.

   Matching is local and it says so: Arabic/English normalisation, a small
   synonym table that links the two languages, and prefix matching. There is no
   embedding model and no server-side index, so "semantic" here means "the same
   word, or a known synonym, or a prefix of it" - not meaning-based search.
   ========================================================================== */
const SEARCHX = (function () {
  "use strict";

  const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g;

  /* every group links the Arabic and the English word, so a search in one
     language finds records written in the other */
  const SYN = [
    ["فاتوره", "فواتير", "مطالبه", "invoice", "invoices", "bill"],
    ["عميل", "عملاء", "زبون", "customer", "customers", "client"],
    ["مشروع", "مشروعات", "مشاريع", "project", "projects"],
    ["مهمه", "مهام", "task", "tasks", "todo"],
    ["موظف", "موظفين", "فريق", "employee", "employees", "staff", "team", "member"],
    ["مستند", "مستندات", "ملف", "ملفات", "document", "documents", "file", "files"],
    ["عقد", "عقود", "اتفاقيه", "contract", "contracts"],
    ["منتج", "منتجات", "صنف", "product", "products", "item", "sku"],
    ["مورد", "موردين", "موردون", "supplier", "suppliers", "vendor"],
    ["تقرير", "تقارير", "report", "reports"],
    ["معرفه", "معارف", "مقال", "knowledge", "article", "note", "notes", "ملاحظه", "ملاحظات"],
    ["مخزون", "مخزن", "inventory", "stock"],
    ["مصروف", "مصروفات", "expense", "expenses", "spend"],
    ["مخاطره", "مخاطر", "risk", "risks"],
    ["قصه", "قصص", "story", "stories"],
    ["اجازه", "اجازات", "leave", "leaves", "vacation"],
    ["حضور", "attendance", "checkin"],
    ["فاتوره_شراء", "مشتريات", "purchase", "purchases"],
    ["موعد", "مواعيد", "appointment", "appointments"],
    ["هدف", "اهداف", "goal", "goals"]
  ];
  const SYNMAP = {};
  SYN.forEach(function (g) { g.forEach(function (w) { SYNMAP[w] = g; }); });

  const WEIGHT = { title: 4, tags: 2, sub: 1, body: 1 };

  function norm(s) {
    return String(s == null ? "" : s)
      .toLowerCase()
      .replace(TASHKEEL, "")
      .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
      .replace(/\u0649/g, "\u064a")
      .replace(/\u0629/g, "\u0647")
      .replace(/\u0624/g, "\u0648")
      .replace(/\u0626/g, "\u064a")
      .replace(/[\u200c-\u200f\u202a-\u202e]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function tokens(s) {
    const n = norm(s);
    return n ? n.split(" ") : [];
  }

  /* the spellings one typed word may stand for: itself, its synonym group, and
     the same word without a leading ال or a one-letter prefix (و ب ل ف) */
  function variants(term) {
    const out = {};
    out[term] = 1;
    const g = SYNMAP[term];
    if (g) g.forEach(function (w) { out[w] = 1; });
    if (term.length > 4 && term.slice(0, 2) === "\u0627\u0644") out[term.slice(2)] = 1;
    if (term.length > 4 && /^[\u0648\u0628\u0644\u0641]/.test(term)) out[term.slice(1)] = 1;
    return Object.keys(out);
  }

  /* the same word as written, and without the Arabic article or a one-letter
     prefix, so \u0627\u0644\u0646\u064a\u0644 (the Nile) meets \u0646\u064a\u0644 */
  function tokVariants(tok) {
    const out = [tok];
    if (tok.length > 4 && tok.slice(0, 2) === "\u0627\u0644") out.push(tok.slice(2));
    if (tok.length > 4 && /^[\u0648\u0628\u0644\u0641]/.test(tok)) out.push(tok.slice(1));
    return out;
  }

  function hitToken(tok, vars) {
    const ts = tokVariants(tok);
    for (let i = 0; i < ts.length; i++) {
      for (let j = 0; j < vars.length; j++) {
        const t = ts[i], v = vars[j];
        if (t === v) return 2;
        if (v.length >= 3 && (t.indexOf(v) === 0 || v.indexOf(t) === 0)) return 1;
      }
    }
    return 0;
  }

  function fieldHits(text, vars) {
    if (!text) return 0;
    const toks = tokens(text);
    let best = 0;
    for (let i = 0; i < toks.length; i++) {
      const h = hitToken(toks[i], vars);
      if (h > best) best = h;
    }
    return best;
  }

  /* a record's score for one query: how many query words it contains, weighted
     by where they were found (a title hit beats a body hit) */
  function scoreRecord(rec, termVars) {
    let total = 0, matched = 0;
    for (let i = 0; i < termVars.length; i++) {
      const v = termVars[i];
      let s = 0;
      s = Math.max(s, fieldHits(rec.title, v) * WEIGHT.title);
      if (rec.tags) s = Math.max(s, fieldHits(rec.tags, v) * WEIGHT.tags);
      if (rec.sub) s = Math.max(s, fieldHits(rec.sub, v) * WEIGHT.sub);
      if (rec.body) s = Math.max(s, fieldHits(rec.body, v) * WEIGHT.body);
      if (s > 0) { matched++; total += s; }
    }
    return { score: total, matched: matched };
  }

  /* what this reader may see: the acting role needs read, the record has to sit
     in the same company (records saved before companies existed carry no stamp
     and stay visible), and the scope switch has to match */
  function canSee(rec, ctx) {
    ctx = ctx || {};
    if (ctx.canRead === false) return false;
    if (ctx.scope && ctx.scope !== "all" && rec.scope !== ctx.scope) return false;
    if (ctx.company && rec.company_id && rec.company_id !== ctx.company) return false;
    return true;
  }

  function query(records, q, ctx) {
    ctx = ctx || {};
    const termVars = tokens(q).map(variants);
    const pool = (records || []).filter(function (r) { return canSee(r, ctx); });
    const counts = {};
    pool.forEach(function (r) { counts[r.type] = (counts[r.type] || 0) + 1; });
    const visible = ctx.type ? pool.filter(function (r) { return r.type === ctx.type; }) : pool;
    if (!termVars.length) {
      return { q: q, terms: 0, mode: "empty", total: 0, groups: [], counts: counts };
    }
    let scored = visible.map(function (r) {
      const s = scoreRecord(r, termVars);
      return { rec: r, score: s.score, matched: s.matched };
    }).filter(function (x) { return x.matched > 0; });
    /* every typed word has to be found somewhere; if that is too strict for this
       query the screen shows the partial matches and says so */
    let mode = "all";
    const strict = scored.filter(function (x) { return x.matched === termVars.length; });
    if (strict.length) scored = strict; else mode = "any";
    scored.sort(function (a, b) {
      return b.score - a.score || (a.rec.title < b.rec.title ? -1 : a.rec.title > b.rec.title ? 1 : 0);
    });
    const groups = [], byType = {};
    scored.forEach(function (x) {
      let g = byType[x.rec.type];
      if (!g) { g = byType[x.rec.type] = { key: x.rec.type, items: [] }; groups.push(g); }
      g.items.push({
        id: x.rec.id, title: x.rec.title, sub: x.rec.sub || "", href: x.rec.href || "",
        module: x.rec.module || x.rec.type, score: x.score, scope: x.rec.scope || "work"
      });
    });
    groups.sort(function (a, b) { return b.items.length - a.items.length; });
    return { q: q, terms: termVars.length, mode: mode, total: scored.length, groups: groups, counts: counts };
  }

  /* what to offer while the box is still short: real titles that contain the
     letters typed so far, never invented ones */
  function suggest(records, q, n, ctx) {
    const nq = norm(q);
    if (nq.length < 2) return [];
    const seen = {}, out = [];
    (records || []).forEach(function (r) {
      if (!canSee(r, ctx)) return;
      const t = String(r.title || "");
      if (!t) return;
      const nt = norm(t);
      if (!nt || seen[nt]) return;
      /* the title, and whatever else the record answers to in the other language */
      const hay = r.tags ? nt + " " + norm(r.tags) : nt;
      if (hay.indexOf(nq) > -1) { seen[nt] = 1; out.push(t); }
    });
    return out.slice(0, n || 5);
  }

  const CATEGORIES = [
    { key: "customers", ar: "العملاء", en: "Customers" },
    { key: "leads", ar: "الفرص", en: "Leads" },
    { key: "projects", ar: "المشروعات", en: "Projects" },
    { key: "tasks", ar: "المهام", en: "Tasks" },
    { key: "invoices", ar: "الفواتير", en: "Invoices" },
    { key: "expenses", ar: "المصروفات", en: "Expenses" },
    { key: "employees", ar: "الموظفون", en: "Employees" },
    { key: "inventory", ar: "المخزون", en: "Inventory" },
    { key: "notes", ar: "المعرفة", en: "Knowledge" },
    { key: "documents", ar: "المستندات", en: "Documents" },
    { key: "purchases", ar: "المشتريات", en: "Purchases" },
    { key: "risks", ar: "المخاطر", en: "Risks" },
    { key: "stories", ar: "القصص", en: "Stories" },
    { key: "members", ar: "الفريق", en: "Team" },
    { key: "contracts", ar: "العقود", en: "Contracts" },
    { key: "suppliers", ar: "الموردون", en: "Suppliers" },
    { key: "reports", ar: "التقارير", en: "Reports" },
    { key: "personal", ar: "الشخصي", en: "Personal" }
  ];

  function catLabel(key, lang) {
    for (let i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].key === key) return lang === "ar" ? CATEGORIES[i].ar : CATEGORIES[i].en;
    }
    return key;
  }

  return {
    norm: norm, tokens: tokens, variants: variants, scoreRecord: scoreRecord,
    canSee: canSee, query: query, suggest: suggest,
    CATEGORIES: CATEGORIES, catLabel: catLabel, SYN: SYN
  };
})();
if (typeof module !== "undefined") module.exports = SEARCHX;
