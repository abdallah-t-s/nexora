# Story Mode

Story Mode builds a story out of separate components. It is a module of NEXORA, not a separate
app: it uses the same store, backup, tenancy, language and theme. Status: **Limited**. Everything
below that says "works" is covered by a test (see the last section). What it does not do is listed
under "Not built".

## The model

A story is one object in `DB.data.stories`:

| Field | Meaning |
| --- | --- |
| `components` | Every piece of the story. Each has `type`, `name`, `category`, `tags`, `body`, `layer`, `branch`, `props` |
| `links` | Pairs of components with a free-text `kind` ("friend", "lives in") |
| `branches` | A tree. `main` is the root. Each branch has a `parent` and an optional split point `from` |
| `timeline` | Placements: a component, a `start`, a `duration` |
| `versions` | Saved snapshots, newest 20 kept |
| `members` | `{user, role}` with role owner, editor or viewer |

Component types: character, background, tool, effect, sound, music, place, scene, chapter,
timeline, and custom (with its own type name).

Because the whole story is one object, backup, export, import and versions treat it as one unit.

## What works

- **Components**: add, edit, delete, one at a time. Editing one never touches another.
- **Links**: any component to any other, including across types. A component cannot link to
  itself and the same pair and kind cannot be linked twice.
- **Merge**: drag a component onto another of the same type, or use "Merge selected into this", or
  "Auto-merge duplicates" (same type, same name ignoring case and spacing). Merging joins the
  tags and text, moves the links across, drops duplicate links and self-links, and saves a version
  first so it can be undone. Different types are refused.
- **Branches**: a storyline can have several branches and each branch can have branches. A branch
  shows its own components plus its ancestors'. Deleting a branch deletes its sub-branches and
  moves their components to the parent.
- **Editor**: a writing box that adds a scene or chapter and places it on the timeline, a timeline
  with layers (lower layers draw first), and a preview slider that lists what is on screen at each
  time plus the written text in timeline order.
- **Export and import**: a whole story, or a part (the current search results, or chosen types or
  ids; links are kept only when both ends are in). Import always creates new ids, so importing
  twice never collides. Bad files are refused with no change.
- **Images, audio and drawing**: attach an image or an audio file to a component (up to 4 per
  component; image 600 KB, audio 1.5 MB, 12 MB per story), or draw on the built-in pad and save the
  drawing as an image. Files are stored once per story and referenced by components and versions,
  so a version does not copy them. Export carries the files; import restores them.
- **Drawing pad**: freehand brush, line, rectangle, ellipse, text and fill, colour, size, undo and
  redo (20 steps each), on as many layers as you like. Every layer can be raised or lowered in the
  stack, hidden, or given its own opacity; saving a drawing combines the visible layers at their
  opacities. Fill works inside a closed outline.
- **Recording**: record a clip in the browser with the microphone and attach it to a component. The
  clip takes the same path as a picked audio file, so it is stored once, counts against the audio
  and story caps, travels with export and versions, and plays in the panel and the preview. A
  recording stops at two minutes on its own, and a clip that arrives longer than that is refused with
  its reason. Without microphone permission the screen says so and changes nothing.
- **Clip edit**: any audio file or recording can be trimmed - a start and an end in seconds - and
  played at its own volume from 0 to 200 percent. The edit rides on the reference, so the stored
  bytes, the byte caps, versions and export are untouched; the player starts at the trim, stops at
  its end and snaps back if the listener seeks before it. An end at or before the start, or a volume
  outside the range, is refused with its reason and the clip keeps the window it had.
- **Visual preview**: the preview slider draws a stage. Each component on screen at that time is
  drawn in layer order at its stage position (x, y, width in percent), with its image or its name.
  Audio of those components shows a player.
- **Timeline**: drag a bar to move it in whole steps, or place components with number fields.
- **Library**: 32 starter templates (characters, places, backgrounds, tools, effects, sound, music,
  scenes, chapters). They are written for NEXORA and can be edited like any component.
