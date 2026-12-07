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
ok("Clip: the trim is kept on the clip", ev("JSON.stringify(storyClip(stCur().components[0].media[0]))") === '{"start":1,"end":2,"gain":1}', ev("JSON.stringify(storyClip(stCur().components[0].media[0]))"));
ok("Clip: the player carries the clip so playback can follow it", ev("(function(){var a=document.querySelector('audio[data-clip]');if(!a)return 'none';var c=JSON.parse(a.dataset.clip);return c.start+'|'+c.end;})()") === "1|2", ev("(function(){var a=document.querySelector('audio[data-clip]');return a?a.dataset.clip:'none';})()"));
setv("#st_tr0", "5"); await wait(300);
ok("Clip: an end before the start is refused and the window is kept", ev("storyClip(stCur().components[0].media[0]).start") === 1, ev("JSON.stringify(storyClip(stCur().components[0].media[0]))"));
ev("STORY.id='';STORY.sel='';renderPage()"); await wait(400);
ok("Storage: the story list shows the space all stories use", !!q("#st_liststore") && q("#st_liststore").textContent.indexOf("%") > 0, q("#st_liststore") && q("#st_liststore").textContent);
ok("Storage: the list number is the one the logic computes", ev("document.querySelector('#st_liststore').textContent.indexOf(String(storyAllStoreUse(stStories()).pct))") > -1, ev("document.querySelector('#st_liststore').textContent"));
ev("DB.data.stories=[];STORY.id='';STORY.sel='';DB.save();");
