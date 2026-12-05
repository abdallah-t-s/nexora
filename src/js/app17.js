/* ==========================================================================
   NEXORA notifications screen (module 14, own bundle assets/app.notif.js).
   The rules live in notifx.js. This file renders the list, the per-kind counts
   and the reader's own settings (types, channels, priority floor), and keeps
   read and mute state on the device.
   ========================================================================== */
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

/* one list, from the two sources: the alerts the core already stores (so their
   read state survives) and the rules this module adds */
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
