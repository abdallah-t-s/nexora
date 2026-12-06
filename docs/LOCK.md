# The data lock (module 11): design before code

Module 11 is the last module whose ceiling is something this device can close. Everything
else in it is done: data stays on the device, no secrets in the repo, full export and
import, a recovery path that names what failed. What is missing is encryption at rest and
a lock on opening the app. This note is the plan for those two, written before the code
because getting this wrong loses the user's data.

## What the lock protects

Everything the store writes for a company:
- `business:<company id>` - the company dataset (customers, invoices, everything).
- `personal` - the user's own space.
- `companies` - the registry: company ids and **names**, which is itself private.
- `activeCompany` - which company is open.

If the registry stays in clear text, a stolen device still leaks company names, so the
registry gets sealed too. One value has to stay readable: a marker saying "this store is
locked" plus the salt/IV of the sealed registry, so the app knows to ask for the passphrase
before it can find any company at all. That marker carries no user data beyond the fact
that a lock exists.

## Shape on disk

A sealed value is one object, not a string:

    { v: 1, iter: 210000, salt: "<b64>", iv: "<b64>", ct: "<b64>" }

`CRYPTOX.isSealed()` recognises it, `CRYPTOX.open()` returns the plaintext or `null`.
AES-GCM authenticates the whole ciphertext, so a wrong passphrase and a tampered payload
both come back as `null` and never as wrong data. `src/js/cryptox.js` is written and tested
(10 tests in `tests/run.js`).

## Boot sequence with a lock

1. `DB.init()` opens IndexedDB, reads `companies`.
2. If it is sealed: set `DB.locked = true`, remember the sealed registry, **return before
   any write** (a write here would overwrite the sealed data with an empty store - the one
   catastrophic bug to avoid), and let the shell render the unlock screen instead of the app.
3. `DB.unlock(passphrase)`: open the registry, then the active company dataset, then the
   personal space; on success set `lockOn = true`, `pass = passphrase`, restore the normal
   init path, and render the app.
4. A wrong passphrase returns `false`, the screen says so, and nothing is written.

## Writes while locked

`persistNow()` is the single write point. With the lock on it seals each dirty payload
before it hands it to IndexedDB or localStorage. Nothing else in the store changes, so
every screen keeps working and the change log, the role guard and the backup all see the
same objects they saw before.

## Turning it on and off

- On: the settings screen asks for a passphrase twice, checks `CRYPTOX.checkPassphrase`,
  warns that a forgotten passphrase cannot be recovered, and offers "export a backup first".
  The backup is plain JSON (the user's own file, their choice), so a forgotten passphrase
  costs the app's convenience, not the data, if they took the backup.
- Off: asks for the current passphrase, then rewrites every value in clear text.
- Changing it: unlock with the old one, then re-seal with the new one.

## What the lock does not do

- It does not protect against someone who already has the app open and unlocked.
- It does not encrypt the exported backup file unless the user asks for a sealed export.
- It is not multi-user authentication: there is still one user per device, so module 11
  keeps that ceiling stated on screen even after the lock works.

## Tests the block must have

- node: seal/open/wrong/tampered/format (already written).
- UI: turn the lock on, reload, the app asks for the passphrase, the wrong one is refused
  and writes nothing, the right one brings back the same records; turn it off, reload, the
  app opens without asking; a sealed export imports back with the passphrase.
- UI: with the lock on, every module still writes and reads (run the existing suite with the
  lock enabled, not only the lock tests).
