section("Story Mode media");

const smPNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const smWAV = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const smBytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
const smFile = (b64, name, type) => new (W().File)([smBytes(b64)], name, { type });
/* A file pick is asynchronous: the screen reads the file, then redraws. The app tracks the
   read as a promise (lastRead), so wait on the real completion instead of a guessed delay;
   the retry stays only for a panel that was mid-redraw when the pick was dispatched. */
async function smPick(sel, file, expect) {
  const seen = () => ev("stCur().components[0].media.length");
  for (let attempt = 0; attempt < 3; attempt++) {
    const dt = new (W().DataTransfer)(); dt.items.add(file);
    const inp = q(sel); if (!inp) { await wait(200); continue; }
    inp.files = dt.files; inp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
    await ev("lastRead()");
    await wait(150);
    if (expect === undefined || seen() === expect) return;
  }
  await wait(200);
}

ev("DB.data.stories=[];STORY.id='';STORY.tab='components';STORY.q='';STORY.type='';STORY.tag='';STORY.cat='';STORY.branch='main';STORY.sel='';");
await go("#/story", 600);
ev("renderPage()"); await wait(400);
setv("#st_title", "media"); click("[data-act='st-new']"); await wait(500);
setv("#sc_type", "character"); setv("#sc_name", "Hero"); click("[data-act='st-add']"); await wait(350);
setv("#sc_type", "place"); setv("#sc_name", "Hall"); click("[data-act='st-add']"); await wait(350);
const smHero = ev("stCur().components[0].id"), smHall = ev("stCur().components[1].id");
click("[data-act='st-sel'][data-id='" + smHero + "']"); await wait(300);
const smUnnamed = [];
for (const tb of ["components", "editor", "branches", "versions", "library", "members"]) {
  ev("STORY.tab='" + tb + "';renderPage()"); await wait(300);
  const bad = ev("JSON.stringify((function(){var o=[];document.querySelectorAll('#page button,#page input,#page select,#page textarea').forEach(function(b){if(b.type==='hidden'||b.type==='file')return;var l=b.id&&document.querySelector('label[for=\"'+b.id+'\"]');var n=(b.tagName==='BUTTON'?(b.textContent||'').trim():'')||b.getAttribute('aria-label')||b.getAttribute('title')||b.getAttribute('placeholder')||(l&&l.textContent.trim())||(b.closest('label')&&b.closest('label').textContent.trim());if(!n)o.push(b.outerHTML.slice(0,70));});return o;})())");
  JSON.parse(bad).forEach((x) => smUnnamed.push(tb + ":" + x));
}
ev("STORY.tab='components';renderPage()"); await wait(300);
ok("Story a11y: every button and field on every Story Mode tab has an accessible name", smUnnamed.length === 0, smUnnamed.slice(0, 40).join(" | "));
ok("Media: the edit panel offers a file field, a drawing pad and stage fields", !!q("#se_media") && !!q("#st_pad") && !!q("#se_x"));

await smPick("#se_media", smFile(smPNG, "dot.png", "image/png"), 1);
ok("Media: picking an image attaches it to the component", ev("stCur().components[0].media.length") === 1 && ev("stCur().components[0].media[0].kind") === "image");
ok("Media: the card shows a thumbnail", qa("[data-cid='" + smHero + "'] img.st-thumb").length === 1);
ok("Media: the panel lists the file with a remove button", qa("#stPanel .st-media").length === 1 && !!q("[data-act='st-detach']"));
await smPick("#se_media", smFile(smWAV, "tone.wav", "audio/wav"), 2);
for (let i = 0; i < 60 && !q("#stPanel audio.st-media"); i++) await wait(100);
if (ev("stCur().components[0].media.length") !== 2) await smPick("#se_media", smFile(smWAV, "tone.wav", "audio/wav"), 2);
ok("Media: picking audio attaches it and draws an audio player", ev("stCur().components[0].media.length") === 2 && qa("#stPanel audio.st-media").length === 1, ev("JSON.stringify(stCur().components[0].media.map(function(m){return m.kind+m.size}))") + " audios=" + qa("#stPanel audio").length);
ok("Media: the audio element has a real source", String(q("#stPanel audio.st-media").getAttribute("src")).indexOf("data:audio/wav") === 0);
await smPick("#se_media", new (W().File)(["<b>x</b>"], "x.html", { type: "text/html" }));
ok("Media: a file that is not an image or audio is refused", ev("stCur().components[0].media.length") === 2);
const smBigB64 = btoa("A".repeat(10)); /* placeholder, a real oversized file follows */
await smPick("#se_media", new (W().File)([new Uint8Array(700 * 1024)], "big.png", { type: "image/png" }));
ok("Media: an oversized image is refused", ev("stCur().components[0].media.length") === 2);
click("[data-act='st-detach'][data-i='1']"); await wait(350);
ok("Media: removing a file removes it and its data", ev("stCur().components[0].media.length") === 1 && ev("Object.keys(stCur().blobs).length") === 1);

