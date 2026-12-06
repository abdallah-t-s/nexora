/* ==========================================================================
   NEXORA workflow rules (module 7.2). A workflow is an ordered list of steps
   over one record: create a task, assign an owner, notify, set a field, or stop
   for an approval. Pure functions only: no DOM, no storage, no timers, so the
   engine can be tested directly and moved to a server unchanged.
   A schedule fires when the app is open at or after its time (checked on the screen),
   never while the app is closed; approvals between real signed-in people and webhooks
   need a server.
   ========================================================================== */
const WFX = {
  KINDS: ["task", "assign", "notify", "field", "approval"],
  OPS: ["eq", "neq", "gt", "lt", "has"],
  TARGETS: ["customers", "tasks", "invoices", "projects"],

  emptyStep(kind) { return { kind: kind || "task", title: "", owner: "", text: "", who: "", field: "", value: "", cond: { field: "", op: "eq", value: "" } }; },
  SCHED_KINDS: ["none", "daily", "every"],

  /* A step is valid only when the field its kind writes is filled in. A condition with
     a field but no operator, or the other way round, is not a condition. */
  stepProblem(s) {
    if (!s || this.KINDS.indexOf(s.kind) === -1) return "kind";
    if (s.kind === "task" && !String(s.title || "").trim()) return "title";
    if (s.kind === "assign" && !String(s.owner || "").trim()) return "owner";
    if (s.kind === "notify" && !String(s.text || "").trim()) return "text";
    if (s.kind === "field" && !String(s.field || "").trim()) return "field";
    if (s.kind === "approval" && !String(s.text || "").trim()) return "text";
    if (s.cond && s.cond.field && this.OPS.indexOf(s.cond.op) === -1) return "op";
    return null;
  },
  validate(def) {
    const problems = [];
    const steps = (def && def.steps) || [];
    if (!String((def && def.name) || "").trim()) problems.push({ code: "name", i: -1 });
    if (this.TARGETS.indexOf((def && def.target) || "") === -1) problems.push({ code: "target", i: -1 });
    if (!steps.length) problems.push({ code: "noSteps", i: -1 });
    steps.forEach((s, i) => { const p = this.stepProblem(s); if (p) problems.push({ code: p, i: i }); });
    return problems;
  },

  num(v) { const n = Number(String(v === undefined || v === null ? "" : v).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/,/g, "")); return isFinite(n) ? n : 0; },
  /* A condition is read against the record the run started on. An empty condition is
     always true, so a step with no condition runs. */
  condTrue(cond, rec) {
    if (!cond || !cond.field) return true;
    const got = (rec || {})[cond.field];
    const want = cond.value;
    const op = cond.op || "eq";
    if (op === "has") return got !== undefined && got !== null && String(got) !== "";
    if (op === "eq") return String(got === undefined || got === null ? "" : got) === String(want === undefined || want === null ? "" : want);
    if (op === "neq") return String(got === undefined || got === null ? "" : got) !== String(want === undefined || want === null ? "" : want);
    const a = this.num(got), b = this.num(want);
    if (op === "gt") return a > b;
    if (op === "lt") return a < b;
    return false;
  },

  /* Run the steps in order over one record. A step whose condition fails is skipped with
     the reason kept; an approval stops the run in "waiting" and leaves the rest pending;
     a step that cannot run is "failed", and the rest are skipped unless the workflow is
     set to carry on. Every entry carries why it ended that way, so the log is readable. */
  run(def, rec, today) {
    const run = {
      id: "run_" + String(Date.now().toString(36)) + Math.random().toString(36).slice(2, 6),
      defId: (def && def.id) || "", name: (def && def.name) || "", target: (def && def.target) || "",
      recordId: (rec && (rec.id || rec.number)) || "", recordLabel: (rec && (rec.title || rec.name || rec.number)) || "",
      started: today || "", status: "done",
      steps: [], rec: rec ? JSON.parse(JSON.stringify(rec)) : {}
    };
    this.advance(def, run, 0);
    return run;
  },
  advance(def, run, from) {
    const steps = (def && def.steps) || [];
    const carryOn = (def && def.onError) === "continue";
    let stop = null;
    for (let i = from; i < steps.length; i++) {
      const s = steps[i];
      if (!run.steps[i]) run.steps[i] = { i: i, kind: s.kind, status: "pending", reason: "", attempts: 0, at: "", out: null };
      const st = run.steps[i];
      if (st.status !== "pending") continue;
      if (stop) { st.status = "skipped"; st.reason = stop; continue; }
      if (!this.condTrue(s.cond, run.rec)) { st.status = "skipped"; st.reason = "condition"; continue; }
      const problem = this.stepProblem(s);
      if (problem) {
        st.status = "failed"; st.reason = problem; st.attempts = st.attempts || 1; st.at = run.started;
        if (!carryOn) stop = "after-failure";
        continue;
      }
      if (s.kind === "approval") {
        st.status = "waiting"; st.reason = ""; st.at = run.started;
        stop = "waiting-approval";
        continue;
      }
      st.status = "done"; st.reason = ""; st.at = run.started; st.attempts = st.attempts || 1;
      st.out = this.output(s, run.rec);
    }
    run.status = run.steps.some((x) => x.status === "waiting") ? "waiting"
      : run.steps.some((x) => x.status === "failed") ? "failed"
      : run.steps.some((x) => x.status === "pending") ? "pending" : "done";
    return run;
  },
  /* What a step actually does when it runs. Kept as data so the screen writes it once. */
  output(s, rec) {
    if (s.kind === "task") return { coll: "tasks", title: String(s.title || "").replace(/\{(\w+)\}/g, (m, k) => String((rec || {})[k] === undefined ? m : (rec || {})[k])) };
    if (s.kind === "assign") return { owner: s.owner };
    if (s.kind === "notify") return { text: s.text };
    if (s.kind === "field") return { field: s.field, value: s.value };
    return null;
  },
  /* A failed step can be tried again; a step that already succeeded never runs twice. */
  retry(def, run, i) {
    const st = run && run.steps ? run.steps[i] : null;
    if (!st) return { ok: false, reason: "no-step" };
    if (st.status === "done") return { ok: false, reason: "already-done" };
    if (st.status !== "failed") return { ok: false, reason: "not-failed" };
    st.status = "pending"; st.reason = ""; st.attempts = (st.attempts || 1) + 1;
    /* the steps that were skipped only because this one failed get another chance; a step
       skipped by its own condition stays skipped, its condition did not change */
    for (let j = i + 1; j < run.steps.length; j++) {
      if (run.steps[j].status === "skipped" && run.steps[j].reason === "after-failure") { run.steps[j].status = "pending"; run.steps[j].reason = ""; }
    }
    this.advance(def, run, i);
    return { ok: true, run: run };
  },
  /* An approval decided by the person running the workflow. Rejecting stops the run and
     leaves the steps after it pending, which is what "not approved" means. */
  decide(def, run, i, approved, who, today) {
    const st = run && run.steps ? run.steps[i] : null;
    if (!st || st.status !== "waiting") return { ok: false, reason: "not-waiting" };
    st.status = approved ? "done" : "rejected";
    st.reason = approved ? "" : "rejected";
    st.at = today || run.started;
    st.by = who || "";
    if (approved) { this.advance(def, run, i + 1); return { ok: true, run: run }; }
    for (let j = i + 1; j < run.steps.length; j++) { run.steps[j].status = "skipped"; run.steps[j].reason = "rejected"; }
    run.status = "rejected";
    return { ok: true, run: run };
  },
  /* A schedule is local: the app checks it when it opens, so a run fires the next time the
     app is open at or after its time, never while it is closed. */
  schedOk(s) {
    if (!s || !s.kind || s.kind === "none") return true;
    if (this.SCHED_KINDS.indexOf(s.kind) === -1) return false;
    if (this.minutes(s.time) < 0) return false;
    if (s.kind === "every" && !(Number(s.days) >= 1)) return false;
    return true;
  },
  minutes(hhmm) { const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || "")); if (!m) return -1; const h = Number(m[1]), mi = Number(m[2]); return h < 24 && mi < 60 ? h * 60 + mi : -1; },
  dayKey(d) { const x = d instanceof Date ? d : new Date(d); return x.getFullYear() + "-" + String(x.getMonth() + 1).padStart(2, "0") + "-" + String(x.getDate()).padStart(2, "0"); },
  schedDue(sched, now) {
    if (!sched || !sched.kind || sched.kind === "none") return false;
    const n = now instanceof Date ? now : new Date(now);
    const mins = this.minutes(sched.time);
    if (mins < 0) return false;
    if (n.getHours() * 60 + n.getMinutes() < mins) return false;
    const today = this.dayKey(n);
    if (!sched.lastRun) return true;
    if (sched.kind === "daily") return sched.lastRun !== today;
    const days = Math.max(1, Number(sched.days) || 1);
    const last = new Date(String(sched.lastRun) + "T00:00:00");
    const diff = Math.round((new Date(today + "T00:00:00") - last) / 86400000);
    return !(diff >= 0 && diff < days);
  },
  dueDefs(defs, now) { return (defs || []).filter((d) => d && d.sched && this.schedDue(d.sched, now) && (d.steps || []).length && this.TARGETS.indexOf(d.target) > -1); },
  schedNext(sched, now) {
    if (!sched || !sched.kind || sched.kind === "none" || this.minutes(sched.time) < 0) return "";
    const n = now instanceof Date ? now : new Date(now);
    const base = new Date(n.getTime());
    if (n.getHours() * 60 + n.getMinutes() >= this.minutes(sched.time) && sched.lastRun === this.dayKey(n)) base.setDate(base.getDate() + 1);
    if (sched.kind === "every" && sched.lastRun) {
      const last = new Date(String(sched.lastRun) + "T00:00:00");
      const earliest = new Date(last.getTime() + (Math.max(1, Number(sched.days) || 1)) * 86400000);
      if (earliest > base) base.setTime(earliest.getTime());
    }
    return this.dayKey(base) + " " + sched.time;
  },
  /* The approvals runs are holding, with who each one says must decide. */
  waiting(runs) {
    const out = [];
    (runs || []).forEach((r) => (r.steps || []).forEach((s, i) => { if (s.status === "waiting") out.push({ run: r, i: i, who: s.who || "", since: s.at || r.started }); }));
    return out;
  },
  summary(run) {
    const out = { done: 0, skipped: 0, failed: 0, waiting: 0, pending: 0, rejected: 0, total: 0 };
    ((run && run.steps) || []).forEach((s) => { out.total++; if (out[s.status] !== undefined) out[s.status]++; });
    return out;
  },
  /* The steps a run produced that the platform can actually carry out: tasks to create. */
  createdTasks(run) {
    return ((run && run.steps) || []).filter((s) => s.status === "done" && s.out && s.out.coll === "tasks" && s.out.title).map((s) => s.out.title);
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = WFX;
