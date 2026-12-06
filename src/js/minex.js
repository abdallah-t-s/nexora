/* ==========================================================================
   NEXORA process mining rules (module 9.2). Reads the event log the store keeps
   for every record write and reports the paths that actually happened: the
   variants, their share and cycle time, the slowest transitions, the cases that
   repeat a step, and the cases that never moved again. Pure functions: no DOM,
   no storage. Logs from outside systems and a live feed need a server.
   ========================================================================== */
const MINEX = {
  MS_DAY: 86400000,
  ms(at) { const n = Date.parse(at); return isFinite(n) ? n : null; },
  act(e) { return e.act + (e.f ? ":" + String(e.f).split(",")[0] : ""); },

  /* One case per record, its events in real time order. The key keeps the collection,
     because two records in different collections can share an id shape. */

  /* --------------------- a log from another system -------------------------
     A CSV with a case, an activity and a timestamp is what most systems export.
     Headers are matched in Arabic and English; a row that cannot be read is
     counted as skipped instead of silently dropped, and nothing is guessed. */
  HEADERS: {
    case: ["case", "case_id", "caseid", "order", "order_id", "الحالة", "رقم الحالة", "الطلب", "المعاملة"],
    activity: ["activity", "step", "task", "event", "النشاط", "الخطوة", "المهمة", "الحدث"],
    at: ["at", "time", "timestamp", "date", "datetime", "الوقت", "التاريخ", "التوقيت"],
    resource: ["resource", "user", "agent", "actor", "المستخدم", "المسؤول", "الفاعل"]
  },
  splitCSV(line) {
    const out = []; let cur = ""; let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === "," || c === ";" || c === "\t") { out.push(cur); cur = ""; }
      else cur += c;
    }
    out.push(cur);
    return out.map((x) => x.trim());
  },
  /* Returns { rows, skipped, header, missing } so the screen can say exactly what
     it read and what it could not. */
  parseCSV(text) {
    const lines = String(text == null ? "" : text).split(/\r?\n/).filter((l) => l.trim() !== "");
    if (!lines.length) return { rows: [], skipped: 0, missing: ["case", "activity", "at"] };
    const head = this.splitCSV(lines[0]).map((h) => h.toLowerCase().replace(/[\s_-]+/g, "_"));
    const find = (keys) => head.findIndex((h) => keys.indexOf(h) > -1);
    const ic = find(this.HEADERS.case), ia = find(this.HEADERS.activity), it = find(this.HEADERS.at), ir = find(this.HEADERS.resource);
    const missing = [];
    if (ic < 0) missing.push("case");
    if (ia < 0) missing.push("activity");
    if (it < 0) missing.push("at");
    if (missing.length) return { rows: [], skipped: lines.length - 1, missing: missing };
    const rows = []; let skipped = 0;
    for (let i = 1; i < lines.length; i++) {
      const f = this.splitCSV(lines[i]);
      const cs = f[ic], ac = f[ia], ts = f[it];
      const ms = Date.parse(ts);
      if (!cs || !ac || !isFinite(ms)) { skipped++; continue; }
      rows.push({ case: cs, activity: ac, at: new Date(ms).toISOString(), resource: ir > -1 ? f[ir] || "" : "" });
    }
    return { rows: rows, skipped: skipped, missing: [] };
  },
  /* Imported rows become events in the same log the platform writes for itself,
     marked so the screen can say where they came from. They carry no changed
     field, so the activity is exactly the name the export gave it. */
  importEvents(rows) {
    return (Array.isArray(rows) ? rows : []).map((r) => ({ at: r.at, coll: "import", id: String(r.case), act: String(r.activity), f: "", src: "import" }));
  },
  imported(evlog) {
    return (Array.isArray(evlog) ? evlog : []).filter((e) => e && e.coll === "import").length;
  },

  cases(evlog) {
    const by = {};
    (Array.isArray(evlog) ? evlog : []).forEach((e) => {
      if (!e || !e.at || !e.coll || !e.id) return;
      const key = e.coll + "|" + e.id;
      if (!by[key]) by[key] = { key: key, coll: e.coll, id: e.id, events: [] };
      by[key].events.push({ at: e.at, ms: this.ms(e.at), act: this.act(e), f: e.f || "" });
    });
    return Object.keys(by).map((k) => {
      const c = by[k];
      c.events.sort((a, b) => (a.ms || 0) - (b.ms || 0));
      const timed = c.events.filter((x) => x.ms !== null);
      c.start = timed.length ? timed[0].ms : null;
      c.end = timed.length ? timed[timed.length - 1].ms : null;
      c.dur = c.start !== null && c.end !== null ? c.end - c.start : null;
      c.path = c.events.map((x) => x.act).join(" › ");
      return c;
    }).sort((a, b) => (b.end || 0) - (a.end || 0));
  },

  /* The real paths, with how often each one happened and how long it took. */
  variants(cases) {
    const by = {};
    (cases || []).forEach((c) => {
      if (!by[c.path]) by[c.path] = { path: c.path, count: 0, durs: [] };
      by[c.path].count++;
      if (c.dur !== null) by[c.path].durs.push(c.dur);
    });
    const total = (cases || []).length || 1;
    return Object.keys(by).map((k) => {
      const v = by[k];
      const sorted = v.durs.slice().sort((a, b) => a - b);
      return {
        path: v.path, count: v.count, share: v.count / total,
        avg: sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : null,
        median: sorted.length ? sorted[Math.floor(sorted.length / 2)] : null
      };
    }).sort((a, b) => b.count - a.count);
  },

  /* The average wait between one activity and the next, over every case. The slowest
     transitions are where the work actually sits. */
  transitions(cases) {
    const by = {};
    (cases || []).forEach((c) => {
      for (let i = 1; i < c.events.length; i++) {
        const a = c.events[i - 1], b = c.events[i];
        if (a.ms === null || b.ms === null) continue;
        const key = a.act + " › " + b.act;
        if (!by[key]) by[key] = { key: key, from: a.act, to: b.act, count: 0, gaps: [] };
        by[key].count++;
        by[key].gaps.push(Math.max(0, b.ms - a.ms));
      }
    });
    return Object.keys(by).map((k) => {
      const t2 = by[k];
      return { from: t2.from, to: t2.to, count: t2.count, avg: t2.gaps.reduce((a, b) => a + b, 0) / t2.gaps.length };
    }).sort((a, b) => b.avg - a.avg);
  },

  /* A step repeated on the same record is rework: the count of extra events over the
     number of distinct activities. */
  rework(cases) {
    return (cases || []).map((c) => {
      const seen = {};
      let extra = 0;
      c.events.forEach((e) => { if (seen[e.act]) extra++; else seen[e.act] = true; });
      return { key: c.key, coll: c.coll, id: c.id, extra: extra, path: c.path, distinct: Object.keys(seen).length };
    }).filter((x) => x.extra > 0).sort((a, b) => b.extra - a.extra);
  },

  /* A record with one event, older than the cut-off, has not moved since it was written. */
  stalled(cases, nowISO, days) {
    const now = this.ms(nowISO) || Date.now();
    const cut = (days === undefined ? 7 : days) * this.MS_DAY;
    return (cases || []).filter((c) => c.events.length === 1 && c.start !== null && now - c.start > cut)
      .map((c) => ({ key: c.key, coll: c.coll, id: c.id, at: c.events[0].at, days: Math.floor((now - c.start) / this.MS_DAY) }))
      .sort((a, b) => b.days - a.days);
  },


  /* Conformance: the path a workflow run actually took against the steps its definition
     defines, in order. A run with every step done as defined is clean; a skipped, failed,
     waiting or rejected step is a deviation, and the count says which kind. */
  conformance(runs, defs) {
    const by = {};
    (Array.isArray(runs) ? runs : []).forEach((r) => {
      const d = (Array.isArray(defs) ? defs : []).find((x) => x.id === r.defId);
      if (!d) return;
      if (!by[d.id]) by[d.id] = { id: d.id, name: d.name, runs: 0, clean: 0, skipped: 0, failed: 0, waiting: 0, rejected: 0, deviations: 0, steps: (d.steps || []).length };
      const o = by[d.id];
      const st = r.steps || [];
      const skipped = st.filter((x) => x.status === "skipped").length;
      const failed = st.filter((x) => x.status === "failed").length;
      const waiting = st.filter((x) => x.status === "waiting").length;
      const rejected = st.filter((x) => x.status === "rejected").length;
      o.runs++;
      if (skipped) o.skipped++;
      if (failed) o.failed++;
      if (waiting) o.waiting++;
      if (rejected) o.rejected++;
      const dev = skipped + failed + waiting + rejected;
      o.deviations += dev;
      if (!dev) o.clean++;
    });
    const list = Object.keys(by).map((k) => by[k]).map((o) => Object.assign(o, { rate: o.runs ? o.clean / o.runs : null })).sort((a, b) => b.runs - a.runs);
    const total = list.reduce((a, o) => a + o.runs, 0);
    const clean = list.reduce((a, o) => a + o.clean, 0);
    return { list: list, total: total, clean: clean, rate: total ? clean / total : null };
  },
  summary(evlog, nowISO) {
    const cases = this.cases(evlog);
    const variants = this.variants(cases);
    const transitions = this.transitions(cases);
    const rework = this.rework(cases);
    const stalled = this.stalled(cases, nowISO, 7);
    const durs = cases.map((c) => c.dur).filter((d) => d !== null).sort((a, b) => a - b);
    const out = {
      events: (Array.isArray(evlog) ? evlog : []).length,
      cases: cases.length,
      variants: variants.length,
      median: durs.length ? durs[Math.floor(durs.length / 2)] : null,
      avg: durs.length ? durs.reduce((a, b) => a + b, 0) / durs.length : null,
      rework: rework.length,
      reworkShare: cases.length ? rework.length / cases.length : 0,
      stalled: stalled.length,
      casesList: cases, variantsList: variants, transitions: transitions, reworkList: rework, stalledList: stalled,
      topVariants: variants.slice(0, 8),
      slowest: transitions.filter((x) => x.count > 1).slice(0, 6),
      ops: []
    };
    if (out.slowest.length) out.ops.push({ code: "bottleneck", from: out.slowest[0].from, to: out.slowest[0].to, ms: out.slowest[0].avg, n: out.slowest[0].count });
    if (rework.length) out.ops.push({ code: "rework", n: rework.length, share: out.reworkShare });
    if (stalled.length) out.ops.push({ code: "stalled", n: stalled.length });
    if (variants.length > 1) out.ops.push({ code: "variants", n: variants.length, top: variants[0].share });
    return out;
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = MINEX;
