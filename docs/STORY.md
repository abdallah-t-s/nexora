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
- **Library**: 16 starter templates (characters, places, backgrounds, tools, effects, sound, music,
  scenes, a chapter). They are written for NEXORA and can be edited like any component.
- **Search**: by name or text, tag, type and category, combined.
- **Versions**: save a named copy, see what changed against the current state, restore. A restore
  saves the state it replaced first.
- **Permissions**: each story can carry a member list. The screen asks `storyCan()` before every
  write. A viewer reads and exports only. A story without a member list is open to whoever has
  the browser.
- **Theme and language**: Arabic and English, right to left and left to right, dark and light.

## Not built (needs more work or a server)

- No drawing and no images or audio files attached to components yet. Today a component is text,
  tags and a layer, so the "drawn" half of the idea is not there.
- No sound or music playback.
- No real multi-user: no accounts, no sync, no shared editing. The member list is the seam.
- The timeline is set by number fields, not by dragging bars.
- A very large story is kept in the same browser store as everything else, so size is limited by
  the browser. The screen pages the list (60 at a time) and the logic handles 5,000 components
  with 3,000 links in well under a second in the tests.

## Where the code is

| File | Role |
| --- | --- |
| `src/js/storyx.js` | All logic, no page access. Functions are named `story...` |
| `src/js/app12.js` | The screen and its events |
| `assets/app.story.js` | The built bundle, loaded when the screen opens |
| `tests/run.js` section "Story Mode" | Logic tests |
| `tests/ui/34-story.js` | Screen tests in a real browser |

To move stories to a server, replace `stStories()` and `DB.save()` in `app12.js`; `storyx.js` does
not change.

## Tests

Logic tests cover each function, its refusals and the large-story timing. The screen tests drive
the real buttons: create, add, edit, search, filter, link, drag and drop merge, branches,
timeline, preview, versions, library, file import through the file field, viewer restrictions,
delete and light mode.
