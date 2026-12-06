/* ============================================================================
   NEXORA module 5.6 — the knowledge agent, as retrieval over the company's own
   records.

   The specification asks a knowledge agent to: search the company's files,
   answer from the sources available, summarise policies, extract information
   from documents, link related information, detect duplication and conflict,
   and organise institutional knowledge.

   All of that is real here without a language model. Text is normalised
   (Arabic diacritics, alef/ya/ta-marbuta forms, case, punctuation), split into
   sentences, and scored by how many of the query's terms it holds, weighted by
   how rare each term is across the corpus - so a term that appears everywhere
   counts for little. The answer is the passages themselves with the record they
   came from, quoted: nothing is generated, so nothing can be invented. When no
   passage matches, the answer says so instead of guessing.

   Pure logic - no DOM, no storage, no copy. The node tests run this file.
   ========================================================================== */
const KAX = (function () {
  const DIAC = /[\u064B-\u0652\u0670\u0640]/g;
  const STOP = {};
  ("في من على عن الى إلى مع هذا هذه ذلك التي الذي كان كانت يكون ان أن إن او أو ثم كل بعض غير بين عند لدي لدى هو هي هم ما لا لم لن قد كما حتى اي أي "
    + "the a an of to in on for and or is are was were be been this that these those with by from at as it its we you they he she not no if then than "
    + "will would can could should may might must do does did have has had our your their").split(/\s+/).forEach(function (w) { if (w) STOP[w] = 1; });

  function norm(s) {
    return String(s == null ? "" : s)
      .replace(DIAC, "")
      .replace(/[أإآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .replace(/\s+/g, " ")
      .trim();
  }
  function tokens(s) {
    return norm(s).split(" ").filter(function (t) { return t.length > 1 && !STOP[t] && !/^\d+$/.test(t); });
  }
  function sentences(s) {
    return String(s == null ? "" : s)
      .split(/(?<=[.!?؟।])\s+|\n+|؛|;/)
      .map(function (x) { return x.trim(); })
      .filter(function (x) { return x.length > 8; });
  }
  function uniq(list) { const seen = {}; return list.filter(function (x) { if (seen[x]) return false; seen[x] = 1; return true; }); }

  /* A record's searchable text is whatever text fields it actually has: the
     corpus builder never invents a field, it reads the ones present. */
  const TEXT_FIELDS = ["title", "name", "subject", "body", "text", "content", "terms", "description", "summary", "notes", "scope", "party", "counterparty"];
  function recordText(rec) {
    const parts = [];
    TEXT_FIELDS.forEach(function (k) {
      const v = rec && rec[k];
      if (typeof v === "string" && v.trim()) parts.push(v.trim());
    });
    return parts.join(". ");
  }
  function recordTitle(rec, i) {
    return String(rec.title || rec.name || rec.subject || rec.number || rec.code || ("#" + (i + 1)));
  }

  function buildCorpus(data, opts) {
    const o = opts || {};
    const colls = o.collections || ["notes", "docs", "contracts", "knowledge"];
    const out = [];
    colls.forEach(function (coll) {
      const list = data && Array.isArray(data[coll]) ? data[coll] : [];
      list.forEach(function (rec, i) {
        const text = recordText(rec);
        if (!text || text.length < 20) return;
        out.push({
          id: String(rec.id || coll + "-" + i), coll: coll, title: recordTitle(rec, i),
          text: text, tokens: tokens(text), sentences: sentences(text)
        });
      });
    });
    /* document frequency, so a term that is everywhere counts for little */
    const df = {};
    out.forEach(function (d) {
      uniq(d.tokens).forEach(function (t) { df[t] = (df[t] || 0) + 1; });
    });
    out.forEach(function (d) { d.df = df; d.n = out.length; });
    return out;
  }

  function idf(term, n, df) {
    const d = df[term] || 0;
    return d ? Math.log(1 + n / d) : 0;
  }

  /* ------------------------------- searching ------------------------------ */
  function search(corpus, query, limit) {
    const q = uniq(tokens(query));
    if (!q.length) return [];
    const n = (corpus[0] && corpus[0].n) || corpus.length || 1;
    const df = (corpus[0] && corpus[0].df) || {};
    const hits = [];
    corpus.forEach(function (d) {
      d.sentences.forEach(function (s) {
        const st = tokens(s);
        let score = 0, matched = 0;
        q.forEach(function (t) {
          if (st.indexOf(t) > -1) { score += idf(t, n, df); matched += 1; }
        });
        if (matched) hits.push({ id: d.id, coll: d.coll, title: d.title, sentence: s, score: score, matched: matched, of: q.length });
      });
    });
    hits.sort(function (a, b) {
      if (b.matched !== a.matched) return b.matched - a.matched;
      return b.score - a.score;
    });
    return hits.slice(0, limit || 5);
  }

  /* The answer is the evidence: the passages that matched, each with its
     record. No passage means no answer, stated as such. */
  function answer(corpus, query, limit) {
    const hits = search(corpus, query, limit || 4);
    if (!hits.length) return { found: false, query: String(query || ""), passages: [] };
    const best = hits[0];
    return { found: true, query: String(query || ""), passages: hits, coverage: best.of ? Math.round((best.matched / best.of) * 100) : 0 };
  }

  /* ------------------------------ summarising ----------------------------- */
  /* Extractive: score each sentence of one record by the weight of its terms in
     that record, keep the strongest few, then put them back in reading order so
     the summary reads as the document does, not as a ranking. */
  function summarize(corpus, id, maxSentences) {
    const doc = corpus.filter(function (d) { return d.id === id; })[0];
    if (!doc) return null;
    const tf = {};
    doc.tokens.forEach(function (t) { tf[t] = (tf[t] || 0) + 1; });
    const scored = doc.sentences.map(function (s, i) {
      const st = tokens(s);
      const score = st.reduce(function (a, t) { return a + (tf[t] || 0); }, 0) / Math.sqrt(st.length || 1);
      return { i: i, s: s, score: score };
    });
    const keep = scored.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, maxSentences || 3)
      .sort(function (a, b) { return a.i - b.i; });
    return { id: doc.id, coll: doc.coll, title: doc.title, sentences: keep.map(function (k) { return k.s; }), total: doc.sentences.length };
  }

  /* ------------------------------- extracting ----------------------------- */
  const PATTERNS = [
    { code: "date", re: /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g },
    { code: "amount", re: /(?:\d[\d,.]*)\s*(?:ج\.م|جنيه|ريال|درهم|دينار|دولار|USD|EGP|SAR|AED|EUR|\$|€)/gi },
    { code: "percent", re: /\b\d+(?:\.\d+)?\s*%/g },
    { code: "email", re: /[\w.+-]+@[\w-]+\.[\w.-]+/g },
    { code: "phone", re: /\+?\d[\d\s-]{7,}\d/g }
  ];
  function extractFacts(text) {
    const out = [];
    PATTERNS.forEach(function (p) {
      const m = String(text || "").match(p.re);
      if (!m) return;
      uniq(m.map(function (x) { return x.trim(); })).forEach(function (v) { out.push({ code: p.code, value: v }); });
    });
    return out;
  }

  /* --------------------------------- linking ------------------------------ */
  function overlap(a, b) {
    const A = uniq(a.tokens), B = uniq(b.tokens);
    if (!A.length || !B.length) return 0;
    const setB = {}; B.forEach(function (t) { setB[t] = 1; });
    const shared = A.filter(function (t) { return setB[t]; }).length;
    return shared / Math.sqrt(A.length * B.length);
  }
  function related(corpus, id, limit) {
    const doc = corpus.filter(function (d) { return d.id === id; })[0];
    if (!doc) return [];
    return corpus.filter(function (d) { return d.id !== id; })
      .map(function (d) { return { id: d.id, coll: d.coll, title: d.title, score: Math.round(overlap(doc, d) * 100) }; })
      .filter(function (r) { return r.score >= 15; })
      .sort(function (a, b) { return b.score - a.score; })
      .slice(0, limit || 5);
  }

  /* Two records that say nearly the same thing are a duplicate; two that say
     nearly the same thing but carry different figures are a conflict, and both
     figures are named so a person can settle it. */
  function compare(corpus, threshold) {
    const t = threshold == null ? 55 : threshold;
    const dup = [], conflict = [];
    for (let i = 0; i < corpus.length; i++) {
      for (let j = i + 1; j < corpus.length; j++) {
        const score = Math.round(overlap(corpus[i], corpus[j]) * 100);
        if (score < t) continue;
        const fa = extractFacts(corpus[i].text).filter(function (f) { return f.code === "amount" || f.code === "percent" || f.code === "date"; });
        const fb = extractFacts(corpus[j].text).filter(function (f) { return f.code === "amount" || f.code === "percent" || f.code === "date"; });
        const va = fa.map(function (f) { return f.value; }).sort().join("|");
        const vb = fb.map(function (f) { return f.value; }).sort().join("|");
        const pair = { a: corpus[i], b: corpus[j], score: score, fa: fa, fb: fb };
        if (va && vb && va !== vb) conflict.push(pair); else dup.push(pair);
      }
    }
    return { duplicates: dup, conflicts: conflict };
  }

  return {
    norm: norm, tokens: tokens, sentences: sentences, buildCorpus: buildCorpus,
    search: search, answer: answer, summarize: summarize, extractFacts: extractFacts,
    related: related, compare: compare, overlap: overlap, recordText: recordText
  };
})();
if (typeof module !== "undefined") module.exports = KAX;