/* drawing pad */
const smCv = q("#st_pad"); const smR = smCv.getBoundingClientRect();
const smPtr = (type, x, y) => new (W().PointerEvent)(type, { bubbles: true, clientX: smR.left + x, clientY: smR.top + y, pointerId: 1 });
click("[data-act='st-padsave']"); await wait(300);
ok("Media: saving an empty pad is refused", ev("stCur().components[0].media.length") === 1);
smCv.dispatchEvent(smPtr("pointerdown", 20, 20));
for (let i = 1; i <= 12; i++) q("#st_pad").dispatchEvent(smPtr("pointermove", 20 + i * 15, 20 + i * 10));
D().dispatchEvent(smPtr("pointerup", 200, 140));
const smPix = ev("(function(){var c=document.getElementById('st_pad');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()");
ok("Media: drawing with the pointer puts ink on the pad", smPix > 200, smPix);
const smPixOf = () => ev("(function(){var c=document.getElementById('st_pad');var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()");
click("[data-act='st-padundo']");
ok("Media: undo takes the last stroke off the pad", smPixOf() === 0, smPixOf());
click("[data-act='st-padredo']");
ok("Media: redo puts the undone stroke back", smPixOf() > 200, smPixOf());
click("[data-act='st-padundo']");
ok("Media: undo works again after a redo", smPixOf() === 0, smPixOf());
click("[data-act='st-padredo']");
ok("Media: redo can be used repeatedly", smPixOf() > 200, smPixOf());
smCv.dispatchEvent(smPtr("pointerdown", 20, 20));
for (let i = 1; i <= 12; i++) q("#st_pad").dispatchEvent(smPtr("pointermove", 20 + i * 15, 20 + i * 10));
D().dispatchEvent(smPtr("pointerup", 200, 140));
ok("Media: drawing again after undo puts ink back", smPixOf() > 200);
ok("Media: a new stroke clears the redo stack", ev("(STORY.padRedo||[]).length") === 0, String(ev("(STORY.padRedo||[]).length")));
/* drawing shapes */
click("[data-act='st-padclear']");
setv("#st_tool", "rect");
smCv.dispatchEvent(smPtr("pointerdown", 40, 40));
D().dispatchEvent(smPtr("pointermove", 160, 120));
D().dispatchEvent(smPtr("pointerup", 160, 120));
const smRectPix = smPixOf();
ok("Media: the rectangle tool draws an outline, not a fill", smRectPix > 300 && smRectPix < 3000, smRectPix);
const smEdge = ev("(function(){var c=document.getElementById('st_pad');var k=c.width/c.getBoundingClientRect().width;var d=c.getContext('2d').getImageData(Math.round(40*k),Math.round(80*k),1,1).data;var m=c.getContext('2d').getImageData(Math.round(100*k),Math.round(80*k),1,1).data;return d[3]+','+m[3];})()");
ok("Media: the rectangle has ink on its edge and none in its middle", smEdge.split(",")[0] > 0 && smEdge.split(",")[1] === "0", smEdge);
setv("#st_tool", "ellipse");
smCv.dispatchEvent(smPtr("pointerdown", 180, 100));
D().dispatchEvent(smPtr("pointermove", 260, 160));
D().dispatchEvent(smPtr("pointerup", 260, 160));
ok("Media: the ellipse tool adds ink", smPixOf() > smRectPix);
click("[data-act='st-padundo']");
ok("Media: undo removes the last shape and keeps the rectangle", smPixOf() === smRectPix, smPixOf() + " vs " + smRectPix);
/* fill tool */
const smAlpha = (x, y) => ev("(function(){var c=document.getElementById('st_pad');var k=c.width/c.getBoundingClientRect().width;return c.getContext('2d').getImageData(Math.round(" + x + "*k),Math.round(" + y + "*k),1,1).data[3];})()");
setv("#st_tool", "fill");
const smMid0 = smAlpha(100, 80), smOut0 = smAlpha(320, 200);
smCv.dispatchEvent(smPtr("pointerdown", 100, 80));
D().dispatchEvent(smPtr("pointerup", 100, 80));
const smMid1 = smAlpha(100, 80), smOut1 = smAlpha(320, 200);
ok("Media: the fill tool colours the inside of the shape", smMid0 === 0 && smMid1 > 0, smMid0 + "->" + smMid1);
ok("Media: the fill stays inside the shape and leaves the outside empty", smOut0 === 0 && smOut1 === 0, smOut0 + "->" + smOut1);
click("[data-act='st-padundo']");
ok("Media: undo removes the fill and keeps the outline", smAlpha(100, 80) === 0 && smPixOf() === smRectPix, smAlpha(100, 80) + " pix=" + smPixOf() + " vs " + smRectPix);
/* text tool */
setv("#st_tool", "text");
setv("#st_text", "");
smCv.dispatchEvent(smPtr("pointerdown", 90, 60));
D().dispatchEvent(smPtr("pointerup", 90, 60));
ok("Media: the text tool with an empty box draws nothing", smPixOf() === smRectPix, smPixOf() + " vs " + smRectPix);
setv("#st_text", "NEXORA");
const smBeforeText = smPixOf();
smCv.dispatchEvent(smPtr("pointerdown", 90, 60));
D().dispatchEvent(smPtr("pointerup", 90, 60));
const smTextPix = smPixOf();
ok("Media: the text tool writes the typed text on the pad", smTextPix > smBeforeText + 40, smTextPix + " vs " + smBeforeText);
const smTextLeft = ev("(function(){var c=document.getElementById('st_pad');var k=c.width/c.getBoundingClientRect().width;var d=c.getContext('2d').getImageData(Math.round(92*k),Math.round(50*k),Math.round(30*k),Math.round(20*k)).data;var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()");
ok("Media: the typed text starts at the click point instead of running off the edge", smTextLeft > 10, smTextLeft);
click("[data-act='st-padundo']");
ok("Media: undo removes the text and keeps the rectangle", smPixOf() === smRectPix, smPixOf() + " vs " + smRectPix);
/* layers */
click("[data-act='st-padclear']");
setv("#st_tool", "free");
q("#st_pad").dispatchEvent(smPtr("pointerdown", 30, 30));
for (let i = 1; i <= 8; i++) q("#st_pad").dispatchEvent(smPtr("pointermove", 30 + i * 10, 30));
D().dispatchEvent(smPtr("pointerup", 110, 30));
const smL1Pix = smPixOf();
ok("Media: the first layer holds its own ink", smL1Pix > 40, smL1Pix);
click("[data-act='st-padlayeradd']"); await wait(400);
ok("Media: a new layer starts empty", smPixOf() === 0, smPixOf());
q("#st_pad").dispatchEvent(smPtr("pointerdown", 40, 160));
for (let i = 1; i <= 6; i++) q("#st_pad").dispatchEvent(smPtr("pointermove", 40 + i * 10, 160));
D().dispatchEvent(smPtr("pointerup", 100, 160));
const smL2Pix = smPixOf();
ok("Media: drawing on the second layer leaves the first alone", smL2Pix > 30 && ev("stPadState().layers.length") === 2, smL2Pix + " layers=" + ev("stPadState().layers.length"));
const smOtherVisible = ev("(function(){var cs=document.querySelectorAll('[data-padcanvas]');var n=0;cs.forEach(function(c){if(c.id!=='st_pad'){var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var k=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)k++;if(k>0)n++;}});return n;})()");
ok("Media: the other visible layers stay on screen while drawing on the active one", smOtherVisible === 1, smOtherVisible);
const smCompBoth = ev("(function(){stPadCommit();var c=stPadComposite();var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()");
ok("Media: the saved image combines the visible layers", smCompBoth === smL1Pix + smL2Pix, smCompBoth + " vs " + (smL1Pix + smL2Pix));
click("[data-act='st-padlayervis'][data-i='0']"); await wait(400);
const smCompHidden = ev("(function(){stPadCommit();var c=stPadComposite();var d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;var n=0;for(var i=3;i<d.length;i+=4)if(d[i]>0)n++;return n;})()");
ok("Media: hiding a layer keeps its ink out of the saved image", smCompHidden === smL2Pix, smCompHidden + " vs " + smL2Pix);
click("[data-act='st-padlayervis'][data-i='0']"); await wait(400);
click("[data-act='st-padlayer'][data-i='0']"); await wait(400);
ok("Media: switching back to a layer shows that layer's own ink", smPixOf() === smL1Pix, smPixOf() + " vs " + smL1Pix);
click("[data-act='st-padlayer'][data-i='1']"); await wait(400);
ok("Media: the second layer keeps what was drawn on it", smPixOf() === smL2Pix, smPixOf() + " vs " + smL2Pix);
setv("#st_tool", "free");

