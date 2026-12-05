# Team and roles

Status: **Limited**. Local to one browser. No accounts, no login, no passwords, no sharing.
Real access control needs a server.

## What works

- **Members**: a list of names with a role (owner, admin, member, viewer), a note and an active flag.
  Add, change role, deactivate or activate, remove. Stored in `DB.data.members` (tenant stamped,
  part of the backup). A member is a label. It cannot sign in.
- **Last owner rule**: the last active owner cannot be demoted, deactivated or removed.
- **Act as a role**: choose which role this browser acts as. The choice is a device setting in
  `localStorage` (`nexora.actAs`). It is not in the backup, so restoring a file cannot lock anyone out.
- **Permission table**: roles against actions, read from `Tenancy.roles`.
- **Enforcement in the store**: `DB.allow(action)` asks `Tenancy.can()`. `DB.add`, `DB.update`,
  `DB.remove`, `DB.reset` and `DB.importJSON` refuse when the acting role may not write, delete,
  reset or import. The form save and delete, mark invoice paid, lead stage move, task status change,
  Settings reset and import, and Continuity restore check first, so the user sees one refusal
  message and no "saved" message.

## What is not done

- **Not security.** There is no login. Anyone using the browser can switch the role back on the
  Team screen. This is stated on the screen.
- **Not every screen is checked.** Screens that save in their own way (attendance and leave,
  automation rules, risk register, twin scenarios, and others) were not covered or tested.
  Treat them as open. Story Mode has its own roles per story. Personal life data is outside
  company roles.
- Members cannot be invited, cannot have accounts and do not see anything different.
- No audit trail of who changed what (records carry the creating role in `role_scope`).

## Where the code is

| File | What it holds |
| --- | --- |
| `src/js/teamx.js` | Member and role logic, no screen code |
| `src/js/app13.js` | The screen and its events |
| `src/js/tenancy.js` | `applyRole`, `setRole`, `can` |
| `src/js/store.js` | `allow` and the gates on writes |
| `tests/run.js` | Node tests for `teamx.js` |
| `tests/ui/36-team.js` | Screen tests in a real browser, including viewer and member refusals |

## When a server arrives

`Tenancy.can()` reads the role from the session or token instead of the local table. The store
gates stay as they are. Members become real users with accounts.
