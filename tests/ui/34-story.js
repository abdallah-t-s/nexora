section("Story Mode");

await go("#/story", 1500);
ok("Story: the screen loads its own bundle", ev("typeof viewStoryMode") === "function", String(ev("typeof viewStoryMode")));
ok("Story: the nav lists Story Mode", qa("a[href='#/story']").length >= 1);
ok("Story: the empty state offers creation and import", !!q("[data-act='st-new']") && !!q("#st_import"));
ok("Story: the module note states its ceiling", !!q(".modnote") && q(".modnote").textContent.length > 30);

const stN0 = ev("(DB.data.stories||[]).length");
setv("#st_title", "قصة الاختبار");
click("[data-act='st-new']");
await wait(500);
ok("Story: creating a story stores it with a tenant stamp and an owner", ev("DB.data.stories.length") === stN0 + 1 && ev("!!DB.data.stories[DB.data.stories.length-1].company_id") === true && ev("DB.data.stories[DB.data.stories.length-1].members[0].role") === "owner");
ok("Story: the story opens on the components tab", !!q("#sc_name") && q("h1").textContent.indexOf("قصة الاختبار") > -1);

async function stAdd(type, name, tags, body, cat) {
  setv("#sc_type", type); setv("#sc_name", name); setv("#sc_tags", tags || ""); setv("#sc_body", body || ""); setv("#sc_cat", cat || "");
  click("[data-act='st-add']"); await wait(350);
}
await stAdd("character", "ليلى", "بطلة, طيارة", "طيارة شابة", "الأبطال");
await stAdd("character", "كريم", "صديق");
await stAdd("place", "القاهرة");
await stAdd("scene", "المقدمة", "", "فجر على النيل.");
await stAdd("chapter", "الفصل الأول");
await stAdd("sound", "خطوات");
ok("Story: six components were added through the form", ev("stCur().components.length") === 6, ev("stCur().components.length"));
ok("Story: the cards are drawn", qa("#stGrid [data-cid]").length === 6, qa("#stGrid [data-cid]").length);
setv("#sc_name", "   ");
click("[data-act='st-add']"); await wait(300);
ok("Story: an empty name is refused and nothing is added", ev("stCur().components.length") === 6);

/* search and filters */
setv("#st_q", "ليلى"); await wait(300);
ok("Story: search by name narrows the list", qa("#stGrid [data-cid]").length === 1, qa("#stGrid [data-cid]").length);
setv("#st_q", ""); await wait(300);
setv("#st_ftype", "character"); await wait(300);
ok("Story: filter by type", qa("#stGrid [data-cid]").length === 2, qa("#stGrid [data-cid]").length);
setv("#st_ftype", ""); await wait(300);
setv("#st_ftag", "صديق"); await wait(300);
ok("Story: filter by tag", qa("#stGrid [data-cid]").length === 1);
setv("#st_ftag", ""); await wait(300);
setv("#st_fcat", "الأبطال"); await wait(300);
ok("Story: filter by category", qa("#stGrid [data-cid]").length === 1);
setv("#st_fcat", ""); await wait(300);

/* edit */
const stLayla = ev("stCur().components[0].id");
click("[data-act='st-sel'][data-id='" + stLayla + "']"); await wait(300);
ok("Story: selecting opens the edit panel", !!q("#stPanel") && q("#se_name").value === "ليلى");
setv("#se_name", "ليلى حسن"); setv("#se_layer", "2");
click("[data-act='st-saveedit']"); await wait(350);
ok("Story: editing changes only that component", ev("stCur().components[0].name") === "ليلى حسن" && ev("stCur().components[0].layer") === 2 && ev("stCur().components[1].name") === "كريم");

/* link */
click("[data-act='st-sel'][data-id='" + stLayla + "']"); await wait(300);
const stKarim = ev("stCur().components[1].id");
setv("#sl_to", stKarim); setv("#sl_kind", "صديق");
click("[data-act='st-link']"); await wait(350);
ok("Story: linking two components stores one link", ev("stCur().links.length") === 1 && ev("stCur().links[0].kind") === "صديق");
click("[data-act='st-sel'][data-id='" + stLayla + "']"); await wait(300);
ok("Story: the edit panel lists the link", q("#stPanel").textContent.indexOf("كريم") > -1);
setv("#sl_to", stKarim); setv("#sl_kind", "صديق");
click("[data-act='st-link']"); await wait(350);
ok("Story: the same link is refused", ev("stCur().links.length") === 1);
click("[data-act='st-unlink']"); await wait(350);
ok("Story: unlink removes it", ev("stCur().links.length") === 0);