click("[data-act='st-padsave']"); await wait(600);
ok("Media: saving the drawing attaches a PNG image", ev("stCur().components[0].media.length") === 2 && ev("stCur().components[0].media[1].name") === "drawing.png" && ev("storyMediaData(stCur(),stCur().components[0].media[1]).indexOf('data:image/png')") === 0);

/* stage position */
click("[data-act='st-sel'][data-id='" + smHero + "']"); await wait(300);
setv("#se_x", "25"); setv("#se_y", "70"); setv("#se_w", "40"); click("[data-act='st-stage']"); await wait(350);
ok("Media: the stage position is saved", ev("stCur().components[0].props.x") === 25 && ev("stCur().components[0].props.y") === 70 && ev("stCur().components[0].props.w") === 40);

/* visual preview */
click("[data-act='st-tab'][data-id='editor']"); await wait(300);
setv("#tl_c", smHero); setv("#tl_s", "0"); setv("#tl_d", "10"); click("[data-act='st-place']"); await wait(350);
setv("#tl_c", smHall); setv("#tl_s", "4"); setv("#tl_d", "4"); click("[data-act='st-place']"); await wait(350);
setv("#st_time", "5"); await wait(300);
ok("Media: the preview draws a stage with one actor per item on screen", qa("#stFrame .st-stage .st-actor").length === 2, qa("#stFrame .st-stage .st-actor").length);
ok("Media: an actor with an image draws the image at its stage position", qa("#stFrame .st-actor img").length === 1 && q("#stFrame .st-actor").style.left === "25%" && q("#stFrame .st-actor").style.top === "70%");
ok("Media: an actor without an image draws its name", q("#stFrame .st-actor:nth-child(2)").textContent.indexOf("Hall") > -1);
setv("#st_time", "9"); await wait(300);
ok("Media: later the stage holds only what is still on", qa("#stFrame .st-stage .st-actor").length === 1);

