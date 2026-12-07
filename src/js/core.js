/* ============ NEXORA core: state, i18n runtime, storage, UI kit ============ */
const QS = new URLSearchParams(location.search);
const APP = {
  lang: QS.get("lang") || localStorage.getItem("nexora.lang") || "ar",
  theme: QS.get("theme") || localStorage.getItem("nexora.theme") || "dark",
  listeners: [],
  route: { name: "dashboard", params: {} }
};

function t(key, vars) {
  const dict = I18N[APP.lang] || I18N.ar;
  let s = dict[key];
  if (s === undefined) s = (I18N.ar && I18N.ar[key] !== undefined) ? I18N.ar[key] : key;
  if (vars) Object.keys(vars).forEach((k) => { s = s.replace(new RegExp("\\{" + k + "\\}", "g"), vars[k]); });
  return s;
}
function isAr() { return APP.lang === "ar"; }

function applyTheme() {
  document.documentElement.setAttribute("data-theme", APP.theme);
  document.documentElement.setAttribute("lang", APP.lang);
  document.documentElement.setAttribute("dir", isAr() ? "rtl" : "ltr");
}

function L(ar, en) { return isAr() ? ar : en; }
/* Display name: records store one Arabic string for people, companies, warehouses and
   suppliers. In English the matching English name is shown when the data has one. */
const NAME_EN_FIXED = { "المستودع الرئيسي": "Main warehouse", "مستودع الإسكندرية": "Alexandria warehouse", "أوفيس بلاس": "Office Plus", "تك لاين": "Tech Line", "دلتا تريد": "Delta Trade" };
function dn(name) {
  if (!name || isAr()) return name;
  if (NAME_EN_FIXED[name]) return NAME_EN_FIXED[name];
  const d = (typeof DB !== "undefined" && DB.data) || {};
  const hit = (d.customers || []).concat(d.employees || []).filter((x) => x.name === name && x.nameEn)[0];
  return hit ? hit.nameEn : name;
}
function pick(rec, base) {
  if (!rec) return "";
  const arKey = base, enKey = base + "En";
  if (isAr()) return rec[arKey] || rec[enKey] || "";
  return rec[enKey] || rec[arKey] || "";
}

const NF = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const NF1 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const NF0 = NF;
const NF2 = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function fmtNum(v) { return NF.format(Number(v) || 0); }
function fmtMoney(v, compact) {
  const n = Number(v) || 0;
  if (compact && Math.abs(n) >= 1000000) return NF1.format(n / 1000000) + (isAr() ? " م" : "M");
  if (compact && Math.abs(n) >= 1000) return NF1.format(n / 1000) + (isAr() ? " ألف" : "k");
  return fmtNum(n) + " " + t("common.currency");
}
function fmtDate(d) {
  if (!d) return "—";
  const dt = new Date(d);
  if (isNaN(dt)) return "—";
  return new Intl.DateTimeFormat(isAr() ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "short", year: "numeric" }).format(dt);
}
function fmtMonth(date) {
  return new Intl.DateTimeFormat(isAr() ? "ar-EG-u-nu-latn" : "en-GB", { month: "short" }).format(date);
}
function todayISO() {
  const d = new Date(); const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
function daysBetween(a, b) { return Math.round((new Date(b) - new Date(a)) / 864e5); }
function monthKey(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0"); }
function lastMonths(count) {
  const out = []; const now = new Date();
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: monthKey(d), date: d, label: fmtMonth(d) });
  }
  return out;
}
function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
function uid(prefix) { return prefix + "-" + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3); }

/* storage lives in store.js (see the seam notes there) */

