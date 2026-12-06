/* ---- kax.js ---- */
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

  function answer(corpus, query, limit) {
    const hits = search(corpus, query, limit || 4);
    if (!hits.length) return { found: false, query: String(query || ""), passages: [] };
    const best = hits[0];
    return { found: true, query: String(query || ""), passages: hits, coverage: best.of ? Math.round((best.matched / best.of) * 100) : 0 };
  }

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

/* ---- app.knowledge5.js ---- */
if (typeof I18N !== "undefined") {
  const KA_NOTE = {
    ar: "وكيل معرفة على الجهاز: بيفهرس نصوص سجلاتك (الملاحظات والمستندات والعقود)، ويجاوب بالاقتباس من المصدر نفسه مع اسم السجل، ويلخّص بالجمل الأقوى في المستند بترتيب قراءته، ويطلّع التواريخ والمبالغ والنسب والإيميلات من النص، ويربط السجلات المتشابهة، ويكشف التكرار والتعارض (سجلين شبه متطابقين بأرقام مختلفة) ويعرض الرقمين. مفيش توليد: الإجابة هي النص نفسه مش صياغة جديدة، ولو مفيش مصدر بيقول «مفيش مصدر» بدل ما يخترع. الحد الحقيقي: البحث بالكلمات مش بالمعنى، وفهم ملفات PDF والصور ومكالمات العملاء محتاج سيرفر.",
    en: "A knowledge agent on this device: it indexes the text of your own records (notes, documents, contracts), answers by quoting the source itself with the record's name, summarises by keeping the strongest sentences in the document's reading order, pulls dates, amounts, percentages and emails out of the text, links similar records, and detects duplication and conflict (two near-identical records carrying different figures) showing both figures. There is no generation: the answer is the text, not a new sentence, and with no source it says so instead of inventing one. The real ceiling: search is by words, not by meaning, and reading PDFs, images and customer calls needs a server."
  };
  Object.keys(KA_NOTE).forEach(function (lang) { if (I18N[lang]) I18N[lang]["note.knowledgeagent"] = KA_NOTE[lang]; });
}

