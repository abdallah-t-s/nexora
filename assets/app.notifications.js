/* ---- notifx.js ---- */
const NOTIFX = (function () {
  "use strict";

  const KINDS = [
    { key: "task", ar: "المهام", en: "Tasks", priority: "high", local: true },
    { key: "appointment", ar: "تذكيرات المواعيد", en: "Appointment reminders", priority: "high", local: true },
    { key: "project_late", ar: "تأخر المشروعات", en: "Late projects", priority: "high", local: true },
    { key: "approval", ar: "الموافقات المطلوبة", en: "Approvals needed", priority: "high", local: true },
    { key: "finance", ar: "التغيرات المالية", en: "Financial changes", priority: "high", local: true },
    { key: "inventory", ar: "تنبيهات المخزون", en: "Inventory alerts", priority: "medium", local: true },
    { key: "risk", ar: "المخاطر", en: "Risks", priority: "high", local: true },
    { key: "ops", ar: "الأحداث التشغيلية", en: "Operational events", priority: "low", local: true },
    { key: "workflow", ar: "فشل مسارات العمل", en: "Failed workflows", priority: "high", local: true },
    { key: "analytics", ar: "نتائج التحليلات", en: "Analytics results", priority: "low", local: false },
    { key: "ai", ar: "توصيات الذكاء الاصطناعي", en: "AI recommendations", priority: "low", local: false },
    { key: "security", ar: "التنبيهات الأمنية", en: "Security alerts", priority: "high", local: false }
  ];

  const WHY = {
    analytics: { ar: "التحليلات بتتحسب على الشاشة وقت ما تفتحها؛ تسليم تقرير في ميعاد محتاج سيرفر", en: "Analytics are computed when you open a screen; delivering a report on a schedule needs a server" },
    ai: { ar: "توصيات الذكاء الاصطناعي محتاجة موديل على سيرفر", en: "AI recommendations need a model on a server" },
    security: { ar: "التنبيهات الأمنية محتاجة سجل تدقيق على سيرفر", en: "Security alerts need an audit log on a server" }
  };

  const PRIORITY_RANK = { high: 3, medium: 2, low: 1 };

  const CHANNELS = [
    { key: "inapp", ar: "داخل المنصة", en: "In the platform", local: true },
    { key: "email", ar: "بريد إلكتروني", en: "Email", local: false },
    { key: "push", ar: "إشعار على الموبايل", en: "Push", local: false }
  ];

  function kind(key) {
    for (let i = 0; i < KINDS.length; i++) if (KINDS[i].key === key) return KINDS[i];
    return null;
  }

  function kindLabel(key, lang) {
    const k = kind(key);
    return k ? (lang === "ar" ? k.ar : k.en) : key;
  }

  function kindForHref(href) {
    const h = String(href || "");
    if (h.indexOf("#/tasks") === 0) return "task";
    if (h.indexOf("#/finance") === 0) return "finance";
    if (h.indexOf("#/inventory") === 0) return "inventory";
    if (h.indexOf("#/projects") === 0) return "project_late";
    if (h.indexOf("#/hr") === 0) return "approval";
    if (h.indexOf("#/pcal") === 0 || h.indexOf("#/calendar") === 0) return "appointment";
    if (h.indexOf("#/risk") === 0) return "risk";
    if (h.indexOf("#/automation") === 0) return "workflow";
    return "ops";
  }

  function defaults() {
    const types = {};
    KINDS.forEach(function (k) { types[k.key] = true; });
    return { types: types, channels: { inapp: true, email: false, push: false }, minPriority: "low", muted: {} };
  }

  function settings(saved) {
    const d = defaults();
    if (!saved || typeof saved !== "object") return d;
    if (saved.types) KINDS.forEach(function (k) { if (typeof saved.types[k.key] === "boolean") d.types[k.key] = saved.types[k.key]; });
    if (saved.channels) CHANNELS.forEach(function (c) { if (typeof saved.channels[c.key] === "boolean") d.channels[c.key] = saved.channels[c.key]; });
    if (saved.minPriority && PRIORITY_RANK[saved.minPriority]) d.minPriority = saved.minPriority;
    if (saved.muted && typeof saved.muted === "object") d.muted = saved.muted;
    return d;
  }

  function daysBetween(a, b) {
    const one = 24 * 60 * 60 * 1000;
    return Math.round((new Date(b + "T00:00:00").getTime() - new Date(a + "T00:00:00").getTime()) / one);
  }

  function extraRules(state) {
    state = state || {};
    const today = state.today || "";
    const out = [];
    const loc = typeof L === "function" ? L : function (ar) { return ar; };

    (state.appointments || []).forEach(function (a) {
      if (!a || !a.date || a.done) return;
      const diff = today ? daysBetween(today, a.date) : 0;
      if (diff < 0) {
        out.push({ key: "apt|" + a.id, kind: "appointment", priority: "high", icon: "clock", href: "#/pcal",
          title: loc("موعد فات: " + (a.title || ""), "Past appointment: " + (a.title || "")), sub: a.date });
      } else if (diff <= 2) {
        out.push({ key: "apt|" + a.id, kind: "appointment", priority: diff === 0 ? "high" : "medium", icon: "clock", href: "#/pcal",
          title: loc((diff === 0 ? "موعد النهاردة: " : "موعد بعد " + diff + " يوم: ") + (a.title || ""), (diff === 0 ? "Appointment today: " : "Appointment in " + diff + " day(s): ") + (a.title || "")), sub: a.date });
      }
    });

    (state.risks || []).forEach(function (r) {
      if (!r || r.status === "closed") return;
      const score = Number(r.likelihood || 0) * Number(r.impact || 0);
      if (score < 16) return;
      out.push({ key: "risk|" + r.id, kind: "risk", priority: score >= 20 ? "high" : "medium", icon: "shield", href: "#/risk",
        title: loc("مخاطرة عالية: " + (r.title || ""), "High risk: " + (r.title || "")), sub: loc("احتمال × أثر = " + score, "likelihood x impact = " + score) });
    });

    (state.autoLog || []).slice(0, 20).forEach(function (g) {
      if (!g) return;
      const failed = g.ok === false || g.status === "failed" || g.result === "failed";
      out.push({ key: "auto|" + (g.id || g.at || g.ts || ""), kind: failed ? "workflow" : "ops", priority: failed ? "high" : "low", icon: failed ? "alert" : "zap", href: "#/automation",
        title: failed ? loc("مسار عمل فشل: " + (g.rule || g.name || ""), "Workflow failed: " + (g.rule || g.name || "")) : loc("حدث تشغيلي: " + (g.rule || g.name || ""), "Operational event: " + (g.rule || g.name || "")), sub: String(g.at || g.ts || "") });
    });

    return out;
  }

  function merge(coreItems, extras) {
    const out = [];
    const seen = {};
    (coreItems || []).forEach(function (n) {
      const k = n.kind || kindForHref(n.href);
      const kd = kind(k);
      if (seen[n.key || n.id]) return;
      seen[n.key || n.id] = 1;
      out.push({
        id: n.id, key: n.key || n.id, kind: k, priority: n.priority || (kd ? kd.priority : "medium"),
        title: n.title, sub: n.sub || "", href: n.href || "", icon: n.icon || "info", read: !!n.read, source: "core"
      });
    });
    (extras || []).forEach(function (n) {
      if (seen[n.key]) return;
      seen[n.key] = 1;
      out.push({
        id: n.key, key: n.key, kind: n.kind, priority: n.priority || "medium",
        title: n.title, sub: n.sub || "", href: n.href || "", icon: n.icon || "info", read: false, source: "rules"
      });
    });
    out.sort(function (a, b) {
      return (PRIORITY_RANK[b.priority] || 0) - (PRIORITY_RANK[a.priority] || 0);
    });
    return out;
  }

  function filter(items, st) {
    const s = st || defaults();
    const floor = PRIORITY_RANK[s.minPriority] || 1;
    return (items || []).filter(function (n) {
      if (s.types && s.types[n.kind] === false) return false;
      if ((PRIORITY_RANK[n.priority] || 0) < floor) return false;
      if (s.muted && s.muted[n.key]) return false;
      return true;
    });
  }

  function counts(items) {
    const out = {};
    KINDS.forEach(function (k) { out[k.key] = 0; });
    (items || []).forEach(function (n) { if (out[n.kind] != null) out[n.kind]++; });
    return out;
  }

  function unread(items) {
    return (items || []).filter(function (n) { return !n.read; }).length;
  }

  return {
    KINDS: KINDS, WHY: WHY, CHANNELS: CHANNELS, PRIORITY_RANK: PRIORITY_RANK,
    kind: kind, kindLabel: kindLabel, kindForHref: kindForHref,
    defaults: defaults, settings: settings, extraRules: extraRules, merge: merge,
    filter: filter, counts: counts, unread: unread
  };
})();
if (typeof module !== "undefined") module.exports = NOTIFX;