/* ---------------- icons ---------------- */
const ICONS = {
  grid: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
  users: "M16 20v-1.6a3.4 3.4 0 0 0-3.4-3.4H6.4A3.4 3.4 0 0 0 3 18.4V20M9.5 11.5a3.7 3.7 0 1 0 0-7.4 3.7 3.7 0 0 0 0 7.4M21 20v-1.6a3.4 3.4 0 0 0-2.6-3.3M16.2 4.2a3.7 3.7 0 0 1 0 7.2",
  folder: "M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2.4h7.5A2.5 2.5 0 0 1 21 9.9v7.6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z",
  check: "M9 11.5l2.2 2.2L15.5 9M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z",
  wallet: "M3 8.5A2.5 2.5 0 0 1 5.5 6H19a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5.5A2.5 2.5 0 0 1 3 16.5zM3 9h18M16.5 13.5h1.5",
  briefcase: "M4 8.5h16v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5zM9 8.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v2.5M4 13h16",
  box: "M12 3l8 4.2v9.6L12 21l-8-4.2V7.2zM4 7.2l8 4.2 8-4.2M12 11.4V21",
  sigma: "M17 5H7l6 7-6 7h10",
  bars: "M5 20V11M12 20V4M19 20v-6",
  cube: "M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5",
  heart: "M12 20s-7-4.3-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.7 12 20 12 20z",
  sparkles: "M12 4l1.6 4.4L18 10l-4.4 1.6L12 16l-1.6-4.4L6 10l4.4-1.6zM18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z",
  zap: "M13 3L5 13.5h5.5L10 21l8-10.5h-5.5z",
  settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.4-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.4l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4",
  bell: "M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6M10.5 20a2 2 0 0 0 3 0",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.5 9h17M3.5 15h17M12 3c2.5 2.4 2.5 15.6 0 18M12 3c-2.5 2.4-2.5 15.6 0 18",
  sun: "M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4",
  moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z",
  menu: "M4 7h16M4 12h16M4 17h16",
  x: "M6 6l12 12M18 6L6 18",
  plus: "M12 5v14M5 12h14",
  edit: "M4 20h4L20 8l-4-4L4 16zM14 6l4 4",
  trash: "M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6",
  chevronRight: "M9 5l7 7-7 7",
  chevronLeft: "M15 5l-7 7 7 7",
  chevronDown: "M6 9l6 6 6-6",
  arrowRight: "M5 12h14M13 6l6 6-6 6",
  alert: "M12 3l9 16H3zM12 9v5M12 17h.01",
  checkCircle: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12.5l2.5 2.5L16 9.5",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2",
  trend: "M3 17l6-6 4 4 8-8M15 7h6v6",
  download: "M12 4v11M7.5 11L12 15.5 16.5 11M5 19h14",
  filter: "M3 6h18l-7 8v6l-4-2v-4z",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v5M12 8h.01",
  lock: "M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3",
  shield: "M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z",
  book: "M4 5.5A2.5 2.5 0 0 1 6.5 3H19v14H6.5A2.5 2.5 0 0 0 4 19.5V5.5zM19 17v4H6.5", target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  flame: "M12 21c3.3 0 6-2.4 6-5.6 0-4.3-4.5-5.9-4-12.4-3 1.5-6 5.4-6 9.3C8 17.4 9.5 21 12 21z",
  kanban: "M4 4h4v12H4zM10 4h4v8h-4zM16 4h4v16h-4z",
  calendar: "M4 7h16v13H4zM4 11h16M8 3v4M16 3v4",
  external: "M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
  layers: "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5M3 17l9 5 9-5",
  activity: "M3 12h4l2.5-7 4 14 2.5-7h5",
  file: "M6 3h7l5 5v13H6zM13 3v5h5",
  sliders: "M4 8h10M18 8h2M4 16h4M12 16h8M16 5v6M8 13v6",
  award: "M12 15a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM8.5 14L7 21l5-2.5L17 21l-1.5-7",
  gauge: "M12 21a9 9 0 1 1 9-9M12 12l4-3"
};
function icon(name, size) {
  const p = ICONS[name] || ICONS.info;
  const s = size || 18;
  return '<svg class="ic" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + p + '"/></svg>';
}

/* ---------------- toasts ---------------- */
/* first run: the platform opens empty and asks how to start. The answer is a
   device setting, so a restored backup never decides it for the next device. */
function nxStart(v) { try { localStorage.setItem("nexora.started", v); } catch (e) {} }
function nxStarted() { try { return localStorage.getItem("nexora.started") || ""; } catch (e) { return "mine"; } }

