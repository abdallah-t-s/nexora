# The seams: storage, server, AI

NEXORA is a static build on purpose, but three seams are already cut so a server can be added
without rewriting the product. This file states each seam, its exact contract, and what a
backend has to implement.

## 1. Storage seam — `Store`

The UI never touches IndexedDB. It calls these methods (`src/js/store.js`):

```
Store.init()                      open the database, migrate, load
Store.list(coll)                  -> array copy
Store.get(coll, id)               -> record or null
Store.add(coll, rec)              -> record with id, companyId, ownerId, createdAt, updatedAt
Store.update(coll, id, patch)     -> record
Store.remove(coll, id)
Store.reset()                     empty business + personal documents
Store.exportJSON() / importJSON() full backup and restore
Store.on(fn)                      subscribe to changes
Store.storage                     "indexeddb" | "localstorage" | "memory"
```

To move to a cloud database, replace the driver (`idbOpen`, `idbGet`, `idbPut`, `init`,
`persistNow`) with HTTP calls that keep the same names and return shapes. Nothing above the
store changes. The server has to provide one endpoint per method, scoped by the session's
`companyId`, and enforce the same permission check `Tenancy.can()` already applies in the UI.

`tenancy.js` holds `companyId`, `ownerId`, `role` (`owner` / `admin` / `member` / `viewer`) on
every record. With a server, `Tenancy` is filled from the signed-in session instead of from the
local document; `can()` already gates every write path.

## 2. Server seam — `API`

`src/js/api.js` is the only place that would talk to a backend:

```
API.mode                          "local" today, "server" once a backend exists
API.capabilities.ai               false
API.capabilities.integrations     false
API.capabilities.multiUser        false
API.capabilities.sharedDatabase   false
API.search(query)                 local searchAll() today, GET /api/search later
API.aiChat()                      rejects with AI_NOT_AVAILABLE_IN_STATIC_BUILD
API.listIntegrations()            []
```

No screen calls a network service for business logic. Swapping this file for a `fetch` client
is the whole migration for AI and integrations. A backend must implement, at minimum: auth and
sessions, per-company storage endpoints matching the `Store` methods, search, file/attachment
storage, and the AI endpoint below.

## 3. AI seam — local engine today, model behind the same call

The AI screen does not fake a model. It runs `computeInsights()` from `src/js/insights.js`:

- `Stats` — mean, median, stdev, linear trend (slope), percent change.
- `computeInsights()` — ten rule types over the stored data: revenue trend, expense trend,
  margin, overdue receivables, customer concentration, pipeline health, task overload,
  project slippage, stock reorder risk, seasonality. Each finding carries the numbers it was
  computed from, so the screen can show its evidence.
- `answerQuery(text)` — a natural-language bar mapped to eleven real local intents
  (`QUERY_INTENTS`), with Arabic normalisation. It answers from the data or says it cannot.

The screen has two explicit panels: what is computed locally, and what needs an LLM plus a
server. A real model plugs in by implementing `API.aiChat({ question, context })` and having the
screen prefer it when `API.capabilities.ai` is true; the local engine stays as the fallback and
as the source of the numbers a model would be given.

## What is honestly not built

Accounts and sessions, a shared database, scheduled or background automation, webhooks, email
and other outside integrations, real AI calls. Each module states its own status on screen
(`MODULE_STATE` in `app.js`): complete, limited, or needs a server.
