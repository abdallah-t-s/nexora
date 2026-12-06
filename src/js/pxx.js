/* ==========================================================================
   NEXORA personal assistant core (module 8.8). Reads the personal space only:
   no company record is touched here, which is the privacy rule the specification
   sets, not a preference.

     dayPlan()      today split into three blocks, the day's habits, and what is late
     prioritize()   open tasks scored by rules the screen prints beside each one
     plan()         the next few days with the work spread over them
     commitments()  what was promised and is not done
     goals()        progress against the deadline, and the pace still needed
     tips()         time-management suggestions, each tied to the number behind it

   Rules, not a language model: every line can be argued with, because the rule
   that produced it is on screen.
   ========================================================================== */
const PXAI = (function () {
  "use strict";
  function Lx(ar, en) { return (typeof L === "function") ? L(ar, en) : en; }
  function key(iso) { return String(iso || "").slice(0, 10); }
  function daysBetween(a, b) { return Math.round((Date.parse(key(b)) - Date.parse(key(a))) / 86400000); }
  function shiftDay(iso, n) { const d = new Date(key(iso) + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function open(tasks) { return (tasks || []).filter((t) => t && !t.done); }

  /* One score, built from four rules, each named so the reader can disagree with it. */
  function score(t, nowISO) {
    const today = key(nowISO), why = [];
    let n = 0;
    const left = t.due ? daysBetween(today, t.due) : null;
    if (left !== null && left < 0) { n += 40 + Math.min(20, -left * 2); why.push(Lx("فات ميعادها " + (-left) + " يوم", (-left) + " days late")); }
    else if (left === 0) { n += 30; why.push(Lx("مستحقة النهاردة", "due today")); }
    else if (left !== null && left <= 2) { n += 20; why.push(Lx("فاضل " + left + " يوم", left + " day(s) left")); }
    else if (left !== null && left <= 7) { n += 10; why.push(Lx("خلال الأسبوع", "due this week")); }
    if (left === null) { n += 5; why.push(Lx("من غير تاريخ", "no date")); }
    if (t.priority === "high") { n += 15; why.push(Lx("أولوية عالية", "high priority")); }
    else if (t.priority === "med") { n += 5; }
    if (t.goalId) { n += 10; why.push(Lx("مرتبطة بهدف", "linked to a goal")); }
    return { n: n, why: why };
  }
  function prioritize(personal, nowISO) {
    return open(personal && personal.tasks)
      .map((t) => { const s = score(t, nowISO); return { id: t.id, title: t.title, due: t.due || "", score: s.n, why: s.why }; })
      .sort((a, b) => b.score - a.score);
  }
  function habitsDue(personal, nowISO) {
    const today = key(nowISO);
    return ((personal && personal.habits) || []).filter((h) => (h.logs || []).indexOf(today) === -1)
      .map((h) => ({ id: h.id, name: h.name || h.nameEn || "", streak: streak(h, nowISO) }));
  }
  function streak(h, nowISO) {
    const logs = (h && h.logs) || [];
    let n = 0, d = key(nowISO);
    if (logs.indexOf(d) === -1) d = shiftDay(d, -1);
    while (logs.indexOf(d) > -1) { n++; d = shiftDay(d, -1); }
    return n;
  }
  function dayPlan(personal, nowISO) {
    const list = prioritize(personal, nowISO);
    return {
      date: key(nowISO),
      blocks: [
        { when: Lx("الصبح", "Morning"), items: list.slice(0, 3) },
        { when: Lx("بعد الضهر", "Afternoon"), items: list.slice(3, 6) },
        { when: Lx("بالليل", "Evening"), items: list.slice(6, 9) }
      ],
      habits: habitsDue(personal, nowISO),
      open: list.length,
      late: list.filter((x) => x.why.some((w) => /فات|late/.test(w))).length
    };
  }
  /* The next days, three items a day, in priority order. */
  function plan(personal, days, nowISO) {
    const list = prioritize(personal, nowISO);
    const out = [];
    const n = Math.max(1, Math.min(14, Number(days) || 3));
    for (let i = 0; i < n; i++) out.push({ date: shiftDay(nowISO, i), items: list.slice(i * 3, i * 3 + 3) });
    return out;
  }
  function commitments(personal, nowISO) {
    const today = key(nowISO);
    const openTasks = open(personal && personal.tasks);
    const late = openTasks.filter((t) => t.due && daysBetween(today, t.due) < 0);
    const dueToday = openTasks.filter((t) => t.due && daysBetween(today, t.due) === 0);
    const noDate = openTasks.filter((t) => !t.due);
    const brokenHabits = ((personal && personal.habits) || []).filter((h) => (h.logs || []).indexOf(today) === -1 && (h.logs || []).indexOf(shiftDay(today, -1)) === -1)
      .map((h) => h.name || h.nameEn || "");
    return {
      late: late.map((t) => ({ id: t.id, title: t.title, due: t.due })),
      today: dueToday.map((t) => ({ id: t.id, title: t.title })),
      noDate: noDate.length,
      brokenHabits: brokenHabits
    };
  }
  function goals(personal, nowISO) {
    const today = key(nowISO);
    return ((personal && personal.goals) || []).map((g) => {
      const target = Number(g.target) || 0, current = Number(g.current) || 0;
      const pct = target ? Math.min(100, Math.round((current / target) * 100)) : 0;
      const left = Math.max(0, target - current);
      const daysLeft = g.deadline ? daysBetween(today, g.deadline) : null;
      const weeksLeft = daysLeft === null ? null : Math.max(1, Math.ceil(daysLeft / 7));
      const perWeek = weeksLeft ? Math.round((left / weeksLeft) * 10) / 10 : null;
      const atRisk = daysLeft !== null && daysLeft <= 0 ? left > 0 : (daysLeft !== null && perWeek !== null && perWeek > 0 && daysLeft < 45 && pct < 50);
      return { id: g.id, title: g.title, pct: pct, left: left, unit: g.unit || "", daysLeft: daysLeft, perWeek: perWeek, atRisk: !!atRisk };
    });
  }
  /* Suggestions, each with the number it came from. */
  function tips(personal, nowISO) {
    const out = [];
    const c = commitments(personal, nowISO);
    const gs = goals(personal, nowISO);
    const list = prioritize(personal, nowISO);
    if (c.late.length) out.push({ ar: "ابدأ بالمتأخر: " + c.late.length + " التزام فات ميعاده، وأقدمهم أول.", en: "Start with what is late: " + c.late.length + " commitment(s) past due, oldest first.", why: "due date before today" });
    if (c.noDate > 3) out.push({ ar: c.noDate + " مهمة من غير تاريخ. أي واحدة من غير تاريخ مش هتتخطط لوحدها.", en: c.noDate + " tasks have no date. A task with no date never plans itself.", why: "count of tasks without a due date" });
    const risky = gs.filter((g) => g.atRisk);
    if (risky.length) out.push({ ar: "هدف \"" + risky[0].title + "\" محتاج " + risky[0].perWeek + " " + risky[0].unit + " في الأسبوع عشان يخلص في ميعاده.", en: "The goal \"" + risky[0].title + "\" needs " + risky[0].perWeek + " " + risky[0].unit + " a week to land on time.", why: "remaining over weeks left" });
    if (c.brokenHabits.length) out.push({ ar: "عادة \"" + c.brokenHabits[0] + "\" واقفة من يومين. أصغر خطوة النهاردة أحسن من خطة كبيرة بكرة.", en: "The habit \"" + c.brokenHabits[0] + "\" has been missed two days. A small step today beats a big plan tomorrow.", why: "no log today or yesterday" });
    const heavy = list.filter((x) => x.due === key(nowISO)).length;
    if (heavy >= 4) out.push({ ar: heavy + " مهام مستحقة النهاردة. انقل اتنين منهم لبكرة بدل ما تخلص نصهم.", en: heavy + " tasks are due today. Move two to tomorrow instead of half-finishing them.", why: "tasks due today" });
    if (!out.length) out.push({ ar: "الخطة متوازنة: مفيش متأخرات ولا عادة واقفة.", en: "The plan is balanced: nothing late and no habit dropped.", why: "no rule fired" });
    return out;
  }
  /* One line in, a personal task out: the title with the date words taken out, and the
     date it named. Nothing is written here; the screen shows it first. */
  function readTask(text, nowISO) {
    const raw = String(text || "").trim();
    if (!raw) return { ok: false };
    const m = raw.match(/\d{4}-\d{2}-\d{2}|\b\d{1,2}[\/]\d{1,2}(?:[\/]\d{2,4})?\b/);
    let due = m ? m[0] : "";
    if (due && due.indexOf("-") === -1) {
      const p = due.split("/");
      const y = p[2] ? (p[2].length === 2 ? "20" + p[2] : p[2]) : String(new Date(key(nowISO)).getUTCFullYear());
      due = y + "-" + ("0" + p[1]).slice(-2) + "-" + ("0" + p[0]).slice(-2);
    }
    /* Arabic does not answer to \b in a JS regex, so both spellings are listed */
    if (!due && /بكرة|بكره|غدا|غدًا|tomorrow/i.test(raw)) due = shiftDay(nowISO, 1);
    if (!due && /النهاردة|النهارده|اليوم|today/i.test(raw)) due = key(nowISO);
    const title = raw
      .replace(/^(اعمل|ضيف|أضف|سجل|add|create)\s*/i, "")
      .replace(/^(a|an|the)\s+/i, "")
      .replace(/^(مهمة|مهمه|task)\s*/i, "")
      .replace(m ? m[0] : "", "")
      .replace(/(بكرة|بكره|غدا|غدًا|النهاردة|النهارده|اليوم|tomorrow|today)/gi, "")
      .replace(/\s+/g, " ").replace(/^[\s:،,-]+|[\s:،,-]+$/g, "");
    return title ? { ok: true, title: title, due: due } : { ok: false };
  }
  return { score: score, prioritize: prioritize, readTask: readTask, dayPlan: dayPlan, plan: plan, commitments: commitments, goals: goals, tips: tips, streak: streak, shiftDay: shiftDay };
})();
if (typeof module !== "undefined" && module.exports) module.exports = { PXAI };
