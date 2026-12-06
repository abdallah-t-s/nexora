/* ---- learnx.js ---- */
const LEARNX = {
  num(v) {
    const map = { "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9", "٫": ".", "٬": "" };
    const s = String(v == null ? "" : v).replace(/[٠-٩٫٬]/g, (c) => map[c]).replace(/,/g, ".").trim();
    const n = Number(s);
    return isFinite(n) ? n : 0;
  },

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


  addDays(iso, days) {
    if (!iso) return "";
    const d = new Date(String(iso).slice(0, 10) + "T00:00:00Z");
    if (!isFinite(d)) return "";
    d.setUTCDate(d.getUTCDate() + (Number(days) || 0));
    return d.toISOString().slice(0, 10);
  },
  review(prev, grade, today) {
    const p = prev || {};
    const g = Math.max(0, Math.min(5, Number(grade) || 0));
    const base = p.ease && p.ease >= 1.3 ? Number(p.ease) : 2.5;
    const reps = Number(p.reps) || 0, interval = Number(p.interval) || 0;
    let ease = base + (0.1 - (5 - g) * (0.08 + (5 - g) * 0.02));
    ease = Math.max(1.3, Math.min(2.8, ease));
    let reps2, next;
    if (g < 3) { reps2 = 0; next = 0; }
    else if (reps === 0) { reps2 = 1; next = 1; }
    else if (reps === 1) { reps2 = 2; next = 6; }
    else { reps2 = reps + 1; next = Math.round(Math.max(1, interval) * ease); }
    return { ease: Math.round(ease * 100) / 100, interval: next, reps: reps2, due: this.addDays(today, next), last: today, grade: g };
  },
  reviewList(plans) {
    const out = [];
    (plans || []).forEach((p) => {
      (this.topics(p) || []).forEach((t, i) => {
        if (!t || !t.review || !t.review.due) return;
        out.push({ planId: p.id, planTitle: p.title || "", index: i, name: t.name || "", done: !!t.done, review: t.review });
      });
    });
    return out;
  },
  reviewDue(plans, today) {
    const day = String(today || "").slice(0, 10);
    return this.reviewList(plans).filter((r) => r.review.due <= day && !r.done)
      .sort((a, b) => String(a.review.due).localeCompare(String(b.review.due)));
  },
  reviewStats(plans, today) {
    const list = this.reviewList(plans), day = String(today || "").slice(0, 10), week = this.addDays(day, 7);
    return {
      scheduled: list.length,
      due: this.reviewDue(plans, today).length,
      soon: list.filter((r) => !r.done && r.review.due > day && r.review.due <= week).length,
      mastered: list.filter((r) => (Number(r.review.interval) || 0) >= 21).length
    };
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

/* ---- app21.js ---- */
const LR_T = {
  title: ["التعلم والمعرفة", "Learning & knowledge"],
  sub: ["خطط دراسية بمواضيعها وساعاتها، ملاحظاتك مربوطة بموضوع، مصادرك، ومستوى كل مهارة مقابل اللي بتستهدفه. كله في مساحتك الشخصية، منفصل تمامًا عن بيانات الشركة.", "Study plans with their topics and hours, your notes linked to a topic, your resources, and each skill's level against what you are aiming at. All of it in your personal space, separate from company data."],
  plansL: ["خطط دراسية", "Study plans"],
  notesL: ["ملاحظات التعلم", "Learning notes"],
  resourcesL: ["مصادر", "Resources"],
  skillsL: ["المهارات", "Skills"],
  hoursLeftL: ["ساعات متبقية", "Hours left"],
  atTargetL: ["مهارات وصلت مستواها", "Skills at target"],
  newPlan: ["خطة جديدة", "New plan"],
  newNote: ["ملاحظة جديدة", "New note"],
  newRes: ["مصدر جديد", "New resource"],
  newSkill: ["مهارة جديدة", "New skill"],
  hoursL: ["ساعة", "h"],
  daysLeft: ["باقي", "left"],
  dayL: ["يوم", "days"],
  overdue: ["فات ميعاده", "Overdue"],
  doneL: ["خلص", "Done"],
  activeL: ["شغال", "Active"],
  nodateL: ["من غير تاريخ", "No date"],
  levelL: ["المستوى", "Level"],
  levelTargetL: ["المستهدف", "Target"],
  progressL: ["التقدم", "Progress"],
  typeL: ["النوع", "Type"],
  urlL: ["الرابط", "Link"],
  openL: ["افتح", "Open"],
  emptyPlans: ["مفيش خطط دراسية متسجلة.", "No study plans yet."],
  emptyNotes: ["مفيش ملاحظات تعلم.", "No learning notes yet."],
  emptyRes: ["مفيش مصادر متسجلة.", "No resources yet."],
  emptySkills: ["مفيش مهارات متسجلة.", "No skills yet."],
  searchPh: ["دوّر في ملاحظاتك", "Search your notes"],
  topicsOfL: ["مواضيع المعرفة", "Knowledge topics"],
  untaggedL: ["ملاحظات من غير موضوع", "Notes with no topic"],
  suggL: ["ملاحظات محسوبة", "Computed findings"],
  noSugg: ["مفيش ملاحظات على التعلم دلوقتي.", "Nothing to flag on the learning side right now."],
  s_planOverdue: ["خطط فات تاريخ هدفها ولسه مخلصتش.", "Plans are past their target date and not finished."],
  s_planNoTopics: ["خطط من غير أي مواضيع، فمفيش تقدم يتحسب.", "Plans have no topics, so no progress is computed."],
  s_planDone: ["خطط خلصت كل مواضيعها.", "Plans have every topic done."],
  s_skillNoTarget: ["مهارات من غير مستوى مستهدف، فمفيش نسبة.", "Skills have no target level, so no percentage."],
  s_skillAtTarget: ["مهارات وصلت المستوى اللي كانت مستهدفاه.", "Skills reached the level they were aiming at."],
  s_noteNoTopic: ["ملاحظات من غير موضوع، فهي بره مواضيع المعرفة.", "Notes have no topic, so they sit outside the knowledge topics."],
  s_resourceUnlinked: ["مصادر مربوطة بخطة مش موجودة.", "Resources point at a plan that no longer exists."],
  s_planNoResource: ["خطط من غير مصدر مربوط بيها.", "Plans have no resource linked to them."],
  topicsL: ["الموضوع", "Topic"],
  revL: ["المراجعة المتباعدة", "Spaced repetition"],
  revSub: ["كل موضوع ليه فاصل مراجعة بيتحسب من تقييمك: نسيت، صعب، كويس، سهل. الفاصل بيطول كل مرة تفتكره، وبيرجع لأول يوم لما تنساه.", "Each topic has its own review interval computed from your grade: forgot, hard, good, easy. The gap grows each time you remember it and resets to today when you forget."],
  revDueL: ["مستحق النهارده", "Due today"],
  revSoonL: ["خلال ٧ أيام", "Next 7 days"],
  revMasteredL: ["متقن", "Mastered"],
  revScheduledL: ["مجدول", "Scheduled"],
  revNone: ["مفيش مراجعات مستحقة دلوقتي. اضغط «ابدأ» جنب أي موضوع عشان يدخل جدول المراجعة.", "No reviews due right now. Press Start next to any topic to put it on the review schedule."],
  revStart: ["ابدأ", "Start"],
  g0: ["نسيت", "Forgot"],
  g3: ["صعب", "Hard"],
  g4: ["كويس", "Good"],
  g5: ["سهل", "Easy"],
  revDone: ["اتسجلت المراجعة", "Review recorded"],
  nextDueL: ["المراجعة الجاية", "Next review"],
  ceiling: ["اللي محتاج سيرفر: سحب كورساتك من منصات خارجية، ومجموعات مذاكرة مشتركة، وتذكير بالمراجعة بيوصل لوحده. اللي هنا حقيقي: الخطط والمواضيع والملاحظات والمصادر والمهارات، وكل حساب فوقهم على الجهاز.", "Needs a server: pulling your courses from outside platforms, shared study groups, and review reminders that arrive on their own. What is real here: plans, topics, notes, resources and skills, and every calculation over them on the device."],
  topicSaved: ["اتحدث الموضوع", "Topic updated"],
  resSaved: ["اتحدث المصدر", "Resource updated"],
  t_book: ["كتاب", "Book"],
  t_course: ["كورس", "Course"],
  t_video: ["فيديو", "Video"],
  t_article: ["مقال", "Article"]
};
function lr(k) { const v = LR_T[k]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : k; }
function lrNum(n, d) {
  if (n === null || n === undefined || !isFinite(n)) return "—";
  const s = (Number(n) || 0).toFixed(d || 0).split(".");
  s[0] = s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return s.join(".");
}
function lrPct(v) { return v === null || v === undefined ? "—" : lrNum(v * 100, 0) + "%"; }
function lrBar(v, color) {
  return '<span style="display:block;height:6px;border-radius:3px;background:' + (color || "var(--cyan)") + ";width:" + Math.max(2, Math.min(100, Math.round((v || 0) * 100))) + '%"></span>';
}
function lrStore() {
  const p = DB.personal;
  if (!Array.isArray(p.studyPlans)) p.studyPlans = [];
  if (!Array.isArray(p.lnotes)) p.lnotes = [];
  if (!Array.isArray(p.resources)) p.resources = [];
  if (!Array.isArray(p.skills)) p.skills = [];
  return p;
}

if (typeof SCHEMAS !== "undefined" && !SCHEMAS.studyPlans) {
  SCHEMAS.studyPlans = { coll: "studyPlans", prefix: "pln", personal: true, titleKey: "lr.newPlan", fields: [
    { k: "title", labelAr: "الخطة", label: "Plan", type: "text", req: true },
    { k: "subject", labelAr: "المجال", label: "Subject", type: "text" },
    { k: "targetDate", labelAr: "تاريخ الهدف", label: "Target date", type: "date" },
    { k: "topicsText", labelAr: "المواضيع (سطر لكل موضوع: الاسم: الساعات)", label: "Topics (one per line: name: hours)", type: "textarea" }
  ] };
  SCHEMAS.lnotes = { coll: "lnotes", prefix: "lnt", personal: true, titleKey: "lr.newNote", fields: [
    { k: "title", labelAr: "العنوان", label: "Title", type: "text", req: true },
    { k: "topic", labelAr: "الموضوع", label: "Topic", type: "text" },
    { k: "body", labelAr: "الملاحظة", label: "Note", type: "textarea" },
    { k: "tags", labelAr: "وسوم", label: "Tags", type: "text" }
  ] };
  SCHEMAS.resources = { coll: "resources", prefix: "res", personal: true, titleKey: "lr.newRes", fields: [
    { k: "title", labelAr: "المصدر", label: "Resource", type: "text", req: true },
    { k: "type", labelAr: "النوع", label: "Type", type: "select", opts: ["book", "course", "video", "article"], optPrefix: "lr.t_" },
    { k: "url", labelAr: "الرابط", label: "Link", type: "text" },
    { k: "planId", labelAr: "الخطة", label: "Plan", type: "selectDynamic", source: "studyPlans" }
  ] };
  SCHEMAS.skills = { coll: "skills", prefix: "skl", personal: true, titleKey: "lr.newSkill", fields: [
    { k: "name", labelAr: "المهارة", label: "Skill", type: "text", req: true },
    { k: "level", labelAr: "المستوى الحالي (0-5)", label: "Current level (0-5)", type: "number" },
    { k: "target", labelAr: "المستوى المستهدف", label: "Target level", type: "number" },
    { k: "note", labelAr: "ملاحظة", label: "Note", type: "text" }
  ] };
}


function lrReviewCard(plans, today) {
  const stats = LEARNX.reviewStats(plans, today);
  const due = LEARNX.reviewDue(plans, today);
  const btn = (g, label, cls) => '<button class="btn btn-ghost btn-sm ' + (cls || "") + '" data-act="lr-grade" data-g="' + g + '">' + esc(label) + "</button>";
  const rows = due.length ? due.map((r) => "<tr><td>" + esc(r.name) + '</td><td class="small muted">' + esc(r.planTitle) + "</td>" +
    '<td class="small">' + esc(fmtDate(r.review.due)) + "</td>" +
    '<td style="text-align:end;white-space:nowrap">' +
      '<button class="btn btn-ghost btn-sm" data-act="lr-grade" data-plan="' + esc(r.planId) + '" data-i="' + r.index + '" data-g="0">' + esc(lr("g0")) + "</button> " +
      '<button class="btn btn-ghost btn-sm" data-act="lr-grade" data-plan="' + esc(r.planId) + '" data-i="' + r.index + '" data-g="3">' + esc(lr("g3")) + "</button> " +
      '<button class="btn btn-ghost btn-sm" data-act="lr-grade" data-plan="' + esc(r.planId) + '" data-i="' + r.index + '" data-g="4">' + esc(lr("g4")) + "</button> " +
      '<button class="btn btn-ghost btn-sm" data-act="lr-grade" data-plan="' + esc(r.planId) + '" data-i="' + r.index + '" data-g="5">' + esc(lr("g5")) + "</button></td></tr>").join("")
    : '<tr><td colspan="4" class="muted small">' + esc(lr("revNone")) + "</td></tr>";
  return card(lr("revL"), lr("revSub"),
    '<div class="grid g4" style="gap:12px">' +
      '<div class="kpi"><div class="kpi-label">' + esc(lr("revDueL")) + '</div><div class="kpi-val num">' + esc(lrNum(stats.due, 0)) + "</div></div>" +
      '<div class="kpi"><div class="kpi-label">' + esc(lr("revSoonL")) + '</div><div class="kpi-val num">' + esc(lrNum(stats.soon, 0)) + "</div></div>" +
      '<div class="kpi"><div class="kpi-label">' + esc(lr("revMasteredL")) + '</div><div class="kpi-val num">' + esc(lrNum(stats.mastered, 0)) + "</div></div>" +
      '<div class="kpi"><div class="kpi-label">' + esc(lr("revScheduledL")) + '</div><div class="kpi-val num">' + esc(lrNum(stats.scheduled, 0)) + "</div></div></div>" +
    '<div class="table-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>' + esc(lr("topicsL")) + "</th><th>" + esc(lr("plansL")) +
    '</th><th>' + esc(lr("nextDueL")) + "</th><th></th></tr></thead><tbody>" + rows + "</tbody></table></div>");
}

function lrPlans(plans, today) {
  if (!plans.length) return '<div class="note" style="margin-top:14px">' + icon("info", 15) + "<span>" + esc(lr("emptyPlans")) + "</span></div>";
  return '<div class="grid g2" style="gap:12px;margin-top:14px">' + plans.map((p) => {
    const pr = LEARNX.planProgress(p), st = LEARNX.planStatus(p, today), left = LEARNX.daysLeft(p.targetDate, today);
    const list = LEARNX.topics(p);
    const chip = st === "overdue" ? '<span class="badge" style="color:var(--danger)">' + esc(lr("overdue")) + "</span>"
      : st === "done" ? '<span class="badge" style="color:var(--ok)">' + esc(lr("doneL")) + "</span>"
      : st === "active" ? '<span class="badge b-muted">' + esc(lr("activeL")) + "</span>"
      : '<span class="badge b-muted">' + esc(lr("nodateL")) + "</span>";
    const topics = list.length ? list.map((t, i) =>
      '<label class="row" style="gap:8px;align-items:center;padding:4px 0;cursor:pointer"><input type="checkbox" data-act="lr-topic" data-plan="' + esc(p.id) + '" data-i="' + i + '"' + (t.done ? " checked" : "") + ">" +
      '<span class="small' + (t.done ? ' muted" style="text-decoration:line-through' : '"') + ">" + esc(t.name) + "</span>" +
      (LEARNX.num(t.hours) ? '<span class="small muted">' + esc(lrNum(LEARNX.num(t.hours), 0) + " " + lr("hoursL")) + "</span>" : "") +
      (t.review && t.review.due ? '<span class="badge b-muted">' + esc(fmtDate(t.review.due)) + "</span>" : "") +
      '<button class="btn btn-ghost btn-sm" data-act="lr-seed" data-plan="' + esc(p.id) + '" data-i="' + i + '">' + esc(lr("revStart")) + "</button></label>").join("")
      : '<div class="small muted">' + esc(lr("s_planNoTopics")) + "</div>";
    return '<section class="card" style="padding:14px"><div class="row-between" style="gap:8px;align-items:flex-start"><div>' +
      '<div class="card-title">' + esc(p.title || "") + "</div>" +
      '<div class="card-sub"><bdi>' + esc(p.subject || "—") + "</bdi> · " + (left === null ? esc(lr("nodateL")) : "<bdi>" + esc(lr("daysLeft") + " " + lrNum(left, 0) + " " + lr("dayL")) + "</bdi>") + "</div></div>" +
      '<div class="t-actions">' + chip + rowActions("studyPlans", p.id) + "</div></div>" +
      '<div class="row-between" style="margin-top:8px"><span class="small muted">' + esc(lr("progressL")) + '</span><span class="small">' + esc(lrPct(pr.pct)) + "</span></div>" +
      lrBar(pr.pct, st === "overdue" ? "var(--danger)" : st === "done" ? "var(--ok)" : "var(--cyan)") +
      '<div style="margin-top:10px">' + topics + "</div></section>";
  }).join("") + "</div>";
}

function viewLearning() {
  const P = lrStore();
  const today = todayISO();
  const plans = P.studyPlans, notes = P.lnotes, resources = P.resources, skills = P.skills;
  const sum = LEARNX.summary(plans, skills, notes, resources, today);
  const k = LEARNX.knowledge(notes);
  const sugg = LEARNX.suggestions(plans, skills, notes, resources, today);

  const head = '<div class="page-head"><div><h1>' + esc(lr("title")) + '</h1><p class="sub">' + esc(lr("sub")) + "</p></div>" +
    '<div class="page-actions">' +
    '<button class="btn btn-ghost" data-act="new" data-schema="studyPlans">' + icon("plus", 15) + esc(lr("newPlan")) + "</button>" +
    '<button class="btn btn-ghost" data-act="new" data-schema="lnotes">' + icon("plus", 15) + esc(lr("newNote")) + "</button>" +
    '<button class="btn btn-ghost" data-act="new" data-schema="resources">' + icon("plus", 15) + esc(lr("newRes")) + "</button>" +
    '<button class="btn btn-primary" data-act="new" data-schema="skills">' + icon("plus", 15) + esc(lr("newSkill")) + "</button></div></div>";

  const tiles = '<div class="grid g3" style="gap:12px">' +
    '<div class="kpi"><div class="kpi-label">' + esc(lr("plansL")) + '</div><div class="kpi-val num">' + esc(lrNum(sum.plans, 0)) + '</div><div class="kpi-foot"><span>' + esc(sum.active + " " + lr("activeL")) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(lr("hoursLeftL")) + '</div><div class="kpi-val num">' + esc(lrNum(sum.hoursLeft, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(lr("notesL")) + '</div><div class="kpi-val num">' + esc(lrNum(sum.notes, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(lr("resourcesL")) + '</div><div class="kpi-val num">' + esc(lrNum(sum.resources, 0)) + '</div><div class="kpi-foot"><span>' + esc(lrNum(sum.resourcesDone, 0) + " " + lr("doneL")) + "</span></div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(lr("skillsL")) + '</div><div class="kpi-val num">' + esc(lrNum(sum.skills, 0)) + "</div></div>" +
    '<div class="kpi"><div class="kpi-label">' + esc(lr("atTargetL")) + '</div><div class="kpi-val num" style="color:var(--ok)">' + esc(lrNum(sum.atTarget, 0)) + "</div></div></div>";

  const skillRows = skills.length ? skills.map((s) => {
    const p = LEARNX.skillProgress(s);
    return "<tr><td>" + esc(s.name || "") + '</td><td style="text-align:end">' + esc(lrNum(p.level, 1)) + '</td><td style="text-align:end">' + esc(p.target ? lrNum(p.target, 1) : "—") +
      '</td><td style="text-align:end;width:140px"><span class="small">' + esc(lrPct(p.pct)) + "</span>" + lrBar(p.pct, p.pct !== null && p.pct >= 1 ? "var(--ok)" : "var(--cyan)") + "</td>" +
      '<td><button class="btn-quiet" data-act="del" data-schema="skills" data-id="' + esc(s.id) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button></td></tr>";
  }).join("") : '<tr><td colspan="5" class="muted small">' + esc(lr("emptySkills")) + "</td></tr>";
  const skillsCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(lr("skillsL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(lr("skillsL")) + '</th><th style="text-align:end">' + esc(lr("levelL")) +
    '</th><th style="text-align:end">' + esc(lr("levelTargetL")) + '</th><th style="text-align:end">' + esc(lr("progressL")) + "</th><th></th></tr></thead><tbody>" + skillRows + "</tbody></table></div></section>";

  const q = String(UI.lrQ || "").toLowerCase();
  const shown = q ? notes.filter((n) => ((n.title || "") + " " + (n.topic || "") + " " + (n.body || "") + " " + (n.tags || "")).toLowerCase().indexOf(q) > -1) : notes;
  const noteList = shown.length ? '<div class="grid g2" style="gap:12px;margin-top:10px">' + shown.slice(0, 24).map((n) =>
    '<section class="card" style="padding:12px"><div class="row-between" style="gap:8px;align-items:flex-start"><div><div class="card-title">' + esc(n.title || "") + "</div>" +
    '<div class="card-sub">' + esc((n.topic || "—") + " · " + (n.tags || "")) + "</div></div>" + rowActions("lnotes", n.id) + "</div>" +
    '<p class="small" style="margin:8px 0 0;color:var(--text-soft)">' + esc(String(n.body || "").slice(0, 180)) + "</p></section>").join("") + "</div>"
    : '<div class="note" style="margin-top:10px">' + icon("info", 15) + "<span>" + esc(lr("emptyNotes")) + "</span></div>";
  const notesCard = '<section class="card" style="padding:14px;margin-top:14px"><div class="row-between" style="gap:10px;flex-wrap:wrap;align-items:center">' +
    '<b style="font-size:13px">' + esc(lr("notesL")) + "</b>" +
    '<input class="input" id="lrQ" aria-label="' + esc(lr("searchPh")) + '" placeholder="' + esc(lr("searchPh")) + '" value="' + esc(UI.lrQ || "") + '" style="max-width:260px"></div>' + noteList +
    '<div class="small muted" style="margin-top:10px">' + esc(lr("topicsOfL")) + ": " + (k.topics.length ? esc(k.topics.map((x) => x.topic + " (" + x.count + ")").join(" · ")) : "—") +
    (k.untagged ? " · " + esc(lr("untaggedL") + ": " + k.untagged) : "") + "</div></section>";

  const resRows = resources.length ? resources.map((r) => {
    const plan = plans.find((p) => p.id === r.planId);
    return "<tr><td>" + esc(r.title || "") + "</td><td>" + esc(lr("t_" + (r.type || "book"))) + "</td><td>" + esc(plan ? plan.title : "—") + "</td>" +
      "<td>" + (r.url ? '<a class="small" href="' + esc(r.url) + '" target="_blank" rel="noopener">' + esc(lr("openL")) + "</a>" : "—") + "</td>" +
      '<td><label class="row" style="gap:6px;align-items:center"><input type="checkbox" data-act="lr-res" data-id="' + esc(r.id) + '" aria-label="' + esc(lr("doneL")) + '"' + (r.done ? " checked" : "") + '><span class="small">' + esc(lr("doneL")) + "</span></label></td>" +
      '<td><button class="btn-quiet" data-act="del" data-schema="resources" data-id="' + esc(r.id) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button></td></tr>";
  }).join("") : '<tr><td colspan="6" class="muted small">' + esc(lr("emptyRes")) + "</td></tr>";
  const resCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(lr("resourcesL")) + "</b>" +
    '<div class="table-wrap" style="margin-top:10px"><table class="tbl"><thead><tr><th>' + esc(lr("resourcesL")) + "</th><th>" + esc(lr("typeL")) + "</th><th>" + esc(lr("plansL")) +
    "</th><th>" + esc(lr("urlL")) + "</th><th>" + esc(lr("doneL")) + "</th><th></th></tr></thead><tbody>" + resRows + "</tbody></table></div></section>";

  const suggHTML = sugg.length ? sugg.map((s) =>
    '<div class="row" style="gap:8px;align-items:flex-start;padding:6px 0"><span style="color:var(--warn);margin-top:2px">' + icon("zap", 14) + '</span><span class="small">' +
    esc(lr("s_" + s.code)) + " <b><bdi>" + esc(lrNum(s.value, 0)) + "</bdi></b></span></div>").join("")
    : '<div class="small muted">' + esc(lr("noSugg")) + "</div>";
  const suggCard = '<section class="card" style="padding:14px;margin-top:14px"><b style="font-size:13px">' + esc(lr("suggL")) + "</b>" + suggHTML + "</section>";

  const ceiling = '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(lr("ceiling")) + "</span></div>";
  return head + tiles + lrReviewCard(plans, today) + lrPlans(plans, today) + skillsCard + notesCard + resCard + suggCard + ceiling;
}

document.addEventListener("click", function (e) {
  const grade = e.target && e.target.closest ? e.target.closest("[data-act='lr-grade']") : null;
  if (grade) {
    const P = lrStore();
    const plan = (P.studyPlans || []).find((p) => p.id === grade.dataset.plan);
    if (!plan) return;
    const list = LEARNX.topics(plan).slice();
    const i = Number(grade.dataset.i);
    if (!list[i]) return;
    list[i] = Object.assign({}, list[i], { review: LEARNX.review(list[i].review, Number(grade.dataset.g), todayISO()) });
    plan.topics = list;
    DB.flushPersonal();
    toast(lr("revDone") + " · " + lr("nextDueL") + " " + fmtDate(list[i].review.due), "ok");
    renderPage();
    return;
  }
  const seed = e.target && e.target.closest ? e.target.closest("[data-act='lr-seed']") : null;
  if (seed) {
    const P = lrStore();
    const plan = (P.studyPlans || []).find((p) => p.id === seed.dataset.plan);
    if (!plan) return;
    const list = LEARNX.topics(plan).slice();
    const i = Number(seed.dataset.i);
    if (!list[i]) return;
    list[i] = Object.assign({}, list[i], { review: Object.assign({ ease: 2.5, interval: 0, reps: 0 }, list[i].review || {}, { due: todayISO() }) });
    plan.topics = list;
    DB.flushPersonal();
    renderPage();
  }
});

document.addEventListener("input", function (e) {
  const el = e.target;
  if (!el || el.id !== "lrQ") return;
  UI.lrQ = el.value;
  renderPage("lrQ");
});
document.addEventListener("change", function (e) {
  const topic = e.target && e.target.closest ? e.target.closest("[data-act='lr-topic']") : null;
  if (topic) {
    const P = lrStore();
    const plan = P.studyPlans.find((p) => p.id === topic.dataset.plan);
    if (!plan) return;
    const list = LEARNX.topics(plan).slice();
    const i = Number(topic.dataset.i);
    if (!list[i]) return;
    list[i] = Object.assign({}, list[i], { done: !!topic.checked });
    plan.topics = list;
    DB.flushPersonal();
    toast(lr("topicSaved"), "ok");
    renderPage();
    return;
  }
  const res = e.target && e.target.closest ? e.target.closest("[data-act='lr-res']") : null;
  if (!res) return;
  const P = lrStore();
  const r = P.resources.find((x) => x.id === res.dataset.id);
  if (!r) return;
  r.done = !!res.checked;
  DB.flushPersonal();
  toast(lr("resSaved"), "ok");
  renderPage();
});
