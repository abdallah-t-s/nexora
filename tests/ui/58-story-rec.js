section("Story Mode recording");

/* A headless run cannot hear a microphone, so the recorder itself is replaced with a stand-in that
   hands back a real WAV blob. Everything after it - the read, the length and byte guards, the attach,
   the redraw - is the screen's own code. The capture device is the one part a browser run cannot check. */
ev("DB.data.stories=[];STORY.id='';STORY.tab='components';STORY.q='';STORY.type='';STORY.tag='';STORY.cat='';STORY.branch='main';STORY.sel='';");
await go("#/story", 800);
ev("renderPage()"); await wait(300);
setv("#st_title", "rec"); click("[data-act='st-new']"); await wait(500);
setv("#sc_type", "sound"); setv("#sc_name", "Narration"); click("[data-act='st-add']"); await wait(350);
click("[data-act='st-sel'][data-id='" + ev("stCur().components[0].id") + "']"); await wait(300);
ok("Recording: the edit panel offers a record button", !!q("[data-act='st-rec']"));
ok("Recording: the button reads as a record control", !!q("[data-act='st-rec']") && q("[data-act='st-rec']").textContent.indexOf("سجّل") >= 0, q("[data-act='st-rec']") && q("[data-act='st-rec']").textContent);

const srWav = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
ev("(function(){var W=Uint8Array.from(atob('" + srWav + "'),function(c){return c.charCodeAt(0);});function R(){this.state='inactive';this.ondataavailable=null;this.onstop=null;}R.prototype.start=function(){this.state='recording';};R.prototype.stop=function(){this.state='inactive';if(this.ondataavailable)this.ondataavailable({data:new Blob([W],{type:'audio/wav'})});if(this.onstop)this.onstop();};window.MediaRecorder=R;navigator.mediaDevices=navigator.mediaDevices||{};navigator.mediaDevices.getUserMedia=function(){return Promise.resolve({getTracks:function(){return [{stop:function(){}}];}});};return 'patched';})()");

click("[data-act='st-rec']"); await wait(500);
ok("Recording: pressing record starts a recording", ev("!!STORY_REC.rec") === true);
ok("Recording: while recording the button offers to stop", !!q("[data-act='st-rec']") && q("[data-act='st-rec']").textContent.indexOf("وقّف") >= 0, q("[data-act='st-rec']") && q("[data-act='st-rec']").textContent);
click("[data-act='st-rec']"); await ev("lastRead()"); await wait(500);
ok("Recording: stopping attaches the clip to the component", ev("stCur().components[0].media.length") === 1 && ev("stCur().components[0].media[0].kind") === "audio", ev("JSON.stringify(stCur().components[0].media||[])"));
ok("Recording: the clip is named for the moment it was recorded", ev("String(stCur().components[0].media[0].name).indexOf('recording-')") === 0, ev("String(stCur().components[0].media[0].name)"));
ok("Recording: the clip is stored once in the story blobs", ev("Object.keys(stCur().blobs||{}).length") === 1);
ok("Recording: the clip is listed as audio for the component", ev("storyAudio(stCur(),stCur().components[0]).length") === 1);
ok("Recording: the button returns to record after stopping", !!q("[data-act='st-rec']") && q("[data-act='st-rec']").textContent.indexOf("سجّل") >= 0);
ok("Recording: a clip over two minutes is refused with its reason on screen", ev("stReason(storyRecAttach(stCur(),stCur().components[0].id,{data:'data:audio/wav;base64," + srWav + "',sec:121}).reason)").indexOf("دقيقتين") >= 0);

