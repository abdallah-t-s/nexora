/* ==========================================================================
   Notifications and alerts (module 14). Pure rules, no DOM.

   The core already derives five alerts from the data (overdue tasks, overdue
   invoices, low stock, projects at risk, leave approvals) and keeps them as
   stored records so read state survives a reload. This module adds the kinds
   that were missing, classifies every alert into one of the twelve kinds the
   specification names, and applies the reader's own settings: which kinds are
   on, which channel they go to, and the lowest priority worth showing.

   A kind that cannot work on the device alone says so instead of pretending:
   email and push delivery, a model, and a security audit log all need a server.
   ========================================================================== */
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

  /* the core alerts carry a link, not a kind, so the kind is read back from the
     screen the alert opens: one place decides, and it is testable */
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

  /* the kinds the core does not compute. Same shape as a core alert plus a kind,
     a priority and a stable key so read state can be stored against it. */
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

  /* core alerts (already stored, so read state is kept) + the extra rules, each
     tagged with its kind and priority, deduplicated on the stable key */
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

  /* what the reader asked to see: their types, their lowest priority, and any
     single alert they muted */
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
