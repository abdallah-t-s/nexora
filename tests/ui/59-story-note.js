section("Story Mode ceiling note");

/* The note above the story screen is the module's own statement of what it can and cannot do.
   It has to match what the module actually does: mixing, trim, level and fades are built, so a
   note that calls them missing is a wrong claim on screen, not a harmless old string. */
await go("#/story", 800);
const noteAr = ev("I18N.ar['note.story']");
const noteEn = ev("I18N.en['note.story']");
ok("Story note: it does not call audio mixing missing", String(noteAr).indexOf("مفيش مونتاج") === -1 && String(noteEn).indexOf("No audio mixing") === -1, String(noteEn).slice(0, 80));
ok("Story note: it names trimming, level, fades and mixing as things that work", String(noteAr).indexOf("مزجها") > -1 && String(noteEn).indexOf("mix them") > -1);
ok("Story note: it still names the real ceiling, sharing between users, and that it needs a server", String(noteAr).indexOf("محتاج سيرفر") > -1 && String(noteEn).indexOf("needs a server") > -1);
ev("DB.data.stories=[];STORY.id='';STORY.tab='components';STORY.sel='';renderPage();");
await wait(500);
setv("#st_title", "note"); click("[data-act='st-new']"); await wait(500);
ok("Story note: the open story screen carries the note text", ev("document.body.textContent").indexOf(String(noteEn).slice(0, 24)) > -1 || ev("document.body.textContent").indexOf(String(noteAr).slice(0, 24)) > -1, ev("String(document.body.textContent).slice(0,60)"));