ok("Storage: the panel shows how much of the browser store the stories use", !!q("#st_store") && q("#st_store").textContent.indexOf("%") > 0, q("#st_store") && q("#st_store").textContent);
ok("Storage: the number on screen is the one the logic computes", ev("document.querySelector('#st_store').textContent.indexOf(String(storyStoreBand(stCur()).pct))") > -1, ev("document.querySelector('#st_store').textContent"));
ev("STORY_STORE_BUDGET=100;renderPage()"); await wait(300);
ok("Storage: a full store is named on screen instead of failing silently", (q("#st_store") || {textContent:""}).textContent.indexOf("حد المتصفح") > 0, q("#st_store") && q("#st_store").textContent);
ev("STORY_STORE_BUDGET=5*1024*1024;renderPage()"); await wait(300);
ok("Clip: an audio file gets trim and volume controls", !!q("#st_tr0") && !!q("#st_te0") && !!q("#st_tg0"));
setv("#st_tr0", "1"); await wait(300); setv("#st_te0", "2"); await wait(300);
ok("Clip: the trim is kept on the clip", ev("JSON.stringify(storyClip(stCur().components[0].media[0]))") === '{"start":1,"end":2,"gain":1,"fadeIn":0,"fadeOut":0}', ev("JSON.stringify(storyClip(stCur().components[0].media[0]))"));
ok("Clip: the player carries the clip so playback can follow it", ev("(function(){var a=document.querySelector('audio[data-clip]');if(!a)return 'none';var c=JSON.parse(a.dataset.clip);return c.start+'|'+c.end;})()") === "1|2", ev("(function(){var a=document.querySelector('audio[data-clip]');return a?a.dataset.clip:'none';})()"));
setv("#st_tr0", "5"); await wait(300);
ok("Clip: an end before the start is refused and the window is kept", ev("storyClip(stCur().components[0].media[0]).start") === 1, ev("JSON.stringify(storyClip(stCur().components[0].media[0]))"));
/* mixing: its own component so the earlier recording stays out of the way */
setv("#sc_type", "sound"); setv("#sc_name", "Mix bed"); click("[data-act='st-add']"); await wait(400);
const bedId = ev("stCur().components[stCur().components.length-1].id");
click("[data-act='st-sel'][data-id='" + bedId + "']"); await wait(350);
function asArr(v) { if (typeof v === "string") { try { return JSON.parse(v); } catch (e) { return []; } } return v || []; }
const SELMED = "(((stCur().components||[]).filter(function(c){return c.id===STORY.sel;})[0]||{}).media||[])";
const bedMedia = () => asArr(ev("JSON.stringify(" + SELMED + ")"));
const mixNames = () => ev("JSON.stringify(" + SELMED + ".map(function(m){return m.name;}))");
ok("Mix: the new component starts with no media", bedMedia().length === 0, mixNames());
async function srAttach(b64, name) {
  const dt = new (W().DataTransfer)();
  dt.items.add(new (W().File)([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], name, { type: "audio/wav" }));
  const inp = q("#se_media");
  inp.files = dt.files; inp.dispatchEvent(new (W().Event)("change", { bubbles: true }));
  await ev("lastRead()"); await wait(450);
}
await srAttach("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", "a.wav");
await srAttach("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", "b.wav");
/* a waveform per audio clip, drawn from the decoded bytes */
for (let i = 0; i < 30 && qa("canvas.st-wave[data-drawn]").length < 2; i++) { await realSleep(200); await wait(60); }
ok("Wave: every audio clip gets a canvas", qa("canvas.st-wave").length >= 2, String(qa("canvas.st-wave").length));
ok("Wave: the waveform is drawn from the real bytes", qa("canvas.st-wave[data-drawn]").length >= 2, String(qa("canvas.st-wave[data-drawn]").length));
/* dragging across the picture sets that clip's window; a click is not a drag */
const wvCv = qa("canvas.st-wave")[0];
const wvHash = wvCv ? wvCv.dataset.h : "";
const wvDur = Number(ev("(function(){var w=STORY_WAVE[" + JSON.stringify(wvHash) + "];return w?w.dur:0;})()")) || 0;
const wvClip = (h) => JSON.parse(ev("(function(){var s=stCur(),cs=s.components||[];for(var i=0;i<cs.length;i++){var md=cs[i].media||[];for(var j=0;j<md.length;j++)if(md[j].hash===" + JSON.stringify(h) + ")return JSON.stringify(storyClip(md[j]));}return '{}';})()") || "{}");
const wvRect = wvCv ? wvCv.getBoundingClientRect() : { left: 0, top: 0, width: 0, height: 0 };
const wvPt = (t, x) => new (W().PointerEvent)(t, { bubbles: true, cancelable: true, clientX: x, clientY: wvRect.top + 8, pointerId: 1, pointerType: "mouse", isPrimary: true });
if (wvCv && wvDur > 0) {
  wvCv.dispatchEvent(wvPt("pointerdown", wvRect.left + wvRect.width * 0.1));
  wvCv.dispatchEvent(wvPt("pointermove", wvRect.left + wvRect.width * 0.5));
  wvCv.dispatchEvent(wvPt("pointerup", wvRect.left + wvRect.width * 0.5));
  await wait(300);
}
const wvScrubbed = wvClip(wvHash);
const wvNear = (v, w) => Math.abs(Number(v) - w) <= 0.02;
ok("Scrub: a drag sets the clip's window from the file's own length",
  wvDur > 0 && wvNear(wvScrubbed.start, Math.round(wvDur * 0.1 * 100) / 100) && wvNear(wvScrubbed.end, Math.round(wvDur * 0.5 * 100) / 100),
  wvDur + "s " + JSON.stringify(wvScrubbed));