/* merge by drag and drop */
await stAdd("character", "ليلى حسن", "طيارة", "تحب الطيران");
const stDup = ev("stCur().components[stCur().components.length-1].id");
const stDT = () => new (W().DataTransfer)();
const dragEv = (type, dt) => new (W().DragEvent)(type, { bubbles: true, cancelable: true, dataTransfer: dt });
let dt = stDT();
q("[data-cid='" + stDup + "']").dispatchEvent(dragEv("dragstart", dt));
q("[data-cid='" + stLayla + "']").dispatchEvent(dragEv("dragover", dt));
q("[data-cid='" + stLayla + "']").dispatchEvent(dragEv("drop", dt));
await wait(400);
ok("Story: dropping a component on another of the same type merges them", ev("stCur().components.some(function(c){return c.id==='" + stDup + "';})") === false && ev("stCur().components.length") === 6, ev("stCur().components.length"));
ok("Story: the merge keeps the union of tags and text", ev("storyGet(stCur(),'" + stLayla + "').tags.indexOf('طيارة')>-1") === true && ev("storyGet(stCur(),'" + stLayla + "').body.indexOf('تحب الطيران')>-1") === true);
ok("Story: a merge saves a version first so it can be undone", ev("stCur().versions.some(function(v){return v.label==='before merge';})") === true);
const stPlaceId = ev("stCur().components[2].id");
dt = stDT();
q("[data-cid='" + stPlaceId + "']").dispatchEvent(dragEv("dragstart", dt));
q("[data-cid='" + stLayla + "']").dispatchEvent(dragEv("drop", dt));
await wait(400);
ok("Story: dropping across types is refused and changes nothing", ev("stCur().components.length") === 6 && ev("stCur().versions.filter(function(v){return v.label==='before merge';}).length") === 1);
await stAdd("place", "القاهرة");
click("[data-act='st-automerge']"); await wait(400);
ok("Story: auto-merge folds the duplicate place", ev("stCur().components.filter(function(c){return c.type==='place';}).length") === 1, ev("stCur().components.length"));

/* branches */
click("[data-act='st-tab'][data-id='branches']"); await wait(300);
setv("#sb_name", "لو فضلت"); click("[data-act='st-addbranch']"); await wait(350);
ok("Story: adding a branch", ev("stCur().branches.length") === 2);
const stBr = ev("stCur().branches[1].id");
setv("#sb_name", "نهاية ب"); setv("#sb_parent", stBr); click("[data-act='st-addbranch']"); await wait(350);
ok("Story: a branch can have a branch", ev("stCur().branches[2].parent") === stBr);
click("[data-act='st-viewbranch'][data-id='" + stBr + "']"); await wait(300);
click("[data-act='st-tab'][data-id='components']"); await wait(300);
await stAdd("scene", "مشهد بديل");
ok("Story: a component added while viewing a branch belongs to it", ev("stCur().components[stCur().components.length-1].branch") === stBr);
click("[data-act='st-tab'][data-id='branches']"); await wait(300);
click("[data-act='st-viewbranch'][data-id='main']"); await wait(300);

/* editor: writing, timeline, layers, preview */
await go("#/story", 400);
click("[data-act='st-tab'][data-id='editor']"); await wait(300);
setv("#wr_type", "scene"); setv("#wr_name", "الوصول"); setv("#wr_body", "وصلت ليلى المطار.");
click("[data-act='st-write']"); await wait(400);
ok("Story: the writing box adds a scene and places it on the timeline", ev("stCur().components.some(function(c){return c.name==='الوصول';})") === true && ev("stCur().timeline.length") === 1);
ok("Story: the written text shows it", q("#stText").textContent.indexOf("وصلت ليلى") > -1);
setv("#tl_c", stLayla); setv("#tl_s", "0"); setv("#tl_d", "8");
click("[data-act='st-place']"); await wait(350);
ok("Story: placing a component adds a timeline bar", ev("stCur().timeline.length") === 2 && qa("#page .row[style*='align-items:center'] div[title]").length >= 2, qa("#page .row[style*='align-items:center'] div[title]").length);
setv("#st_time", "2"); await wait(250);
ok("Story: the preview slider shows what is on screen at that time", q("#stFrame").textContent.indexOf("ليلى") > -1 && q("#stFrame").textContent.indexOf("الوصول") > -1);
setv("#st_time", "9"); await wait(250);
ok("Story: later in time the frame changes", q("#stFrame").textContent.indexOf("ليلى") === -1);
setv("#tl_c", stLayla); setv("#tl_s", "0"); setv("#tl_d", "0");
click("[data-act='st-place']"); await wait(300);
ok("Story: a zero duration is refused", ev("stCur().timeline.length") === 2);

/* versions */
click("[data-act='st-tab'][data-id='versions']"); await wait(300);
setv("#sv_label", "قبل الحذف"); click("[data-act='st-snap']"); await wait(350);
const stCnt = ev("stCur().components.length"), stVid = ev("stCur().versions[stCur().versions.length-1].id");
click("[data-act='st-tab'][data-id='components']"); await wait(300);
click("[data-act='st-rm'][data-id='" + stKarim + "']"); await wait(350);
ok("Story: deleting a component removes it", ev("stCur().components.length") === stCnt - 1);
click("[data-act='st-tab'][data-id='versions']"); await wait(300);
click("[data-act='st-restore'][data-id='" + stVid + "']"); await wait(400);
ok("Story: restoring the version brings the component back", ev("stCur().components.length") === stCnt && ev("!!storyGet(stCur(),'" + stKarim + "')") === true);
ok("Story: the restore itself left an undo point", ev("stCur().versions.some(function(v){return v.label==='before restore';})") === true);

