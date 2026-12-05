/* ---- pcalx.js ---- */
/* ==========================================================================
   NEXORA personal calendar logic (module 8.5). Pure functions, no page access,
   so the node suite can test every rule directly. Events live in
   DB.personal.events, which keeps them out of the business store and inside the
   backup. Times are plain "HH:MM" strings on a "YYYY-MM-DD" date: no timezone
   maths, because everything here is one person's local wall clock.
   ========================================================================== */
var PCAL = (function () {
  function pad(n) { return String(n).padStart(2, "0"); }
  function isoOf(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }

  /* A date is real only if the parts survive a round trip through Date, so
     2026-02-31 is refused instead of sliding into March. */
  function parseISO(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return null;
    const y = +m[1], mo = +m[2], d = +m[3];
    const dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }
  function isDate(s) { return !!parseISO(s); }

  function toMin(hhmm) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ""));
    if (!m) return -1;
    const h = +m[1], mi = +m[2];
    if (h > 23 || mi > 59) return -1;
    return h * 60 + mi;
  }
  function hhmm(min) { return pad(Math.floor(min / 60)) + ":" + pad(min % 60); }
  function duration(ev) {
    const a = toMin(ev && ev.start), b = toMin(ev && ev.end);
    return a < 0 || b < 0 || b <= a ? 0 : b - a;
  }
  function list(store) { return Array.isArray(store) ? store : []; }
  function byStart(a, b) {
    return (toMin(a.start) - toMin(b.start)) || String(a.title || "").localeCompare(String(b.title || ""));
  }

  function validate(ev, others, id) {
    const title = String((ev && ev.title) || "").trim();
    if (!title) return { ok: false, reason: "title" };
    if (title.length > 80) return { ok: false, reason: "long" };
    if (!isDate(ev.date)) return { ok: false, reason: "date" };
    const a = toMin(ev.start), b = toMin(ev.end);
    if (a < 0 || b < 0) return { ok: false, reason: "time" };
    if (b <= a) return { ok: false, reason: "order" };
    return { ok: true, conflicts: conflicts(ev, others, id) };
  }

  /* Two events clash when they share a date and their minute ranges overlap.
     Touching ranges (one ends at 10:00, the next starts at 10:00) do not. */
  function conflicts(ev, others, id) {
    const a = toMin(ev && ev.start), b = toMin(ev && ev.end);
    if (a < 0 || b < 0) return [];
    return list(others).filter(function (o) {
      if (!o || o.id === id || o.date !== ev.date) return false;
      const oa = toMin(o.start), ob = toMin(o.end);
      if (oa < 0 || ob < 0) return false;
      return a < ob && oa < b;
    }).map(function (o) { return o.id; });
  }

  function shape(ev) {
    return {
      title: String(ev.title || "").trim(),
      date: ev.date,
      start: hhmm(toMin(ev.start)),
      end: hhmm(toMin(ev.end)),
      place: String(ev.place || "").trim(),
      notes: String(ev.notes || "").trim()
    };
  }

  function add(store, ev) {
    if (!Array.isArray(store)) return { ok: false, reason: "store" };
    const v = validate(ev, store, "");
    if (!v.ok) return v;
    const rec = shape(ev);
    rec.id = "pev-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    store.push(rec);
    return { ok: true, event: rec, conflicts: v.conflicts };
  }

  function update(store, id, patch) {
    const i = list(store).findIndex(function (x) { return x.id === id; });
    if (i < 0) return { ok: false, reason: "missing" };
    const merged = Object.assign({}, store[i], patch);
    const v = validate(merged, store, id);
    if (!v.ok) return v;
    store[i] = Object.assign({ id: id }, shape(merged));
    return { ok: true, event: store[i], conflicts: v.conflicts };
  }

  function remove(store, id) {
    const i = list(store).findIndex(function (x) { return x.id === id; });
    if (i < 0) return { ok: false, reason: "missing" };
    store.splice(i, 1);
    return { ok: true };
  }

  function move(store, id, days) {
    const ev = list(store).find(function (x) { return x.id === id; });
    if (!ev) return { ok: false, reason: "missing" };
    const d = parseISO(ev.date);
    if (!d) return { ok: false, reason: "date" };
    d.setDate(d.getDate() + (days || 0));
    return update(store, id, { date: isoOf(d) });
  }

  function day(store, date) {
    return list(store).filter(function (e) { return e && e.date === date; }).sort(byStart);
  }

  function range(store, from, to) {
    return list(store).filter(function (e) { return e && e.date >= from && e.date <= to; }).sort(function (a, b) {
      return a.date.localeCompare(b.date) || byStart(a, b);
    });
  }

  /* A month grid that starts on Saturday, the first day of the week in Egypt.
     Cells outside the month are kept so the grid stays rectangular. */
  function monthGrid(year, month, startDow) {
    const dow = startDow === undefined ? 6 : startDow;
    const first = new Date(year, month - 1, 1);
    const offset = (first.getDay() - dow + 7) % 7;
    const start = new Date(year, month - 1, 1 - offset);
    const cells = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      cells.push({ date: isoOf(d), inMonth: d.getMonth() === month - 1, day: d.getDate() });
    }
    const lastWeek = cells.slice(35);
    return lastWeek.every(function (c) { return !c.inMonth; }) ? cells.slice(0, 35) : cells;
  }

  function weekLoad(store, dateISO) {
    const d = parseISO(dateISO);
    if (!d) return [];
    const off = (d.getDay() - 6 + 7) % 7;
    const start = new Date(d);
    start.setDate(d.getDate() - off);
    const out = [];
    for (let i = 0; i < 7; i++) {
      const x = new Date(start);
      x.setDate(start.getDate() + i);
      const iso = isoOf(x);
      const evs = day(store, iso);
      out.push({ date: iso, count: evs.length, minutes: evs.reduce(function (s, e) { return s + duration(e); }, 0) });
    }
    return out;
  }

  function busiest(store, dateISO) {
    const w = weekLoad(store, dateISO);
    let best = null;
    w.forEach(function (d) { if (!best || d.minutes > best.minutes) best = d; });
    return best && best.minutes > 0 ? best : null;
  }

  /* Events still ahead of `nowISO` ("YYYY-MM-DDTHH:MM"), inside the next
     `days` days, soonest first. Used for the in-app reminder list: nothing here
     can fire while the app is closed. */
  function upcoming(store, nowISO, days) {
    const now = String(nowISO || "");
    const today = now.slice(0, 10);
    const d = parseISO(today);
    if (!d) return [];
    const end = new Date(d);
    end.setDate(d.getDate() + (days || 7));
    const endISO = isoOf(end);
    return list(store).filter(function (e) {
      if (!e || !isDate(e.date)) return false;
      if (e.date < today || e.date > endISO) return false;
      if (e.date === today) return toMin(e.start) >= toMin(now.slice(11, 16) || "00:00");
      return true;
    }).sort(function (a, b) { return a.date.localeCompare(b.date) || byStart(a, b); });
  }

  function stats(store, dateISO) {
    const month = String(dateISO || "").slice(0, 7);
    const evs = list(store).filter(function (e) { return e && String(e.date || "").slice(0, 7) === month; });
    const minutes = evs.reduce(function (s, e) { return s + duration(e); }, 0);
    let clashes = 0;
    evs.forEach(function (e) { if (conflicts(e, evs, e.id).length) clashes++; });
    return { count: evs.length, minutes: minutes, hours: Math.round(minutes / 6) / 10, clashy: clashes };
  }

  /* Personal tasks carry a due date but no time. They are shown in the day
     agenda as read-only rows so the calendar tells the whole story of a day. */
  function tasksOn(tasks, date) {
    return list(tasks).filter(function (t) { return t && t.due === date; });
  }

  return {
    isoOf: isoOf, parseISO: parseISO, isDate: isDate, toMin: toMin, hhmm: hhmm, duration: duration,
    validate: validate, conflicts: conflicts, add: add, update: update, remove: remove, move: move,
    day: day, range: range, monthGrid: monthGrid, weekLoad: weekLoad, busiest: busiest,
    upcoming: upcoming, stats: stats, tasksOn: tasksOn
  };
})();