/* ---- app17.js ---- */
const NF_T = {
  title: ["الإشعارات والتنبيهات", "Notifications & alerts"],
  sub: ["كل تنبيه في المنصة، مقسّم على نوعه وأولويته، ومعاه المكان اللي بيتفتح منه. تقدر تختار الأنواع اللي تهمك، وأقل أولوية تظهر، وتقفل أي تنبيه بعينه.", "Every alert in the platform, split by kind and priority, each with the place it opens. You choose which kinds matter, the lowest priority worth showing, and can mute any single alert."],
  ceiling: ["التنبيهات بتتحسب على جهازك من بياناتك وقت ما تفتح الشاشة، والجرس بيعرض نفس التنبيهات الأساسية من غير فلتر. الوصول بالبريد أو الإشعارات الفورية، وتسليم تقرير تحليلات في ميعاد، وتوصيات موديل، وسجل تدقيق أمني: كل دول محتاجين سيرفر، والشاشة بتقول كده على كل نوع.", "Alerts are computed on your device from your data when you open this screen, and the bell shows the same core alerts without your filter. Email or push delivery, scheduled analytics delivery, model recommendations and a security audit log all need a server, and the screen says so on each kind."],
  settingsL: ["إعداداتك", "Your settings"],
  typesL: ["الأنواع", "Kinds"],
  priL: ["أقل أولوية", "Lowest priority"],
  chanL: ["القنوات", "Channels"],
  reset: ["رجّع الافتراضي", "Reset to default"],
  all: ["الكل", "All"],
  unreadL: ["غير مقروء", "unread"],
  shownL: ["ظاهر", "shown"],
  none: ["مفيش تنبيهات مطابقة", "No alerts match"],
  noneSub: ["وسّع الأنواع أو نزّل أقل أولوية، أو رجّع الإعدادات الافتراضية.", "Widen the kinds or lower the priority floor, or reset the settings."],
  markRead: ["اقرأته", "Mark read"],
  mute: ["اقفله", "Mute"],
  needsServer: ["محتاج سيرفر", "Needs a server"],
  openIt: ["افتح", "Open"],
  bellNote: ["الجرس بيعرض كل التنبيهات الأساسية بدون فلتر؛ الفلتر هنا على الشاشة دي بس.", "The bell shows every core alert unfiltered; the filter here applies to this screen."]
};