const KA_T = {
  kaTitle: ["وكيل المعرفة", "Knowledge agent"],
  kaSub: ["اسأل في سجلات شركتك، والجواب بييجي مقتبس من المصدر باسمه.", "Ask across your company's records; the answer comes quoted from its source, by name."],
  kaAsk: ["السؤال", "The question"],
  kaPh: ["مثال: مواعيد الدفع في العقود", "e.g. payment terms in the contracts"],
  kaGo: ["ابحث", "Search"],
  kaCorpus: ["سجلات مفهرسة", "records indexed"],
  kaFrom: ["من", "from"],
  kaNoSource: ["مفيش مصدر في سجلاتك بيجاوب على السؤال ده.", "No record of yours answers that question."],
  kaAnswerTitle: ["الجواب من المصادر", "The answer, from the sources"],
  kaCoverage: ["من كلمات السؤال لقيت", "of the question's terms found"],
  kaPick: ["لخّص", "Summarise"],
  kaSummarize: ["الملخص", "The summary"],
  kaNoSummary: ["مفيش نص كافي في السجل ده للتلخيص.", "This record has too little text to summarise."],
  kaSentences: ["جملة من", "sentences of"],
  kaFacts: ["معلومات مستخرجة", "Extracted information"],
  kaFact_date: ["تاريخ", "Date"],
  kaFact_amount: ["مبلغ", "Amount"],
  kaFact_percent: ["نسبة", "Percent"],
  kaFact_email: ["إيميل", "Email"],
  kaFact_phone: ["رقم", "Number"],
  kaNoFacts: ["مفيش تواريخ أو مبالغ أو نسب في النص.", "No dates, amounts or percentages in the text."],
  kaRelated: ["سجلات مرتبطة", "Related records"],
  kaNoRelated: ["مفيش سجل تاني قريب من ده.", "No other record is close to this one."],
  kaSaveNote: ["احفظ الملخص كملاحظة", "Save the summary as a note"],
  kaSaved: ["اتحفظت كملاحظة", "Saved as a note"],
  kaDupTitle: ["تكرار", "Duplicates"],
  kaConflictTitle: ["تعارض", "Conflicts"],
  kaNone: ["مفيش.", "None."],
  kaConflictNote: ["سجلين شبه متطابقين بأرقام مختلفة — راجعهم.", "Two near-identical records with different figures - review them."],
  kaRefused: ["الدور الحالي مش مسموحله بالكتابة.", "The current role is not allowed to write."],
  kaCeiling: ["الفهرسة والاقتباس على الجهاز من سجلاتك. اللي بيحتاج سيرفر: البحث بالمعنى، وقراءة PDF والصور، ومكالمات العملاء.", "Indexing and quoting happen on this device, from your records. What needs a server: search by meaning, reading PDFs and images, and customer calls."],
  kaEmpty: ["مفيش نصوص مفهرسة. ضيف ملاحظات أو مستندات أو عقود الأول.", "Nothing indexed yet. Add notes, documents or contracts first."],
  kaScore: ["نسبة التشابه", "Similarity"]
};
function kaL(k) { const v = KA_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function kaState() {
  if (!UI.ka || typeof UI.ka !== "object") UI.ka = { q: "", ans: null, id: "" };
  return UI.ka;
}
function kaCorpus() { return KAX.buildCorpus(DB.data || {}); }
function kaPct(n) { return String(Math.round(Number(n) || 0)) + "%"; }

function kaAnswerCard(ans) {
  if (!ans) return "";
  if (!ans.found) {
    return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(kaL("kaAnswerTitle")) + '</div>' +
      '<div class="note warn" style="margin-top:8px">' + icon("alert", 16) + "<span>" + esc(kaL("kaNoSource")) + "</span></div></section>";
  }
  const rows = ans.passages.map(function (p) {
    return '<div style="margin-top:12px;padding:10px;border-inline-start:3px solid var(--cyan);background:rgba(255,255,255,.02)">' +
      '<div class="small muted">' + esc(p.coll) + " · " + esc(p.title) + "</div>" +
      '<div style="margin-top:4px">' + esc(p.sentence) + "</div></div>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(kaL("kaAnswerTitle")) + "</div>" +
    '<div class="small muted" style="margin-top:4px"><bdi>' + esc(kaPct(ans.coverage)) + "</bdi> " + esc(kaL("kaCoverage")) + "</div>" + rows + "</section>";
}

function kaDetail(corpus) {
  const st = kaState();
  if (!st.id) return "";
  const doc = corpus.filter(function (d) { return d.id === st.id; })[0];
  if (!doc) return "";
  const sum = KAX.summarize(corpus, st.id, 3);
  const facts = KAX.extractFacts(doc.text);
  const rel = KAX.related(corpus, st.id, 5);
  const factRows = facts.length
    ? facts.map(function (f) { return '<div class="row-between small" style="margin-top:4px"><span class="muted">' + esc(kaL("kaFact_" + f.code)) + '</span><span dir="ltr">' + esc(f.value) + "</span></div>"; }).join("")
    : '<div class="small muted" style="margin-top:6px">' + esc(kaL("kaNoFacts")) + "</div>";
  const relRows = rel.length
    ? rel.map(function (r) { return '<div class="row-between small" style="margin-top:4px"><span>' + esc(r.title) + ' <span class="muted">· ' + esc(r.coll) + '</span></span><span><bdi>' + r.score + "%</bdi></span></div>"; }).join("")
    : '<div class="small muted" style="margin-top:6px">' + esc(kaL("kaNoRelated")) + "</div>";
  const sumHtml = sum && sum.sentences.length
    ? sum.sentences.map(function (s) { return '<div style="margin-top:6px">' + esc(s) + "</div>"; }).join("") +
      '<div class="small muted" style="margin-top:6px"><bdi>' + sum.sentences.length + "</bdi> " + esc(kaL("kaSentences")) + " <bdi>" + sum.total + "</bdi></div>"
    : '<div class="small muted" style="margin-top:6px">' + esc(kaL("kaNoSummary")) + "</div>";
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(doc.title) + '</div><div class="card-sub">' + esc(doc.coll) + "</div>" +
    '<div class="card-sub" style="margin-top:12px">' + esc(kaL("kaSummarize")) + "</div>" + sumHtml +
    '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-ghost btn-sm" data-act="ka-note" data-id="' + esc(doc.id) + '">' + esc(kaL("kaSaveNote")) + "</button></div>" +
    '<div class="card-sub" style="margin-top:14px">' + esc(kaL("kaFacts")) + "</div>" + factRows +
    '<div class="card-sub" style="margin-top:14px">' + esc(kaL("kaRelated")) + "</div>" + relRows + "</section>";
}

function kaPairsCard(list, titleKey, note) {
  if (!list.length) {
    return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(kaL(titleKey)) + '</div><div class="small muted" style="margin-top:6px">' + esc(kaL("kaNone")) + "</div></section>";
  }
  const rows = list.slice(0, 5).map(function (p) {
    const figs = note ? '<div class="small" style="margin-top:4px" dir="ltr">' +
      esc(p.fa.map(function (f) { return f.value; }).join(", ")) + " ≠ " + esc(p.fb.map(function (f) { return f.value; }).join(", ")) + "</div>" : "";
    return '<div style="margin-top:10px"><div class="small">' + esc(p.a.title) + ' <span class="muted">· ' + esc(p.a.coll) + "</span></div>" +
      '<div class="small">' + esc(p.b.title) + ' <span class="muted">· ' + esc(p.b.coll) + "</span></div>" +
      '<div class="small muted"><bdi>' + p.score + "%</bdi> " + esc(kaL("kaScore")) + "</div>" + figs + "</div>";
  }).join("");
  return '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(kaL(titleKey)) + "</div>" +
    (note ? '<div class="small muted" style="margin-top:4px">' + esc(kaL("kaConflictNote")) + "</div>" : "") + rows + "</section>";
}

function viewKnowledgeAgent() {
  const corpus = kaCorpus();
  const st = kaState();
  const head = '<div class="page-head"><div><h1>' + esc(kaL("kaTitle")) + '</h1><p class="sub">' + esc(kaL("kaSub")) + "</p></div>" +
    '<div class="page-actions">' + badge(L("من سجلاتك", "From your records"), "b-cyan") + "</div></div>";
  if (!corpus.length) {
    return head + '<section class="card"><div class="muted">' + esc(kaL("kaEmpty")) + "</div></section>" +
      '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(kaL("kaCeiling")) + "</span></div>";
  }
  const colls = {};
  corpus.forEach(function (d) { colls[d.coll] = (colls[d.coll] || 0) + 1; });
  const corpusLine = '<div class="small muted" style="margin-top:6px"><bdi>' + corpus.length + "</bdi> " + esc(kaL("kaCorpus")) + " · " +
    esc(Object.keys(colls).map(function (c) { return c + " " + colls[c]; }).join(" · ")) + "</div>";
  const box = '<section class="card"><div class="card-title">' + esc(kaL("kaAsk")) + "</div>" +
    '<label class="small muted" for="ka_q" style="display:block;margin-top:8px">' + esc(kaL("kaAsk")) + "</label>" +
    '<div class="row" style="gap:8px;margin-top:6px;flex-wrap:wrap"><input class="input" id="ka_q" data-ka="q" style="flex:1;min-width:220px" placeholder="' + esc(kaL("kaPh")) + '" value="' + esc(st.q) + '">' +
    '<button class="btn btn-primary" data-act="ka-go">' + icon("search", 15) + esc(kaL("kaGo")) + "</button></div>" + corpusLine + "</section>";
  const list = '<section class="card" style="margin-top:14px"><div class="card-title">' + esc(kaL("kaCorpus")) + '</div><div class="table-wrap" style="margin-top:10px"><table class="table"><thead><tr><th>' +
    esc(kaL("kaSummarize")) + "</th><th>" + esc(kaL("kaFrom")) + "</th></tr></thead><tbody>" +
    corpus.map(function (d) { return "<tr><td>" + esc(d.title) + "</td><td>" + esc(d.coll) + '</td><td><button class="btn btn-ghost btn-sm" data-act="ka-pick" data-id="' + esc(d.id) + '">' + esc(kaL("kaPick")) + "</button></td></tr>"; }).join("") +
    "</tbody></table></div></section>";
  const cmp = KAX.compare(corpus, 55);
  const ceiling = '<div class="note warn" style="margin-top:14px">' + icon("info", 16) + "<span>" + esc(kaL("kaCeiling")) + "</span></div>";
  return head + box + kaAnswerCard(st.ans) + kaDetail(corpus) + list +
    kaPairsCard(cmp.conflicts, "kaConflictTitle", true) + kaPairsCard(cmp.duplicates, "kaDupTitle", false) + ceiling;
}

document.addEventListener("input", function (e) {
  const el = e.target;
  if (!el || !el.dataset || el.dataset.ka !== "q") return;
  kaState().q = String(el.value || "");
});

document.addEventListener("click", function (e) {
  const el = e.target && e.target.closest ? e.target.closest("[data-act]") : null;
  if (!el) return;
  const act = String(el.dataset.act || "");
  if (act.indexOf("ka-") !== 0) return;
  e.preventDefault();
  const st = kaState();
  const id = el.dataset.id || "";
  if (act === "ka-go") {
    const box = document.getElementById("ka_q");
    if (box) st.q = String(box.value || "");
    st.ans = KAX.answer(kaCorpus(), st.q, 4);
    renderPage();
    return;
  }
  if (act === "ka-pick") { st.id = id; renderPage(); return; }
  if (act === "ka-note") {
    const corpus = kaCorpus();
    const sum = KAX.summarize(corpus, id, 3);
    if (!sum) return;
    const rec = Store.add("notes", {
      id: uid("note"), title: kaL("kaSummarize") + ": " + sum.title,
      body: sum.sentences.join(" "), tags: "knowledge-agent", link: "", updated: new Date().toISOString()
    });
    if (!rec) { toast(kaL("kaRefused"), "err"); return; }
    toast(kaL("kaSaved"), "ok");
    renderPage();
    return;
  }
});