if (typeof module !== "undefined") module.exports = PCAL;

/* ---- app14.js ---- */
/* ==========================================================================
   NEXORA personal calendar screen (module 8.5), own bundle assets/app.pcal.js.
   Logic lives in pcalx.js; this file draws it and wires the buttons. Events are
   kept in DB.personal.events, so they stay out of the business store, travel in
   the backup, and never appear in a company report. All copy for this screen
   sits in PCAL_T below, in both languages.
   ========================================================================== */
var PCAL_T = {
  title: ["التقويم الشخصي", "Personal calendar"],
  sub: ["مواعيدك الشخصية بتوقيت البداية والنهاية، والأيام اللي فيها تعارض بتظهر قبل ما تحفظ.",
        "Your own appointments with start and end times. Days with a clash are marked before you save."],
  newEvent: ["موعد جديد", "New event"],
  monthEvents: ["مواعيد الشهر", "Events this month"],
  monthView: ["عرض الشهر", "Month view"],
  booked: ["ساعات محجوزة", "Hours booked"],
  clashes: ["تعارضات", "Clashes"],
  next: ["أقرب موعد", "Next event"],
  none: ["مفيش", "None"],
  prev: ["الشهر السابق", "Previous month"],
  nextM: ["الشهر التالي", "Next month"],
  today: ["النهاردة", "Today"],
  agenda: ["مواعيد اليوم", "Day agenda"],
  pickDay: ["اختار يوم من الشهر فوق.", "Pick a day from the month above."],
  noEvents: ["اليوم ده فاضي.", "Nothing on this day."],
  tasksDue: ["مهام مستحقة", "Tasks due"],
  place: ["المكان", "Place"],
  notes: ["ملاحظات", "Notes"],
  edit: ["تعديل", "Edit"],
  del: ["حذف", "Delete"],
  save: ["حفظ", "Save"],
  cancel: ["إلغاء", "Cancel"],
  later: ["لليوم اللي بعده", "Move a day later"],
  earlier: ["لليوم اللي قبله", "Move a day earlier"],
  fTitle: ["اسم الموعد", "Event name"],
  fDate: ["التاريخ", "Date"],
  fStart: ["من", "From"],
  fEnd: ["إلى", "To"],
  saved: ["اتحفظ", "Saved"],
  deleted: ["اتشال", "Deleted"],
  moved: ["اتأجّل يوم", "Moved a day"],
  rTitle: ["اكتب اسم الموعد.", "Give the event a name."],
  rLong: ["الاسم طويل (٨٠ حرف بحد أقصى).", "That name is too long (80 characters at most)."],
  rDate: ["التاريخ مش صحيح.", "That date is not valid."],
  rTime: ["الوقت مش صحيح.", "That time is not valid."],
  rOrder: ["النهاية لازم تكون بعد البداية.", "The end has to come after the start."],
  rMissing: ["الموعد مش موجود.", "That event is not there."],
  rStore: ["التخزين مش متاح.", "Storage is not available."],
  rSave: ["مساحة المتصفح اتملّت — نزّل نسخة احتياطية وبعدين امسح حاجة.", "Browser storage is full. Download a backup, then free something up."],
  clashWarn: ["فيه تعارض مع: ", "Clashes with: "],
  ceiling: ["كل حاجة هنا شغالة على الجهاز ده وبتتخزن في مساحة الحياة الشخصية، وبتدخل في النسخة الاحتياطية. تنبيه بيفتح لوحده والتطبيق مقفول محتاج سيرفر، فمفيش تنبيهات بره التطبيق.",
            "Everything here runs on this device, lives in the personal store, and travels in the backup. A reminder that fires while the app is closed needs a server, so nothing here notifies you outside the app."],
  wd: ["السبت", "Sat"], wd2: ["الحد", "Sun"], wd3: ["الاتنين", "Mon"], wd4: ["التلات", "Tue"],
  wd5: ["الأربع", "Wed"], wd6: ["الخميس", "Thu"], wd7: ["الجمعة", "Fri"],
  personalTask: ["مهمة شخصية", "Personal task"]
};
/* Which month and day the screen is looking at, and whether the form is open. */
var PCAL_UI = { month: "", day: "", form: false, edit: "" };
function pc(key) { const v = PCAL_T[key]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : key; }
function pcReason(r) {
  const m = { title: "rTitle", long: "rLong", date: "rDate", time: "rTime", order: "rOrder", missing: "rMissing", store: "rStore" };
  return m[r] ? pc(m[r]) : String(r || "");
}
function pcalMonthNow() { const d = new Date(); return PCAL.isoOf(d).slice(0, 7); }
function pcalTodayISO() { return PCAL.isoOf(new Date()); }
function pcalNowISO() {
  const d = new Date(), p = (n) => String(n).padStart(2, "0");
  return PCAL.isoOf(d) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
}
function pcalEvents() {
  if (!DB.personal) DB.personal = {};
  if (!Array.isArray(DB.personal.events)) DB.personal.events = [];
  return DB.personal.events;
}
function pcalPersist(okMsg) {
  DB.flushPersonal();
  setTimeout(function () {
    if (DB.saveFailed) toast(pc("rSave"), "err");
    else if (okMsg) toast(okMsg);
  }, 40);
  renderPage();
}
function pcalMonthLabel(ym) {
  const y = +ym.slice(0, 4), m = +ym.slice(5, 7);
  try { return new Date(y, m - 1, 1).toLocaleDateString(APP.lang === "ar" ? "ar-EG" : "en-GB", { month: "long", year: "numeric" }); }
  catch (e) { return ym; }
}
function pcalFmtTime(hhmm) {
  const min = PCAL.toMin(hhmm);
  return min < 0 ? hhmm : PCAL.hhmm(min);
}
function pcalDayLabel(iso) {
  const d = PCAL.parseISO(iso);
  if (!d) return iso;
  try { return d.toLocaleDateString(APP.lang === "ar" ? "ar-EG" : "en-GB", { weekday: "long", day: "numeric", month: "long" }); }
  catch (e) { return iso; }
}
function pcalDur(min) {
  const h = Math.floor(min / 60), m = min % 60;
  if (APP.lang === "ar") return (h ? h + " س" : "") + (m ? " " + m + " د" : "") || "٠";
  return (h ? h + "h" : "") + (m ? " " + m + "m" : "") || "0";
}