function nf(key) { const v = NF_T[key]; return v ? (APP.lang === "ar" ? v[0] : v[1]) : key; }
function nfRaw() {
  if (!DB.data.notifSettings || typeof DB.data.notifSettings !== "object") DB.data.notifSettings = NOTIFX.defaults();
  return DB.data.notifSettings;
}
function nfToday() { return typeof todayISO === "function" ? todayISO() : new Date().toISOString().slice(0, 10); }

function nfItems() {
  const st = nfRaw();
  const core = typeof notificationList === "function" ? notificationList() : [];
  const extras = NOTIFX.extraRules({
    today: nfToday(),
    appointments: (DB.data.appointments || []),
    risks: (DB.data.risks || []),
    autoLog: (DB.data.autoLog || [])
  });
  const merged = NOTIFX.merge(core, extras);
  return merged.map(function (n) {
    n.read = n.read || !!(st.seen && st.seen[n.key]);
    return n;
  });
}

function nfPriorityBadge(p) {
  const map = { high: ["عالية", "High", "b-danger"], medium: ["متوسطة", "Medium", "b-warn"], low: ["منخفضة", "Low", "b-muted"] };
  const m = map[p] || map.low;
  return '<span class="badge ' + m[2] + '">' + esc(APP.lang === "ar" ? m[0] : m[1]) + "</span>";
}