function toast(msg, kind) {
  let host = document.getElementById("toasts");
  if (!host) { host = document.createElement("div"); host.id = "toasts"; host.className = "toasts"; host.setAttribute("role", "status"); host.setAttribute("aria-live", "polite"); document.body.appendChild(host); }
  const el = document.createElement("div");
  el.className = "toast " + (kind || "ok");
  el.innerHTML = '<span class="ic">' + icon(kind === "err" ? "alert" : "checkCircle", 16) + "</span><span>" + esc(msg) + "</span>";
  host.appendChild(el);
  setTimeout(() => { el.style.opacity = "0"; el.style.transform = "translateY(-6px)"; el.style.transition = "all .25s"; setTimeout(() => el.remove(), 260); }, 2800);
}

/* ---------------- last-resort error note ---------------- */
function crashNote() {
  let el = document.getElementById("nxCrash");
  if (!el) {
    el = document.createElement("div");
    el.id = "nxCrash";
    el.setAttribute("role", "alert");
    el.style.cssText = "position:fixed;inset-inline:12px;bottom:12px;z-index:9999;background:#2a1620;border:1px solid #a33;color:#ffd7d7;padding:10px 12px;border-radius:10px;font:14px system-ui,sans-serif;display:flex;gap:10px;align-items:center;justify-content:space-between;flex-wrap:wrap";
    const msg = document.createElement("span");
    msg.textContent = typeof t === "function" ? t("common.crash") : "Something went wrong. Your data is still on this device.";
    const b = document.createElement("button");
    b.className = "btn btn-ghost btn-sm";
    b.textContent = typeof t === "function" ? t("common.reload") : "Reload";
    b.onclick = () => location.reload();
    el.appendChild(msg); el.appendChild(b);
    document.body.appendChild(el);
  }
  return el;
}
window.addEventListener("error", () => { try { crashNote(); } catch (_) {} });
window.addEventListener("unhandledrejection", () => { try { crashNote(); } catch (_) {} });

/* ---------------- modal ---------------- */
function openModal(opts) {
  const host = document.getElementById("overlay");
  host.innerHTML =
    '<div class="modal" role="dialog" aria-modal="true">' +
      '<div class="modal-h"><div><div class="card-title">' + esc(opts.title) + "</div>" +
      (opts.sub ? '<div class="card-sub">' + esc(opts.sub) + "</div>" : "") + "</div>" +
      '<button class="btn-quiet" data-close="1" aria-label="' + esc(t("common.close")) + '">' + icon("x") + "</button></div>" +
      '<div class="modal-b">' + (opts.body || "") + "</div>" +
      (opts.footer === null ? "" : '<div class="modal-f">' +
        '<button class="btn btn-ghost" data-close="1">' + esc(opts.cancelText || t("common.cancel")) + "</button>" +
        '<button class="btn btn-primary" data-submit="1">' + esc(opts.submitText || t("common.save")) + "</button></div>") +
    "</div>";
  host._returnFocus = document.activeElement;
  const dlg = host.querySelector(".modal");
  const ttl = host.querySelector(".card-title"); if (ttl) { ttl.id = "modalTitle"; dlg.setAttribute("aria-labelledby", "modalTitle"); }
  host.classList.add("open");
  host.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeModal));
  host.addEventListener("click", (e) => { if (e.target === host) closeModal(); });
  const submit = host.querySelector("[data-submit]");
  if (submit && opts.onSubmit) submit.addEventListener("click", () => opts.onSubmit(host));
  if (opts.onMount) opts.onMount(host);
  const first = host.querySelector("input,select,textarea");
  if (first) setTimeout(() => first.focus(), 60);
  return host;
}
function closeModal() {
  const host = document.getElementById("overlay");
  if (!host) return;
  host.classList.remove("open");
  if (host._returnFocus && host._returnFocus.focus) { try { host._returnFocus.focus(); } catch (e) {} }
  host._returnFocus = null;
  setTimeout(() => { if (!host.classList.contains("open")) host.innerHTML = ""; }, 200);
}
/* Global shortcuts: Ctrl/Cmd+K or "/" focuses the search box, Escape leaves it. */
document.addEventListener("keydown", (e) => {
  const t = (e.target && e.target.tagName || "").toLowerCase();
  const typing = t === "input" || t === "textarea" || t === "select" || (e.target && e.target.isContentEditable);
  const g = document.getElementById("gsearch");
  if (!g) return;
  if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); g.focus(); if (g.select) g.select(); return; }
  if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); g.focus(); return; }
  if (e.key === "Escape" && document.activeElement === g) { g.blur(); if (g.value) { g.value = ""; renderSearch(""); } }
});

