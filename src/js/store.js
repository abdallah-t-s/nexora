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
  keys: { business: "nexora.db.v1", personal: "nexora.personal.v1" },
  idb: { name: "nexora", store: "kv", version: 1, db: null },
  storage: "memory",
  migrated: false,
  data: null,
  personal: null,
  listeners: [],
  _dirty: { business: false, personal: false },
  _timer: null,

  /* ---------------------------- IndexedDB driver --------------------------- */
  idbOpen() {
    return new Promise((resolve) => {
      if (typeof indexedDB === "undefined") return resolve(null);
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

  /* --------------------------------- boot ---------------------------------- */
  readLegacy(kind) {
    try {
      const raw = localStorage.getItem(kind === "business" ? this.keys.business : this.keys.personal);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  async init() {
    const db = await this.idbOpen();
    let biz = null, per = null;
    if (db) {
      this.storage = "indexeddb";
      biz = await this.idbGet("business");
      per = await this.idbGet("personal");
    }
    /* one-time migration from the localStorage store used by v0.1 */
    if (!biz || !biz.customers) {
      const legacy = this.readLegacy("business");
      if (legacy && legacy.customers) { biz = legacy; this.migrated = true; }
    }
    if (!per || !per.tasks) {
      const legacyP = this.readLegacy("personal");
      if (legacyP && legacyP.tasks) { per = legacyP; this.migrated = true; }
    }
    if (!biz || !biz.customers) biz = seedDB();
    if (!per || !per.tasks) per = seedPersonal();
    /* every record, seeded or loaded, carries company_id / owner_id / role_scope */
    if (typeof Tenancy !== "undefined") biz = Tenancy.applyTo(biz);
    this.data = biz;
    this._ensure();
    this.personal = per;
    this._dirty = { business: true, personal: true };
    await this.persistNow();
    return this.data;
  },
  /* Synchronous snapshot, used only if init() could not run (no IndexedDB). */
  load() {
    if (this.data && this.data.customers) return this.data;
    const legacy = this.readLegacy("business");
    this.data = legacy && legacy.customers ? legacy : seedDB();
    const legacyP = this.readLegacy("personal");
    this.personal = legacyP && legacyP.tasks ? legacyP : seedPersonal();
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
  async persistNow() {
    const jobs = [];
    if (this.storage === "indexeddb" && this.idb.db) {
      if (this._dirty.business) jobs.push(this.idbPut("business", this.data));
      if (this._dirty.personal) jobs.push(this.idbPut("personal", this.personal));
      const ok = (await Promise.all(jobs)).every((x) => x !== false);
      if (ok) { this._dirty.business = false; this._dirty.personal = false; this.saveFailed = false; return true; }
      this.storage = "localstorage"; /* IndexedDB write failed: fall back */
    }
    try {
      if (this._dirty.business) localStorage.setItem(this.keys.business, JSON.stringify(this.data));
      if (this._dirty.personal) localStorage.setItem(this.keys.personal, JSON.stringify(this.personal));
      if (this.storage === "memory") this.storage = "localstorage";
      this._dirty.business = false;
      this._dirty.personal = false;
      this.saveFailed = false;
      return true;
    } catch (e) {
      this.saveFailed = true;
      if (typeof toast === "function" && typeof t === "function") toast(t("store.full"), "err");
      return false;
    }
  },

  /* Every collection a view may write to must exist, even in an old saved document. */
  _ensure() {
    ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes",
      "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "risks", "scenarios", "stories", "members"].forEach((k) => { if (!Array.isArray(this.data[k])) this.data[k] = []; });
    /* A store created before the HR register existed has employees but no attendance.
       Fill the starter register once, from the same generator the first-run seed uses. */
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
  add(coll, rec) {
    if (!this.allow("write")) return null;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    if (!Array.isArray(this.data[coll])) this.data[coll] = [];
    if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
    this.data[coll].unshift(rec); this.flush(); return rec;
  },
  update(coll, id, patch) {
    if (!this.allow("write")) return false;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    const list = this.data[coll]; const i = list.findIndex((x) => x.id === id);
    if (i > -1) { list[i] = Object.assign({}, list[i], patch); this.flush(); }
    return i > -1;
  },
  remove(coll, id) {
    if (!this.allow("delete")) return false;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    const list = this.data[coll]; const i = list.findIndex((x) => x.id === id);
    if (i > -1) { list.splice(i, 1); this.flush(); }
    return i > -1;
  },

  reset() {
    if (!this.allow("reset")) return false;
    this.data = seedDB(); this._ensure(); if (typeof Tenancy !== "undefined") Tenancy.applyTo(this.data); this.personal = seedPersonal();
    this._dirty = { business: true, personal: true };
    this.persistNow();
    this.emit();
  },

  /* -------------------------------- backup --------------------------------- */
  exportJSON() {
    return JSON.stringify({
      app: "nexora", schema: 1, storage: this.storage, exportedAt: new Date().toISOString(),
      business: this.data, personal: this.personal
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
    const need = ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes", "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "risks", "scenarios", "stories", "members"];
    const filled = {};
    need.forEach((k) => { filled[k] = Array.isArray(biz[k]) ? biz[k] : []; });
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
        expenses: Array.isArray(p.expenses) ? p.expenses : []
      };
      this._dirty.personal = true;
    }
    this._dirty.business = true;
    this.persistNow();
    this.emit();
    return { ok: true, counts: need.reduce((a, k) => { a[k] = filled[k].length; return a; }, {}) };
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