function nfRowHTML(n) {
  return '<div class="row-between" style="gap:10px;align-items:flex-start;border-bottom:1px solid var(--line);padding:10px 0' + (n.read ? ";opacity:.62" : "") + '">' +
    '<div style="min-width:0"><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap">' +
    '<span style="color:var(--warn)">' + icon(n.icon || "info", 15) + "</span>" +
    '<b style="font-size:13px">' + esc(n.title) + "</b>" +
    '<span class="badge b-muted">' + esc(NOTIFX.kindLabel(n.kind, APP.lang)) + "</span>" + nfPriorityBadge(n.priority) +
    "</div>" + (n.sub ? '<div class="small muted" style="margin-top:3px">' + esc(n.sub) + "</div>" : "") + "</div>" +
    '<div class="row" style="gap:6px;flex-wrap:wrap;justify-content:flex-end">' +
    (n.href ? '<a class="btn btn-ghost btn-sm" href="' + esc(n.href) + '">' + esc(nf("openIt")) + "</a>" : "") +
    (n.read ? "" : '<button class="btn btn-ghost btn-sm" data-act="nf-read" data-k="' + esc(n.key) + '">' + esc(nf("markRead")) + "</button>") +
    '<button class="btn btn-ghost btn-sm" data-act="nf-mute" data-k="' + esc(n.key) + '">' + esc(nf("mute")) + "</button>" +
    "</div></div>";
}