/* Keyboard handling for the dialog: Escape closes it, Tab stays inside it. */
document.addEventListener("keydown", (e) => {
  const host = document.getElementById("overlay");
  if (!host || !host.classList.contains("open")) return;
  if (e.key === "Escape") { e.preventDefault(); closeModal(); return; }
  if (e.key !== "Tab") return;
  const f = [...host.querySelectorAll("button,input,select,textarea,a[href]")].filter((x) => !x.disabled && x.offsetParent !== null);
  if (!f.length) return;
  const first = f[0], last = f[f.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  else if (!host.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
});
function confirmDialog(title, body, onYes) {
  openModal({
    title: title, body: '<p class="muted" style="font-size:13.5px;line-height:1.7">' + esc(body) + "</p>",
    submitText: t("common.yes_delete"), cancelText: t("common.cancel"),
    onSubmit: () => { closeModal(); onYes(); }
  });
}

/* Every control on a page needs a name a screen reader can say. A field that only carries a
   placeholder takes it as its label, a field with a <label for> takes that text, and a checkbox with
   neither takes the text of the row it sits in. Nothing is invented: a control that still has no
   name is left alone so the check in tests/smoke.sh can name it. */
function a11yNames(root) {
  if (!root || !root.querySelectorAll) return 0;
  let fixed = 0;
  root.querySelectorAll("input, select, textarea").forEach((el) => {
    if (el.type === "hidden" || el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby") || el.getAttribute("title")) return;
    let name = (el.getAttribute("placeholder") || "").trim();
    if (!name && el.id) { const lab = root.querySelector('label[for="' + el.id + '"]'); if (lab) name = (lab.textContent || "").trim(); }
    if (!name && (el.type === "checkbox" || el.type === "radio")) { const row = el.closest("tr, li, .row, .card"); if (row) name = (row.textContent || "").trim().slice(0, 80); }
    if (!name) return;
    el.setAttribute("aria-label", name);
    fixed++;
  });
  return fixed;
}

/* ---------------- small ui helpers ---------------- */
function badge(text, kind) { return '<span class="badge ' + (kind || "b-muted") + '">' + esc(text) + "</span>"; }
function progressBar(pct, warn) {
  const p = Math.max(0, Math.min(100, pct));
  return '<div class="prog' + (warn ? " warn" : "") + '"><span style="width:' + p + '%"></span></div>';
}
function emptyState(title, hint, iconName) {
  return '<div class="empty"><div class="empty-ic">' + icon(iconName || "layers", 22) + "</div><h4>" + esc(title) + "</h4><p class=\"small\">" + esc(hint || t("common.no_data_hint")) + "</p></div>";
}
function card(title, sub, body, actions) {
  return '<section class="card"><div class="card-h"><div><div class="card-title">' + esc(title) + "</div>" +
    (sub ? '<div class="card-sub">' + esc(sub) + "</div>" : "") + "</div>" + (actions || "") + "</div>" + body + "</section>";
}

/* ---------------------------------------------------------------------------
   Reading a file the user picked. Every screen goes through here, so a read is a
   promise that can be awaited instead of a FileReader callback whose timing
   nothing can see. lastRead() is the most recent read, which is what the tests
   wait on; before this, a slow read under load made a file-import test fail.
   --------------------------------------------------------------------------- */
let NX_READ = null;
function trackRead(p) { NX_READ = p; return p; }
function lastRead() { return NX_READ || Promise.resolve(); }
function readFileText(f) {
  return new Promise(function (res, rej) {
    const rd = new FileReader();
    rd.onload = function () { res(String(rd.result || "")); };
    rd.onerror = function () { rej(rd.error || new Error("read failed")); };
    rd.readAsText(f);
  });
}
function readFileDataURL(f) {
  return new Promise(function (res, rej) {
    const rd = new FileReader();
    rd.onload = function () { res(String(rd.result || "")); };
    rd.onerror = function () { rej(rd.error || new Error("read failed")); };
    rd.readAsDataURL(f);
  });
}