function viewPcal() {
  const evs = pcalEvents();
  const today = pcalTodayISO();
  if (!PCAL_UI.month) PCAL_UI.month = pcalMonthNow();
  const ym = PCAL_UI.month;
  if (!PCAL_UI.day || PCAL_UI.day.slice(0, 7) !== ym) PCAL_UI.day = today.slice(0, 7) === ym ? today : ym + "-01";
  const st = PCAL.stats(evs, ym + "-01");
  const soon = PCAL.upcoming(evs, pcalNowISO(), 30)[0];
  const busy = PCAL.busiest(evs, PCAL_UI.day);
  const head = '<div class="page-head"><div><h1>' + esc(pc("title")) + '</h1><p class="sub">' + esc(pc("sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="pcal-new">' + icon("plus", 16) + esc(pc("newEvent")) + "</button></div></div>";

  const kpis = '<div class="grid g4">' +
    kpi(pc("monthEvents"), String(st.count), pc("booked") + ": " + pcalDur(st.minutes)) +
    kpi(pc("booked"), String(st.hours), busy ? pcalMonthLabel(ym).split(" ")[0] + " · " + (APP.lang === "ar" ? "أكتر يوم مشغول: " : "Busiest: ") + busy.date : pc("none")) +
    kpi(pc("clashes"), String(st.clashy), st.clashy ? (APP.lang === "ar" ? "بيبان على الشهر" : "marked on the month") : (APP.lang === "ar" ? "مفيش تعارض" : "None")) +
    kpi(pc("next"), soon ? pcalFmtTime(soon.start) : pc("none"), soon ? esc(soon.title) + " · " + esc(pcalDayLabel(soon.date)) : (APP.lang === "ar" ? "مفيش مواعيد جاية" : "Nothing ahead")) +
    "</div>";

  const cells = PCAL.monthGrid(+ym.slice(0, 4), +ym.slice(5, 7), 6);
  const byDate = {};
  PCAL.range(evs, cells[0].date, cells[cells.length - 1].date).forEach(function (e) { (byDate[e.date] = byDate[e.date] || []).push(e); });
  const weekdays = [pc("wd"), pc("wd2"), pc("wd3"), pc("wd4"), pc("wd5"), pc("wd6"), pc("wd7")];
  const wdRow = weekdays.map(function (w) { return '<div class="small muted" style="text-align:center;padding:4px 0">' + esc(w) + "</div>"; }).join("");
  const grid = cells.map(function (c) {
    const list = byDate[c.date] || [];
    const clash = list.some(function (e) { return PCAL.conflicts(e, list, e.id).length; });
    const sel = c.date === PCAL_UI.day;
    const isToday = c.date === today;
    const style = "border:1px solid var(--line);border-radius:10px;padding:6px 4px;min-height:56px;text-align:center;cursor:pointer;background:" +
      (sel ? "rgba(47,111,237,.20)" : c.inMonth ? "transparent" : "rgba(127,127,127,.10)") + ";opacity:" + (c.inMonth ? "1" : ".45") +
      ";" + (isToday ? "box-shadow:inset 0 0 0 2px var(--brand,#2f6fed);" : "");
    return '<button type="button" data-act="pcal-day" data-date="' + esc(c.date) + '" aria-pressed="' + (sel ? "true" : "false") +
      '" aria-label="' + esc(c.date + (list.length ? " · " + list.length : "")) + '" style="' + style + '">' +
      '<span style="font-weight:600">' + c.day + "</span>" +
      (list.length ? '<span class="badge b-muted" style="display:block;margin-top:4px;font-size:10px">' + list.length + (clash ? " ⚠" : "") + "</span>" : "") +
      "</button>";
  }).join("");
  const nav = '<div class="row-between" style="gap:8px;margin-bottom:10px"><div class="row" style="gap:6px">' +
    '<button class="btn btn-ghost btn-sm" data-act="pcal-prev" aria-label="' + esc(pc("prev")) + '">‹</button>' +
    '<button class="btn btn-ghost btn-sm" data-act="pcal-today">' + esc(pc("today")) + "</button>" +
    '<button class="btn btn-ghost btn-sm" data-act="pcal-next" aria-label="' + esc(pc("nextM")) + '">›</button></div>' +
    '<b style="font-size:15px">' + esc(pcalMonthLabel(ym)) + "</b></div>";
  const monthCard = card(pc("monthView"), "", nav +
    '<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:6px">' + wdRow + grid + "</div>");

  const dayEvents = PCAL.day(evs, PCAL_UI.day);
  const dayTasks = PCAL.tasksOn(DB.personal && DB.personal.tasks, PCAL_UI.day);
  const rows = dayEvents.map(function (e) {
    const clash = PCAL.conflicts(e, dayEvents, e.id);
    const names = clash.map(function (id) { const o = dayEvents.find(function (x) { return x.id === id; }); return o ? o.title : id; }).join(", ");
    return '<div class="row-between" style="gap:10px;border-bottom:1px solid var(--line);padding:8px 0;align-items:flex-start">' +
      '<div><b dir="ltr" style="unicode-bidi:isolate">' + esc(pcalFmtTime(e.start)) + " – " + esc(pcalFmtTime(e.end)) + "</b> · " + esc(e.title) +
      '<div class="small muted">' + esc(pcalDur(PCAL.duration(e))) + (e.place ? " · " + esc(e.place) : "") + (e.notes ? " · " + esc(e.notes) : "") + "</div>" +
      (names ? '<div class="small" style="color:var(--danger,#c0392b)">' + esc(pc("clashWarn") + names) + "</div>" : "") +
      "</div><div class=\"t-actions row\" style=\"gap:4px\">" +
      '<button class="btn btn-ghost btn-sm" data-act="pcal-earlier" data-id="' + esc(e.id) + '" aria-label="' + esc(pc("earlier")) + '" dir="ltr" style="unicode-bidi:isolate">−1</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="pcal-later" data-id="' + esc(e.id) + '" aria-label="' + esc(pc("later")) + '" dir="ltr" style="unicode-bidi:isolate">+1</button>' +
      '<button class="btn btn-ghost btn-sm" data-act="pcal-edit" data-id="' + esc(e.id) + '">' + esc(pc("edit")) + "</button>" +
      '<button class="btn btn-danger btn-sm" data-act="pcal-del" data-id="' + esc(e.id) + '">' + esc(pc("del")) + "</button>" +
      "</div></div>";
  }).join("");
  const taskRows = dayTasks.map(function (t) {
    return '<div class="row-between" style="gap:10px;border-bottom:1px solid var(--line);padding:8px 0"><div><b>' + esc(t.title) + "</b>" +
      '<div class="small muted">' + esc(pc("personalTask")) + (t.done ? " · ✓" : "") + "</div></div>" +
      '<a class="btn btn-ghost btn-sm" href="#/personal/tasks">' + esc(pc("edit")) + "</a></div>";
  }).join("");
  const agendaBody = (rows || taskRows) ? (rows + (taskRows ? '<div class="small muted" style="margin-top:10px">' + esc(pc("tasksDue")) + "</div>" + taskRows : "")) : '<p class="muted small">' + esc(pc("noEvents")) + "</p>";
  const agenda = card(pc("agenda") + " · " + pcalDayLabel(PCAL_UI.day), "", agendaBody);

  let form = "";
  if (PCAL_UI.form) {
    const e = PCAL_UI.edit ? (evs.find(function (x) { return x.id === PCAL_UI.edit; }) || {}) : {};
    const d = e.date || PCAL_UI.day;
    form = card(PCAL_UI.edit ? pc("edit") : pc("newEvent"), "",
      '<div class="row" style="gap:8px;flex-wrap:wrap">' +
      '<input class="input" id="pcal_title" maxlength="80" style="max-width:220px" placeholder="' + esc(pc("fTitle")) + '" aria-label="' + esc(pc("fTitle")) + '" value="' + esc(e.title || "") + '">' +
      '<input class="input" id="pcal_date" type="date" aria-label="' + esc(pc("fDate")) + '" value="' + esc(d) + '">' +
      '<input class="input" id="pcal_start" type="time" aria-label="' + esc(pc("fStart")) + '" value="' + esc(e.start || "09:00") + '">' +
      '<input class="input" id="pcal_end" type="time" aria-label="' + esc(pc("fEnd")) + '" value="' + esc(e.end || "10:00") + '">' +
      '<input class="input" id="pcal_place" style="max-width:180px" placeholder="' + esc(pc("place")) + '" aria-label="' + esc(pc("place")) + '" value="' + esc(e.place || "") + '">' +
      '<input class="input" id="pcal_notes" style="max-width:220px" placeholder="' + esc(pc("notes")) + '" aria-label="' + esc(pc("notes")) + '" value="' + esc(e.notes || "") + '">' +
      '<button class="btn btn-primary" data-act="pcal-save" data-id="' + esc(PCAL_UI.edit || "") + '">' + esc(pc("save")) + "</button>" +
      '<button class="btn btn-ghost" data-act="pcal-cancel">' + esc(pc("cancel")) + "</button></div>");
  }

  return head + kpis + '<div style="margin-top:16px">' + monthCard + "</div>" +
    (form ? '<div style="margin-top:16px">' + form + "</div>" : "") +
    '<div style="margin-top:16px">' + agenda + "</div>" +
    '<p class="small muted" style="margin-top:12px">' + esc(pc("ceiling")) + "</p>";
}

document.addEventListener("click", function (e) {
  const el = e.target.closest ? e.target.closest("[data-act^='pcal-']") : null;
  if (!el) return;
  const act = el.dataset.act, evs = pcalEvents();
  if (act === "pcal-prev" || act === "pcal-next") {
    const d = new Date(+PCAL_UI.month.slice(0, 4), +PCAL_UI.month.slice(5, 7) - 1 + (act === "pcal-next" ? 1 : -1), 1);
    PCAL_UI.month = PCAL.isoOf(d).slice(0, 7);
    PCAL_UI.day = "";
    renderPage(); return;
  }
  if (act === "pcal-today") { PCAL_UI.month = pcalMonthNow(); PCAL_UI.day = pcalTodayISO(); renderPage(); return; }
  if (act === "pcal-day") { PCAL_UI.day = el.dataset.date; PCAL_UI.form = false; PCAL_UI.edit = ""; renderPage(); return; }
  if (act === "pcal-new") { PCAL_UI.form = true; PCAL_UI.edit = ""; renderPage(); return; }
  if (act === "pcal-edit") { PCAL_UI.form = true; PCAL_UI.edit = el.dataset.id; renderPage(); return; }
  if (act === "pcal-cancel") { PCAL_UI.form = false; PCAL_UI.edit = ""; renderPage(); return; }
  if (act === "pcal-save") {
    const v = function (id) { const n = document.getElementById(id); return n ? n.value : ""; };
    const ev = { title: v("pcal_title"), date: v("pcal_date"), start: v("pcal_start"), end: v("pcal_end"), place: v("pcal_place"), notes: v("pcal_notes") };
    const id = el.dataset.id;
    const r = id ? PCAL.update(evs, id, ev) : PCAL.add(evs, ev);
    if (!r.ok) { toast(pcReason(r.reason), "err"); return; }
    PCAL_UI.day = ev.date; PCAL_UI.month = ev.date.slice(0, 7); PCAL_UI.form = false; PCAL_UI.edit = "";
    pcalPersist(pc("saved")); return;
  }
  if (act === "pcal-del") {
    const id = el.dataset.id;
    confirmDialog(pc("del"), (APP.lang === "ar" ? "متأكد؟" : "Are you sure?"), function () {
      const r = PCAL.remove(evs, id);
      if (!r.ok) { toast(pcReason(r.reason), "err"); return; }
      pcalPersist(pc("deleted"));
    });
    return;
  }
  if (act === "pcal-later" || act === "pcal-earlier") {
    const r = PCAL.move(evs, el.dataset.id, act === "pcal-later" ? 1 : -1);
    if (!r.ok) { toast(pcReason(r.reason), "err"); return; }
    PCAL_UI.day = r.event.date; PCAL_UI.month = r.event.date.slice(0, 7);
    pcalPersist(pc("moved")); return;
  }
});