/* dragging an actor on the stage */
setv("#st_time", "5"); await wait(300);
const smAct = q("#stFrame .st-actor"); const smAid = smAct.dataset.actor; const smSr = smAct.parentNode.getBoundingClientRect();
smAct.dispatchEvent(new (W().PointerEvent)("pointerdown", { bubbles: true, clientX: smSr.left + smSr.width * 0.25, clientY: smSr.top + smSr.height * 0.7, pointerId: 3 }));
D().dispatchEvent(new (W().PointerEvent)("pointermove", { bubbles: true, clientX: smSr.left + smSr.width * 0.6, clientY: smSr.top + smSr.height * 0.4, pointerId: 3 }));
D().dispatchEvent(new (W().PointerEvent)("pointerup", { bubbles: true, clientX: smSr.left + smSr.width * 0.6, clientY: smSr.top + smSr.height * 0.4, pointerId: 3 }));
await wait(400);
const smGx = ev("(function(){var c=stCur().components.filter(function(c){return c.id==='" + smAid + "'})[0];return c.props.x+','+c.props.y;})()");
ok("Media: dragging an actor saves its new stage position", smGx === "60,40", smGx);
ok("Media: the actor is drawn at the new position", q("#stFrame .st-actor").style.left === "60%" && q("#stFrame .st-actor").style.top === "40%");

