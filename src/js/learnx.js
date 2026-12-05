/* ==========================================================================
   NEXORA learning rules (module 8.7, pure functions, no page access).

   The personal space's learning side: study plans made of topics with an
   estimated number of hours, learning notes with a topic, resources with a type
   and a link, and skills with a current level and a level being aimed at.
   Everything the screen shows is computed here from those four records.

   These records live in the personal store, which is a separate store from the
   business data, so nothing here can read a company record.
   ========================================================================== */
const LEARNX = {
  num(v) {
    const map = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "٫": ".", "٬": "" };
    const s = String(v == null ? "" : v).replace(/[٠-٩٫٬]/g, (c) => map[c]).replace(/,/g, ".").trim();
    const n = Number(s);
    return isFinite(n) ? n : 0;
  },

  /* One topic per line: "الاسم: 4" or "name, 4" or "name 4". A line with no
     number is still a topic, with no hours estimated. */
  parseTopics(text) {
    return String(text == null ? "" : text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
      const m = line.match(/^(.*?)\s*[:：,،\t]\s*([0-9٠-٩][0-9٠-٩.,٫]*)\s*$/);
      if (m && m[1].trim()) return { name: m[1].trim(), hours: this.num(m[2]), done: false };
      const tail = line.match(/^(.*?)\s+([0-9٠-٩][0-9٠-٩.,٫]*)\s*$/);
      if (tail && tail[1].trim()) return { name: tail[1].trim(), hours: this.num(tail[2]), done: false };
      return { name: line, hours: 0, done: false };
    });
  },

  topics(plan) {
    if (plan && Array.isArray(plan.topics)) return plan.topics;
    return this.parseTopics(plan && plan.topicsText);
  },

  topicStats(plan) {
    const list = this.topics(plan);
    const done = list.filter((t) => t && t.done);
    return {
      total: list.length,
      done: done.length,
      hours: list.reduce((a, t) => a + this.num(t.hours), 0),
      doneHours: done.reduce((a, t) => a + this.num(t.hours), 0)
    };
  },

  planProgress(plan) {
    const s = this.topicStats(plan);
    return { pct: s.total ? s.done / s.total : null, done: s.done, total: s.total, hours: s.hours, doneHours: s.doneHours };
  },

  daysLeft(date, today) {
    if (!date || !today) return null;
    const d = Date.parse(date), t = Date.parse(today);
    if (!isFinite(d) || !isFinite(t)) return null;
    return Math.round((d - t) / 86400000);
  },

  planStatus(plan, today) {
    const p = this.planProgress(plan);
    if (p.total && p.done === p.total) return "done";
    const left = this.daysLeft(plan && plan.targetDate, today);
    if (left === null) return "nodate";
    if (left < 0) return "overdue";
    return "active";
  },

  skillProgress(skill) {
    const level = this.num(skill && skill.level), target = this.num(skill && skill.target);
    return { level, target, pct: target > 0 ? Math.max(0, Math.min(1, level / target)) : null };
  },

  skillsAtTarget(skills) {
    return (skills || []).filter((s) => { const p = this.skillProgress(s); return p.pct !== null && p.pct >= 1; });
  },

  /* The personal knowledge base is the notes grouped by the topic they belong to;
     a note with no topic is kept apart rather than being dropped. */
  knowledge(notes) {
    const list = notes || [];
    const by = {};
    list.forEach((n) => {
      const key = (n && n.topic ? String(n.topic).trim() : "");
      if (!key) return;
      by[key] = (by[key] || 0) + 1;
    });
    const topics = Object.keys(by).map((k) => ({ topic: k, count: by[k] })).sort((a, b) => b.count - a.count || a.topic.localeCompare(b.topic));
    return { total: list.length, topics, untagged: list.filter((n) => !(n && n.topic && String(n.topic).trim())).length };
  },

  resourcesSummary(resources) {
    const list = resources || [];
    const byType = {};
    list.forEach((r) => { const t = (r && r.type) || "other"; byType[t] = (byType[t] || 0) + 1; });
    return { total: list.length, done: list.filter((r) => r && r.done).length, byType };
  },

  /* Findings carry the number that raised them, so the screen prints a reason. */
  suggestions(plans, skills, notes, resources, today) {
    const out = [];
    const P = plans || [];
    const overdue = P.filter((p) => this.planStatus(p, today) === "overdue");
    if (overdue.length) out.push({ code: "planOverdue", value: overdue.length });
    const noTopics = P.filter((p) => !this.topicStats(p).total);
    if (noTopics.length) out.push({ code: "planNoTopics", value: noTopics.length });
    const done = P.filter((p) => this.planStatus(p, today) === "done");
    if (done.length) out.push({ code: "planDone", value: done.length });
    const noTarget = (skills || []).filter((s) => this.skillProgress(s).pct === null);
    if (noTarget.length) out.push({ code: "skillNoTarget", value: noTarget.length });
    const at = this.skillsAtTarget(skills);
    if (at.length) out.push({ code: "skillAtTarget", value: at.length });
    const k = this.knowledge(notes);
    if (k.untagged) out.push({ code: "noteNoTopic", value: k.untagged });
    const orphan = (resources || []).filter((r) => r && r.planId && !P.some((p) => p.id === r.planId));
    if (orphan.length) out.push({ code: "resourceUnlinked", value: orphan.length });
    /* a plan with nothing to study from is worth naming even when other plans do
       have resources, so the check is per plan and not "are there any resources" */
    const noRes = P.filter((p) => !(resources || []).some((r) => r && r.planId === p.id));
    if (noRes.length) out.push({ code: "planNoResource", value: noRes.length });
    return out;
  },

  summary(plans, skills, notes, resources, today) {
    const P = plans || [];
    let hours = 0, doneHours = 0;
    P.forEach((p) => { const s = this.topicStats(p); hours += s.hours; doneHours += s.doneHours; });
    return {
      plans: P.length,
      active: P.filter((p) => this.planStatus(p, today) === "active").length,
      overdue: P.filter((p) => this.planStatus(p, today) === "overdue").length,
      notes: (notes || []).length,
      resources: (resources || []).length,
      resourcesDone: (resources || []).filter((r) => r && r.done).length,
      skills: (skills || []).length,
      atTarget: this.skillsAtTarget(skills).length,
      hours, doneHours,
      hoursLeft: Math.max(0, hours - doneHours)
    };
  }
};
if (typeof module !== "undefined" && module.exports) module.exports = LEARNX;