/* library */
click("[data-act='st-tab'][data-id='library']"); await wait(300);
ok("Story: the library lists ready components", qa("[data-act='st-lib']").length === 32, qa("[data-act='st-lib']").length);
const stBeforeLib = ev("stCur().components.length");
click("[data-act='st-lib']"); await wait(350);
ok("Story: adding a library component adds a real component", ev("stCur().components.length") === stBeforeLib + 1);

/* export and import through the screen's own file input */
const stTxt = ev("storyExport(stCur())");
ok("Story: the export is JSON text", String(stTxt).charAt(0) === "{", String(stTxt).slice(0, 80));
const stSizeBefore = ev("DB.data.stories.length");
await go("#/story", 700);
for (let i = 0; i < 140 && !q("#st_import"); i++) { if (q("[data-act='st-back']")) click("[data-act='st-back']"); if (i === 70) await go("#/story", 500); await wait(150); }
await wait(300);
const stFile = new (W().File)([stTxt], "s.json", { type: "application/json" });
for (let attempt = 0; attempt < 3 && ev("DB.data.stories.length") === stSizeBefore; attempt++) {
  const dt = new (W().DataTransfer)(); dt.items.add(stFile);
  const stInp = q("#st_import"); if (!stInp) { await wait(200); continue; }
  stInp.files = dt.files; stInp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
  /* the read is a promise the app tracks, so wait for it instead of guessing a delay */
  await ev("lastRead()");
  await wait(150);
}
await wait(300);
ok("Story: importing a story file adds a second story", ev("DB.data.stories.length") === stSizeBefore + 1, ev("DB.data.stories.length"));
ok("Story: the imported story has the same counts and a new id", ev("(function(){var a=DB.data.stories[" + (stSizeBefore - 1) + "],b=DB.data.stories[" + stSizeBefore + "];return a.id!==b.id&&a.components.length===b.components.length&&a.links.length===b.links.length&&a.timeline.length===b.timeline.length;})()") === true, ev("(function(){var a=DB.data.stories[" + (stSizeBefore - 1) + "],b=DB.data.stories[" + stSizeBefore + "];return [a.id!==b.id,a.components.length,b.components.length,a.links.length,b.links.length,a.timeline.length,b.timeline.length].join();})()"));
const stBadFile = new (W().File)(["{nope"], "bad.json");
const stDT3 = new (W().DataTransfer)(); stDT3.items.add(stBadFile);
click("[data-act='st-back']"); await wait(300);
const stInp2 = q("#st_import"); if (stInp2) { stInp2.files = stDT3.files; stInp2.dispatchEvent(new (W().Event)("change", { bubbles: true })); await ev("lastRead()"); }
await wait(300);
ok("Story: a bad file adds nothing", ev("DB.data.stories.length") === stSizeBefore + 1);

/* permissions on the screen */
ev("(function(){var s=DB.data.stories[" + stSizeBefore + "];s.members=[{user:'someone-else',role:'owner'},{user:Tenancy.user.id,role:'viewer'}];STORY.id=s.id;STORY.tab='components';renderPage();})()");
await wait(400);
ok("Story: a viewer sees no add form and no delete buttons", !q("#sc_name") && qa("[data-act='st-rm']").length === 0);
const stBefore2 = ev("DB.data.stories[" + stSizeBefore + "].components.length");
ev("(function(){var b=document.createElement('button');b.dataset.act='st-add';document.body.appendChild(b);b.click();b.remove();})()");
await wait(250);
ok("Story: a write attempt by a viewer is refused", ev("DB.data.stories[" + stSizeBefore + "].components.length") === stBefore2);

/* delete a story */
ev("STORY.id='';renderPage()"); await wait(300);
ev("window.confirm=function(){return true;}");
const stDelBtn = q("[data-act='st-del']");
stDelBtn.click(); await wait(400);
ok("Story: deleting a story removes it", ev("DB.data.stories.length") === stSizeBefore);

/* theme */
ev("(function(){var s=DB.data.stories[0];STORY.id=s.id;STORY.tab='components';renderPage();})()"); await wait(300);
const stDark = ev("document.documentElement.getAttribute('data-theme')");
ev("APP.theme='light';applyTheme();"); await wait(200);
ok("Story: light mode applies to the story screen", ev("document.documentElement.getAttribute('data-theme')") === "light" && !!q("#stGrid"), ev("document.documentElement.getAttribute('data-theme')") + " grid=" + !!q("#stGrid") + " id=" + ev("STORY.id") + " page=" + String(q("#page").textContent).slice(0, 60));
ev("APP.theme='" + stDark + "';applyTheme();STORY.id='';");