/* draggable timeline bars */
const smBar = q("[data-tl]"); const smTr = smBar.parentNode; const smW = smTr.getBoundingClientRect().width, smEnd = Number(smTr.dataset.end);
const smDir = ev("document.documentElement.getAttribute('dir')") === "rtl" ? -1 : 1;
const smItem = smBar.dataset.tl, smStart0 = ev("stCur().timeline.filter(function(t){return t.id==='" + smItem + "'})[0].start");
smBar.dispatchEvent(new (W().PointerEvent)("pointerdown", { bubbles: true, clientX: 500, clientY: 300, pointerId: 2 }));
D().dispatchEvent(new (W().PointerEvent)("pointermove", { bubbles: true, clientX: 500 + smDir * smW * 3 / smEnd, clientY: 300, pointerId: 2 }));
D().dispatchEvent(new (W().PointerEvent)("pointerup", { bubbles: true, clientX: 500, clientY: 300, pointerId: 2 }));
await wait(500);
ok("Media: dragging a timeline bar moves the item by whole steps", ev("stCur().timeline.filter(function(t){return t.id==='" + smItem + "'})[0].start") === smStart0 + 3, ev("stCur().timeline.filter(function(t){return t.id==='" + smItem + "'})[0].start") + " vs " + smStart0);
ok("Media: the drag keeps the item's length", ev("stCur().timeline.filter(function(t){return t.id==='" + smItem + "'})[0].duration") === 10);

/* a story file with media round-trips through the screen */
const smTxt = ev("storyExport(stCur())");
const smN = ev("DB.data.stories.length");
for (let i = 0; i < 80 && !q("#st_import"); i++) { if (q("[data-act='st-back']")) click("[data-act='st-back']"); await wait(150); }
await wait(300);
const smDT = new (W().DataTransfer)(); smDT.items.add(new (W().File)([smTxt], "m.json", { type: "application/json" }));
const smInp = q("#st_import"); smInp.files = smDT.files; smInp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
for (let i = 0; i < 120 && ev("DB.data.stories.length") === smN; i++) await wait(100);
await wait(300);
ok("Media: an imported story keeps its images", ev("(function(){var s=DB.data.stories[DB.data.stories.length-1];return storyFirstImage(s,s.components[0]).indexOf('data:image/png')===0;})()") === true);

/* performance: 5,000 components on the screen */
ev("(function(){var s=storyNew('big',Tenancy.user.id);for(var i=0;i<5000;i++)storyAddComponent(s,{type:STORY_TYPES[i%10],name:'Item '+i,tags:'t'+(i%80),body:'text '+i,category:'c'+(i%12)});for(var j=1;j<3000;j++)storyLink(s,s.components[j].id,s.components[j-1].id,'next');DB.data.stories.push(s);STORY.id=s.id;STORY.tab='components';STORY.limit=60;STORY.q='';STORY.type='';STORY.tag='';STORY.cat='';STORY.branch='main';})()");
const smT0 = Date.now(); ev("renderPage()"); const smMs = Date.now() - smT0;
ok("Media: the screen with 5,000 components draws in under 1.5 seconds", smMs < 1500 && qa("#stGrid [data-cid]").length === 60, smMs + " ms, " + qa("#stGrid [data-cid]").length + " cards");
const smT1 = Date.now(); setv("#st_q", "item 49"); for (let i = 0; i < 40 && qa("#stGrid [data-cid]").length === 0; i++) await wait(50); const smMs2 = Date.now() - smT1;
ok("Media: searching 5,000 components updates the list quickly", qa("#stGrid [data-cid]").length > 0 && smMs2 < 1500, smMs2 + " ms, " + qa("#stGrid [data-cid]").length);
const smT2 = Date.now(); ev("STORY.q='';STORY.limit=5000;renderPage()"); for (let i = 0; i < 120 && qa("#stGrid [data-cid]").length !== 5000; i++) await wait(50); const smMs3 = Date.now() - smT2;
ok("Media: drawing all 5,000 cards at once still finishes in under 4 seconds", qa("#stGrid [data-cid]").length === 5000 && smMs3 < 4000, smMs3 + " ms");

/* clean up so the next modules start clean */
ev("DB.data.stories=[];STORY.id='';STORY.limit=60;STORY.q='';DB.save();");
