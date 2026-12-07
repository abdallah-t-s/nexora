/* ============================================================================
   NEXORA data layer — THE SEAM
   ----------------------------------------------------------------------------
   Every read and write of user data in this app goes through `Store`.
   Persistence today is IndexedDB (primary, sized for real data volume) with a
   localStorage fallback only when IndexedDB is unavailable. A one-time
   migration copies any data left in the old localStorage keys into IndexedDB.

   To move to a real backend later, implement the same methods against an HTTP
   API and nothing above this layer changes:
     init()                     – open a session (async; loads or seeds)
     load()                     – synchronous snapshot (fallback path only)
     list(coll) / get(coll,id)  – read
     add(coll,rec) / update(coll,id,patch) / remove(coll,id) – write
     listPersonal(coll) …       – the personal space uses the same shape but a
                                  separate store, so business code can never
                                  read personal data by accident
     exportJSON() / importJSON(text) – backup round-trip
     on(fn) / emit()            – change notification for the UI
     storage                    – "indexeddb" | "localstorage" | "memory"

   Server implementation notes (deliberately out of scope for v1):
   - `coll` maps to a REST resource (`/api/customers`), `id` to a row id.
   - init() becomes a fetch of the tenant snapshot; persistNow() a PATCH.
   - `on(fn)` becomes a websocket/poll subscription.
   - personal collections stay a separate, permission-scoped resource.
   ========================================================================== */