const wvCv2 = qa("canvas.st-wave")[0];
const wvRect2 = wvCv2 ? wvCv2.getBoundingClientRect() : wvRect;
const wvPt2 = (t, x) => new (W().PointerEvent)(t, { bubbles: true, cancelable: true, clientX: x, clientY: wvRect2.top + 8, pointerId: 1, pointerType: "mouse", isPrimary: true });
if (wvCv2) { wvCv2.dispatchEvent(wvPt2("pointerdown", wvRect2.left + wvRect2.width * 0.7)); wvCv2.dispatchEvent(wvPt2("pointerup", wvRect2.left + wvRect2.width * 0.7)); await wait(200); }
const wvClicked = wvClip(wvHash);
ok("Scrub: a click on the picture is not a drag and keeps the window", wvClicked.start === wvScrubbed.start && wvClicked.end === wvScrubbed.end, JSON.stringify(wvClicked));
/* the plain player follows the clip's fade: with a fade-in it starts at silence */
const wvSetClip = (patch) => ev("(function(){var s=stCur(),cs=s.components||[],h=" + JSON.stringify(wvHash) + ",p=" + JSON.stringify(patch) + ";for(var i=0;i<cs.length;i++){var md=cs[i].media||[];for(var j=0;j<md.length;j++)if(md[j].hash===h)return JSON.stringify(storyClipSet(s,cs[i].id,j,p));}return '{}';})()");
wvSetClip({ start: 0, end: 0, gain: 0.8, fadeIn: 0.2, fadeOut: 0.2 });
ev("renderPage()"); await wait(250);
const wvRow = () => qa("canvas.st-wave").filter((c) => c.dataset.h === wvHash)[0];
const wvAudioOf = () => { const r = wvRow(); return r && r.parentNode ? r.parentNode.querySelector("audio[data-clip]") : null; };
const wvA1 = wvAudioOf();
if (wvA1) wvA1.dispatchEvent(new (W().Event)("play", { bubbles: true }));
ok("Fade: the plain player starts at silence when the clip fades in", !!wvA1 && wvA1.volume === 0, String(wvA1 ? wvA1.volume : -1));
wvSetClip({ start: 0, end: 0, gain: 0.8, fadeIn: 0, fadeOut: 0 });
ev("renderPage()"); await wait(250);
const wvA2 = wvAudioOf();
if (wvA2) wvA2.dispatchEvent(new (W().Event)("play", { bubbles: true }));
ok("Fade: without a fade the plain player plays at the clip's volume", !!wvA2 && Math.abs(wvA2.volume - 0.8) < 0.01, String(wvA2 ? wvA2.volume : -1));
ok("Mix: two audio clips on a component offer a mix button", bedMedia().length === 2 && !!q("[data-act='st-mix']"), mixNames());
/* a fade on the first clip: it is stored on the clip and the mix still lands */
const fadeEl = q("#st_tf0");
if (fadeEl) { fadeEl.value = "0.5"; fadeEl.dispatchEvent(new (W().Event)("change", { bubbles: true })); await wait(400); }
ok("Fade: a fade set on a clip is stored on it", ev("storyClip(" + SELMED + "[0]).fadeIn") === 0.5 && ev("storyClip(" + SELMED + "[0]).fadeOut") === 0.5, ev("JSON.stringify(storyClip(" + SELMED + "[0]))"));
click("[data-act='st-mix']");
let sawBusy = false;
for (let i = 0; i < 25; i++) { const b2 = q("[data-act='st-mix']"); if (b2 && b2.disabled) { sawBusy = true; break; } await realSleep(30); }
ok("Mix: the button is disabled while the mix runs, or the mix already landed", sawBusy || bedMedia().length >= 3, sawBusy ? "disabled" : "finished first: " + mixNames());
click("[data-act='st-mix']");
for (let i = 0; i < 40 && bedMedia().length < 3; i++) { await realSleep(250); await wait(60); }
const mixed = bedMedia();
ok("Mix: mixing attaches one new audio file", mixed.length === 3 && mixed[2].kind === "audio", mixNames() + " toast:" + ev("String((document.querySelector('.toast')||{}).textContent||'')"));
ok("Mix: the mixed file is named as a mix", String(mixed[2] && mixed[2].name).indexOf("mix-") === 0, mixNames());
ok("Mix: the mixed file is real WAV audio, not an empty stub", ev("storyMediaData(stCur()," + SELMED + "[2]).indexOf('data:audio/wav;base64,UklGR')") === 0 && (mixed[2] || {}).size > 1000, ev("String((" + SELMED + "[2]||{}).size)"));
ok("Mix: the second click while it ran did not attach another copy", bedMedia().length === 3, mixNames());
/* a mix falls out of date when the clips it was made from change */
const mixFreshBefore = /out of date|قديم/.test(D().body.innerText);
ev("(function(){var s=stCur(),c=storyGet(s,STORY.sel),md=(c.media||[]).filter(function(m){return m.kind==='audio'&&!m.mix;}),i=(c.media||[]).indexOf(md[0]),cur=storyClip(md[0]);return JSON.stringify(storyClipSet(s,c.id,i,{start:cur.start,end:cur.end,gain:0.3,fadeIn:cur.fadeIn,fadeOut:cur.fadeOut}));})()");
ev("renderPage()"); await wait(350);
const mixFreshAfter = /out of date|قديم/.test(D().body.innerText);
ok("Mix: a mix whose source clip changed is marked out of date", !mixFreshBefore && mixFreshAfter, "before=" + mixFreshBefore + " after=" + mixFreshAfter);
/* the same file attached twice: one hash, two rows, and both rows get a waveform */
const dupData = ev("(function(){var s=stCur(),c=storyGet(s,STORY.sel);var a=(c.media||[]).filter(function(m){return m.kind==='audio'&&!m.mix;})[0];return a?storyMediaData(s,a):'';})()");
setv("#sc_type", "sound"); setv("#sc_name", "Twin");
click("[data-act='st-add']"); await wait(350);
ev("(function(){var s=stCur();STORY.sel=s.components[s.components.length-1].id;renderPage();return 'ok';})()"); await wait(300);
ev("(function(){var s=stCur(),c=storyGet(s,STORY.sel);storyAttach(s,c.id,{name:'same-1.wav',data:" + JSON.stringify(dupData) + "});storyAttach(s,c.id,{name:'same-2.wav',data:" + JSON.stringify(dupData) + "});renderPage();return 'ok';})()");
for (let i = 0; i < 30 && qa("canvas.st-wave[data-drawn]").length < 2; i++) { await realSleep(200); await wait(60); }
ok("Wave: the same file attached twice draws a waveform on both rows", qa("canvas.st-wave").length === 2 && qa("canvas.st-wave[data-drawn]").length === 2, qa("canvas.st-wave").length + " canvases, " + qa("canvas.st-wave[data-drawn]").length + " drawn");
ev("STORY.id='';STORY.sel='';renderPage()"); await wait(400);
ok("Storage: the story list shows the space all stories use", !!q("#st_liststore") && q("#st_liststore").textContent.indexOf("%") > 0, q("#st_liststore") && q("#st_liststore").textContent);
ok("Storage: the list number is the one the logic computes", ev("document.querySelector('#st_liststore').textContent.indexOf(String(storyAllStoreUse(stStories()).pct))") > -1, ev("document.querySelector('#st_liststore').textContent"));
ev("DB.data.stories=[];STORY.id='';STORY.sel='';DB.save();");
