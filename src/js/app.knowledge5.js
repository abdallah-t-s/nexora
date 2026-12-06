/* ==========================================================================
   Module 5.6 on screen — the knowledge agent.
   Retrieval, summarising and extraction live in kax.js, which the node tests
   run too; this file draws and dispatches, and saves a summary as a record.
   ========================================================================== */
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
