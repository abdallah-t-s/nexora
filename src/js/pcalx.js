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
