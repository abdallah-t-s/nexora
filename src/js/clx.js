/* ==========================================================================
   NEXORA contract register rules (module 9.10). Parties, dates, obligations,
   renewals, versions and the clauses worth reading.

   Pure functions, no DOM: the contracts screen passes the records in, node runs
   the same rules in the tests. This organises information and tracks dates; it
   is not legal advice, and the screen says so.
   ========================================================================== */
const CLX = (function () {
  "use strict";
  const DAY = 86400000;
  const STATES = ["active", "expiring", "expired", "archived"];

  function num(v, d) { const n = Number(v); return isFinite(n) ? n : d; }
  function txt(v) { return String(v == null ? "" : v).trim(); }
  function dayMs(iso) { const t = Date.parse(txt(iso)); return isFinite(t) ? t : null; }
  function daysTo(iso, now) {
    const t = dayMs(iso);
    if (t === null) return null;
    const t0 = now === undefined ? Date.now() : now;
    return Math.round((t - t0) / DAY);
  }

  /* where the contract stands today: archived wins, then the end date, then the
     notice window the contract itself sets (never a fixed 30 days) */
  function state(c, now) {
    if (!c) return "archived";
    if (c.archived) return "archived";
    const left = daysTo(c.end, now);
    if (left === null) return "active";
    if (left < 0) return "expired";
    const notice = Math.max(0, num(c.noticeDays, 30));
    return left <= notice ? "expiring" : "active";
  }

  /* a renewal is a decision with a deadline: the last day to give notice */
  function renewal(c, now) {
    const left = daysTo(c.end, now);
    const notice = Math.max(0, num(c.noticeDays, 30));
    const noticeBy = c.end ? new Date(Date.parse(c.end) - notice * DAY).toISOString().slice(0, 10) : "";
    const noticeLeft = c.end ? daysTo(noticeBy, now) : null;
    return {
      autoRenew: !!c.autoRenew, noticeDays: notice, noticeBy: noticeBy,
      daysLeft: left, noticeLeft: noticeLeft,
      decide: left !== null && noticeLeft !== null && noticeLeft <= 0 && left >= 0,
      renewed: left !== null && left < 0 && !!c.autoRenew
    };
  }

  function obligations(c, now, windowDays) {
    const w = num(windowDays, 30);
    const list = Array.isArray(c && c.obligations) ? c.obligations : [];
    return list.map(function (o) {
      const left = daysTo(o.due, now);
      const late = left !== null && left < 0 && !o.done;
      const soon = left !== null && left >= 0 && left <= w && !o.done;
      return { id: o.id, title: txt(o.title), due: txt(o.due), owner: txt(o.owner), done: !!o.done, daysLeft: left, late: late, soon: soon };
    }).sort(function (a, b) { return (a.done ? 1 : 0) - (b.done ? 1 : 0) || (a.daysLeft === null ? 999 : a.daysLeft) - (b.daysLeft === null ? 999 : b.daysLeft); });
  }

  /* what is wrong with the record itself, not with the world: the honest list a
     person can act on before the date does the talking */
  function gaps(c) {
    const out = [];
    if (!txt(c && c.title)) out.push("title");
    if (!txt(c && c.party)) out.push("party");
    if (!dayMs(c && c.start)) out.push("start");
    if (!dayMs(c && c.end)) out.push("end");
    if (dayMs(c && c.start) && dayMs(c && c.end) && Date.parse(c.end) < Date.parse(c.start)) out.push("order");
    if (c && c.autoRenew && !num(c.noticeDays, 0)) out.push("notice");
    return out;
  }

  /* one line per contract: what a person has to do next, in order of urgency */
  function attention(contracts, now, windowDays) {
    const w = num(windowDays, 30);
    const rows = (Array.isArray(contracts) ? contracts : []).filter(function (c) { return state(c, now) !== "archived"; }).map(function (c) {
      const st = state(c, now), rn = renewal(c, now);
      const obs = obligations(c, now, w).filter(function (o) { return !o.done && (o.late || o.soon); });
      const late = obs.filter(function (o) { return o.late; }).length;
      let kind = "";
      if (st === "expired") kind = "expired";
      else if (rn.decide) kind = "notice";
      else if (st === "expiring") kind = "expiring";
      else if (late) kind = "obligation-late";
      else if (obs.length) kind = "obligation-soon";
      const rank = { expired: 0, notice: 1, expiring: 2, "obligation-late": 3, "obligation-soon": 4, "": 9 }[kind];
      return { id: c.id, title: txt(c.title), party: txt(c.party), state: st, kind: kind, rank: rank, daysLeft: rn.daysLeft, noticeBy: rn.noticeBy, obligations: obs.length, late: late, value: num(c.value, 0) };
    }).filter(function (r) { return r.kind !== ""; });
    return rows.sort(function (a, b) { return a.rank - b.rank || (a.daysLeft === null ? 9999 : a.daysLeft) - (b.daysLeft === null ? 9999 : b.daysLeft); });
  }

  function portfolio(contracts, now, windowDays) {
    const list = Array.isArray(contracts) ? contracts : [];
    const counts = { active: 0, expiring: 0, expired: 0, archived: 0 };
    let value = 0, expiringValue = 0;
    list.forEach(function (c) {
      const st = state(c, now);
      counts[st] = (counts[st] || 0) + 1;
      const v = num(c.value, 0);
      if (st !== "archived") value += v;
      if (st === "expiring") expiringValue += v;
    });
    return {
      total: list.length, counts: counts, value: Math.round(value * 100) / 100, expiringValue: Math.round(expiringValue * 100) / 100,
      needsAttention: attention(list, now, windowDays).length
    };
  }

  /* versions and approvals: the latest version is the one in force, and an
     approval is only a decision when it names who made it and when */
  function versions(c) {
    const list = Array.isArray(c && c.versions) ? c.versions : [];
    return list.slice().sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")); }).map(function (v, i) {
      return { id: v.id, label: txt(v.label) || "v" + (list.length - i), at: txt(v.at), by: txt(v.by), current: i === 0 };
    });
  }
  function approvals(c) {
    const list = Array.isArray(c && c.approvals) ? c.approvals : [];
    return list.map(function (a) { return { id: a.id, who: txt(a.who), status: txt(a.status) || "pending", at: txt(a.at), note: txt(a.note) }; });
  }
  function pendingApprovals(contracts) {
    return (Array.isArray(contracts) ? contracts : []).reduce(function (a, c) {
      return a + approvals(c).filter(function (x) { return x.status === "pending"; }).length;
    }, 0);
  }

  /* the clauses worth reading: a keyword scan of the text the person pasted in.
     It finds candidates, it does not interpret them - the screen says a lawyer
     confirms what they mean. */
  const CLAUSES = [
    { key: "termination", ar: ["إنهاء", "فسخ", "إلغاء"], en: ["termination", "terminate", "cancellation"] },
    { key: "penalty", ar: ["غرامة", "تعويض", "جزاء"], en: ["penalty", "liquidated damages", "compensation"] },
    { key: "renewal", ar: ["تجديد", "تلقائي"], en: ["renewal", "renew", "auto-renew"] },
    { key: "confidentiality", ar: ["سرية", "عدم إفصاح"], en: ["confidential", "non-disclosure", "nda"] },
    { key: "liability", ar: ["مسؤولية", "حد أقصى"], en: ["liability", "indemnity", "cap"] },
    { key: "payment", ar: ["سداد", "دفع", "فاتورة"], en: ["payment", "invoice", "fee"] },
    { key: "jurisdiction", ar: ["اختصاص", "تحكيم", "قانون"], en: ["jurisdiction", "arbitration", "governing law"] },
    { key: "obligation", ar: ["التزام", "يلتزم"], en: ["obligation", "shall", "undertakes"] }
  ];
  function clauses(text) {
    const body = txt(text);
    if (!body) return [];
    const lines = body.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l.length > 3; });
    const out = [];
    lines.forEach(function (line) {
      const low = line.toLowerCase();
      const hits = CLAUSES.filter(function (k) { return k.ar.some(function (w) { return line.indexOf(w) !== -1; }) || k.en.some(function (w) { return low.indexOf(w) !== -1; }); }).map(function (k) { return k.key; });
      if (hits.length) out.push({ line: line.length > 220 ? line.slice(0, 220) + "…" : line, kinds: hits });
    });
    return out;
  }

  return { DAY: DAY, STATES: STATES, daysTo: daysTo, state: state, renewal: renewal, obligations: obligations, gaps: gaps, attention: attention, portfolio: portfolio, versions: versions, approvals: approvals, pendingApprovals: pendingApprovals, clauses: clauses, CLAUSES: CLAUSES };
})();

if (typeof module !== "undefined" && module.exports) module.exports = CLX;