function viewNotifications() {
  const st = NOTIFX.settings(nfRaw());
  const all = nfItems();
  const visible = NOTIFX.filter(all, st);
  const counts = NOTIFX.counts(all);
  const head = '<div class="page-head"><div><h1>' + esc(nf("title")) + '</h1><p class="muted small">' + esc(nf("sub")) + "</p></div>" +
    '<div class="page-actions"><span class="badge b-muted">' + NOTIFX.unread(all) + " " + esc(nf("unreadL")) + "</span></div></div>";

  const typeChips = NOTIFX.KINDS.map(function (k) {
    const on = st.types[k.key] !== false;
    const label = (APP.lang === "ar" ? k.ar : k.en) + " " + (counts[k.key] || 0);
    return '<button class="chip' + (on ? " is-active" : "") + '" data-act="nf-type" data-v="' + k.key + '">' + esc(label) + "</button>";
  }).join("");
  const priChips = ["high", "medium", "low"].map(function (p) {
    const lbl = { high: ["عالية", "High"], medium: ["متوسطة", "Medium"], low: ["منخفضة", "Low"] }[p];
    return '<button class="chip' + (st.minPriority === p ? " is-active" : "") + '" data-act="nf-pri" data-v="' + p + '">' + esc(APP.lang === "ar" ? lbl[0] : lbl[1]) + "</button>";
  }).join("");
  const chanChips = NOTIFX.CHANNELS.map(function (c) {
    const on = !!st.channels[c.key];
    return '<button class="chip' + (on ? " is-active" : "") + '" data-act="nf-channel" data-v="' + c.key + '">' +
      esc(APP.lang === "ar" ? c.ar : c.en) + (c.local ? "" : " · " + esc(nf("needsServer"))) + "</button>";
  }).join("");

  const settings = '<section class="card" style="padding:14px">' +
    '<div class="row-between" style="gap:10px;align-items:center;flex-wrap:wrap"><b style="font-size:13px">' + esc(nf("settingsL")) + "</b>" +
    '<button class="btn btn-ghost btn-sm" data-act="nf-reset">' + esc(nf("reset")) + "</button></div>" +
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:10px"><span class="small muted">' + esc(nf("typesL")) + ":</span>" + typeChips + "</div>" +
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><span class="small muted">' + esc(nf("priL")) + ":</span>" + priChips + "</div>" +
    '<div class="row" style="gap:6px;flex-wrap:wrap;margin-top:8px"><span class="small muted">' + esc(nf("chanL")) + ":</span>" + chanChips + "</div>" +
    "</section>";

  const serverKinds = NOTIFX.KINDS.filter(function (k) { return !k.local; }).map(function (k) {
    const why = NOTIFX.WHY[k.key] || { ar: "", en: "" };
    return '<div class="row" style="gap:8px;align-items:flex-start;font-size:12.5px;color:var(--text-soft)"><span style="color:var(--muted)">' + icon("info", 14) + "</span><span><b>" +
      esc(APP.lang === "ar" ? k.ar : k.en) + ":</b> " + esc(APP.lang === "ar" ? why.ar : why.en) + "</span></div>";
  }).join("");

  const list = '<div style="margin-top:14px"><div class="row" style="gap:10px;align-items:center;margin-bottom:6px"><b class="num">' + visible.length +
    '</b><span class="small muted">' + esc(nf("shownL")) + " / " + all.length + '</span><span class="small muted">· ' + esc(nf("bellNote")) + "</span></div>" +
    (visible.length ? visible.map(nfRowHTML).join("") : '<div class="empty" style="padding:26px 0"><div style="font-weight:700;margin-bottom:6px">' + esc(nf("none")) +
      '</div><div class="small muted">' + esc(nf("noneSub")) + "</div></div>") + "</div>";

  const ceiling = '<div class="note" style="margin-top:12px">' + icon("alert", 15) + "<span>" + esc(nf("ceiling")) + "</span></div>";
  const gaps = '<div class="card" style="padding:14px;margin-top:12px"><b style="font-size:13px">' + esc(APP.lang === "ar" ? "الأنواع اللي محتاجة سيرفر" : "Kinds that need a server") +
    '</b><div class="stack" style="gap:7px;margin-top:8px">' + serverKinds + "</div></div>";
  return head + settings + list + gaps + ceiling;
}

document.addEventListener("click", function (e) {
  const el = e.target.closest ? e.target.closest("[data-act^='nf-']") : null;
  if (!el) return;
  const act = el.dataset.act;
  const raw = nfRaw();
  const st = NOTIFX.settings(raw);
  if (act === "nf-type") {
    const k = el.dataset.v;
    raw.types = raw.types || {};
    raw.types[k] = st.types[k] === false;
  } else if (act === "nf-pri") {
    raw.minPriority = el.dataset.v;
  } else if (act === "nf-channel") {
    const key = el.dataset.v;
    const ch = NOTIFX.CHANNELS.filter(function (c) { return c.key === key; })[0];
    if (ch && !ch.local) {
      if (typeof toast === "function") toast(nf("needsServer"), "err");
      return;
    }
    raw.channels = raw.channels || {};
    raw.channels[key] = !st.channels[key];
  } else if (act === "nf-reset") {
    DB.data.notifSettings = NOTIFX.defaults();
  } else if (act === "nf-read") {
    const k = el.dataset.k;
    const stored = (DB.data.notifications || []).filter(function (n) { return n.key === k || n.id === k; })[0];
    if (stored) stored.read = true;
    raw.seen = raw.seen || {};
    raw.seen[k] = new Date().toISOString();
  } else if (act === "nf-mute") {
    raw.muted = raw.muted || {};
    raw.muted[el.dataset.k] = new Date().toISOString();
  } else {
    return;
  }
  DB.save();
  renderPage();
});
