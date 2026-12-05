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
- **Visual preview**: the preview slider draws a stage. Each component on screen at that time is
  drawn in layer order at its stage position (x, y, width in percent), with its image or its name.
  Audio of those components shows a player.
- **Timeline**: drag a bar to move it in whole steps, or place components with number fields.
- **Library**: 32 starter templates (characters, places, backgrounds, tools, effects, sound, music,
  scenes, chapters). They are written for NEXORA and can be edited like any component.
- **Search**: by name or text, tag, type and category, combined.
- **Versions**: save a named copy, see what changed against the current state, restore. A restore
  saves the state it replaced first.
- **Permissions**: each story can carry a member list. The screen asks `storyCan()` before every
  write. A viewer reads and exports only. A story without a member list is open to whoever has
  the browser.
- **Theme and language**: Arabic and English, right to left and left to right, dark and light.

## Not built (needs more work or a server)

- No audio recording, mixing or editing. Audio is attached and played with the browser's own player.
  Sound output cannot be checked by the automatic tests, only that the player and its source exist.
- No real multi-user: no accounts, no sync, no shared editing. The member list is the seam.
- Stage position can be set by dragging an actor on the preview or with number fields. The drawing pad has an undo (20 steps).
- Files live in the same browser store as everything else, so total size is limited by the browser.
  The screen pages the list (60 at a time). Tests: 5,000 components with 3,000 links draw and search
  in the screen in well under the time limits set in `tests/ui/35-story-media.js`.

## Where the code is

| File | Role |
| --- | --- |
| `src/js/storyx.js` | All logic, no page access. Functions are named `story...` |
| `src/js/app12.js` | The screen and its events, including the drawing pad and timeline drag |
| `assets/app.story.js` | The built bundle, loaded when the screen opens |
| `tests/run.js` section "Story Mode" | Logic tests |
| `tests/ui/34-story.js`, `tests/ui/35-story-media.js` | Screen tests in a real browser |

To move stories to a server, replace `stStories()` and `DB.save()` in `app12.js`; `storyx.js` does
not change.

## Tests

Logic tests cover each function, its refusals and the large-story timing. The screen tests drive
the real buttons: create, add, edit, search, filter, link, drag and drop merge, branches,
timeline, preview, versions, library, file import through the file field, viewer restrictions,
delete and light mode.
