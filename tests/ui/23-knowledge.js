  section("knowledge");
  await go("#/knowledge", 500);
  const k0 = ev("DB.data.notes.length");
  ok("Knowledge: seeded notes render as cards", k0 >= 3 && qa(".card .card-title").length >= 3, "notes=" + k0);
  ok("Knowledge: a note shows its tags", D().body.innerText.indexOf("سياسة") > -1 || D().body.innerText.indexOf("مالية") > -1);

  click('[data-act="new"][data-schema="notes"]');
  await wait(250);
  setv('#overlay input[name="title"]', "ملاحظة اختبار");
  setv('#overlay input[name="tags"]', "اختبار,جودة");
  setv('#overlay textarea[name="body"]', "محتوى الملاحظة للاختبار الآلي.");
  click("#overlay [data-submit]");
  await wait(300);
  const k1 = ev("DB.data.notes.length");
  ok("Knowledge: create note", k1 === k0 + 1, k0 + " -> " + k1);
  ok("Knowledge: the new note is on the page", D().body.innerText.indexOf("ملاحظة اختبار") > -1);
  ok("Knowledge: the note is stamped with the company and owner", ev("(function(){var n=DB.data.notes.find(function(x){return x.title==='ملاحظة اختبار';});return !!(n&&n.company_id&&n.owner_id);})()") === true);

  setv("#knQ", "جودة");
  await wait(300);
  ok("Knowledge: search narrows the list", ev("DB.data.notes.length") === k1 && D().body.innerText.indexOf("ملاحظة اختبار") > -1 && D().body.innerText.indexOf("سياسة الخصم") === -1, "filtered");
  setv("#knQ", "zzz-no-match");
  await wait(300);
  ok("Knowledge: a search with no hits shows the empty state", D().body.innerText.indexOf("مفيش ملاحظات") > -1 || qa(".card .card-title").length === 0);
  setv("#knQ", "");
  await wait(300);

  click('[data-act="edit"][data-schema="notes"]');
  await wait(250);
  setv('#overlay input[name="title"]', "ملاحظة معدلة");
  click("#overlay [data-submit]");
  await wait(300);
  ok("Knowledge: edit note", ev("DB.data.notes.some(function(n){return n.title==='ملاحظة معدلة';})") === true);

  ok("Knowledge: global search finds a note", ev("searchAll('خصم').some(function(g){return g.items.some(function(i){return i.href==='#/knowledge';});})") === true);

  click('[data-act="del"][data-schema="notes"]');
  await wait(250);
  click("#overlay [data-submit]");
  await wait(300);
  ok("Knowledge: delete note", ev("DB.data.notes.length") === k1 - 1, ev("DB.data.notes.length"));
