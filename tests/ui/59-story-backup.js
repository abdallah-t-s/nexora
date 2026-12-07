section("Story Mode backup");

/* A story's audio lives in the story itself (st.blobs), so the whole-database backup is the only
   copy of it. If a restore dropped the bytes the clip would come back as an empty row, so this
   walks a real clip through export and import and checks the bytes, the hash and the trim. */
ev("DB.data.stories=[];STORY.id='';STORY.tab='components';STORY.q='';STORY.type='';STORY.tag='';STORY.cat='';STORY.branch='main';STORY.sel='';");
await go("#/story", 800);
setv("#st_title", "backup story"); click("[data-act='st-new']"); await wait(500);
setv("#sc_type", "sound"); setv("#sc_name", "Narration"); click("[data-act='st-add']"); await wait(350);
const bkWav = "UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const bkId = ev("stCur().components[0].id");
ev("storyAttach(stCur()," + JSON.stringify(bkId) + ",{name:'take.wav',data:'data:audio/wav;base64," + bkWav + "'})");
ev("storyClipSet(stCur()," + JSON.stringify(bkId) + ",0,{start:0.25,end:0.6,gain:0.8})");
ok("Story backup: the component carries an audio clip", ev("stCur().components[0].media.length") === 1, ev("JSON.stringify(stCur().components[0].media||[])"));
const bkData = ev("stCur().blobs[stCur().components[0].media[0].hash]");
const bkSnap = ev("DB.exportJSON()");
ok("Story backup: the backup file carries the audio bytes", typeof bkSnap === "string" && bkSnap.indexOf(bkWav) > -1, typeof bkSnap === "string" ? bkSnap.length : bkSnap);
ev("DB.data.stories=[]");
ok("Story backup: the story is gone before the restore", ev("(DB.data.stories||[]).length") === 0);
const bkImp = ev("JSON.stringify(DB.importJSON(" + JSON.stringify(bkSnap) + "))");
ok("Story backup: the story comes back from the backup", bkImp.indexOf('"ok":true') > -1 && ev("(DB.data.stories||[]).length") === 1, bkImp.slice(0, 60));
ok("Story backup: the clip is on the component again", ev("((DB.data.stories[0].components[0].media||[]).length)") === 1, ev("JSON.stringify((DB.data.stories[0].components[0].media||[]))"));
ok("Story backup: the audio bytes are identical after the restore", ev("DB.data.stories[0].blobs[DB.data.stories[0].components[0].media[0].hash]") === bkData);
ok("Story backup: the clip keeps its trim window", ev("JSON.stringify(storyClip(DB.data.stories[0].components[0].media[0]))") === '{"start":0.25,"end":0.6,"gain":0.8,"fadeIn":0,"fadeOut":0}', ev("JSON.stringify(storyClip(DB.data.stories[0].components[0].media[0]))"));
ev("STORY.id=DB.data.stories[0].id;STORY.tab='components';STORY.sel=" + JSON.stringify(bkId) + ";renderPage();");
await wait(400);
ok("Story backup: the restored clip shows its trim fields on screen", !!q("#st_tr0") && q("#st_tr0").value === "0.25" && !!q("#st_te0") && q("#st_te0").value === "0.6", (q("#st_tr0") || {}).value + " / " + (q("#st_te0") || {}).value);