const Store = {
  /* one dataset per company, plus a registry of companies and the active id */
  keys: { business: "nexora.db.v1", personal: "nexora.personal.v1", companies: "nexora.companies.v1", active: "nexora.active.v1" },
  idb: { name: "nexora", store: "kv", version: 1, db: null },
  storage: "memory",
  companies: [],
  activeId: null,
  migrated: false,
  data: null,
  personal: null,
  listeners: [],
  _dirty: { business: false, personal: false },
  _timer: null,
  /* the data lock (module 11): with it on, what reaches the disk is one sealed box.
     The passphrase is never stored, only held in memory for this session. */
  lockOn: false, pass: null, locked: false, _sealedReg: null, sealFailed: false,
  /* screens that need the data can wait for it: the store says when it has settled
     instead of leaving them to a stopwatch that may run out before the data arrives */
  _readyFns: [],

  /* ---------------------------- IndexedDB driver --------------------------- */
  idbOpen() {
    return new Promise((resolve) => {
      if (typeof indexedDB === "undefined") return resolve(null);
      /* a switch to run on the localStorage path only: the headless test harness turns
         it on so every run takes the same path (its clock is virtual, so a real
         database open can land after the assertions). It sticks for the tab, so a page
         that the app reloads itself keeps the same path. */
      try {
        if (/[?&]storage=local/.test(location.search)) sessionStorage.setItem("nexora.storage", "local");
        if (sessionStorage.getItem("nexora.storage") === "local") return resolve(null);
      } catch (e) {}
      /* some sandboxes (file:// origins, private modes) never answer the open
         request; never let that stall the UI */
      let settled = false;
      const done = (v) => { if (!settled) { settled = true; resolve(v); } };
      setTimeout(() => done(null), 1500);
      let req;
      try { req = indexedDB.open(this.idb.name, this.idb.version); } catch (e) { return resolve(null); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.idb.store)) db.createObjectStore(this.idb.store);
      };
      req.onsuccess = () => { this.idb.db = req.result; done(req.result); };
      req.onerror = () => done(null);
      req.onblocked = () => done(null);
    });
  },
  idbGet(key) {
    return new Promise((resolve) => {
      if (!this.idb.db) return resolve(null);
      try {
        const rq = this.idb.db.transaction(this.idb.store, "readonly").objectStore(this.idb.store).get(key);
        rq.onsuccess = () => resolve(rq.result == null ? null : rq.result);
        rq.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  },
  idbPut(key, value) {
    return new Promise((resolve) => {
      if (!this.idb.db) return resolve(false);
      try {
        const rq = this.idb.db.transaction(this.idb.store, "readwrite").objectStore(this.idb.store).put(value, key);
        rq.onsuccess = () => resolve(true);
        rq.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  },
  idbDelete(key) {
    return new Promise((resolve) => {
      if (!this.idb.db) return resolve(false);
      try {
        const rq = this.idb.db.transaction(this.idb.store, "readwrite").objectStore(this.idb.store).delete(key);
        rq.onsuccess = () => resolve(true);
        rq.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  },

  /* --------------------------------- boot ---------------------------------- */
  readLegacy(kind) {
    try {
      const raw = localStorage.getItem(kind === "business" ? this.keys.business : this.keys.personal);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  onReady(fn) { if (this.ready) { try { fn(); } catch (e) {} return; } this._readyFns.push(fn); },
  _notifyReady() { const fns = this._readyFns || []; this._readyFns = []; fns.forEach(function (f) { try { f(); } catch (e) {} }); },

  async init() {
    const db = await this.idbOpen();
    let per = null;
    if (db) {
      this.storage = "indexeddb";
      per = await this.idbGet("personal");
    }
    /* one-time migration from the localStorage store used by v0.1 */
    if (!per || !per.tasks) {
      const legacyP = this.readLegacy("personal");
      if (legacyP && legacyP.tasks) { per = legacyP; this.migrated = true; }
    }
    if (!per || !per.tasks) per = seedPersonal();
    this.personal = per;
    this._ensurePersonal();
    /* companies: a registry, the active id, and one dataset per company */
    const loaded = await this.loadCompanies();
    if (this.locked) { this.data = seedDB(); this._ensure(); this.ready = true; this._notifyReady(); return this.data; }
    let biz = loaded;
    if (!biz || !biz.customers) {
      const legacy = this.readLegacy("business");
      if (legacy && legacy.customers) { biz = legacy; this.migrated = true; }
    }
    if (!biz || !biz.customers) biz = seedDB();
    /* every record, seeded or loaded, carries company_id / owner_id / role_scope */
    if (typeof Tenancy !== "undefined") biz = Tenancy.applyTo(biz);
    this.data = biz;
    this._ensure();
    this.registerActive();
    this._dirty = { business: true, personal: true };
    await this.persistNow();
    this.ready = true;
    this._notifyReady();
    return this.data;
  },

  /* ------------------------------ companies -------------------------------- */
  /* One business dataset per company, keyed by the company id. The personal space is
     the user's own and stays shared across companies on purpose. */
  bizKey(id) { return "business:" + (id || this.activeId || "cmp_nexora_001"); },
  readBiz(id) { try { const raw = localStorage.getItem(this.keys.business + ":" + id); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } },
  readReg() { try { const raw = localStorage.getItem(this.keys.companies); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } },
  readActive() { try { return localStorage.getItem(this.keys.active) || null; } catch (e) { return null; } },
  async writeReg() {
    const out = await this._sealed(this.companies);
    /* with the lock on the company list has to leave sealed too, or the lock is a label */
    if (out === null) return false;
    if (this.storage === "indexeddb" && this.idb.db) { await this.idbPut("companies", out); return true; }
    try { localStorage.setItem(this.keys.companies, JSON.stringify(out)); return true; } catch (e) { return false; }
  },
  async writeActive() {
    if (this.storage === "indexeddb" && this.idb.db) { await this.idbPut("activeCompany", this.activeId); return; }
    try { localStorage.setItem(this.keys.active, String(this.activeId || "")); } catch (e) {}
  },
  /* one slot of the live storage, whichever storage is in use */
  async readSlot(slot) {
    if (this.storage === "indexeddb" && this.idb.db) return await this.idbGet(slot);
    try {
      const raw = slot === "personal" ? localStorage.getItem(this.keys.personal)
        : localStorage.getItem(this.keys.business + ":" + String(slot).replace("business:", ""));
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  async writeSlot(slot, val) {
    if (this.storage === "indexeddb" && this.idb.db) return (await this.idbPut(slot, val)) !== false;
    try {
      if (slot === "personal") localStorage.setItem(this.keys.personal, JSON.stringify(val));
      else localStorage.setItem(this.keys.business + ":" + String(slot).replace("business:", ""), JSON.stringify(val));
      return true;
    } catch (e) { return false; }
  },
  /* One dataset read back from storage. A sealed box opens with the live passphrase, so a
     locked store reads like an open one once the passphrase is in. */
  async _opened(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof CRYPTOX === "undefined" || !CRYPTOX.isSealed(raw)) return raw;
    if (!this.pass) return null;
    const txt = await CRYPTOX.open(this.pass, raw);
    if (!txt) return null;
    try { return JSON.parse(txt); } catch (e) { return null; }
  },
  /* Every dataset on this device, not only the open company: a plaintext copy of a second
     company would defeat the lock just as well as the open one. */
  async rewriteAll(passphrase, dir) {
    const slots = (this.companies || []).map((c) => this.bizKey(c.id)).concat(["personal"]);
    /* a dataset left behind by a company that is no longer in the list is still on the
       disk, so it is sealed too (it can never be read again, but it is never clear text) */
    if (dir === "seal" && !(this.storage === "indexeddb" && this.idb.db)) {
      const prefix = this.keys.business + ":";
      const known = slots.map((k) => prefix + String(k).replace("business:", ""));
      try { Object.keys(localStorage).forEach((k) => { if (k.indexOf(prefix) === 0 && known.indexOf(k) === -1) slots.push("business:" + k.slice(prefix.length)); }); } catch (e) {}
    }
    for (const slot of slots) {
      const raw = await this.readSlot(slot);
      if (raw === null || raw === undefined) continue;
      if (dir === "seal") {
        if (CRYPTOX.isSealed(raw)) continue;
        const box = await this._sealed(raw);
        if (box === null) return false;
        if (!(await this.writeSlot(slot, box))) return false;
      } else {
        if (!CRYPTOX.isSealed(raw)) continue;
        const txt = await CRYPTOX.open(passphrase, raw);
        if (!txt) return false;
        let obj = null;
        try { obj = JSON.parse(txt); } catch (e) { return false; }
        if (!(await this.writeSlot(slot, obj))) return false;
      }
    }
    return true;
  },
  /* The plaintext recovery snapshots in this browser would undo the lock, so they go. */
  dropSnapshots() {
    try { localStorage.removeItem("nexora.snapshots"); } catch (e) {}
    this.snapshots = [];
  },
  /* One place decides whether a value leaves in clear text. A sealing failure keeps
     the data (never lose a write) and raises sealFailed so the screen can say so. */
  async _sealed(v) {
    if (!this.lockOn || !this.pass || typeof CRYPTOX === "undefined" || !CRYPTOX.available()) return v;
    let box = null;
    try { box = await CRYPTOX.seal(this.pass, JSON.stringify(v)); } catch (e) { box = null; }
    /* with the lock on there is no clear-text fallback: null means the write is refused */
    if (!box) { this.sealFailed = true; return null; }
    this.sealFailed = false;
    return box;
  },

  /* Load the registry and the active company's dataset. The first run of this build over
     an older store finds one unsuffixed dataset and turns it into company #1. */
  async loadCompanies() {
    const idb = this.storage === "indexeddb" && this.idb.db;
    let reg = idb ? await this.idbGet("companies") : this.readReg();
    /* a locked store: remember the box and stop here. Nothing may be written before
       the passphrase arrives, or an empty store would overwrite the sealed one. */
    if (typeof CRYPTOX !== "undefined" && CRYPTOX.isSealed(reg)) {
      this.locked = true; this._sealedReg = reg;
      this.companies = []; this.activeId = null;
      return null;
    }
    if (!Array.isArray(reg) || !reg.length) {
      const old = idb ? await this.idbGet("business") : this.readLegacy("business");
      if (old && old.customers) {
        if (typeof Tenancy !== "undefined") Tenancy.applyTo(old);
        const id = (old.company && old.company.id) || (typeof Tenancy !== "undefined" ? Tenancy.company.id : "cmp_nexora_001");
        const entry = { id: id, name: (old.company && old.company.name) || "NEXORA", nameEn: (old.company && old.company.nameEn) || "NEXORA", createdAt: old.createdAt || todayISO() };
        old.company = { id: id, name: entry.name, nameEn: entry.nameEn, owner_id: (old.company && old.company.owner_id) || undefined };
        this.companies = [entry];
        this.activeId = id;
        await this.writeReg();
        await this.writeActive();
        if (idb) { await this.idbPut(this.bizKey(id), old); await this.idbDelete("business"); }
        else { try { localStorage.setItem(this.keys.business + ":" + id, JSON.stringify(old)); localStorage.removeItem(this.keys.business); } catch (e) {} }
        this.migrated = true;
        this.syncTenancy();
        return old;
      }
      this.companies = [];
      this.activeId = null;
      return null;
    }
    this.companies = reg;
    const act = (idb ? await this.idbGet("activeCompany") : this.readActive()) || reg[0].id;
    this.activeId = reg.some((c) => c.id === act) ? act : reg[0].id;
    const data = idb ? await this.idbGet(this.bizKey(this.activeId)) : this.readBiz(this.activeId);
    this.syncTenancy();
    return data || null;
  },
  syncTenancy() {
    const c = this.companies.find((x) => x.id === this.activeId);
    if (c && typeof Tenancy !== "undefined") Tenancy.company = { id: c.id, name: c.name, nameEn: c.nameEn };
  },
  /* make sure the loaded dataset has a company id and an entry in the registry */
  registerActive() {
    if (!this.data) return;
    if (!this.data.company) this.data.company = {};
    if (!this.data.company.id) this.data.company.id = this.activeId || (typeof Tenancy !== "undefined" ? Tenancy.company.id : "cmp_nexora_001");
    const id = this.data.company.id;
    this.activeId = id;
    const name = this.data.company.name || "NEXORA";
    const nameEn = this.data.company.nameEn || name;
    const found = this.companies.find((c) => c.id === id);
    if (found) { found.name = name; found.nameEn = nameEn; }
    else this.companies.push({ id: id, name: name, nameEn: nameEn, createdAt: todayISO() });
    this.syncTenancy();
    this.writeReg();
    this.writeActive();
  },
  companyList() { return this.companies.map((c) => ({ id: c.id, name: c.name, nameEn: c.nameEn })); },
  /* Any company's dataset, not only the open one. The holding screen reads them all
     without switching, so its numbers come from the same records the company screens use. */
  async readCompanyDataset(id) {
    if (!id) return null;
    if (id === this.activeId) return this.data;
    const idb = this.storage === "indexeddb" && this.idb.db;
    const d = await this._opened(idb ? await this.idbGet(this.bizKey(id)) : this.readBiz(id));
    return d || null;
  },
  activeCompany() { return this.activeId; },
  emptyBiz(entry) {
    const biz = { version: 1, createdAt: todayISO(), company: { id: entry.id, name: entry.name, nameEn: entry.nameEn } };
    const colls = (typeof Tenancy !== "undefined" && Tenancy.collections) || ["customers", "tasks", "invoices"];
    colls.forEach((k) => { biz[k] = []; });
    return biz;
  },
  async addCompany(name, nameEn) {
    if (!this.allow("manage_settings")) return null;
    if (!this.planAllows("companies", this.companies.length)) return null;
    const nm = String(name || "").trim();
    if (!nm) return null;
    const entry = { id: "cmp_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: nm, nameEn: String(nameEn || nm).trim(), createdAt: todayISO() };
    this.companies.push(entry);
    await this.writeReg();
    const biz = this.emptyBiz(entry);
    if (this.storage === "indexeddb" && this.idb.db) await this.idbPut(this.bizKey(entry.id), biz);
    else { try { localStorage.setItem(this.keys.business + ":" + entry.id, JSON.stringify(biz)); } catch (e) {} }
    this.emit();
    return entry.id;
  },
  async renameCompany(id, name, nameEn) {
    if (!this.allow("manage_settings")) return false;
    const c = this.companies.find((x) => x.id === id);
    if (!c) return false;
    const nm = String(name || "").trim();
    if (!nm) return false;
    c.name = nm;
    c.nameEn = String(nameEn || nm).trim();
    if (id === this.activeId && this.data && this.data.company) { this.data.company.name = c.name; this.data.company.nameEn = c.nameEn; this._dirty.business = true; }
    this.syncTenancy();
    await this.writeReg();
    await this.persistNow();
    this.emit();
    return true;
  },
  async deleteCompany(id) {
    if (!this.allow("delete")) return { ok: false, reason: "denied" };
    if (this.companies.length <= 1) return { ok: false, reason: "last" };
    const c = this.companies.find((x) => x.id === id);
    if (!c) return { ok: false, reason: "missing" };
    if (id === this.activeId) {
      const other = this.companies.find((x) => x.id !== id);
      await this.switchCompany(other.id);
    }
    this.companies = this.companies.filter((x) => x.id !== id);
    if (this.storage === "indexeddb" && this.idb.db) await this.idbDelete(this.bizKey(id));
    else { try { localStorage.removeItem(this.keys.business + ":" + id); } catch (e) {} }
    await this.writeReg();
    this.emit();
    return { ok: true };
  },
  async switchCompany(id) {
    if (id === this.activeId) return true;
    const entry = this.companies.find((x) => x.id === id);
    if (!entry) return false;
    await this.persistNow();
    const idb = this.storage === "indexeddb" && this.idb.db;
    const next = await this._opened(idb ? await this.idbGet(this.bizKey(id)) : this.readBiz(id));
    this.activeId = id;
    this.data = next && next.customers ? next : this.emptyBiz(entry);
    this._ensure();
    if (typeof Tenancy !== "undefined") Tenancy.applyTo(this.data);
    this.syncTenancy();
    await this.writeActive();
    this._dirty.business = true;
    await this.persistNow();
    this.emit();
    return true;
  },
  /* Synchronous snapshot, used only if init() could not run (no IndexedDB). */
  load() {
    if (this.data && this.data.customers) return this.data;
    const legacy = this.readLegacy("business");
    this.data = legacy && legacy.customers ? legacy : seedDB();
    const legacyP = this.readLegacy("personal");
    this.personal = legacyP && legacyP.tasks ? legacyP : seedPersonal();
    this._ensurePersonal();
    this._ensure();
    if (this.storage !== "indexeddb") this.storage = "localstorage";
    this._dirty = { business: true, personal: true };
    this.persistNow();
    return this.data;
  },

  /* ------------------------------- persistence ----------------------------- */
  save() { this._dirty.business = true; this.schedule(); },
  savePersonal() { this._dirty.personal = true; this.schedule(); },
  flush() { this.save(); this.emit(); },
  flushPersonal() { this.savePersonal(); this.emit(); },
  schedule() {
    if (this._timer) return;
    this._timer = setTimeout(() => { this._timer = null; this.persistNow(); }, 120);
  },
  /* Every write ends here: a role that cannot write is stopped at this one point, even
     when a screen writes directly. The change is thrown away. */
  snap() { try { this._snap = { biz: JSON.stringify(this.data), per: JSON.stringify(this.personal) }; } catch (e) { this._snap = null; } },
  restoreInto(t, f) { if (!t || !f) return t; Object.keys(t).forEach((k) => { if (!(k in f)) delete t[k]; }); Object.assign(t, f); return t; },
  blockedWrite() {
    if (typeof Tenancy === "undefined" || Tenancy.can("write")) return false;
    if (this._snap) { try { this.restoreInto(this.data, JSON.parse(this._snap.biz)); this.restoreInto(this.personal, JSON.parse(this._snap.per)); } catch (e) {} }
    this._dirty = { business: false, personal: false }; this.denied = "write"; if (this.onDeny) this.onDeny("write"); return true;
  },
  async persistNow() {
    if (this.blockedWrite()) return false;
    const outBiz = this._dirty.business ? await this._sealed(this.data) : null;
    const outPer = this._dirty.personal ? await this._sealed(this.personal) : null;
    if ((this._dirty.business && outBiz === null) || (this._dirty.personal && outPer === null)) { this.saveFailed = true; return false; }
    const jobs = [];
    if (this.storage === "indexeddb" && this.idb.db) {
      if (this._dirty.business) jobs.push(this.idbPut(this.bizKey(this.data && this.data.company && this.data.company.id), outBiz));
      if (this._dirty.personal) jobs.push(this.idbPut("personal", outPer));
      const ok = (await Promise.all(jobs)).every((x) => x !== false);
      if (ok) { this._dirty.business = false; this._dirty.personal = false; this.saveFailed = false; this.snap(); return true; }
      this.storage = "localstorage"; /* IndexedDB write failed: fall back */
    }
    try {
      if (this._dirty.business) localStorage.setItem(this.keys.business + ":" + (this.data && this.data.company && this.data.company.id), JSON.stringify(outBiz));
      if (this._dirty.personal) localStorage.setItem(this.keys.personal, JSON.stringify(outPer));
      if (this.storage === "memory") this.storage = "localstorage";
      this._dirty.business = false;
      this._dirty.personal = false;
      this.saveFailed = false;
      this.snap();
      return true;
    } catch (e) {
      this.saveFailed = true;
      if (typeof toast === "function" && typeof t === "function") toast(t("store.full"), "err");
      return false;
    }
  },

  /* The personal store carries its own collections; an old saved document has none
     of the learning ones, so they are filled the same way the business ones are. */
  _ensurePersonal() {
    if (!this.personal) return;
    ["studyPlans", "lnotes", "resources", "skills"].forEach((k) => { if (!Array.isArray(this.personal[k])) this.personal[k] = []; });
  },

  /* Every collection a view may write to must exist, even in an old saved document. */
  _ensure() {
    ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes",
      "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "workflows", "wfRuns", "evlog", "risks", "scenarios", "stories", "members", "procedures", "opsRuns", "objectives", "kpis", "initiatives", "audit", "approvals", "intKeys", "esgPeriods", "markets", "marketPeriods", "competitors", "ciOffers", "ciTrends", "mxExt", "mxReviews", "mxManifests"].forEach((k) => { if (!Array.isArray(this.data[k])) this.data[k] = []; });
    /* A store created before the HR register existed has employees but no attendance.
       Fill the starter register once, from the same generator the first-run seed uses. */
    if (!this.data.stratPlan || typeof this.data.stratPlan !== "object" || Array.isArray(this.data.stratPlan)) this.data.stratPlan = {};
    if (!this.data.attendance.length && !this.data.leaves.length && (this.data.employees || []).length >= 3 && typeof seedHRRegister === "function") {
      seedHRRegister(this.data.employees, this.data.leaves, this.data.attendance);
    }
    /* A small real dependency network on the first project, so the schedule tab computes
       something on first run. Added once: only when no task carries a deps array yet. */
    const first = this.data.projects && this.data.projects[0] && this.data.projects[0].id;
    const pt = first ? this.data.tasks.filter((t) => t.projectId === first) : [];
    if (pt.length >= 4 && pt.every((t) => !Array.isArray(t.deps))) {
      const days = [3, 4, 2, 1];
      pt.slice(0, 4).forEach((t, i) => {
        t.days = days[i];
        t.deps = i === 0 ? [] : i === 3 ? [pt[1].id] : [pt[i - 1].id];
      });
    }
  },

  /* --------------------------------- reads --------------------------------- */
  list(coll) { return (this.data[coll] || []).slice(); },
  get(coll, id) { return (this.data[coll] || []).find((x) => x.id === id) || null; },

  /* -------------------------------- writes --------------------------------- */
  /* one question for every write: may the role this browser acts as do this? A refusal tells the screen once. */
  allow(action) {
    if (typeof Tenancy === "undefined" || Tenancy.can(action)) return true;
    this.denied = action; if (this.onDeny) this.onDeny(action); return false;
  },
  /* the plan's limits are stored with the data, so a check never needs the plans
     bundle loaded. No plan stored means no limit yet. */
  planLimits() { return (this.data && this.data.plan && this.data.plan.limits) || null; },
  planAllows(kind, count) {
    const lim = this.planLimits();
    if (!lim || lim[kind] == null || Number(count) < Number(lim[kind])) return true;
    this.planDenied = kind;
    if (typeof toast === "function") {
      toast(L("خطتك الحالية بتسمح بـ" + lim[kind] + " " + (kind === "members" ? "عضو" : "شركة") + ". ارفع الخطة من شاشة الاشتراك.",
              "Your plan allows " + lim[kind] + " " + (kind === "members" ? "member(s)" : "company(ies)") + ". Raise the plan from the subscription screen."), "err");
    }
    return false;
  },
  add(coll, rec) {
    if (!this.allow("write")) return null;
    if (coll === "members" && !this.planAllows("members", (this.data.members || []).length)) return null;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    if (!Array.isArray(this.data[coll])) this.data[coll] = [];
    if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
    this.data[coll].unshift(rec); this._ev(coll, rec.id, "created", ""); this.flush(); return rec;
  },
  update(coll, id, patch) {
    if (!this.allow("write")) return false;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    const list = this.data[coll]; const i = list.findIndex((x) => x.id === id);
    if (i > -1) { list[i] = Object.assign({}, list[i], patch); this._ev(coll, id, "updated", Object.keys(patch || {}).slice(0, 4).join(",")); this.flush(); }
    return i > -1;
  },
  remove(coll, id) {
    if (!this.allow("delete")) return false;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    const list = this.data[coll]; const i = list.findIndex((x) => x.id === id);
    if (i > -1) { list.splice(i, 1); this._ev(coll, id, "removed", ""); this.flush(); }
    return i > -1;
  },

  /* One line in one place: every write to a record leaves a real timestamped event, which
     is what the process-mining screen reads. Capped, so the log cannot grow without limit. */
  _ev(coll, id, act, f) {
    if (!this.data || !coll || !id) return;
    if (!Array.isArray(this.data.evlog)) this.data.evlog = [];
    this.data.evlog.push({ at: new Date().toISOString(), coll: coll, id: id, act: act, f: f || "" });
    if (this.data.evlog.length > 2000) this.data.evlog = this.data.evlog.slice(-2000);
    this.audit(act, coll, id, f || "");
  },
  /* One reviewable line for anything sensitive: when, who, which role, what, on what.
     SECX chains the lines, so the security screen can show that nothing was edited
     afterwards. The caller persists, exactly like any other write. */
  audit(act, coll, id, f) {
    if (!this.data || typeof SECX === "undefined") return null;
    const u = (typeof Tenancy !== "undefined" && Tenancy.user) || {};
    this.data.audit = SECX.append(this.data.audit, {
      at: new Date().toISOString(), who: u.nameEn || u.name || "", role: u.role || "",
      act: act || "", coll: coll || "", id: id || "", f: f || ""
    });
    return this.data.audit[this.data.audit.length - 1];
  },
  reset() {
    if (!this.allow("reset")) return false;
    this.data = seedDB(); this._ensure(); if (typeof Tenancy !== "undefined") Tenancy.applyTo(this.data); this.personal = seedPersonal();
    this._ensurePersonal();
    this._dirty = { business: true, personal: true };
    this.persistNow();
    this.emit();
  },

  /* ------------------------------ data lock -------------------------------- */
  /* The passphrase opens the sealed registry, then the active company's dataset and the
     personal space. A wrong passphrase changes nothing and returns false: AES-GCM refuses
     the whole ciphertext, so there is no half-open state to clean up. */
  async unlock(passphrase) {
    if (typeof CRYPTOX === "undefined" || !this._sealedReg) return false;
    const regTxt = await CRYPTOX.open(passphrase, this._sealedReg);
    if (regTxt === null) return false;
    let reg = null;
    try { reg = JSON.parse(regTxt); } catch (e) { return false; }
    if (!Array.isArray(reg) || !reg.length) return false;
    const idb = this.storage === "indexeddb" && this.idb.db;
    const act = (idb ? await this.idbGet("activeCompany") : this.readActive()) || reg[0].id;
    const activeId = reg.some((c) => c.id === act) ? act : reg[0].id;
    const rawBiz = idb ? await this.idbGet("business:" + activeId) : this.readBiz(activeId);
    const rawPer = idb ? await this.idbGet("personal") : this.readLegacy("personal");
    const bizTxt = CRYPTOX.isSealed(rawBiz) ? await CRYPTOX.open(passphrase, rawBiz) : null;
    const perTxt = CRYPTOX.isSealed(rawPer) ? await CRYPTOX.open(passphrase, rawPer) : null;
    if (!bizTxt || !perTxt) return false;
    let biz = null, per = null;
    try { biz = JSON.parse(bizTxt); per = JSON.parse(perTxt); } catch (e) { return false; }
    if (!biz || !biz.customers || !per) return false;
    this.pass = passphrase; this.lockOn = true; this.locked = false; this._sealedReg = null;
    this.companies = reg; this.activeId = activeId;
    this.data = typeof Tenancy !== "undefined" ? Tenancy.applyTo(biz) : biz;
    this.personal = per; this._ensurePersonal(); this._ensure();
    this._dirty = { business: false, personal: false };
    this.syncTenancy();
    return true;
  },
  /* turn the lock on: everything already on disk is rewritten sealed */
  async setLock(passphrase) {
    if (typeof CRYPTOX === "undefined" || !CRYPTOX.available()) return { ok: false, reason: "unsupported" };
    const chk = CRYPTOX.checkPassphrase(passphrase);
    if (!chk.ok) return chk;
    if (!this.data) return { ok: false, reason: "empty" };
    const prev = { on: this.lockOn, pass: this.pass };
    this.lockOn = true; this.pass = passphrase;
    this._dirty = { business: true, personal: true };
    const ok = (await this.writeReg()) && (await this.persistNow()) && (await this.rewriteAll(passphrase, "seal"));
    if (!ok) {
      /* never leave the app half locked: back to the state before the attempt, in clear text */
      this.lockOn = prev.on; this.pass = prev.pass;
      this._dirty = { business: true, personal: true };
      await this.writeReg(); await this.persistNow();
      return { ok: false, reason: "write" };
    }
    this.dropSnapshots();
    this.audit("lock.on", "store", this.activeId || "", "every dataset on the device sealed");
    this.flush();
    return { ok: true, reason: "" };
  },
  /* turn it off: the current passphrase, then everything is rewritten in clear text */
  async removeLock(passphrase) {
    if (!this.lockOn) return { ok: false, reason: "off" };
    if (String(passphrase || "") !== String(this.pass || "")) return { ok: false, reason: "passphrase" };
    /* the sealed copies open first, while the passphrase is still in hand */
    if (!(await this.rewriteAll(passphrase, "open"))) return { ok: false, reason: "write" };
    this.lockOn = false; this.pass = null;
    await this.writeReg();
    this._dirty = { business: true, personal: true };
    const ok = await this.persistNow();
    if (ok) { this.audit("lock.off", "store", this.activeId || "", "the datasets are stored in clear text again"); this.flush(); }
    return { ok: !!ok, reason: ok ? "" : "write" };
  },

  /* -------------------------------- backup --------------------------------- */
  exportJSON() {
    return JSON.stringify({
      app: "nexora", schema: 2, storage: this.storage, exportedAt: new Date().toISOString(),
      business: this._noKeys(this.data), personal: this.personal,
      companies: this.companies, active: this.activeId
    }, null, 2);
  },
  /* A key never leaves in a file: a backup that carries one is a leak with a date on it. */
  _noKeys(d) { const out = Object.assign({}, d || {}); delete out.intKeys; return out; },
  /* A backup has to hold every company, not only the open one, or switching after a restore
     would find empty companies. This reads the other datasets from storage first. */
  async exportAllJSON() {
    const businesses = {};
    const idb = this.storage === "indexeddb" && this.idb.db;
    for (const c of this.companies) {
      if (c.id === this.activeId) { businesses[c.id] = this._noKeys(this.data); continue; }
      const d = await this._opened(idb ? await this.idbGet(this.bizKey(c.id)) : this.readBiz(c.id));
      businesses[c.id] = d || this.emptyBiz(c);
    }
    if (!this.companies.length && this.data) businesses[(this.data.company && this.data.company.id) || "cmp_nexora_001"] = this.data;
    return JSON.stringify({
      app: "nexora", schema: 2, storage: this.storage, exportedAt: new Date().toISOString(),
      business: this._noKeys(this.data), personal: this.personal,
      companies: this.companies, active: this.activeId, businesses: businesses
    }, null, 2);
  },
  importJSON(text) {
    if (!this.allow("import")) return { ok: false, reason: "denied" };
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) { return { ok: false, reason: "parse" }; }
    const biz = parsed && parsed.business;
    if (!biz || !Array.isArray(biz.customers) || !Array.isArray(biz.tasks) || !Array.isArray(biz.projects)) {
      return { ok: false, reason: "shape" };
    }
    const need = ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes", "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "workflows", "wfRuns", "evlog", "risks", "scenarios", "stories", "members", "procedures", "opsRuns", "objectives", "kpis", "initiatives"];
    const filled = {};
    need.forEach((k) => { filled[k] = Array.isArray(biz[k]) ? biz[k] : []; });
    /* Any other collection in the backup is carried too: a restore that quietly dropped
       the rows it did not recognise would lose data the user can see on screen. */
    Object.keys(biz).forEach((k) => { if (filled[k] === undefined && Array.isArray(biz[k])) filled[k] = biz[k]; });
    filled.company = biz.company || { name: "NEXORA", nameEn: "NEXORA" };
    filled.version = biz.version || 1;
    filled.createdAt = biz.createdAt || todayISO();
    this.data = filled;
    const p = parsed.personal;
    if (p && Array.isArray(p.tasks) && Array.isArray(p.goals)) {
      this.personal = {
        version: 1,
        settings: p.settings || { budget: 0 },
        tasks: p.tasks, goals: p.goals,
        habits: Array.isArray(p.habits) ? p.habits : [],
        expenses: Array.isArray(p.expenses) ? p.expenses : [],
        studyPlans: Array.isArray(p.studyPlans) ? p.studyPlans : [],
        lnotes: Array.isArray(p.lnotes) ? p.lnotes : [],
        resources: Array.isArray(p.resources) ? p.resources : [],
        skills: Array.isArray(p.skills) ? p.skills : []
      };
      this._ensurePersonal();
      this._dirty.personal = true;
    }
    /* a multi-company backup carries every company; restore all of them, not only the open one */
    if (Array.isArray(parsed.companies) && parsed.companies.length) {
      this.companies = parsed.companies.filter((c) => c && c.id).map((c) => ({ id: c.id, name: c.name || "NEXORA", nameEn: c.nameEn || c.name || "NEXORA", createdAt: c.createdAt || todayISO() }));
      this.activeId = parsed.active && this.companies.some((c) => c.id === parsed.active) ? parsed.active : this.companies[0].id;
      const all = parsed.businesses || {};
      if (all[this.activeId] && Array.isArray(all[this.activeId].customers)) { this.data = all[this.activeId]; this._ensure(); }
      Object.keys(all).forEach((k) => { if (k !== this.activeId) this._restoreBiz(k, all[k]); });
    }
    this.registerActive();
    this._dirty.business = true;
    this.persistNow();
    this.emit();
    return { ok: true, counts: need.reduce((a, k) => { a[k] = filled[k].length; return a; }, {}) };
  },

  /* write another company's dataset back during a restore */
  _restoreBiz(id, biz) {
    if (!biz) return;
    if (this.storage === "indexeddb" && this.idb.db) { this.idbPut(this.bizKey(id), biz); return; }
    try { localStorage.setItem(this.keys.business + ":" + id, JSON.stringify(biz)); } catch (e) {}
  },
  bytes() {
    let n = 0;
    try { n = JSON.stringify(this.data || {}).length + JSON.stringify(this.personal || {}).length; } catch (e) {}
    return n;
  },
  storageLabel() {
    return this.storage === "indexeddb" ? "IndexedDB" : this.storage === "localstorage" ? "localStorage" : "memory";
  },
  on(fn) { this.listeners.push(fn); },
  emit() { this.listeners.forEach((fn) => { try { fn(); } catch (e) {} }); }
};
/* Compatibility alias: the rest of the app speaks to the store as DB. */
const DB = Store;