- **Search**: by name or text, tag, type and category, combined.
- **Versions**: save a named copy, see what changed against the current state, restore. A restore
  saves the state it replaced first.
- **Storage meter**: the media panel counts what the stories use - each file once, plus the story
  text - against a 5 MB planning budget, shows the number and the share, warns when it passes four
  fifths, and names the browser's own ceiling when the budget is reached. The story list shows the
  same measure across every story, so the space is visible before a story is opened. The real limit belongs to
  the browser; the meter makes it visible before a write fails.
- **Mixing**: a component with two or more audio clips gets a "Mix clips" button. It decodes each
  clip in the browser, layers them from zero inside each clip's own trim window at its own volume,
  renders one mono track offline and attaches the result as a new audio file named `mix-...`. The mix
  is an ordinary clip afterwards: it can be trimmed, given a volume, used in a scene and exported with
  the story. A mix records the clips it was made from, so when one of them changes the panel says the
  mix is out of date and the mix button renders it again. Every clip's trim, volume and fade travel
  with the file when a story is exported and come
  back on import. A clip can carry a fade of up to ten seconds at its start and its
  end, and the mix ramps it; the plain player follows the same ramp while it plays, so a fade is
  heard there too. Two clips minimum; a mix longer than three minutes, or a clip whose window runs past its
  own end, is refused with its reason and nothing is written.
- **Waveform**: every audio clip in the media panel draws its own waveform on a small canvas, from
  that file's decoded bytes, with the part inside the clip's trim window bright and the rest dim, so
  the trim is visible before playing. The peaks are cached per file for the session and nothing extra
  is stored. Attaching the same file to two clips draws a waveform on both rows. Dragging across it
  sets that clip's window (a drag shorter than a twentieth of a second is a click and changes
  nothing), and the From and To fields do the same for a keyboard.
- **Permissions**: each story can carry a member list. The screen asks `storyCan()` before every
  write. A viewer reads and exports only. A story without a member list is open to whoever has
  the browser.
- **Theme and language**: Arabic and English, right to left and left to right, dark and light.

## Not built (needs more work or a server)

- A mix is a file: it does not change when a source clip does, so the panel marks it out of date and
  the mix button has to render a fresh one. Playback is the browser's own
  player, so sound output cannot be checked by the automatic tests, only that the player, its source
  and the decoded buffer exist. The microphone itself cannot be
  heard by a headless run either: the screen test drives the whole flow with a stand-in recorder that
  returns a real WAV blob, so everything after the capture is the app's own code.
- No real multi-user: no accounts, no sync, no shared editing. The member list is the seam.
- Stage position can be set by dragging an actor on the preview or with number fields. The drawing pad has an undo (20 steps).
- Files live in the same browser store as everything else, so the real cap is the browser's, not
  ours: the meter measures against a 5 MB budget and cannot raise it. The screen pages the list
  (60 at a time). Tests: 5,000 components with 3,000 links draw and search
  in the screen in well under the time limits set in `tests/ui/35-story-media.js`.

## Where the code is

| File | Role |
| --- | --- |
| `src/js/storyx.js` | All logic, no page access. Functions are named `story...` |
| `src/js/app12.js` | The screen and its events, including the drawing pad and timeline drag |
| `assets/app.story.js` | The built bundle, loaded when the screen opens |
| `tests/run.js` section "Story Mode" | Logic tests |
| `tests/ui/34-story.js`, `tests/ui/35-story-media.js`, `tests/ui/58-story-rec.js` | Screen tests in a real browser |

To move stories to a server, replace `stStories()` and `DB.save()` in `app12.js`; `storyx.js` does
not change.

## Tests

Logic tests cover each function, its refusals and the large-story timing. The screen tests drive
the real buttons: create, add, edit, search, filter, link, drag and drop merge, branches,
timeline, preview, versions, library, file import through the file field, waveform drawing and
dragging it to trim, viewer restrictions, delete and light mode.
