rashNote() {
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
document.addEventListener("keydown", (e) => {
  const t = (e.target && e.target.tagName || "").toLowerCase();
  const typing = t === "input" || t === "textarea" || t === "select" || (e.target && e.target.isContentEditable);
  const g = document.getElementById("gsearch");
  if (!g) return;
  if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); g.focus(); if (g.select) g.select(); return; }
  if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); g.focus(); return; }
  if (e.key === "Escape" && document.activeElement === g) { g.blur(); if (g.value) { g.value = ""; renderSearch(""); } }
});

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

/* ---- charts.js ---- */
const PALETTE = ["#7545E8", "#00C9E8", "#25C08A", "#E8A93A", "#F0616D", "#4C8DF6", "#9F8BFF"];

function svgEl(w, h, inner, extra) {
  return '<svg viewBox="0 0 ' + w + " " + h + '" width="100%" height="' + h + '" preserveAspectRatio="none" ' +
    (extra || "") + ' role="img">' + inner + "</svg>";
}

function lineChart(series, labels, opts) {
  const o = Object.assign({ w: 560, h: 190, pad: 26, money: true, grid: true }, opts || {});
  const all = series.flatMap((s) => s.points);
  if (!all.length) return '<div class="chart-empty">' + esc(t("common.no_data")) + "</div>";
  const max = Math.max.apply(null, all.concat([1]));
  const min = Math.min.apply(null, all.concat([0]));
  const span = (max - min) || 1;
  const iw = o.w - o.pad * 2, ih = o.h - o.pad * 2;
  const x = (i) => o.pad + (labels.length <= 1 ? iw / 2 : (i / (labels.length - 1)) * iw);
  const y = (v) => o.pad + ih - ((v - min) / span) * ih;
  let g = "";
  if (o.grid) {
    for (let i = 0; i <= 3; i++) {
      const gy = o.pad + (ih / 3) * i;
      g += '<line x1="' + o.pad + '" y1="' + gy + '" x2="' + (o.w - o.pad) + '" y2="' + gy + '" stroke="currentColor" stroke-opacity=".09" stroke-width="1"/>';
    }
  }
  let paths = "";
  series.forEach((s, si) => {
    const color = s.color || PALETTE[si % PALETTE.length];
    const pts = s.points.map((v, i) => [x(i), y(v)]);
    const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const area = line + " L" + pts[pts.length - 1][0].toFixed(1) + " " + (o.pad + ih) + " L" + pts[0][0].toFixed(1) + " " + (o.pad + ih) + " Z";
    paths += '<defs><linearGradient id="lg' + si + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + color + '" stop-opacity=".34"/><stop offset="100%" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#lg' + si + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    pts.forEach((p) => { paths += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.8" fill="' + color + '"/>'; });
  });
  let ticks = "";
  labels.forEach((l, i) => {
    ticks += '<text x="' + x(i).toFixed(1) + '" y="' + (o.h - 6) + '" text-anchor="middle" font-size="10.5" fill="currentColor" opacity=".55">' + esc(l) + "</text>";
  });
  const maxLabel = '<text x="' + (o.pad - 6) + '" y="' + (o.pad + 4) + '" text-anchor="end" font-size="10" fill="currentColor" opacity=".45">' + esc(o.money ? fmtMoney(max, true) : fmtNum(max)) + "</text>";
  return svgEl(o.w, o.h, g + paths + ticks + maxLabel, 'style="color:var(--muted)"');
}

function barChart(labels, series, opts) {
  const o = Object.assign({ h: 190, money: true }, opts || {});
  const w = 560, pad = 26;
  const all = series.flatMap((s) => s.points);
  if (!all.length) return '<div class="chart-empty">' + esc(t("common.no_data")) + "</div>";
  const max = Math.max.apply(null, all.concat([1]));
  const iw = w - pad * 2, ih = o.h - pad * 2 - 10;
  const group = iw / Math.max(labels.length, 1);
  const bw = Math.min(26, (group * 0.62) / series.length);
  let out = "";
  for (let i = 0; i <= 3; i++) {
    const gy = pad + (ih / 3) * i;
    out += '<line x1="' + pad + '" y1="' + gy + '" x2="' + (w - pad) + '" y2="' + gy + '" stroke="currentColor" stroke-opacity=".09"/>';
  }
  labels.forEach((l, i) => {
    const cx = pad + group * i + group / 2;
    series.forEach((s, si) => {
      const v = s.points[i] || 0;
      const bh = (v / max) * ih;
      const bx = cx - (series.length * bw) / 2 + si * bw;
      out += '<rect x="' + bx.toFixed(1) + '" y="' + (pad + ih - bh).toFixed(1) + '" width="' + (bw - 3).toFixed(1) + '" height="' + Math.max(bh, 1).toFixed(1) +
        '" rx="4" fill="' + (s.color || PALETTE[si % PALETTE.length]) + '" opacity="' + (si === 0 ? ".95" : ".62") + '"/>';
    });
    out += '<text x="' + cx.toFixed(1) + '" y="' + (o.h - 6) + '" text-anchor="middle" font-size="10.5" fill="currentColor" opacity=".55">' + esc(l) + "</text>";
  });
  return svgEl(w, o.h, out, 'style="color:var(--muted)"');
}

function donutChart(data, opts) {
  const o = Object.assign({ size: 168, thickness: 18, center: "" }, opts || {});
  const total = data.reduce((a, b) => a + b.value, 0);
  const r = (o.size - o.thickness) / 2, c = o.size / 2, circ = 2 * Math.PI * r;
  if (!total) return '<div class="chart-empty">' + esc(t("common.no_data")) + "</div>";
  let off = 0, out = '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".08" stroke-width="' + o.thickness + '"/>';
  data.forEach((d, i) => {
    const frac = d.value / total;
    const dash = frac * circ;
    out += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + (d.color || PALETTE[i % PALETTE.length]) + '" stroke-width="' + o.thickness +
      '" stroke-dasharray="' + dash.toFixed(2) + " " + (circ - dash).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) +
      '" transform="rotate(-90 ' + c + " " + c + ')" stroke-linecap="butt"/>';
    off += dash;
  });
  out += '<text x="' + c + '" y="' + (c - 2) + '" text-anchor="middle" font-size="19" font-weight="700" fill="currentColor" style="color:var(--text)">' + esc(o.center || fmtNum(total)) + "</text>";
  out += '<text x="' + c + '" y="' + (c + 15) + '" text-anchor="middle" font-size="10" fill="currentColor" opacity=".55">' + esc(o.sub || "") + "</text>";
  return '<svg viewBox="0 0 ' + o.size + " " + o.size + '" width="' + o.size + '" height="' + o.size + '" style="color:var(--muted)">' + out + "</svg>";
}

function sparkline(points, color) {
  if (!points || !points.length) return "";
  const w = 120, h = 34;
  const max = Math.max.apply(null, points), min = Math.min.apply(null, points);
  const span = (max - min) || 1;
  const d = points.map((v, i) => (i ? "L" : "M") + ((i / (points.length - 1)) * w).toFixed(1) + " " + (h - ((v - min) / span) * (h - 6) - 3).toFixed(1)).join(" ");
  return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" width="100%" height="' + h + '" preserveAspectRatio="none">' +
    '<path d="' + d + '" fill="none" stroke="' + (color || "#7545E8") + '" stroke-width="1.8" stroke-linecap="round"/></svg>';
}

function legend(items) {
  return '<div class="legend">' + items.map((it, i) => '<span><i style="background:' + (it.color || PALETTE[i % PALETTE.length]) + '"></i>' + esc(it.label) + "</span>").join("") + "</div>";
}

function hbarList(rows) {
  const max = Math.max.apply(null, rows.map((r) => r.value).concat([1]));
  return '<div class="stack" style="gap:11px">' + rows.map((r) => (
    '<div><div class="row-between" style="font-size:12.5px;margin-bottom:5px"><span>' + esc(r.label) + '</span><span class="num muted">' + esc(r.display || fmtNum(r.value)) + "</span></div>" +
    '<div class="prog"><span style="width:' + Math.max(2, (r.value / max) * 100).toFixed(1) + "%;background:" + (r.color || "linear-gradient(90deg,var(--violet),var(--cyan))") + '"></span></div></div>'
  )).join("") + "</div>";
}

/* ---- or.js ---- */
const OR = (function () {
  const EPS = 1e-9;

  function simplex(cIn, AIn, bIn, signsIn) {
    const n = cIn.length, m = AIn.length;
    const A = AIn.map((r) => r.slice());
    const b = bIn.slice();
    const signs = signsIn.slice();
    for (let i = 0; i < m; i++) {
      if (b[i] < 0) { for (let j = 0; j < n; j++) A[i][j] = -A[i][j]; b[i] = -b[i]; signs[i] = signs[i] === "<=" ? ">=" : signs[i] === ">=" ? "<=" : "="; }
    }
    let cols = n; const slackCol = [], artCol = [];
    for (let i = 0; i < m; i++) {
      if (signs[i] === "<=") { slackCol[i] = cols++; }
      else if (signs[i] === ">=") { slackCol[i] = cols++; }
      else { slackCol[i] = -1; }
    }
    for (let i = 0; i < m; i++) { if (signs[i] === ">=" || signs[i] === "=") { artCol[i] = cols++; } else { artCol[i] = -1; } }
    const total = cols;
    const T = [];
    const basis = [];
    for (let i = 0; i < m; i++) {
      const row = new Array(total + 1).fill(0);
      for (let j = 0; j < n; j++) row[j] = A[i][j];
      if (signs[i] === "<=") row[slackCol[i]] = 1;
      if (signs[i] === ">=") row[slackCol[i]] = -1;
      if (artCol[i] > -1) { row[artCol[i]] = 1; basis[i] = artCol[i]; }
      else basis[i] = slackCol[i];
      row[total] = b[i];
      T.push(row);
    }
    const isArt = (j) => artCol.indexOf(j) > -1;

    function pivot(pr, pc) {
      const pv = T[pr][pc];
      for (let j = 0; j <= total; j++) T[pr][j] /= pv;
      for (let i = 0; i < m; i++) {
        if (i === pr) continue;
        const f = T[i][pc];
        if (Math.abs(f) > 1e-14) for (let j = 0; j <= total; j++) T[i][j] -= f * T[pr][j];
      }
      basis[pr] = pc;
    }
    function reduced(cost) {
      const d = new Array(total).fill(0);
      for (let j = 0; j < total; j++) {
        let z = 0;
        for (let i = 0; i < m; i++) z += cost[basis[i]] * T[i][j];
        d[j] = cost[j] - z;
      }
      return d;
    }
    function run(cost) {
      for (let iter = 0; iter < 500; iter++) {
        const d = reduced(cost);
        let enter = -1;
        for (let j = 0; j < total; j++) { if (d[j] > 1e-8) { enter = j; break; } } // Bland
        if (enter === -1) return "optimal";
        let leave = -1, best = Infinity;
        for (let i = 0; i < m; i++) {
          if (T[i][enter] > 1e-9) {
            const ratio = T[i][total] / T[i][enter];
            if (ratio < best - 1e-12 || (Math.abs(ratio - best) <= 1e-12 && basis[i] < basis[leave])) { best = ratio; leave = i; }
          }
        }
        if (leave === -1) return "unbounded";
        pivot(leave, enter);
      }
      return "iterlimit";
    }

    const c1 = new Array(total).fill(0);
    for (let j = 0; j < total; j++) if (isArt(j)) c1[j] = -1;
    const st1 = run(c1);
    let infeasible = false;
    if (st1 === "unbounded") infeasible = true;
    else {
      let val = 0;
      for (let i = 0; i < m; i++) val += c1[basis[i]] * T[i][total];
      if (val < -1e-7) infeasible = true;
    }
    if (infeasible) return { status: "infeasible" };
    for (let i = 0; i < m; i++) {
      if (isArt(basis[i])) {
        let pc = -1;
        for (let j = 0; j < total; j++) if (!isArt(j) && Math.abs(T[i][j]) > 1e-9) { pc = j; break; }
        if (pc > -1) pivot(i, pc);
      }
    }
    const c2 = new Array(total).fill(0);
    for (let j = 0; j < n; j++) c2[j] = cIn[j];
    for (let j = 0; j < total; j++) if (isArt(j)) c2[j] = -1e7; // keep them out
    const st2 = run(c2);
    if (st2 === "unbounded") return { status: "unbounded" };
    const x = new Array(n).fill(0);
    for (let i = 0; i < m; i++) if (basis[i] < n) x[basis[i]] = Math.max(0, T[i][total]);
    let z = 0; for (let j = 0; j < n; j++) z += cIn[j] * x[j];
    return { status: "optimal", x, z, basis: basis.slice() };
  }

  function hungarian(costIn) {
    let a = costIn.map((r) => r.slice());
    let transposed = false;
    if (a.length > a[0].length) { a = a[0].map((_, j) => a.map((r) => r[j])); transposed = true; }
    const n = a.length, m = a[0].length;
    const INF = 1e12;
    const u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), p = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0;
      const minv = new Array(m + 1).fill(INF), used = new Array(m + 1).fill(false);
      do {
        used[j0] = true;
        const i0 = p[j0]; let delta = INF, j1 = 0;
        for (let j = 1; j <= m; j++) if (!used[j]) {
          const cur = a[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        for (let j = 0; j <= m; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else { minv[j] -= delta; } }
        j0 = j1;
      } while (p[j0] !== 0);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const res = new Array(n).fill(-1);
    for (let j = 1; j <= m; j++) if (p[j]) res[p[j] - 1] = j - 1;
    if (transposed) {
      const out = new Array(m).fill(-1);
      res.forEach((j, i) => { if (j > -1) out[j] = i; });
      return { assign: out, transposed: true };
    }
    return { assign: res, transposed: false };
  }

  function transport(supply, demand, cost) {
    const S = supply.reduce((a, b) => a + b, 0), D = demand.reduce((a, b) => a + b, 0);
    if (S + 1e-9 < D) return { status: "infeasible", supply: S, demand: D };
    const I = supply.length, J = demand.length;
    const c = [];
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) c.push(-cost[i][j]); // minimize => negate
    const A = [], b = [], signs = [];
    for (let i = 0; i < I; i++) { // supply
      const row = [];
      for (let a = 0; a < I; a++) for (let j = 0; j < J; j++) row.push(a === i ? 1 : 0);
      A.push(row); b.push(supply[i]); signs.push("<=");
    }
    for (let j = 0; j < J; j++) { // demand
      const row = [];
      for (let i = 0; i < I; i++) for (let bcol = 0; bcol < J; bcol++) row.push(bcol === j ? 1 : 0);
      A.push(row); b.push(demand[j]); signs.push(">=");
    }
    const r = simplex(c, A, b, signs);
    if (r.status !== "optimal") return { status: r.status, supply: S, demand: D };
    const alloc = [];
    let k = 0;
    for (let i = 0; i < I; i++) { const row = []; for (let j = 0; j < J; j++) row.push(Math.max(0, r.x[k++])); alloc.push(row); }
    return { status: "optimal", alloc, cost: -r.z, supply: S, demand: D };
  }

  function normInv(p) {
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
    const bq = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    const cc = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    let q, r;
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((cc[0] * q + cc[1]) * q + cc[2]) * q + cc[3]) * q + cc[4]) * q + cc[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((cc[0] * q + cc[1]) * q + cc[2]) * q + cc[3]) * q + cc[4]) * q + cc[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((bq[0] * r + bq[1]) * r + bq[2]) * r + bq[3]) * r + bq[4]) * r + 1);
  }

  function eoq(o) {
    const D = Math.max(0, o.demand), S = Math.max(0, o.orderCost), H = Math.max(1e-9, o.holdCost);
    const q = Math.sqrt((2 * D * S) / H);
    const orders = q > 0 ? D / q : 0;
    const total = orders * S + (q / 2) * H;
    const z = normInv(Math.min(0.999, Math.max(0.5, o.service / 100)));
    const daily = D / 365;
    const safety = z * Math.max(0, o.dev) * Math.sqrt(Math.max(0, o.lead));
    const rop = daily * Math.max(0, o.lead) + safety;
    return { q, orders, total, safety, rop, z, cycle: orders > 0 ? 365 / orders : 0 };
  }

  function cpm(activities) {
    const byId = {}; activities.forEach((a) => { byId[a.id] = a; });
    const indeg = {}; const succ = {};
    activities.forEach((a) => { indeg[a.id] = (a.pred || []).length; succ[a.id] = succ[a.id] || []; });
    activities.forEach((a) => (a.pred || []).forEach((p) => { if (byId[p]) (succ[p] = succ[p] || []).push(a.id); }));
    const order = []; const q = activities.filter((a) => indeg[a.id] === 0).map((a) => a.id);
    while (q.length) { const id = q.shift(); order.push(id); (succ[id] || []).forEach((s) => { indeg[s]--; if (indeg[s] === 0) q.push(s); }); }
    if (order.length !== activities.length) return { status: "cycle" };
    const es = {}, ef = {}, ls = {}, lf = {}, floatv = {};
    order.forEach((id) => {
      const a = byId[id];
      const start = (a.pred || []).reduce((mx, p) => (byId[p] ? Math.max(mx, ef[p] || 0) : mx), 0);
      es[id] = start; ef[id] = start + Number(a.dur || 0);
    });
    const projectEnd = Math.max.apply(null, Object.values(ef).concat([0]));
    order.slice().reverse().forEach((id) => {
      const s = succ[id] || [];
      lf[id] = s.length ? Math.min.apply(null, s.map((x) => ls[x])) : projectEnd;
      ls[id] = lf[id] - Number(byId[id].dur || 0);
      floatv[id] = ls[id] - es[id];
    });
    const critical = order.filter((id) => Math.abs(floatv[id]) < 1e-9);
    return { status: "ok", es, ef, ls, lf, float: floatv, projectEnd, critical, order };
  }

  function forecast(series, periods) {
    const n = series.length;
    if (n < 4) return { status: "short" };
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sx += i; sy += series[i]; sxx += i * i; sxy += i * series[i]; }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    const a = (sy - b * sx) / n;
    const trend = series.map((_, i) => a + b * i);
    const seasonal = new Array(12).fill(1);
    let seasonalityUsed = false;
    if (n >= 12) {
      const sums = new Array(12).fill(0), counts = new Array(12).fill(0);
      series.forEach((v, i) => { const m = i % 12; const tr = trend[i] || 1; if (tr > 1e-9) { sums[m] += v / tr; counts[m]++; } });
      const raw = sums.map((s, i) => (counts[i] ? s / counts[i] : 1));
      const mean = raw.reduce((x, y) => x + y, 0) / 12;
      for (let i = 0; i < 12; i++) seasonal[i] = mean > 0 ? raw[i] / mean : 1;
      seasonalityUsed = true;
    }
    const fitted = series.map((v, i) => trend[i] * seasonal[i % 12]);
    let err = 0, cnt = 0, mad = 0;
    series.forEach((v, i) => { if (Math.abs(v) > 1e-9) { err += Math.abs((v - fitted[i]) / v); cnt++; } mad += Math.abs(v - fitted[i]); });
    const mape = cnt ? (err / cnt) * 100 : 0;
    const out = [];
    for (let k = 1; k <= periods; k++) out.push(Math.max(0, (a + b * (n - 1 + k)) * seasonal[(n - 1 + k) % 12]));
    return { status: "ok", slope: b, intercept: a, fitted, forecast: out, mape, mad: mad / n, seasonalityUsed, seasonal };
  }

  function queue(lambda, mu) {
    if (mu <= lambda) return { status: "invalid" };
    const rho = lambda / mu;
    const Lq = (rho * rho) / (1 - rho);
    const L = lambda / (mu - lambda);
    const Wq = Lq / lambda;      // hours
    const W = L / lambda;        // hours
    return { status: "ok", rho, Lq, L, Wq: Wq * 60, W: W * 60, p0: 1 - rho, emptyP: 1 - rho };
  }

  function knapsack(weights, values, capacity) {
    const n = weights.length;
    if (!n || capacity < 0) return { status: "invalid" };
    for (let i = 0; i < n; i++) if (weights[i] < 0 || values[i] < 0) return { status: "invalid" };
    const cap = Math.floor(capacity);
    const best = new Array(cap + 1).fill(0);
    const take = [];
    for (let i = 0; i <= cap; i++) take.push(new Array(n).fill(false));
    for (let i = 0; i < n; i++) {
      const w = Math.floor(weights[i]);
      for (let c = cap; c >= w; c--) {
        const cand = best[c - w] + values[i];
        if (cand > best[c] + EPS) {
          best[c] = cand;
          for (let k = 0; k < n; k++) take[c][k] = take[c - w][k];
          take[c][i] = true;
        }
      }
    }
    const chosen = [];
    for (let i = 0; i < n; i++) if (take[cap][i]) chosen.push(i);
    const weight = chosen.reduce((a, i) => a + weights[i], 0);
    const A = [weights.slice(), new Array(n).fill(1)];
    const b = [capacity, n];
    const lp = simplex(values.slice(), A, b, ["<=", "<="]);
    const lpBound = lp.status === "optimal" ? lp.z : null;
    return {
      status: "ok", chosen, value: best[cap], weight,
      lpBound, gap: lpBound === null ? null : Math.max(0, lpBound - best[cap])
    };
  }

  function zeroSum(payoff) {
    const rows = payoff.length, cols = payoff[0] ? payoff[0].length : 0;
    if (!rows || !cols) return { status: "invalid" };
    let min = Infinity;
    for (const r of payoff) for (const v of r) if (v < min) min = v;
    const k = min <= 0 ? -min + 1 : 0;           // shift so every entry is positive
    const M = payoff.map((r) => r.map((v) => v + k));
    const solve = (mat) => {                       // maximin LP over the row player
      const nR = mat.length, nC = mat[0].length;
      const c = new Array(nR).fill(0).concat([1]);
      const A = [], b = [], signs = [];
      for (let j = 0; j < nC; j++) {
        const row = [];
        for (let i = 0; i < nR; i++) row.push(-mat[i][j]);
        row.push(1);
        A.push(row); b.push(0); signs.push("<=");
      }
      A.push(new Array(nR).fill(1).concat([0])); b.push(1); signs.push("=");
      return simplex(c, A, b, signs);
    };
    const r = solve(M);
    const t = M[0].map((_, j) => M.map((row) => row[j]));   // transpose for the column player
    const cRes = solve(t);
    if (r.status !== "optimal" || cRes.status !== "optimal") return { status: r.status === "optimal" ? cRes.status : r.status };
    const pSum = r.x.slice(0, rows).reduce((a, v) => a + v, 0) || 1;
    const qSum = cRes.x.slice(0, cols).reduce((a, v) => a + v, 0) || 1;
    const rowMixed = r.x.slice(0, rows).map((v) => v / pSum);
    const colMixed = cRes.x.slice(0, cols).map((v) => v / qSum);
    const value = r.z - k;
    const check = rowMixed.reduce((a, p, i) => a + p * payoff[i].reduce((s2, v, j) => s2 + colMixed[j] * v, 0), 0);
    return { status: "ok", value, rowMixed, colMixed, check, saddle: rows === 1 || cols === 1 };
  }

  function decision(payoff, probs) {
    const rows = payoff.length, cols = payoff[0] ? payoff[0].length : 0;
    if (!rows || !cols || probs.length !== cols) return { status: "invalid" };
    const total = probs.reduce((a, v) => a + v, 0);
    if (Math.abs(total - 1) > 1e-6 || probs.some((v) => v < 0)) return { status: "invalid" };
    const emv = payoff.map((r) => r.reduce((a, v, j) => a + v * probs[j], 0));
    let best = 0;
    for (let i = 1; i < rows; i++) if (emv[i] > emv[best] + EPS) best = i;
    const colMax = [];
    for (let j = 0; j < cols; j++) colMax.push(Math.max.apply(null, payoff.map((r) => r[j])));
    const withPerfect = colMax.reduce((a, v, j) => a + v * probs[j], 0);
    const regrets = payoff.map((r) => r.map((v, j) => colMax[j] - v));
    const rowRegret = regrets.map((r) => Math.max.apply(null, r));
    let minimax = 0;
    for (let i = 1; i < rows; i++) if (rowRegret[i] < rowRegret[minimax] - EPS) minimax = i;
    return { status: "ok", emv, best, evpi: Math.max(0, withPerfect - emv[best]), withPerfect, regrets, rowRegret, minimax };
  }

  function simulate(trials, base, sd, seed) {
    const n = Math.max(1, Math.floor(trials));
    if (!isFinite(base) || !isFinite(sd) || sd < 0) return { status: "invalid" };
    let s = (seed || 12345) >>> 0;
    const uni = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
    const norm = () => { const u = uni(), v = uni(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const out = [];
    for (let i = 0; i < n; i++) out.push(base + sd * norm());
    out.sort((a, b) => a - b);
    const mean = out.reduce((a, v) => a + v, 0) / n;
    const q = (p) => out[Math.min(n - 1, Math.max(0, Math.floor(p * n)))];
    const loss = out.filter((v) => v < 0).length / n;
    return { status: "ok", trials: n, mean, p10: q(0.1), p50: q(0.5), p90: q(0.9), worst: out[0], best: out[n - 1], lossProb: loss };
  }

  function shortestPath(nodeCount, edges, source, sink) {
    if (!nodeCount || !edges.length) return { status: "invalid" };
    const dist = new Array(nodeCount).fill(Infinity), prev = new Array(nodeCount).fill(-1);
    dist[source] = 0;
    for (let it = 0; it < nodeCount - 1; it++) {
      let changed = false;
      for (const e of edges) {
        const [u, v, w] = e;
        if (dist[u] < Infinity && dist[u] + w < dist[v] - EPS) { dist[v] = dist[u] + w; prev[v] = u; changed = true; }
        if (e[3] !== "directed" && dist[v] < Infinity && dist[v] + w < dist[u] - EPS) { dist[u] = dist[v] + w; prev[u] = v; changed = true; }
      }
      if (!changed) break;
    }
    if (dist[sink] === Infinity) return { status: "unreachable" };
    const path = [];
    let cur = sink;
    while (cur !== -1 && path.length <= nodeCount) { path.unshift(cur); cur = prev[cur]; }
    return { status: "ok", cost: dist[sink], path };
  }

  function maxFlow(nodeCount, edges, source, sink) {
    if (!nodeCount || !edges.length) return { status: "invalid" };
    const cap = [];
    for (let i = 0; i < nodeCount; i++) cap.push(new Array(nodeCount).fill(0));
    for (const [u, v, w] of edges) cap[u][v] += w;
    let flow = 0;
    for (let guard = 0; guard < 500; guard++) {
      const prev = new Array(nodeCount).fill(-1);
      const queue = [source]; prev[source] = source;
      while (queue.length) {
        const u = queue.shift();
        for (let v = 0; v < nodeCount; v++) {
          if (prev[v] === -1 && cap[u][v] > EPS) { prev[v] = u; queue.push(v); }
        }
      }
      if (prev[sink] === -1) break;
      let bottleneck = Infinity;
      for (let v = sink; v !== source; v = prev[v]) bottleneck = Math.min(bottleneck, cap[prev[v]][v]);
      for (let v = sink; v !== source; v = prev[v]) { cap[prev[v]][v] -= bottleneck; cap[v][prev[v]] += bottleneck; }
      flow += bottleneck;
    }
    const reach = new Array(nodeCount).fill(false);
    const stack = [source]; reach[source] = true;
    while (stack.length) {
      const u = stack.pop();
      for (let v = 0; v < nodeCount; v++) if (!reach[v] && cap[u][v] > EPS) { reach[v] = true; stack.push(v); }
    }
    const cut = [];
    for (let u = 0; u < nodeCount; u++) if (reach[u]) for (let v = 0; v < nodeCount; v++) if (!reach[v] && edges.some((e) => e[0] === u && e[1] === v)) cut.push([u, v]);
    return { status: "ok", flow, reach, minCut: cut };
  }

  return { simplex, hungarian, transport, eoq, cpm, forecast, queue, normInv, knapsack, zeroSum, decision, simulate, shortestPath, maxFlow };
})();
if (typeof module !== "undefined") module.exports = OR;

/* ---- app.js ---- */

const DEPTS = {
  pm: { ar: "إدارة المشروعات", en: "PMO" }, eng: { ar: "الهندسة", en: "Engineering" },
  design: { ar: "التصميم", en: "Design" }, data: { ar: "البيانات", en: "Data" },
  fin: { ar: "المالية", en: "Finance" }, sales: { ar: "المبيعات", en: "Sales" },
  people: { ar: "الموارد البشرية", en: "People" }, marketing: { ar: "التسويق", en: "Marketing" },
  ops: { ar: "العمليات", en: "Operations" }
};
const EXP_CATS = {
  salaries: { ar: "رواتب", en: "Salaries" }, rent: { ar: "إيجار", en: "Rent" },
  software: { ar: "برمجيات", en: "Software" }, marketing: { ar: "تسويق", en: "Marketing" },
  hardware: { ar: "أجهزة", en: "Hardware" }, travel: { ar: "سفر", en: "Travel" },
  services: { ar: "خدمات", en: "Services" }
};
const STAGES = ["new", "contacted", "qualified", "proposal", "won", "lost"];
const STAGE_BADGE = { new: "b-muted", contacted: "b-info", qualified: "b-cyan", proposal: "b-violet", won: "b-ok", lost: "b-danger" };
const PROJ_BADGE = { planning: "b-muted", active: "b-info", at_risk: "b-warn", done: "b-ok" };
const TASK_BADGE = { todo: "b-muted", doing: "b-info", review: "b-violet", done: "b-ok" };
const PRI_BADGE = { low: "b-muted", medium: "b-info", high: "b-warn", urgent: "b-danger" };
const INV_BADGE = { draft: "b-muted", sent: "b-info", paid: "b-ok", overdue: "b-danger" };
const UI = { calMonth: "", calDay: "", taskQ: "", taskStatus: "all", taskPriority: "all", taskOverdue: false, taskProject: "all", crmQ: "", invStatus: "all" };
const OR_STATE = {};

const SCHEMAS = {
  customers: {
    coll: "customers", prefix: "cus", titleKey: "crm.new_customer", editKey: "crm.customer",
    fields: [
      { k: "name", labelKey: "crm.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "crm.f.nameEn", type: "text" },
      { k: "company", labelKey: "crm.f.company", type: "text" },
      { k: "email", labelKey: "crm.f.email", type: "text" },
      { k: "phone", labelKey: "crm.f.phone", type: "text" },
      { k: "segment", labelKey: "crm.f.segment", type: "select", opts: ["enterprise", "smb", "startup", "individual"], optPrefix: "crm.seg." },
      { k: "owner", labelKey: "crm.f.owner", type: "text" },
      { k: "value", labelKey: "crm.f.value", type: "number" },
      { k: "since", labelKey: "crm.f.since", type: "date" }
    ]
  },
  leads: {
    coll: "leads", prefix: "led", titleKey: "crm.new_lead", editKey: "crm.lead",
    fields: [
      { k: "name", labelKey: "crm.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "crm.f.nameEn", type: "text" },
      { k: "company", labelKey: "crm.f.company", type: "text" },
      { k: "value", labelKey: "crm.f.value", type: "number" },
      { k: "stage", labelKey: "crm.f.stage", type: "select", opts: STAGES, optPrefix: "crm.stage." },
      { k: "probability", labelKey: "crm.f.probability", type: "number" },
      { k: "source", labelKey: "crm.f.source", type: "text" },
      { k: "owner", labelKey: "crm.f.owner", type: "text" },
      { k: "due", labelKey: "common.due", type: "date" }
    ]
  },
  projects: {
    coll: "projects", prefix: "prj", titleKey: "proj.new", editKey: "proj.title",
    fields: [
      { k: "name", labelKey: "proj.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "proj.f.nameEn", type: "text" },
      { k: "client", labelKey: "proj.f.client", type: "text" },
      { k: "manager", labelKey: "proj.f.manager", type: "text" },
      { k: "start", labelKey: "proj.f.start", type: "date" },
      { k: "end", labelKey: "proj.f.end", type: "date" },
      { k: "budget", labelKey: "proj.f.budget", type: "number" },
      { k: "spent", labelKey: "proj.f.spent", type: "number" },
      { k: "status", labelKey: "common.status", type: "select", opts: ["planning", "active", "at_risk", "done"], optPrefix: "proj.status." }
    ]
  },
  tasks: {
    coll: "tasks", prefix: "tsk", titleKey: "task.new", editKey: "task.title",
    fields: [
      { k: "title", labelKey: "task.f.title", type: "text", req: true },
      { k: "projectId", labelKey: "task.f.project", type: "selectDynamic", source: "projects" },
      { k: "assignee", labelKey: "task.f.assignee", type: "selectDynamic", source: "employees" },
      { k: "start", labelKey: "proj.f.start", type: "date" },
      { k: "due", labelKey: "task.f.due", type: "date" },
      { k: "status", labelKey: "task.f.status", type: "select", opts: ["todo", "doing", "review", "done"], optPrefix: "task.status." },
      { k: "priority", labelKey: "task.f.priority", type: "select", opts: ["low", "medium", "high", "urgent"], optPrefix: "task.pri." },
      { k: "desc", labelKey: "task.f.desc", type: "textarea" }
    ]
  },
  notes: {
    coll: "notes", prefix: "note", titleKey: "kn.new", editKey: "kn.title",
    fields: [
      { k: "title", labelKey: "kn.f.title", type: "text", req: true },
      { k: "tags", labelKey: "kn.f.tags", type: "text" },
      { k: "link", labelKey: "kn.f.link", type: "text" },
      { k: "body", labelKey: "kn.f.body", type: "textarea" }
    ]
  },
  appointments: {
    coll: "appointments", prefix: "apt", titleKey: "cal.new", editKey: "cal.new",
    fields: [
      { k: "title", labelKey: "cal.f.title", type: "text", req: true },
      { k: "date", labelKey: "cal.f.date", type: "date", req: true },
      { k: "start", labelKey: "cal.f.start", type: "text", req: true },
      { k: "end", labelKey: "cal.f.end", type: "text", req: true },
      { k: "withWho", labelKey: "cal.f.with", type: "text" },
      { k: "place", labelKey: "cal.f.place", type: "text" },
      { k: "notes", labelKey: "cal.f.notes", type: "textarea" }
    ]
  },
  leaves: {
    coll: "leaves", prefix: "lv", titleKey: "hr.lv.new", editKey: "hr.lv.new",
    defaults: { status: "pending", decided: "" },
    fields: [
      { k: "empId", labelKey: "hr.f.name", type: "selectDynamic", source: "employeesId" },
      { k: "type", labelKey: "hr.lv.f.type", type: "select", opts: ["annual", "sick", "unpaid"], optPrefix: "hr.lv.type." },
      { k: "from", labelKey: "hr.lv.f.from", type: "date", req: true },
      { k: "to", labelKey: "hr.lv.f.to", type: "date", req: true },
      { k: "reason", labelKey: "hr.lv.f.reason", type: "text" }
    ]
  },
  risks: {
    coll: "risks", prefix: "rsk", titleKey: "risk.new", editKey: "risk.edit",
    defaults: { status: "open", likelihood: 3, impact: 3 },
    fields: [
      { k: "title", labelKey: "risk.f.title", type: "text", req: true },
      { k: "category", labelKey: "risk.f.cat", type: "select", opts: ["fin", "ops", "legal", "cyber", "people", "market"], optPrefix: "risk.cat." },
      { k: "likelihood", labelKey: "risk.f.likelihood", type: "number" },
      { k: "impact", labelKey: "risk.f.impact", type: "number" },
      { k: "cost", labelKey: "risk.f.cost", type: "number" },
      { k: "owner", labelKey: "risk.f.owner", type: "text" },
      { k: "status", labelKey: "risk.f.status", type: "select", opts: ["open", "mitigating", "closed"], optPrefix: "risk.st." },
      { k: "mitigation", labelKey: "risk.f.mitigation", type: "textarea" },
      { k: "review", labelKey: "risk.f.review", type: "date" }
    ]
  },
  automations: {
    coll: "automations", prefix: "aut", titleKey: "au.new", editKey: "au.edit",
    defaults: { enabled: true, priority: "high", param: 0 },
    onSave: (c) => { const err = typeof ruleCheck === "function" ? ruleCheck(c) : ""; if (err) { toast(err, "err"); return false; } return true; },
    fields: [
      { k: "name", labelKey: "au.f.name", type: "text", req: true },
      { k: "trigger", labelKey: "au.f.trigger", type: "select", opts: ["invoice_overdue", "invoice_amount", "stock_low", "task_overdue", "leave_pending", "customer_idle", "expense_large", "project_deadline"], optPrefix: "au.tr." },
      { k: "param", labelKey: "au.f.param", type: "number" },
      { k: "action", labelKey: "au.f.action", type: "select", opts: ["create_task", "create_note", "raise_priority"], optPrefix: "au.ac." },
      { k: "title", labelKey: "au.f.title", type: "text" },
      { k: "priority", labelKey: "au.f.priority", type: "select", opts: ["low", "medium", "high", "urgent"], optPrefix: "task.pri." }
    ]
  },
  invoices: {
    coll: "invoices", prefix: "inv", titleKey: "fin.new_invoice", editKey: "fin.invoice",
    fields: [
      { k: "number", labelKey: "fin.f.number", type: "text", req: true },
      { k: "customer", labelKey: "fin.f.customer", type: "selectDynamic", source: "customers" },
      { k: "issue", labelKey: "fin.f.issue", type: "date" },
      { k: "due", labelKey: "fin.f.due", type: "date" },
      { k: "amount", labelKey: "fin.f.amount", type: "number", req: true },
      { k: "status", labelKey: "fin.f.status", type: "select", opts: ["draft", "sent", "paid", "overdue"], optPrefix: "fin.inv." }
    ]
  },
  expenses: {
    coll: "expenses", prefix: "exp", titleKey: "fin.new_expense", editKey: "fin.f.category",
    fields: [
      { k: "category", labelKey: "fin.f.category", type: "select", opts: Object.keys(EXP_CATS), optMap: "EXP_CATS" },
      { k: "vendor", labelKey: "fin.f.vendor", type: "text" },
      { k: "date", labelKey: "fin.f.date", type: "date" },
      { k: "amount", labelKey: "fin.f.amount", type: "number", req: true },
      { k: "notes", labelKey: "fin.f.notes", type: "textarea" }
    ]
  },
  employees: {
    coll: "employees", prefix: "emp", titleKey: "hr.new", editKey: "hr.f.name",
    fields: [
      { k: "name", labelKey: "hr.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "hr.f.nameEn", type: "text" },
      { k: "role", labelKey: "hr.f.role", type: "text" },
      { k: "dept", labelKey: "hr.f.dept", type: "select", opts: Object.keys(DEPTS), optMap: "DEPTS" },
      { k: "email", labelKey: "hr.f.email", type: "text" },
      { k: "salary", labelKey: "hr.f.salary", type: "number" },
      { k: "hired", labelKey: "hr.f.hired", type: "date" },
      { k: "status", labelKey: "hr.f.status", type: "select", opts: ["active", "leave", "ended"], optPrefix: "hr.status." },
      { k: "performance", labelKey: "hr.f.performance", type: "number" }
    ]
  },
  inventory: {
    coll: "inventory", prefix: "itm", titleKey: "inv.new", editKey: "inv.f.name",
    fields: [
      { k: "name", labelKey: "inv.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "inv.f.nameEn", type: "text" },
      { k: "sku", labelKey: "inv.f.sku", type: "text" },
      { k: "qty", labelKey: "inv.f.qty", type: "number" },
      { k: "reorder", labelKey: "inv.f.reorder", type: "number" },
      { k: "cost", labelKey: "inv.f.cost", type: "number" },
      { k: "price", labelKey: "inv.f.price", type: "number" },
      { k: "warehouse", labelKey: "inv.f.warehouse", type: "text" },
      { k: "supplier", labelKey: "inv.f.supplier", type: "text" },
      { k: "demand", label: "Annual demand", labelAr: "الطلب السنوي", type: "number" },
      { k: "orderCost", label: "Ordering cost", labelAr: "تكلفة الطلب", type: "number" },
      { k: "holdCost", label: "Holding cost / unit / year", labelAr: "تكلفة التخزين للوحدة/سنة", type: "number" },
      { k: "lead", label: "Lead time (days)", labelAr: "مدة التوريد (يوم)", type: "number" },
      { k: "dev", label: "Daily demand std. dev.", labelAr: "انحراف الطلب اليومي", type: "number" }
    ]
  },
  ptasks: { coll: "tasks", prefix: "pt", personal: true, titleKey: "per.new_task", editKey: "per.f.title", fields: [
      { k: "title", labelKey: "per.f.title", type: "text", req: true },
      { k: "due", labelKey: "per.f.due", type: "date" },
      { k: "done", labelKey: "per.f.done", type: "checkbox" }
    ] },
  pgoals: { coll: "goals", prefix: "goal", personal: true, titleKey: "per.new_goal", editKey: "per.f.title", fields: [
      { k: "title", labelKey: "per.f.title", type: "text", req: true },
      { k: "target", labelKey: "per.f.target", type: "number" },
      { k: "current", labelKey: "per.f.current", type: "number" },
      { k: "unit", labelKey: "per.f.unit", type: "text" },
      { k: "deadline", labelKey: "per.f.deadline", type: "date" }
    ] },
  phabits: { coll: "habits", prefix: "hab", personal: true, titleKey: "per.new_habit", editKey: "per.f.habit", fields: [
      { k: "name", labelKey: "per.f.habit", type: "text", req: true },
      { k: "nameEn", labelKey: "hr.f.nameEn", type: "text" }
    ] },
  pexpenses: { coll: "expenses", prefix: "pex", personal: true, titleKey: "per.new_expense", editKey: "per.f.category", fields: [
      { k: "category", labelKey: "per.f.category", type: "text", req: true },
      { k: "amount", labelKey: "common.amount", type: "number", req: true },
      { k: "date", labelKey: "common.date", type: "date" },
      { k: "notes", labelKey: "common.notes", type: "textarea" }
    ] }
};

const NAV = [
  { group: "nav.group.business", items: [
    { id: "dashboard", icon: "grid" }, { id: "search", icon: "search" }, { id: "notifications", icon: "bell" }, { id: "crm", icon: "users" }, { id: "projects", icon: "folder" },
    { id: "tasks", icon: "check" }, { id: "collab", icon: "users" }, { id: "calendar", icon: "clock" }, { id: "knowledge", icon: "book" }, { id: "docs", icon: "folder" }, { id: "finance", icon: "wallet" }, { id: "ledger", icon: "wallet" }, { id: "hr", icon: "briefcase" },
    { id: "inventory", icon: "box" }, { id: "contracts", icon: "briefcase" }, { id: "quality", icon: "checkCircle" }, { id: "innovation", icon: "sparkles" }, { id: "procurement", icon: "cube" }, { id: "operations", icon: "zap" }
  ] },
  { group: "nav.group.intel", items: [
    { id: "bi", icon: "bars" }, { id: "twin", icon: "cube" }, { id: "or", icon: "sigma" }, { id: "aior", icon: "sigma" }, { id: "salesagent", icon: "trend" }, { id: "knowledgeagent", icon: "book" }, { id: "opsagent", icon: "activity" }, { id: "portal", icon: "external" }, { id: "integrations", icon: "layers" }, { id: "workforce", icon: "users" }, { id: "industry", icon: "layers" }, { id: "esg", icon: "globe" }, { id: "globalbi", icon: "globe" }, { id: "competitive", icon: "gauge" }, { id: "eco", icon: "layers" }, { id: "planner", icon: "bars" }, { id: "nlp", icon: "trend" }, { id: "ai", icon: "sparkles" }, { id: "intel", icon: "users" }, { id: "risk", icon: "shield" }, { id: "strategy", icon: "bars" }, { id: "mining", icon: "activity" }, { id: "automation", icon: "zap" }, { id: "workflow", icon: "layers" }, { id: "events", icon: "globe" }
  ] },
  { group: "nav.group.personal", items: [{ id: "personal", icon: "heart" }, { id: "pcal", icon: "calendar" }, { id: "learning", icon: "book" }, { id: "story", icon: "sparkles" }] },
  { group: "nav.group.system", items: [{ id: "plans", icon: "wallet" }, { id: "continuity", icon: "shield" }, { id: "companies", icon: "briefcase" }, { id: "holding", icon: "layers" }, { id: "team", icon: "users" }, { id: "api", icon: "layers" }, { id: "security", icon: "shield" }, { id: "settings", icon: "settings" }] }
];

function route() {
  const h = (location.hash || "#/dashboard").replace(/^#\/?/, "");
  const parts = h.split("/").filter(Boolean);
  return { name: parts[0] || "dashboard", p1: parts[1] || "", p2: parts[2] || "" };
}

const MODULE_STATE = {
  dashboard: "complete", crm: "complete", tasks: "complete", or: "complete",
  personal: "complete", settings: "complete", calendar: "limited", knowledge: "limited",
  projects: "limited", finance: "limited", hr: "limited", inventory: "limited",
  ai: "limited", automation: "limited", risk: "complete", intel: "complete", bi: "complete", twin: "complete"
, ledger: "limited", search: "complete", notifications: "limited", plans: "complete", continuity: "complete", story: "limited", team: "complete", pcal: "complete", docs: "complete", companies: "complete", holding: "complete", operations: "complete", strategy: "complete", learning: "complete", workflow: "complete", mining: "complete", nlp: "complete", security: "complete", api: "complete", planner: "complete", contracts: "complete", quality: "complete", innovation: "complete", procurement: "complete", aior: "complete", salesagent: "complete", knowledgeagent: "complete", opsagent: "complete", portal: "complete", integrations: "limited", events: "complete", collab: "complete", workforce: "complete", industry: "complete", esg: "complete", globalbi: "complete", competitive: "complete", eco: "complete" };
function moduleNote(name) {
  if (!nxStarted()) return "";
  const st = MODULE_STATE[name];
  if (!st) return "";
  const ic = st === "complete" ? "checkCircle" : st === "limited" ? "alert" : "info";
  const label = t(st === "complete" ? "note.complete" : st === "limited" ? "note.limited" : "note.server");
  const text = t("note." + name);
  if (!text || text === "note." + name) return "";
  return '<div class="modnote modnote-' + st + '">' + icon(ic, 14) +
    "<b>" + esc(label) + "</b><span>" + esc(text) + "</span></div>";
}

function shellHTML() {
  const r = route();
  const planMods = (typeof DB !== "undefined" && DB.data && DB.data.plan && DB.data.plan.modules) || null;
  const nav = NAV.map((g) => '<div class="nav-group"><div class="nav-group-label">' + esc(t(g.group)) + "</div>" +
    g.items.map((it) => {
      const active = r.name === it.id ? " is-active" : "";
      const locked = !!planMods && planMods.indexOf(it.id) === -1;
      return '<a class="nav-item' + active + '" href="#/' + it.id + '" data-nav="' + it.id + '"' + (active ? ' aria-current="page"' : "") + ">" + icon(it.icon, 17) +
        "<span>" + esc(t("nav." + it.id)) + "</span>" + (it.soon ? '<span class="soon">' + esc(t("common.soon")) + "</span>" : "") +
        (locked ? '<span class="soon">' + esc(L("مش في خطتك", "Not in plan")) + "</span>" : "") + "</a>";
    }).join("") + "</div>").join("");
  return '<a class="skip-link" href="#page" data-act="skip">' + esc(L("تخطّي إلى المحتوى", "Skip to content")) + "</a>" + '<div class="app">' +
    '<aside class="sidebar" id="sidebar">' +
      '<a class="brand" href="index.html"><span class="brand-mark"></span><span>NEXORA</span></a>' +
      nav +
      '<div class="sidebar-foot">' + esc(t("app.os")) + "<br>" + esc(t("app.demo_notice")) + "</div>" +
    "</aside>" +
    '<div class="scrim" id="scrim" data-act="closemenu"></div>' +
    '<div class="main">' +
      '<header class="topbar">' +
        '<button class="icon-btn menu-btn" data-act="menu" aria-label="' + esc(L("القائمة", "Menu")) + '">' + icon("menu") + "</button>" +
        '<div class="gsearch"><span class="gsearch-ic">' + icon("search", 17) + "</span>" +
          '<input class="input" id="gsearch" type="search" placeholder="' + esc(t("top.search")) + '" autocomplete="off">' +
          '<div class="gsearch-results hide" id="gresults"></div></div>' +
        '<div class="topbar-actions">' +
          '<button class="icon-btn" data-act="lang" title="' + esc(t("common.language")) + '" aria-label="' + esc(t("common.language")) + '">' + icon("globe", 17) + "</button>" +
          '<button class="icon-btn" data-act="theme" title="' + esc(t("common.theme")) + '" aria-label="' + esc(t("common.theme")) + '">' + icon(APP.theme === "dark" ? "sun" : "moon", 17) + "</button>" +
          '<div class="bell"><button class="icon-btn" data-act="bell" aria-label="' + esc(t("top.notifications")) + '">' + icon("bell", 17) +
            '<span class="dot-badge" id="bellCount">0</span></button><div class="popover hide" id="bellPop"></div></div>' +
          '<div class="avatar">N</div>' +
        "</div>" +
      "</header>" +
      '<main class="page" id="page" tabindex="-1"></main>' +
    "</div></div>";
}

function dataTable(cols, rows, opts) {
  const o = opts || {};
  if (!rows.length) return emptyState(o.empty || t("common.no_data"), o.emptyHint, o.icon);
  return '<div class="table-wrap"><table class="tbl"><thead><tr>' +
    cols.map((c) => '<th' + (c.align === "end" ? ' style="text-align:end"' : "") + ">" + esc(c.label) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + cols.map((c) => '<td' + (c.align === "end" ? ' style="text-align:end"' : "") + ">" + c.render(r) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table></div>";
}
function rowActions(schema, id) {
  return '<div class="t-actions">' +
    '<button class="btn-quiet" data-act="edit" data-schema="' + schema + '" data-id="' + id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 15) + "</button>" +
    '<button class="btn-quiet" data-act="del" data-schema="' + schema + '" data-id="' + id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 15) + "</button></div>";
}
function fieldLabel(f) { return f.labelKey ? t(f.labelKey) : (isAr() ? (f.labelAr || f.label) : f.label); }
function optionsFor(f) {
  if (f.type === "selectDynamic") {
    const src = f.source;
    if (src === "projects") return [["", "—"]].concat(DB.data.projects.map((p) => [p.id, pick(p, "name")]));
    if (src === "customers") return [["", "—"]].concat(DB.data.customers.map((c) => [c.name, pick(c, "name")]));
    if (src === "employees") return [["", "—"]].concat(DB.data.employees.map((e) => [e.name, pick(e, "name")]));
    if (src === "studyPlans") return [["", "—"]].concat(((DB.personal && DB.personal.studyPlans) || []).map((p) => [p.id, p.title || p.id]));
    if (src === "objectives") return [["", "—"]].concat((DB.data.objectives || []).map((o) => [o.id, o.title || o.id]));
    if (src === "employeesId") return [["", "—"]].concat(DB.data.employees.map((e) => [e.id, pick(e, "name")]));
    return [];
  }
  const map = f.optMap === "DEPTS" ? DEPTS : f.optMap === "EXP_CATS" ? EXP_CATS : null;
  return (f.opts || []).map((o) => [o, map ? (map[o] ? L(map[o].ar, map[o].en) : o) : f.optPrefix ? t(f.optPrefix + o) : o]);
}
function formHTML(schema, rec) {
  return '<div class="grid g2" style="gap:14px">' + schema.fields.map((f) => {
    const val = rec && rec[f.k] !== undefined ? rec[f.k] : (f.k === "due" || f.k === "date" ? todayISO() : "");
    let input;
    if (f.type === "select" || f.type === "selectDynamic") {
      input = '<select class="select" name="' + f.k + '">' + optionsFor(f).map((o) =>
        '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select>";
    } else if (f.type === "textarea") {
      input = '<textarea class="textarea" name="' + f.k + '">' + esc(val) + "</textarea>";
    } else if (f.type === "checkbox") {
      return '<label class="field" style="flex-direction:row;align-items:center;gap:9px"><input type="checkbox" name="' + f.k + '"' + (val ? " checked" : "") + "><span>" + esc(fieldLabel(f)) + "</span></label>";
    } else {
      input = '<input class="input" type="' + (f.type === "number" ? "number" : f.type === "date" ? "date" : "text") + '" name="' + f.k + '" value="' + esc(val) + '"' +
        (f.type === "number" ? ' step="any"' : "") + ">";
    }
    return '<div class="field">' + (f.type === "checkbox" ? "" : "<label>" + esc(fieldLabel(f)) + (f.req ? " *" : "") + "</label>") + input + "</div>";
  }).join("") + "</div>";
}
function openRecordForm(schemaKey, id) {
  const s = SCHEMAS[schemaKey];
  const store = s.personal ? DB.personal : DB.data;
  const rec = id ? store[s.coll].find((x) => x.id === id) : null;
  openModal({
    title: t(rec ? "common.edit" : s.titleKey) + (rec ? "" : ""),
    sub: rec ? pick(rec, "name") || rec.title || "" : "",
    body: formHTML(s, rec),
    onSubmit: (host) => {
      if (!s.personal && !DB.allow("write")) return;
      const patch = {}; let ok = true;
      s.fields.forEach((f) => {
        const el = host.querySelector('[name="' + f.k + '"]');
        if (!el) return;
        let v = f.type === "checkbox" ? el.checked : el.value;
        if (f.type === "number") v = v === "" ? 0 : Number(v);
        if (f.req && (v === "" || v === null)) { ok = false; el.style.borderColor = "var(--danger)"; }
        patch[f.k] = v;
      });
      if (!ok) { toast(t("common.required"), "err"); return; }
      const candidate = rec ? Object.assign({}, rec, patch) : Object.assign({}, s.defaults || {}, patch);
      if (s.onSave && s.onSave(candidate, patch) === false) return;
      if (rec) {
        Object.assign(rec, patch);
        s.personal ? DB.flushPersonal() : DB.flush();
      } else {
        const next = Object.assign({}, s.defaults || {}, { id: uid(s.prefix) }, patch);
        if (s.personal) { DB.personal[s.coll].unshift(next); DB.flushPersonal(); }
        else DB.add(s.coll, next);
      }
      closeModal(); toast(t("common.saved"));
    }
  });
  if (!s.personal && typeof Tenancy !== "undefined" && !Tenancy.can("write")) {
    const b = document.querySelector("#overlay [data-submit='1']");
    if (b) { b.disabled = true; b.setAttribute("aria-disabled", "true"); }
    const mb = document.querySelector("#overlay .modal-b");
    if (mb) mb.insertAdjacentHTML("afterbegin", '<p class="small muted">' + esc(L("الدور الحالي للقراءة بس، فمينفعش تحفظ من هنا. غيّر الدور من شاشة الفريق والصلاحيات.", "The current role is read-only, so this cannot be saved here. Change the role on the Team and roles screen.")) + "</p>");
  }
}
function deleteRecord(schemaKey, id) {
  const s = SCHEMAS[schemaKey];
  if (!s.personal && !DB.allow("delete")) return;
  confirmDialog(t("common.confirm_delete"), t("common.confirm_delete_q"), () => {
    if (s.personal) {
      const i = DB.personal[s.coll].findIndex((x) => x.id === id);
      if (i > -1) DB.personal[s.coll].splice(i, 1);
      DB.flushPersonal();
    } else DB.remove(s.coll, id);
    toast(t("common.deleted"));
  });
}


function demoChip() {
  return '<div class="note" style="margin-bottom:10px">' + icon("alert", 15) + "<span>" + esc(L("اللي بتشوفه ده مثال جاهز، مش بياناتك.", "What you see is a ready example, not your data.")) +
    '</span><button class="btn btn-ghost btn-sm" style="margin-inline-start:8px" data-act="demo-clear">' + esc(L("امسح المثال وابدأ ببياناتي", "Clear the sample and start with my data")) + "</button></div>";
}

function viewStart() {
  return '<div class="page-head"><div><div class="card-title">' + esc(L("أهلاً في نيكسورا", "Welcome to NEXORA")) + '</div>' +
    '<div class="card-sub">' + esc(L("المنصة شغالة على جهازك وبياناتك مش بتطلع منه. ابدأ ببياناتك الحقيقية، أو شوف مثال جاهز الأول وامسحه وقت ما تحب.", "The platform runs on your device and your data never leaves it. Start with your own data, or look at a ready example first and clear it whenever you like.")) + "</div></div></div>" +
    '<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn btn-primary" data-act="start-mine">' + esc(L("ابدأ ببياناتي", "Start with my data")) + "</button>" +
    '<button class="btn btn-ghost" data-act="start-demo">' + esc(L("شوف مثال جاهز", "See a ready example")) + "</button></div>";
}

function kpi(label, value, foot, trend, spark) {
  return '<div class="kpi"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-val num">' + value + "</div>" +
    '<div class="kpi-foot">' + (trend ? trend : "") + (foot ? "<span>" + esc(foot) + "</span>" : "") + "</div>" +
    (spark ? sparkline(spark, "#7545E8") : "") + "</div>";
}

function viewDashboard() {
  const d = DB.data;
  const { months, rev, exp } = moneySeries();
  const totalRev = rev.reduce((a, b) => a + b, 0);
  const totalExp = exp.reduce((a, b) => a + b, 0);
  const profit = totalRev - totalExp;
  const openLeads = d.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const pipeline = openLeads.reduce((a, b) => a + Number(b.value || 0), 0);
  const st = taskStats();
  const lastMonthRev = rev[rev.length - 2] || 0, thisMonthRev = rev[rev.length - 1] || 0;
  const delta = lastMonthRev ? Math.round(((thisMonthRev - lastMonthRev) / lastMonthRev) * 100) : 0;

  const statusCounts = ["todo", "doing", "review", "done"].map((s) => ({ label: t("task.status." + s), value: d.tasks.filter((x) => x.status === s).length, color: { todo: "#8490A8", doing: "#4C8DF6", review: "#7545E8", done: "#25C08A" }[s] }));
  const stageRows = STAGES.filter((s) => s !== "lost").map((s) => {
    const items = d.leads.filter((l) => l.stage === s);
    return { label: t("crm.stage." + s), value: items.reduce((a, b) => a + Number(b.value || 0), 0), display: fmtMoney(items.reduce((a, b) => a + Number(b.value || 0), 0), true), color: { new: "#8490A8", contacted: "#4C8DF6", qualified: "#00C9E8", proposal: "#7545E8", won: "#25C08A" }[s] };
  });
  const activeProjects = d.projects.filter((p) => p.status !== "done");
  const projRows = activeProjects.map((p) => { const pr = projectProgress(p); return { label: pick(p, "name"), value: pr.pct, display: pr.pct + "%" }; });

  const alerts = computeAlerts();
  const upcoming = [].concat(
    d.tasks.filter((x) => x.status !== "done" && x.due).map((x) => ({ kind: "task", date: x.due, title: x.title, who: x.assignee, href: "#/tasks" })),
    d.invoices.filter((i) => i.status !== "paid" && i.due).map((i) => ({ kind: "invoice", date: i.due, title: i.number + " — " + i.customer, who: fmtMoney(i.amount), href: "#/finance/invoices" }))
  ).filter((x) => x.date >= todayISO()).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 6);

  return '<div class="page-head"><div><div class="crumbs">' + esc(d.company ? pick(d.company, "name") : "") + "</div>" +
      "<h1>" + esc(t("dash.title")) + '</h1><p class="sub">' + esc(t("dash.sub")) + "</p></div>" +
      '<div class="page-actions"><button class="btn btn-ghost" data-act="go" data-href="#/or">' + icon("sigma", 16) + esc(t("nav.or")) + "</button>" +
      '<button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 16) + esc(t("task.new")) + "</button></div></div>" +

    '<div class="kpis">' +
      kpi(t("dash.kpi.revenue"), fmtMoney(totalRev, true), L("آخر ٦ شهور", "last 6 months"), '<span class="' + (delta >= 0 ? "trend-up" : "trend-down") + '">' + (delta >= 0 ? "▲ " : "▼ ") + Math.abs(delta) + "%</span>", rev) +
      kpi(t("dash.kpi.expenses"), fmtMoney(totalExp, true), L("آخر ٦ شهور", "last 6 months"), "", exp) +
      kpi(t("dash.kpi.profit"), fmtMoney(profit, true), L("هامش " + (totalRev ? Math.round((profit / totalRev) * 100) : 0) + "%", Math.round(totalRev ? (profit / totalRev) * 100 : 0) + "% margin")) +
      kpi(t("dash.kpi.pipeline"), fmtMoney(pipeline, true), L(openLeads.length + " فرصة مفتوحة", openLeads.length + " open deals")) +
    "</div>" +

    '<div class="grid g2" style="margin-top:16px">' +
      card(t("dash.chart.money"), t("dash.chart.money_sub"),
        lineChart([
          { name: t("dash.kpi.revenue"), color: "#7545E8", points: rev },
          { name: t("dash.kpi.expenses"), color: "#00C9E8", points: exp }
        ], months.map((m) => m.label)) + legend([{ label: t("dash.kpi.revenue"), color: "#7545E8" }, { label: t("dash.kpi.expenses"), color: "#00C9E8" }])) +
      card(t("dash.chart.pipeline"), t("dash.chart.pipeline_sub"), hbarList(stageRows)) +
    "</div>" +

    '<div class="grid g3" style="margin-top:16px">' +
      card(t("dash.chart.tasks"), t("dash.chart.tasks_sub"),
        '<div class="row" style="gap:18px;flex-wrap:wrap"><div>' + donutChart(statusCounts, { size: 150, center: String(st.open), sub: t("task.count_open") }) + "</div>" +
        '<div class="stack" style="gap:8px;flex:1 1 120px">' + statusCounts.map((s) =>
          '<div class="row-between small"><span class="row" style="gap:8px"><i style="width:8px;height:8px;border-radius:3px;background:' + s.color + '"></i>' + esc(s.label) + '</span><b class="num">' + s.value + "</b></div>").join("") + "</div></div>") +
      card(t("dash.chart.projects"), t("dash.chart.projects_sub"), projRows.length ? hbarList(projRows) : emptyState(t("proj.empty"), "", "folder")) +
      card(t("dash.quick"), t("dash.quick_sub"),
        '<div class="stack" style="gap:9px">' +
        ['customers', 'leads', 'tasks', 'invoices'].map((k) =>
          '<button class="btn btn-ghost" style="justify-content:flex-start" data-act="new" data-schema="' + k + '">' + icon("plus", 15) + esc(t(SCHEMAS[k].titleKey)) + "</button>").join("") +
        "</div>") +
    "</div>" +

    '<div class="grid g2" style="margin-top:16px">' +
      card(t("dash.attention"), t("dash.attention_sub"),
        alerts.length ? '<div class="stack" style="gap:10px">' + alerts.map((a) =>
          '<a href="' + a.href + '" class="row" style="gap:11px;padding:11px 13px;border:1px solid var(--line);border-radius:12px;background:rgba(248,250,255,.03)">' +
          '<span style="color:var(--warn)">' + icon(a.icon, 18) + "</span><span class=\"grow\"><div style=\"font-size:13px;font-weight:600\">" + esc(a.title) + '</div><div class="small muted">' + esc(a.sub) + "</div></span>" +
          '<span class="muted">' + icon("chevronRight", 15) + "</span></a>").join("") + "</div>"
          : '<div class="empty"><div class="empty-ic">' + icon("checkCircle", 22) + "</div><h4>" + esc(t("dash.all_clear")) + '</h4><p class="small">' + esc(t("dash.all_clear_sub")) + "</p></div>") +
      card(t("dash.activity"), t("dash.activity_sub"),
        upcoming.length ? '<div class="stack" style="gap:2px">' + upcoming.map((u) =>
          '<a href="' + u.href + '" class="row-between" style="padding:10px 2px;border-bottom:1px solid var(--line)">' +
          '<span class="row" style="gap:9px;min-width:0"><span class="muted">' + icon(u.kind === "task" ? "check" : "wallet", 15) + "</span>" +
          '<span style="min-width:0"><div style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(u.title) + '</div>' +
          '<div class="small muted">' + esc(u.who || "") + "</div></span></span>" +
          '<span class="small muted nowrap">' + esc(fmtDate(u.date)) + "</span></a>").join("") + "</div>"
          : emptyState(t("common.no_data"), "", "calendar")) +
    "</div>";
}

function viewCRM(sub) {
  const d = DB.data;
  const tab = sub === "leads" ? "leads" : "customers";
  const q = UI.crmQ.toLowerCase();
  const tabsHTML = '<div class="tabs"><a class="tab' + (tab === "customers" ? " is-active" : "") + '" href="#/crm/customers">' + esc(t("crm.tab.customers")) + " (" + d.customers.length + ')</a>' +
    '<a class="tab' + (tab === "leads" ? " is-active" : "") + '" href="#/crm/leads">' + esc(t("crm.tab.leads")) + " (" + d.leads.length + ")</a></div>";

  const head = '<div class="page-head"><div><h1>' + esc(t("crm.title")) + '</h1><p class="sub">' + esc(t("crm.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="' + tab + '">' + icon("plus", 16) + esc(t(SCHEMAS[tab].titleKey)) + "</button></div></div>";

  const toolbar = '<div class="toolbar"><input class="input search-input" id="crmQ" placeholder="' + esc(t("crm.search_ph")) + '" value="' + esc(UI.crmQ) + '"><div class="spacer"></div>' + tabsHTML + "</div>";

  if (tab === "customers") {
    const rows = d.customers.filter((c) => !q || (c.name + " " + (c.nameEn || "") + " " + (c.company || "")).toLowerCase().includes(q));
    const body = dataTable([
      { label: t("crm.f.name"), render: (r) => '<a class="cell-main" href="#/crm/customer/' + r.id + '">' + esc(pick(r, "name")) + '</a><div class="cell-sub">' + esc(r.company || "") + "</div>" },
      { label: t("crm.f.segment"), render: (r) => badge(t("crm.seg." + r.segment), r.segment === "enterprise" ? "b-violet" : r.segment === "individual" ? "b-muted" : "b-cyan") },
      { label: t("crm.f.owner"), render: (r) => esc(dn(r.owner) || "—") },
      { label: t("crm.f.phone"), render: (r) => '<span class="num small">' + esc(r.phone || "—") + "</span>" },
      { label: t("crm.f.value"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.value) + "</span>" },
      { label: t("crm.f.since"), render: (r) => '<span class="small muted">' + esc(fmtDate(r.since)) + "</span>" },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("customers", r.id) }
    ], rows, { empty: t("crm.empty_customers"), icon: "users" });
    return head + toolbar + '<div class="card card-tight">' + body + "</div>";
  }

  const open = d.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const weighted = open.reduce((a, b) => a + Number(b.value || 0) * (Number(b.probability || 0) / 100), 0);
  const total = open.reduce((a, b) => a + Number(b.value || 0), 0);
  const cols = STAGES.map((s) => {
    const items = d.leads.filter((l) => l.stage === s && (!q || (l.name + " " + (l.company || "")).toLowerCase().includes(q)));
    const val = items.reduce((a, b) => a + Number(b.value || 0), 0);
    return '<div class="kcol" data-stage="' + s + '"><div class="kcol-h"><span>' + esc(t("crm.stage." + s)) + '<span class="count">' + items.length + "</span></span>" +
      '<span class="small muted num">' + fmtMoney(val, true) + "</span></div>" +
      (items.length ? items.map((l) => {
        const idx = STAGES.indexOf(l.stage);
        return '<div class="kcard"><div class="kc-title">' + esc(pick(l, "name")) + '</div><div class="small muted">' + esc(l.company || "") + "</div>" +
          '<div class="kc-meta"><span class="kc-val num">' + fmtMoney(l.value, true) + "</span>" + badge(l.probability + "%", "b-cyan") +
          '<span class="nowrap">' + esc(fmtDate(l.due)) + "</span></div>" +
          '<div class="kc-actions">' +
          (idx > 0 ? '<button class="btn-quiet" data-act="stage" data-id="' + l.id + '" data-dir="-1" title="' + esc(t("crm.regress")) + '">' + icon("chevronLeft", 14) + "</button>" : "") +
          (idx < STAGES.length - 1 ? '<button class="btn-quiet" data-act="stage" data-id="' + l.id + '" data-dir="1" title="' + esc(t("crm.advance")) + '">' + icon("chevronRight", 14) + "</button>" : "") +
          '<button class="btn-quiet" data-act="edit" data-schema="leads" data-id="' + l.id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 14) + "</button>" +
          '<button class="btn-quiet" data-act="del" data-schema="leads" data-id="' + l.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button>" +
          "</div></div>";
      }).join("") : '<div class="small muted" style="padding:10px 4px">' + esc(t("common.no_data")) + "</div>") + "</div>";
  }).join("");

  return head + toolbar +
    '<div class="grid g2" style="margin-bottom:16px">' +
      card(t("dash.kpi.pipeline"), t("crm.weighted_sub"), '<div class="row-between" style="align-items:flex-end;gap:20px"><div><div class="small muted">' + esc(t("dash.kpi.pipeline")) + '</div><div class="big-num num">' + fmtMoney(total, true) + "</div></div>" +
        '<div style="text-align:end"><div class="small muted">' + esc(t("crm.weighted")) + '</div><div class="big-num num" style="color:#67E5F7">' + fmtMoney(weighted, true) + "</div></div></div>") +
      card(t("crm.leads"), "", '<div class="row" style="gap:16px;flex-wrap:wrap">' + STAGES.map((s) => {
        const n = d.leads.filter((l) => l.stage === s).length;
        return '<div style="min-width:74px"><div class="small muted">' + esc(t("crm.stage." + s)) + '</div><div class="num" style="font-size:20px;font-weight:700">' + n + "</div></div>";
      }).join("") + "</div>") +
    "</div>" +
    '<div class="kanban">' + cols + "</div>";
}

function viewProjects(id, tab) {
  const d = DB.data;
  if (!id) {
    const rows = d.projects.map((p) => {
      const pr = projectProgress(p);
      const days = daysBetween(todayISO(), p.end);
      return '<a class="card" href="#/projects/' + p.id + '" style="display:block">' +
        '<div class="row-between" style="align-items:flex-start"><div><div class="card-title">' + esc(pick(p, "name")) + '</div><div class="card-sub">' + esc(dn(p.client) || "") + "</div></div>" +
        badge(t("proj.status." + p.status), PROJ_BADGE[p.status]) + "</div>" +
        '<div style="margin-top:16px">' + progressBar(pr.pct, p.status === "at_risk") + '<div class="row-between small muted" style="margin-top:7px"><span>' + pr.done + "/" + pr.total + " " + esc(t("proj.tasks_done")) + "</span><b>" + pr.pct + "%</b></div></div>" +
        '<div class="row-between small muted" style="margin-top:12px"><span>' + esc(t("proj.f.budget")) + ": <b class=\"num\">" + fmtMoney(p.budget, true) + "</b></span>" +
        '<span class="' + (days < 0 ? "trend-down" : "") + '">' + (days < 0 ? esc(t("common.overdue")) : days + " " + esc(t("proj.days_left"))) + "</span></div>" +
        "</a>";
    }).join("");
    return '<div class="page-head"><div><h1>' + esc(t("proj.title")) + '</h1><p class="sub">' + esc(t("proj.sub")) + "</p></div>" +
      '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="projects">' + icon("plus", 16) + esc(t("proj.new")) + "</button></div></div>" +
      (d.projects.length ? '<div class="grid g3">' + rows + "</div>" : emptyState(t("proj.empty"), "", "folder"));
  }

  const p = d.projects.find((x) => x.id === id);
  if (!p) return emptyState(t("common.no_data"), "", "folder");
  const pr = projectProgress(p);
  const ts = d.tasks.filter((x) => x.projectId === p.id);
  const t2 = tab === "gantt" ? "gantt" : tab === "tasks" ? "tasks" : tab === "schedule" ? "schedule" : "overview";
  const budgetPct = p.budget ? Math.round((Number(p.spent || 0) / Number(p.budget)) * 100) : 0;

  const head = '<div class="crumbs"><a href="#/projects">' + esc(t("proj.list")) + "</a>" + icon("chevronLeft", 12) + esc(pick(p, "name")) + "</div>" +
    '<div class="page-head"><div><h1>' + esc(pick(p, "name")) + '</h1><p class="sub">' + esc(dn(p.client) || "") + " · " + esc(dn(p.manager) || "") + "</p></div>" +
    '<div class="page-actions">' + badge(t("proj.status." + p.status), PROJ_BADGE[p.status]) +
    '<button class="btn btn-ghost" data-act="edit" data-schema="projects" data-id="' + p.id + '">' + icon("edit", 15) + esc(t("common.edit")) + "</button>" +
    '<button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 15) + esc(t("task.new")) + "</button></div></div>";

  const tabs = '<div class="tabs" style="margin-bottom:16px">' +
    [["overview", "proj.tab.overview"], ["gantt", "proj.tab.gantt"], ["schedule", "proj.tab.schedule"], ["tasks", "proj.tab.tasks"]].map((x) =>
      '<a class="tab' + (t2 === x[0] ? " is-active" : "") + '" href="#/projects/' + p.id + "/" + x[0] + '">' + esc(t(x[1])) + "</a>").join("") + "</div>";

  if (t2 === "overview") {
    const statusCounts = ["todo", "doing", "review", "done"].map((s) => ({ label: t("task.status." + s), value: ts.filter((x) => x.status === s).length, color: { todo: "#8490A8", doing: "#4C8DF6", review: "#7545E8", done: "#25C08A" }[s] }));
    return head + tabs + '<div class="grid g4">' +
      kpi(t("proj.budget_used"), fmtMoney(p.spent, true), fmtMoney(p.budget, true)) +
      kpi(t("proj.tasks_done"), pr.done + " / " + pr.total, pr.pct + "%") +
      kpi(t("proj.days_left"), String(Math.max(0, daysBetween(todayISO(), p.end)))) +
      kpi(t("common.progress"), pr.pct + "%", "") + "</div>" +
      '<div class="grid g2" style="margin-top:16px">' +
      card(t("proj.budget_used"), t("proj.f.start") + " " + fmtDate(p.start) + " → " + fmtDate(p.end),
        '<div class="row-between small" style="margin-bottom:8px"><span class="muted">' + fmtMoney(p.spent, true) + " / " + fmtMoney(p.budget, true) + '</span><b>' + budgetPct + "%</b></div>" +
        progressBar(budgetPct, budgetPct > 90) +
        '<div class="stack" style="gap:9px;margin-top:18px">' +
        '<div class="row-between small"><span class="muted">' + esc(t("proj.f.client")) + "</span><b>" + esc(dn(p.client) || "—") + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("proj.f.manager")) + "</span><b>" + esc(dn(p.manager) || "—") + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("common.due")) + "</span><b>" + esc(fmtDate(p.end)) + "</b></div></div>") +
      card(t("dash.chart.tasks"), "", '<div class="row" style="gap:18px;flex-wrap:wrap"><div>' + donutChart(statusCounts, { size: 140, center: String(ts.length), sub: L("مهمة", "tasks") }) + "</div>" +
        '<div class="stack" style="gap:7px;flex:1 1 110px">' + statusCounts.map((s) => '<div class="row-between small"><span>' + esc(s.label) + '</span><b class="num">' + s.value + "</b></div>").join("") + "</div></div>") +
      "</div>";
  }

  if (t2 === "gantt") {
    if (!ts.length) return head + tabs + emptyState(t("proj.no_tasks"), "", "calendar");
    const min = ts.reduce((m, x) => ((x.start || x.due) < m ? x.start || x.due : m), ts[0].start || ts[0].due);
    const max = ts.reduce((m, x) => (x.due > m ? x.due : m), ts[0].due);
    const span = Math.max(1, daysBetween(min, max));
    const rows = ts.slice().sort((a, b) => (a.start || a.due).localeCompare(b.start || b.due)).map((x) => {
      const s = daysBetween(min, x.start || x.due), e = daysBetween(min, x.due);
      const left = (s / span) * 100, width = Math.max(2, ((e - s) / span) * 100);
      const late = x.due < todayISO() && x.status !== "done";
      const cls = late ? " crit" : x.status === "done" ? " done" : "";
      return '<div class="gantt-row"><div class="gantt-label" title="' + esc(x.title) + '">' + esc(x.title) + '</div><div class="gantt-track">' +
        '<div class="gantt-bar' + cls + '" style="inset-inline-start:' + left.toFixed(2) + "%;width:" + width.toFixed(2) + '%" title="' + esc(fmtDate(x.start || x.due) + " → " + fmtDate(x.due)) + '"></div></div></div>';
    }).join("");
    return head + tabs + card(t("proj.tab.gantt"), t("proj.gantt_note"),
      '<div class="gantt-scale"><span>' + esc(fmtDate(min)) + "</span><span>" + esc(fmtDate(max)) + "</span></div>" + '<div class="gantt"><div class="gantt-inner">' + rows + "</div></div>");
  }

  if (t2 === "schedule") {
    const sc = scheduleProject(p.id);
    if (!sc.ok) {
      return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"),
        '<div class="stack" style="gap:8px"><b class="small">' + esc(t("proj.sched.cycle")) + "</b>" +
        '<div class="small muted">' + sc.stuck.map(function (x) { return esc(x); }).join(" · ") + "</div></div>");
    }
    const linked = sc.rows.filter(function (r) { return r.deps > 0; }).length;
    if (!linked) return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"), emptyState(t("proj.sched.empty"), "", "calendar"));
    const rowsHtml = sc.rows.map(function (r) {
      return '<div class="row-between" style="gap:10px;padding:9px 0;border-bottom:1px solid var(--line)">' +
        '<div style="min-width:0"><div class="small"><b>' + esc(r.title) + "</b>" +
        (r.critical ? ' <span class="badge b-warn">' + esc(t("proj.sched.critical")) + "</span>" : "") + "</div>" +
        '<div class="small muted">' + esc(fmtDate(r.esDate)) + " → " + esc(fmtDate(r.efDate)) + " · " + r.deps + " " + esc(t("proj.sched.deps")) + "</div></div>" +
        '<div class="small num" style="white-space:nowrap;text-align:end">' + r.days + " " + esc(t("proj.sched.days")) +
        "<br>" + esc(t("proj.sched.slack")) + " " + r.slack + "</div></div>";
    }).join("");
    const sum = '<div class="row-between small" style="margin-bottom:6px"><span class="muted">' + esc(t("proj.sched.duration")) +
      '</span><b class="num">' + sc.total + " " + esc(t("proj.sched.days")) + "</b></div>" +
      '<div class="row-between small"><span class="muted">' + esc(t("proj.sched.critical")) + "</span><b>" +
      sc.critical.length + " / " + sc.rows.length + "</b></div>";
    return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"), sum + '<div style="margin-top:14px">' + rowsHtml + "</div>");
  }

  const rows = ts.map((x) => ({
    id: x.id, title: x.title, assignee: x.assignee, due: x.due, status: x.status, priority: x.priority
  }));
  return head + tabs + '<div class="card card-tight">' + dataTable([
    { label: t("task.f.title"), render: (r) => '<div class="cell-main">' + esc(r.title) + '</div><div class="cell-sub">' + esc(fmtDate(r.due)) + "</div>" },
    { label: t("task.f.assignee"), render: (r) => esc(dn(r.assignee) || "—") },
    { label: t("task.f.priority"), render: (r) => badge(t("task.pri." + r.priority), PRI_BADGE[r.priority]) },
    { label: t("task.f.status"), render: (r) => badge(t("task.status." + r.status), TASK_BADGE[r.status]) },
    { label: t("common.actions"), align: "end", render: (r) => rowActions("tasks", r.id) }
  ], rows, { empty: t("proj.no_tasks"), icon: "check" }) + "</div>";
}

function viewTasks() {
  const d = DB.data; const today = todayISO();
  let rows = d.tasks.slice();
  if (UI.taskQ) { const q = UI.taskQ.toLowerCase(); rows = rows.filter((x) => (x.title + " " + (x.assignee || "")).toLowerCase().includes(q)); }
  if (UI.taskStatus !== "all") rows = rows.filter((x) => x.status === UI.taskStatus);
  if (UI.taskPriority !== "all") rows = rows.filter((x) => x.priority === UI.taskPriority);
  if (UI.taskProject !== "all") rows = rows.filter((x) => x.projectId === UI.taskProject);
  if (UI.taskOverdue) rows = rows.filter((x) => x.due < today && x.status !== "done");
  rows.sort((a, b) => (a.due || "").localeCompare(b.due || ""));
  const st = taskStats();

  const projOptions = [["all", t("common.all")]].concat(d.projects.map((p) => [p.id, pick(p, "name")]));
  const toolbar = '<div class="toolbar">' +
    '<input class="input search-input" id="taskQ" placeholder="' + esc(t("common.search")) + '" value="' + esc(UI.taskQ) + '">' +
    '<select class="select" id="taskStatus" aria-label="' + esc(t("task.f.status")) + '"><option value="all">' + esc(t("common.all")) + "</option>" +
      ["todo", "doing", "review", "done"].map((s) => '<option value="' + s + '"' + (UI.taskStatus === s ? " selected" : "") + ">" + esc(t("task.status." + s)) + "</option>").join("") + "</select>" +
    '<select class="select" id="taskPriority" aria-label="' + esc(t("task.f.priority")) + '"><option value="all">' + esc(t("common.all")) + "</option>" +
      ["urgent", "high", "medium", "low"].map((s) => '<option value="' + s + '"' + (UI.taskPriority === s ? " selected" : "") + ">" + esc(t("task.pri." + s)) + "</option>").join("") + "</select>" +
    '<select class="select" id="taskProject" aria-label="' + esc(t("task.f.project")) + '">' + projOptions.map((o) => '<option value="' + esc(o[0]) + '"' + (UI.taskProject === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select>" +
    '<button class="chip' + (UI.taskOverdue ? " is-active" : "") + '" data-act="toggleOverdue">' + icon("clock", 14) + esc(t("task.overdue_only")) + "</button>" +
    '<div class="spacer"></div><span class="small muted">' + esc(t("common.showing")) + " " + rows.length + " / " + d.tasks.length + "</span></div>";

  const body = dataTable([
    { label: t("task.f.title"), render: (r) => {
        const proj = d.projects.find((p) => p.id === r.projectId);
        const late = r.due < today && r.status !== "done";
        return '<div class="cell-main">' + esc(r.title) + "</div><div class=\"cell-sub\">" + esc(proj ? pick(proj, "name") : L("بدون مشروع", "No project")) +
          (late ? ' <span class="badge b-danger" style="margin-inline-start:6px">' + esc(t("common.overdue")) + "</span>" : "") + "</div>";
      } },
    { label: t("task.f.assignee"), render: (r) => esc(dn(r.assignee) || "—") },
    { label: t("task.f.due"), render: (r) => '<span class="small' + (r.due < today && r.status !== "done" ? " trend-down" : " muted") + '">' + esc(fmtDate(r.due)) + "</span>" },
    { label: t("task.f.priority"), render: (r) => badge(t("task.pri." + r.priority), PRI_BADGE[r.priority]) },
    { label: t("task.f.status"), render: (r) => '<select class="select" style="height:32px;padding:4px 26px 4px 10px;font-size:12px;max-width:130px" aria-label="' + esc(t("task.f.status") + ": " + r.title) + '" data-act="taskStatus" data-id="' + r.id + '">' +
        ["todo", "doing", "review", "done"].map((s) => '<option value="' + s + '"' + (r.status === s ? " selected" : "") + ">" + esc(t("task.status." + s)) + "</option>").join("") + "</select>" },
    { label: t("common.actions"), align: "end", render: (r) => rowActions("tasks", r.id) }
  ], rows, { empty: t("task.empty"), icon: "check" });

  return '<div class="page-head"><div><h1>' + esc(t("task.title")) + '</h1><p class="sub">' + esc(t("task.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 16) + esc(t("task.new")) + "</button></div></div>" +
    '<div class="grid g3" style="margin-bottom:16px">' +
      kpi(t("task.count_open"), String(st.open), L("من " + st.total, "of " + st.total)) +
      kpi(t("task.count_late"), '<span style="color:' + (st.overdue ? "#FF8A93" : "inherit") + '">' + st.overdue + "</span>", "") +
      kpi(t("task.count_done"), String(st.done), L("إنجاز " + (st.total ? Math.round((st.done / st.total) * 100) : 0) + "%", Math.round(st.total ? (st.done / st.total) * 100 : 0) + "% complete")) +
    "</div>" + toolbar + '<div class="card card-tight">' + body + "</div>";
}

/* ---- app4.js ---- */
function habitStreak(h) {
  let n = 0; const d = new Date();
  for (;;) {
    const p = (x) => String(x).padStart(2, "0");
    const key = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    if ((h.logs || []).indexOf(key) > -1) { n++; d.setDate(d.getDate() - 1); } else break;
    if (n > 400) break;
  }
  return n;
}
function lastDays(count) {
  const out = []; const d = new Date();
  for (let i = count - 1; i >= 0; i--) { const x = new Date(d); x.setDate(x.getDate() - i); const p = (n) => String(n).padStart(2, "0"); out.push(x.getFullYear() + "-" + p(x.getMonth() + 1) + "-" + p(x.getDate())); }
  return out;
}

function viewSettings() {
  const d = DB.data;
  const counts = [["customers", "crm.customers"], ["leads", "crm.leads"], ["projects", "proj.list"], ["tasks", "nav.tasks"], ["invoices", "fin.tab.invoices"], ["expenses", "fin.tab.expenses"], ["employees", "nav.hr"], ["inventory", "nav.inventory"]];
  return '<div class="page-head"><div><h1>' + esc(t("set.title")) + '</h1><p class="sub">' + esc(t("set.sub")) + "</p></div></div>" +
    '<div class="grid g2">' +
      card(t("set.appearance"), "", '<div class="stack" style="gap:14px">' +
        '<div><div class="label" style="margin-bottom:7px">' + esc(t("common.language")) + '</div><div class="row">' +
          '<button class="chip' + (APP.lang === "ar" ? " is-active" : "") + '" data-act="setlang" data-v="ar">العربية</button>' +
          '<button class="chip' + (APP.lang === "en" ? " is-active" : "") + '" data-act="setlang" data-v="en">English</button></div></div>' +
        '<div><div class="label" style="margin-bottom:7px">' + esc(t("common.theme")) + '</div><div class="row">' +
          '<button class="chip' + (APP.theme === "dark" ? " is-active" : "") + '" data-act="settheme" data-v="dark">' + icon("moon", 14) + esc(t("common.dark")) + "</button>" +
          '<button class="chip' + (APP.theme === "light" ? " is-active" : "") + '" data-act="settheme" data-v="light">' + icon("sun", 14) + esc(t("common.light")) + "</button></div></div>" +
      "</div>") +
      card(t("set.data"), t("set.data_sub"), '<div class="stack" style="gap:10px">' +
        '<div class="row-between small"><span class="muted">' + esc(t("set.storage")) + '</span><b dir="ltr">' + NF1.format(DB.bytes() / 1024) + " KB</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.engine")) + '</span><b dir="ltr">' + esc(DB.storageLabel()) + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.tenant")) + '</span><b dir="ltr">' + esc(Tenancy.company.id) + " · " + esc(Tenancy.roles[Tenancy.role()][APP.lang]) + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.counts")) + '</span><b>' + (d.customers.length + d.leads.length + d.projects.length + d.tasks.length + d.invoices.length + d.expenses.length + d.employees.length + d.inventory.length) + "</b></div>" +
        '<div class="row" style="gap:9px;margin-top:6px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="export">' + icon("download", 15) + esc(t("common.export")) + "</button>" +
        '<label class="btn btn-ghost btn-sm" for="importFile" style="cursor:pointer">' + icon("download", 15) + esc(t("set.import")) + "</label>" +
        '<input id="importFile" type="file" accept="application/json,.json" style="display:none">' +
        '<button class="btn btn-danger btn-sm" data-act="resetdemo">' + esc(t("common.reset_demo")) + "</button></div>" +
        '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("set.share_note")) + "</span></div>" +
        '<div class="note" style="margin-top:8px">' + icon("shield", 15) + "<span>" + esc(t("set.recover_note")) + "</span></div>" +
      "</div>") +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(t("set.counts"), "", '<div class="stack" style="gap:8px">' + counts.map((c) =>
        '<div class="row-between small"><span class="muted">' + esc(t(c[1])) + '</span><b class="num">' + d[c[0]].length + "</b></div>").join("") + "</div>") +
      card(t("set.about"), "", '<p class="small muted" style="line-height:1.75">' + esc(t("set.about_txt")) + "</p>" +
        '<div class="note" style="margin-top:12px">' + icon("shield", 15) + "<span>" + esc(t("app.demo_notice")) + "</span></div>") +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("set.arch"), "", '<p class="small muted" style="line-height:1.75">' + esc(t("set.arch_txt")) + "</p>" +
      '<div class="stack" style="gap:8px;margin-top:12px">' + ["set.arch_l1", "set.arch_l2", "set.arch_l3", "set.arch_l4"].map((k) =>
        '<div class="row" style="gap:9px;align-items:flex-start;font-size:12.5px;color:var(--text-soft)"><span style="color:var(--cyan)">' + icon("chevronLeft", 14) + "</span><span>" + esc(t(k)) + "</span></div>").join("") + "</div>") + "</div>" + lockCard();
}

function lockCard() {
  const on = typeof DB !== "undefined" && DB.lockOn;
  const sup = typeof CRYPTOX !== "undefined" && CRYPTOX.available();
  const body = !sup
    ? '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("المتصفح ده مش بيدعم تشفير البيانات.", "This browser does not offer encryption.")) + "</span></div>"
    : on
      ? '<div class="note">' + icon("lock", 15) + "<span>" + esc(L("القفل شغال: كل اللي بيتكتب على الجهاز مشفّر بكلمة سرك.", "The lock is on: everything written to this device is encrypted with your passphrase.")) + "</span></div>" +
        '<div class="field" style="margin-top:10px;max-width:280px"><label for="lockOffPass">' + esc(L("كلمة السر الحالية", "Current passphrase")) + '</label><input class="input" id="lockOffPass" type="password" autocomplete="current-password"></div>' +
        '<button class="btn btn-ghost" style="margin-top:10px" data-act="lock-off">' + esc(L("شيل القفل", "Remove the lock")) + "</button>"
      : '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("لو نسيت كلمة السر مفيش طريقة تفتح البيانات. صدّر نسخة احتياطية الأول. وتشغيل القفل بيمسح النسخ المحلية اللي في المتصفح.", "A forgotten passphrase cannot be recovered. Export a backup first. Turning the lock on clears the plaintext recovery snapshots kept in this browser.")) + "</span></div>" +
        '<div class="field" style="margin-top:10px;max-width:280px"><label for="lockOnPass">' + esc(L("كلمة سر جديدة (٦ حروف على الأقل)", "New passphrase (6 characters or more)")) + '</label><input class="input" id="lockOnPass" type="password" autocomplete="new-password"></div>' +
        '<div class="field" style="margin-top:8px;max-width:280px"><label for="lockOnPass2">' + esc(L("تأكيدها", "Confirm it")) + '</label><input class="input" id="lockOnPass2" type="password" autocomplete="new-password"></div>' +
        '<button class="btn btn-primary" style="margin-top:10px" data-act="lock-on">' + esc(L("شغّل القفل", "Turn the lock on")) + "</button>";
  return '<div style="margin-top:16px">' + card(L("قفل البيانات", "Data lock"),
    L("بياناتك بتتخزن على جهازك. القفل بيشفّرها بكلمة سر انت اللي تختارها، ومفيش نسخة منها على أي سيرفر.", "Your data is stored on this device. The lock encrypts it with a passphrase you choose, and no copy of it exists on any server."),
    body) + "</div>";
}

function searchAll(q) {
  const s = q.toLowerCase(); const d = DB.data; const out = [];
  const push = (group, items, hrefBase) => { if (items.length) out.push({ group, items: items.slice(0, 5), hrefBase }); };
  push(t("crm.tab.customers"), d.customers.filter((c) => (c.name + " " + (c.nameEn || "") + " " + (c.company || "")).toLowerCase().includes(s)).map((c) => ({ label: pick(c, "name"), sub: c.company || "", href: "#/crm/customers" })));
  push(t("crm.tab.leads"), d.leads.filter((c) => (c.name + " " + (c.company || "")).toLowerCase().includes(s)).map((c) => ({ label: pick(c, "name"), sub: fmtMoney(c.value, true), href: "#/crm/leads" })));
  push(t("proj.list"), d.projects.filter((p) => (p.name + " " + (p.nameEn || "") + " " + (p.client || "")).toLowerCase().includes(s)).map((p) => ({ label: pick(p, "name"), sub: p.client || "", href: "#/projects/" + p.id })));
  push(t("nav.tasks"), d.tasks.filter((x) => (x.title + " " + (x.assignee || "")).toLowerCase().includes(s)).map((x) => ({ label: x.title, sub: fmtDate(x.due), href: "#/tasks" })));
  push(t("fin.tab.invoices"), d.invoices.filter((i) => (i.number + " " + i.customer).toLowerCase().includes(s)).map((i) => ({ label: i.number, sub: i.customer + " · " + fmtMoney(i.amount, true), href: "#/finance/invoices" })));
  push(t("nav.hr"), d.employees.filter((e) => (e.name + " " + (e.nameEn || "") + " " + (e.role || "")).toLowerCase().includes(s)).map((e) => ({ label: pick(e, "name"), sub: e.role || "", href: "#/hr" })));
  push(t("nav.knowledge"), (d.notes || []).filter((n) => ((n.title || "") + " " + (n.body || "") + " " + (n.tags || "")).toLowerCase().includes(s)).map((n) => ({ label: n.title, sub: (n.tags || ""), href: "#/knowledge" })));
  push(t("nav.docs"), (d.docfiles || []).filter((f) => ((f.name || "") + " " + (f.text || "")).toLowerCase().includes(s)).map((f) => ({ label: f.name, sub: (f.kind || "") + " · " + Math.round((f.chars || 0) / 1024 * 10) / 10 + " KB", href: "#/docs" })), "#/docs");
  push(t("nav.inventory"), d.inventory.filter((i) => (i.name + " " + (i.nameEn || "") + " " + (i.sku || "")).toLowerCase().includes(s)).map((i) => ({ label: pick(i, "name"), sub: i.sku || "", href: "#/inventory" })));
  return out;
}
function renderSearch(q) {
  const box = document.getElementById("gresults");
  if (!box) return;
  if (q.length < 2) { box.classList.add("hide"); box.innerHTML = ""; return; }
  const groups = searchAll(q);
  box.classList.remove("hide");
  if (!groups.length) { box.innerHTML = '<div class="gr-group">' + esc(t("search.no_results")) + "</div>"; return; }
  box.innerHTML = groups.map((g) => '<div class="gr-group">' + esc(g.group) + "</div>" +
    g.items.map((it) => '<a href="' + it.href + '"><span class="muted">' + icon("chevronLeft", 13) + "</span><span class=\"grow\">" + esc(it.label) + '</span><span class="small muted">' + esc(it.sub || "") + "</span></a>").join("")).join("");
}
function renderBell() {
  const pop = document.getElementById("bellPop");
  const count = document.getElementById("bellCount");
  const items = notificationList();
  const unread = unreadNotifications();
  if (count) { count.textContent = String(unread); count.style.display = unread ? "grid" : "none"; }
  if (!pop) return;
  pop.innerHTML = '<div class="popover-h"><span>' + esc(t("top.notifications")) + '</span><span class="small muted">' + unread + "</span></div>" +
    '<div class="popover-list">' + (items.length ? items.map((n) =>
      '<a class="notif' + (n.read ? "" : " is-unread") + '" href="' + n.href + '" data-nid="' + n.id + '"><span class="ic" style="color:var(--warn)">' + icon(n.icon, 16) + '</span><span><div class="nt">' + esc(n.title) + '</div><div class="ns">' + esc(n.sub) + "</div></span></a>").join("")
      : '<div class="notif"><span class="ic" style="color:var(--muted)">' + icon("checkCircle", 16) + '</span><span><div class="nt">' + esc(t("top.no_notifications")) + '</div><div class="ns">' + esc(t("top.notifications_hint")) + "</div></span></div>") +
    "</div>";
}

const LAZY_BUNDLES = { or: "assets/app.or.js?v=86453c8a", ledger: "assets/app.ledger.js?v=e5276f89", hr: "assets/app.hr.js?v=5f6a7705", calendar: "assets/app.cal.js?v=fe5b55c5", automation: "assets/app.auto.js?v=bac7f2ed", risk: "assets/app.risk.js?v=b1a6388b", intel: "assets/app.intel.js?v=c1ac8a9f", twin: "assets/app.twin.js?v=95208382", continuity: "assets/app.continuity.js?v=ba0c7104", bi: "assets/app.bi.js?v=97865807", personal: "assets/app.personal.js?v=be5385b7", ai: "assets/app.ai.js?v=b34ca340", story: "assets/app.story.js?v=873ecf62", team: "assets/app.team.js?v=341e9ee6", pcal: "assets/app.pcal.js?v=18abe440", docs: "assets/app.docs.js?v=c8b415ee", companies: "assets/app.team.js?v=341e9ee6", search: "assets/app.search.js?v=2a2d69e9", notifications: "assets/app.notifications.js?v=7dc2b1d2", plans: "assets/app.plans.js?v=7994a16d", operations: "assets/app.operations.js?v=1eafcb4a", strategy: "assets/app.strategy.js?v=f923eefc", learning: "assets/app.learning.js?v=df9ab18d", holding: "assets/app.holding.js?v=5a38b74d", workflow: "assets/app.workflow.js?v=6cb37710", mining: "assets/app.mining.js?v=b76df98f", nlp: "assets/app.nlp.js?v=42b4c690", security: "assets/app.security.js?v=9598962b", finance: "assets/app.finance.js?v=a3c0c999", inventory: "assets/app.finance.js?v=a3c0c999", events: "assets/app.events.js?v=946d65d2", collab: "assets/app.collab.js?v=157c0e70", api: "assets/app.api.js?v=6e02754c", planner: "assets/app.planner.js?v=02ac1fd5", contracts: "assets/app.contracts.js?v=83fd57e1", quality: "assets/app.quality.js?v=27f19687", innovation: "assets/app.innovation.js?v=8d2002a6", procurement: "assets/app.procurement.js?v=29fdc49b", aior: "assets/app.aior.js?v=494be1e2", salesagent: "assets/app.sales.js?v=08ef1eea", knowledgeagent: "assets/app.knowledgeagent.js?v=4fda0b48", opsagent: "assets/app.opsagent.js?v=e2d792ce", portal: "assets/app.portal.js?v=15456c9b", integrations: "assets/app.integrations.js?v=bd1978fd", workforce: "assets/app.workforce.js?v=e74f3948", industry: "assets/app.industry.js?v=b26d708e", esg: "assets/app.esg.js?v=3d869caf", globalbi: "assets/app.globalbi.js?v=f989302d", competitive: "assets/app.competitive.js?v=cee703c3", eco: "assets/app.eco.js?v=3c591c55" };
const LAZY_LOADED = {};
function bundleReady(name) {
  if (!LAZY_BUNDLES[name] || LAZY_LOADED[name]) return true;
  const fn = name === "or" ? "viewOR" : name === "story" ? "viewStoryMode" : name === "bi" ? "viewBI" : name === "ai" ? "viewAI" : "view" + name.charAt(0).toUpperCase() + name.slice(1);
  return typeof window[fn] === "function";
}
const LAZY_WAITING = {};
function loadBundle(name, cb) {
  const src = LAZY_BUNDLES[name];
  if (LAZY_WAITING[src]) { LAZY_WAITING[src].push(cb); return; }
  LAZY_WAITING[src] = [cb];
  const done = () => { const q = LAZY_WAITING[src] || []; delete LAZY_WAITING[src]; q.forEach((f) => f()); };
  const el = document.createElement("script");
  el.src = src;
  el.onload = () => { Object.keys(LAZY_BUNDLES).forEach((k) => { if (LAZY_BUNDLES[k] === src) LAZY_LOADED[k] = true; }); done(); };
  el.onerror = () => { delete LAZY_WAITING[src]; toast(t("common.load_error"), "err"); };
  document.head.appendChild(el);
}
function viewKnowledge() {
  const q = (UI.knQ || "").toLowerCase();
  let notes = (DB.data.notes || []).slice();
  if (q) notes = notes.filter(function (n) { return ((n.title || "") + " " + (n.body || "") + " " + (n.tags || "") + " " + (n.link || "")).toLowerCase().indexOf(q) > -1; });
  notes.sort(function (a, b) { return String(b.updated || "").localeCompare(String(a.updated || "")); });
  const head = '<div class="page-head"><div><h1>' + esc(t("kn.title")) + '</h1><p class="sub">' + esc(t("kn.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="notes">' + icon("plus", 16) + esc(t("kn.new")) + "</button></div></div>";
  const toolbar = '<div class="toolbar"><input class="input search-input" id="knQ" placeholder="' + esc(t("kn.search")) + '" value="' + esc(UI.knQ || "") + '">' +
    '<div class="spacer"></div><span class="small muted">' + esc(notes.length + " " + t("kn.count")) + "</span></div>";
  const list = notes.length ? '<div class="grid g2">' + notes.map(function (n) {
    const tags = String(n.tags || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    return '<div class="card"><div class="row-between" style="gap:10px;align-items:flex-start"><div><div class="card-title">' + esc(n.title || "") + "</div>" +
      '<div class="card-sub">' + esc((n.link ? n.link + " · " : "") + fmtDate(n.updated)) + "</div></div>" +
      '<div class="t-actions">' + rowActions("notes", n.id) + "</div></div>" +
      '<p class="small" style="margin:10px 0 8px;color:var(--text-soft)">' + esc(String(n.body || "").slice(0, 220)) + "</p>" +
      (tags.length ? '<div class="row" style="gap:6px;flex-wrap:wrap">' + tags.map(function (x) { return '<span class="badge b-muted">' + esc(x) + "</span>"; }).join("") + "</div>" : "") +
      "</div>";
  }).join("") + "</div>" : emptyState(t("kn.empty"), t("kn.sub"), "book");
  return head + toolbar + list;
}
function resetCompanyIdentity() {
  if (!DB.data) return;
  const c = DB.data.company || {};
  DB.data.company = { id: c.id || (typeof Tenancy !== "undefined" ? Tenancy.company.id : "cmp_nexora_001"), name: "NEXORA", nameEn: "NEXORA" };
  if (c.owner_id) DB.data.company.owner_id = c.owner_id;
  if (typeof DB.registerActive === "function") DB.registerActive();
}

function renderPage(focusId) {
  const r = route();
  if (!bundleReady(r.name)) {
    const host = document.getElementById("page");
    if (host) host.innerHTML = '<div class="modnote modnote-server">' + icon("info", 14) + "<b>" + esc(t("common.loading")) + "</b></div>";
    loadBundle(r.name, () => renderPage(focusId));
    return;
  }
  const views = {
    dashboard: viewDashboard, crm: () => (r.p1 === "customer" ? viewCustomer(r.p2) : viewCRM(r.p1)), projects: () => viewProjects(r.p1, r.p2),
    tasks: viewTasks, finance: () => (typeof viewFinance === "function" ? viewFinance(r.p1) : ""), hr: () => (typeof viewHR === "function" ? viewHR(r.p1) : ""), inventory: () => (typeof viewInventory === "function" ? viewInventory() : ""),
    or: () => viewOR(r.p1), personal: () => (typeof viewPersonal === "function" ? viewPersonal(r.p1) : ""),
    ai: () => (typeof viewAI === "function" ? viewAI() : ""), bi: () => (typeof viewBI === "function" ? viewBI() : ""), twin: () => (typeof viewTwin === "function" ? viewTwin() : ""), automation: () => (typeof viewAutomation === "function" ? viewAutomation() : ""), risk: () => (typeof viewRisk === "function" ? viewRisk() : ""), intel: () => (typeof viewIntel === "function" ? viewIntel() : ""), settings: viewSettings, calendar: () => (typeof viewCalendar === "function" ? viewCalendar() : ""), knowledge: viewKnowledge,
    story: () => (typeof viewStoryMode === "function" ? viewStoryMode() : ""),
    continuity: () => (typeof viewContinuity === "function" ? viewContinuity() : ""),
    team: () => (typeof viewTeam === "function" ? viewTeam() : ""),
    pcal: () => (typeof viewPcal === "function" ? viewPcal() : ""),
    docs: () => (typeof viewDocs === "function" ? viewDocs() : ""),
    companies: () => (typeof viewCompanies === "function" ? viewCompanies() : ""),
    search: () => (typeof viewSearch === "function" ? viewSearch() : ""),
    notifications: () => (typeof viewNotifications === "function" ? viewNotifications() : ""),
    plans: () => (typeof viewPlans === "function" ? viewPlans() : ""),
    operations: () => (typeof viewOperations === "function" ? viewOperations() : ""),
    strategy: () => (typeof viewStrategy === "function" ? viewStrategy() : ""),
    learning: () => (typeof viewLearning === "function" ? viewLearning() : ""),
    holding: () => (typeof viewHolding === "function" ? viewHolding() : ""),
    workflow: () => (typeof viewWorkflow === "function" ? viewWorkflow() : ""),
    events: () => (typeof viewEvents === "function" ? viewEvents() : ""),
    collab: () => (typeof viewCollab === "function" ? viewCollab() : ""),
    mining: () => (typeof viewMining === "function" ? viewMining() : ""),
    nlp: () => (typeof viewNlp === "function" ? viewNlp() : ""),
    security: () => (typeof viewSecurity === "function" ? viewSecurity() : ""),
    api: () => (typeof viewApi === "function" ? viewApi() : ""),
    planner: () => (typeof viewPlanner === "function" ? viewPlanner() : ""),
    contracts: () => (typeof viewContracts === "function" ? viewContracts() : ""),
    quality: () => (typeof viewQuality === "function" ? viewQuality() : ""),
    innovation: () => (typeof viewInnovation === "function" ? viewInnovation() : ""),
    procurement: () => (typeof viewProcurement === "function" ? viewProcurement() : ""),
    aior: () => (typeof viewAIOR === "function" ? viewAIOR() : ""),
    salesagent: () => (typeof viewSalesAgent === "function" ? viewSalesAgent() : ""),
    knowledgeagent: () => (typeof viewKnowledgeAgent === "function" ? viewKnowledgeAgent() : ""),
    opsagent: () => (typeof viewOpsAgent === "function" ? viewOpsAgent() : ""),
    portal: () => (typeof viewPortal === "function" ? viewPortal() : ""),
    integrations: () => (typeof viewIntegrations === "function" ? viewIntegrations() : ""),
    workforce: () => (typeof viewWorkforce === "function" ? viewWorkforce() : ""),
    industry: () => (typeof viewIndustry === "function" ? viewIndustry() : ""),
    esg: () => (typeof viewESG === "function" ? viewESG() : ""),
    globalbi: () => (typeof viewGlobalBI === "function" ? viewGlobalBI() : ""),
    competitive: () => (typeof viewCompetitive === "function" ? viewCompetitive() : ""),
    eco: () => (typeof viewEco === "function" ? viewEco() : ""),
    ledger: () => (typeof viewLedger === "function" ? viewLedger(r.p1) : "")
  };
  const page = document.getElementById("page");
  if (!page) return;
  const planMods = (DB.data && DB.data.plan && DB.data.plan.modules) || null;
  if (planMods && planMods.indexOf(r.name) === -1) {
    page.innerHTML = '<div class="card" style="padding:18px;max-width:560px"><b>' + esc(L("الوحدة دي مش في خطتك", "This module is not in your plan")) +
      '</b><div class="small muted" style="margin-top:8px">' + esc(t("nav." + r.name)) +
      '</div><a class="btn btn-primary btn-sm" style="margin-top:12px;display:inline-block" href="#/plans">' + esc(L("شوف الخطط", "See plans")) + "</a></div>";
    document.querySelectorAll(".nav-item").forEach((a) => { const on = a.dataset.nav === r.name; a.classList.toggle("is-active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    return;
  }
  page.innerHTML = nxStarted() ? (nxStarted() === "demo" ? demoChip() : "") + (views[r.name] || viewDashboard)() : viewStart();
  const note = moduleNote(r.name);
  if (note) {
    const head = page.querySelector(".page-head");
    if (head) head.insertAdjacentHTML("afterend", note); else page.insertAdjacentHTML("afterbegin", note);
  }
  document.querySelectorAll(".nav-item").forEach((a) => { const on = a.dataset.nav === r.name; a.classList.toggle("is-active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  renderBell();
  const side = document.getElementById("sidebar");
  if (side) side.classList.remove("open");
  const scrim = document.getElementById("scrim");
  if (scrim) scrim.classList.remove("open");
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el && el.focus) { el.focus(); if (el.setSelectionRange && el.value != null) { const v = el.value; try { el.setSelectionRange(v.length, v.length); } catch (e) {} } }
  }
}

function setLang(v) {
  APP.lang = v; localStorage.setItem("nexora.lang", v); applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  renderPage();
}
function setTheme(v) {
  APP.theme = v; localStorage.setItem("nexora.theme", v); applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  renderPage();
}

document.addEventListener("click", (e) => {
  const tgt = e.target.closest("[data-act]");
  if (!tgt) { const pop = document.getElementById("bellPop"); if (pop && !e.target.closest(".bell")) pop.classList.add("hide"); return; }
  const act = tgt.dataset.act;
  if (act === "menu") { document.getElementById("sidebar").classList.add("open"); document.getElementById("scrim").classList.add("open"); }
  else if (act === "closemenu") { document.getElementById("sidebar").classList.remove("open"); document.getElementById("scrim").classList.remove("open"); }
  else if (act === "lang") setLang(APP.lang === "ar" ? "en" : "ar");
  else if (act === "theme") setTheme(APP.theme === "dark" ? "light" : "dark");
  else if (act === "setlang") setLang(tgt.dataset.v);
  else if (act === "settheme") setTheme(tgt.dataset.v);
  else if (act === "bell") { const pop = document.getElementById("bellPop"); pop.classList.toggle("hide"); renderBell(); }
  else if (act === "start-mine" || act === "start-demo") {
    if (act === "start-mine") { Tenancy.collections.forEach((c) => { if (Array.isArray(DB.data[c])) DB.data[c] = []; }); resetCompanyIdentity(); }
    nxStart(act === "start-demo" ? "demo" : "mine"); DB.flush(); renderPage();
  }
  else if (act === "demo-clear") confirmDialog(L("تمسح المثال؟", "Clear the sample?"), L("هيشيل بيانات المثال كلها ويرجّع اسم الشركة للاسم الافتراضي، ويسيب الإعدادات واللغة زي ما هي، وتقدر ترجّعه من الإعدادات في أي وقت.", "This removes the sample rows and puts the company name back to the default. Your settings and language stay as they are, and you can restore the sample from Settings at any time."), () => { Tenancy.collections.forEach((c) => { if (Array.isArray(DB.data[c])) DB.data[c] = []; }); resetCompanyIdentity(); nxStart("mine"); DB.flush(); toast(L("المنصة فاضية، ابدأ", "The platform is empty, go ahead")); renderPage(); });
  else if (act === "new") openRecordForm(tgt.dataset.schema);
  else if (act === "lock-unlock") {
    const box = document.getElementById("lockPass");
    const err = document.getElementById("lockErr");
    tgt.disabled = true;
    DB.unlock(box ? box.value : "").then(function (ok) {
      if (ok) { init(); return; }
      tgt.disabled = false;
      if (err) { err.textContent = L("كلمة السر غلط. مفيش حاجة اتغيرت.", "That passphrase is wrong. Nothing was changed."); err.style.display = "block"; }
      if (box) { box.value = ""; box.focus(); }
    });
  }
  else if (act === "lock-on") {
    const a = document.getElementById("lockOnPass"), b = document.getElementById("lockOnPass2");
    const v = a ? a.value : "", w = b ? b.value : "";
    if (v !== w) { toast(L("الكلمتين مش زي بعض.", "The two passphrases do not match."), "err"); return; }
    const chk = typeof CRYPTOX !== "undefined" ? CRYPTOX.checkPassphrase(v) : { ok: false, reason: "unsupported" };
    if (!chk.ok) { toast(chk.reason === "short" ? L("كلمة السر قصيرة: ٦ حروف على الأقل.", "Too short: 6 characters or more.") : L("اكتب كلمة سر.", "Type a passphrase."), "err"); return; }
    DB.setLock(v).then(function (r) {
      toast(r.ok ? L("القفل اتشغّل. البيانات على الجهاز بقت مشفّرة.", "The lock is on. What is stored on this device is encrypted now.") : L("القفل ما اتشغّلش. البيانات زي ما هي.", "The lock did not turn on. Your data is unchanged."), r.ok ? "ok" : "err");
      renderPage();
    });
  }
  else if (act === "lock-off") {
    const i2 = document.getElementById("lockOffPass");
    DB.removeLock(i2 ? i2.value : "").then(function (r) {
      toast(r.ok ? L("القفل اتشال. البيانات بقت في نص عادي على الجهاز.", "The lock is off. Data is stored in clear text again.") : L("كلمة السر غلط، القفل زي ما هو.", "Wrong passphrase; the lock stays on."), r.ok ? "ok" : "err");
      renderPage();
    });
  }
  else if (act === "edit") openRecordForm(tgt.dataset.schema, tgt.dataset.id);
  else if (act === "del") deleteRecord(tgt.dataset.schema, tgt.dataset.id);
  else if (act === "go") location.hash = tgt.dataset.href.replace(/^#/, "");
  else if (act === "pay") { if (!DB.allow("write")) return; DB.update("invoices", tgt.dataset.id, { status: "paid" }); toast(t("common.saved")); }
  else if (act === "po-draft") {
    const po = createPurchaseFromReorder();
    toast(po ? t("inv.po.title") + ": " + po.lines.length : t("inv.po.nothing"));
    renderPage();
  }
  else if (act === "po-receive") {
    const r = receivePurchase(tgt.dataset.id);
    toast(r.ok ? t("inv.po.received") : t("common.no_data"));
    renderPage();
  }
  else if (act === "hr-in") {
    const r = checkIn(tgt.dataset.id);
    toast(r.ok ? t("hr.att.checked_in") : t("hr.att." + (r.reason === "already" ? "already" : r.reason === "weekend" ? "weekend" : "fail")));
    renderPage();
  }
  else if (act === "hr-out") {
    const r = checkOut(tgt.dataset.id);
    toast(r.ok ? t("hr.att.checked_out") : t("hr.att.fail"));
    renderPage();
  }
  else if (act === "hr-leave") openRecordForm("leaves");
  else if (act === "hr-leave-ok" || act === "hr-leave-no") {
    const r = decideLeave(tgt.dataset.id, act === "hr-leave-ok" ? "approved" : "rejected");
    toast(r.ok ? (r.warn === "over" ? t("hr.lv.over") : t("common.saved")) : t("common.no_data"));
    renderPage();
  }
  else if (act === "stage") {
    if (!DB.allow("write")) return;
    const l = DB.data.leads.find((x) => x.id === tgt.dataset.id);
    const i = STAGES.indexOf(l.stage) + Number(tgt.dataset.dir);
    if (i >= 0 && i < STAGES.length) { DB.update("leads", l.id, { stage: STAGES[i], probability: STAGES[i] === "won" ? 100 : STAGES[i] === "lost" ? 0 : l.probability }); }
  }
  else if (act === "toggleOverdue") { UI.taskOverdue = !UI.taskOverdue; renderPage(); }
  else if (act === "calprev") { calShift(-1); renderPage(); }
  else if (act === "calnext") { calShift(1); renderPage(); }
  else if (act === "caltoday") { UI.calMonth = todayISO().slice(0, 7); UI.calDay = todayISO(); renderPage(); }
  else if (act === "calday") { UI.calDay = tgt.dataset.date; renderPage(); }
  else if (act === "cal-new") openRecordForm("appointments");
  else if (act === "cal-del") { removeAppointment(tgt.dataset.id); renderPage(); }
  else if (act === "orsolve") orSolve(tgt.dataset.tab);
  else if (act === "ptoggle") {
    const x = DB.personal.tasks.find((y) => y.id === tgt.dataset.id);
    x.done = !x.done; DB.flushPersonal();
  }
  else if (act === "habit") {
    const h = DB.personal.habits.find((y) => y.id === tgt.dataset.id);
    const d = tgt.dataset.date; h.logs = h.logs || [];
    const i = h.logs.indexOf(d);
    if (i > -1) h.logs.splice(i, 1); else h.logs.push(d);
    DB.flushPersonal();
  }
  else if (act === "goalinc") {
    const g = DB.personal.goals.find((y) => y.id === tgt.dataset.id);
    g.current = Number(g.current || 0) + 1; DB.flushPersonal();
  }
  else if (act === "savebudget") {
    const v = Number((document.getElementById("pbudget") || {}).value || 0);
    DB.personal.settings.budget = v; DB.flushPersonal(); toast(t("common.saved"));
  }
  else if (act === "aiask" || act === "aichip") {
    const inp = document.getElementById("aiq"); if (act === "aichip") inp.value = tgt.dataset.q;
    const box = document.getElementById("aiAnswer"); if (box) box.innerHTML = (typeof renderAnswer === "function" ? renderAnswer(answerQuery(inp.value)) : "") || '<p class="small muted">' + esc(L("اكتب سؤال.", "Type a question.")) + "</p>";
  }
  else if (act === "autotoggle") {
    const a = automationList().filter((x) => x.id === tgt.dataset.key)[0];
    setAutomation(tgt.dataset.key, !(a && a.enabled)); renderPage();
  }
  else if (act === "autorun") {
    const r = runAutomations();
    toast(r.rules ? L(r.created + " اتفتح، " + r.changed + " اتعدّل، " + r.skipped + " متكرر اتخطى", r.created + " created, " + r.changed + " changed, " + r.skipped + " already done") : L("مفيش قاعدة مفعّلة", "No rule is turned on"));
    renderPage();
  }
  else if (act === "export") {
    const blob = new Blob([DB.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "nexora-data-" + todayISO() + ".json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t("common.export_done"));
  }
  else if (typeof window.nxAct === "function" && window.nxAct(act, tgt)) { /* a bundle owns this action */ }
  else if (act === "resetdemo") {
    confirmDialog(t("common.reset_demo"), t("common.reset_demo_q"), () => { if (!DB.reset()) return; toast(t("common.reset_done")); });
  }
});

document.addEventListener("click", (e) => {
  const sk = e.target.closest && e.target.closest("[data-act=skip]");
  if (sk) { e.preventDefault(); const m = document.getElementById("page"); if (m) m.focus(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target && e.target.id === "aiq") { e.preventDefault(); const b = document.querySelector("[data-act=aiask]"); if (b) b.click(); }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "importFile") {
    const f = el.files && el.files[0];
    if (!f) return;
    trackRead(readFileText(f).then((txt) => {
      const res = DB.importJSON(txt);
      if (res.reason !== "denied") toast(res.ok ? t("set.import_ok") : t("set.import_err"), res.ok ? "ok" : "err");
      if (res.ok) renderPage();
    }).catch(() => toast(t("set.import_err"), "err")));
    return;
  }
  if (el.dataset && el.dataset.act === "taskStatus") { if (!DB.allow("write")) { renderPage(); return; } DB.update("tasks", el.dataset.id, { status: el.value }); toast(t("common.saved")); return; }
  if (el.id === "taskStatus") { UI.taskStatus = el.value; renderPage(); return; }
  if (el.id === "taskPriority") { UI.taskPriority = el.value; renderPage(); return; }
  if (el.id === "taskProject") { UI.taskProject = el.value; renderPage(); return; }
});

document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "taskQ") { UI.taskQ = el.value; renderPage("taskQ"); }
  else if (el.id === "crmQ") { UI.crmQ = el.value; renderPage("crmQ"); }
  else if (el.id === "gsearch") { renderSearch(el.value); }
  else if (el.id === "knQ") { UI.knQ = el.value; renderPage("knQ"); }
  else if (el.id === "secQ") { UI.secQ = el.value; renderPage("secQ"); }
  else if (el.id && el.id.indexOf("twin_") === 0) { const o = document.getElementById("twinOut"); if (o && typeof twinOutHTML === "function") o.innerHTML = twinOutHTML(twinInputs()); }
});

function showLockScreen() {
  const root = document.getElementById("root");
  if (!root) return;
  root.innerHTML = '<div style="max-width:420px;margin:12vh auto;padding:0 16px">' +
    '<div class="card" style="padding:22px">' +
      '<div class="row" style="gap:9px;align-items:center;color:var(--cyan)">' + icon("lock", 18) +
        '<b style="color:var(--text)">' + esc(L("البيانات مقفولة", "Your data is locked")) + "</b></div>" +
      '<p class="small muted" style="margin-top:9px;line-height:1.7">' + esc(L("البيانات على الجهاز ده مشفّرة. اكتب كلمة السر عشان تفتحها.", "The data on this device is encrypted. Enter your passphrase to open it.")) + "</p>" +
      '<input class="input" id="lockPass" type="password" autocomplete="current-password" style="margin-top:12px" placeholder="' + esc(L("كلمة السر", "Passphrase")) + '" aria-label="' + esc(L("كلمة السر", "Passphrase")) + '">' +
      '<div id="lockErr" class="small" style="color:var(--danger);margin-top:9px;display:none"></div>' +
      '<button class="btn btn-primary" style="margin-top:12px;width:100%" data-act="lock-unlock">' + esc(L("افتح", "Unlock")) + "</button>" +
    "</div></div>";
  const i = document.getElementById("lockPass");
  if (i) i.focus();
}

async function init() {
  if (typeof DB.init === 'function' && !DB.pass) {
    try { await Promise.race([DB.init(), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}
  }
  if (DB.locked) { showLockScreen(); return; }
  if (!DB.data || !DB.data.customers) DB.load();
  if (typeof Tenancy !== "undefined" && Tenancy.applyRole) Tenancy.applyRole();
  DB.onDeny = () => toast(t("team.denied") + " (" + Tenancy.roles[Tenancy.role()][APP.lang] + ")", "err");
  applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  DB.on(() => renderPage());
  renderPage();
  if (typeof DB.onReady === "function") DB.onReady(function () { if (DB.data) renderPage(); });
  window.addEventListener("hashchange", () => renderPage());
  const gs = document.getElementById("gsearch");
  if (gs) gs.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { gs.blur(); renderSearch(""); } });
}
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-nid]");
  if (!n) return;
  if (markNotificationRead(n.dataset.nid)) renderBell();
});

document.addEventListener("DOMContentLoaded", init);

function viewCustomer(id) {
  const s = customer360(id);
  if (!s) return '<div class="page-head"><div><h1>' + esc(L("العميل مش موجود", "Customer not found")) + '</h1></div></div><a class="btn btn-ghost" href="#/crm/customers">' + esc(L("رجوع للعملاء", "Back to customers")) + "</a>";
  const c = s.customer; const today = todayISO();
  const list = (items, f) => items.length ? '<div class="stack" style="gap:9px">' + items.map(f).join("") + "</div>" : '<p class="small muted">' + esc(L("مفيش سجلات.", "No records.")) + "</p>";
  return '<div class="page-head"><div><h1>' + esc(pick(c, "name")) + '</h1><p class="sub">' + esc((c.company || "") + (c.email ? " · " + c.email : "") + (c.phone ? " · " + c.phone : "")) + "</p></div>" +
    '<a class="btn btn-ghost" href="#/crm/customers">' + esc(L("رجوع للعملاء", "Back to customers")) + "</a></div>" +
    '<div class="grid g4">' +
      kpi(L("إجمالي الفواتير", "Billed"), fmtMoney(s.billed, true), s.invoices.length + L(" فاتورة", " invoices")) +
      kpi(L("محصّل", "Paid"), fmtMoney(s.paid, true), "") +
      kpi(L("مستحق", "Outstanding"), fmtMoney(s.outstanding, true), L("منه متأخر: ", "overdue: ") + fmtMoney(s.overdue, true)) +
      kpi(L("مهام مفتوحة", "Open tasks"), String(s.openTasks), s.projects.length + L(" مشروع", " projects")) +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(t("fin.tab.invoices"), "", list(s.invoices, (i) => '<div class="row-between small"><span class="num">' + esc(i.number) + '</span><span class="muted">' + esc(fmtDate(i.due)) + '</span><b class="num">' + fmtMoney(i.amount) + "</b>" + badge(t("fin.inv." + (i.status !== "paid" && i.due < today ? "overdue" : i.status)), i.status === "paid" ? "b-ok" : (i.due < today ? "b-danger" : "b-warn")) + "</div>")) +
      card(t("proj.list"), "", list(s.projects, (p) => '<a class="row-between small" href="#/projects/' + p.id + '"><span>' + esc(pick(p, "name")) + '</span><span class="muted">' + fmtMoney(p.budget, true) + "</span></a>")) +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("crm.tab.leads"), "", list(s.leads, (l) => '<div class="row-between small"><span>' + esc(pick(l, "name")) + '</span><b class="num">' + fmtMoney(l.value, true) + "</b></div>")) + "</div>";
}
/* ---- i18n.js ---- */
const I18N = {
  ar: {
    
    
    "app.os": "نظام تشغيل الأعمال والحياة",
    "app.demo_notice": "نسخة تعمل بالكامل في المتصفح. كل البيانات تُحفظ على جهازك فقط، ولا تُرسل لأي سيرفر.",

    "common.save": "حفظ", "common.cancel": "إلغاء", "common.delete": "حذف", "common.edit": "تعديل",
    "common.close": "إغلاق", "common.search": "بحث", "common.all": "الكل",
    "common.actions": "إجراءات", "common.status": "الحالة", "common.date": "التاريخ",
    "common.amount": "المبلغ", "common.notes": "ملاحظات", 
    "common.saved": "تم الحفظ", "common.deleted": "تم الحذف", "common.required": "هذا الحقل مطلوب",
    "common.loading": "جاري التحميل…", "common.no_data": "لا توجد بيانات بعد",
    "common.crash": "حصل خطأ غير متوقع. بياناتك لسه على الجهاز ده.",
    "store.full": "مساحة التخزين على الجهاز مليت، فالتغيير الأخير ما اتحفظش. نزّل نسخة احتياطية من الاستمرارية وامسح بيانات قديمة.", "common.reload": "إعادة تحميل",
    "common.no_data_hint": "ابدأ بإضافة أول سجل، أو استعد البيانات التجريبية من الإعدادات.",
    "common.confirm_delete": "تأكيد الحذف", "common.confirm_delete_q": "هل تريد حذف هذا السجل؟ لا يمكن التراجع.",
    "common.yes_delete": "نعم، احذف", 
    "common.currency": "ج.م", "common.days": "يوم", "common.month": "شهر",
    
    "common.reset": "إعادة ضبط", 
    "common.soon": "قريبًا", 
    "common.progress": "التقدم", 
    "common.due": "الاستحقاق", "common.overdue": "متأخر",
    "common.showing": "عرض", "common.value": "القيمة",
    "common.language": "اللغة", "common.theme": "المظهر",
    "common.dark": "داكن", "common.light": "فاتح", 
    "common.computed": "محسوب", "common.assumptions": "الافتراضات", "common.result": "النتيجة",
    "common.model": "النموذج", "common.solve": "احسب", 
    "common.error_input": "راجع المدخلات: القيم لازم تكون أرقام صحيحة وغير متعارضة.",
    "common.export": "تصدير JSON", "common.reset_demo": "استعادة البيانات التجريبية",
    "common.reset_demo_q": "هيحذف كل تعديلاتك ويرجّع البيانات التجريبية. متأكد؟",
    "common.reset_done": "تم استعادة البيانات التجريبية",
    "common.export_done": "تم تنزيل نسخة من بياناتك",

    "nav.dashboard": "مركز القيادة", "nav.calendar": "التقويم", "nav.docs": "المستندات", "nav.knowledge": "المعرفة", "nav.crm": "العملاء والمبيعات", "nav.projects": "المشروعات",
    "nav.tasks": "المهام", "nav.finance": "المالية", "nav.ledger": "الدفتر", "ledger.title": "الدفتر المحاسبي", "ledger.tab.tb": "ميزان المراجعة", "ledger.tab.pl": "الأرباح والخسائر", "ledger.tab.bs": "الميزانية", "ledger.postings": "حسابات متحركة", "ledger.accounts": "حساب", "ledger.debits": "إجمالي المدين", "ledger.credits": "إجمالي الدائن", "ledger.total": "إجمالي", "ledger.period": "من القيود المسجلة", "ledger.balanced": "متوازن", "ledger.unbalanced": "غير متوازن", "ledger.account": "الحساب", "ledger.debit": "مدين", "ledger.credit": "دائن", "ledger.balance": "الرصيد", "ledger.revenue": "الإيرادات", "ledger.expense": "المصروفات", "ledger.net": "صافي الربح", "ledger.margin": "هامش الربح", "ledger.assets": "الأصول", "ledger.liabilities": "الالتزامات", "ledger.equity": "حقوق الملكية", "ledger.check": "الأصول = الالتزامات + حقوق الملكية", "ledger.tb_note": "ميزان مراجعة بالقيود المزدوجة: مجموع المدين لازم يساوي مجموع الدائن.", "ledger.pl_note": "الإيرادات ناقص المصروفات من نفس القيود.", "ledger.bs_note": "الأصول والالتزامات وحقوق الملكية بما فيها ربح الفترة.", "ledger.empty": "مفيش قيود بعد", "ledger.empty_hint": "أضف فاتورة أو مصروف من المالية، والقيود بتتسجل تلقائيًا.", "ledger.type.asset": "أصول", "ledger.type.liability": "التزامات", "ledger.type.equity": "حقوق ملكية", "ledger.type.income": "إيرادات", "ledger.type.expense": "مصروفات", "ledger.sub": "كل فاتورة ومصروف بيتسجلوا طرفين متساويين، وميزان المراجعة والأرباح والميزانية كلهم محسوبين من نفس القيود.", "nav.hr": "الموارد البشرية",
    "nav.inventory": "المخزون", "nav.or": "بحوث العمليات", "nav.personal": "حياة شخصية",
    "nav.ai": "الذكاء والتحليلات", "nav.bi": "لوحات التحليل", "nav.twin": "التوأم الرقمي", "nav.continuity": "استمرارية الأعمال", "nav.pcal": "التقويم الشخصي", "nav.story": "وضع القصة", "nav.team": "الفريق والصلاحيات", "nav.companies": "الشركات", "team.denied": "الدور الحالي مش مسموحله بالعملية دي", "nav.automation": "الأتمتة والتكامل", "nav.risk": "المخاطر", "nav.intel": "ذكاء العملاء", "nav.settings": "الإعدادات", "nav.search": "البحث الشامل", "nav.security": "الأمان والخصوصية", "nav.api": "واجهة الـ API", "nav.planner": "المخطط", "nav.contracts": "العقود والقانون", "nav.quality": "إدارة الجودة", "nav.innovation": "إدارة الابتكار", "nav.procurement": "المشتريات والتوريد", "nav.aior": "الذكاء وبحوث العمليات", "nav.salesagent": "وكيل المبيعات", "nav.knowledgeagent": "وكيل المعرفة", "nav.opsagent": "وكيل العمليات", "nav.portal": "بوابة العملاء", "nav.integrations": "التكاملات", "nav.workforce": "فريق الوكلاء", "nav.industry": "ذكاء القطاعات", "nav.esg": "الاستدامة والحوكمة", "nav.globalbi": "الأسواق والتوسع الدولي", "nav.notifications": "الإشعارات", "nav.plans": "الاشتراك والخطط", "nav.operations": "إدارة العمليات", "nav.strategy": "التخطيط الاستراتيجي", "nav.learning": "التعلم والمعرفة", "ops.newProc": "إجراء جديد",
  "nav.holding": "الشركات القابضة",
  "nav.workflow": "سير العمل",
  "nav.events": "الأحداث والويب هوكس",
  "nav.collab": "التواصل والتعاون",
  "nav.nlp": "البرمجة غير الخطية",
  "nav.mining": "التنقيب في العمليات",
    "nav.eco": "المنظومة", "nav.group.business": "منظومة الأعمال", "nav.group.intel": "الذكاء والقرار",
    "nav.group.personal": "المساحة الشخصية", "nav.group.system": "النظام",

    "top.search": "ابحث في العملاء، المشروعات، المهام، الفواتير…",
    "top.notifications": "الإشعارات", "top.no_notifications": "لا إشعارات جديدة",
    "top.notifications_hint": "الإشعارات محسوبة من بياناتك الآن (متأخرات، مخزون، فواتير).",
    
    "search.no_results": "مفيش نتائج مطابقة", 

    "dash.title": "مركز قيادة الشركة", "dash.sub": "صورة واحدة عن الإيرادات والمشروعات والفريق والمخزون — كل رقم محسوب من بياناتك الحالية.",
    "dash.kpi.revenue": "الإيراد المحقّق", "dash.kpi.expenses": "المصروفات", "dash.kpi.profit": "صافي الربح",
    "dash.kpi.pipeline": "قيمة مسار المبيعات", 
    
    "dash.chart.money": "الإيراد مقابل المصروف", "dash.chart.money_sub": "آخر 6 أشهر، محسوب من الفواتير المسددة والمصروفات",
    "dash.chart.pipeline": "مسار المبيعات", "dash.chart.pipeline_sub": "قيمة الفرص في كل مرحلة",
    "dash.chart.tasks": "حالة المهام", "dash.chart.tasks_sub": "توزيع المهام المفتوحة على الحالات",
    "dash.chart.projects": "تقدم المشروعات", "dash.chart.projects_sub": "نسبة إنجاز المهام لكل مشروع نشط",
    "dash.chart.cash": "التدفق النقدي", "dash.chart.cash_sub": "صافي الشهر = مسدد − مصروفات",
    "dash.attention": "محتاج قرارك", "dash.attention_sub": "محسوبة من البيانات: متأخرات، فواتير، مخزون",
    "dash.activity": "أقرب استحقاقات", "dash.activity_sub": "المهام والفواتير الأقرب في التاريخ",
    "dash.all_clear": "مفيش حاجة متأخرة دلوقتي",
    "dash.all_clear_sub": "كل المهام والفواتير والمخزون في الحدود الآمنة.",
    "dash.quick": "اختصارات", "dash.quick_sub": "أسرع طريق لأكتر المهام تكرارًا",

    "crm.title": "العملاء والمبيعات", "crm.sub": "قاعدة عملاء كاملة ومسار مبيعات بمراحل — كل تغيير في المرحلة بيتحدث في لوحة القيادة فورًا.",
    "crm.tab.customers": "العملاء", "crm.tab.leads": "مسار المبيعات",
    "crm.customer": "عميل", "crm.customers": "العملاء", "crm.lead": "فرصة", "crm.leads": "الفرص",
    "crm.f.name": "اسم العميل", "crm.f.nameEn": "الاسم بالإنجليزية", "crm.f.email": "البريد",
    "crm.f.phone": "الهاتف", "crm.f.segment": "الشريحة", "crm.f.owner": "مسؤول الحساب",
    "crm.f.value": "قيمة التعامل", "crm.f.since": "عميل من", "crm.f.company": "الشركة",
    "crm.f.stage": "المرحلة", "crm.f.probability": "احتمال الإغلاق %", "crm.f.source": "المصدر",
    "crm.seg.enterprise": "مؤسسي", "crm.seg.smb": "شركات صغيرة", "crm.seg.startup": "شركات ناشئة",
    "crm.seg.individual": "أفراد",
    "crm.stage.new": "جديدة", "crm.stage.contacted": "تم التواصل", "crm.stage.qualified": "مؤهلة",
    "crm.stage.proposal": "عرض سعر", "crm.stage.won": "مكسوبة", "crm.stage.lost": "خسرت",
    "crm.advance": "نقل للمرحلة التالية", "crm.regress": "إرجاع",
    "crm.weighted": "القيمة المرجّحة", "crm.weighted_sub": "القيمة × احتمال الإغلاق لكل فرصة مفتوحة",
    "crm.empty_customers": "مفيش عملاء لسه", 
    "crm.new_customer": "عميل جديد", "crm.new_lead": "فرصة جديدة", 
    "crm.search_ph": "ابحث بالاسم أو الشركة",

    "proj.title": "المشروعات", "proj.sub": "كل مشروع بمراحله ومهامه وميزانيته، مع مخطط زمني ومخطط جانت محسوب من تواريخ المهام.",
    "proj.list": "المشروعات", "proj.new": "مشروع جديد", "proj.f.name": "اسم المشروع",
    "proj.f.nameEn": "الاسم بالإنجليزية", "proj.f.client": "العميل", "proj.f.start": "البداية",
    "proj.f.end": "النهاية", "proj.f.budget": "الميزانية", "proj.f.spent": "المصروف",
    "proj.f.manager": "مدير المشروع", "proj.status.planning": "تخطيط", "proj.status.active": "جاري",
    "proj.status.at_risk": "معرض للخطر", "proj.status.done": "مكتمل",
    "proj.tab.overview": "نظرة عامة", "proj.tab.gantt": "المخطط الزمني", "proj.tab.tasks": "المهام",
    "proj.tab.schedule": "الجدولة", "proj.sched.title": "جدولة بالتبعيات", "proj.sched.note": "محسوبة من مدة كل مهمة والتبعيات بينها: بداية ونهاية أبكر وقت، والهامش، والمسار الحرج.", "proj.sched.duration": "مدة المشروع", "proj.sched.critical": "المسار الحرج", "proj.sched.slack": "الهامش", "proj.sched.days": "يوم", "proj.sched.deps": "تبعيات", "proj.sched.cycle": "التبعيات بين مهام المشروع بتعمل حلقة مقفولة، فمفيش جدولة ممكنة.", "proj.sched.empty": "مفيش تبعيات مسجلة على مهام المشروع.", "proj.budget_used": "الميزانية المستهلكة", "proj.tasks_done": "مهام مكتملة", "proj.days_left": "يوم متبقي",
    "proj.no_tasks": "مفيش مهام على المشروع ده", 
    "proj.empty": "مفيش مشروعات لسه", 
    "proj.gantt_note": "المخطط محسوب من تواريخ بداية ونهاية كل مهمة. الأحمر = مهمة متأخرة.",

    "task.title": "المهام", "task.sub": "مهام المشروعات والمهام المستقلة في مكان واحد، بفلاتر وبحث وتحديث فوري.",
    "task.new": "مهمة جديدة", "task.f.title": "عنوان المهمة", "task.f.project": "المشروع",
    "task.f.assignee": "المسؤول", "task.f.due": "تاريخ الاستحقاق", "task.f.status": "الحالة",
    "task.f.priority": "الأولوية", "task.f.desc": "وصف",
    "task.status.todo": "للتنفيذ", "task.status.doing": "جاري", "task.status.review": "مراجعة",
    "task.status.done": "مكتملة",
    "task.pri.low": "منخفضة", "task.pri.medium": "متوسطة", "task.pri.high": "عالية", "task.pri.urgent": "عاجلة",
    "task.empty": "مفيش مهام مطابقة", "task.overdue_only": "المتأخرة فقط", 
    "task.count_open": "مفتوحة", "task.count_done": "مكتملة", "task.count_late": "متأخرة",

    "fin.title": "المالية", "fin.sub": "فواتير ومصروفات وتدفق نقدي محسوب شهرًا بشهر. الأرقام هنا هي نفسها المستخدمة في لوحة القيادة.",
    "fin.tab.invoices": "الفواتير", "fin.tab.expenses": "المصروفات", "fin.tab.cash": "التدفق النقدي",
    "fin.invoice": "فاتورة", "fin.new_invoice": "فاتورة جديدة", "fin.new_expense": "مصروف جديد",
    "fin.f.number": "رقم الفاتورة", "fin.f.customer": "العميل", "fin.f.issue": "تاريخ الإصدار",
    "fin.f.due": "تاريخ الاستحقاق", "fin.f.status": "الحالة", "fin.f.amount": "المبلغ",
    "fin.f.category": "البند", "fin.f.vendor": "الجهة", "fin.f.date": "التاريخ", "fin.f.notes": "ملاحظات",
    "fin.inv.draft": "مسودة", "fin.inv.sent": "مرسلة", "fin.inv.paid": "مسددة", "fin.inv.overdue": "متأخرة",
    "fin.receivable": "مستحق ليك", "fin.collected": "محصّل", "fin.expenses_total": "إجمالي المصروفات",
    "fin.net": "الصافي", "fin.empty_inv": "مفيش فواتير", "fin.empty_exp": "مفيش مصروفات",
    "fin.cash_note": "التدفق محسوب من الفواتير المسددة ناقص المصروفات، بنفس تاريخ العملية.",
    "fin.mark_paid": "تسجيل السداد",

    "hr.title": "الموارد البشرية", "hr.sub": "ملفات الفريق والأقسام والرواتب، وسجل حضور وانصراف، وطلبات إجازة بأرصدة محسوبة.",
    "hr.new": "موظف جديد", "hr.f.name": "الاسم", "hr.f.nameEn": "الاسم بالإنجليزية",
    "hr.f.role": "المسمى الوظيفي", "hr.f.dept": "القسم", "hr.f.email": "البريد", "hr.f.salary": "الراتب",
    "hr.f.hired": "تاريخ التعيين", "hr.f.status": "الحالة", "hr.f.performance": "تقييم الأداء",
    "hr.status.active": "على رأس العمل", "hr.status.leave": "إجازة", "hr.status.ended": "منتهي",
    "hr.empty": "مفيش موظفين", "hr.headcount": "عدد الفريق", "hr.payroll": "إجمالي الرواتب",
    "hr.avg_tenure": "متوسط مدة الخدمة", "hr.by_dept": "التوزيع على الأقسام", "hr.perf": "الأداء",
    "hr.years": "سنة",
    "hr.tab.team": "الفريق", "hr.tab.attendance": "الحضور", "hr.tab.leave": "الإجازات",
    "hr.att.kpi_present": "حاضر النهارده", "hr.att.kpi_late": "متأخر النهارده", "hr.att.kpi_leave": "في إجازة", "hr.att.kpi_rate": "الانتظام",
    "hr.att.today": "سجل النهارده", "hr.att.today_sub": "تسجيل الحضور والانصراف. الحضور بعد بداية الوردية (٩:٠٠) بيتحسب تأخير، والانصراف هو اللي بيحوّل الوقتين لساعات.",
    "hr.att.weekend_note": "النهارده مش يوم عمل (الجمعة والسبت راحة)، فالتسجيل مقفول.",
    "hr.att.f.in": "الحضور", "hr.att.f.out": "الانصراف", "hr.att.f.hours": "الساعات",
    "hr.att.in": "تسجيل حضور", "hr.att.out": "تسجيل انصراف",
    "hr.att.checked_in": "تم تسجيل الحضور", "hr.att.checked_out": "تم تسجيل الانصراف",
    "hr.att.already": "اليوم مسجل بالفعل", "hr.att.weekend": "النهارده مش يوم عمل", "hr.att.fail": "مش قادر أسجل الحركة",
    "hr.att.state.present": "حاضر", "hr.att.state.late": "متأخر", "hr.att.state.leave": "إجازة", "hr.att.state.absent": "غايب", "hr.att.state.none": "لسه مسجلش",
    "hr.att.sum": "ملخص ٣٠ يوم", "hr.att.sum_sub": "الحضور مقابل أيام العمل المتوقعة، بعد استبعاد الإجازات المعتمدة والجمعة والسبت.",
    "hr.att.present_of": "حضور", "hr.att.late_days": "تأخير", "hr.att.absent": "غياب", "hr.att.rate": "الانتظام", "hr.att.empty": "مفيش سجلات في الفترة دي",
    "hr.lv.new": "طلب إجازة", "hr.lv.pending": "طلبات محتاجة موافقة", "hr.lv.pending_sub": "الموافقة بتخصم الأيام من رصيد الإجازة السنوية، والرفض بيسيب الرصيد زي ما هو.",
    "hr.lv.none_pending": "مفيش طلبات معلقة", "hr.lv.approve": "موافقة", "hr.lv.reject": "رفض",
    "hr.lv.balance": "أرصدة الإجازات", "hr.lv.balance_sub": "الرصيد المستحق بيتحسب نسبيًا من أول السنة أو تاريخ التعيين، والأيام بتتحسب أيام عمل بس.",
    "hr.lv.history": "سجل الطلبات", "hr.lv.days": "يوم", "hr.lv.empty": "مفيش طلبات إجازة",
    "hr.lv.type.annual": "سنوية", "hr.lv.type.sick": "مرضية", "hr.lv.type.unpaid": "بدون أجر",
    "hr.lv.status.pending": "معلق", "hr.lv.status.approved": "معتمد", "hr.lv.status.rejected": "مرفوض",
    "hr.lv.accrued": "المستحق", "hr.lv.used": "المستخدم", "hr.lv.pending_days": "معلق", "hr.lv.remaining": "المتبقي",
    "hr.lv.f.type": "النوع", "hr.lv.f.from": "من", "hr.lv.f.to": "إلى", "hr.lv.f.reason": "السبب",
    "hr.lv.over": "الطلب أكبر من الرصيد المتبقي",

    "inv.title": "المخزون", "inv.sub": "أصناف ومستودعات وحدود إعادة طلب. كل صنف بيحسب له EOQ ونقطة إعادة الطلب من أرقامه.",
    "inv.new": "صنف جديد", "inv.f.name": "اسم الصنف", "inv.f.nameEn": "الاسم بالإنجليزية",
    "inv.f.sku": "الكود", "inv.f.qty": "الكمية", "inv.f.reorder": "حد إعادة الطلب", "inv.po.title": "أوامر الشراء", "inv.po.note": "أمر الشراء بيتعمل من قائمة إعادة الطلب، والاستلام هو اللي بيزوّد المخزون. التحويل بين المستودعات والتوريد الخارجي محتاج سيرفر.", "inv.po.create": "أمر شراء من قائمة إعادة الطلب", "inv.po.receive": "استلام", "inv.po.open": "مفتوح", "inv.po.received": "تم الاستلام", "inv.po.lines": "بنود", "inv.po.empty": "مفيش أوامر شراء. اعمل أمر من قائمة إعادة الطلب.", "inv.po.nothing": "مفيش صنف تحت حد إعادة الطلب.", "inv.f.cost": "تكلفة الوحدة",
    "inv.f.price": "سعر البيع", "inv.f.warehouse": "المستودع", "inv.f.supplier": "المورد",
    "inv.empty": "مفيش أصناف", "inv.low": "تحت حد إعادة الطلب", "inv.value": "قيمة المخزون",
    "inv.items": "أصناف", "inv.units": "وحدة", "inv.status.ok": "متاح", "inv.status.low": "منخفض",
    "inv.status.out": "نفد",

    "or.title": "بحوث العمليات والتحسين", "or.sub": "نماذج رياضية حقيقية بتتحسب في المتصفح: البرمجة الخطية والصحيحة، النقل، التخصيص، المخزون، المسار الحرج، التنبؤ، الطوابير، نظرية الألعاب والقرار، المحاكاة، والشبكات. كل نتيجة بتعرض النموذج والقيود والافتراضات.",
    "or.tab.lp": "برمجة خطية", "or.tab.transport": "النقل", "or.tab.assign": "التخصيص",
    "or.tab.eoq": "المخزون", "or.tab.cpm": "المسار الحرج", "or.tab.forecast": "التنبؤ",
    "or.tab.queue": "الطوابير",
    "or.lp.title": "مزيج الإنتاج الأمثل", "or.lp.sub": "حدد المنتجات وربح الوحدة والموارد المتاحة. الحل بيطلع بالـ Simplex.",
    "or.lp.profit": "ربح الوحدة", 
    "or.lp.available": "المتاح", 
    "or.lp.result": "الربح الأمثل", "or.lp.binding": "القيود المُلزِمة",
    "or.lp.sensitivity": "الحساسية", "or.lp.sensitivity_note": "السعر الظلّي محسوب بإعادة حل النموذج بعد زيادة كل مورد بوحدة واحدة.",
    "or.lp.shadow": "قيمة الوحدة الإضافية", "or.lp.slack": "الفائض",
    "or.transport.title": "نموذج النقل", "or.transport.sub": "من مستودعين أو أكثر لعملاء أو أكثر بأقل تكلفة شحن.",
    "or.transport.cost": "تكلفة الشحن", "or.transport.supply": "المعروض", "or.transport.demand": "المطلوب",
    "or.transport.alloc": "خطة التوزيع", "or.transport.total": "أقل تكلفة نقل",
    "or.transport.infeasible": "العرض أقل من الطلب: زوّد المعروض أو قلل الطلب.",
    "or.assign.title": "نموذج التخصيص", "or.assign.sub": "توزيع مهام أو أشخاص على أعمال بأقل تكلفة أو أعلى كفاءة، بخوارزمية Hungarian.",
    "or.assign.efficiency": "الكفاءة",
    "or.assign.result": "أفضل تخصيص", "or.assign.total": "إجمالي الكفاءة",
    "or.eoq.title": "تحسين المخزون", "or.eoq.sub": "الكمية الاقتصادية للطلب (EOQ) ونقطة إعادة الطلب ومخزون الأمان.",
    "or.eoq.demand": "الطلب السنوي", "or.eoq.order_cost": "تكلفة الطلب", "or.eoq.hold": "تكلفة التخزين للوحدة/سنة",
    "or.eoq.lead": "مدة التوريد (يوم)", "or.eoq.dev": "انحراف الطلب اليومي", "or.eoq.service": "مستوى الخدمة %",
    "or.eoq.q": "الكمية الاقتصادية", "or.eoq.rop": "نقطة إعادة الطلب", 
    "or.eoq.orders": "عدد الطلبات/سنة", "or.eoq.cost": "إجمالي تكلفة المخزون/سنة",
    "or.cpm.title": "المسار الحرج", "or.cpm.sub": "أقصر مدة للمشروع وأي الأنشطة حرجة. الحساب مرور أمامي وخلفي كامل.",
    "or.cpm.act": "النشاط", "or.cpm.dur": "المدة (يوم)", "or.cpm.pred": "يعتمد على",
    "or.cpm.total": "مدة المشروع", "or.cpm.float": "المرونة",
    "or.cpm.es": "بداية مبكرة", "or.cpm.ef": "نهاية مبكرة",
    "or.cpm.ls": "بداية متأخرة", "or.cpm.lf": "نهاية متأخرة",
    "or.fc.title": "التنبؤ بالإيراد", "or.fc.sub": "اتجاه خطي + متوسط متحرك + موسمية بسيطة، مع قياس الخطأ والافتراضات.",
    "or.fc.source": "مصدر البيانات", "or.fc.from_invoices": "من فواتير المنصة",
    "or.fc.periods": "فترات التوقع", "or.fc.next": "التوقع للفترات القادمة", "or.fc.mape": "متوسط نسبة الخطأ MAPE",
    "or.fc.method": "الطريقة", "or.fc.trend": "ميل الاتجاه/شهر", "or.fc.empty": "محتاج ٤ فترات على الأقل عشان أطلع توقع.",
    "or.q.title": "نظرية الطوابير M/M/1", "or.q.sub": "تحليل نقطة خدمة واحدة: متوسط الانتظار وطول الطابور ونسبة الانشغال.",
    "or.q.lambda": "معدل الوصول (عميل/ساعة)", "or.q.mu": "معدل الخدمة (عميل/ساعة)",
    "or.q.rho": "نسبة الانشغال", "or.q.lq": "متوسط الطابور", "or.q.l": "متوسط عدد العملاء بالمنظومة",
    "or.q.wq": "متوسط الانتظار (دقيقة)", "or.q.w": "متوسط الوقت بالمنظومة (دقيقة)",
    "or.q.invalid": "معدل الخدمة لازم يكون أكبر من معدل الوصول، وإلا الطابور بيكبر بلا نهاية.",
    "or.tab.knapsack": "البرمجة الصحيحة", "or.tab.game": "نظرية الألعاب", "or.tab.decision": "نظرية القرار",
    "or.tab.sim": "المحاكاة", "or.tab.network": "الشبكات",
    "or.invalid": "البيانات غير صالحة. راجع الأرقام.",
    "or.k.title": "البرمجة الصحيحة — حقيبة 0/1", "or.k.sub": "اختيار العناصر بأعلى قيمة تحت سقف وزن، بحل دقيق بالبرمجة الديناميكية، مع حد الاسترخاء الخطي وفجوة التكامل.",
    "or.k.weights": "أوزان العناصر", "or.k.values": "قيم العناصر", "or.k.capacity": "سعة الحقيبة",
    "or.k.chosen": "العناصر المختارة", "or.k.value": "أعلى قيمة", "or.k.weight": "الوزن المستخدم",
    "or.k.lp": "حد الاسترخاء الخطي", "or.k.gap": "فجوة التكامل",
    "or.k.note": "الحل دقيق: برمجة ديناميكية على السعة، مش تقريب ولا تخمين.",
    "or.g.title": "نظرية الألعاب — لعبة صفرية المجموع", "or.g.sub": "قيمة اللعبة والاستراتيجية المختلطة للاعبين، محسوبة ببرمجة خطية على المصفوفة.",
    "or.g.row": "لاعب ١ — صف", "or.g.value": "قيمة اللعبة",
    "or.g.rowmix": "استراتيجية اللاعب ١", "or.g.colmix": "استراتيجية اللاعب ٢", "or.g.check": "المكسب المتوقع عند التوازن",
    "or.g.note": "كل استراتيجية مجموعها ١٠٠٪، والقيمة هي اللي اللاعب ١ يقدر يضمنها مهما لعب الخصم.",
    "or.d.title": "نظرية القرار", "or.d.sub": "القيمة المتوقعة لكل بديل، وقيمة المعلومة الكاملة، والبديل الأقل ندمًا في أسوأ حالة.",
    "or.d.alts": "بديل", "or.d.probs": "احتمالات الحالات", "or.d.emv": "القيمة المتوقعة",
    "or.d.best": "أفضل بديل بالقيمة المتوقعة", "or.d.evpi": "قيمة المعلومة الكاملة",
    "or.d.minimax": "أقل ندم (Minimax Regret)", "or.d.note": "الاحتمالات لازم مجموعها ١٠٠٪، والصفوف بنفس عدد الحالات.",
    "or.s.title": "المحاكاة — مونت كارلو", "or.s.sub": "توزيع النتيجة على آلاف المحاولات بمولّد ثابت البذرة، فتقدر تعيد نفس النتيجة في أي وقت.",
    "or.s.base": "المتوسط الشهري", "or.s.sd": "الانحراف المعياري", "or.s.trials": "عدد المحاولات", "or.s.seed": "البذرة",
    "or.s.mean": "المتوسط المحاكى", "or.s.p10": "المتشائم (P10)", "or.s.p50": "الوسيط (P50)", "or.s.p90": "المتفائل (P90)",
    "or.s.loss": "احتمال الخسارة", "or.s.range": "المدى", "or.s.note": "توزيع طبيعي حول المتوسط، والبذرة الثابتة تخلي النتيجة قابلة للتكرار والمراجعة.",
    "or.n.title": "تحسين الشبكات", "or.n.sub": "أقصر مسار (Dijkstra) وأقصى تدفق (Edmonds-Karp) على نفس الشبكة، مع القطع الأدنى.",
    "or.n.edges": "الحواف (مثال: 0-1:4, 0-2:1)", "or.n.nodes": "عدد العقد", "or.n.source": "المصدر", "or.n.sink": "الهدف",
    "or.n.path": "أقصر مسار", "or.n.cost": "تكلفة المسار", "or.n.flow": "أقصى تدفق", "or.n.cut": "القطع الأدنى",
    "or.n.note": "أقصى تدفق = سعة القطع الأدنى، والنتيجة محسوبة بالخوارزمية مش بالتقدير.",
    "or.not_built": "نماذج مش في النسخة دي",
    "or.not_built_list": "البرمجة غير الخطية، والربط بين الذكاء الاصطناعي والتحسين (محتاج موديل وسيرفر). البرمجة الصحيحة والديناميكية، نظرية الألعاب والقرار، المحاكاة، والشبكات بقت شغالة في تابات مستقلة فوق.",
    "or.solved_in": "الحل اتحسب في المتصفح",
    

    "per.title": "مساحة الحياة الشخصية", "per.sub": "بياناتك الشخصية في مكان منفصل تمامًا عن بيانات الشركة.",
    "per.isolation": "المساحة دي معزولة عن بيانات الشركة: مهامك الشخصية وأهدافك وعاداتك ومصروفاتك متخزنة في مساحة مستقلة، ومش بتظهر في لوحة قيادة الشركة ولا في تقاريرها.",
    "per.tab.overview": "نظرة عامة", "per.tab.assistant": "المساعد الشخصي", "per.tab.tasks": "المهام", "per.tab.goals": "الأهداف",
    "per.tab.habits": "العادات", "per.tab.finance": "المصروفات",
    "per.new_task": "مهمة شخصية", "per.new_goal": "هدف", "per.new_habit": "عادة", "per.new_expense": "مصروف",
    "per.f.title": "العنوان", "per.f.due": "الموعد", "per.f.done": "منجزة", "per.f.target": "المستهدف",
    "per.f.current": "الحالي", "per.f.unit": "الوحدة", "per.f.deadline": "الموعد النهائي",
    "per.f.habit": "العادة", "per.f.category": "البند",
    "per.goals_progress": "تقدم الأهداف", "per.habits_week": "عادات الأسبوع", "per.today_tasks": "مهام اليوم",
    "per.spend_month": "مصروف الشهر", "per.balance": "المتبقي من الميزانية", "per.budget": "الميزانية الشهرية",
    "per.streak": "أيام متتالية", "per.empty": "المساحة فاضية — ابدأ بإضافة حاجة.",
    "per.done_today": "خلصت النهاردة", 

    "ai.title": "الذكاء والتحليلات", "ai.lead": "مش شغالة في النسخة دي، وهقولك ليه بصراحة.",
    "ai.why": "الذكاء الاصطناعي الحقيقي محتاج سيرفر ومفاتيح API وقاعدة بيانات مشتركة. النسخة الحالية موقع ثابت في المتصفح، فمفيش أي استدعاء AI حقيقي جوّاها. أي حاجة هنا هتبقى شكل من غير وظيفة، ومش هعمل ده.",
    "ai.what_works": "اللي شغال بدلًا منه",
    "ai.works_list": "محرك بحوث العمليات بيحسب فعليًا (Simplex، Hungarian، CPM، EOQ، تنبؤ)، والتحليلات في لوحة القيادة محسوبة من بياناتك. ده التحليل الحقيقي المتاح الآن.",
    "ai.planned": "المخطط بعد نسخة السيرفر",
    "ai.planned_list": "مساعد مركزي، محلل، مخطط، وكلاء متخصصون، حوكمة وصلاحيات للوكلاء، RAG على مستنداتك، وتحويل التوصيات لمهام.",
    "auto.title": "الأتمتة والتكامل", "auto.lead": "قواعد حقيقية على بياناتك المحلية.",
    "auto.why": "التشغيل في الخلفية والجدولة والـWebhooks والإيميل محتاجين سيرفر. اللي هنا بيشتغل على بياناتك المحلية لما تدوس تشغيل.",
    "set.title": "الإعدادات", "set.sub": "المظهر واللغة والبيانات.",
    "set.appearance": "المظهر واللغة", "set.data": "بياناتك", "set.data_sub": "كل البيانات متخزنة في متصفحك على الجهاز ده. مفيش سيرفر ولا حساب.",
    "set.about": "عن النسخة", "set.about_txt": "نسخة 1.0 — تطبيق ويب ثابت يعمل بالكامل في المتصفح. عربي/إنجليزي، RTL/LTR، وبيانات محلية. النسخة السحابية (حسابات، قاعدة بيانات مشتركة، AI حقيقي) هي المرحلة الجاية.",
    "set.share_note": "البيانات محفوظة على الجهاز ده فقط — مش مشتركة بين الأجهزة ولا بين المستخدمين. خد نسخة احتياطية بالتصدير، وارجعها بالاستيراد.",
    "set.import": "استيراد نسخة",
    "set.import_ok": "تم استيراد البيانات",
    "set.import_err": "الملف مش نسخة صالحة من بيانات NEXORA",
    "set.arch": "البنية والانتقال للسيرفر",
    "set.arch_txt": "البيانات كلها بتعدي على وحدة تخزين واحدة، والحسابات في وحدة منفصلة، والنصوص كلها في ملفات ترجمة، وأي استدعاء مستقبلي للذكاء الاصطناعي أو التكاملات بيعدي على محوّل واحد شغال محليًا دلوقتي. التحويل لقاعدة بيانات وسيرفر يتم من غير إعادة بناء الواجهة.",
    "set.arch_l1": "Store: قراءة وكتابة وتصدير واستيراد — نقطة التبديل الوحيدة",
    "set.arch_l2": "Domain: حسابات الأعمال والمؤشرات، من غير DOM",
    "set.arch_l3": "i18n: كل النصوص في ملفات ترجمة، عربي وإنجليزي",
    "set.arch_l4": "API: محوّل للذكاء الاصطناعي والتكاملات، بيرفض بوضوح لما مش متاح",
    "set.storage": "حجم البيانات المحفوظة", "set.engine": "محرك التخزين", "set.tenant": "الشركة والدور", "set.recover_note": "للاستعادة: صدّر نسخة كاملة بانتظام. عند فقدان البيانات أو تغيير المتصفح، استورد الملف من هنا فتعود كل السجلات.", "set.counts": "عدد السجلات",

    
    
    "soon.back": "ارجع لمركز القيادة"
  },

  en: {
    
    
    "app.os": "Intelligent Business & Life OS",
    "app.demo_notice": "A fully working browser version. All data stays on your device and never leaves it.",

    "common.save": "Save", "common.cancel": "Cancel", "common.delete": "Delete", "common.edit": "Edit",
    "common.close": "Close", "common.search": "Search", "common.all": "All",
    "common.actions": "Actions", "common.status": "Status", "common.date": "Date",
    "common.amount": "Amount", "common.notes": "Notes", 
    "common.saved": "Saved", "common.deleted": "Deleted", "common.required": "This field is required",
    "common.loading": "Loading…", "common.no_data": "Nothing here yet",
    "common.crash": "Something went wrong. Your data is still on this device.",
    "store.full": "The storage on this device is full, so the last change was not saved. Download a backup from Continuity and remove old data.", "common.reload": "Reload",
    "common.no_data_hint": "Add your first record, or restore the demo data from Settings.",
    "common.confirm_delete": "Confirm delete", "common.confirm_delete_q": "Delete this record? This cannot be undone.",
    "common.yes_delete": "Yes, delete", 
    "common.currency": "EGP", "common.days": "days", "common.month": "month",
    
    "common.reset": "Reset", 
    "common.soon": "Soon", 
    "common.progress": "Progress", 
    "common.due": "Due", "common.overdue": "Overdue",
    "common.showing": "Showing", "common.value": "Value",
    "common.language": "Language", "common.theme": "Theme",
    "common.dark": "Dark", "common.light": "Light", 
    "common.computed": "Computed", "common.assumptions": "Assumptions", "common.result": "Result",
    "common.model": "Model", "common.solve": "Solve", 
    "common.error_input": "Check the inputs: values must be valid numbers and a feasible model.",
    "common.export": "Export JSON", "common.reset_demo": "Restore demo data",
    "common.reset_demo_q": "This deletes your edits and restores the demo data. Continue?",
    "common.reset_done": "Demo data restored",
    "common.export_done": "A copy of your data was downloaded",

    "nav.dashboard": "Command Center", "nav.calendar": "Calendar", "nav.docs": "Documents", "nav.knowledge": "Knowledge", "nav.crm": "CRM & Sales", "nav.projects": "Projects",
    "nav.tasks": "Tasks", "nav.finance": "Finance", "nav.ledger": "Ledger", "ledger.title": "General ledger", "ledger.tab.tb": "Trial balance", "ledger.tab.pl": "Profit & loss", "ledger.tab.bs": "Balance sheet", "ledger.postings": "accounts in use", "ledger.accounts": "accounts", "ledger.debits": "Total debits", "ledger.credits": "Total credits", "ledger.total": "total", "ledger.period": "from posted entries", "ledger.balanced": "Balanced", "ledger.unbalanced": "Not balanced", "ledger.account": "Account", "ledger.debit": "Debit", "ledger.credit": "Credit", "ledger.balance": "Balance", "ledger.revenue": "Revenue", "ledger.expense": "Expenses", "ledger.net": "Net profit", "ledger.margin": "Net margin", "ledger.assets": "Assets", "ledger.liabilities": "Liabilities", "ledger.equity": "Equity", "ledger.check": "Assets = liabilities + equity", "ledger.tb_note": "Double-entry trial balance: total debits must equal total credits.", "ledger.pl_note": "Revenue minus expenses, from the same entries.", "ledger.bs_note": "Assets, liabilities and equity including the period result.", "ledger.empty": "No entries yet", "ledger.empty_hint": "Add an invoice or an expense in Finance and the entries post automatically.", "ledger.type.asset": "asset", "ledger.type.liability": "liability", "ledger.type.equity": "equity", "ledger.type.income": "income", "ledger.type.expense": "expense", "ledger.sub": "Every invoice and expense is posted twice, and the trial balance, profit and loss and balance sheet are all derived from those same entries.", "nav.hr": "HR", "nav.inventory": "Inventory",
    "nav.or": "Operations Research", "nav.personal": "Personal Life", "nav.ai": "AI & Insights", "nav.bi": "BI Dashboards", "nav.twin": "Digital Twin", "nav.continuity": "Continuity", "nav.pcal": "Personal calendar", "nav.story": "Story Mode", "nav.team": "Team & roles", "nav.companies": "Companies", "team.denied": "The current role is not allowed to do this",
  "nav.holding": "Holding",
  "nav.workflow": "Workflows",
  "nav.events": "Events & webhooks",
  "nav.collab": "Communication",
  "nav.nlp": "Nonlinear programming",
  "nav.mining": "Process mining",
    "nav.automation": "Automation", "nav.risk": "Risk", "nav.intel": "Customer intel", "nav.settings": "Settings", "nav.search": "Central search", "nav.security": "Security & privacy", "nav.api": "API platform", "nav.planner": "Planner", "nav.contracts": "Contracts & legal", "nav.quality": "Quality", "nav.innovation": "Innovation", "nav.procurement": "Procurement", "nav.aior": "AI + operations research", "nav.salesagent": "Sales agent", "nav.knowledgeagent": "Knowledge agent", "nav.opsagent": "Operations agent", "nav.portal": "Customer portal", "nav.integrations": "Integrations", "nav.workforce": "Agent workforce", "nav.industry": "Industry intelligence", "nav.esg": "ESG & sustainability", "nav.globalbi": "Markets & global intel", "nav.notifications": "Notifications", "nav.plans": "Subscription & plans", "nav.operations": "Operations", "nav.strategy": "Strategic planning", "nav.learning": "Learning & knowledge", "ops.newProc": "New procedure", "nav.eco": "Ecosystem",
    "nav.group.business": "Business OS", "nav.group.intel": "Intelligence & Decisions",
    "nav.group.personal": "Personal space", "nav.group.system": "System",

    "top.search": "Search customers, projects, tasks, invoices…",
    "top.notifications": "Notifications", "top.no_notifications": "No new notifications",
    "top.notifications_hint": "Notifications are computed from your data (overdue work, low stock, invoices).",
    
    "search.no_results": "No matches", 

    "dash.title": "Business Command Center", "dash.sub": "One picture of revenue, projects, people and stock — every number computed from your current data.",
    "dash.kpi.revenue": "Revenue collected", "dash.kpi.expenses": "Expenses", "dash.kpi.profit": "Net profit",
    "dash.kpi.pipeline": "Pipeline value", 
    
    "dash.chart.money": "Revenue vs expenses", "dash.chart.money_sub": "Last 6 months, from paid invoices and expenses",
    "dash.chart.pipeline": "Sales pipeline", "dash.chart.pipeline_sub": "Open value per stage",
    "dash.chart.tasks": "Task status", "dash.chart.tasks_sub": "Open tasks by status",
    "dash.chart.projects": "Project progress", "dash.chart.projects_sub": "Share of completed tasks per active project",
    "dash.chart.cash": "Cash flow", "dash.chart.cash_sub": "Monthly net = collected − expenses",
    "dash.attention": "Needs your decision", "dash.attention_sub": "Computed from data: overdue work, invoices, stock",
    "dash.activity": "Upcoming deadlines", "dash.activity_sub": "Nearest tasks and invoices by date",
    "dash.all_clear": "Nothing is overdue right now",
    "dash.all_clear_sub": "Tasks, invoices and stock are all within limits.",
    "dash.quick": "Quick actions", "dash.quick_sub": "Fastest path to the most repeated work",

    "crm.title": "CRM & Sales", "crm.sub": "A full customer base and a staged pipeline — every stage change updates the command center immediately.",
    "crm.tab.customers": "Customers", "crm.tab.leads": "Pipeline",
    "crm.customer": "Customer", "crm.customers": "Customers", "crm.lead": "Deal", "crm.leads": "Deals",
    "crm.f.name": "Customer name", "crm.f.nameEn": "Arabic name", "crm.f.email": "Email",
    "crm.f.phone": "Phone", "crm.f.segment": "Segment", "crm.f.owner": "Account owner",
    "crm.f.value": "Lifetime value", "crm.f.since": "Customer since", "crm.f.company": "Company",
    "crm.f.stage": "Stage", "crm.f.probability": "Win probability %", "crm.f.source": "Source",
    "crm.seg.enterprise": "Enterprise", "crm.seg.smb": "SMB", "crm.seg.startup": "Startup",
    "crm.seg.individual": "Individual",
    "crm.stage.new": "New", "crm.stage.contacted": "Contacted", "crm.stage.qualified": "Qualified",
    "crm.stage.proposal": "Proposal", "crm.stage.won": "Won", "crm.stage.lost": "Lost",
    "crm.advance": "Move to next stage", "crm.regress": "Move back",
    "crm.weighted": "Weighted value", "crm.weighted_sub": "Value × win probability across open deals",
    "crm.empty_customers": "No customers yet", 
    "crm.new_customer": "New customer", "crm.new_lead": "New deal", 
    "crm.search_ph": "Search by name or company",

    "proj.title": "Projects", "proj.sub": "Every project with its phases, tasks and budget, plus a timeline and a Gantt chart computed from task dates.",
    "proj.list": "Projects", "proj.new": "New project", "proj.f.name": "Project name",
    "proj.f.nameEn": "Arabic name", "proj.f.client": "Client", "proj.f.start": "Start",
    "proj.f.end": "End", "proj.f.budget": "Budget", "proj.f.spent": "Spent",
    "proj.f.manager": "Project manager", "proj.status.planning": "Planning", "proj.status.active": "Active",
    "proj.status.at_risk": "At risk", "proj.status.done": "Done",
    "proj.tab.overview": "Overview", "proj.tab.gantt": "Timeline", "proj.tab.tasks": "Tasks",
    "proj.tab.schedule": "Schedule", "proj.sched.title": "Dependency schedule", "proj.sched.note": "Computed from each task's duration and its dependencies: earliest start and finish, slack, and the critical path.", "proj.sched.duration": "Project duration", "proj.sched.critical": "Critical path", "proj.sched.slack": "Slack", "proj.sched.days": "days", "proj.sched.deps": "dependencies", "proj.sched.cycle": "These dependencies form a loop, so no schedule can be computed.", "proj.sched.empty": "No dependencies are recorded on this project's tasks.", "proj.budget_used": "Budget used", "proj.tasks_done": "Tasks done", "proj.days_left": "days left",
    "proj.no_tasks": "No tasks on this project", 
    "proj.empty": "No projects yet", 
    "proj.gantt_note": "The chart is computed from each task's start and end dates. Red = overdue task.",

    "task.title": "Tasks", "task.sub": "Project tasks and standalone tasks in one place, with filters, search and instant updates.",
    "task.new": "New task", "task.f.title": "Task title", "task.f.project": "Project",
    "task.f.assignee": "Assignee", "task.f.due": "Due date", "task.f.status": "Status",
    "task.f.priority": "Priority", "task.f.desc": "Description",
    "task.status.todo": "To do", "task.status.doing": "In progress", "task.status.review": "Review",
    "task.status.done": "Done",
    "task.pri.low": "Low", "task.pri.medium": "Medium", "task.pri.high": "High", "task.pri.urgent": "Urgent",
    "task.empty": "No matching tasks", "task.overdue_only": "Overdue only", 
    "task.count_open": "Open", "task.count_done": "Done", "task.count_late": "Overdue",

    "fin.title": "Finance", "fin.sub": "Invoices, expenses and a month-by-month cash flow. These are the same numbers the command center uses.",
    "fin.tab.invoices": "Invoices", "fin.tab.expenses": "Expenses", "fin.tab.cash": "Cash flow",
    "fin.invoice": "Invoice", "fin.new_invoice": "New invoice", "fin.new_expense": "New expense",
    "fin.f.number": "Invoice number", "fin.f.customer": "Customer", "fin.f.issue": "Issue date",
    "fin.f.due": "Due date", "fin.f.status": "Status", "fin.f.amount": "Amount",
    "fin.f.category": "Category", "fin.f.vendor": "Vendor", "fin.f.date": "Date", "fin.f.notes": "Notes",
    "fin.inv.draft": "Draft", "fin.inv.sent": "Sent", "fin.inv.paid": "Paid", "fin.inv.overdue": "Overdue",
    "fin.receivable": "Receivable", "fin.collected": "Collected", "fin.expenses_total": "Total expenses",
    "fin.net": "Net", "fin.empty_inv": "No invoices", "fin.empty_exp": "No expenses",
    "fin.cash_note": "Cash flow is paid invoices minus expenses, by transaction date.",
    "fin.mark_paid": "Mark paid",

    "hr.title": "Human Resources", "hr.sub": "Team records, departments and salaries, with a daily attendance register and leave requests with computed balances.",
    "hr.new": "New employee", "hr.f.name": "Name", "hr.f.nameEn": "Arabic name",
    "hr.f.role": "Job title", "hr.f.dept": "Department", "hr.f.email": "Email", "hr.f.salary": "Salary",
    "hr.f.hired": "Hire date", "hr.f.status": "Status", "hr.f.performance": "Performance",
    "hr.status.active": "Active", "hr.status.leave": "On leave", "hr.status.ended": "Left",
    "hr.empty": "No employees", "hr.headcount": "Headcount", "hr.payroll": "Monthly payroll",
    "hr.avg_tenure": "Average tenure", "hr.by_dept": "By department", "hr.perf": "Performance",
    "hr.years": "yrs",
    "hr.tab.team": "Team", "hr.tab.attendance": "Attendance", "hr.tab.leave": "Leave",
    "hr.att.kpi_present": "In today", "hr.att.kpi_late": "Late today", "hr.att.kpi_leave": "On leave", "hr.att.kpi_rate": "Attendance",
    "hr.att.today": "Today's register", "hr.att.today_sub": "Check in and check out. Arriving after the shift start (09:00) counts as late, and the check-out is what turns the two times into hours.",
    "hr.att.weekend_note": "Today is not a working day (Friday and Saturday are the weekend), so the register is closed.",
    "hr.att.f.in": "In", "hr.att.f.out": "Out", "hr.att.f.hours": "Hours",
    "hr.att.in": "Check in", "hr.att.out": "Check out",
    "hr.att.checked_in": "Checked in", "hr.att.checked_out": "Checked out",
    "hr.att.already": "Today is already recorded", "hr.att.weekend": "Today is not a working day", "hr.att.fail": "That move is not possible",
    "hr.att.state.present": "Present", "hr.att.state.late": "Late", "hr.att.state.leave": "On leave", "hr.att.state.absent": "Absent", "hr.att.state.none": "Not yet",
    "hr.att.sum": "Last 30 days", "hr.att.sum_sub": "Days attended against the working days expected, after removing approved leave and the Friday and Saturday weekend.",
    "hr.att.present_of": "Present", "hr.att.late_days": "Late", "hr.att.absent": "Absent", "hr.att.rate": "Attendance", "hr.att.empty": "No records in this range",
    "hr.lv.new": "Leave request", "hr.lv.pending": "Waiting for a decision", "hr.lv.pending_sub": "Approving takes the days off the annual balance; rejecting leaves the balance as it is.",
    "hr.lv.none_pending": "No requests are waiting", "hr.lv.approve": "Approve", "hr.lv.reject": "Reject",
    "hr.lv.balance": "Leave balances", "hr.lv.balance_sub": "The allowance accrues pro rata from 1 January or the hire date, and only working days are counted.",
    "hr.lv.history": "All requests", "hr.lv.days": "days", "hr.lv.empty": "No leave requests",
    "hr.lv.type.annual": "Annual", "hr.lv.type.sick": "Sick", "hr.lv.type.unpaid": "Unpaid",
    "hr.lv.status.pending": "Pending", "hr.lv.status.approved": "Approved", "hr.lv.status.rejected": "Rejected",
    "hr.lv.accrued": "Accrued", "hr.lv.used": "Used", "hr.lv.pending_days": "Pending", "hr.lv.remaining": "Remaining",
    "hr.lv.f.type": "Type", "hr.lv.f.from": "From", "hr.lv.f.to": "To", "hr.lv.f.reason": "Reason",
    "hr.lv.over": "The request is larger than the remaining balance",

    "inv.title": "Inventory", "inv.sub": "Items, warehouses and reorder points. Each item gets its own EOQ and reorder point from its own numbers.",
    "inv.new": "New item", "inv.f.name": "Item name", "inv.f.nameEn": "Arabic name",
    "inv.f.sku": "SKU", "inv.f.qty": "Quantity", "inv.f.reorder": "Reorder point", "inv.po.title": "Purchase orders", "inv.po.note": "A purchase order is built from the reorder list, and receiving it is what adds stock. Warehouse transfers and outside suppliers need a server.", "inv.po.create": "Order from reorder list", "inv.po.receive": "Receive", "inv.po.open": "Open", "inv.po.received": "Received", "inv.po.lines": "lines", "inv.po.empty": "No purchase orders. Create one from the reorder list.", "inv.po.nothing": "No item is below its reorder point.", "inv.f.cost": "Unit cost",
    "inv.f.price": "Sale price", "inv.f.warehouse": "Warehouse", "inv.f.supplier": "Supplier",
    "inv.empty": "No items", "inv.low": "Below reorder point", "inv.value": "Stock value",
    "inv.items": "items", "inv.units": "units", "inv.status.ok": "In stock", "inv.status.low": "Low",
    "inv.status.out": "Out",

    "or.title": "Operations Research & Optimization", "or.sub": "Real math models computed in the browser: linear programming, transportation, assignment, inventory, critical path, forecasting and queueing. Every result shows the model, constraints and assumptions.",
    "or.tab.lp": "Linear programming", "or.tab.transport": "Transportation", "or.tab.assign": "Assignment",
    "or.tab.eoq": "Inventory", "or.tab.cpm": "Critical path", "or.tab.forecast": "Forecast",
    "or.tab.queue": "Queueing",
    "or.lp.title": "Optimal product mix", "or.lp.sub": "Set products, unit profit and available resources. Solved with the simplex method.",
    "or.lp.profit": "Unit profit", 
    "or.lp.available": "Available", 
    "or.lp.result": "Optimal profit", "or.lp.binding": "Binding constraints",
    "or.lp.sensitivity": "Sensitivity", "or.lp.sensitivity_note": "Shadow prices are computed by re-solving the model with each resource increased by one unit.",
    "or.lp.shadow": "Value of one extra unit", "or.lp.slack": "Slack",
    "or.transport.title": "Transportation model", "or.transport.sub": "From warehouses to customers at minimum freight cost.",
    "or.transport.cost": "Freight cost", "or.transport.supply": "Supply", "or.transport.demand": "Demand",
    "or.transport.alloc": "Allocation", "or.transport.total": "Minimum transport cost",
    "or.transport.infeasible": "Supply is below demand: raise supply or lower demand.",
    "or.assign.title": "Assignment model", "or.assign.sub": "Assign people to jobs at minimum cost or maximum score, with the Hungarian algorithm.",
    "or.assign.efficiency": "Score",
    "or.assign.result": "Best assignment", "or.assign.total": "Total score",
    "or.eoq.title": "Inventory optimization", "or.eoq.sub": "Economic order quantity, reorder point and safety stock.",
    "or.eoq.demand": "Annual demand", "or.eoq.order_cost": "Ordering cost", "or.eoq.hold": "Holding cost per unit/year",
    "or.eoq.lead": "Lead time (days)", "or.eoq.dev": "Daily demand std. dev.", "or.eoq.service": "Service level %",
    "or.eoq.q": "Economic order quantity", "or.eoq.rop": "Reorder point", 
    "or.eoq.orders": "Orders per year", "or.eoq.cost": "Total inventory cost/year",
    "or.cpm.title": "Critical path", "or.cpm.sub": "Shortest project duration and which activities are critical. Full forward and backward pass.",
    "or.cpm.act": "Activity", "or.cpm.dur": "Duration (days)", "or.cpm.pred": "Depends on",
    "or.cpm.total": "Project duration", "or.cpm.float": "Float",
    "or.cpm.es": "Early start", "or.cpm.ef": "Early finish",
    "or.cpm.ls": "Late start", "or.cpm.lf": "Late finish",
    "or.fc.title": "Revenue forecast", "or.fc.sub": "Linear trend + moving average + simple seasonality, with error measurement and assumptions.",
    "or.fc.source": "Data source", "or.fc.from_invoices": "From platform invoices",
    "or.fc.periods": "Periods to forecast", "or.fc.next": "Next periods", "or.fc.mape": "MAPE",
    "or.fc.method": "Method", "or.fc.trend": "Trend per month", "or.fc.empty": "Need at least 4 periods to forecast.",
    "or.q.title": "Queueing theory M/M/1", "or.q.sub": "One service point: average wait, queue length and utilization.",
    "or.q.lambda": "Arrival rate (customers/hour)", "or.q.mu": "Service rate (customers/hour)",
    "or.q.rho": "Utilization", "or.q.lq": "Average queue length", "or.q.l": "Average customers in system",
    "or.q.wq": "Average wait (minutes)", "or.q.w": "Average time in system (minutes)",
    "or.q.invalid": "Service rate must exceed arrival rate, otherwise the queue grows without bound.",
    "or.tab.knapsack": "Integer", "or.tab.game": "Game theory", "or.tab.decision": "Decision",
    "or.tab.sim": "Simulation", "or.tab.network": "Networks",
    "or.invalid": "Those inputs are not valid. Check the numbers.",
    "or.k.title": "Integer programming - 0/1 knapsack", "or.k.sub": "Pick the items with the highest value under a weight cap, solved exactly by dynamic programming, with the LP bound and the integrality gap shown.",
    "or.k.weights": "Item weights", "or.k.values": "Item values", "or.k.capacity": "Knapsack capacity",
    "or.k.chosen": "Items chosen", "or.k.value": "Best value", "or.k.weight": "Weight used",
    "or.k.lp": "LP relaxation bound", "or.k.gap": "Integrality gap",
    "or.k.note": "The answer is exact: dynamic programming over capacity, not a heuristic.",
    "or.g.title": "Game theory - zero-sum game", "or.g.sub": "Value of the game and the mixed strategy for both players, solved by linear programming on the payoff matrix.",
    "or.g.row": "Player 1 - row", "or.g.value": "Value of the game",
    "or.g.rowmix": "Player 1 strategy", "or.g.colmix": "Player 2 strategy", "or.g.check": "Expected payoff at equilibrium",
    "or.g.note": "Each strategy sums to 100%, and the value is what player 1 can guarantee whatever player 2 does.",
    "or.d.title": "Decision theory", "or.d.sub": "Expected value of every alternative, the value of perfect information, and the alternative with the least regret in the worst case.",
    "or.d.alts": "Alternative", "or.d.probs": "State probabilities", "or.d.emv": "Expected value",
    "or.d.best": "Best alternative by expected value", "or.d.evpi": "Value of perfect information",
    "or.d.minimax": "Minimax regret", "or.d.note": "The probabilities must sum to 100%, and every row needs the same number of states.",
    "or.s.title": "Simulation - Monte Carlo", "or.s.sub": "Outcome distribution over thousands of trials with a seeded generator, so the same inputs always give the same numbers.",
    "or.s.base": "Monthly mean", "or.s.sd": "Standard deviation", "or.s.trials": "Trials", "or.s.seed": "Seed",
    "or.s.mean": "Simulated mean", "or.s.p10": "Pessimistic (P10)", "or.s.p50": "Median (P50)", "or.s.p90": "Optimistic (P90)",
    "or.s.loss": "Probability of a loss", "or.s.range": "Range", "or.s.note": "Normal draws around the mean; the fixed seed makes the run repeatable and auditable.",
    "or.n.title": "Network optimisation", "or.n.sub": "Shortest path (Dijkstra) and maximum flow (Edmonds-Karp) on the same network, with the minimum cut.",
    "or.n.edges": "Edges (e.g. 0-1:4, 0-2:1)", "or.n.nodes": "Nodes", "or.n.source": "Source", "or.n.sink": "Sink",
    "or.n.path": "Shortest path", "or.n.cost": "Path cost", "or.n.flow": "Maximum flow", "or.n.cut": "Minimum cut",
    "or.n.note": "Maximum flow equals the capacity of the minimum cut, computed by the algorithm rather than estimated.",
    "or.not_built": "Models not in this version",
    "or.not_built_list": "Non-linear programming, and the AI-plus-optimisation hybrid (that one needs a model and a server). Integer and dynamic programming, game theory, decision theory, simulation and network optimisation now run in their own tabs above.",
    "or.solved_in": "Solved in the browser",
    

    "per.title": "Personal Life space", "per.sub": "Your personal data, kept fully separate from the business side.",
    "per.isolation": "This space is isolated from business data: your personal tasks, goals, habits and spending live in their own store and never appear in the business dashboard or its reports.",
    "per.tab.overview": "Overview", "per.tab.assistant": "Personal assistant", "per.tab.tasks": "Tasks", "per.tab.goals": "Goals",
    "per.tab.habits": "Habits", "per.tab.finance": "Spending",
    "per.new_task": "Personal task", "per.new_goal": "Goal", "per.new_habit": "Habit", "per.new_expense": "Expense",
    "per.f.title": "Title", "per.f.due": "Due", "per.f.done": "Done", "per.f.target": "Target",
    "per.f.current": "Current", "per.f.unit": "Unit", "per.f.deadline": "Deadline",
    "per.f.habit": "Habit", "per.f.category": "Category",
    "per.goals_progress": "Goal progress", "per.habits_week": "This week's habits", "per.today_tasks": "Today's tasks",
    "per.spend_month": "Spent this month", "per.balance": "Budget left", "per.budget": "Monthly budget",
    "per.streak": "day streak", "per.empty": "Nothing here yet — add your first item.",
    "per.done_today": "Done today", 

    "ai.title": "AI & Insights", "ai.lead": "Not working in this version, and here is why, plainly.",
    "ai.why": "Real AI needs a server, API keys and a shared database. This version is a static site in your browser, so there is no live AI call inside it. Anything shown here would be a shell with no function, and I will not do that.",
    "ai.what_works": "What works instead",
    "ai.works_list": "The operations research engine computes for real (simplex, Hungarian, CPM, EOQ, forecasting), and the dashboard analytics are computed from your data. That is the real analysis available now.",
    "ai.planned": "Planned after the server version",
    "ai.planned_list": "A central assistant, analyst, planner, specialised agents, agent governance and permissions, retrieval over your documents, and turning recommendations into tasks.",
    "auto.title": "Automation & Integration", "auto.lead": "Real rules over your local data.",
    "auto.why": "Background runs, scheduling, webhooks and email need a server. What exists here runs on your local data when you press Run.",
    "set.title": "Settings", "set.sub": "Appearance, language and data.",
    "set.appearance": "Appearance & language", "set.data": "Your data", "set.data_sub": "Everything is stored in this browser on this device. No server, no account.",
    "set.about": "About this version", "set.about_txt": "Version 1.0 — a static web app that runs entirely in the browser. Arabic/English, RTL/LTR, local data. The cloud version (accounts, shared database, real AI) is the next stage.",
    "set.share_note": "Data is stored on this device only — not shared across devices or users. Export a backup and restore it with import.",
    "set.import": "Import backup",
    "set.import_ok": "Data imported",
    "set.import_err": "That file is not a valid NEXORA backup",
    "set.arch": "Architecture and the server path",
    "set.arch_txt": "All data goes through one storage module, calculations live in a separate domain module, every string lives in translation files, and any future AI or integration call goes through one adapter that runs locally today. Moving to a database and a server does not mean rebuilding the UI.",
    "set.arch_l1": "Store: read, write, export, import — the single swap point",
    "set.arch_l2": "Domain: business calculations and metrics, no DOM",
    "set.arch_l3": "i18n: all copy in translation files, Arabic and English",
    "set.arch_l4": "API: adapter for AI and integrations, refuses clearly when unavailable",
    "set.storage": "Stored data size", "set.engine": "Storage engine", "set.tenant": "Company and role", "set.recover_note": "To recover: export a full backup regularly. If data is lost or you switch browsers, import that file here and every record comes back.", "set.counts": "Record counts",

    
    
    "soon.back": "Back to Command Center"
  }
};

Object.assign(I18N.ar, {
  "note.complete": "مكتمل",
  "note.limited": "محدود",
  "note.server": "يحتاج سيرفر",
  "note.dashboard": "كل رقم على الشاشة محسوب من بياناتك، مفيش أرقام ثابتة.",
  "note.crm": "عملاء وفرص ومسار مبيعات بمراحل: إنشاء وتعديل وحذف ونقل مرحلة، والكل محفوظ على الجهاز.",
  "note.projects": "المشروعات والمهام ونسبة التقدم شغالة، والجدولة بالتبعيات محسوبة محليًا (بداية ونهاية وهامش ومسار حرج). القوالب والتخطيط متعدد المشروعات ومشاركة الفريق محتاجة سيرفر.",
  "note.tasks": "إنشاء وتعديل وحذف، فلاتر وبحث، وتغيير الحالة من الجدول نفسه.",
  "note.finance": "فواتير ومصروفات وتدفق نقدي محسوب من بياناتك. مفيش تحصيل فعلي ولا ضرائب ولا ربط ببنك — ده محتاج سيرفر وبوابة دفع.",
  "note.ledger": "دفتر مزدوج حقيقي: ميزان مراجعة وأرباح وميزانية محسوبين من الفاتورات والمصروفات. دليل حسابات قابل للتعديل، ضريبة، وعملات متعددة محتاجين سيرفر.", "note.hr": "موظفين وأقسام ورواتب محسوبة، وسجل حضور وانصراف بأيام عمل حقيقية (الجمعة والسبت راحة)، وطلبات إجازة بأرصدة مستحقة نسبيًا. كشف رواتب بالضرائب والتأمينات وموافقات بين مستخدمين حقيقيين محتاجين سيرفر.",
  "note.inventory": "أصناف وكميات وحدود إعادة طلب وكمية اقتصادية للطلب، وأوامر شراء بتتعمل من قائمة إعادة الطلب والاستلام هو اللي بيزوّد المخزون. تعدد المخازن والتحويل بينها والتوريد الخارجي محتاجين سيرفر.",
  "note.or": "سبع نماذج بحسابات فعلية، وكل واحدة بتعرض المدخلات والقيود والنتيجة خطوة بخطوة. الحل بالخوارزميات، مش أرقام تجريبية.",
  "note.personal": "مساحة شخصية منفصلة تمامًا عن بيانات العمل: مهام وأهداف وعادات وميزانية شهرية.",
  "note.settings": "تصدير واستيراد نسخة كاملة من البيانات، تغيير اللغة والمظهر، وإعادة تعيين.",
  "note.bi": "كل رسم محسوب من سجلاتك: شرائح العملاء، أعمار الفواتير، قمع المبيعات، تصنيف ABC للمخزون.",
    "cal.title": "التقويم والجدولة", "cal.sub": "شهر واحد فيه مواعيدك بوقتها، ومواعيد المهام والفواتير والمشروعات، كله محسوب من بياناتك.",
    "cal.prev": "الشهر السابق", "cal.next": "الشهر التالي", "cal.today": "الشهر الحالي",
    "cal.items": "عنصر", "cal.this_month": "هذا الشهر", "cal.empty_day": "مفيش حاجة في اليوم ده.",
    "cal.kind.task": "مهمة", "cal.kind.invoice": "فاتورة", "cal.kind.project": "مشروع",
    "cal.new": "موعد جديد", "cal.f.title": "العنوان", "cal.f.date": "التاريخ", "cal.f.start": "من", "cal.f.end": "إلى",
    "cal.f.with": "مع", "cal.f.place": "المكان", "cal.f.notes": "ملاحظات",
    "cal.appt.none": "مفيش مواعيد في اليوم ده", "cal.appt.count": "موعد",
    "cal.appt.clash": "الموعد بيتعارض مع موعد تاني", "cal.appt.bad_time": "وقت الموعد مش صحيح: لازم النهاية بعد البداية",
    "cal.kind.appt": "موعد",
  "note.team": "أدوار وأعضاء على الجهاز ده بس: مفيش حسابات ولا دخول من غير سيرفر. تغيير الدور معاينة بتقفل الكتابة من كل شاشة، ومش حماية.",
  "note.companies": "أكتر من شركة على الجهاز ده، كل واحدة بياناتها لوحدها وبتتحفظ لوحدها، والنسخة الاحتياطية بتشمل كل الشركات. الشركات دي على الجهاز ده بس: حسابات حقيقية ومشاركة الفريق في نفس الشركة محتاجين سيرفر.",
  "note.holding": "نظرة مجمّعة على كل شركات الجهاز وقوائم مجمّعة منها: قائمة دخل بالمحصّل والمصروفات حسب البند والصافي والهامش، ونصيب كل شركة في صافي المجموعة، والمستحقات مقسومة للي في موعده والمتأخر. الحسابات المشتركة والإقفال بين الشركات محتاجين سيرفر.",
  "note.continuity": "فحص صحة البيانات، ونسخة احتياطية بملف، واستعادة بتعرض الفرق وتحفظ نسخة أمان، ونسخ محلية في المتصفح (واحدة يوميًا، أربعة) تستعيد منها على طول. النسخة السحابية أو على جهاز تاني، والنسخ وانت مش فاتح المنصة، محتاجين سيرفر.",
  "note.pcal": "تقويم شخصي على الجهاز: مواعيد بتاريخ ووقت بداية ونهاية، كشف تعارض، أجندة اليوم، ونقل الموعد يوم. تنبيه بيفتح لوحده والتطبيق مقفول محتاج سيرفر.",
  "note.learning": "خطط بمواضيعها وساعاتها، وملاحظات ومصادر ومهارات، ومراجعة متباعدة على كل موضوع بفاصل بيتحسب من تقييمك. جدولة على منصات برّه ومجموعات مذاكرة مشتركة وتنبيهات بتوصل لوحدها محتاجة سيرفر.",
  "note.strategy": "خطة فيها رؤية وأهداف موزونة ومؤشرات بأساس ومستهدف وقيمة بتتاخد من سجلات المنصة نفسها، وخطط سنوية بميزانية لكل سنة، ومبادرات بمسؤول وميزانية، والتقدم والفجوة والمراجعة محسوبين منها. السحب من أنظمة برّه والمشاركة بين مستخدمين محتاجين سيرفر.",
  "note.plans": "كتالوج الخطط الخمسة بحدودها، والخطة مخزونة مع بياناتك، والحدود بتتنفذ فعليًا على الأعضاء والشركات والوحدات، وشاشة بتقرا استهلاكك الحقيقي من بياناتك (أعضاء وشركات ووحدات وحجم التخزين) مقابل حدود خطتك. الدفع والفواتير محتاجين سيرفر.",
  "note.notifications": "التنبيهات بتتحسب على جهازك من بياناتك: مهام متأخرة، فواتير، مخزون، مشروعات معرضة للخطر، موافقات إجازات، مواعيد، مخاطر عالية، وأحداث ومسارات عمل من الأتمتة. تقدر تختار الأنواع وأقل أولوية وتقفل أي تنبيه. الوصول بالبريد أو push، وتسليم تحليلات في ميعاد، وتوصيات موديل، وسجل تدقيق أمني: محتاجين سيرفر.",
  "note.search": "بحث واحد في كل سجلات المنصة على جهازك: تطبيع عربي/إنجليزي، جدول مترادفات، ومطابقة بدايات. كل نتيجة بتقول مصدرها ولو دورك يقدر يفتحها. العقود والموردين والتقارير سجلات حقيقية بتتضاف من شاشة البحث وبتظهر في النتائج. مفيش فهرسة على سيرفر ومفيش بحث بالمعنى (embeddings).",
  "note.twin": "نموذج تدفق نقدي شهري بافتراضاته معروضة على الشاشة: الرافعات الأربعة، التوظيف، فرع جديد، تغيير مورّد، وتعطّل، مع الموسمية ونسبة التكلفة المتغيرة مقدّرة من شهورك. النتيجة تقدير مبني على بياناتك، مش توقع للسوق.",
    "kn.title": "المعرفة والمستندات", "kn.sub": "ملاحظات ومستندات نصية محفوظة على جهازك، بوسوم وربط بعميل أو مشروع.",
    "kn.new": "ملاحظة جديدة", "kn.empty": "مفيش ملاحظات لسه. ابدأ بملاحظة واحدة.", "kn.search": "ابحث في الملاحظات",
    "kn.count": "ملاحظة", "kn.f.title": "العنوان", "kn.f.body": "المحتوى", "kn.f.tags": "الوسوم (مفصولة بفاصلة)", "kn.f.link": "مرتبطة بـ",
  "note.docs": "ملفات نصية (txt، md، csv، json) بتتقرأ على جهازك وبتتخزن في مساحة الشركة، وبتدخل في النسخة الاحتياطية، وبتتفحص بكلمة من جوه النص. PDF و Word محتاجين مكتبة قراءة، والمشاركة بين الأجهزة محتاجة سيرفر.",
  "note.knowledge": "ملاحظات نصية محلية بوسوم وربط. رفع الملفات وقاعدة معرفة مشتركة وبحث داخل المستندات محتاجين سيرفر.",
  "note.calendar": "تقويم حقيقي: مواعيد بتاريخ ووقت بداية ونهاية، والمواعيد المتعارضة بتترفض قبل الحفظ، مع مواعيد المهام والفواتير والمشروعات. التقويم المشترك والمزامنة مع Google Calendar محتاجين سيرفر وحسابات.",
  "note.automation": "قواعد حقيقية بتبنيها بنفسك على بياناتك المحلية، وبتشتغل لما تدوس تشغيل، وكل حاجة بتعملها بتظهر في المهام أو الملاحظات. التشغيل في الخلفية والجدولة والـWebhooks محتاجين سيرفر."
});
Object.assign(I18N.en, {
  "note.complete": "Complete",
  "note.limited": "Limited",
  "note.server": "Needs a server",
  "note.dashboard": "Every figure on this screen is computed from your own data. Nothing is hardcoded.",
  "note.crm": "Customers, leads and a staged pipeline: create, edit, delete and move stage, all saved on this device.",
  "note.projects": "Projects, tasks and progress work, and the dependency schedule is computed locally (earliest start, finish, slack and the critical path). Templates, multi-project planning and team sharing need a server.",
  "note.tasks": "Create, edit and delete, filters and search, and status changes straight from the table.",
  "note.finance": "Invoices, expenses and cash flow computed from your data. No real collection, tax or bank link: that needs a server and a payment provider.",
  "note.ledger": "A real double-entry ledger: trial balance, profit and loss and balance sheet computed from the invoices and expenses. An editable chart of accounts, tax and multi-currency need a server.", "note.hr": "Employees, departments, salaries and a payroll total, a daily attendance register counted in real working days (Friday and Saturday are the weekend), and leave requests with a pro-rata accrued balance. A payroll run with tax and insurance, and approvals between real users, need a server.",
  "note.inventory": "Items, stock levels, reorder points and economic order quantity, plus purchase orders built from the reorder list where receiving is what adds stock. Multi-warehouse, transfers and outside suppliers need a server.",
  "note.or": "Seven models with real calculations, each showing inputs, constraints and the result step by step. Solved by algorithm, not sample numbers.",
  "note.personal": "A personal space kept completely separate from business data: tasks, goals, habits and a monthly budget.",
  "note.settings": "Export and import a full backup, change language and theme, and reset.",
  "note.bi": "Every chart is computed from your records: customer segments, invoice aging, sales funnel, ABC stock classification.",
    "cal.title": "Calendar & scheduling", "cal.sub": "One month view of your own appointments with their times, alongside task, invoice and project dates.",
    "cal.prev": "Previous month", "cal.next": "Next month", "cal.today": "This month",
    "cal.items": "items", "cal.this_month": "this month", "cal.empty_day": "Nothing on this day.",
    "cal.kind.task": "Task", "cal.kind.invoice": "Invoice", "cal.kind.project": "Project",
    "cal.new": "New appointment", "cal.f.title": "Title", "cal.f.date": "Date", "cal.f.start": "From", "cal.f.end": "To",
    "cal.f.with": "With", "cal.f.place": "Place", "cal.f.notes": "Notes",
    "cal.appt.none": "No appointments that day", "cal.appt.count": "appointments",
    "cal.appt.clash": "That appointment overlaps another one", "cal.appt.bad_time": "The time is not valid: the end must come after the start",
    "cal.kind.appt": "Appointment",
  "note.team": "Roles and members on this device only: no accounts or login without a server. Switching the role is a preview that blocks every write from every screen, not security.",
  "note.companies": "More than one company on this device, each with its own data saved on its own, and the backup carries every company. These companies live on this device only: real accounts and a team sharing one company need a server.",
  "note.holding": "One roll-up over every company on this device with a consolidated statement from them: collected revenue, expenses by category, net and margin, each company's share of the group net, and receivables split into current and past due. Shared accounts and inter-company closing need a server.",
  "note.continuity": "A data health check, a backup file, a restore that shows the change table and saves a safety copy, and rolling local snapshots (one a day, four kept) you can restore at once. A cloud or second-device copy, and backups while the platform is closed, need a server.",
    "note.docs": "Text files (txt, md, csv, json) are read on your device, stored in the company space, carried in the backup, and searched by a word inside the text. PDF and Word need a parser, and sharing across devices needs a server.",
    "note.pcal": "A personal calendar on this device: events with a date, start and end times, clash detection, a day agenda, and moving an event by a day. A reminder that fires while the app is closed needs a server.",
  "note.learning": "Plans with their topics and hours, notes, resources and skills, and spaced repetition on each topic with an interval computed from your grade. Pulling courses from outside platforms, shared study groups and reminders that arrive on their own need a server.",
  "note.strategy": "A plan with a vision, weighted objectives, KPIs with a baseline, a target and a current value taken from the platform's own records, annual plans with a budget per year, and initiatives with an owner and a budget, with progress, the gap and the review computed from them. Pulling from outside systems and planning together need a server.",
  "note.plans": "The five plans with their limits, the plan stored with your data, limits enforced on members, companies and modules, and a usage panel that reads your real consumption from your data (members, companies, modules, stored size) against the plan. Charging and invoices need a server.",
  "note.notifications": "Alerts are computed on your device from your data: overdue tasks, invoices, stock, projects at risk, leave approvals, appointments, high risks, and automation events and failures. You choose the kinds, the lowest priority and can mute any alert. Email or push delivery, scheduled analytics, model recommendations and a security audit log need a server.",
  "note.search": "One search over every record on your device: Arabic/English normalisation, a synonym table and prefix matching. Each hit names its source and whether your role may open it. Contracts, suppliers and reports are real records, added from the search screen, and they do appear. No server index and no meaning-based (embedding) search.",
  "note.twin": "A monthly cash-flow model: the four levers, hiring, a branch, a supplier change and a disruption, with seasonality and the variable-cost share estimated from your own months. The assumptions are on the screen, and the result is an estimate built on your data, not a market forecast.",
    "kn.title": "Knowledge & documents", "kn.sub": "Text notes stored on your device, with tags and a link to a customer or project.",
    "kn.new": "New note", "kn.empty": "No notes yet. Start with one.", "kn.search": "Search notes",
    "kn.count": "notes", "kn.f.title": "Title", "kn.f.body": "Body", "kn.f.tags": "Tags (comma separated)", "kn.f.link": "Linked to",
  "note.knowledge": "Local text notes with tags and links. File uploads, a shared knowledge base and search inside documents need a server.",
  "note.calendar": "A real calendar: appointments with a date, a start and an end, where an overlapping appointment is refused before it is saved, alongside task, invoice and project dates. A shared calendar and Google Calendar sync need a server and accounts.",
  "note.automation": "Real rules you build yourself over your local data. They run when you press Run, and everything they do shows up in Tasks or Notes. Background runs, scheduling and webhooks need a server."
});

/* ---- data.js ---- */
function seedHRRegister(employees, leaves, attendance) {
  if (!employees || employees.length < 3 || !leaves || !attendance) return;
  const now = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const isoOf = (d) => d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  const shift = (days) => { const d = new Date(now); d.setDate(d.getDate() + days); return isoOf(d); };
  let k = 0;
  const nid = (pre) => pre + "-" + (++k).toString(36).padStart(3, "0") + Date.now().toString(36).slice(-3);
  const seed = [
    { empId: employees[2].id, type: "annual", from: shift(-9), to: shift(-7), status: "approved", reason: "إجازة سنوية", decided: shift(-12) },
    { empId: employees[4].id, type: "sick", from: shift(-3), to: shift(-2), status: "approved", reason: "إجازة مرضية", decided: shift(-4) },
    { empId: employees[5].id, type: "annual", from: shift(4), to: shift(6), status: "pending", reason: "سفر عائلي", decided: "" },
    { empId: employees[1].id, type: "unpaid", from: shift(10), to: shift(11), status: "pending", reason: "ظروف شخصية", decided: "" },
    { empId: employees[6 % employees.length].id, type: "annual", from: shift(-20), to: shift(-19), status: "rejected", reason: "ضغط مشاريع", decided: shift(-21) }
  ];
  seed.forEach((l) => { l.id = nid("lv"); leaves.push(l); });
  const stamps = ["08:52", "09:04", "08:47", "09:12", "08:58", "09:21", "08:44", "09:02", "08:50", "09:08"];
  const outs = ["17:20", "17:05", "17:35", "17:02", "17:15", "16:58", "17:25", "17:10", "17:30", "17:05"];
  let days = 0;
  for (let back = 0; back < 26 && days < 18; back++) {
    const day = shift(-back);
    const dow = new Date(day + "T00:00:00").getDay();
    if (dow === 5 || dow === 6) continue;
    days++;
    employees.forEach(function (emp, i) {
      const away = seed.some(function (l) { return l.empId === emp.id && l.status === "approved" && day >= l.from && day <= l.to; });
      if (away) return;
      const j = (i * 3 + back) % 10;
      attendance.push({
        id: nid("att"), empId: emp.id, date: day,
        in: stamps[j], out: back === 0 && i % 3 === 0 ? "" : outs[(j + i) % 10],
        status: stamps[j] > "09:00" ? "late" : "present"
      });
    });
  }
}

function seedDB() {
  const now = new Date();
  const iso = (d) => {
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  };
  const shift = (days) => { const d = new Date(now); d.setDate(d.getDate() + days); return iso(d); };
  const month = (back, day) => iso(new Date(now.getFullYear(), now.getMonth() - back, day));
  let n = 0;
  const id = (p) => p + "-" + (++n).toString(36).padStart(4, "0") + Date.now().toString(36).slice(-3);

  const employees = [
    { id: id("emp"), name: "منى عبد الرحمن", nameEn: "Mona Abdelrahman", role: "مدير مشروعات", roleEn: "Project Manager", dept: "pm", email: "mona@nexora.demo", salary: 32000, hired: "2021-03-14", status: "active", performance: 92 },
    { id: id("emp"), name: "كريم فؤاد", nameEn: "Karim Fouad", role: "مطور أول", roleEn: "Senior Developer", dept: "eng", email: "karim@nexora.demo", salary: 28000, hired: "2022-01-09", status: "active", performance: 88 },
    { id: id("emp"), name: "سارة منصور", nameEn: "Sara Mansour", role: "مصممة تجربة مستخدم", roleEn: "UX Designer", dept: "design", email: "sara@nexora.demo", salary: 21000, hired: "2022-08-21", status: "active", performance: 90 },
    { id: id("emp"), name: "عمر خالد", nameEn: "Omar Khaled", role: "محلل بيانات", roleEn: "Data Analyst", dept: "data", email: "omar@nexora.demo", salary: 24000, hired: "2023-02-05", status: "active", performance: 84 },
    { id: id("emp"), name: "هبة سمير", nameEn: "Heba Samir", role: "محاسب", roleEn: "Accountant", dept: "fin", email: "heba@nexora.demo", salary: 18000, hired: "2020-11-30", status: "active", performance: 87 },
    { id: id("emp"), name: "يوسف عادل", nameEn: "Youssef Adel", role: "مسؤول مبيعات", roleEn: "Sales Executive", dept: "sales", email: "youssef@nexora.demo", salary: 16500, hired: "2023-06-18", status: "active", performance: 79 },
    { id: id("emp"), name: "داليا ناصر", nameEn: "Dalia Nasser", role: "أخصائي موارد بشرية", roleEn: "HR Specialist", dept: "people", email: "dalia@nexora.demo", salary: 15500, hired: "2023-09-03", status: "leave", performance: 81 },
    { id: id("emp"), name: "طارق حسين", nameEn: "Tarek Hussein", role: "مهندس تشغيل", roleEn: "DevOps Engineer", dept: "eng", email: "tarek@nexora.demo", salary: 26500, hired: "2022-05-12", status: "active", performance: 86 },
    { id: id("emp"), name: "نور الهدى", nameEn: "Nour Elhoda", role: "كاتبة محتوى", roleEn: "Content Writer", dept: "marketing", email: "nour@nexora.demo", salary: 14000, hired: "2024-01-22", status: "active", performance: 83 },
    { id: id("emp"), name: "مصطفى جابر", nameEn: "Mostafa Gaber", role: "مدير عمليات", roleEn: "Operations Manager", dept: "ops", email: "mostafa@nexora.demo", salary: 30000, hired: "2021-07-08", status: "active", performance: 89 }
  ];

  const customers = [
    { id: id("cus"), name: "شركة النيل للتقنية", nameEn: "Nile Tech", company: "Nile Tech", email: "ops@niletech.demo", phone: "+20 100 114 2200", segment: "enterprise", owner: "يوسف عادل", value: 480000, since: "2021-04-02" },
    { id: id("cus"), name: "مجموعة الشرق للتجارة", nameEn: "Al Sharq Group", company: "Al Sharq Group", email: "pm@alsharq.demo", phone: "+20 100 220 1180", segment: "enterprise", owner: "منى عبد الرحمن", value: 620000, since: "2020-09-15" },
    { id: id("cus"), name: "مدرسة المستقبل الدولية", nameEn: "Future International School", company: "FIS", email: "admin@fis.demo", phone: "+20 111 330 4477", segment: "smb", owner: "يوسف عادل", value: 190000, since: "2022-02-11" },
    { id: id("cus"), name: "عيادات كير بلس", nameEn: "Care Plus Clinics", company: "Care Plus", email: "it@careplus.demo", phone: "+20 122 441 9080", segment: "smb", owner: "منى عبد الرحمن", value: 145000, since: "2023-01-19" },
    { id: id("cus"), name: "مطاعم بيت الشام", nameEn: "Beit Al Sham", company: "Beit Al Sham", email: "hello@beitalsham.demo", phone: "+20 106 552 7712", segment: "smb", owner: "يوسف عادل", value: 88000, since: "2023-05-04" },
    { id: id("cus"), name: "لوجستيات السرعة", nameEn: "Speed Logistics", company: "Speed Logistics", email: "ops@speedlog.demo", phone: "+20 128 663 3391", segment: "enterprise", owner: "مصطفى جابر", value: 540000, since: "2021-11-08" },
    { id: id("cus"), name: "استوديو بكسل", nameEn: "Pixel Studio", company: "Pixel Studio", email: "studio@pixel.demo", phone: "+20 109 771 2244", segment: "startup", owner: "سارة منصور", value: 62000, since: "2024-03-27" },
    { id: id("cus"), name: "شركة دلتا للأثاث", nameEn: "Delta Furniture", company: "Delta Furniture", email: "sales@deltafurn.demo", phone: "+20 115 882 6650", segment: "smb", owner: "يوسف عادل", value: 132000, since: "2022-07-30" },
    { id: id("cus"), name: "الأمان للتأمين", nameEn: "Al Aman Insurance", company: "Al Aman", email: "projects@alaman.demo", phone: "+20 100 993 5511", segment: "enterprise", owner: "منى عبد الرحمن", value: 380000, since: "2020-12-01" },
    { id: id("cus"), name: "أحمد سامي", nameEn: "Ahmed Samy", company: "—", email: "ahmed.samy@mail.demo", phone: "+20 101 223 8899", segment: "individual", owner: "نور الهدى", value: 24000, since: "2024-06-12" },
    { id: id("cus"), name: "تكنو مارت", nameEn: "TechnoMart", company: "TechnoMart", email: "it@technomart.demo", phone: "+20 127 334 1122", segment: "smb", owner: "يوسف عادل", value: 210000, since: "2022-10-05" },
    { id: id("cus"), name: "جرين فارم", nameEn: "Green Farm", company: "Green Farm", email: "tech@greenfarm.demo", phone: "+20 106 445 7788", segment: "startup", owner: "عمر خالد", value: 74000, since: "2024-02-14" }
  ];

  const leads = [
    { id: id("led"), name: "توسعة منصة النيل", nameEn: "Nile platform expansion", company: "Nile Tech", value: 240000, stage: "proposal", probability: 65, source: "عميل حالي", owner: "يوسف عادل", due: shift(12) },
    { id: id("led"), name: "ربط فروع الشرق", nameEn: "Al Sharq branch integration", company: "Al Sharq Group", value: 310000, stage: "qualified", probability: 45, source: "إحالة", owner: "منى عبد الرحمن", due: shift(21) },
    { id: id("led"), name: "نظام حضور المدارس", nameEn: "School attendance system", company: "FIS", value: 96000, stage: "contacted", probability: 25, source: "تسويق", owner: "يوسف عادل", due: shift(30) },
    { id: id("led"), name: "تطبيق حجز العيادات", nameEn: "Clinic booking app", company: "Care Plus", value: 145000, stage: "new", probability: 15, source: "موقع", owner: "منى عبد الرحمن", due: shift(40) },
    { id: id("led"), name: "نظام نقاط البيع", nameEn: "POS rollout", company: "Beit Al Sham", value: 78000, stage: "qualified", probability: 50, source: "معرض", owner: "يوسف عادل", due: shift(18) },
    { id: id("led"), name: "لوحة تتبع الأسطول", nameEn: "Fleet tracking dashboard", company: "Speed Logistics", value: 265000, stage: "proposal", probability: 70, source: "عميل حالي", owner: "مصطفى جابر", due: shift(9) },
    { id: id("led"), name: "هوية رقمية جديدة", nameEn: "New digital identity", company: "Pixel Studio", value: 52000, stage: "won", probability: 100, source: "إحالة", owner: "سارة منصور", due: shift(-4) },
    { id: id("led"), name: "مخزون ومستودعات دلتا", nameEn: "Delta warehouse system", company: "Delta Furniture", value: 118000, stage: "contacted", probability: 30, source: "تسويق", owner: "يوسف عادل", due: shift(26) },
    { id: id("led"), name: "منصة مطالبات التأمين", nameEn: "Insurance claims platform", company: "Al Aman", value: 420000, stage: "qualified", probability: 55, source: "مناقصة", owner: "منى عبد الرحمن", due: shift(34) },
    { id: id("led"), name: "تكامل متجر تكنو مارت", nameEn: "TechnoMart storefront", company: "TechnoMart", value: 86000, stage: "lost", probability: 0, source: "موقع", owner: "يوسف عادل", due: shift(-15) }
  ];

  const projects = [
    { id: id("prj"), name: "تطبيق نيل موبايل", nameEn: "Nile mobile app", client: "شركة النيل للتقنية", manager: "منى عبد الرحمن", start: month(2, 3), end: shift(38), budget: 420000, spent: 268000, status: "active" },
    { id: id("prj"), name: "ترحيل بيانات الشرق", nameEn: "Al Sharq data migration", client: "مجموعة الشرق للتجارة", manager: "طارق حسين", start: month(3, 10), end: shift(14), budget: 260000, spent: 214000, status: "at_risk" },
    { id: id("prj"), name: "بوابة مدرسة المستقبل", nameEn: "Future School portal", client: "مدرسة المستقبل الدولية", manager: "كريم فؤاد", start: month(1, 8), end: shift(56), budget: 190000, spent: 88000, status: "active" },
    { id: id("prj"), name: "نظام حجز كير بلس", nameEn: "Care Plus booking system", client: "عيادات كير بلس", manager: "سارة منصور", start: shift(6), end: shift(96), budget: 145000, spent: 12000, status: "planning" },
    { id: id("prj"), name: "شبكة توزيع دلتا", nameEn: "Delta distribution network", client: "شركة دلتا للأثاث", manager: "مصطفى جابر", start: month(4, 1), end: shift(28), budget: 310000, spent: 196000, status: "active" },
    { id: id("prj"), name: "هوية بكسل الرقمية", nameEn: "Pixel digital identity", client: "استوديو بكسل", manager: "سارة منصور", start: month(5, 5), end: shift(-9), budget: 90000, spent: 84000, status: "done" }
  ];

  const P = projects.map((p) => p.id);
  const tasks = [
    { id: id("tsk"), title: "تصميم شاشات التسجيل والدخول", projectId: P[0], assignee: "سارة منصور", due: shift(-3), status: "review", priority: "high", desc: "نسخة عربية وإنجليزية مع حالات الخطأ." },
    { id: id("tsk"), title: "بناء واجهات API للطلبات", projectId: P[0], assignee: "كريم فؤاد", due: shift(5), status: "doing", priority: "urgent", desc: "نقاط النهاية للطلبات والدفع." },
    { id: id("tsk"), title: "اختبار الدفع في بيئة تجريبية", projectId: P[0], assignee: "طارق حسين", due: shift(9), status: "todo", priority: "high", desc: "" },
    { id: id("tsk"), title: "مراجعة أداء شاشة الطلبات", projectId: P[0], assignee: "عمر خالد", due: shift(14), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "إعداد خطة الترحيل", projectId: P[1], assignee: "طارق حسين", due: shift(-6), status: "doing", priority: "urgent", desc: "ترحيل 4 قواعد بيانات قديمة." },
    { id: id("tsk"), title: "تنظيف بيانات العملاء المكررة", projectId: P[1], assignee: "عمر خالد", due: shift(-1), status: "todo", priority: "high", desc: "" },
    { id: id("tsk"), title: "تسليم بيئة الاختبار", projectId: P[1], assignee: "كريم فؤاد", due: shift(4), status: "doing", priority: "high", desc: "" },
    { id: id("tsk"), title: "تحديث تقرير المخاطر", projectId: P[1], assignee: "منى عبد الرحمن", due: shift(2), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "هيكل بوابة المدرسة", projectId: P[2], assignee: "كريم فؤاد", due: shift(-8), status: "done", priority: "medium", desc: "" },
    { id: id("tsk"), title: "شاشة درجات الطلاب", projectId: P[2], assignee: "سارة منصور", due: shift(7), status: "doing", priority: "high", desc: "" },
    { id: id("tsk"), title: "صلاحيات أولياء الأمور", projectId: P[2], assignee: "كريم فؤاد", due: shift(19), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "اختبار القبول مع المدرسة", projectId: P[2], assignee: "منى عبد الرحمن", due: shift(31), status: "todo", priority: "low", desc: "" },
    { id: id("tsk"), title: "ورشة متطلبات الحجز", projectId: P[3], assignee: "سارة منصور", due: shift(3), status: "todo", priority: "high", desc: "" },
    { id: id("tsk"), title: "مخطط رحلة المريض", projectId: P[3], assignee: "سارة منصور", due: shift(11), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "دراسة مواقع التوزيع", projectId: P[4], assignee: "مصطفى جابر", due: shift(-11), status: "done", priority: "high", desc: "" },
    { id: id("tsk"), title: "تعاقد شركة الشحن", projectId: P[4], assignee: "مصطفى جابر", due: shift(-2), status: "review", priority: "urgent", desc: "" },
    { id: id("tsk"), title: "لوحة متابعة الشحنات", projectId: P[4], assignee: "كريم فؤاد", due: shift(12), status: "doing", priority: "high", desc: "" },
    { id: id("tsk"), title: "تدريب فريق المستودع", projectId: P[4], assignee: "نور الهدى", due: shift(20), status: "todo", priority: "low", desc: "" },
    { id: id("tsk"), title: "تسليم دليل الهوية", projectId: P[5], assignee: "سارة منصور", due: shift(-12), status: "done", priority: "medium", desc: "" },
    { id: id("tsk"), title: "تسليم ملفات المصدر", projectId: P[5], assignee: "سارة منصور", due: shift(-10), status: "done", priority: "low", desc: "" },
    { id: id("tsk"), title: "تجهيز تقرير الإيراد الشهري", projectId: "", assignee: "هبة سمير", due: shift(1), status: "doing", priority: "high", desc: "تقرير مستقل عن المشروعات." },
    { id: id("tsk"), title: "مراجعة عقود الموردين", projectId: "", assignee: "مصطفى جابر", due: shift(-4), status: "todo", priority: "high", desc: "" },
    { id: id("tsk"), title: "تحديث سياسة الإجازات", projectId: "", assignee: "داليا ناصر", due: shift(16), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "حملة التعريف بالمنصة", projectId: "", assignee: "نور الهدى", due: shift(23), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "جرد المخزون الربع سنوي", projectId: "", assignee: "مصطفى جابر", due: shift(6), status: "todo", priority: "urgent", desc: "" },
    { id: id("tsk"), title: "أرشفة فواتير الربع الماضي", projectId: "", assignee: "هبة سمير", due: shift(-7), status: "done", priority: "low", desc: "" },
    { id: id("tsk"), title: "تقييم أداء الفريق", projectId: "", assignee: "داليا ناصر", due: shift(28), status: "todo", priority: "medium", desc: "" },
    { id: id("tsk"), title: "مراجعة أمان التكاملات", projectId: "", assignee: "طارق حسين", due: shift(13), status: "review", priority: "high", desc: "" }
  ];

  [3, 6, 13].forEach((i) => { if (tasks[i]) tasks[i].status = "done"; });

  tasks.forEach((t, i) => {
    const d = new Date(t.due);
    d.setDate(d.getDate() - (5 + ((i * 3) % 12)));
    t.start = iso(d);
  });

  const invoices = [];
  const invStatuses = ["paid", "paid", "paid", "paid", "sent", "overdue"];
  const invAmounts = [120000, 81250, 155000, 45000, 186250, 65000, 135000, 97500, 220000, 53750, 167500, 107500, 73750, 127500, 90000, 230000, 67500, 145000, 82500, 117500];
  const custNames = customers.map((c) => c.name);
  for (let i = 0; i < 20; i++) {
    const back = Math.min(5, Math.floor(i / 4));
    const status = invStatuses[(i + back) % invStatuses.length];
    const issue = month(back, 4 + ((i * 5) % 22));
    const due = iso(new Date(new Date(issue).getTime() + 14 * 864e5));
    invoices.push({
      id: id("inv"),
      number: "INV-" + (2026 - back) + "-" + String(120 + i),
      customer: custNames[(i * 3) % custNames.length],
      issue, due,
      amount: invAmounts[i],
      status: status === "overdue" && new Date(due) > now ? "sent" : status
    });
  }

  const expenseCats = ["salaries", "rent", "software", "marketing", "hardware", "travel", "services"];
  const expenses = [];
  for (let i = 0; i < 26; i++) {
    const back = Math.min(5, Math.floor(i / 5));
    const cat = expenseCats[i % expenseCats.length];
    expenses.push({
      id: id("exp"),
      category: cat,
      vendor: ["إيجار المقر", "رواتب الفريق", "اشتراكات برمجيات", "حملات إعلانية", "أجهزة ومعدات", "سفر وانتقالات", "خدمات خارجية"][i % 7],
      date: month(back, 2 + ((i * 4) % 25)),
      amount: [120000, 42000, 6800, 21000, 34000, 9500, 15600][i % 7] + (i % 3) * 1200,
      notes: ""
    });
  }

  const inventory = [
    { id: id("itm"), name: "راوتر شبكة احترافي", nameEn: "Enterprise router", sku: "NET-RT-900", qty: 42, reorder: 20, cost: 4200, price: 6100, warehouse: "المستودع الرئيسي", supplier: "تك لاين", demand: 240, orderCost: 900, holdCost: 480, lead: 12, dev: 1.4 },
    { id: id("itm"), name: "شاشة 27 بوصة", nameEn: "27-inch monitor", sku: "MON-27-QHD", qty: 8, reorder: 15, cost: 7200, price: 9800, warehouse: "المستودع الرئيسي", supplier: "دلتا تريد", demand: 180, orderCost: 700, holdCost: 900, lead: 9, dev: 0.9 },
    { id: id("itm"), name: "لابتوب أعمال", nameEn: "Business laptop", sku: "LAP-B14", qty: 23, reorder: 10, cost: 24500, price: 31500, warehouse: "مستودع الإسكندرية", supplier: "تك لاين", demand: 96, orderCost: 1500, holdCost: 2400, lead: 18, dev: 0.6 },
    { id: id("itm"), name: "طابعة ليزر", nameEn: "Laser printer", sku: "PRN-LZ-4", qty: 3, reorder: 6, cost: 5600, price: 7900, warehouse: "المستودع الرئيسي", supplier: "أوفيس بلاس", demand: 60, orderCost: 500, holdCost: 620, lead: 7, dev: 0.4 },
    { id: id("itm"), name: "كابل شبكة 3 متر", nameEn: "Network cable 3m", sku: "CAB-N3", qty: 640, reorder: 200, cost: 65, price: 120, warehouse: "المستودع الرئيسي", supplier: "أوفيس بلاس", demand: 4800, orderCost: 260, holdCost: 12, lead: 4, dev: 6.5 },
    { id: id("itm"), name: "كرسي مكتبي", nameEn: "Office chair", sku: "FUR-CH-2", qty: 17, reorder: 12, cost: 3100, price: 4600, warehouse: "مستودع الإسكندرية", supplier: "دلتا تريد", demand: 120, orderCost: 640, holdCost: 340, lead: 10, dev: 0.7 },
    { id: id("itm"), name: "سويتش 24 منفذ", nameEn: "24-port switch", sku: "NET-SW-24", qty: 11, reorder: 8, cost: 6400, price: 8600, warehouse: "المستودع الرئيسي", supplier: "تك لاين", demand: 84, orderCost: 720, holdCost: 760, lead: 14, dev: 0.5 },
    { id: id("itm"), name: "قرص SSD 1TB", nameEn: "SSD 1TB", sku: "STO-SSD-1", qty: 0, reorder: 25, cost: 2400, price: 3400, warehouse: "المستودع الرئيسي", supplier: "تك لاين", demand: 360, orderCost: 380, holdCost: 300, lead: 6, dev: 1.8 },
    { id: id("itm"), name: "ماوس لاسلكي", nameEn: "Wireless mouse", sku: "ACC-MS-1", qty: 130, reorder: 60, cost: 340, price: 620, warehouse: "مستودع الإسكندرية", supplier: "أوفيس بلاس", demand: 1440, orderCost: 190, holdCost: 42, lead: 5, dev: 3.2 },
    { id: id("itm"), name: "بروجيكتور قاعة", nameEn: "Conference projector", sku: "PRJ-HD-5", qty: 5, reorder: 4, cost: 11800, price: 15900, warehouse: "المستودع الرئيسي", supplier: "دلتا تريد", demand: 36, orderCost: 1100, holdCost: 1300, lead: 21, dev: 0.3 }
  ];

  const notes = [
    { id: id("note"), title: "سياسة الخصم للعملاء", body: "الخصم الأقصى ١٢٪ للعقود السنوية. أي استثناء يحتاج موافقة المالية قبل إرسال العرض.", tags: "سياسة,مبيعات", link: "Al Rowad Technology", updated: shift(-12) },
    { id: id("note"), title: "خطوات تسليم المشروع", body: "١) تسليم أولي ٢) مراجعة العميل ٣) اختبار ٤) إطلاق. كل خطوة ليها مهمة مرتبطة في المشروع.", tags: "تسليم,عمليات", link: "Nile mobile app", updated: shift(-5) },
    { id: id("note"), title: "قائمة مراجعة الفواتير المتأخرة", body: "راجع الفواتير المتأخرة أسبوعيًا، ابعت تذكير بعد ٧ أيام، وصعّد بعد ٣٠ يوم.", tags: "مالية,تحصيل", link: "", updated: shift(-2) }
  ];
  const attendance = [];
  const leaves = [];
  seedHRRegister(employees, leaves, attendance);

  const risks = [
    { id: id("rsk"), title: "تركّز الإيرادات في عميل واحد", titleEn: "Revenue concentrated in one client", category: "fin", likelihood: 4, impact: 5, cost: 180000, owner: "منى عبد الرحمن", status: "mitigating", mitigation: "خطة توسيع قاعدة العملاء لخمسة عملاء جدد في الربع", review: shift(21) },
    { id: id("rsk"), title: "تأخر توريد من مورد رئيسي", titleEn: "Key supplier delay", category: "ops", likelihood: 3, impact: 4, cost: 90000, owner: "كريم فؤاد", status: "open", mitigation: "مورد بديل معتمد", review: shift(10) },
    { id: id("rsk"), title: "محاولة تصيّد على بريد الفريق", titleEn: "Phishing attempt on team mail", category: "cyber", likelihood: 4, impact: 3, cost: 40000, owner: "عمر خالد", status: "mitigating", mitigation: "مصادقة ثنائية وتدريب ربع سنوي", review: shift(7) },
    { id: id("rsk"), title: "تغيير في لوائح العمل", titleEn: "Change in labour rules", category: "legal", likelihood: 2, impact: 4, cost: 60000, owner: "داليا ناصر", status: "open", mitigation: "", review: shift(45) },
    { id: id("rsk"), title: "خروج مطوّر رئيسي من الفريق", titleEn: "Loss of a senior developer", category: "people", likelihood: 2, impact: 3, cost: 50000, owner: "طارق حسين", status: "open", mitigation: "توثيق ونقل معرفة", review: shift(30) },
    { id: id("rsk"), title: "انخفاض الطلب الموسمي", titleEn: "Seasonal demand drop", category: "market", likelihood: 3, impact: 2, cost: 35000, owner: "يوسف عادل", status: "closed", mitigation: "عرض موسمي جاهز", review: shift(-5) }
  ];
  const esgPeriods = [];
  for (let back = 2; back >= 0; back--) {
    const p = month(back, 1).slice(0, 7);
    const f = 1 - back * 0.06;
    esgPeriods.push({
      id: id("esg"), period: p, site: "المقر الرئيسي",
      electricityKwh: Math.round(18400 * f), electricityCost: Math.round(18400 * f * 1.75),
      waterM3: Math.round(320 * f), wasteKg: Math.round(1450 * f), recycledKg: Math.round(1450 * f * (0.31 + back * 0.04)),
      dieselL: Math.round(420 * f), petrolL: Math.round(680 * f), travelKm: Math.round(9200 * f),
      headcount: 10, trainingHours: Math.round(14 + back * 4), injuries: back === 1 ? 1 : 0, leavers: back === 2 ? 1 : 0,
      boardMeetings: 1, policiesApproved: back === 0 ? 2 : 0, ethicsCases: back === 0 ? 1 : 0, ethicsClosed: 0, audits: back === 2 ? 1 : 0
    });
  }
  return {
    version: 1,
    createdAt: iso(now),
    company: { name: "شركة الرواد للتقنية", nameEn: "Al Rowad Technology" },
    customers, leads, projects, tasks, invoices, expenses, employees, inventory, notes,
    attendance, leaves, risks, esgPeriods,
    esgTargets: { electricityKwh: 17000, waterM3: 300, wasteKg: 1300, recycledShare: 45 }
  };
}

function seedPersonal() {
  const now = new Date();
  const iso = (d) => { const p = (n) => String(n).padStart(2, "0"); return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()); };
  const shift = (d) => { const x = new Date(now); x.setDate(x.getDate() + d); return iso(x); };
  let n = 0;
  const id = (p) => p + "-" + (++n).toString(36).padStart(4, "0") + Date.now().toString(36).slice(-3);
  const habits = [
    { id: id("hab"), name: "قراءة ٢٠ دقيقة", nameEn: "Read 20 minutes", logs: [shift(0), shift(-1), shift(-2), shift(-3), shift(-5)] },
    { id: id("hab"), name: "رياضة", nameEn: "Workout", logs: [shift(-1), shift(-2), shift(-4), shift(-6)] },
    { id: id("hab"), name: "مراجعة المهام صباحًا", nameEn: "Morning review", logs: [shift(0), shift(-1), shift(-2), shift(-3), shift(-4), shift(-5), shift(-6)] },
    { id: id("hab"), name: "بدون سكر مضاف", nameEn: "No added sugar", logs: [shift(-2), shift(-3)] }
  ];
  return {
    version: 1,
    settings: { budget: 12000 },
    tasks: [
      { id: id("pt"), title: "تجديد رخصة القيادة", due: shift(4), done: false },
      { id: id("pt"), title: "مراجعة مصروفات الشهر", due: shift(0), done: false },
      { id: id("pt"), title: "حجز موعد طبيب الأسنان", due: shift(2), done: false },
      { id: id("pt"), title: "قراءة ٤٠ صفحة", due: shift(0), done: true },
      { id: id("pt"), title: "الاتصال بالأسرة", due: shift(-1), done: false },
      { id: id("pt"), title: "تجهيز خطة الأسبوع", due: shift(1), done: false }
    ],
    goals: [
      { id: id("goal"), title: "توفير للطوارئ", target: 60000, current: 23500, unit: "ج.م", deadline: shift(210) },
      { id: id("goal"), title: "قراءة ١٢ كتابًا", target: 12, current: 5, unit: "كتاب", deadline: shift(180) },
      { id: id("goal"), title: "رياضة ٤ مرات أسبوعيًا", target: 48, current: 19, unit: "مرة", deadline: shift(120) },
      { id: id("goal"), title: "شهادة تحليل بيانات", target: 8, current: 3, unit: "وحدة", deadline: shift(95) }
    ],
    habits,
    expenses: [
      { id: id("pex"), category: "سكن", amount: 4200, date: shift(-6), notes: "" },
      { id: id("pex"), category: "مواصلات", amount: 950, date: shift(-4), notes: "" },
      { id: id("pex"), category: "طعام", amount: 1450, date: shift(-3), notes: "" },
      { id: id("pex"), category: "اشتراكات", amount: 620, date: shift(-2), notes: "" },
      { id: id("pex"), category: "صحة", amount: 780, date: shift(-1), notes: "" },
      { id: id("pex"), category: "ترفيه", amount: 540, date: shift(0), notes: "" }
    ]
  };
}

/* ---- tenancy.js ---- */
const Tenancy = {
  company: { id: "cmp_nexora_001", name: "NEXORA", nameEn: "NEXORA" },
  user: { id: "usr_owner_001", name: "المالك", nameEn: "Owner", role: "owner" },
  collections: ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes", "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "risks", "scenarios", "stories", "members"],

  roles: {
    owner: { ar: "مالك", en: "Owner", can: ["read", "write", "delete", "manage_users", "manage_settings", "export", "import", "reset"] },
    admin: { ar: "مدير", en: "Admin", can: ["read", "write", "delete", "manage_settings", "export", "import"] },
    member: { ar: "عضو", en: "Member", can: ["read", "write", "export"] },
    viewer: { ar: "مشاهد", en: "Viewer", can: ["read", "export"] }
  },

  role() { return (this.user && this.user.role) || "viewer"; },
  applyRole() { try { const r = localStorage.getItem("nexora.actAs"); if (r && this.roles[r]) this.user.role = r; } catch (e) {} },
  setRole(r) { if (!this.roles[r]) return false; this.user.role = r; try { localStorage.setItem("nexora.actAs", r); } catch (e) {} return true; },
  can(action, role) {
    const r = this.roles[role || this.role()];
    return !!r && r.can.indexOf(action) !== -1;
  },
  stamp(rec) {
    if (!rec) return rec;
    if (!rec.company_id) rec.company_id = this.company.id;
    if (!rec.owner_id) rec.owner_id = this.user.id;
    if (!rec.role_scope) rec.role_scope = this.role();
    return rec;
  },
  applyTo(db) {
    if (!db) return db;
    const self = this;
    this.collections.forEach((coll) => {
      const rows = db[coll];
      if (!Array.isArray(rows)) return;
      rows.forEach((row) => self.stamp(row));
    });
    if (db.company) {
      if (!db.company.id) db.company.id = this.company.id;
      if (!db.company.owner_id) db.company.owner_id = this.user.id;
    }
    return db;
  }
};

/* ---- cryptox.js ---- */
const CRYPTOX = (function () {
  "use strict";
  const ITER = 210000;
  const SALT = 16;
  const IV = 12;
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  function webcrypto() {
    if (typeof crypto !== "undefined" && crypto && crypto.subtle) return crypto;
    if (typeof require === "function") {
      try { const n = require("crypto"); if (n && n.webcrypto) return n.webcrypto; } catch (e) { return null; }
    }
    return null;
  }

  function bytes(n) {
    const c = webcrypto();
    if (!c || !c.getRandomValues) return null;
    const a = new Uint8Array(n);
    c.getRandomValues(a);
    return a;
  }

  function toB64(u8) {
    if (typeof Buffer !== "undefined") return Buffer.from(u8).toString("base64");
    let s = "";
    for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return btoa(s);
  }

  function fromB64(str) {
    if (typeof Buffer !== "undefined") return new Uint8Array(Buffer.from(String(str), "base64"));
    const s = atob(String(str));
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
    return a;
  }

  function isSealed(o) {
    return !!o && typeof o === "object" && o.v === 1 && typeof o.ct === "string" &&
      typeof o.salt === "string" && typeof o.iv === "string" && Number(o.iter) >= 1000;
  }

  async function key(passphrase, salt, iter) {
    const c = webcrypto();
    if (!c || !c.subtle) return null;
    const base = await c.subtle.importKey("raw", enc.encode(String(passphrase)), "PBKDF2", false, ["deriveKey"]);
    return c.subtle.deriveKey(
      { name: "PBKDF2", salt: salt, iterations: iter || ITER, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
    );
  }

  async function seal(passphrase, plaintext) {
    const c = webcrypto();
    if (!c || !c.subtle) return null;
    if (typeof passphrase !== "string" || passphrase.length < 6) return null;
    const salt = bytes(SALT), iv = bytes(IV);
    if (!salt || !iv) return null;
    const k = await key(passphrase, salt, ITER);
    if (!k) return null;
    const ct = await c.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, enc.encode(String(plaintext)));
    return { v: 1, iter: ITER, salt: toB64(salt), iv: toB64(iv), ct: toB64(new Uint8Array(ct)) };
  }

  async function open(passphrase, box) {
    const c = webcrypto();
    if (!c || !c.subtle || !isSealed(box)) return null;
    const salt = fromB64(box.salt), iv = fromB64(box.iv);
    const k = await key(passphrase, salt, Number(box.iter) || ITER);
    if (!k) return null;
    try {
      const pt = await c.subtle.decrypt({ name: "AES-GCM", iv: iv }, k, fromB64(box.ct));
      return dec.decode(pt);
    } catch (e) {
      return null;
    }
  }

  function checkPassphrase(p) {
    const s = String(p == null ? "" : p);
    if (!s) return { ok: false, reason: "empty" };
    if (s.length < 6) return { ok: false, reason: "short" };
    return { ok: true, reason: "" };
  }

  return { seal: seal, open: open, isSealed: isSealed, checkPassphrase: checkPassphrase, ITER: ITER, available: function () { const c = webcrypto(); return !!(c && c.subtle); } };
})();
if (typeof module !== "undefined") module.exports = CRYPTOX;

/* ---- secx.js ---- */
const SECX = (function () {
  "use strict";
  const CAP = 3000; /* lines kept on the device; the oldest fall off the front */

  function hash(str) {
    let h1 = 0x811c9dc5, h2 = 0xcbf29ce4;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = (h1 ^ c) >>> 0;
      h1 = (h1 + ((h1 << 1) + (h1 << 4) + (h1 << 7) + (h1 << 8) + (h1 << 24))) >>> 0;
      h2 = ((h2 ^ c) * 16777619) >>> 0;
      h2 = (h2 ^ (h1 >>> 3)) >>> 0;
    }
    return ("00000000" + h1.toString(16)).slice(-8) + ("00000000" + h2.toString(16)).slice(-8);
  }
  function line(e) {
    return [e.at || "", e.who || "", e.role || "", e.act || "", e.coll || "", e.id || "", e.f || ""].join("|");
  }
  function append(chain, e) {
    const list = Array.isArray(chain) ? chain : [];
    const prev = list.length ? String(list[list.length - 1].h || "") : "";
    const entry = {
      at: e.at || new Date().toISOString(), who: e.who || "", role: e.role || "",
      act: e.act || "", coll: e.coll || "", id: e.id || "", f: e.f || "",
      prev: prev, h: hash(prev + "|" + line(e))
    };
    const out = list.concat([entry]);
    return out.length > CAP ? out.slice(out.length - CAP) : out;
  }
  function verify(chain) {
    const list = Array.isArray(chain) ? chain : [];
    let prev = list.length ? String(list[0].prev || "") : "";
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (i > 0 && String(e.prev || "") !== prev) return { ok: false, index: i, reason: "link" };
      if (String(e.h || "") !== hash(prev + "|" + line(e))) return { ok: false, index: i, reason: "hash" };
      prev = String(e.h || "");
    }
    return { ok: true, count: list.length };
  }
  function filter(chain, opts) {
    const o = opts || {};
    const q = String(o.q || "").toLowerCase();
    let list = (Array.isArray(chain) ? chain : []).slice().reverse();
    if (o.act) list = list.filter((e) => e.act === o.act);
    if (o.coll) list = list.filter((e) => e.coll === o.coll);
    if (q) list = list.filter((e) => (line(e) + " " + (e.who || "")).toLowerCase().indexOf(q) > -1);
    return o.limit ? list.slice(0, o.limit) : list;
  }
  function kinds(chain) {
    const seen = {};
    (Array.isArray(chain) ? chain : []).forEach((e) => { seen[e.act || ""] = (seen[e.act || ""] || 0) + 1; });
    return Object.keys(seen).sort().map((k) => ({ act: k, count: seen[k] }));
  }
  function hoursBetween(a, b) { return (Date.parse(b) - Date.parse(a)) / 3600000; }
  function unusual(chain, nowISO) {
    const now = nowISO || new Date().toISOString();
    const list = Array.isArray(chain) ? chain : [];
    const within = (h) => list.filter((e) => { const d = hoursBetween(e.at || now, now); return d >= 0 && d <= h; });
    const out = [];
    const day = within(24);
    const dels = day.filter((e) => e.act === "removed");
    if (dels.length >= 10) out.push({ kind: "deletes", count: dels.length, detail: dels.length + " deletions in 24 hours" });
    const night = day.filter((e) => { const h = Number(String(e.at || "").slice(11, 13)); return h >= 0 && h < 5; });
    if (night.length >= 5) out.push({ kind: "night", count: night.length, detail: night.length + " actions between midnight and 5am" });
    const week = within(168);
    const role = week.filter((e) => e.act === "role.set");
    if (role.length) out.push({ kind: "role", count: role.length, detail: "the acting role changed " + role.length + " time(s)" });
    const off = week.filter((e) => e.act === "lock.off");
    if (off.length) out.push({ kind: "lock", count: off.length, detail: "the data lock was removed " + off.length + " time(s)" });
    const imp = week.filter((e) => e.act === "import" || e.act === "restore");
    if (imp.length) out.push({ kind: "import", count: imp.length, detail: imp.length + " import or restore run(s)" });
    return out;
  }
  function retention(chain, days, nowISO) {
    const now = Date.parse(nowISO || new Date().toISOString());
    const cut = Number(days) > 0 ? now - Number(days) * 86400000 : null;
    const list = Array.isArray(chain) ? chain : [];
    if (!cut) return { days: Number(days) || 0, count: 0, kept: list.length };
    const kept = list.filter((e) => Date.parse(e.at || "") >= cut);
    return { days: Number(days), count: list.length - kept.length, kept: kept.length, cutAt: new Date(cut).toISOString() };
  }
  function applyRetention(chain, days, nowISO) {
    const r = retention(chain, days, nowISO);
    const now = Date.parse(nowISO || new Date().toISOString());
    const cut = now - Number(days) * 86400000;
    return (Array.isArray(chain) ? chain : []).filter((e) => Date.parse(e.at || "") >= cut);
  }
  function mask(secret) {
    const s = String(secret || "");
    if (s.length <= 8) return "…";
    return s.slice(0, 3) + "…" + s.slice(-4);
  }
  function summary(chain) {
    const list = Array.isArray(chain) ? chain : [];
    const today = String(new Date().toISOString()).slice(0, 10);
    const last = list.length ? list[list.length - 1] : null;
    return {
      total: list.length,
      today: list.filter((e) => String(e.at || "").slice(0, 10) === today).length,
      last: last ? last.at : "",
      acts: kinds(list).length
    };
  }
  return { hash: hash, line: line, append: append, verify: verify, filter: filter, kinds: kinds, unusual: unusual, retention: retention, applyRetention: applyRetention, mask: mask, summary: summary, CAP: CAP };
})();
if (typeof module !== "undefined" && module.exports) module.exports = { SECX };

/* ---- store.js ---- */
const Store = {
  keys: { business: "nexora.db.v1", personal: "nexora.personal.v1", companies: "nexora.companies.v1", active: "nexora.active.v1" },
  idb: { name: "nexora", store: "kv", version: 1, db: null },
  storage: "memory",
  companies: [],
  activeId: null,
  migrated: false,
  data: null,
  personal: null,
  listeners: [],
  _dirty: { business: false, personal: false },
  _timer: null,
  lockOn: false, pass: null, locked: false, _sealedReg: null, sealFailed: false,

  idbOpen() {
    return new Promise((resolve) => {
      if (typeof indexedDB === "undefined") return resolve(null);
      let settled = false;
      const done = (v) => { if (!settled) { settled = true; resolve(v); } };
      setTimeout(() => done(null), 1500);
      let req;
      try { req = indexedDB.open(this.idb.name, this.idb.version); } catch (e) { return resolve(null); }
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(this.idb.store)) db.createObjectStore(this.idb.store);
      };
      req.onsuccess = () => { this.idb.db = req.result; done(req.result); };
      req.onerror = () => done(null);
      req.onblocked = () => done(null);
    });
  },
  idbGet(key) {
    return new Promise((resolve) => {
      if (!this.idb.db) return resolve(null);
      try {
        const rq = this.idb.db.transaction(this.idb.store, "readonly").objectStore(this.idb.store).get(key);
        rq.onsuccess = () => resolve(rq.result == null ? null : rq.result);
        rq.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  },
  idbPut(key, value) {
    return new Promise((resolve) => {
      if (!this.idb.db) return resolve(false);
      try {
        const rq = this.idb.db.transaction(this.idb.store, "readwrite").objectStore(this.idb.store).put(value, key);
        rq.onsuccess = () => resolve(true);
        rq.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  },
  idbDelete(key) {
    return new Promise((resolve) => {
      if (!this.idb.db) return resolve(false);
      try {
        const rq = this.idb.db.transaction(this.idb.store, "readwrite").objectStore(this.idb.store).delete(key);
        rq.onsuccess = () => resolve(true);
        rq.onerror = () => resolve(false);
      } catch (e) { resolve(false); }
    });
  },

  readLegacy(kind) {
    try {
      const raw = localStorage.getItem(kind === "business" ? this.keys.business : this.keys.personal);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  async init() {
    const db = await this.idbOpen();
    let per = null;
    if (db) {
      this.storage = "indexeddb";
      per = await this.idbGet("personal");
    }
    if (!per || !per.tasks) {
      const legacyP = this.readLegacy("personal");
      if (legacyP && legacyP.tasks) { per = legacyP; this.migrated = true; }
    }
    if (!per || !per.tasks) per = seedPersonal();
    this.personal = per;
    this._ensurePersonal();
    const loaded = await this.loadCompanies();
    if (this.locked) { this.data = seedDB(); this._ensure(); this.ready = true; return this.data; }
    let biz = loaded;
    if (!biz || !biz.customers) {
      const legacy = this.readLegacy("business");
      if (legacy && legacy.customers) { biz = legacy; this.migrated = true; }
    }
    if (!biz || !biz.customers) biz = seedDB();
    if (typeof Tenancy !== "undefined") biz = Tenancy.applyTo(biz);
    this.data = biz;
    this._ensure();
    this.registerActive();
    this._dirty = { business: true, personal: true };
    await this.persistNow();
    this.ready = true;
    return this.data;
  },

  bizKey(id) { return "business:" + (id || this.activeId || "cmp_nexora_001"); },
  readBiz(id) { try { const raw = localStorage.getItem(this.keys.business + ":" + id); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } },
  readReg() { try { const raw = localStorage.getItem(this.keys.companies); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } },
  readActive() { try { return localStorage.getItem(this.keys.active) || null; } catch (e) { return null; } },
  async writeReg() {
    const out = await this._sealed(this.companies);
    if (out === null) return false;
    if (this.storage === "indexeddb" && this.idb.db) { await this.idbPut("companies", out); return true; }
    try { localStorage.setItem(this.keys.companies, JSON.stringify(out)); return true; } catch (e) { return false; }
  },
  async writeActive() {
    if (this.storage === "indexeddb" && this.idb.db) { await this.idbPut("activeCompany", this.activeId); return; }
    try { localStorage.setItem(this.keys.active, String(this.activeId || "")); } catch (e) {}
  },
  async readSlot(slot) {
    if (this.storage === "indexeddb" && this.idb.db) return await this.idbGet(slot);
    try {
      const raw = slot === "personal" ? localStorage.getItem(this.keys.personal)
        : localStorage.getItem(this.keys.business + ":" + String(slot).replace("business:", ""));
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  },
  async writeSlot(slot, val) {
    if (this.storage === "indexeddb" && this.idb.db) return (await this.idbPut(slot, val)) !== false;
    try {
      if (slot === "personal") localStorage.setItem(this.keys.personal, JSON.stringify(val));
      else localStorage.setItem(this.keys.business + ":" + String(slot).replace("business:", ""), JSON.stringify(val));
      return true;
    } catch (e) { return false; }
  },
  async _opened(raw) {
    if (raw === null || raw === undefined) return null;
    if (typeof CRYPTOX === "undefined" || !CRYPTOX.isSealed(raw)) return raw;
    if (!this.pass) return null;
    const txt = await CRYPTOX.open(this.pass, raw);
    if (!txt) return null;
    try { return JSON.parse(txt); } catch (e) { return null; }
  },
  async rewriteAll(passphrase, dir) {
    const slots = (this.companies || []).map((c) => this.bizKey(c.id)).concat(["personal"]);
    if (dir === "seal" && !(this.storage === "indexeddb" && this.idb.db)) {
      const prefix = this.keys.business + ":";
      const known = slots.map((k) => prefix + String(k).replace("business:", ""));
      try { Object.keys(localStorage).forEach((k) => { if (k.indexOf(prefix) === 0 && known.indexOf(k) === -1) slots.push("business:" + k.slice(prefix.length)); }); } catch (e) {}
    }
    for (const slot of slots) {
      const raw = await this.readSlot(slot);
      if (raw === null || raw === undefined) continue;
      if (dir === "seal") {
        if (CRYPTOX.isSealed(raw)) continue;
        const box = await this._sealed(raw);
        if (box === null) return false;
        if (!(await this.writeSlot(slot, box))) return false;
      } else {
        if (!CRYPTOX.isSealed(raw)) continue;
        const txt = await CRYPTOX.open(passphrase, raw);
        if (!txt) return false;
        let obj = null;
        try { obj = JSON.parse(txt); } catch (e) { return false; }
        if (!(await this.writeSlot(slot, obj))) return false;
      }
    }
    return true;
  },
  dropSnapshots() {
    try { localStorage.removeItem("nexora.snapshots"); } catch (e) {}
    this.snapshots = [];
  },
  async _sealed(v) {
    if (!this.lockOn || !this.pass || typeof CRYPTOX === "undefined" || !CRYPTOX.available()) return v;
    let box = null;
    try { box = await CRYPTOX.seal(this.pass, JSON.stringify(v)); } catch (e) { box = null; }
    if (!box) { this.sealFailed = true; return null; }
    this.sealFailed = false;
    return box;
  },

  async loadCompanies() {
    const idb = this.storage === "indexeddb" && this.idb.db;
    let reg = idb ? await this.idbGet("companies") : this.readReg();
    if (typeof CRYPTOX !== "undefined" && CRYPTOX.isSealed(reg)) {
      this.locked = true; this._sealedReg = reg;
      this.companies = []; this.activeId = null;
      return null;
    }
    if (!Array.isArray(reg) || !reg.length) {
      const old = idb ? await this.idbGet("business") : this.readLegacy("business");
      if (old && old.customers) {
        if (typeof Tenancy !== "undefined") Tenancy.applyTo(old);
        const id = (old.company && old.company.id) || (typeof Tenancy !== "undefined" ? Tenancy.company.id : "cmp_nexora_001");
        const entry = { id: id, name: (old.company && old.company.name) || "NEXORA", nameEn: (old.company && old.company.nameEn) || "NEXORA", createdAt: old.createdAt || todayISO() };
        old.company = { id: id, name: entry.name, nameEn: entry.nameEn, owner_id: (old.company && old.company.owner_id) || undefined };
        this.companies = [entry];
        this.activeId = id;
        await this.writeReg();
        await this.writeActive();
        if (idb) { await this.idbPut(this.bizKey(id), old); await this.idbDelete("business"); }
        else { try { localStorage.setItem(this.keys.business + ":" + id, JSON.stringify(old)); localStorage.removeItem(this.keys.business); } catch (e) {} }
        this.migrated = true;
        this.syncTenancy();
        return old;
      }
      this.companies = [];
      this.activeId = null;
      return null;
    }
    this.companies = reg;
    const act = (idb ? await this.idbGet("activeCompany") : this.readActive()) || reg[0].id;
    this.activeId = reg.some((c) => c.id === act) ? act : reg[0].id;
    const data = idb ? await this.idbGet(this.bizKey(this.activeId)) : this.readBiz(this.activeId);
    this.syncTenancy();
    return data || null;
  },
  syncTenancy() {
    const c = this.companies.find((x) => x.id === this.activeId);
    if (c && typeof Tenancy !== "undefined") Tenancy.company = { id: c.id, name: c.name, nameEn: c.nameEn };
  },
  registerActive() {
    if (!this.data) return;
    if (!this.data.company) this.data.company = {};
    if (!this.data.company.id) this.data.company.id = this.activeId || (typeof Tenancy !== "undefined" ? Tenancy.company.id : "cmp_nexora_001");
    const id = this.data.company.id;
    this.activeId = id;
    const name = this.data.company.name || "NEXORA";
    const nameEn = this.data.company.nameEn || name;
    const found = this.companies.find((c) => c.id === id);
    if (found) { found.name = name; found.nameEn = nameEn; }
    else this.companies.push({ id: id, name: name, nameEn: nameEn, createdAt: todayISO() });
    this.syncTenancy();
    this.writeReg();
    this.writeActive();
  },
  companyList() { return this.companies.map((c) => ({ id: c.id, name: c.name, nameEn: c.nameEn })); },
  async readCompanyDataset(id) {
    if (!id) return null;
    if (id === this.activeId) return this.data;
    const idb = this.storage === "indexeddb" && this.idb.db;
    const d = await this._opened(idb ? await this.idbGet(this.bizKey(id)) : this.readBiz(id));
    return d || null;
  },
  activeCompany() { return this.activeId; },
  emptyBiz(entry) {
    const biz = { version: 1, createdAt: todayISO(), company: { id: entry.id, name: entry.name, nameEn: entry.nameEn } };
    const colls = (typeof Tenancy !== "undefined" && Tenancy.collections) || ["customers", "tasks", "invoices"];
    colls.forEach((k) => { biz[k] = []; });
    return biz;
  },
  async addCompany(name, nameEn) {
    if (!this.allow("manage_settings")) return null;
    if (!this.planAllows("companies", this.companies.length)) return null;
    const nm = String(name || "").trim();
    if (!nm) return null;
    const entry = { id: "cmp_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: nm, nameEn: String(nameEn || nm).trim(), createdAt: todayISO() };
    this.companies.push(entry);
    await this.writeReg();
    const biz = this.emptyBiz(entry);
    if (this.storage === "indexeddb" && this.idb.db) await this.idbPut(this.bizKey(entry.id), biz);
    else { try { localStorage.setItem(this.keys.business + ":" + entry.id, JSON.stringify(biz)); } catch (e) {} }
    this.emit();
    return entry.id;
  },
  async renameCompany(id, name, nameEn) {
    if (!this.allow("manage_settings")) return false;
    const c = this.companies.find((x) => x.id === id);
    if (!c) return false;
    const nm = String(name || "").trim();
    if (!nm) return false;
    c.name = nm;
    c.nameEn = String(nameEn || nm).trim();
    if (id === this.activeId && this.data && this.data.company) { this.data.company.name = c.name; this.data.company.nameEn = c.nameEn; this._dirty.business = true; }
    this.syncTenancy();
    await this.writeReg();
    await this.persistNow();
    this.emit();
    return true;
  },
  async deleteCompany(id) {
    if (!this.allow("delete")) return { ok: false, reason: "denied" };
    if (this.companies.length <= 1) return { ok: false, reason: "last" };
    const c = this.companies.find((x) => x.id === id);
    if (!c) return { ok: false, reason: "missing" };
    if (id === this.activeId) {
      const other = this.companies.find((x) => x.id !== id);
      await this.switchCompany(other.id);
    }
    this.companies = this.companies.filter((x) => x.id !== id);
    if (this.storage === "indexeddb" && this.idb.db) await this.idbDelete(this.bizKey(id));
    else { try { localStorage.removeItem(this.keys.business + ":" + id); } catch (e) {} }
    await this.writeReg();
    this.emit();
    return { ok: true };
  },
  async switchCompany(id) {
    if (id === this.activeId) return true;
    const entry = this.companies.find((x) => x.id === id);
    if (!entry) return false;
    await this.persistNow();
    const idb = this.storage === "indexeddb" && this.idb.db;
    const next = await this._opened(idb ? await this.idbGet(this.bizKey(id)) : this.readBiz(id));
    this.activeId = id;
    this.data = next && next.customers ? next : this.emptyBiz(entry);
    this._ensure();
    if (typeof Tenancy !== "undefined") Tenancy.applyTo(this.data);
    this.syncTenancy();
    await this.writeActive();
    this._dirty.business = true;
    await this.persistNow();
    this.emit();
    return true;
  },
  load() {
    if (this.data && this.data.customers) return this.data;
    const legacy = this.readLegacy("business");
    this.data = legacy && legacy.customers ? legacy : seedDB();
    const legacyP = this.readLegacy("personal");
    this.personal = legacyP && legacyP.tasks ? legacyP : seedPersonal();
    this._ensurePersonal();
    this._ensure();
    if (this.storage !== "indexeddb") this.storage = "localstorage";
    this._dirty = { business: true, personal: true };
    this.persistNow();
    return this.data;
  },

  save() { this._dirty.business = true; this.schedule(); },
  savePersonal() { this._dirty.personal = true; this.schedule(); },
  flush() { this.save(); this.emit(); },
  flushPersonal() { this.savePersonal(); this.emit(); },
  schedule() {
    if (this._timer) return;
    this._timer = setTimeout(() => { this._timer = null; this.persistNow(); }, 120);
  },
  snap() { try { this._snap = { biz: JSON.stringify(this.data), per: JSON.stringify(this.personal) }; } catch (e) { this._snap = null; } },
  restoreInto(t, f) { if (!t || !f) return t; Object.keys(t).forEach((k) => { if (!(k in f)) delete t[k]; }); Object.assign(t, f); return t; },
  blockedWrite() {
    if (typeof Tenancy === "undefined" || Tenancy.can("write")) return false;
    if (this._snap) { try { this.restoreInto(this.data, JSON.parse(this._snap.biz)); this.restoreInto(this.personal, JSON.parse(this._snap.per)); } catch (e) {} }
    this._dirty = { business: false, personal: false }; this.denied = "write"; if (this.onDeny) this.onDeny("write"); return true;
  },
  async persistNow() {
    if (this.blockedWrite()) return false;
    const outBiz = this._dirty.business ? await this._sealed(this.data) : null;
    const outPer = this._dirty.personal ? await this._sealed(this.personal) : null;
    if ((this._dirty.business && outBiz === null) || (this._dirty.personal && outPer === null)) { this.saveFailed = true; return false; }
    const jobs = [];
    if (this.storage === "indexeddb" && this.idb.db) {
      if (this._dirty.business) jobs.push(this.idbPut(this.bizKey(this.data && this.data.company && this.data.company.id), outBiz));
      if (this._dirty.personal) jobs.push(this.idbPut("personal", outPer));
      const ok = (await Promise.all(jobs)).every((x) => x !== false);
      if (ok) { this._dirty.business = false; this._dirty.personal = false; this.saveFailed = false; this.snap(); return true; }
      this.storage = "localstorage"; /* IndexedDB write failed: fall back */
    }
    try {
      if (this._dirty.business) localStorage.setItem(this.keys.business + ":" + (this.data && this.data.company && this.data.company.id), JSON.stringify(outBiz));
      if (this._dirty.personal) localStorage.setItem(this.keys.personal, JSON.stringify(outPer));
      if (this.storage === "memory") this.storage = "localstorage";
      this._dirty.business = false;
      this._dirty.personal = false;
      this.saveFailed = false;
      this.snap();
      return true;
    } catch (e) {
      this.saveFailed = true;
      if (typeof toast === "function" && typeof t === "function") toast(t("store.full"), "err");
      return false;
    }
  },

  _ensurePersonal() {
    if (!this.personal) return;
    ["studyPlans", "lnotes", "resources", "skills"].forEach((k) => { if (!Array.isArray(this.personal[k])) this.personal[k] = []; });
  },

  _ensure() {
    ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes",
      "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "workflows", "wfRuns", "evlog", "risks", "scenarios", "stories", "members", "procedures", "opsRuns", "objectives", "kpis", "initiatives", "audit", "approvals", "intKeys", "esgPeriods", "markets", "marketPeriods"].forEach((k) => { if (!Array.isArray(this.data[k])) this.data[k] = []; });
    if (!this.data.stratPlan || typeof this.data.stratPlan !== "object" || Array.isArray(this.data.stratPlan)) this.data.stratPlan = {};
    if (!this.data.attendance.length && !this.data.leaves.length && (this.data.employees || []).length >= 3 && typeof seedHRRegister === "function") {
      seedHRRegister(this.data.employees, this.data.leaves, this.data.attendance);
    }
    const first = this.data.projects && this.data.projects[0] && this.data.projects[0].id;
    const pt = first ? this.data.tasks.filter((t) => t.projectId === first) : [];
    if (pt.length >= 4 && pt.every((t) => !Array.isArray(t.deps))) {
      const days = [3, 4, 2, 1];
      pt.slice(0, 4).forEach((t, i) => {
        t.days = days[i];
        t.deps = i === 0 ? [] : i === 3 ? [pt[1].id] : [pt[i - 1].id];
      });
    }
  },

  list(coll) { return (this.data[coll] || []).slice(); },
  get(coll, id) { return (this.data[coll] || []).find((x) => x.id === id) || null; },

  allow(action) {
    if (typeof Tenancy === "undefined" || Tenancy.can(action)) return true;
    this.denied = action; if (this.onDeny) this.onDeny(action); return false;
  },
  planLimits() { return (this.data && this.data.plan && this.data.plan.limits) || null; },
  planAllows(kind, count) {
    const lim = this.planLimits();
    if (!lim || lim[kind] == null || Number(count) < Number(lim[kind])) return true;
    this.planDenied = kind;
    if (typeof toast === "function") {
      toast(L("خطتك الحالية بتسمح بـ" + lim[kind] + " " + (kind === "members" ? "عضو" : "شركة") + ". ارفع الخطة من شاشة الاشتراك.",
              "Your plan allows " + lim[kind] + " " + (kind === "members" ? "member(s)" : "company(ies)") + ". Raise the plan from the subscription screen."), "err");
    }
    return false;
  },
  add(coll, rec) {
    if (!this.allow("write")) return null;
    if (coll === "members" && !this.planAllows("members", (this.data.members || []).length)) return null;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    if (!Array.isArray(this.data[coll])) this.data[coll] = [];
    if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
    this.data[coll].unshift(rec); this._ev(coll, rec.id, "created", ""); this.flush(); return rec;
  },
  update(coll, id, patch) {
    if (!this.allow("write")) return false;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    const list = this.data[coll]; const i = list.findIndex((x) => x.id === id);
    if (i > -1) { list[i] = Object.assign({}, list[i], patch); this._ev(coll, id, "updated", Object.keys(patch || {}).slice(0, 4).join(",")); this.flush(); }
    return i > -1;
  },
  remove(coll, id) {
    if (!this.allow("delete")) return false;
    if (typeof nxStarted === "function" && nxStarted() === "demo") nxStart("mine");
    const list = this.data[coll]; const i = list.findIndex((x) => x.id === id);
    if (i > -1) { list.splice(i, 1); this._ev(coll, id, "removed", ""); this.flush(); }
    return i > -1;
  },

  _ev(coll, id, act, f) {
    if (!this.data || !coll || !id) return;
    if (!Array.isArray(this.data.evlog)) this.data.evlog = [];
    this.data.evlog.push({ at: new Date().toISOString(), coll: coll, id: id, act: act, f: f || "" });
    if (this.data.evlog.length > 2000) this.data.evlog = this.data.evlog.slice(-2000);
    this.audit(act, coll, id, f || "");
  },
  audit(act, coll, id, f) {
    if (!this.data || typeof SECX === "undefined") return null;
    const u = (typeof Tenancy !== "undefined" && Tenancy.user) || {};
    this.data.audit = SECX.append(this.data.audit, {
      at: new Date().toISOString(), who: u.nameEn || u.name || "", role: u.role || "",
      act: act || "", coll: coll || "", id: id || "", f: f || ""
    });
    return this.data.audit[this.data.audit.length - 1];
  },
  reset() {
    if (!this.allow("reset")) return false;
    this.data = seedDB(); this._ensure(); if (typeof Tenancy !== "undefined") Tenancy.applyTo(this.data); this.personal = seedPersonal();
    this._ensurePersonal();
    this._dirty = { business: true, personal: true };
    this.persistNow();
    this.emit();
  },

  async unlock(passphrase) {
    if (typeof CRYPTOX === "undefined" || !this._sealedReg) return false;
    const regTxt = await CRYPTOX.open(passphrase, this._sealedReg);
    if (regTxt === null) return false;
    let reg = null;
    try { reg = JSON.parse(regTxt); } catch (e) { return false; }
    if (!Array.isArray(reg) || !reg.length) return false;
    const idb = this.storage === "indexeddb" && this.idb.db;
    const act = (idb ? await this.idbGet("activeCompany") : this.readActive()) || reg[0].id;
    const activeId = reg.some((c) => c.id === act) ? act : reg[0].id;
    const rawBiz = idb ? await this.idbGet("business:" + activeId) : this.readBiz(activeId);
    const rawPer = idb ? await this.idbGet("personal") : this.readLegacy("personal");
    const bizTxt = CRYPTOX.isSealed(rawBiz) ? await CRYPTOX.open(passphrase, rawBiz) : null;
    const perTxt = CRYPTOX.isSealed(rawPer) ? await CRYPTOX.open(passphrase, rawPer) : null;
    if (!bizTxt || !perTxt) return false;
    let biz = null, per = null;
    try { biz = JSON.parse(bizTxt); per = JSON.parse(perTxt); } catch (e) { return false; }
    if (!biz || !biz.customers || !per) return false;
    this.pass = passphrase; this.lockOn = true; this.locked = false; this._sealedReg = null;
    this.companies = reg; this.activeId = activeId;
    this.data = typeof Tenancy !== "undefined" ? Tenancy.applyTo(biz) : biz;
    this.personal = per; this._ensurePersonal(); this._ensure();
    this._dirty = { business: false, personal: false };
    this.syncTenancy();
    return true;
  },
  async setLock(passphrase) {
    if (typeof CRYPTOX === "undefined" || !CRYPTOX.available()) return { ok: false, reason: "unsupported" };
    const chk = CRYPTOX.checkPassphrase(passphrase);
    if (!chk.ok) return chk;
    if (!this.data) return { ok: false, reason: "empty" };
    const prev = { on: this.lockOn, pass: this.pass };
    this.lockOn = true; this.pass = passphrase;
    this._dirty = { business: true, personal: true };
    const ok = (await this.writeReg()) && (await this.persistNow()) && (await this.rewriteAll(passphrase, "seal"));
    if (!ok) {
      this.lockOn = prev.on; this.pass = prev.pass;
      this._dirty = { business: true, personal: true };
      await this.writeReg(); await this.persistNow();
      return { ok: false, reason: "write" };
    }
    this.dropSnapshots();
    this.audit("lock.on", "store", this.activeId || "", "every dataset on the device sealed");
    this.flush();
    return { ok: true, reason: "" };
  },
  async removeLock(passphrase) {
    if (!this.lockOn) return { ok: false, reason: "off" };
    if (String(passphrase || "") !== String(this.pass || "")) return { ok: false, reason: "passphrase" };
    if (!(await this.rewriteAll(passphrase, "open"))) return { ok: false, reason: "write" };
    this.lockOn = false; this.pass = null;
    await this.writeReg();
    this._dirty = { business: true, personal: true };
    const ok = await this.persistNow();
    if (ok) { this.audit("lock.off", "store", this.activeId || "", "the datasets are stored in clear text again"); this.flush(); }
    return { ok: !!ok, reason: ok ? "" : "write" };
  },

  exportJSON() {
    return JSON.stringify({
      app: "nexora", schema: 2, storage: this.storage, exportedAt: new Date().toISOString(),
      business: this._noKeys(this.data), personal: this.personal,
      companies: this.companies, active: this.activeId
    }, null, 2);
  },
  _noKeys(d) { const out = Object.assign({}, d || {}); delete out.intKeys; return out; },
  async exportAllJSON() {
    const businesses = {};
    const idb = this.storage === "indexeddb" && this.idb.db;
    for (const c of this.companies) {
      if (c.id === this.activeId) { businesses[c.id] = this._noKeys(this.data); continue; }
      const d = await this._opened(idb ? await this.idbGet(this.bizKey(c.id)) : this.readBiz(c.id));
      businesses[c.id] = d || this.emptyBiz(c);
    }
    if (!this.companies.length && this.data) businesses[(this.data.company && this.data.company.id) || "cmp_nexora_001"] = this.data;
    return JSON.stringify({
      app: "nexora", schema: 2, storage: this.storage, exportedAt: new Date().toISOString(),
      business: this._noKeys(this.data), personal: this.personal,
      companies: this.companies, active: this.activeId, businesses: businesses
    }, null, 2);
  },
  importJSON(text) {
    if (!this.allow("import")) return { ok: false, reason: "denied" };
    let parsed;
    try { parsed = JSON.parse(text); } catch (e) { return { ok: false, reason: "parse" }; }
    const biz = parsed && parsed.business;
    if (!biz || !Array.isArray(biz.customers) || !Array.isArray(biz.tasks) || !Array.isArray(biz.projects)) {
      return { ok: false, reason: "shape" };
    }
    const need = ["customers", "leads", "projects", "tasks", "invoices", "expenses", "employees", "inventory", "notes", "purchases", "attendance", "leaves", "appointments", "notifications", "automations", "autoLog", "workflows", "wfRuns", "evlog", "risks", "scenarios", "stories", "members", "procedures", "opsRuns", "objectives", "kpis", "initiatives"];
    const filled = {};
    need.forEach((k) => { filled[k] = Array.isArray(biz[k]) ? biz[k] : []; });
    Object.keys(biz).forEach((k) => { if (filled[k] === undefined && Array.isArray(biz[k])) filled[k] = biz[k]; });
    filled.company = biz.company || { name: "NEXORA", nameEn: "NEXORA" };
    filled.version = biz.version || 1;
    filled.createdAt = biz.createdAt || todayISO();
    this.data = filled;
    const p = parsed.personal;
    if (p && Array.isArray(p.tasks) && Array.isArray(p.goals)) {
      this.personal = {
        version: 1,
        settings: p.settings || { budget: 0 },
        tasks: p.tasks, goals: p.goals,
        habits: Array.isArray(p.habits) ? p.habits : [],
        expenses: Array.isArray(p.expenses) ? p.expenses : [],
        studyPlans: Array.isArray(p.studyPlans) ? p.studyPlans : [],
        lnotes: Array.isArray(p.lnotes) ? p.lnotes : [],
        resources: Array.isArray(p.resources) ? p.resources : [],
        skills: Array.isArray(p.skills) ? p.skills : []
      };
      this._ensurePersonal();
      this._dirty.personal = true;
    }
    if (Array.isArray(parsed.companies) && parsed.companies.length) {
      this.companies = parsed.companies.filter((c) => c && c.id).map((c) => ({ id: c.id, name: c.name || "NEXORA", nameEn: c.nameEn || c.name || "NEXORA", createdAt: c.createdAt || todayISO() }));
      this.activeId = parsed.active && this.companies.some((c) => c.id === parsed.active) ? parsed.active : this.companies[0].id;
      const all = parsed.businesses || {};
      if (all[this.activeId] && Array.isArray(all[this.activeId].customers)) { this.data = all[this.activeId]; this._ensure(); }
      Object.keys(all).forEach((k) => { if (k !== this.activeId) this._restoreBiz(k, all[k]); });
    }
    this.registerActive();
    this._dirty.business = true;
    this.persistNow();
    this.emit();
    return { ok: true, counts: need.reduce((a, k) => { a[k] = filled[k].length; return a; }, {}) };
  },

  _restoreBiz(id, biz) {
    if (!biz) return;
    if (this.storage === "indexeddb" && this.idb.db) { this.idbPut(this.bizKey(id), biz); return; }
    try { localStorage.setItem(this.keys.business + ":" + id, JSON.stringify(biz)); } catch (e) {}
  },
  bytes() {
    let n = 0;
    try { n = JSON.stringify(this.data || {}).length + JSON.stringify(this.personal || {}).length; } catch (e) {}
    return n;
  },
  storageLabel() {
    return this.storage === "indexeddb" ? "IndexedDB" : this.storage === "localstorage" ? "localStorage" : "memory";
  },
  on(fn) { this.listeners.push(fn); },
  emit() { this.listeners.forEach((fn) => { try { fn(); } catch (e) {} }); }
};
const DB = Store;

/* ---- domain.js ---- */

function taskStats() {
  const d = DB.data; const today = todayISO();
  const open = d.tasks.filter((x) => x.status !== "done");
  const overdue = open.filter((x) => x.due && x.due < today);
  return { total: d.tasks.length, open: open.length, overdue: overdue.length, done: d.tasks.length - open.length, overdueList: overdue };
}

function projectProgress(p) {
  const ts = DB.data.tasks.filter((x) => x.projectId === p.id);
  if (!ts.length) return { pct: 0, done: 0, total: 0 };
  const done = ts.filter((x) => x.status === "done").length;
  return { pct: Math.round((done / ts.length) * 100), done, total: ts.length };
}

function moneySeries(monthCount) {
  const d = DB.data; const months = lastMonths(monthCount || 6);
  const paid = d.invoices.filter((i) => i.status === "paid");
  const rev = months.map((m) => paid.filter((i) => (i.issue || "").slice(0, 7) === m.key).reduce((a, b) => a + Number(b.amount || 0), 0));
  const exp = months.map((m) => d.expenses.filter((e) => (e.date || "").slice(0, 7) === m.key).reduce((a, b) => a + Number(b.amount || 0), 0));
  return { months, rev, exp };
}

function businessTotals() {
  const d = DB.data;
  const { rev, exp } = moneySeries(6);
  const revenue = rev.reduce((a, b) => a + b, 0);
  const expenses = exp.reduce((a, b) => a + b, 0);
  const openLeads = d.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const pipeline = openLeads.reduce((a, b) => a + Number(b.value || 0), 0);
  const weighted = openLeads.reduce((a, b) => a + Number(b.value || 0) * (Number(b.probability || 0) / 100), 0);
  const receivable = d.invoices.filter((i) => i.status === "sent" || i.status === "overdue").reduce((a, b) => a + Number(b.amount || 0), 0);
  const stockValue = d.inventory.reduce((a, b) => a + Number(b.qty || 0) * Number(b.cost || 0), 0);
  return { revenue, expenses, profit: revenue - expenses, pipeline, weighted, receivable, stockValue, openLeads: openLeads.length };
}

function computeAlerts() {
  const d = DB.data; const today = todayISO(); const out = [];
  const st = taskStats();
  if (st.overdue) out.push({ icon: "clock", title: L(st.overdue + " مهمة متأخرة", st.overdue + " overdue tasks"), sub: L("افتح المهام لمراجعة المتأخرات", "Open Tasks to review them"), href: "#/tasks" });
  const lateInv = d.invoices.filter((i) => i.status !== "paid" && i.due && i.due < today);
  if (lateInv.length) out.push({ icon: "wallet", title: L(lateInv.length + " فاتورة متأخرة السداد", lateInv.length + " overdue invoices"), sub: fmtMoney(lateInv.reduce((a, b) => a + Number(b.amount || 0), 0)), href: "#/finance/invoices" });
  const low = d.inventory.filter((i) => Number(i.qty) <= Number(i.reorder));
  if (low.length) out.push({ icon: "box", title: L(low.length + " صنف تحت حد إعادة الطلب", low.length + " items below reorder point"), sub: low.slice(0, 3).map((i) => pick(i, "name")).join(" · "), href: "#/inventory" });
  const risk = d.projects.filter((p) => p.status === "at_risk");
  if (risk.length) out.push({ icon: "alert", title: L(risk.length + " مشروع معرض للخطر", risk.length + " projects at risk"), sub: risk.map((p) => pick(p, "name")).join(" · "), href: "#/projects" });
  const pendLeave = pendingLeaveCount(d.leaves || []);
  if (pendLeave) out.push({ icon: "briefcase", title: L(pendLeave + " طلب إجازة محتاج موافقة", pendLeave + " leave requests need approval"), sub: L("افتح الإجازات للمراجعة", "Open Leave to review them"), href: "#/hr/leave" });
  return out;
}

function personalStats() {
  const P = DB.personal; const today = todayISO(); const month = today.slice(0, 7);
  const spend = P.expenses.filter((e) => (e.date || "").slice(0, 7) === month).reduce((a, b) => a + Number(b.amount || 0), 0);
  const budget = Number(P.settings.budget || 0);
  const openTasks = P.tasks.filter((x) => !x.done);
  const goalAvg = P.goals.length ? P.goals.reduce((a, g) => a + (g.target ? Math.min(100, (Number(g.current) / Number(g.target)) * 100) : 0), 0) / P.goals.length : 0;
  return { spend, budget, left: budget - spend, openTasks: openTasks.length, todayTasks: openTasks.filter((x) => x.due <= today).length, goalAvg: Math.round(goalAvg) };
}

function notificationList() {
  const stored = Array.isArray(DB.data.notifications) ? DB.data.notifications : (DB.data.notifications = []);
  const alerts = computeAlerts();
  const live = {};
  const out = [];
  alerts.forEach((a) => {
    const key = a.href + "|" + a.title;
    live[key] = true;
    const found = stored.filter((n) => n.key === key)[0];
    if (found) { if (found.resolvedAt) { delete found.resolvedAt; } out.push(found); return; }
    const rec = {
      id: "ntf_" + Date.now().toString(36) + "_" + stored.length,
      key: key, icon: a.icon, title: a.title, sub: a.sub, href: a.href,
      read: false, createdAt: new Date().toISOString()
    };
    if (typeof Tenancy !== "undefined") Tenancy.stamp(rec);
    stored.unshift(rec);
    out.push(rec);
  });
  let changed = false;
  stored.forEach((n) => { if (!live[n.key] && !n.resolvedAt) { n.resolvedAt = new Date().toISOString(); changed = true; } });
  if (alerts.length && out.length !== stored.filter((n) => !n.resolvedAt).length) changed = true;
  if (changed || stored.length) DB.save();
  return out;
}
function unreadNotifications() {
  return (DB.data.notifications || []).filter((n) => !n.read && !n.resolvedAt).length;
}
function markNotificationRead(id) {
  const n = (DB.data.notifications || []).filter((x) => x.id === id)[0];
  if (!n || n.read) return false;
  n.read = true;
  n.readAt = new Date().toISOString();
  DB.save();
  return true;
}

const RISK_BANDS = [
  { k: "critical", min: 20, color: "b-danger" },
  { k: "high", min: 12, color: "b-warn" },
  { k: "medium", min: 6, color: "b-cyan" },
  { k: "low", min: 0, color: "b-muted" }
];
function riskClamp(v) {
  const n = Math.round(Number(v));
  if (!isFinite(n)) return 1;
  return Math.min(5, Math.max(1, n));
}
function riskScore(risk) {
  return riskClamp(risk && risk.likelihood) * riskClamp(risk && risk.impact);
}
function riskBand(score) {
  const s = Number(score) || 0;
  for (let i = 0; i < RISK_BANDS.length; i++) if (s >= RISK_BANDS[i].min) return RISK_BANDS[i].k;
  return "low";
}
function riskExpected(risk) {
  const cost = Number((risk && risk.cost) || 0);
  return Math.round((riskClamp(risk && risk.likelihood) / 5) * cost);
}
function riskLive(risks) {
  return (risks || []).filter(function (r) { return r.status !== "closed"; });
}
function riskMatrix(risks) {
  const live = riskLive(risks);
  const rows = [];
  for (let l = 5; l >= 1; l--) {
    const row = { likelihood: l, cells: [] };
    for (let i = 1; i <= 5; i++) {
      row.cells.push({
        likelihood: l, impact: i, score: l * i, band: riskBand(l * i),
        count: live.filter(function (r) { return riskClamp(r.likelihood) === l && riskClamp(r.impact) === i; }).length
      });
    }
    rows.push(row);
  }
  return rows;
}
function riskStats(risks) {
  const all = risks || [];
  const live = riskLive(all);
  const band = { critical: 0, high: 0, medium: 0, low: 0 };
  let points = 0, expected = 0, cost = 0;
  live.forEach(function (r) {
    const s = riskScore(r);
    band[riskBand(s)]++;
    points += s;
    expected += riskExpected(r);
    cost += Number(r.cost || 0);
  });
  const cats = {};
  live.forEach(function (r) {
    const c = String(r.category || "other");
    if (!cats[c]) cats[c] = { category: c, count: 0, points: 0, expected: 0 };
    cats[c].count++; cats[c].points += riskScore(r); cats[c].expected += riskExpected(r);
  });
  const byCategory = Object.keys(cats).map(function (k) { return cats[k]; }).sort(function (a, b) { return b.expected - a.expected; });
  const top = live.slice().sort(function (a, b) { return riskScore(b) - riskScore(a) || Number(b.cost || 0) - Number(a.cost || 0); }).slice(0, 5);
  return {
    total: all.length, live: live.length, closed: all.length - live.length,
    band: band, points: points, avg: live.length ? points / live.length : 0,
    expected: expected, cost: cost, mitigations: live.filter(function (r) { return String(r.mitigation || "").trim(); }).length,
    byCategory: byCategory, top: top
  };
}

function customer360(id) {
  const d = DB.data; const c = d.customers.filter((x) => x.id === id)[0];
  if (!c) return null;
  const today = todayISO();
  const invoices = d.invoices.filter((i) => i.customer === c.name);
  const projects = d.projects.filter((p) => p.client === c.name);
  const leads = d.leads.filter((l) => l.company && l.company === c.company);
  const sum = (a, f) => a.reduce((s, x) => s + Number(f(x) || 0), 0);
  const projIds = projects.map((p) => p.id);
  const tasks = d.tasks.filter((x) => projIds.indexOf(x.projectId) > -1);
  return {
    customer: c, invoices: invoices, projects: projects, leads: leads, tasks: tasks,
    billed: sum(invoices, (i) => i.amount),
    paid: sum(invoices.filter((i) => i.status === "paid"), (i) => i.amount),
    outstanding: sum(invoices.filter((i) => i.status !== "paid"), (i) => i.amount),
    overdue: sum(invoices.filter((i) => i.status !== "paid" && i.due && i.due < today), (i) => i.amount),
    openTasks: tasks.filter((x) => x.status !== "done").length
  };
}

function scheduleProject(projectId) {
  const all = (DB.data.tasks || []).filter((t) => t.projectId === projectId);
  const byId = {};
  all.forEach((t) => { byId[t.id] = t; });
  const dur = (t) => {
    const d = Number(t.days);
    if (d > 0) return Math.round(d);
    if (t.start && t.due) return Math.max(1, daysBetween(t.start, t.due) + 1);
    return 1;
  };
  const indeg = {}, succ = {};
  all.forEach((t) => { indeg[t.id] = 0; succ[t.id] = []; });
  all.forEach((t) => {
    (t.deps || []).filter((d) => byId[d] && d !== t.id).forEach((d) => { indeg[t.id]++; succ[d].push(t.id); });
  });
  const queue = all.filter((t) => indeg[t.id] === 0).map((t) => t.id);
  const order = [];
  while (queue.length) {
    const id = queue.shift();
    order.push(id);
    succ[id].forEach((n) => { indeg[n]--; if (indeg[n] === 0) queue.push(n); });
  }
  const start = (DB.data.projects.find((p) => p.id === projectId) || {}).start || todayISO();
  if (order.length !== all.length) {
    const stuck = all.filter((t) => order.indexOf(t.id) === -1).map((t) => t.title);
    return { ok: false, reason: "cycle", stuck, start };
  }
  const es = {}, ef = {};
  order.forEach((id) => {
    const deps = (byId[id].deps || []).filter((d) => byId[d]);
    es[id] = deps.length ? Math.max.apply(null, deps.map((d) => ef[d])) : 0;
    ef[id] = es[id] + dur(byId[id]);
  });
  const total = order.reduce((m, id) => Math.max(m, ef[id]), 0);
  const ls = {}, lf = {};
  order.slice().reverse().forEach((id) => {
    lf[id] = succ[id].length ? Math.min.apply(null, succ[id].map((n) => ls[n])) : total;
    ls[id] = lf[id] - dur(byId[id]);
  });
  const rows = order.map((id) => {
    const slack = ls[id] - es[id];
    return {
      id, title: byId[id].title, days: dur(byId[id]), deps: (byId[id].deps || []).length,
      es: es[id], ef: ef[id], slack,
      esDate: addDaysISO(start, es[id]), efDate: addDaysISO(start, ef[id]),
      critical: slack === 0
    };
  });
  return { ok: true, start, rows, total, critical: rows.filter((r) => r.critical).map((r) => r.title) };
}

function addDaysISO(isoDate, days) {
  const d = new Date(isoDate + "T00:00:00");
  d.setDate(d.getDate() + Number(days || 0));
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}

function reorderPlan() {
  return (DB.data.inventory || []).filter((i) => Number(i.qty) <= Number(i.reorder)).map((i) => {
    const shortfall = Math.max(0, Number(i.reorder) - Number(i.qty));
    let qty = shortfall || 1;
    if (i.demand && i.orderCost && i.holdCost && typeof OR !== "undefined" && OR.eoq) {
      const e = OR.eoq({ demand: i.demand, orderCost: i.orderCost, holdCost: i.holdCost, lead: i.lead || 0, dev: i.dev || 0, service: 95 });
      if (e && isFinite(e.q) && e.q > 0) qty = Math.max(shortfall, Math.round(e.q));
    }
    const unitCost = Number(i.cost || 0);
    return { itemId: i.id, name: typeof pick === "function" ? pick(i, "name") : i.name, sku: i.sku || "", qty, unitCost, total: qty * unitCost };
  });
}

function purchaseTotal(po) {
  return (po.lines || []).reduce((a, l) => a + Number(l.qty || 0) * Number(l.unitCost || 0), 0);
}

function createPurchaseFromReorder() {
  const lines = reorderPlan();
  if (!lines.length) return null;
  const po = {
    id: "po-" + Date.now().toString(36),
    date: todayISO(), status: "open",
    supplier: (lines.length === 1 ? "" : ""),
    lines
  };
  Store.add("purchases", po);
  return po;
}

function receivePurchase(poId) {
  const po = (DB.data.purchases || []).find((p) => p.id === poId);
  if (!po) return { ok: false, reason: "missing" };
  if (po.status === "received") return { ok: false, reason: "already" };
  const added = [], skipped = [];
  (po.lines || []).forEach((l) => {
    const it = (DB.data.inventory || []).find((x) => x.id === l.itemId);
    if (!it) { skipped.push(l.itemId); return; }
    it.qty = Number(it.qty || 0) + Number(l.qty || 0);
    added.push({ itemId: it.id, qty: Number(l.qty || 0) });
  });
  po.status = "received";
  po.receivedAt = todayISO();
  Store.flush();
  return { ok: true, added, skipped };
}

const HR_WEEKEND = [5, 6];
const LEAVE_ENTITLEMENT = 21;
function parseISODate(isoDate) {
  const p = String(isoDate || "").split("-");
  if (p.length !== 3) return null;
  const d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  return isNaN(d.getTime()) ? null : d;
}
function isoOfDate(d) {
  const p = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
}
function isWorkday(isoDate) {
  const d = parseISODate(isoDate);
  if (!d) return false;
  return HR_WEEKEND.indexOf(d.getDay()) === -1;
}
function workdaysBetween(fromISO, toISO) {
  const a = parseISODate(fromISO), b = parseISODate(toISO);
  if (!a || !b || b < a) return 0;
  let n = 0;
  const d = new Date(a.getTime());
  while (d <= b) { if (isWorkday(isoOfDate(d))) n++; d.setDate(d.getDate() + 1); }
  return n;
}
function minutesOf(hhmm) {
  const p = String(hhmm || "").split(":");
  if (p.length < 2) return null;
  const h = Number(p[0]), m = Number(p[1]);
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}
function hoursBetween(inTime, outTime) {
  const a = minutesOf(inTime), b = minutesOf(outTime);
  if (a == null || b == null || b <= a) return null;
  return Math.round((b - a) / 6) / 10;
}
function shiftStart(emp) { return (emp && emp.shiftStart) || "09:00"; }
function isLate(rec, emp) {
  const a = minutesOf(rec && rec.in), s = minutesOf(shiftStart(emp));
  return a != null && s != null && a > s;
}
function leaveDays(lv) { return lv ? workdaysBetween(lv.from, lv.to) : 0; }
function leaveDaysInRange(lv, fromISO, toISO) {
  if (!lv || !lv.from || !lv.to) return 0;
  const from = lv.from > fromISO ? lv.from : fromISO;
  const to = lv.to < toISO ? lv.to : toISO;
  return from > to ? 0 : workdaysBetween(from, to);
}
function leaveBalance(emp, leaves, asOfISO) {
  const asOf = asOfISO || todayISO();
  const year = asOf.slice(0, 4);
  const yearStart = year + "-01-01";
  const entitlement = Number((emp && emp.leaveEntitlement) || LEAVE_ENTITLEMENT);
  const start = emp && emp.hired && emp.hired > yearStart ? emp.hired : yearStart;
  const s = parseISODate(start), e = parseISODate(asOf);
  let accrued = 0;
  if (s && e && e >= s) {
    const months = Math.min(12, (e.getFullYear() - s.getFullYear()) * 12 + (e.getMonth() - s.getMonth()) + 1);
    accrued = Math.round((entitlement * months) / 12 * 2) / 2;
  }
  const mine = (leaves || []).filter((l) => l.empId === (emp && emp.id) && (l.from || "").slice(0, 4) === year);
  const sumOf = (status, type) => mine.filter((l) => l.status === status && l.type === type)
    .reduce((a, l) => a + leaveDaysInRange(l, yearStart, year + "-12-31"), 0);
  const used = sumOf("approved", "annual");
  const pending = sumOf("pending", "annual");
  return {
    entitlement: entitlement,
    accrued: accrued,
    used: used,
    pending: pending,
    remaining: Math.max(0, Math.round((accrued - used) * 2) / 2),
    sick: sumOf("approved", "sick"),
    unpaid: sumOf("approved", "unpaid")
  };
}
function attendanceStats(records, employees, leaves, fromISO, toISO) {
  const inRange = (records || []).filter((r) => r.date >= fromISO && r.date <= toISO);
  const firstRec = inRange.reduce((a, r) => (!a || r.date < a ? r.date : a), "");
  const startISO = firstRec && firstRec > fromISO ? firstRec : fromISO;
  const total = firstRec ? workdaysBetween(startISO, toISO) : 0;
  const rows = (employees || []).filter((emp) => emp.status !== "ended").map((emp) => {
    const mine = (records || []).filter((r) => r.empId === emp.id && r.date >= fromISO && r.date <= toISO);
    const present = mine.filter((r) => r.status !== "absent").length;
    const late = mine.filter((r) => r.status === "late" || (r.status !== "absent" && isLate(r, emp))).length;
    const hours = mine.reduce((a, r) => { const h = hoursBetween(r.in, r.out); return a + (h == null ? 0 : h); }, 0);
    const onLeave = (leaves || []).filter((l) => l.empId === emp.id && l.status === "approved")
      .reduce((a, l) => a + leaveDaysInRange(l, fromISO, toISO), 0);
    const expected = Math.max(0, total - onLeave);
    return {
      empId: emp.id, name: typeof pick === "function" ? pick(emp, "name") : emp.name,
      present: present, late: late, onLeave: onLeave, absent: Math.max(0, expected - present),
      hours: Math.round(hours * 10) / 10, expected: expected,
      rate: expected ? Math.round((present / expected) * 100) : 0
    };
  });
  const sum = (k) => rows.reduce((a, r) => a + r[k], 0);
  return {
    days: total, rows: rows, present: sum("present"), late: sum("late"), absent: sum("absent"),
    hours: Math.round(sum("hours") * 10) / 10, expected: sum("expected"),
    rate: sum("expected") ? Math.round((sum("present") / sum("expected")) * 100) : 0,
    noData: !firstRec
  };
}
function attendanceToday(empId, records, dateISO) {
  const date = dateISO || todayISO();
  const rec = (records || []).filter((r) => r.empId === empId && r.date === date)[0] || null;
  const open = !!(rec && rec.in && !rec.out);
  return { record: rec, open: open, canIn: !rec, canOut: open };
}
function pendingLeaveCount(leaves) {
  return (leaves || []).filter((l) => l.status === "pending").length;
}

function clockHHMM() {
  const d = new Date(); const p = (n) => String(n).padStart(2, "0");
  return p(d.getHours()) + ":" + p(d.getMinutes());
}
function checkIn(empId, atHHMM, dateISO) {
  const date = dateISO || todayISO();
  const emp = (DB.data.employees || []).filter((e) => e.id === empId)[0];
  if (!emp) return { ok: false, reason: "no-employee" };
  if (!isWorkday(date)) return { ok: false, reason: "weekend" };
  const existing = (DB.data.attendance || []).filter((r) => r.empId === empId && r.date === date)[0];
  if (existing) return { ok: false, reason: "already" };
  const at = atHHMM || clockHHMM();
  const rec = { id: uid("att"), empId: empId, date: date, in: at, out: "", status: isLate({ in: at }, emp) ? "late" : "present" };
  Store.add("attendance", rec);
  return { ok: true, record: rec };
}
function checkOut(empId, atHHMM, dateISO) {
  const date = dateISO || todayISO();
  const rec = (DB.data.attendance || []).filter((r) => r.empId === empId && r.date === date)[0];
  if (!rec) return { ok: false, reason: "no-record" };
  if (rec.out) return { ok: false, reason: "already" };
  const at = atHHMM || clockHHMM();
  const hours = hoursBetween(rec.in, at);
  if (hours == null) return { ok: false, reason: "bad-time" };
  rec.out = at;
  Store.flush();
  return { ok: true, record: rec, hours: hours };
}
function decideLeave(id, status) {
  const lv = (DB.data.leaves || []).filter((l) => l.id === id)[0];
  if (!lv) return { ok: false, reason: "missing" };
  if (lv.status !== "pending") return { ok: false, reason: "decided" };
  if (status !== "approved" && status !== "rejected") return { ok: false, reason: "bad-status" };
  const emp = (DB.data.employees || []).filter((e) => e.id === lv.empId)[0];
  const days = leaveDays(lv);
  let warn = "";
  if (status === "approved" && emp && lv.type === "annual" && days > leaveBalance(emp, DB.data.leaves, todayISO()).remaining) warn = "over";
  lv.status = status;
  lv.decided = todayISO();
  Store.flush();
  return { ok: true, days: days, warn: warn };
}

function appointmentSpan(a) {
  const s = minutesOf(a && a.start), e = minutesOf(a && a.end);
  if (s == null || e == null || e <= s) return null;
  return { s: s, e: e };
}
function spansClash(x, y) { return x.s < y.e && x.e > y.s; }
function appointmentConflicts(candidate, appointments) {
  const span = appointmentSpan(candidate);
  if (!span) return { ok: false, reason: "bad-time", clashes: [] };
  if (!candidate.date) return { ok: false, reason: "no-date", clashes: [] };
  const clashes = (appointments || []).filter(function (a) {
    if (!a || a.id === candidate.id || a.date !== candidate.date) return false;
    const other = appointmentSpan(a);
    return other ? spansClash(span, other) : false;
  });
  return { ok: true, reason: clashes.length ? "clash" : "", clashes: clashes };
}
function appointmentsOn(dateISO, appointments) {
  return (appointments || []).filter(function (a) { return a.date === dateISO; })
    .sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
}
function appointmentHours(a) {
  const span = appointmentSpan(a);
  return span ? Math.round((span.e - span.s) / 6) / 10 : 0;
}
function appointmentMonthStats(monthKey) {
  const mine = (DB.data.appointments || []).filter(function (a) { return String(a.date || "").slice(0, 7) === monthKey; });
  const byDay = {};
  mine.forEach(function (a) { byDay[a.date] = (byDay[a.date] || 0) + 1; });
  let busiest = "", most = 0;
  Object.keys(byDay).forEach(function (d) { if (byDay[d] > most) { most = byDay[d]; busiest = d; } });
  return {
    count: mine.length,
    hours: Math.round(mine.reduce(function (a, x) { return a + appointmentHours(x); }, 0) * 10) / 10,
    busiest: busiest,
    busiestCount: most
  };
}
function removeAppointment(id) {
  const a = (DB.data.appointments || []).filter(function (x) { return x.id === id; })[0];
  if (!a) return { ok: false, reason: "missing" };
  Store.remove("appointments", id);
  return { ok: true };
}

/* ---- insights.js ---- */
const Stats = {
  mean(a) { return a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0; },
  std(a) { const m = Stats.mean(a); return a.length ? Math.sqrt(a.reduce((s, x) => s + (x - m) * (x - m), 0) / a.length) : 0; },
  slope(a) {
    const n = a.length; if (n < 2) return { slope: 0, rel: 0 };
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sx += i; sy += a[i]; sxx += i * i; sxy += i * a[i]; }
    const den = n * sxx - sx * sx; const b = den ? (n * sxy - sx * sy) / den : 0; const m = sy / n;
    return { slope: b, rel: m ? b / m : 0 };
  },
  z(a) { const m = Stats.mean(a); const s = Stats.std(a); return a.map((x) => (s ? (x - m) / s : 0)); },
  sum(a, f) { return a.reduce((s, x) => s + Number(f ? f(x) : x) || 0, 0); }
};

const INSIGHT_ORDER = { high: 0, med: 1, low: 2, info: 3 };

function computeInsights() {
  const d = DB.data; const today = todayISO(); const out = [];
  const add = (id, severity, ar, en, evidence, href) => out.push({ id, severity, ar, en, evidence, href: href || "" });
  const pct = (x) => Math.round(x * 100);
  const money = (v) => fmtMoney(v, true);
  const ms = moneySeries(6);
  const monthNames = ms.months.map((m) => m.label);

  if (Stats.sum(ms.rev) > 0) {
    const tr = Stats.slope(ms.rev); const dir = tr.rel > 0.03 ? "up" : tr.rel < -0.03 ? "down" : "flat";
    add("rev_trend", dir === "down" ? "med" : "info",
      dir === "up" ? "الإيرادات المحصّلة بتزيد بمتوسط " + pct(Math.abs(tr.rel)) + "% شهريًا خلال آخر 6 شهور."
        : dir === "down" ? "الإيرادات المحصّلة بتقل بمتوسط " + pct(Math.abs(tr.rel)) + "% شهريًا خلال آخر 6 شهور."
          : "الإيرادات المحصّلة مستقرة تقريبًا خلال آخر 6 شهور.",
      dir === "up" ? "Collected revenue is growing about " + pct(Math.abs(tr.rel)) + "% per month over the last 6 months."
        : dir === "down" ? "Collected revenue is falling about " + pct(Math.abs(tr.rel)) + "% per month over the last 6 months."
          : "Collected revenue is roughly flat over the last 6 months.",
      { slopePerMonth: tr.slope, relative: tr.rel, series: ms.rev }, "#/finance");
  }

  const rev6 = Stats.sum(ms.rev); const exp6 = Stats.sum(ms.exp);
  if (rev6 > 0) {
    const margin = (rev6 - exp6) / rev6;
    add("margin", margin < 0 ? "high" : margin < 0.1 ? "med" : "info",
      "هامش الربح خلال 6 شهور " + pct(margin) + "% (إيرادات " + money(rev6) + " ومصروفات " + money(exp6) + ").",
      "Profit margin over 6 months is " + pct(margin) + "% (revenue " + money(rev6) + ", expenses " + money(exp6) + ").",
      { revenue: rev6, expenses: exp6, margin }, "#/finance");
  }

  if (ms.exp.length >= 4 && Stats.std(ms.exp) > 0) {
    const zs = Stats.z(ms.exp); let k = 0; zs.forEach((z, i) => { if (z > zs[k]) k = i; });
    if (zs[k] >= 1.5) {
      add("exp_anomaly", "med",
        "مصروفات شهر " + monthNames[k] + " (" + money(ms.exp[k]) + ") " + "أعلى" + " من المعتاد بشكل ملحوظ (انحراف " + zs[k].toFixed(1) + " عن المتوسط).",
        "Expenses in " + monthNames[k] + " (" + money(ms.exp[k]) + ") are unusually " + "high" + " (z = " + zs[k].toFixed(1) + ").",
        { month: ms.months[k].key, value: ms.exp[k], z: zs[k], mean: Stats.mean(ms.exp) }, "#/finance/expenses");
    }
  }

  const byCat = {}; d.expenses.forEach((e) => { byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount || 0); });
  const cats = Object.keys(byCat).sort((a, b) => byCat[b] - byCat[a]); const totalExp = Stats.sum(cats, (c) => byCat[c]);
  if (cats.length && totalExp > 0 && byCat[cats[0]] / totalExp >= 0.4) {
    const sh = byCat[cats[0]] / totalExp;
    const cn = (typeof EXP_CATS !== "undefined" && EXP_CATS[cats[0]]) || { ar: cats[0], en: cats[0] };
    add("exp_concentration", "low",
      "بند \"" + cn.ar + "\" بيمثل " + pct(sh) + "% من إجمالي المصروفات.",
      "The \"" + cn.en + "\" category is " + pct(sh) + "% of all expenses.", { category: cats[0], share: sh }, "#/finance/expenses");
  }

  const open = d.invoices.filter((i) => i.status !== "paid");
  const late = open.filter((i) => i.due && i.due < today);
  if (open.length) {
    const openSum = Stats.sum(open, (i) => i.amount); const lateSum = Stats.sum(late, (i) => i.amount);
    const days = (i) => Math.round((new Date(today) - new Date(i.due)) / 86400000);
    const oldest = late.reduce((m, i) => Math.max(m, days(i)), 0);
    if (late.length) add("aging", lateSum / openSum > 0.4 ? "high" : "med",
      late.length + " فاتورة متأخرة بإجمالي " + money(lateSum) + " (" + pct(lateSum / openSum) + "% من المستحق)، وأقدمها متأخرة " + oldest + " يوم.",
      late.length + " invoices are overdue, " + money(lateSum) + " in total (" + pct(lateSum / openSum) + "% of what is owed). The oldest is " + oldest + " days late.",
      { overdueCount: late.length, overdue: lateSum, outstanding: openSum, oldestDays: oldest }, "#/finance/invoices");
  }

  const billed = {}; d.invoices.forEach((i) => { billed[i.customer] = (billed[i.customer] || 0) + Number(i.amount || 0); });
  const names = Object.keys(billed).sort((a, b) => billed[b] - billed[a]); const totalB = Stats.sum(names, (n) => billed[n]);
  if (names.length > 1 && totalB > 0 && billed[names[0]] / totalB >= 0.25) {
    const sh = billed[names[0]] / totalB;
    add("cust_concentration", sh >= 0.4 ? "med" : "low",
      "عميل واحد (" + names[0] + ") بيمثل " + pct(sh) + "% من إجمالي الفواتير. الاعتماد على عميل واحد بيرفع المخاطر.",
      "One customer (" + dn(names[0]) + ") accounts for " + pct(sh) + "% of all invoiced amounts. Depending on one customer raises risk.",
      { customer: names[0], share: sh, amount: billed[names[0]] }, "#/crm/customers");
  }

  d.projects.filter((p) => p.status !== "done" && Number(p.budget) > 0).forEach((p) => {
    const burn = Number(p.spent || 0) / Number(p.budget); const prog = projectProgress(p).pct / 100;
    if (burn - prog > 0.25 && burn > 0.4) add("burn_" + p.id, burn > 0.9 ? "high" : "med",
      "مشروع \"" + pick(p, "name") + "\" صرف " + pct(burn) + "% من ميزانيته لكن المهام المكتملة " + pct(prog) + "% فقط.",
      "Project \"" + pick(p, "name") + "\" has spent " + pct(burn) + "% of its budget but only " + pct(prog) + "% of its tasks are done.",
      { project: p.id, burn, progress: prog }, "#/projects/" + p.id);
  });

  d.inventory.forEach((i) => {
    const daily = Number(i.demand || 0) / 365; if (!daily) return;
    const cover = Number(i.qty) / daily; const lead = Number(i.lead || 0);
    if (lead && cover < lead) add("cover_" + i.id, "high",
      "مخزون \"" + pick(i, "name") + "\" يكفي " + Math.round(cover) + " يوم بس، وزمن التوريد " + lead + " يوم. فيه خطر نفاد قبل وصول الطلب.",
      "Stock of \"" + pick(i, "name") + "\" covers only " + Math.round(cover) + " days against a " + lead + "-day lead time. It can run out before a new order arrives.",
      { item: i.id, coverDays: cover, leadDays: lead }, "#/inventory");
  });

  if (typeof OR !== "undefined" && ms.rev.length >= 4 && Stats.sum(ms.rev) > 0) {
    const f = OR.forecast(ms.rev.slice(), 3);
    if (f && f.status === "ok") {
      const next = f.forecast[0];
      add("forecast", "info",
        "التوقع للشهر الجاي: إيراد محصّل حوالي " + money(Math.max(0, next)) + " (خطأ متوسط في النموذج على البيانات السابقة " + Math.round(f.mape) + "%).",
        "Next month forecast: collected revenue of about " + money(Math.max(0, next)) + " (the model's average error on past data is " + Math.round(f.mape) + "%).",
        { next: next, all: f.forecast, mape: f.mape }, "#/or");
    }
  }

  out.sort((a, b) => INSIGHT_ORDER[a.severity] - INSIGHT_ORDER[b.severity]);
  return out;
}

function normQ(s) {
  return String(s || "").toLowerCase().replace(/[\u064B-\u0652\u0640]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي").replace(/[؟?!.,،]/g, " ").replace(/\s+/g, " ").trim();
}
const QUERY_INTENTS = [
  { id: "overdue_invoices", kw: ["فواتير متاخره", "فاتوره متاخره", "متاخرات", "overdue invoice", "late invoice", "unpaid"], href: "#/finance/invoices" },
  { id: "revenue", kw: ["ايراد", "مبيعات", "دخل", "revenue", "sales", "income"], href: "#/finance" },
  { id: "expenses", kw: ["مصروف", "مصاريف", "تكاليف", "expense", "spending", "cost"], href: "#/finance/expenses" },
  { id: "profit", kw: ["ربح", "صافي", "هامش", "profit", "margin", "net"], href: "#/finance" },
  { id: "top_customers", kw: ["افضل عملاء", "اكبر عملاء", "اهم عملاء", "top customer", "best customer", "biggest customer"], href: "#/crm/customers" },
  { id: "low_stock", kw: ["مخزون", "نفاد", "اعاده الطلب", "stock", "inventory", "reorder"], href: "#/inventory" },
  { id: "risky_projects", kw: ["مشروع", "مشاريع", "مشروعات", "project"], href: "#/projects" },
  { id: "overdue_tasks", kw: ["مهام متاخره", "مهمه متاخره", "مهام", "task"], href: "#/tasks" },
  { id: "pipeline", kw: ["فرص", "ليدز", "خط المبيعات", "pipeline", "lead", "deal"], href: "#/crm/leads" },
  { id: "payroll", kw: ["رواتب", "موظف", "payroll", "salary", "employee", "headcount"], href: "#/hr" },
  { id: "forecast", kw: ["توقع", "الشهر الجاي", "الشهر القادم", "forecast", "predict", "next month"], href: "#/or" }
];
function answerQuery(text) {
  if (typeof AIX !== "undefined" && AIX.extra) { const x = AIX.extra(text, typeof DB !== "undefined" ? DB.data : null); if (x) return x; }
  const q = normQ(text); if (!q) return null;
  let best = null, bestScore = 0;
  QUERY_INTENTS.forEach((it) => {
    let sc = 0; it.kw.forEach((k) => { const words = normQ(k).split(" "); if (words.every((w) => q.indexOf(w) > -1)) sc += k.length; });
    if (sc > bestScore) { bestScore = sc; best = it; }
  });
  if (!best) return { intent: "unknown", title: L("مفهمتش السؤال", "I could not map that question"), rows: [], href: "" };
  const d = DB.data; const today = todayISO(); const rows = []; let title = ""; const money = (v) => fmtMoney(v);
  const ms = moneySeries(6);
  switch (best.id) {
    case "overdue_invoices": {
      const late = d.invoices.filter((i) => i.status !== "paid" && i.due && i.due < today);
      title = L("الفواتير المتأخرة", "Overdue invoices");
      rows.push([L("العدد", "Count"), String(late.length)], [L("الإجمالي", "Total"), money(Stats.sum(late, (i) => i.amount))]);
      late.slice(0, 5).forEach((i) => rows.push([i.number + " · " + i.customer, money(i.amount)])); break; }
    case "revenue":
      title = L("الإيرادات المحصّلة (آخر 6 شهور)", "Collected revenue (last 6 months)");
      rows.push([L("الإجمالي", "Total"), money(Stats.sum(ms.rev))]);
      ms.months.forEach((m, i) => rows.push([m.label, money(ms.rev[i])])); break;
    case "expenses":
      title = L("المصروفات (آخر 6 شهور)", "Expenses (last 6 months)");
      rows.push([L("الإجمالي", "Total"), money(Stats.sum(ms.exp))]);
      ms.months.forEach((m, i) => rows.push([m.label, money(ms.exp[i])])); break;
    case "profit": {
      const r = Stats.sum(ms.rev), e = Stats.sum(ms.exp);
      title = L("الربح (آخر 6 شهور)", "Profit (last 6 months)");
      rows.push([L("الإيرادات", "Revenue"), money(r)], [L("المصروفات", "Expenses"), money(e)], [L("الصافي", "Net"), money(r - e)], [L("الهامش", "Margin"), r ? Math.round(((r - e) / r) * 100) + "%" : "—"]); break; }
    case "top_customers": {
      const b = {}; d.invoices.forEach((i) => { b[i.customer] = (b[i.customer] || 0) + Number(i.amount || 0); });
      title = L("أكبر العملاء حسب الفواتير", "Top customers by invoiced amount");
      Object.keys(b).sort((x, y) => b[y] - b[x]).slice(0, 5).forEach((n) => rows.push([n, money(b[n])])); break; }
    case "low_stock": {
      const low = d.inventory.filter((i) => Number(i.qty) <= Number(i.reorder));
      title = L("أصناف عند أو تحت حد إعادة الطلب", "Items at or below reorder point");
      rows.push([L("العدد", "Count"), String(low.length)]);
      low.forEach((i) => rows.push([pick(i, "name"), i.qty + " / " + i.reorder])); break; }
    case "risky_projects": {
      const r = d.projects.filter((p) => p.status === "at_risk");
      title = L("المشروعات المعرضة للخطر", "Projects at risk");
      rows.push([L("العدد", "Count"), String(r.length) + " / " + d.projects.length]);
      r.forEach((p) => rows.push([pick(p, "name"), projectProgress(p).pct + "%"])); break; }
    case "overdue_tasks": {
      const st = taskStats(); title = L("المهام", "Tasks");
      rows.push([L("مفتوحة", "Open"), String(st.open)], [L("متأخرة", "Overdue"), String(st.overdue)]);
      st.overdueList.slice(0, 5).forEach((x) => rows.push([x.title, fmtDate(x.due)])); break; }
    case "pipeline": {
      const bt = businessTotals(); title = L("خط المبيعات", "Sales pipeline");
      rows.push([L("فرص مفتوحة", "Open leads"), String(bt.openLeads)], [L("القيمة الكلية", "Total value"), money(bt.pipeline)], [L("القيمة المرجّحة بالاحتمال", "Probability-weighted"), money(bt.weighted)]); break; }
    case "payroll": {
      const act = d.employees.filter((e) => e.status === "active"); title = L("الموارد البشرية", "People");
      rows.push([L("موظفين نشطين", "Active employees"), String(act.length)], [L("الرواتب الشهرية", "Monthly payroll"), money(Stats.sum(act, (e) => e.salary))]); break; }
    case "forecast": {
      const f = typeof OR !== "undefined" ? OR.forecast(ms.rev.slice(), 3) : null;
      title = L("توقع الإيرادات", "Revenue forecast");
      if (f && f.status === "ok") { f.forecast.forEach((v, i) => rows.push([L("بعد " + (i + 1) + " شهر", "In " + (i + 1) + " month(s)"), money(Math.max(0, v))])); rows.push([L("متوسط الخطأ على الماضي", "Average past error"), Math.round(f.mape) + "%"]); }
      else rows.push([L("البيانات قليلة", "Not enough data"), "—"]); break; }
  }
  return { intent: best.id, title: title, rows: rows, href: best.href };
}

/* ---- api.js ---- */
const API = {
  mode: "local",              // becomes "server" when a backend exists
  capabilities: {
    ai: false,                // no live model in a static build
    integrations: false,      // no OAuth / webhooks without a server
    multiUser: false,         // single-browser storage only
    sharedDatabase: false,
    webhookSend: true,        // a page can POST to an endpoint the user configures
    webhookReceive: false     // an outside system cannot call into a static page
  },
  search(query) {
    return typeof searchAll === "function" ? searchAll(query) : [];
  },
  aiChat() {
    return Promise.reject(new Error("AI_NOT_AVAILABLE_IN_STATIC_BUILD"));
  },
  listIntegrations() {
    return [];
  },
  automationHook() {
    return Promise.reject(new Error("SCHEDULED_RUNS_NEED_A_SERVER"));
  },
  deliverWebhook(ep, body, sig) {
    if (typeof fetch !== "function") return Promise.reject(new Error("NO_FETCH_IN_THIS_BROWSER"));
    return fetch(ep.url, { method: "POST", headers: { "content-type": "application/json", "x-nexora-signature": "sha256=" + sig }, body: body })
      .then((r) => ({ ok: r.ok, status: r.status, error: r.ok ? "" : "HTTP " + r.status }))
      .catch((e) => { throw new Error("NETWORK_OR_CORS: " + String((e && e.message) || e)); });
  }
};

/* ---- core.js ---- */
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
document.addEventListener("keydown", (e) => {
  const t = (e.target && e.target.tagName || "").toLowerCase();
  const typing = t === "input" || t === "textarea" || t === "select" || (e.target && e.target.isContentEditable);
  const g = document.getElementById("gsearch");
  if (!g) return;
  if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); g.focus(); if (g.select) g.select(); return; }
  if (e.key === "/" && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); g.focus(); return; }
  if (e.key === "Escape" && document.activeElement === g) { g.blur(); if (g.value) { g.value = ""; renderSearch(""); } }
});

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

/* ---- charts.js ---- */
const PALETTE = ["#7545E8", "#00C9E8", "#25C08A", "#E8A93A", "#F0616D", "#4C8DF6", "#9F8BFF"];

function svgEl(w, h, inner, extra) {
  return '<svg viewBox="0 0 ' + w + " " + h + '" width="100%" height="' + h + '" preserveAspectRatio="none" ' +
    (extra || "") + ' role="img">' + inner + "</svg>";
}

function lineChart(series, labels, opts) {
  const o = Object.assign({ w: 560, h: 190, pad: 26, money: true, grid: true }, opts || {});
  const all = series.flatMap((s) => s.points);
  if (!all.length) return '<div class="chart-empty">' + esc(t("common.no_data")) + "</div>";
  const max = Math.max.apply(null, all.concat([1]));
  const min = Math.min.apply(null, all.concat([0]));
  const span = (max - min) || 1;
  const iw = o.w - o.pad * 2, ih = o.h - o.pad * 2;
  const x = (i) => o.pad + (labels.length <= 1 ? iw / 2 : (i / (labels.length - 1)) * iw);
  const y = (v) => o.pad + ih - ((v - min) / span) * ih;
  let g = "";
  if (o.grid) {
    for (let i = 0; i <= 3; i++) {
      const gy = o.pad + (ih / 3) * i;
      g += '<line x1="' + o.pad + '" y1="' + gy + '" x2="' + (o.w - o.pad) + '" y2="' + gy + '" stroke="currentColor" stroke-opacity=".09" stroke-width="1"/>';
    }
  }
  let paths = "";
  series.forEach((s, si) => {
    const color = s.color || PALETTE[si % PALETTE.length];
    const pts = s.points.map((v, i) => [x(i), y(v)]);
    const line = pts.map((p, i) => (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    const area = line + " L" + pts[pts.length - 1][0].toFixed(1) + " " + (o.pad + ih) + " L" + pts[0][0].toFixed(1) + " " + (o.pad + ih) + " Z";
    paths += '<defs><linearGradient id="lg' + si + '" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0%" stop-color="' + color + '" stop-opacity=".34"/><stop offset="100%" stop-color="' + color + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + area + '" fill="url(#lg' + si + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="' + color + '" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>';
    pts.forEach((p) => { paths += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.8" fill="' + color + '"/>'; });
  });
  let ticks = "";
  labels.forEach((l, i) => {
    ticks += '<text x="' + x(i).toFixed(1) + '" y="' + (o.h - 6) + '" text-anchor="middle" font-size="10.5" fill="currentColor" opacity=".55">' + esc(l) + "</text>";
  });
  const maxLabel = '<text x="' + (o.pad - 6) + '" y="' + (o.pad + 4) + '" text-anchor="end" font-size="10" fill="currentColor" opacity=".45">' + esc(o.money ? fmtMoney(max, true) : fmtNum(max)) + "</text>";
  return svgEl(o.w, o.h, g + paths + ticks + maxLabel, 'style="color:var(--muted)"');
}

function barChart(labels, series, opts) {
  const o = Object.assign({ h: 190, money: true }, opts || {});
  const w = 560, pad = 26;
  const all = series.flatMap((s) => s.points);
  if (!all.length) return '<div class="chart-empty">' + esc(t("common.no_data")) + "</div>";
  const max = Math.max.apply(null, all.concat([1]));
  const iw = w - pad * 2, ih = o.h - pad * 2 - 10;
  const group = iw / Math.max(labels.length, 1);
  const bw = Math.min(26, (group * 0.62) / series.length);
  let out = "";
  for (let i = 0; i <= 3; i++) {
    const gy = pad + (ih / 3) * i;
    out += '<line x1="' + pad + '" y1="' + gy + '" x2="' + (w - pad) + '" y2="' + gy + '" stroke="currentColor" stroke-opacity=".09"/>';
  }
  labels.forEach((l, i) => {
    const cx = pad + group * i + group / 2;
    series.forEach((s, si) => {
      const v = s.points[i] || 0;
      const bh = (v / max) * ih;
      const bx = cx - (series.length * bw) / 2 + si * bw;
      out += '<rect x="' + bx.toFixed(1) + '" y="' + (pad + ih - bh).toFixed(1) + '" width="' + (bw - 3).toFixed(1) + '" height="' + Math.max(bh, 1).toFixed(1) +
        '" rx="4" fill="' + (s.color || PALETTE[si % PALETTE.length]) + '" opacity="' + (si === 0 ? ".95" : ".62") + '"/>';
    });
    out += '<text x="' + cx.toFixed(1) + '" y="' + (o.h - 6) + '" text-anchor="middle" font-size="10.5" fill="currentColor" opacity=".55">' + esc(l) + "</text>";
  });
  return svgEl(w, o.h, out, 'style="color:var(--muted)"');
}

function donutChart(data, opts) {
  const o = Object.assign({ size: 168, thickness: 18, center: "" }, opts || {});
  const total = data.reduce((a, b) => a + b.value, 0);
  const r = (o.size - o.thickness) / 2, c = o.size / 2, circ = 2 * Math.PI * r;
  if (!total) return '<div class="chart-empty">' + esc(t("common.no_data")) + "</div>";
  let off = 0, out = '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="currentColor" stroke-opacity=".08" stroke-width="' + o.thickness + '"/>';
  data.forEach((d, i) => {
    const frac = d.value / total;
    const dash = frac * circ;
    out += '<circle cx="' + c + '" cy="' + c + '" r="' + r + '" fill="none" stroke="' + (d.color || PALETTE[i % PALETTE.length]) + '" stroke-width="' + o.thickness +
      '" stroke-dasharray="' + dash.toFixed(2) + " " + (circ - dash).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) +
      '" transform="rotate(-90 ' + c + " " + c + ')" stroke-linecap="butt"/>';
    off += dash;
  });
  out += '<text x="' + c + '" y="' + (c - 2) + '" text-anchor="middle" font-size="19" font-weight="700" fill="currentColor" style="color:var(--text)">' + esc(o.center || fmtNum(total)) + "</text>";
  out += '<text x="' + c + '" y="' + (c + 15) + '" text-anchor="middle" font-size="10" fill="currentColor" opacity=".55">' + esc(o.sub || "") + "</text>";
  return '<svg viewBox="0 0 ' + o.size + " " + o.size + '" width="' + o.size + '" height="' + o.size + '" style="color:var(--muted)">' + out + "</svg>";
}

function sparkline(points, color) {
  if (!points || !points.length) return "";
  const w = 120, h = 34;
  const max = Math.max.apply(null, points), min = Math.min.apply(null, points);
  const span = (max - min) || 1;
  const d = points.map((v, i) => (i ? "L" : "M") + ((i / (points.length - 1)) * w).toFixed(1) + " " + (h - ((v - min) / span) * (h - 6) - 3).toFixed(1)).join(" ");
  return '<svg class="spark" viewBox="0 0 ' + w + " " + h + '" width="100%" height="' + h + '" preserveAspectRatio="none">' +
    '<path d="' + d + '" fill="none" stroke="' + (color || "#7545E8") + '" stroke-width="1.8" stroke-linecap="round"/></svg>';
}

function legend(items) {
  return '<div class="legend">' + items.map((it, i) => '<span><i style="background:' + (it.color || PALETTE[i % PALETTE.length]) + '"></i>' + esc(it.label) + "</span>").join("") + "</div>";
}

function hbarList(rows) {
  const max = Math.max.apply(null, rows.map((r) => r.value).concat([1]));
  return '<div class="stack" style="gap:11px">' + rows.map((r) => (
    '<div><div class="row-between" style="font-size:12.5px;margin-bottom:5px"><span>' + esc(r.label) + '</span><span class="num muted">' + esc(r.display || fmtNum(r.value)) + "</span></div>" +
    '<div class="prog"><span style="width:' + Math.max(2, (r.value / max) * 100).toFixed(1) + "%;background:" + (r.color || "linear-gradient(90deg,var(--violet),var(--cyan))") + '"></span></div></div>'
  )).join("") + "</div>";
}

/* ---- or.js ---- */
const OR = (function () {
  const EPS = 1e-9;

  function simplex(cIn, AIn, bIn, signsIn) {
    const n = cIn.length, m = AIn.length;
    const A = AIn.map((r) => r.slice());
    const b = bIn.slice();
    const signs = signsIn.slice();
    for (let i = 0; i < m; i++) {
      if (b[i] < 0) { for (let j = 0; j < n; j++) A[i][j] = -A[i][j]; b[i] = -b[i]; signs[i] = signs[i] === "<=" ? ">=" : signs[i] === ">=" ? "<=" : "="; }
    }
    let cols = n; const slackCol = [], artCol = [];
    for (let i = 0; i < m; i++) {
      if (signs[i] === "<=") { slackCol[i] = cols++; }
      else if (signs[i] === ">=") { slackCol[i] = cols++; }
      else { slackCol[i] = -1; }
    }
    for (let i = 0; i < m; i++) { if (signs[i] === ">=" || signs[i] === "=") { artCol[i] = cols++; } else { artCol[i] = -1; } }
    const total = cols;
    const T = [];
    const basis = [];
    for (let i = 0; i < m; i++) {
      const row = new Array(total + 1).fill(0);
      for (let j = 0; j < n; j++) row[j] = A[i][j];
      if (signs[i] === "<=") row[slackCol[i]] = 1;
      if (signs[i] === ">=") row[slackCol[i]] = -1;
      if (artCol[i] > -1) { row[artCol[i]] = 1; basis[i] = artCol[i]; }
      else basis[i] = slackCol[i];
      row[total] = b[i];
      T.push(row);
    }
    const isArt = (j) => artCol.indexOf(j) > -1;

    function pivot(pr, pc) {
      const pv = T[pr][pc];
      for (let j = 0; j <= total; j++) T[pr][j] /= pv;
      for (let i = 0; i < m; i++) {
        if (i === pr) continue;
        const f = T[i][pc];
        if (Math.abs(f) > 1e-14) for (let j = 0; j <= total; j++) T[i][j] -= f * T[pr][j];
      }
      basis[pr] = pc;
    }
    function reduced(cost) {
      const d = new Array(total).fill(0);
      for (let j = 0; j < total; j++) {
        let z = 0;
        for (let i = 0; i < m; i++) z += cost[basis[i]] * T[i][j];
        d[j] = cost[j] - z;
      }
      return d;
    }
    function run(cost) {
      for (let iter = 0; iter < 500; iter++) {
        const d = reduced(cost);
        let enter = -1;
        for (let j = 0; j < total; j++) { if (d[j] > 1e-8) { enter = j; break; } } // Bland
        if (enter === -1) return "optimal";
        let leave = -1, best = Infinity;
        for (let i = 0; i < m; i++) {
          if (T[i][enter] > 1e-9) {
            const ratio = T[i][total] / T[i][enter];
            if (ratio < best - 1e-12 || (Math.abs(ratio - best) <= 1e-12 && basis[i] < basis[leave])) { best = ratio; leave = i; }
          }
        }
        if (leave === -1) return "unbounded";
        pivot(leave, enter);
      }
      return "iterlimit";
    }

    const c1 = new Array(total).fill(0);
    for (let j = 0; j < total; j++) if (isArt(j)) c1[j] = -1;
    const st1 = run(c1);
    let infeasible = false;
    if (st1 === "unbounded") infeasible = true;
    else {
      let val = 0;
      for (let i = 0; i < m; i++) val += c1[basis[i]] * T[i][total];
      if (val < -1e-7) infeasible = true;
    }
    if (infeasible) return { status: "infeasible" };
    for (let i = 0; i < m; i++) {
      if (isArt(basis[i])) {
        let pc = -1;
        for (let j = 0; j < total; j++) if (!isArt(j) && Math.abs(T[i][j]) > 1e-9) { pc = j; break; }
        if (pc > -1) pivot(i, pc);
      }
    }
    const c2 = new Array(total).fill(0);
    for (let j = 0; j < n; j++) c2[j] = cIn[j];
    for (let j = 0; j < total; j++) if (isArt(j)) c2[j] = -1e7; // keep them out
    const st2 = run(c2);
    if (st2 === "unbounded") return { status: "unbounded" };
    const x = new Array(n).fill(0);
    for (let i = 0; i < m; i++) if (basis[i] < n) x[basis[i]] = Math.max(0, T[i][total]);
    let z = 0; for (let j = 0; j < n; j++) z += cIn[j] * x[j];
    return { status: "optimal", x, z, basis: basis.slice() };
  }

  function hungarian(costIn) {
    let a = costIn.map((r) => r.slice());
    let transposed = false;
    if (a.length > a[0].length) { a = a[0].map((_, j) => a.map((r) => r[j])); transposed = true; }
    const n = a.length, m = a[0].length;
    const INF = 1e12;
    const u = new Array(n + 1).fill(0), v = new Array(m + 1).fill(0), p = new Array(m + 1).fill(0), way = new Array(m + 1).fill(0);
    for (let i = 1; i <= n; i++) {
      p[0] = i; let j0 = 0;
      const minv = new Array(m + 1).fill(INF), used = new Array(m + 1).fill(false);
      do {
        used[j0] = true;
        const i0 = p[j0]; let delta = INF, j1 = 0;
        for (let j = 1; j <= m; j++) if (!used[j]) {
          const cur = a[i0 - 1][j - 1] - u[i0] - v[j];
          if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
          if (minv[j] < delta) { delta = minv[j]; j1 = j; }
        }
        for (let j = 0; j <= m; j++) { if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else { minv[j] -= delta; } }
        j0 = j1;
      } while (p[j0] !== 0);
      do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
    }
    const res = new Array(n).fill(-1);
    for (let j = 1; j <= m; j++) if (p[j]) res[p[j] - 1] = j - 1;
    if (transposed) {
      const out = new Array(m).fill(-1);
      res.forEach((j, i) => { if (j > -1) out[j] = i; });
      return { assign: out, transposed: true };
    }
    return { assign: res, transposed: false };
  }

  function transport(supply, demand, cost) {
    const S = supply.reduce((a, b) => a + b, 0), D = demand.reduce((a, b) => a + b, 0);
    if (S + 1e-9 < D) return { status: "infeasible", supply: S, demand: D };
    const I = supply.length, J = demand.length;
    const c = [];
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) c.push(-cost[i][j]); // minimize => negate
    const A = [], b = [], signs = [];
    for (let i = 0; i < I; i++) { // supply
      const row = [];
      for (let a = 0; a < I; a++) for (let j = 0; j < J; j++) row.push(a === i ? 1 : 0);
      A.push(row); b.push(supply[i]); signs.push("<=");
    }
    for (let j = 0; j < J; j++) { // demand
      const row = [];
      for (let i = 0; i < I; i++) for (let bcol = 0; bcol < J; bcol++) row.push(bcol === j ? 1 : 0);
      A.push(row); b.push(demand[j]); signs.push(">=");
    }
    const r = simplex(c, A, b, signs);
    if (r.status !== "optimal") return { status: r.status, supply: S, demand: D };
    const alloc = [];
    let k = 0;
    for (let i = 0; i < I; i++) { const row = []; for (let j = 0; j < J; j++) row.push(Math.max(0, r.x[k++])); alloc.push(row); }
    return { status: "optimal", alloc, cost: -r.z, supply: S, demand: D };
  }

  function normInv(p) {
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.38357751867269e2, -3.066479806614716e1, 2.506628277459239];
    const bq = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    const cc = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
    const pl = 0.02425;
    let q, r;
    if (p <= 0) return -Infinity;
    if (p >= 1) return Infinity;
    if (p < pl) { q = Math.sqrt(-2 * Math.log(p)); return (((((cc[0] * q + cc[1]) * q + cc[2]) * q + cc[3]) * q + cc[4]) * q + cc[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 1 - pl) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((cc[0] * q + cc[1]) * q + cc[2]) * q + cc[3]) * q + cc[4]) * q + cc[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((bq[0] * r + bq[1]) * r + bq[2]) * r + bq[3]) * r + bq[4]) * r + 1);
  }

  function eoq(o) {
    const D = Math.max(0, o.demand), S = Math.max(0, o.orderCost), H = Math.max(1e-9, o.holdCost);
    const q = Math.sqrt((2 * D * S) / H);
    const orders = q > 0 ? D / q : 0;
    const total = orders * S + (q / 2) * H;
    const z = normInv(Math.min(0.999, Math.max(0.5, o.service / 100)));
    const daily = D / 365;
    const safety = z * Math.max(0, o.dev) * Math.sqrt(Math.max(0, o.lead));
    const rop = daily * Math.max(0, o.lead) + safety;
    return { q, orders, total, safety, rop, z, cycle: orders > 0 ? 365 / orders : 0 };
  }

  function cpm(activities) {
    const byId = {}; activities.forEach((a) => { byId[a.id] = a; });
    const indeg = {}; const succ = {};
    activities.forEach((a) => { indeg[a.id] = (a.pred || []).length; succ[a.id] = succ[a.id] || []; });
    activities.forEach((a) => (a.pred || []).forEach((p) => { if (byId[p]) (succ[p] = succ[p] || []).push(a.id); }));
    const order = []; const q = activities.filter((a) => indeg[a.id] === 0).map((a) => a.id);
    while (q.length) { const id = q.shift(); order.push(id); (succ[id] || []).forEach((s) => { indeg[s]--; if (indeg[s] === 0) q.push(s); }); }
    if (order.length !== activities.length) return { status: "cycle" };
    const es = {}, ef = {}, ls = {}, lf = {}, floatv = {};
    order.forEach((id) => {
      const a = byId[id];
      const start = (a.pred || []).reduce((mx, p) => (byId[p] ? Math.max(mx, ef[p] || 0) : mx), 0);
      es[id] = start; ef[id] = start + Number(a.dur || 0);
    });
    const projectEnd = Math.max.apply(null, Object.values(ef).concat([0]));
    order.slice().reverse().forEach((id) => {
      const s = succ[id] || [];
      lf[id] = s.length ? Math.min.apply(null, s.map((x) => ls[x])) : projectEnd;
      ls[id] = lf[id] - Number(byId[id].dur || 0);
      floatv[id] = ls[id] - es[id];
    });
    const critical = order.filter((id) => Math.abs(floatv[id]) < 1e-9);
    return { status: "ok", es, ef, ls, lf, float: floatv, projectEnd, critical, order };
  }

  function forecast(series, periods) {
    const n = series.length;
    if (n < 4) return { status: "short" };
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sx += i; sy += series[i]; sxx += i * i; sxy += i * series[i]; }
    const b = (n * sxy - sx * sy) / (n * sxx - sx * sx);
    const a = (sy - b * sx) / n;
    const trend = series.map((_, i) => a + b * i);
    const seasonal = new Array(12).fill(1);
    let seasonalityUsed = false;
    if (n >= 12) {
      const sums = new Array(12).fill(0), counts = new Array(12).fill(0);
      series.forEach((v, i) => { const m = i % 12; const tr = trend[i] || 1; if (tr > 1e-9) { sums[m] += v / tr; counts[m]++; } });
      const raw = sums.map((s, i) => (counts[i] ? s / counts[i] : 1));
      const mean = raw.reduce((x, y) => x + y, 0) / 12;
      for (let i = 0; i < 12; i++) seasonal[i] = mean > 0 ? raw[i] / mean : 1;
      seasonalityUsed = true;
    }
    const fitted = series.map((v, i) => trend[i] * seasonal[i % 12]);
    let err = 0, cnt = 0, mad = 0;
    series.forEach((v, i) => { if (Math.abs(v) > 1e-9) { err += Math.abs((v - fitted[i]) / v); cnt++; } mad += Math.abs(v - fitted[i]); });
    const mape = cnt ? (err / cnt) * 100 : 0;
    const out = [];
    for (let k = 1; k <= periods; k++) out.push(Math.max(0, (a + b * (n - 1 + k)) * seasonal[(n - 1 + k) % 12]));
    return { status: "ok", slope: b, intercept: a, fitted, forecast: out, mape, mad: mad / n, seasonalityUsed, seasonal };
  }

  function queue(lambda, mu) {
    if (mu <= lambda) return { status: "invalid" };
    const rho = lambda / mu;
    const Lq = (rho * rho) / (1 - rho);
    const L = lambda / (mu - lambda);
    const Wq = Lq / lambda;      // hours
    const W = L / lambda;        // hours
    return { status: "ok", rho, Lq, L, Wq: Wq * 60, W: W * 60, p0: 1 - rho, emptyP: 1 - rho };
  }

  function knapsack(weights, values, capacity) {
    const n = weights.length;
    if (!n || capacity < 0) return { status: "invalid" };
    for (let i = 0; i < n; i++) if (weights[i] < 0 || values[i] < 0) return { status: "invalid" };
    const cap = Math.floor(capacity);
    const best = new Array(cap + 1).fill(0);
    const take = [];
    for (let i = 0; i <= cap; i++) take.push(new Array(n).fill(false));
    for (let i = 0; i < n; i++) {
      const w = Math.floor(weights[i]);
      for (let c = cap; c >= w; c--) {
        const cand = best[c - w] + values[i];
        if (cand > best[c] + EPS) {
          best[c] = cand;
          for (let k = 0; k < n; k++) take[c][k] = take[c - w][k];
          take[c][i] = true;
        }
      }
    }
    const chosen = [];
    for (let i = 0; i < n; i++) if (take[cap][i]) chosen.push(i);
    const weight = chosen.reduce((a, i) => a + weights[i], 0);
    const A = [weights.slice(), new Array(n).fill(1)];
    const b = [capacity, n];
    const lp = simplex(values.slice(), A, b, ["<=", "<="]);
    const lpBound = lp.status === "optimal" ? lp.z : null;
    return {
      status: "ok", chosen, value: best[cap], weight,
      lpBound, gap: lpBound === null ? null : Math.max(0, lpBound - best[cap])
    };
  }

  function zeroSum(payoff) {
    const rows = payoff.length, cols = payoff[0] ? payoff[0].length : 0;
    if (!rows || !cols) return { status: "invalid" };
    let min = Infinity;
    for (const r of payoff) for (const v of r) if (v < min) min = v;
    const k = min <= 0 ? -min + 1 : 0;           // shift so every entry is positive
    const M = payoff.map((r) => r.map((v) => v + k));
    const solve = (mat) => {                       // maximin LP over the row player
      const nR = mat.length, nC = mat[0].length;
      const c = new Array(nR).fill(0).concat([1]);
      const A = [], b = [], signs = [];
      for (let j = 0; j < nC; j++) {
        const row = [];
        for (let i = 0; i < nR; i++) row.push(-mat[i][j]);
        row.push(1);
        A.push(row); b.push(0); signs.push("<=");
      }
      A.push(new Array(nR).fill(1).concat([0])); b.push(1); signs.push("=");
      return simplex(c, A, b, signs);
    };
    const r = solve(M);
    const t = M[0].map((_, j) => M.map((row) => row[j]));   // transpose for the column player
    const cRes = solve(t);
    if (r.status !== "optimal" || cRes.status !== "optimal") return { status: r.status === "optimal" ? cRes.status : r.status };
    const pSum = r.x.slice(0, rows).reduce((a, v) => a + v, 0) || 1;
    const qSum = cRes.x.slice(0, cols).reduce((a, v) => a + v, 0) || 1;
    const rowMixed = r.x.slice(0, rows).map((v) => v / pSum);
    const colMixed = cRes.x.slice(0, cols).map((v) => v / qSum);
    const value = r.z - k;
    const check = rowMixed.reduce((a, p, i) => a + p * payoff[i].reduce((s2, v, j) => s2 + colMixed[j] * v, 0), 0);
    return { status: "ok", value, rowMixed, colMixed, check, saddle: rows === 1 || cols === 1 };
  }

  function decision(payoff, probs) {
    const rows = payoff.length, cols = payoff[0] ? payoff[0].length : 0;
    if (!rows || !cols || probs.length !== cols) return { status: "invalid" };
    const total = probs.reduce((a, v) => a + v, 0);
    if (Math.abs(total - 1) > 1e-6 || probs.some((v) => v < 0)) return { status: "invalid" };
    const emv = payoff.map((r) => r.reduce((a, v, j) => a + v * probs[j], 0));
    let best = 0;
    for (let i = 1; i < rows; i++) if (emv[i] > emv[best] + EPS) best = i;
    const colMax = [];
    for (let j = 0; j < cols; j++) colMax.push(Math.max.apply(null, payoff.map((r) => r[j])));
    const withPerfect = colMax.reduce((a, v, j) => a + v * probs[j], 0);
    const regrets = payoff.map((r) => r.map((v, j) => colMax[j] - v));
    const rowRegret = regrets.map((r) => Math.max.apply(null, r));
    let minimax = 0;
    for (let i = 1; i < rows; i++) if (rowRegret[i] < rowRegret[minimax] - EPS) minimax = i;
    return { status: "ok", emv, best, evpi: Math.max(0, withPerfect - emv[best]), withPerfect, regrets, rowRegret, minimax };
  }

  function simulate(trials, base, sd, seed) {
    const n = Math.max(1, Math.floor(trials));
    if (!isFinite(base) || !isFinite(sd) || sd < 0) return { status: "invalid" };
    let s = (seed || 12345) >>> 0;
    const uni = () => { s = (s * 1664525 + 1013904223) >>> 0; return (s + 0.5) / 4294967296; };
    const norm = () => { const u = uni(), v = uni(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
    const out = [];
    for (let i = 0; i < n; i++) out.push(base + sd * norm());
    out.sort((a, b) => a - b);
    const mean = out.reduce((a, v) => a + v, 0) / n;
    const q = (p) => out[Math.min(n - 1, Math.max(0, Math.floor(p * n)))];
    const loss = out.filter((v) => v < 0).length / n;
    return { status: "ok", trials: n, mean, p10: q(0.1), p50: q(0.5), p90: q(0.9), worst: out[0], best: out[n - 1], lossProb: loss };
  }

  function shortestPath(nodeCount, edges, source, sink) {
    if (!nodeCount || !edges.length) return { status: "invalid" };
    const dist = new Array(nodeCount).fill(Infinity), prev = new Array(nodeCount).fill(-1);
    dist[source] = 0;
    for (let it = 0; it < nodeCount - 1; it++) {
      let changed = false;
      for (const e of edges) {
        const [u, v, w] = e;
        if (dist[u] < Infinity && dist[u] + w < dist[v] - EPS) { dist[v] = dist[u] + w; prev[v] = u; changed = true; }
        if (e[3] !== "directed" && dist[v] < Infinity && dist[v] + w < dist[u] - EPS) { dist[u] = dist[v] + w; prev[u] = v; changed = true; }
      }
      if (!changed) break;
    }
    if (dist[sink] === Infinity) return { status: "unreachable" };
    const path = [];
    let cur = sink;
    while (cur !== -1 && path.length <= nodeCount) { path.unshift(cur); cur = prev[cur]; }
    return { status: "ok", cost: dist[sink], path };
  }

  function maxFlow(nodeCount, edges, source, sink) {
    if (!nodeCount || !edges.length) return { status: "invalid" };
    const cap = [];
    for (let i = 0; i < nodeCount; i++) cap.push(new Array(nodeCount).fill(0));
    for (const [u, v, w] of edges) cap[u][v] += w;
    let flow = 0;
    for (let guard = 0; guard < 500; guard++) {
      const prev = new Array(nodeCount).fill(-1);
      const queue = [source]; prev[source] = source;
      while (queue.length) {
        const u = queue.shift();
        for (let v = 0; v < nodeCount; v++) {
          if (prev[v] === -1 && cap[u][v] > EPS) { prev[v] = u; queue.push(v); }
        }
      }
      if (prev[sink] === -1) break;
      let bottleneck = Infinity;
      for (let v = sink; v !== source; v = prev[v]) bottleneck = Math.min(bottleneck, cap[prev[v]][v]);
      for (let v = sink; v !== source; v = prev[v]) { cap[prev[v]][v] -= bottleneck; cap[v][prev[v]] += bottleneck; }
      flow += bottleneck;
    }
    const reach = new Array(nodeCount).fill(false);
    const stack = [source]; reach[source] = true;
    while (stack.length) {
      const u = stack.pop();
      for (let v = 0; v < nodeCount; v++) if (!reach[v] && cap[u][v] > EPS) { reach[v] = true; stack.push(v); }
    }
    const cut = [];
    for (let u = 0; u < nodeCount; u++) if (reach[u]) for (let v = 0; v < nodeCount; v++) if (!reach[v] && edges.some((e) => e[0] === u && e[1] === v)) cut.push([u, v]);
    return { status: "ok", flow, reach, minCut: cut };
  }

  return { simplex, hungarian, transport, eoq, cpm, forecast, queue, normInv, knapsack, zeroSum, decision, simulate, shortestPath, maxFlow };
})();
if (typeof module !== "undefined") module.exports = OR;

/* ---- app.js ---- */

const DEPTS = {
  pm: { ar: "إدارة المشروعات", en: "PMO" }, eng: { ar: "الهندسة", en: "Engineering" },
  design: { ar: "التصميم", en: "Design" }, data: { ar: "البيانات", en: "Data" },
  fin: { ar: "المالية", en: "Finance" }, sales: { ar: "المبيعات", en: "Sales" },
  people: { ar: "الموارد البشرية", en: "People" }, marketing: { ar: "التسويق", en: "Marketing" },
  ops: { ar: "العمليات", en: "Operations" }
};
const EXP_CATS = {
  salaries: { ar: "رواتب", en: "Salaries" }, rent: { ar: "إيجار", en: "Rent" },
  software: { ar: "برمجيات", en: "Software" }, marketing: { ar: "تسويق", en: "Marketing" },
  hardware: { ar: "أجهزة", en: "Hardware" }, travel: { ar: "سفر", en: "Travel" },
  services: { ar: "خدمات", en: "Services" }
};
const STAGES = ["new", "contacted", "qualified", "proposal", "won", "lost"];
const STAGE_BADGE = { new: "b-muted", contacted: "b-info", qualified: "b-cyan", proposal: "b-violet", won: "b-ok", lost: "b-danger" };
const PROJ_BADGE = { planning: "b-muted", active: "b-info", at_risk: "b-warn", done: "b-ok" };
const TASK_BADGE = { todo: "b-muted", doing: "b-info", review: "b-violet", done: "b-ok" };
const PRI_BADGE = { low: "b-muted", medium: "b-info", high: "b-warn", urgent: "b-danger" };
const INV_BADGE = { draft: "b-muted", sent: "b-info", paid: "b-ok", overdue: "b-danger" };
const UI = { calMonth: "", calDay: "", taskQ: "", taskStatus: "all", taskPriority: "all", taskOverdue: false, taskProject: "all", crmQ: "", invStatus: "all" };
const OR_STATE = {};

const SCHEMAS = {
  customers: {
    coll: "customers", prefix: "cus", titleKey: "crm.new_customer", editKey: "crm.customer",
    fields: [
      { k: "name", labelKey: "crm.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "crm.f.nameEn", type: "text" },
      { k: "company", labelKey: "crm.f.company", type: "text" },
      { k: "email", labelKey: "crm.f.email", type: "text" },
      { k: "phone", labelKey: "crm.f.phone", type: "text" },
      { k: "segment", labelKey: "crm.f.segment", type: "select", opts: ["enterprise", "smb", "startup", "individual"], optPrefix: "crm.seg." },
      { k: "owner", labelKey: "crm.f.owner", type: "text" },
      { k: "value", labelKey: "crm.f.value", type: "number" },
      { k: "since", labelKey: "crm.f.since", type: "date" }
    ]
  },
  leads: {
    coll: "leads", prefix: "led", titleKey: "crm.new_lead", editKey: "crm.lead",
    fields: [
      { k: "name", labelKey: "crm.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "crm.f.nameEn", type: "text" },
      { k: "company", labelKey: "crm.f.company", type: "text" },
      { k: "value", labelKey: "crm.f.value", type: "number" },
      { k: "stage", labelKey: "crm.f.stage", type: "select", opts: STAGES, optPrefix: "crm.stage." },
      { k: "probability", labelKey: "crm.f.probability", type: "number" },
      { k: "source", labelKey: "crm.f.source", type: "text" },
      { k: "owner", labelKey: "crm.f.owner", type: "text" },
      { k: "due", labelKey: "common.due", type: "date" }
    ]
  },
  projects: {
    coll: "projects", prefix: "prj", titleKey: "proj.new", editKey: "proj.title",
    fields: [
      { k: "name", labelKey: "proj.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "proj.f.nameEn", type: "text" },
      { k: "client", labelKey: "proj.f.client", type: "text" },
      { k: "manager", labelKey: "proj.f.manager", type: "text" },
      { k: "start", labelKey: "proj.f.start", type: "date" },
      { k: "end", labelKey: "proj.f.end", type: "date" },
      { k: "budget", labelKey: "proj.f.budget", type: "number" },
      { k: "spent", labelKey: "proj.f.spent", type: "number" },
      { k: "status", labelKey: "common.status", type: "select", opts: ["planning", "active", "at_risk", "done"], optPrefix: "proj.status." }
    ]
  },
  tasks: {
    coll: "tasks", prefix: "tsk", titleKey: "task.new", editKey: "task.title",
    fields: [
      { k: "title", labelKey: "task.f.title", type: "text", req: true },
      { k: "projectId", labelKey: "task.f.project", type: "selectDynamic", source: "projects" },
      { k: "assignee", labelKey: "task.f.assignee", type: "selectDynamic", source: "employees" },
      { k: "start", labelKey: "proj.f.start", type: "date" },
      { k: "due", labelKey: "task.f.due", type: "date" },
      { k: "status", labelKey: "task.f.status", type: "select", opts: ["todo", "doing", "review", "done"], optPrefix: "task.status." },
      { k: "priority", labelKey: "task.f.priority", type: "select", opts: ["low", "medium", "high", "urgent"], optPrefix: "task.pri." },
      { k: "desc", labelKey: "task.f.desc", type: "textarea" }
    ]
  },
  notes: {
    coll: "notes", prefix: "note", titleKey: "kn.new", editKey: "kn.title",
    fields: [
      { k: "title", labelKey: "kn.f.title", type: "text", req: true },
      { k: "tags", labelKey: "kn.f.tags", type: "text" },
      { k: "link", labelKey: "kn.f.link", type: "text" },
      { k: "body", labelKey: "kn.f.body", type: "textarea" }
    ]
  },
  appointments: {
    coll: "appointments", prefix: "apt", titleKey: "cal.new", editKey: "cal.new",
    fields: [
      { k: "title", labelKey: "cal.f.title", type: "text", req: true },
      { k: "date", labelKey: "cal.f.date", type: "date", req: true },
      { k: "start", labelKey: "cal.f.start", type: "text", req: true },
      { k: "end", labelKey: "cal.f.end", type: "text", req: true },
      { k: "withWho", labelKey: "cal.f.with", type: "text" },
      { k: "place", labelKey: "cal.f.place", type: "text" },
      { k: "notes", labelKey: "cal.f.notes", type: "textarea" }
    ]
  },
  leaves: {
    coll: "leaves", prefix: "lv", titleKey: "hr.lv.new", editKey: "hr.lv.new",
    defaults: { status: "pending", decided: "" },
    fields: [
      { k: "empId", labelKey: "hr.f.name", type: "selectDynamic", source: "employeesId" },
      { k: "type", labelKey: "hr.lv.f.type", type: "select", opts: ["annual", "sick", "unpaid"], optPrefix: "hr.lv.type." },
      { k: "from", labelKey: "hr.lv.f.from", type: "date", req: true },
      { k: "to", labelKey: "hr.lv.f.to", type: "date", req: true },
      { k: "reason", labelKey: "hr.lv.f.reason", type: "text" }
    ]
  },
  risks: {
    coll: "risks", prefix: "rsk", titleKey: "risk.new", editKey: "risk.edit",
    defaults: { status: "open", likelihood: 3, impact: 3 },
    fields: [
      { k: "title", labelKey: "risk.f.title", type: "text", req: true },
      { k: "category", labelKey: "risk.f.cat", type: "select", opts: ["fin", "ops", "legal", "cyber", "people", "market"], optPrefix: "risk.cat." },
      { k: "likelihood", labelKey: "risk.f.likelihood", type: "number" },
      { k: "impact", labelKey: "risk.f.impact", type: "number" },
      { k: "cost", labelKey: "risk.f.cost", type: "number" },
      { k: "owner", labelKey: "risk.f.owner", type: "text" },
      { k: "status", labelKey: "risk.f.status", type: "select", opts: ["open", "mitigating", "closed"], optPrefix: "risk.st." },
      { k: "mitigation", labelKey: "risk.f.mitigation", type: "textarea" },
      { k: "review", labelKey: "risk.f.review", type: "date" }
    ]
  },
  automations: {
    coll: "automations", prefix: "aut", titleKey: "au.new", editKey: "au.edit",
    defaults: { enabled: true, priority: "high", param: 0 },
    onSave: (c) => { const err = typeof ruleCheck === "function" ? ruleCheck(c) : ""; if (err) { toast(err, "err"); return false; } return true; },
    fields: [
      { k: "name", labelKey: "au.f.name", type: "text", req: true },
      { k: "trigger", labelKey: "au.f.trigger", type: "select", opts: ["invoice_overdue", "invoice_amount", "stock_low", "task_overdue", "leave_pending", "customer_idle", "expense_large", "project_deadline"], optPrefix: "au.tr." },
      { k: "param", labelKey: "au.f.param", type: "number" },
      { k: "action", labelKey: "au.f.action", type: "select", opts: ["create_task", "create_note", "raise_priority"], optPrefix: "au.ac." },
      { k: "title", labelKey: "au.f.title", type: "text" },
      { k: "priority", labelKey: "au.f.priority", type: "select", opts: ["low", "medium", "high", "urgent"], optPrefix: "task.pri." }
    ]
  },
  invoices: {
    coll: "invoices", prefix: "inv", titleKey: "fin.new_invoice", editKey: "fin.invoice",
    fields: [
      { k: "number", labelKey: "fin.f.number", type: "text", req: true },
      { k: "customer", labelKey: "fin.f.customer", type: "selectDynamic", source: "customers" },
      { k: "issue", labelKey: "fin.f.issue", type: "date" },
      { k: "due", labelKey: "fin.f.due", type: "date" },
      { k: "amount", labelKey: "fin.f.amount", type: "number", req: true },
      { k: "status", labelKey: "fin.f.status", type: "select", opts: ["draft", "sent", "paid", "overdue"], optPrefix: "fin.inv." }
    ]
  },
  expenses: {
    coll: "expenses", prefix: "exp", titleKey: "fin.new_expense", editKey: "fin.f.category",
    fields: [
      { k: "category", labelKey: "fin.f.category", type: "select", opts: Object.keys(EXP_CATS), optMap: "EXP_CATS" },
      { k: "vendor", labelKey: "fin.f.vendor", type: "text" },
      { k: "date", labelKey: "fin.f.date", type: "date" },
      { k: "amount", labelKey: "fin.f.amount", type: "number", req: true },
      { k: "notes", labelKey: "fin.f.notes", type: "textarea" }
    ]
  },
  employees: {
    coll: "employees", prefix: "emp", titleKey: "hr.new", editKey: "hr.f.name",
    fields: [
      { k: "name", labelKey: "hr.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "hr.f.nameEn", type: "text" },
      { k: "role", labelKey: "hr.f.role", type: "text" },
      { k: "dept", labelKey: "hr.f.dept", type: "select", opts: Object.keys(DEPTS), optMap: "DEPTS" },
      { k: "email", labelKey: "hr.f.email", type: "text" },
      { k: "salary", labelKey: "hr.f.salary", type: "number" },
      { k: "hired", labelKey: "hr.f.hired", type: "date" },
      { k: "status", labelKey: "hr.f.status", type: "select", opts: ["active", "leave", "ended"], optPrefix: "hr.status." },
      { k: "performance", labelKey: "hr.f.performance", type: "number" }
    ]
  },
  inventory: {
    coll: "inventory", prefix: "itm", titleKey: "inv.new", editKey: "inv.f.name",
    fields: [
      { k: "name", labelKey: "inv.f.name", type: "text", req: true },
      { k: "nameEn", labelKey: "inv.f.nameEn", type: "text" },
      { k: "sku", labelKey: "inv.f.sku", type: "text" },
      { k: "qty", labelKey: "inv.f.qty", type: "number" },
      { k: "reorder", labelKey: "inv.f.reorder", type: "number" },
      { k: "cost", labelKey: "inv.f.cost", type: "number" },
      { k: "price", labelKey: "inv.f.price", type: "number" },
      { k: "warehouse", labelKey: "inv.f.warehouse", type: "text" },
      { k: "supplier", labelKey: "inv.f.supplier", type: "text" },
      { k: "demand", label: "Annual demand", labelAr: "الطلب السنوي", type: "number" },
      { k: "orderCost", label: "Ordering cost", labelAr: "تكلفة الطلب", type: "number" },
      { k: "holdCost", label: "Holding cost / unit / year", labelAr: "تكلفة التخزين للوحدة/سنة", type: "number" },
      { k: "lead", label: "Lead time (days)", labelAr: "مدة التوريد (يوم)", type: "number" },
      { k: "dev", label: "Daily demand std. dev.", labelAr: "انحراف الطلب اليومي", type: "number" }
    ]
  },
  ptasks: { coll: "tasks", prefix: "pt", personal: true, titleKey: "per.new_task", editKey: "per.f.title", fields: [
      { k: "title", labelKey: "per.f.title", type: "text", req: true },
      { k: "due", labelKey: "per.f.due", type: "date" },
      { k: "done", labelKey: "per.f.done", type: "checkbox" }
    ] },
  pgoals: { coll: "goals", prefix: "goal", personal: true, titleKey: "per.new_goal", editKey: "per.f.title", fields: [
      { k: "title", labelKey: "per.f.title", type: "text", req: true },
      { k: "target", labelKey: "per.f.target", type: "number" },
      { k: "current", labelKey: "per.f.current", type: "number" },
      { k: "unit", labelKey: "per.f.unit", type: "text" },
      { k: "deadline", labelKey: "per.f.deadline", type: "date" }
    ] },
  phabits: { coll: "habits", prefix: "hab", personal: true, titleKey: "per.new_habit", editKey: "per.f.habit", fields: [
      { k: "name", labelKey: "per.f.habit", type: "text", req: true },
      { k: "nameEn", labelKey: "hr.f.nameEn", type: "text" }
    ] },
  pexpenses: { coll: "expenses", prefix: "pex", personal: true, titleKey: "per.new_expense", editKey: "per.f.category", fields: [
      { k: "category", labelKey: "per.f.category", type: "text", req: true },
      { k: "amount", labelKey: "common.amount", type: "number", req: true },
      { k: "date", labelKey: "common.date", type: "date" },
      { k: "notes", labelKey: "common.notes", type: "textarea" }
    ] }
};

const NAV = [
  { group: "nav.group.business", items: [
    { id: "dashboard", icon: "grid" }, { id: "search", icon: "search" }, { id: "notifications", icon: "bell" }, { id: "crm", icon: "users" }, { id: "projects", icon: "folder" },
    { id: "tasks", icon: "check" }, { id: "collab", icon: "users" }, { id: "calendar", icon: "clock" }, { id: "knowledge", icon: "book" }, { id: "docs", icon: "folder" }, { id: "finance", icon: "wallet" }, { id: "ledger", icon: "wallet" }, { id: "hr", icon: "briefcase" },
    { id: "inventory", icon: "box" }, { id: "contracts", icon: "briefcase" }, { id: "quality", icon: "checkCircle" }, { id: "innovation", icon: "sparkles" }, { id: "procurement", icon: "cube" }, { id: "operations", icon: "zap" }
  ] },
  { group: "nav.group.intel", items: [
    { id: "bi", icon: "bars" }, { id: "twin", icon: "cube" }, { id: "or", icon: "sigma" }, { id: "aior", icon: "sigma" }, { id: "salesagent", icon: "trend" }, { id: "knowledgeagent", icon: "book" }, { id: "opsagent", icon: "activity" }, { id: "portal", icon: "external" }, { id: "integrations", icon: "layers" }, { id: "workforce", icon: "users" }, { id: "industry", icon: "layers" }, { id: "esg", icon: "globe" }, { id: "globalbi", icon: "globe" }, { id: "planner", icon: "bars" }, { id: "nlp", icon: "trend" }, { id: "ai", icon: "sparkles" }, { id: "intel", icon: "users" }, { id: "risk", icon: "shield" }, { id: "strategy", icon: "bars" }, { id: "mining", icon: "activity" }, { id: "automation", icon: "zap" }, { id: "workflow", icon: "layers" }, { id: "events", icon: "globe" }
  ] },
  { group: "nav.group.personal", items: [{ id: "personal", icon: "heart" }, { id: "pcal", icon: "calendar" }, { id: "learning", icon: "book" }, { id: "story", icon: "sparkles" }] },
  { group: "nav.group.system", items: [{ id: "plans", icon: "wallet" }, { id: "continuity", icon: "shield" }, { id: "companies", icon: "briefcase" }, { id: "holding", icon: "layers" }, { id: "team", icon: "users" }, { id: "api", icon: "layers" }, { id: "security", icon: "shield" }, { id: "settings", icon: "settings" }] }
];

function route() {
  const h = (location.hash || "#/dashboard").replace(/^#\/?/, "");
  const parts = h.split("/").filter(Boolean);
  return { name: parts[0] || "dashboard", p1: parts[1] || "", p2: parts[2] || "" };
}

const MODULE_STATE = {
  dashboard: "complete", crm: "complete", tasks: "complete", or: "complete",
  personal: "complete", settings: "complete", calendar: "limited", knowledge: "limited",
  projects: "limited", finance: "limited", hr: "limited", inventory: "limited",
  ai: "limited", automation: "limited", risk: "complete", intel: "complete", bi: "complete", twin: "complete"
, ledger: "limited", search: "complete", notifications: "limited", plans: "complete", continuity: "complete", story: "limited", team: "complete", pcal: "complete", docs: "complete", companies: "complete", holding: "complete", operations: "complete", strategy: "complete", learning: "complete", workflow: "complete", mining: "complete", nlp: "complete", security: "complete", api: "complete", planner: "complete", contracts: "complete", quality: "complete", innovation: "complete", procurement: "complete", aior: "complete", salesagent: "complete", knowledgeagent: "complete", opsagent: "complete", portal: "complete", integrations: "limited", events: "complete", collab: "complete", workforce: "complete", industry: "complete", esg: "complete", globalbi: "complete" };
function moduleNote(name) {
  if (!nxStarted()) return "";
  const st = MODULE_STATE[name];
  if (!st) return "";
  const ic = st === "complete" ? "checkCircle" : st === "limited" ? "alert" : "info";
  const label = t(st === "complete" ? "note.complete" : st === "limited" ? "note.limited" : "note.server");
  const text = t("note." + name);
  if (!text || text === "note." + name) return "";
  return '<div class="modnote modnote-' + st + '">' + icon(ic, 14) +
    "<b>" + esc(label) + "</b><span>" + esc(text) + "</span></div>";
}

function shellHTML() {
  const r = route();
  const planMods = (typeof DB !== "undefined" && DB.data && DB.data.plan && DB.data.plan.modules) || null;
  const nav = NAV.map((g) => '<div class="nav-group"><div class="nav-group-label">' + esc(t(g.group)) + "</div>" +
    g.items.map((it) => {
      const active = r.name === it.id ? " is-active" : "";
      const locked = !!planMods && planMods.indexOf(it.id) === -1;
      return '<a class="nav-item' + active + '" href="#/' + it.id + '" data-nav="' + it.id + '"' + (active ? ' aria-current="page"' : "") + ">" + icon(it.icon, 17) +
        "<span>" + esc(t("nav." + it.id)) + "</span>" + (it.soon ? '<span class="soon">' + esc(t("common.soon")) + "</span>" : "") +
        (locked ? '<span class="soon">' + esc(L("مش في خطتك", "Not in plan")) + "</span>" : "") + "</a>";
    }).join("") + "</div>").join("");
  return '<a class="skip-link" href="#page" data-act="skip">' + esc(L("تخطّي إلى المحتوى", "Skip to content")) + "</a>" + '<div class="app">' +
    '<aside class="sidebar" id="sidebar">' +
      '<a class="brand" href="index.html"><span class="brand-mark"></span><span>NEXORA</span></a>' +
      nav +
      '<div class="sidebar-foot">' + esc(t("app.os")) + "<br>" + esc(t("app.demo_notice")) + "</div>" +
    "</aside>" +
    '<div class="scrim" id="scrim" data-act="closemenu"></div>' +
    '<div class="main">' +
      '<header class="topbar">' +
        '<button class="icon-btn menu-btn" data-act="menu" aria-label="' + esc(L("القائمة", "Menu")) + '">' + icon("menu") + "</button>" +
        '<div class="gsearch"><span class="gsearch-ic">' + icon("search", 17) + "</span>" +
          '<input class="input" id="gsearch" type="search" placeholder="' + esc(t("top.search")) + '" autocomplete="off">' +
          '<div class="gsearch-results hide" id="gresults"></div></div>' +
        '<div class="topbar-actions">' +
          '<button class="icon-btn" data-act="lang" title="' + esc(t("common.language")) + '" aria-label="' + esc(t("common.language")) + '">' + icon("globe", 17) + "</button>" +
          '<button class="icon-btn" data-act="theme" title="' + esc(t("common.theme")) + '" aria-label="' + esc(t("common.theme")) + '">' + icon(APP.theme === "dark" ? "sun" : "moon", 17) + "</button>" +
          '<div class="bell"><button class="icon-btn" data-act="bell" aria-label="' + esc(t("top.notifications")) + '">' + icon("bell", 17) +
            '<span class="dot-badge" id="bellCount">0</span></button><div class="popover hide" id="bellPop"></div></div>' +
          '<div class="avatar">N</div>' +
        "</div>" +
      "</header>" +
      '<main class="page" id="page" tabindex="-1"></main>' +
    "</div></div>";
}

function dataTable(cols, rows, opts) {
  const o = opts || {};
  if (!rows.length) return emptyState(o.empty || t("common.no_data"), o.emptyHint, o.icon);
  return '<div class="table-wrap"><table class="tbl"><thead><tr>' +
    cols.map((c) => '<th' + (c.align === "end" ? ' style="text-align:end"' : "") + ">" + esc(c.label) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows.map((r) => "<tr>" + cols.map((c) => '<td' + (c.align === "end" ? ' style="text-align:end"' : "") + ">" + c.render(r) + "</td>").join("") + "</tr>").join("") +
    "</tbody></table></div>";
}
function rowActions(schema, id) {
  return '<div class="t-actions">' +
    '<button class="btn-quiet" data-act="edit" data-schema="' + schema + '" data-id="' + id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 15) + "</button>" +
    '<button class="btn-quiet" data-act="del" data-schema="' + schema + '" data-id="' + id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 15) + "</button></div>";
}
function fieldLabel(f) { return f.labelKey ? t(f.labelKey) : (isAr() ? (f.labelAr || f.label) : f.label); }
function optionsFor(f) {
  if (f.type === "selectDynamic") {
    const src = f.source;
    if (src === "projects") return [["", "—"]].concat(DB.data.projects.map((p) => [p.id, pick(p, "name")]));
    if (src === "customers") return [["", "—"]].concat(DB.data.customers.map((c) => [c.name, pick(c, "name")]));
    if (src === "employees") return [["", "—"]].concat(DB.data.employees.map((e) => [e.name, pick(e, "name")]));
    if (src === "studyPlans") return [["", "—"]].concat(((DB.personal && DB.personal.studyPlans) || []).map((p) => [p.id, p.title || p.id]));
    if (src === "objectives") return [["", "—"]].concat((DB.data.objectives || []).map((o) => [o.id, o.title || o.id]));
    if (src === "employeesId") return [["", "—"]].concat(DB.data.employees.map((e) => [e.id, pick(e, "name")]));
    return [];
  }
  const map = f.optMap === "DEPTS" ? DEPTS : f.optMap === "EXP_CATS" ? EXP_CATS : null;
  return (f.opts || []).map((o) => [o, map ? (map[o] ? L(map[o].ar, map[o].en) : o) : f.optPrefix ? t(f.optPrefix + o) : o]);
}
function formHTML(schema, rec) {
  return '<div class="grid g2" style="gap:14px">' + schema.fields.map((f) => {
    const val = rec && rec[f.k] !== undefined ? rec[f.k] : (f.k === "due" || f.k === "date" ? todayISO() : "");
    let input;
    if (f.type === "select" || f.type === "selectDynamic") {
      input = '<select class="select" name="' + f.k + '">' + optionsFor(f).map((o) =>
        '<option value="' + esc(o[0]) + '"' + (String(val) === String(o[0]) ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select>";
    } else if (f.type === "textarea") {
      input = '<textarea class="textarea" name="' + f.k + '">' + esc(val) + "</textarea>";
    } else if (f.type === "checkbox") {
      return '<label class="field" style="flex-direction:row;align-items:center;gap:9px"><input type="checkbox" name="' + f.k + '"' + (val ? " checked" : "") + "><span>" + esc(fieldLabel(f)) + "</span></label>";
    } else {
      input = '<input class="input" type="' + (f.type === "number" ? "number" : f.type === "date" ? "date" : "text") + '" name="' + f.k + '" value="' + esc(val) + '"' +
        (f.type === "number" ? ' step="any"' : "") + ">";
    }
    return '<div class="field">' + (f.type === "checkbox" ? "" : "<label>" + esc(fieldLabel(f)) + (f.req ? " *" : "") + "</label>") + input + "</div>";
  }).join("") + "</div>";
}
function openRecordForm(schemaKey, id) {
  const s = SCHEMAS[schemaKey];
  const store = s.personal ? DB.personal : DB.data;
  const rec = id ? store[s.coll].find((x) => x.id === id) : null;
  openModal({
    title: t(rec ? "common.edit" : s.titleKey) + (rec ? "" : ""),
    sub: rec ? pick(rec, "name") || rec.title || "" : "",
    body: formHTML(s, rec),
    onSubmit: (host) => {
      if (!s.personal && !DB.allow("write")) return;
      const patch = {}; let ok = true;
      s.fields.forEach((f) => {
        const el = host.querySelector('[name="' + f.k + '"]');
        if (!el) return;
        let v = f.type === "checkbox" ? el.checked : el.value;
        if (f.type === "number") v = v === "" ? 0 : Number(v);
        if (f.req && (v === "" || v === null)) { ok = false; el.style.borderColor = "var(--danger)"; }
        patch[f.k] = v;
      });
      if (!ok) { toast(t("common.required"), "err"); return; }
      const candidate = rec ? Object.assign({}, rec, patch) : Object.assign({}, s.defaults || {}, patch);
      if (s.onSave && s.onSave(candidate, patch) === false) return;
      if (rec) {
        Object.assign(rec, patch);
        s.personal ? DB.flushPersonal() : DB.flush();
      } else {
        const next = Object.assign({}, s.defaults || {}, { id: uid(s.prefix) }, patch);
        if (s.personal) { DB.personal[s.coll].unshift(next); DB.flushPersonal(); }
        else DB.add(s.coll, next);
      }
      closeModal(); toast(t("common.saved"));
    }
  });
  if (!s.personal && typeof Tenancy !== "undefined" && !Tenancy.can("write")) {
    const b = document.querySelector("#overlay [data-submit='1']");
    if (b) { b.disabled = true; b.setAttribute("aria-disabled", "true"); }
    const mb = document.querySelector("#overlay .modal-b");
    if (mb) mb.insertAdjacentHTML("afterbegin", '<p class="small muted">' + esc(L("الدور الحالي للقراءة بس، فمينفعش تحفظ من هنا. غيّر الدور من شاشة الفريق والصلاحيات.", "The current role is read-only, so this cannot be saved here. Change the role on the Team and roles screen.")) + "</p>");
  }
}
function deleteRecord(schemaKey, id) {
  const s = SCHEMAS[schemaKey];
  if (!s.personal && !DB.allow("delete")) return;
  confirmDialog(t("common.confirm_delete"), t("common.confirm_delete_q"), () => {
    if (s.personal) {
      const i = DB.personal[s.coll].findIndex((x) => x.id === id);
      if (i > -1) DB.personal[s.coll].splice(i, 1);
      DB.flushPersonal();
    } else DB.remove(s.coll, id);
    toast(t("common.deleted"));
  });
}


function demoChip() {
  return '<div class="note" style="margin-bottom:10px">' + icon("alert", 15) + "<span>" + esc(L("اللي بتشوفه ده مثال جاهز، مش بياناتك.", "What you see is a ready example, not your data.")) +
    '</span><button class="btn btn-ghost btn-sm" style="margin-inline-start:8px" data-act="demo-clear">' + esc(L("امسح المثال وابدأ ببياناتي", "Clear the sample and start with my data")) + "</button></div>";
}

function viewStart() {
  return '<div class="page-head"><div><div class="card-title">' + esc(L("أهلاً في نيكسورا", "Welcome to NEXORA")) + '</div>' +
    '<div class="card-sub">' + esc(L("المنصة شغالة على جهازك وبياناتك مش بتطلع منه. ابدأ ببياناتك الحقيقية، أو شوف مثال جاهز الأول وامسحه وقت ما تحب.", "The platform runs on your device and your data never leaves it. Start with your own data, or look at a ready example first and clear it whenever you like.")) + "</div></div></div>" +
    '<div class="row" style="gap:10px;flex-wrap:wrap"><button class="btn btn-primary" data-act="start-mine">' + esc(L("ابدأ ببياناتي", "Start with my data")) + "</button>" +
    '<button class="btn btn-ghost" data-act="start-demo">' + esc(L("شوف مثال جاهز", "See a ready example")) + "</button></div>";
}

function kpi(label, value, foot, trend, spark) {
  return '<div class="kpi"><div class="kpi-label">' + esc(label) + '</div><div class="kpi-val num">' + value + "</div>" +
    '<div class="kpi-foot">' + (trend ? trend : "") + (foot ? "<span>" + esc(foot) + "</span>" : "") + "</div>" +
    (spark ? sparkline(spark, "#7545E8") : "") + "</div>";
}

function viewDashboard() {
  const d = DB.data;
  const { months, rev, exp } = moneySeries();
  const totalRev = rev.reduce((a, b) => a + b, 0);
  const totalExp = exp.reduce((a, b) => a + b, 0);
  const profit = totalRev - totalExp;
  const openLeads = d.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const pipeline = openLeads.reduce((a, b) => a + Number(b.value || 0), 0);
  const st = taskStats();
  const lastMonthRev = rev[rev.length - 2] || 0, thisMonthRev = rev[rev.length - 1] || 0;
  const delta = lastMonthRev ? Math.round(((thisMonthRev - lastMonthRev) / lastMonthRev) * 100) : 0;

  const statusCounts = ["todo", "doing", "review", "done"].map((s) => ({ label: t("task.status." + s), value: d.tasks.filter((x) => x.status === s).length, color: { todo: "#8490A8", doing: "#4C8DF6", review: "#7545E8", done: "#25C08A" }[s] }));
  const stageRows = STAGES.filter((s) => s !== "lost").map((s) => {
    const items = d.leads.filter((l) => l.stage === s);
    return { label: t("crm.stage." + s), value: items.reduce((a, b) => a + Number(b.value || 0), 0), display: fmtMoney(items.reduce((a, b) => a + Number(b.value || 0), 0), true), color: { new: "#8490A8", contacted: "#4C8DF6", qualified: "#00C9E8", proposal: "#7545E8", won: "#25C08A" }[s] };
  });
  const activeProjects = d.projects.filter((p) => p.status !== "done");
  const projRows = activeProjects.map((p) => { const pr = projectProgress(p); return { label: pick(p, "name"), value: pr.pct, display: pr.pct + "%" }; });

  const alerts = computeAlerts();
  const upcoming = [].concat(
    d.tasks.filter((x) => x.status !== "done" && x.due).map((x) => ({ kind: "task", date: x.due, title: x.title, who: x.assignee, href: "#/tasks" })),
    d.invoices.filter((i) => i.status !== "paid" && i.due).map((i) => ({ kind: "invoice", date: i.due, title: i.number + " — " + i.customer, who: fmtMoney(i.amount), href: "#/finance/invoices" }))
  ).filter((x) => x.date >= todayISO()).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(0, 6);

  return '<div class="page-head"><div><div class="crumbs">' + esc(d.company ? pick(d.company, "name") : "") + "</div>" +
      "<h1>" + esc(t("dash.title")) + '</h1><p class="sub">' + esc(t("dash.sub")) + "</p></div>" +
      '<div class="page-actions"><button class="btn btn-ghost" data-act="go" data-href="#/or">' + icon("sigma", 16) + esc(t("nav.or")) + "</button>" +
      '<button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 16) + esc(t("task.new")) + "</button></div></div>" +

    '<div class="kpis">' +
      kpi(t("dash.kpi.revenue"), fmtMoney(totalRev, true), L("آخر ٦ شهور", "last 6 months"), '<span class="' + (delta >= 0 ? "trend-up" : "trend-down") + '">' + (delta >= 0 ? "▲ " : "▼ ") + Math.abs(delta) + "%</span>", rev) +
      kpi(t("dash.kpi.expenses"), fmtMoney(totalExp, true), L("آخر ٦ شهور", "last 6 months"), "", exp) +
      kpi(t("dash.kpi.profit"), fmtMoney(profit, true), L("هامش " + (totalRev ? Math.round((profit / totalRev) * 100) : 0) + "%", Math.round(totalRev ? (profit / totalRev) * 100 : 0) + "% margin")) +
      kpi(t("dash.kpi.pipeline"), fmtMoney(pipeline, true), L(openLeads.length + " فرصة مفتوحة", openLeads.length + " open deals")) +
    "</div>" +

    '<div class="grid g2" style="margin-top:16px">' +
      card(t("dash.chart.money"), t("dash.chart.money_sub"),
        lineChart([
          { name: t("dash.kpi.revenue"), color: "#7545E8", points: rev },
          { name: t("dash.kpi.expenses"), color: "#00C9E8", points: exp }
        ], months.map((m) => m.label)) + legend([{ label: t("dash.kpi.revenue"), color: "#7545E8" }, { label: t("dash.kpi.expenses"), color: "#00C9E8" }])) +
      card(t("dash.chart.pipeline"), t("dash.chart.pipeline_sub"), hbarList(stageRows)) +
    "</div>" +

    '<div class="grid g3" style="margin-top:16px">' +
      card(t("dash.chart.tasks"), t("dash.chart.tasks_sub"),
        '<div class="row" style="gap:18px;flex-wrap:wrap"><div>' + donutChart(statusCounts, { size: 150, center: String(st.open), sub: t("task.count_open") }) + "</div>" +
        '<div class="stack" style="gap:8px;flex:1 1 120px">' + statusCounts.map((s) =>
          '<div class="row-between small"><span class="row" style="gap:8px"><i style="width:8px;height:8px;border-radius:3px;background:' + s.color + '"></i>' + esc(s.label) + '</span><b class="num">' + s.value + "</b></div>").join("") + "</div></div>") +
      card(t("dash.chart.projects"), t("dash.chart.projects_sub"), projRows.length ? hbarList(projRows) : emptyState(t("proj.empty"), "", "folder")) +
      card(t("dash.quick"), t("dash.quick_sub"),
        '<div class="stack" style="gap:9px">' +
        ['customers', 'leads', 'tasks', 'invoices'].map((k) =>
          '<button class="btn btn-ghost" style="justify-content:flex-start" data-act="new" data-schema="' + k + '">' + icon("plus", 15) + esc(t(SCHEMAS[k].titleKey)) + "</button>").join("") +
        "</div>") +
    "</div>" +

    '<div class="grid g2" style="margin-top:16px">' +
      card(t("dash.attention"), t("dash.attention_sub"),
        alerts.length ? '<div class="stack" style="gap:10px">' + alerts.map((a) =>
          '<a href="' + a.href + '" class="row" style="gap:11px;padding:11px 13px;border:1px solid var(--line);border-radius:12px;background:rgba(248,250,255,.03)">' +
          '<span style="color:var(--warn)">' + icon(a.icon, 18) + "</span><span class=\"grow\"><div style=\"font-size:13px;font-weight:600\">" + esc(a.title) + '</div><div class="small muted">' + esc(a.sub) + "</div></span>" +
          '<span class="muted">' + icon("chevronRight", 15) + "</span></a>").join("") + "</div>"
          : '<div class="empty"><div class="empty-ic">' + icon("checkCircle", 22) + "</div><h4>" + esc(t("dash.all_clear")) + '</h4><p class="small">' + esc(t("dash.all_clear_sub")) + "</p></div>") +
      card(t("dash.activity"), t("dash.activity_sub"),
        upcoming.length ? '<div class="stack" style="gap:2px">' + upcoming.map((u) =>
          '<a href="' + u.href + '" class="row-between" style="padding:10px 2px;border-bottom:1px solid var(--line)">' +
          '<span class="row" style="gap:9px;min-width:0"><span class="muted">' + icon(u.kind === "task" ? "check" : "wallet", 15) + "</span>" +
          '<span style="min-width:0"><div style="font-size:13px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(u.title) + '</div>' +
          '<div class="small muted">' + esc(u.who || "") + "</div></span></span>" +
          '<span class="small muted nowrap">' + esc(fmtDate(u.date)) + "</span></a>").join("") + "</div>"
          : emptyState(t("common.no_data"), "", "calendar")) +
    "</div>";
}

function viewCRM(sub) {
  const d = DB.data;
  const tab = sub === "leads" ? "leads" : "customers";
  const q = UI.crmQ.toLowerCase();
  const tabsHTML = '<div class="tabs"><a class="tab' + (tab === "customers" ? " is-active" : "") + '" href="#/crm/customers">' + esc(t("crm.tab.customers")) + " (" + d.customers.length + ')</a>' +
    '<a class="tab' + (tab === "leads" ? " is-active" : "") + '" href="#/crm/leads">' + esc(t("crm.tab.leads")) + " (" + d.leads.length + ")</a></div>";

  const head = '<div class="page-head"><div><h1>' + esc(t("crm.title")) + '</h1><p class="sub">' + esc(t("crm.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="' + tab + '">' + icon("plus", 16) + esc(t(SCHEMAS[tab].titleKey)) + "</button></div></div>";

  const toolbar = '<div class="toolbar"><input class="input search-input" id="crmQ" placeholder="' + esc(t("crm.search_ph")) + '" value="' + esc(UI.crmQ) + '"><div class="spacer"></div>' + tabsHTML + "</div>";

  if (tab === "customers") {
    const rows = d.customers.filter((c) => !q || (c.name + " " + (c.nameEn || "") + " " + (c.company || "")).toLowerCase().includes(q));
    const body = dataTable([
      { label: t("crm.f.name"), render: (r) => '<a class="cell-main" href="#/crm/customer/' + r.id + '">' + esc(pick(r, "name")) + '</a><div class="cell-sub">' + esc(r.company || "") + "</div>" },
      { label: t("crm.f.segment"), render: (r) => badge(t("crm.seg." + r.segment), r.segment === "enterprise" ? "b-violet" : r.segment === "individual" ? "b-muted" : "b-cyan") },
      { label: t("crm.f.owner"), render: (r) => esc(dn(r.owner) || "—") },
      { label: t("crm.f.phone"), render: (r) => '<span class="num small">' + esc(r.phone || "—") + "</span>" },
      { label: t("crm.f.value"), align: "end", render: (r) => '<span class="num">' + fmtMoney(r.value) + "</span>" },
      { label: t("crm.f.since"), render: (r) => '<span class="small muted">' + esc(fmtDate(r.since)) + "</span>" },
      { label: t("common.actions"), align: "end", render: (r) => rowActions("customers", r.id) }
    ], rows, { empty: t("crm.empty_customers"), icon: "users" });
    return head + toolbar + '<div class="card card-tight">' + body + "</div>";
  }

  const open = d.leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const weighted = open.reduce((a, b) => a + Number(b.value || 0) * (Number(b.probability || 0) / 100), 0);
  const total = open.reduce((a, b) => a + Number(b.value || 0), 0);
  const cols = STAGES.map((s) => {
    const items = d.leads.filter((l) => l.stage === s && (!q || (l.name + " " + (l.company || "")).toLowerCase().includes(q)));
    const val = items.reduce((a, b) => a + Number(b.value || 0), 0);
    return '<div class="kcol" data-stage="' + s + '"><div class="kcol-h"><span>' + esc(t("crm.stage." + s)) + '<span class="count">' + items.length + "</span></span>" +
      '<span class="small muted num">' + fmtMoney(val, true) + "</span></div>" +
      (items.length ? items.map((l) => {
        const idx = STAGES.indexOf(l.stage);
        return '<div class="kcard"><div class="kc-title">' + esc(pick(l, "name")) + '</div><div class="small muted">' + esc(l.company || "") + "</div>" +
          '<div class="kc-meta"><span class="kc-val num">' + fmtMoney(l.value, true) + "</span>" + badge(l.probability + "%", "b-cyan") +
          '<span class="nowrap">' + esc(fmtDate(l.due)) + "</span></div>" +
          '<div class="kc-actions">' +
          (idx > 0 ? '<button class="btn-quiet" data-act="stage" data-id="' + l.id + '" data-dir="-1" title="' + esc(t("crm.regress")) + '">' + icon("chevronLeft", 14) + "</button>" : "") +
          (idx < STAGES.length - 1 ? '<button class="btn-quiet" data-act="stage" data-id="' + l.id + '" data-dir="1" title="' + esc(t("crm.advance")) + '">' + icon("chevronRight", 14) + "</button>" : "") +
          '<button class="btn-quiet" data-act="edit" data-schema="leads" data-id="' + l.id + '" aria-label="' + esc(t("common.edit")) + '" title="' + esc(t("common.edit")) + '">' + icon("edit", 14) + "</button>" +
          '<button class="btn-quiet" data-act="del" data-schema="leads" data-id="' + l.id + '" aria-label="' + esc(t("common.delete")) + '" title="' + esc(t("common.delete")) + '">' + icon("trash", 14) + "</button>" +
          "</div></div>";
      }).join("") : '<div class="small muted" style="padding:10px 4px">' + esc(t("common.no_data")) + "</div>") + "</div>";
  }).join("");

  return head + toolbar +
    '<div class="grid g2" style="margin-bottom:16px">' +
      card(t("dash.kpi.pipeline"), t("crm.weighted_sub"), '<div class="row-between" style="align-items:flex-end;gap:20px"><div><div class="small muted">' + esc(t("dash.kpi.pipeline")) + '</div><div class="big-num num">' + fmtMoney(total, true) + "</div></div>" +
        '<div style="text-align:end"><div class="small muted">' + esc(t("crm.weighted")) + '</div><div class="big-num num" style="color:#67E5F7">' + fmtMoney(weighted, true) + "</div></div></div>") +
      card(t("crm.leads"), "", '<div class="row" style="gap:16px;flex-wrap:wrap">' + STAGES.map((s) => {
        const n = d.leads.filter((l) => l.stage === s).length;
        return '<div style="min-width:74px"><div class="small muted">' + esc(t("crm.stage." + s)) + '</div><div class="num" style="font-size:20px;font-weight:700">' + n + "</div></div>";
      }).join("") + "</div>") +
    "</div>" +
    '<div class="kanban">' + cols + "</div>";
}

function viewProjects(id, tab) {
  const d = DB.data;
  if (!id) {
    const rows = d.projects.map((p) => {
      const pr = projectProgress(p);
      const days = daysBetween(todayISO(), p.end);
      return '<a class="card" href="#/projects/' + p.id + '" style="display:block">' +
        '<div class="row-between" style="align-items:flex-start"><div><div class="card-title">' + esc(pick(p, "name")) + '</div><div class="card-sub">' + esc(dn(p.client) || "") + "</div></div>" +
        badge(t("proj.status." + p.status), PROJ_BADGE[p.status]) + "</div>" +
        '<div style="margin-top:16px">' + progressBar(pr.pct, p.status === "at_risk") + '<div class="row-between small muted" style="margin-top:7px"><span>' + pr.done + "/" + pr.total + " " + esc(t("proj.tasks_done")) + "</span><b>" + pr.pct + "%</b></div></div>" +
        '<div class="row-between small muted" style="margin-top:12px"><span>' + esc(t("proj.f.budget")) + ": <b class=\"num\">" + fmtMoney(p.budget, true) + "</b></span>" +
        '<span class="' + (days < 0 ? "trend-down" : "") + '">' + (days < 0 ? esc(t("common.overdue")) : days + " " + esc(t("proj.days_left"))) + "</span></div>" +
        "</a>";
    }).join("");
    return '<div class="page-head"><div><h1>' + esc(t("proj.title")) + '</h1><p class="sub">' + esc(t("proj.sub")) + "</p></div>" +
      '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="projects">' + icon("plus", 16) + esc(t("proj.new")) + "</button></div></div>" +
      (d.projects.length ? '<div class="grid g3">' + rows + "</div>" : emptyState(t("proj.empty"), "", "folder"));
  }

  const p = d.projects.find((x) => x.id === id);
  if (!p) return emptyState(t("common.no_data"), "", "folder");
  const pr = projectProgress(p);
  const ts = d.tasks.filter((x) => x.projectId === p.id);
  const t2 = tab === "gantt" ? "gantt" : tab === "tasks" ? "tasks" : tab === "schedule" ? "schedule" : "overview";
  const budgetPct = p.budget ? Math.round((Number(p.spent || 0) / Number(p.budget)) * 100) : 0;

  const head = '<div class="crumbs"><a href="#/projects">' + esc(t("proj.list")) + "</a>" + icon("chevronLeft", 12) + esc(pick(p, "name")) + "</div>" +
    '<div class="page-head"><div><h1>' + esc(pick(p, "name")) + '</h1><p class="sub">' + esc(dn(p.client) || "") + " · " + esc(dn(p.manager) || "") + "</p></div>" +
    '<div class="page-actions">' + badge(t("proj.status." + p.status), PROJ_BADGE[p.status]) +
    '<button class="btn btn-ghost" data-act="edit" data-schema="projects" data-id="' + p.id + '">' + icon("edit", 15) + esc(t("common.edit")) + "</button>" +
    '<button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 15) + esc(t("task.new")) + "</button></div></div>";

  const tabs = '<div class="tabs" style="margin-bottom:16px">' +
    [["overview", "proj.tab.overview"], ["gantt", "proj.tab.gantt"], ["schedule", "proj.tab.schedule"], ["tasks", "proj.tab.tasks"]].map((x) =>
      '<a class="tab' + (t2 === x[0] ? " is-active" : "") + '" href="#/projects/' + p.id + "/" + x[0] + '">' + esc(t(x[1])) + "</a>").join("") + "</div>";

  if (t2 === "overview") {
    const statusCounts = ["todo", "doing", "review", "done"].map((s) => ({ label: t("task.status." + s), value: ts.filter((x) => x.status === s).length, color: { todo: "#8490A8", doing: "#4C8DF6", review: "#7545E8", done: "#25C08A" }[s] }));
    return head + tabs + '<div class="grid g4">' +
      kpi(t("proj.budget_used"), fmtMoney(p.spent, true), fmtMoney(p.budget, true)) +
      kpi(t("proj.tasks_done"), pr.done + " / " + pr.total, pr.pct + "%") +
      kpi(t("proj.days_left"), String(Math.max(0, daysBetween(todayISO(), p.end)))) +
      kpi(t("common.progress"), pr.pct + "%", "") + "</div>" +
      '<div class="grid g2" style="margin-top:16px">' +
      card(t("proj.budget_used"), t("proj.f.start") + " " + fmtDate(p.start) + " → " + fmtDate(p.end),
        '<div class="row-between small" style="margin-bottom:8px"><span class="muted">' + fmtMoney(p.spent, true) + " / " + fmtMoney(p.budget, true) + '</span><b>' + budgetPct + "%</b></div>" +
        progressBar(budgetPct, budgetPct > 90) +
        '<div class="stack" style="gap:9px;margin-top:18px">' +
        '<div class="row-between small"><span class="muted">' + esc(t("proj.f.client")) + "</span><b>" + esc(dn(p.client) || "—") + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("proj.f.manager")) + "</span><b>" + esc(dn(p.manager) || "—") + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("common.due")) + "</span><b>" + esc(fmtDate(p.end)) + "</b></div></div>") +
      card(t("dash.chart.tasks"), "", '<div class="row" style="gap:18px;flex-wrap:wrap"><div>' + donutChart(statusCounts, { size: 140, center: String(ts.length), sub: L("مهمة", "tasks") }) + "</div>" +
        '<div class="stack" style="gap:7px;flex:1 1 110px">' + statusCounts.map((s) => '<div class="row-between small"><span>' + esc(s.label) + '</span><b class="num">' + s.value + "</b></div>").join("") + "</div></div>") +
      "</div>";
  }

  if (t2 === "gantt") {
    if (!ts.length) return head + tabs + emptyState(t("proj.no_tasks"), "", "calendar");
    const min = ts.reduce((m, x) => ((x.start || x.due) < m ? x.start || x.due : m), ts[0].start || ts[0].due);
    const max = ts.reduce((m, x) => (x.due > m ? x.due : m), ts[0].due);
    const span = Math.max(1, daysBetween(min, max));
    const rows = ts.slice().sort((a, b) => (a.start || a.due).localeCompare(b.start || b.due)).map((x) => {
      const s = daysBetween(min, x.start || x.due), e = daysBetween(min, x.due);
      const left = (s / span) * 100, width = Math.max(2, ((e - s) / span) * 100);
      const late = x.due < todayISO() && x.status !== "done";
      const cls = late ? " crit" : x.status === "done" ? " done" : "";
      return '<div class="gantt-row"><div class="gantt-label" title="' + esc(x.title) + '">' + esc(x.title) + '</div><div class="gantt-track">' +
        '<div class="gantt-bar' + cls + '" style="inset-inline-start:' + left.toFixed(2) + "%;width:" + width.toFixed(2) + '%" title="' + esc(fmtDate(x.start || x.due) + " → " + fmtDate(x.due)) + '"></div></div></div>';
    }).join("");
    return head + tabs + card(t("proj.tab.gantt"), t("proj.gantt_note"),
      '<div class="gantt-scale"><span>' + esc(fmtDate(min)) + "</span><span>" + esc(fmtDate(max)) + "</span></div>" + '<div class="gantt"><div class="gantt-inner">' + rows + "</div></div>");
  }

  if (t2 === "schedule") {
    const sc = scheduleProject(p.id);
    if (!sc.ok) {
      return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"),
        '<div class="stack" style="gap:8px"><b class="small">' + esc(t("proj.sched.cycle")) + "</b>" +
        '<div class="small muted">' + sc.stuck.map(function (x) { return esc(x); }).join(" · ") + "</div></div>");
    }
    const linked = sc.rows.filter(function (r) { return r.deps > 0; }).length;
    if (!linked) return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"), emptyState(t("proj.sched.empty"), "", "calendar"));
    const rowsHtml = sc.rows.map(function (r) {
      return '<div class="row-between" style="gap:10px;padding:9px 0;border-bottom:1px solid var(--line)">' +
        '<div style="min-width:0"><div class="small"><b>' + esc(r.title) + "</b>" +
        (r.critical ? ' <span class="badge b-warn">' + esc(t("proj.sched.critical")) + "</span>" : "") + "</div>" +
        '<div class="small muted">' + esc(fmtDate(r.esDate)) + " → " + esc(fmtDate(r.efDate)) + " · " + r.deps + " " + esc(t("proj.sched.deps")) + "</div></div>" +
        '<div class="small num" style="white-space:nowrap;text-align:end">' + r.days + " " + esc(t("proj.sched.days")) +
        "<br>" + esc(t("proj.sched.slack")) + " " + r.slack + "</div></div>";
    }).join("");
    const sum = '<div class="row-between small" style="margin-bottom:6px"><span class="muted">' + esc(t("proj.sched.duration")) +
      '</span><b class="num">' + sc.total + " " + esc(t("proj.sched.days")) + "</b></div>" +
      '<div class="row-between small"><span class="muted">' + esc(t("proj.sched.critical")) + "</span><b>" +
      sc.critical.length + " / " + sc.rows.length + "</b></div>";
    return head + tabs + card(t("proj.sched.title"), t("proj.sched.note"), sum + '<div style="margin-top:14px">' + rowsHtml + "</div>");
  }

  const rows = ts.map((x) => ({
    id: x.id, title: x.title, assignee: x.assignee, due: x.due, status: x.status, priority: x.priority
  }));
  return head + tabs + '<div class="card card-tight">' + dataTable([
    { label: t("task.f.title"), render: (r) => '<div class="cell-main">' + esc(r.title) + '</div><div class="cell-sub">' + esc(fmtDate(r.due)) + "</div>" },
    { label: t("task.f.assignee"), render: (r) => esc(dn(r.assignee) || "—") },
    { label: t("task.f.priority"), render: (r) => badge(t("task.pri." + r.priority), PRI_BADGE[r.priority]) },
    { label: t("task.f.status"), render: (r) => badge(t("task.status." + r.status), TASK_BADGE[r.status]) },
    { label: t("common.actions"), align: "end", render: (r) => rowActions("tasks", r.id) }
  ], rows, { empty: t("proj.no_tasks"), icon: "check" }) + "</div>";
}

function viewTasks() {
  const d = DB.data; const today = todayISO();
  let rows = d.tasks.slice();
  if (UI.taskQ) { const q = UI.taskQ.toLowerCase(); rows = rows.filter((x) => (x.title + " " + (x.assignee || "")).toLowerCase().includes(q)); }
  if (UI.taskStatus !== "all") rows = rows.filter((x) => x.status === UI.taskStatus);
  if (UI.taskPriority !== "all") rows = rows.filter((x) => x.priority === UI.taskPriority);
  if (UI.taskProject !== "all") rows = rows.filter((x) => x.projectId === UI.taskProject);
  if (UI.taskOverdue) rows = rows.filter((x) => x.due < today && x.status !== "done");
  rows.sort((a, b) => (a.due || "").localeCompare(b.due || ""));
  const st = taskStats();

  const projOptions = [["all", t("common.all")]].concat(d.projects.map((p) => [p.id, pick(p, "name")]));
  const toolbar = '<div class="toolbar">' +
    '<input class="input search-input" id="taskQ" placeholder="' + esc(t("common.search")) + '" value="' + esc(UI.taskQ) + '">' +
    '<select class="select" id="taskStatus" aria-label="' + esc(t("task.f.status")) + '"><option value="all">' + esc(t("common.all")) + "</option>" +
      ["todo", "doing", "review", "done"].map((s) => '<option value="' + s + '"' + (UI.taskStatus === s ? " selected" : "") + ">" + esc(t("task.status." + s)) + "</option>").join("") + "</select>" +
    '<select class="select" id="taskPriority" aria-label="' + esc(t("task.f.priority")) + '"><option value="all">' + esc(t("common.all")) + "</option>" +
      ["urgent", "high", "medium", "low"].map((s) => '<option value="' + s + '"' + (UI.taskPriority === s ? " selected" : "") + ">" + esc(t("task.pri." + s)) + "</option>").join("") + "</select>" +
    '<select class="select" id="taskProject" aria-label="' + esc(t("task.f.project")) + '">' + projOptions.map((o) => '<option value="' + esc(o[0]) + '"' + (UI.taskProject === o[0] ? " selected" : "") + ">" + esc(o[1]) + "</option>").join("") + "</select>" +
    '<button class="chip' + (UI.taskOverdue ? " is-active" : "") + '" data-act="toggleOverdue">' + icon("clock", 14) + esc(t("task.overdue_only")) + "</button>" +
    '<div class="spacer"></div><span class="small muted">' + esc(t("common.showing")) + " " + rows.length + " / " + d.tasks.length + "</span></div>";

  const body = dataTable([
    { label: t("task.f.title"), render: (r) => {
        const proj = d.projects.find((p) => p.id === r.projectId);
        const late = r.due < today && r.status !== "done";
        return '<div class="cell-main">' + esc(r.title) + "</div><div class=\"cell-sub\">" + esc(proj ? pick(proj, "name") : L("بدون مشروع", "No project")) +
          (late ? ' <span class="badge b-danger" style="margin-inline-start:6px">' + esc(t("common.overdue")) + "</span>" : "") + "</div>";
      } },
    { label: t("task.f.assignee"), render: (r) => esc(dn(r.assignee) || "—") },
    { label: t("task.f.due"), render: (r) => '<span class="small' + (r.due < today && r.status !== "done" ? " trend-down" : " muted") + '">' + esc(fmtDate(r.due)) + "</span>" },
    { label: t("task.f.priority"), render: (r) => badge(t("task.pri." + r.priority), PRI_BADGE[r.priority]) },
    { label: t("task.f.status"), render: (r) => '<select class="select" style="height:32px;padding:4px 26px 4px 10px;font-size:12px;max-width:130px" aria-label="' + esc(t("task.f.status") + ": " + r.title) + '" data-act="taskStatus" data-id="' + r.id + '">' +
        ["todo", "doing", "review", "done"].map((s) => '<option value="' + s + '"' + (r.status === s ? " selected" : "") + ">" + esc(t("task.status." + s)) + "</option>").join("") + "</select>" },
    { label: t("common.actions"), align: "end", render: (r) => rowActions("tasks", r.id) }
  ], rows, { empty: t("task.empty"), icon: "check" });

  return '<div class="page-head"><div><h1>' + esc(t("task.title")) + '</h1><p class="sub">' + esc(t("task.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="tasks">' + icon("plus", 16) + esc(t("task.new")) + "</button></div></div>" +
    '<div class="grid g3" style="margin-bottom:16px">' +
      kpi(t("task.count_open"), String(st.open), L("من " + st.total, "of " + st.total)) +
      kpi(t("task.count_late"), '<span style="color:' + (st.overdue ? "#FF8A93" : "inherit") + '">' + st.overdue + "</span>", "") +
      kpi(t("task.count_done"), String(st.done), L("إنجاز " + (st.total ? Math.round((st.done / st.total) * 100) : 0) + "%", Math.round(st.total ? (st.done / st.total) * 100 : 0) + "% complete")) +
    "</div>" + toolbar + '<div class="card card-tight">' + body + "</div>";
}

/* ---- app4.js ---- */
function habitStreak(h) {
  let n = 0; const d = new Date();
  for (;;) {
    const p = (x) => String(x).padStart(2, "0");
    const key = d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    if ((h.logs || []).indexOf(key) > -1) { n++; d.setDate(d.getDate() - 1); } else break;
    if (n > 400) break;
  }
  return n;
}
function lastDays(count) {
  const out = []; const d = new Date();
  for (let i = count - 1; i >= 0; i--) { const x = new Date(d); x.setDate(x.getDate() - i); const p = (n) => String(n).padStart(2, "0"); out.push(x.getFullYear() + "-" + p(x.getMonth() + 1) + "-" + p(x.getDate())); }
  return out;
}

function viewSettings() {
  const d = DB.data;
  const counts = [["customers", "crm.customers"], ["leads", "crm.leads"], ["projects", "proj.list"], ["tasks", "nav.tasks"], ["invoices", "fin.tab.invoices"], ["expenses", "fin.tab.expenses"], ["employees", "nav.hr"], ["inventory", "nav.inventory"]];
  return '<div class="page-head"><div><h1>' + esc(t("set.title")) + '</h1><p class="sub">' + esc(t("set.sub")) + "</p></div></div>" +
    '<div class="grid g2">' +
      card(t("set.appearance"), "", '<div class="stack" style="gap:14px">' +
        '<div><div class="label" style="margin-bottom:7px">' + esc(t("common.language")) + '</div><div class="row">' +
          '<button class="chip' + (APP.lang === "ar" ? " is-active" : "") + '" data-act="setlang" data-v="ar">العربية</button>' +
          '<button class="chip' + (APP.lang === "en" ? " is-active" : "") + '" data-act="setlang" data-v="en">English</button></div></div>' +
        '<div><div class="label" style="margin-bottom:7px">' + esc(t("common.theme")) + '</div><div class="row">' +
          '<button class="chip' + (APP.theme === "dark" ? " is-active" : "") + '" data-act="settheme" data-v="dark">' + icon("moon", 14) + esc(t("common.dark")) + "</button>" +
          '<button class="chip' + (APP.theme === "light" ? " is-active" : "") + '" data-act="settheme" data-v="light">' + icon("sun", 14) + esc(t("common.light")) + "</button></div></div>" +
      "</div>") +
      card(t("set.data"), t("set.data_sub"), '<div class="stack" style="gap:10px">' +
        '<div class="row-between small"><span class="muted">' + esc(t("set.storage")) + '</span><b dir="ltr">' + NF1.format(DB.bytes() / 1024) + " KB</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.engine")) + '</span><b dir="ltr">' + esc(DB.storageLabel()) + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.tenant")) + '</span><b dir="ltr">' + esc(Tenancy.company.id) + " · " + esc(Tenancy.roles[Tenancy.role()][APP.lang]) + "</b></div>" +
        '<div class="row-between small"><span class="muted">' + esc(t("set.counts")) + '</span><b>' + (d.customers.length + d.leads.length + d.projects.length + d.tasks.length + d.invoices.length + d.expenses.length + d.employees.length + d.inventory.length) + "</b></div>" +
        '<div class="row" style="gap:9px;margin-top:6px;flex-wrap:wrap"><button class="btn btn-ghost btn-sm" data-act="export">' + icon("download", 15) + esc(t("common.export")) + "</button>" +
        '<label class="btn btn-ghost btn-sm" for="importFile" style="cursor:pointer">' + icon("download", 15) + esc(t("set.import")) + "</label>" +
        '<input id="importFile" type="file" accept="application/json,.json" style="display:none">' +
        '<button class="btn btn-danger btn-sm" data-act="resetdemo">' + esc(t("common.reset_demo")) + "</button></div>" +
        '<div class="note" style="margin-top:12px">' + icon("info", 15) + "<span>" + esc(t("set.share_note")) + "</span></div>" +
        '<div class="note" style="margin-top:8px">' + icon("shield", 15) + "<span>" + esc(t("set.recover_note")) + "</span></div>" +
      "</div>") +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(t("set.counts"), "", '<div class="stack" style="gap:8px">' + counts.map((c) =>
        '<div class="row-between small"><span class="muted">' + esc(t(c[1])) + '</span><b class="num">' + d[c[0]].length + "</b></div>").join("") + "</div>") +
      card(t("set.about"), "", '<p class="small muted" style="line-height:1.75">' + esc(t("set.about_txt")) + "</p>" +
        '<div class="note" style="margin-top:12px">' + icon("shield", 15) + "<span>" + esc(t("app.demo_notice")) + "</span></div>") +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("set.arch"), "", '<p class="small muted" style="line-height:1.75">' + esc(t("set.arch_txt")) + "</p>" +
      '<div class="stack" style="gap:8px;margin-top:12px">' + ["set.arch_l1", "set.arch_l2", "set.arch_l3", "set.arch_l4"].map((k) =>
        '<div class="row" style="gap:9px;align-items:flex-start;font-size:12.5px;color:var(--text-soft)"><span style="color:var(--cyan)">' + icon("chevronLeft", 14) + "</span><span>" + esc(t(k)) + "</span></div>").join("") + "</div>") + "</div>" + lockCard();
}

function lockCard() {
  const on = typeof DB !== "undefined" && DB.lockOn;
  const sup = typeof CRYPTOX !== "undefined" && CRYPTOX.available();
  const body = !sup
    ? '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("المتصفح ده مش بيدعم تشفير البيانات.", "This browser does not offer encryption.")) + "</span></div>"
    : on
      ? '<div class="note">' + icon("lock", 15) + "<span>" + esc(L("القفل شغال: كل اللي بيتكتب على الجهاز مشفّر بكلمة سرك.", "The lock is on: everything written to this device is encrypted with your passphrase.")) + "</span></div>" +
        '<div class="field" style="margin-top:10px;max-width:280px"><label for="lockOffPass">' + esc(L("كلمة السر الحالية", "Current passphrase")) + '</label><input class="input" id="lockOffPass" type="password" autocomplete="current-password"></div>' +
        '<button class="btn btn-ghost" style="margin-top:10px" data-act="lock-off">' + esc(L("شيل القفل", "Remove the lock")) + "</button>"
      : '<div class="note warn">' + icon("alert", 15) + "<span>" + esc(L("لو نسيت كلمة السر مفيش طريقة تفتح البيانات. صدّر نسخة احتياطية الأول. وتشغيل القفل بيمسح النسخ المحلية اللي في المتصفح.", "A forgotten passphrase cannot be recovered. Export a backup first. Turning the lock on clears the plaintext recovery snapshots kept in this browser.")) + "</span></div>" +
        '<div class="field" style="margin-top:10px;max-width:280px"><label for="lockOnPass">' + esc(L("كلمة سر جديدة (٦ حروف على الأقل)", "New passphrase (6 characters or more)")) + '</label><input class="input" id="lockOnPass" type="password" autocomplete="new-password"></div>' +
        '<div class="field" style="margin-top:8px;max-width:280px"><label for="lockOnPass2">' + esc(L("تأكيدها", "Confirm it")) + '</label><input class="input" id="lockOnPass2" type="password" autocomplete="new-password"></div>' +
        '<button class="btn btn-primary" style="margin-top:10px" data-act="lock-on">' + esc(L("شغّل القفل", "Turn the lock on")) + "</button>";
  return '<div style="margin-top:16px">' + card(L("قفل البيانات", "Data lock"),
    L("بياناتك بتتخزن على جهازك. القفل بيشفّرها بكلمة سر انت اللي تختارها، ومفيش نسخة منها على أي سيرفر.", "Your data is stored on this device. The lock encrypts it with a passphrase you choose, and no copy of it exists on any server."),
    body) + "</div>";
}

function searchAll(q) {
  const s = q.toLowerCase(); const d = DB.data; const out = [];
  const push = (group, items, hrefBase) => { if (items.length) out.push({ group, items: items.slice(0, 5), hrefBase }); };
  push(t("crm.tab.customers"), d.customers.filter((c) => (c.name + " " + (c.nameEn || "") + " " + (c.company || "")).toLowerCase().includes(s)).map((c) => ({ label: pick(c, "name"), sub: c.company || "", href: "#/crm/customers" })));
  push(t("crm.tab.leads"), d.leads.filter((c) => (c.name + " " + (c.company || "")).toLowerCase().includes(s)).map((c) => ({ label: pick(c, "name"), sub: fmtMoney(c.value, true), href: "#/crm/leads" })));
  push(t("proj.list"), d.projects.filter((p) => (p.name + " " + (p.nameEn || "") + " " + (p.client || "")).toLowerCase().includes(s)).map((p) => ({ label: pick(p, "name"), sub: p.client || "", href: "#/projects/" + p.id })));
  push(t("nav.tasks"), d.tasks.filter((x) => (x.title + " " + (x.assignee || "")).toLowerCase().includes(s)).map((x) => ({ label: x.title, sub: fmtDate(x.due), href: "#/tasks" })));
  push(t("fin.tab.invoices"), d.invoices.filter((i) => (i.number + " " + i.customer).toLowerCase().includes(s)).map((i) => ({ label: i.number, sub: i.customer + " · " + fmtMoney(i.amount, true), href: "#/finance/invoices" })));
  push(t("nav.hr"), d.employees.filter((e) => (e.name + " " + (e.nameEn || "") + " " + (e.role || "")).toLowerCase().includes(s)).map((e) => ({ label: pick(e, "name"), sub: e.role || "", href: "#/hr" })));
  push(t("nav.knowledge"), (d.notes || []).filter((n) => ((n.title || "") + " " + (n.body || "") + " " + (n.tags || "")).toLowerCase().includes(s)).map((n) => ({ label: n.title, sub: (n.tags || ""), href: "#/knowledge" })));
  push(t("nav.docs"), (d.docfiles || []).filter((f) => ((f.name || "") + " " + (f.text || "")).toLowerCase().includes(s)).map((f) => ({ label: f.name, sub: (f.kind || "") + " · " + Math.round((f.chars || 0) / 1024 * 10) / 10 + " KB", href: "#/docs" })), "#/docs");
  push(t("nav.inventory"), d.inventory.filter((i) => (i.name + " " + (i.nameEn || "") + " " + (i.sku || "")).toLowerCase().includes(s)).map((i) => ({ label: pick(i, "name"), sub: i.sku || "", href: "#/inventory" })));
  return out;
}
function renderSearch(q) {
  const box = document.getElementById("gresults");
  if (!box) return;
  if (q.length < 2) { box.classList.add("hide"); box.innerHTML = ""; return; }
  const groups = searchAll(q);
  box.classList.remove("hide");
  if (!groups.length) { box.innerHTML = '<div class="gr-group">' + esc(t("search.no_results")) + "</div>"; return; }
  box.innerHTML = groups.map((g) => '<div class="gr-group">' + esc(g.group) + "</div>" +
    g.items.map((it) => '<a href="' + it.href + '"><span class="muted">' + icon("chevronLeft", 13) + "</span><span class=\"grow\">" + esc(it.label) + '</span><span class="small muted">' + esc(it.sub || "") + "</span></a>").join("")).join("");
}
function renderBell() {
  const pop = document.getElementById("bellPop");
  const count = document.getElementById("bellCount");
  const items = notificationList();
  const unread = unreadNotifications();
  if (count) { count.textContent = String(unread); count.style.display = unread ? "grid" : "none"; }
  if (!pop) return;
  pop.innerHTML = '<div class="popover-h"><span>' + esc(t("top.notifications")) + '</span><span class="small muted">' + unread + "</span></div>" +
    '<div class="popover-list">' + (items.length ? items.map((n) =>
      '<a class="notif' + (n.read ? "" : " is-unread") + '" href="' + n.href + '" data-nid="' + n.id + '"><span class="ic" style="color:var(--warn)">' + icon(n.icon, 16) + '</span><span><div class="nt">' + esc(n.title) + '</div><div class="ns">' + esc(n.sub) + "</div></span></a>").join("")
      : '<div class="notif"><span class="ic" style="color:var(--muted)">' + icon("checkCircle", 16) + '</span><span><div class="nt">' + esc(t("top.no_notifications")) + '</div><div class="ns">' + esc(t("top.notifications_hint")) + "</div></span></div>") +
    "</div>";
}

const LAZY_BUNDLES = { or: "assets/app.or.js?v=86453c8a", ledger: "assets/app.ledger.js?v=e5276f89", hr: "assets/app.hr.js?v=5f6a7705", calendar: "assets/app.cal.js?v=fe5b55c5", automation: "assets/app.auto.js?v=bac7f2ed", risk: "assets/app.risk.js?v=b1a6388b", intel: "assets/app.intel.js?v=c1ac8a9f", twin: "assets/app.twin.js?v=95208382", continuity: "assets/app.continuity.js?v=ba0c7104", bi: "assets/app.bi.js?v=97865807", personal: "assets/app.personal.js?v=be5385b7", ai: "assets/app.ai.js?v=b34ca340", story: "assets/app.story.js?v=873ecf62", team: "assets/app.team.js?v=341e9ee6", pcal: "assets/app.pcal.js?v=18abe440", docs: "assets/app.docs.js?v=c8b415ee", companies: "assets/app.team.js?v=341e9ee6", search: "assets/app.search.js?v=2a2d69e9", notifications: "assets/app.notifications.js?v=7dc2b1d2", plans: "assets/app.plans.js?v=7994a16d", operations: "assets/app.operations.js?v=1eafcb4a", strategy: "assets/app.strategy.js?v=f923eefc", learning: "assets/app.learning.js?v=df9ab18d", holding: "assets/app.holding.js?v=5a38b74d", workflow: "assets/app.workflow.js?v=6cb37710", mining: "assets/app.mining.js?v=b76df98f", nlp: "assets/app.nlp.js?v=42b4c690", security: "assets/app.security.js?v=9598962b", finance: "assets/app.finance.js?v=a3c0c999", inventory: "assets/app.finance.js?v=a3c0c999", events: "assets/app.events.js?v=5b576d86", collab: "assets/app.collab.js?v=157c0e70", api: "assets/app.api.js?v=6e02754c", planner: "assets/app.planner.js?v=02ac1fd5", contracts: "assets/app.contracts.js?v=83fd57e1", quality: "assets/app.quality.js?v=27f19687", innovation: "assets/app.innovation.js?v=8d2002a6", procurement: "assets/app.procurement.js?v=29fdc49b", aior: "assets/app.aior.js?v=494be1e2", salesagent: "assets/app.sales.js?v=08ef1eea", knowledgeagent: "assets/app.knowledgeagent.js?v=4fda0b48", opsagent: "assets/app.opsagent.js?v=e2d792ce", portal: "assets/app.portal.js?v=15456c9b", integrations: "assets/app.integrations.js?v=bd1978fd", workforce: "assets/app.workforce.js?v=e74f3948", industry: "assets/app.industry.js?v=b26d708e", esg: "assets/app.esg.js?v=3d869caf", globalbi: "assets/app.globalbi.js?v=f989302d" };
const LAZY_LOADED = {};
function bundleReady(name) {
  if (!LAZY_BUNDLES[name] || LAZY_LOADED[name]) return true;
  const fn = name === "or" ? "viewOR" : name === "story" ? "viewStoryMode" : name === "bi" ? "viewBI" : name === "ai" ? "viewAI" : "view" + name.charAt(0).toUpperCase() + name.slice(1);
  return typeof window[fn] === "function";
}
const LAZY_WAITING = {};
function loadBundle(name, cb) {
  const src = LAZY_BUNDLES[name];
  if (LAZY_WAITING[src]) { LAZY_WAITING[src].push(cb); return; }
  LAZY_WAITING[src] = [cb];
  const done = () => { const q = LAZY_WAITING[src] || []; delete LAZY_WAITING[src]; q.forEach((f) => f()); };
  const el = document.createElement("script");
  el.src = src;
  el.onload = () => { Object.keys(LAZY_BUNDLES).forEach((k) => { if (LAZY_BUNDLES[k] === src) LAZY_LOADED[k] = true; }); done(); };
  el.onerror = () => { delete LAZY_WAITING[src]; toast(t("common.load_error"), "err"); };
  document.head.appendChild(el);
}
function viewKnowledge() {
  const q = (UI.knQ || "").toLowerCase();
  let notes = (DB.data.notes || []).slice();
  if (q) notes = notes.filter(function (n) { return ((n.title || "") + " " + (n.body || "") + " " + (n.tags || "") + " " + (n.link || "")).toLowerCase().indexOf(q) > -1; });
  notes.sort(function (a, b) { return String(b.updated || "").localeCompare(String(a.updated || "")); });
  const head = '<div class="page-head"><div><h1>' + esc(t("kn.title")) + '</h1><p class="sub">' + esc(t("kn.sub")) + "</p></div>" +
    '<div class="page-actions"><button class="btn btn-primary" data-act="new" data-schema="notes">' + icon("plus", 16) + esc(t("kn.new")) + "</button></div></div>";
  const toolbar = '<div class="toolbar"><input class="input search-input" id="knQ" placeholder="' + esc(t("kn.search")) + '" value="' + esc(UI.knQ || "") + '">' +
    '<div class="spacer"></div><span class="small muted">' + esc(notes.length + " " + t("kn.count")) + "</span></div>";
  const list = notes.length ? '<div class="grid g2">' + notes.map(function (n) {
    const tags = String(n.tags || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    return '<div class="card"><div class="row-between" style="gap:10px;align-items:flex-start"><div><div class="card-title">' + esc(n.title || "") + "</div>" +
      '<div class="card-sub">' + esc((n.link ? n.link + " · " : "") + fmtDate(n.updated)) + "</div></div>" +
      '<div class="t-actions">' + rowActions("notes", n.id) + "</div></div>" +
      '<p class="small" style="margin:10px 0 8px;color:var(--text-soft)">' + esc(String(n.body || "").slice(0, 220)) + "</p>" +
      (tags.length ? '<div class="row" style="gap:6px;flex-wrap:wrap">' + tags.map(function (x) { return '<span class="badge b-muted">' + esc(x) + "</span>"; }).join("") + "</div>" : "") +
      "</div>";
  }).join("") + "</div>" : emptyState(t("kn.empty"), t("kn.sub"), "book");
  return head + toolbar + list;
}
function resetCompanyIdentity() {
  if (!DB.data) return;
  const c = DB.data.company || {};
  DB.data.company = { id: c.id || (typeof Tenancy !== "undefined" ? Tenancy.company.id : "cmp_nexora_001"), name: "NEXORA", nameEn: "NEXORA" };
  if (c.owner_id) DB.data.company.owner_id = c.owner_id;
  if (typeof DB.registerActive === "function") DB.registerActive();
}

function renderPage(focusId) {
  const r = route();
  if (!bundleReady(r.name)) {
    const host = document.getElementById("page");
    if (host) host.innerHTML = '<div class="modnote modnote-server">' + icon("info", 14) + "<b>" + esc(t("common.loading")) + "</b></div>";
    loadBundle(r.name, () => renderPage(focusId));
    return;
  }
  const views = {
    dashboard: viewDashboard, crm: () => (r.p1 === "customer" ? viewCustomer(r.p2) : viewCRM(r.p1)), projects: () => viewProjects(r.p1, r.p2),
    tasks: viewTasks, finance: () => (typeof viewFinance === "function" ? viewFinance(r.p1) : ""), hr: () => (typeof viewHR === "function" ? viewHR(r.p1) : ""), inventory: () => (typeof viewInventory === "function" ? viewInventory() : ""),
    or: () => viewOR(r.p1), personal: () => (typeof viewPersonal === "function" ? viewPersonal(r.p1) : ""),
    ai: () => (typeof viewAI === "function" ? viewAI() : ""), bi: () => (typeof viewBI === "function" ? viewBI() : ""), twin: () => (typeof viewTwin === "function" ? viewTwin() : ""), automation: () => (typeof viewAutomation === "function" ? viewAutomation() : ""), risk: () => (typeof viewRisk === "function" ? viewRisk() : ""), intel: () => (typeof viewIntel === "function" ? viewIntel() : ""), settings: viewSettings, calendar: () => (typeof viewCalendar === "function" ? viewCalendar() : ""), knowledge: viewKnowledge,
    story: () => (typeof viewStoryMode === "function" ? viewStoryMode() : ""),
    continuity: () => (typeof viewContinuity === "function" ? viewContinuity() : ""),
    team: () => (typeof viewTeam === "function" ? viewTeam() : ""),
    pcal: () => (typeof viewPcal === "function" ? viewPcal() : ""),
    docs: () => (typeof viewDocs === "function" ? viewDocs() : ""),
    companies: () => (typeof viewCompanies === "function" ? viewCompanies() : ""),
    search: () => (typeof viewSearch === "function" ? viewSearch() : ""),
    notifications: () => (typeof viewNotifications === "function" ? viewNotifications() : ""),
    plans: () => (typeof viewPlans === "function" ? viewPlans() : ""),
    operations: () => (typeof viewOperations === "function" ? viewOperations() : ""),
    strategy: () => (typeof viewStrategy === "function" ? viewStrategy() : ""),
    learning: () => (typeof viewLearning === "function" ? viewLearning() : ""),
    holding: () => (typeof viewHolding === "function" ? viewHolding() : ""),
    workflow: () => (typeof viewWorkflow === "function" ? viewWorkflow() : ""),
    events: () => (typeof viewEvents === "function" ? viewEvents() : ""),
    collab: () => (typeof viewCollab === "function" ? viewCollab() : ""),
    mining: () => (typeof viewMining === "function" ? viewMining() : ""),
    nlp: () => (typeof viewNlp === "function" ? viewNlp() : ""),
    security: () => (typeof viewSecurity === "function" ? viewSecurity() : ""),
    api: () => (typeof viewApi === "function" ? viewApi() : ""),
    planner: () => (typeof viewPlanner === "function" ? viewPlanner() : ""),
    contracts: () => (typeof viewContracts === "function" ? viewContracts() : ""),
    quality: () => (typeof viewQuality === "function" ? viewQuality() : ""),
    innovation: () => (typeof viewInnovation === "function" ? viewInnovation() : ""),
    procurement: () => (typeof viewProcurement === "function" ? viewProcurement() : ""),
    aior: () => (typeof viewAIOR === "function" ? viewAIOR() : ""),
    salesagent: () => (typeof viewSalesAgent === "function" ? viewSalesAgent() : ""),
    knowledgeagent: () => (typeof viewKnowledgeAgent === "function" ? viewKnowledgeAgent() : ""),
    opsagent: () => (typeof viewOpsAgent === "function" ? viewOpsAgent() : ""),
    portal: () => (typeof viewPortal === "function" ? viewPortal() : ""),
    integrations: () => (typeof viewIntegrations === "function" ? viewIntegrations() : ""),
    workforce: () => (typeof viewWorkforce === "function" ? viewWorkforce() : ""),
    industry: () => (typeof viewIndustry === "function" ? viewIndustry() : ""),
    esg: () => (typeof viewESG === "function" ? viewESG() : ""),
    globalbi: () => (typeof viewGlobalBI === "function" ? viewGlobalBI() : ""),
    ledger: () => (typeof viewLedger === "function" ? viewLedger(r.p1) : "")
  };
  const page = document.getElementById("page");
  if (!page) return;
  const planMods = (DB.data && DB.data.plan && DB.data.plan.modules) || null;
  if (planMods && planMods.indexOf(r.name) === -1) {
    page.innerHTML = '<div class="card" style="padding:18px;max-width:560px"><b>' + esc(L("الوحدة دي مش في خطتك", "This module is not in your plan")) +
      '</b><div class="small muted" style="margin-top:8px">' + esc(t("nav." + r.name)) +
      '</div><a class="btn btn-primary btn-sm" style="margin-top:12px;display:inline-block" href="#/plans">' + esc(L("شوف الخطط", "See plans")) + "</a></div>";
    document.querySelectorAll(".nav-item").forEach((a) => { const on = a.dataset.nav === r.name; a.classList.toggle("is-active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    return;
  }
  page.innerHTML = nxStarted() ? (nxStarted() === "demo" ? demoChip() : "") + (views[r.name] || viewDashboard)() : viewStart();
  const note = moduleNote(r.name);
  if (note) {
    const head = page.querySelector(".page-head");
    if (head) head.insertAdjacentHTML("afterend", note); else page.insertAdjacentHTML("afterbegin", note);
  }
  document.querySelectorAll(".nav-item").forEach((a) => { const on = a.dataset.nav === r.name; a.classList.toggle("is-active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
  renderBell();
  const side = document.getElementById("sidebar");
  if (side) side.classList.remove("open");
  const scrim = document.getElementById("scrim");
  if (scrim) scrim.classList.remove("open");
  if (focusId) {
    const el = document.getElementById(focusId);
    if (el && el.focus) { el.focus(); if (el.setSelectionRange && el.value != null) { const v = el.value; try { el.setSelectionRange(v.length, v.length); } catch (e) {} } }
  }
}

function setLang(v) {
  APP.lang = v; localStorage.setItem("nexora.lang", v); applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  renderPage();
}
function setTheme(v) {
  APP.theme = v; localStorage.setItem("nexora.theme", v); applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  renderPage();
}

document.addEventListener("click", (e) => {
  const tgt = e.target.closest("[data-act]");
  if (!tgt) { const pop = document.getElementById("bellPop"); if (pop && !e.target.closest(".bell")) pop.classList.add("hide"); return; }
  const act = tgt.dataset.act;
  if (act === "menu") { document.getElementById("sidebar").classList.add("open"); document.getElementById("scrim").classList.add("open"); }
  else if (act === "closemenu") { document.getElementById("sidebar").classList.remove("open"); document.getElementById("scrim").classList.remove("open"); }
  else if (act === "lang") setLang(APP.lang === "ar" ? "en" : "ar");
  else if (act === "theme") setTheme(APP.theme === "dark" ? "light" : "dark");
  else if (act === "setlang") setLang(tgt.dataset.v);
  else if (act === "settheme") setTheme(tgt.dataset.v);
  else if (act === "bell") { const pop = document.getElementById("bellPop"); pop.classList.toggle("hide"); renderBell(); }
  else if (act === "start-mine" || act === "start-demo") {
    if (act === "start-mine") { Tenancy.collections.forEach((c) => { if (Array.isArray(DB.data[c])) DB.data[c] = []; }); resetCompanyIdentity(); }
    nxStart(act === "start-demo" ? "demo" : "mine"); DB.flush(); renderPage();
  }
  else if (act === "demo-clear") confirmDialog(L("تمسح المثال؟", "Clear the sample?"), L("هيشيل بيانات المثال كلها ويرجّع اسم الشركة للاسم الافتراضي، ويسيب الإعدادات واللغة زي ما هي، وتقدر ترجّعه من الإعدادات في أي وقت.", "This removes the sample rows and puts the company name back to the default. Your settings and language stay as they are, and you can restore the sample from Settings at any time."), () => { Tenancy.collections.forEach((c) => { if (Array.isArray(DB.data[c])) DB.data[c] = []; }); resetCompanyIdentity(); nxStart("mine"); DB.flush(); toast(L("المنصة فاضية، ابدأ", "The platform is empty, go ahead")); renderPage(); });
  else if (act === "new") openRecordForm(tgt.dataset.schema);
  else if (act === "lock-unlock") {
    const box = document.getElementById("lockPass");
    const err = document.getElementById("lockErr");
    tgt.disabled = true;
    DB.unlock(box ? box.value : "").then(function (ok) {
      if (ok) { init(); return; }
      tgt.disabled = false;
      if (err) { err.textContent = L("كلمة السر غلط. مفيش حاجة اتغيرت.", "That passphrase is wrong. Nothing was changed."); err.style.display = "block"; }
      if (box) { box.value = ""; box.focus(); }
    });
  }
  else if (act === "lock-on") {
    const a = document.getElementById("lockOnPass"), b = document.getElementById("lockOnPass2");
    const v = a ? a.value : "", w = b ? b.value : "";
    if (v !== w) { toast(L("الكلمتين مش زي بعض.", "The two passphrases do not match."), "err"); return; }
    const chk = typeof CRYPTOX !== "undefined" ? CRYPTOX.checkPassphrase(v) : { ok: false, reason: "unsupported" };
    if (!chk.ok) { toast(chk.reason === "short" ? L("كلمة السر قصيرة: ٦ حروف على الأقل.", "Too short: 6 characters or more.") : L("اكتب كلمة سر.", "Type a passphrase."), "err"); return; }
    DB.setLock(v).then(function (r) {
      toast(r.ok ? L("القفل اتشغّل. البيانات على الجهاز بقت مشفّرة.", "The lock is on. What is stored on this device is encrypted now.") : L("القفل ما اتشغّلش. البيانات زي ما هي.", "The lock did not turn on. Your data is unchanged."), r.ok ? "ok" : "err");
      renderPage();
    });
  }
  else if (act === "lock-off") {
    const i2 = document.getElementById("lockOffPass");
    DB.removeLock(i2 ? i2.value : "").then(function (r) {
      toast(r.ok ? L("القفل اتشال. البيانات بقت في نص عادي على الجهاز.", "The lock is off. Data is stored in clear text again.") : L("كلمة السر غلط، القفل زي ما هو.", "Wrong passphrase; the lock stays on."), r.ok ? "ok" : "err");
      renderPage();
    });
  }
  else if (act === "edit") openRecordForm(tgt.dataset.schema, tgt.dataset.id);
  else if (act === "del") deleteRecord(tgt.dataset.schema, tgt.dataset.id);
  else if (act === "go") location.hash = tgt.dataset.href.replace(/^#/, "");
  else if (act === "pay") { if (!DB.allow("write")) return; DB.update("invoices", tgt.dataset.id, { status: "paid" }); toast(t("common.saved")); }
  else if (act === "po-draft") {
    const po = createPurchaseFromReorder();
    toast(po ? t("inv.po.title") + ": " + po.lines.length : t("inv.po.nothing"));
    renderPage();
  }
  else if (act === "po-receive") {
    const r = receivePurchase(tgt.dataset.id);
    toast(r.ok ? t("inv.po.received") : t("common.no_data"));
    renderPage();
  }
  else if (act === "hr-in") {
    const r = checkIn(tgt.dataset.id);
    toast(r.ok ? t("hr.att.checked_in") : t("hr.att." + (r.reason === "already" ? "already" : r.reason === "weekend" ? "weekend" : "fail")));
    renderPage();
  }
  else if (act === "hr-out") {
    const r = checkOut(tgt.dataset.id);
    toast(r.ok ? t("hr.att.checked_out") : t("hr.att.fail"));
    renderPage();
  }
  else if (act === "hr-leave") openRecordForm("leaves");
  else if (act === "hr-leave-ok" || act === "hr-leave-no") {
    const r = decideLeave(tgt.dataset.id, act === "hr-leave-ok" ? "approved" : "rejected");
    toast(r.ok ? (r.warn === "over" ? t("hr.lv.over") : t("common.saved")) : t("common.no_data"));
    renderPage();
  }
  else if (act === "stage") {
    if (!DB.allow("write")) return;
    const l = DB.data.leads.find((x) => x.id === tgt.dataset.id);
    const i = STAGES.indexOf(l.stage) + Number(tgt.dataset.dir);
    if (i >= 0 && i < STAGES.length) { DB.update("leads", l.id, { stage: STAGES[i], probability: STAGES[i] === "won" ? 100 : STAGES[i] === "lost" ? 0 : l.probability }); }
  }
  else if (act === "toggleOverdue") { UI.taskOverdue = !UI.taskOverdue; renderPage(); }
  else if (act === "calprev") { calShift(-1); renderPage(); }
  else if (act === "calnext") { calShift(1); renderPage(); }
  else if (act === "caltoday") { UI.calMonth = todayISO().slice(0, 7); UI.calDay = todayISO(); renderPage(); }
  else if (act === "calday") { UI.calDay = tgt.dataset.date; renderPage(); }
  else if (act === "cal-new") openRecordForm("appointments");
  else if (act === "cal-del") { removeAppointment(tgt.dataset.id); renderPage(); }
  else if (act === "orsolve") orSolve(tgt.dataset.tab);
  else if (act === "ptoggle") {
    const x = DB.personal.tasks.find((y) => y.id === tgt.dataset.id);
    x.done = !x.done; DB.flushPersonal();
  }
  else if (act === "habit") {
    const h = DB.personal.habits.find((y) => y.id === tgt.dataset.id);
    const d = tgt.dataset.date; h.logs = h.logs || [];
    const i = h.logs.indexOf(d);
    if (i > -1) h.logs.splice(i, 1); else h.logs.push(d);
    DB.flushPersonal();
  }
  else if (act === "goalinc") {
    const g = DB.personal.goals.find((y) => y.id === tgt.dataset.id);
    g.current = Number(g.current || 0) + 1; DB.flushPersonal();
  }
  else if (act === "savebudget") {
    const v = Number((document.getElementById("pbudget") || {}).value || 0);
    DB.personal.settings.budget = v; DB.flushPersonal(); toast(t("common.saved"));
  }
  else if (act === "aiask" || act === "aichip") {
    const inp = document.getElementById("aiq"); if (act === "aichip") inp.value = tgt.dataset.q;
    const box = document.getElementById("aiAnswer"); if (box) box.innerHTML = (typeof renderAnswer === "function" ? renderAnswer(answerQuery(inp.value)) : "") || '<p class="small muted">' + esc(L("اكتب سؤال.", "Type a question.")) + "</p>";
  }
  else if (act === "autotoggle") {
    const a = automationList().filter((x) => x.id === tgt.dataset.key)[0];
    setAutomation(tgt.dataset.key, !(a && a.enabled)); renderPage();
  }
  else if (act === "autorun") {
    const r = runAutomations();
    toast(r.rules ? L(r.created + " اتفتح، " + r.changed + " اتعدّل، " + r.skipped + " متكرر اتخطى", r.created + " created, " + r.changed + " changed, " + r.skipped + " already done") : L("مفيش قاعدة مفعّلة", "No rule is turned on"));
    renderPage();
  }
  else if (act === "export") {
    const blob = new Blob([DB.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "nexora-data-" + todayISO() + ".json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(t("common.export_done"));
  }
  else if (typeof window.nxAct === "function" && window.nxAct(act, tgt)) { /* a bundle owns this action */ }
  else if (act === "resetdemo") {
    confirmDialog(t("common.reset_demo"), t("common.reset_demo_q"), () => { if (!DB.reset()) return; toast(t("common.reset_done")); });
  }
});

document.addEventListener("click", (e) => {
  const sk = e.target.closest && e.target.closest("[data-act=skip]");
  if (sk) { e.preventDefault(); const m = document.getElementById("page"); if (m) m.focus(); }
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target && e.target.id === "aiq") { e.preventDefault(); const b = document.querySelector("[data-act=aiask]"); if (b) b.click(); }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  if (el.id === "importFile") {
    const f = el.files && el.files[0];
    if (!f) return;
    trackRead(readFileText(f).then((txt) => {
      const res = DB.importJSON(txt);
      if (res.reason !== "denied") toast(res.ok ? t("set.import_ok") : t("set.import_err"), res.ok ? "ok" : "err");
      if (res.ok) renderPage();
    }).catch(() => toast(t("set.import_err"), "err")));
    return;
  }
  if (el.dataset && el.dataset.act === "taskStatus") { if (!DB.allow("write")) { renderPage(); return; } DB.update("tasks", el.dataset.id, { status: el.value }); toast(t("common.saved")); return; }
  if (el.id === "taskStatus") { UI.taskStatus = el.value; renderPage(); return; }
  if (el.id === "taskPriority") { UI.taskPriority = el.value; renderPage(); return; }
  if (el.id === "taskProject") { UI.taskProject = el.value; renderPage(); return; }
});

document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "taskQ") { UI.taskQ = el.value; renderPage("taskQ"); }
  else if (el.id === "crmQ") { UI.crmQ = el.value; renderPage("crmQ"); }
  else if (el.id === "gsearch") { renderSearch(el.value); }
  else if (el.id === "knQ") { UI.knQ = el.value; renderPage("knQ"); }
  else if (el.id === "secQ") { UI.secQ = el.value; renderPage("secQ"); }
  else if (el.id && el.id.indexOf("twin_") === 0) { const o = document.getElementById("twinOut"); if (o && typeof twinOutHTML === "function") o.innerHTML = twinOutHTML(twinInputs()); }
});

function showLockScreen() {
  const root = document.getElementById("root");
  if (!root) return;
  root.innerHTML = '<div style="max-width:420px;margin:12vh auto;padding:0 16px">' +
    '<div class="card" style="padding:22px">' +
      '<div class="row" style="gap:9px;align-items:center;color:var(--cyan)">' + icon("lock", 18) +
        '<b style="color:var(--text)">' + esc(L("البيانات مقفولة", "Your data is locked")) + "</b></div>" +
      '<p class="small muted" style="margin-top:9px;line-height:1.7">' + esc(L("البيانات على الجهاز ده مشفّرة. اكتب كلمة السر عشان تفتحها.", "The data on this device is encrypted. Enter your passphrase to open it.")) + "</p>" +
      '<input class="input" id="lockPass" type="password" autocomplete="current-password" style="margin-top:12px" placeholder="' + esc(L("كلمة السر", "Passphrase")) + '" aria-label="' + esc(L("كلمة السر", "Passphrase")) + '">' +
      '<div id="lockErr" class="small" style="color:var(--danger);margin-top:9px;display:none"></div>' +
      '<button class="btn btn-primary" style="margin-top:12px;width:100%" data-act="lock-unlock">' + esc(L("افتح", "Unlock")) + "</button>" +
    "</div></div>";
  const i = document.getElementById("lockPass");
  if (i) i.focus();
}

async function init() {
  if (typeof DB.init === 'function' && !DB.pass) {
    try { await Promise.race([DB.init(), new Promise((r) => setTimeout(r, 2500))]); } catch (e) {}
  }
  if (DB.locked) { showLockScreen(); return; }
  if (!DB.data || !DB.data.customers) DB.load();
  if (typeof Tenancy !== "undefined" && Tenancy.applyRole) Tenancy.applyRole();
  DB.onDeny = () => toast(t("team.denied") + " (" + Tenancy.roles[Tenancy.role()][APP.lang] + ")", "err");
  applyTheme();
  document.getElementById("root").innerHTML = shellHTML();
  DB.on(() => renderPage());
  renderPage();
  window.addEventListener("hashchange", () => renderPage());
  const gs = document.getElementById("gsearch");
  if (gs) gs.addEventListener("keydown", (ev) => { if (ev.key === "Escape") { gs.blur(); renderSearch(""); } });
}
document.addEventListener("click", (e) => {
  const n = e.target.closest("[data-nid]");
  if (!n) return;
  if (markNotificationRead(n.dataset.nid)) renderBell();
});

document.addEventListener("DOMContentLoaded", init);

function viewCustomer(id) {
  const s = customer360(id);
  if (!s) return '<div class="page-head"><div><h1>' + esc(L("العميل مش موجود", "Customer not found")) + '</h1></div></div><a class="btn btn-ghost" href="#/crm/customers">' + esc(L("رجوع للعملاء", "Back to customers")) + "</a>";
  const c = s.customer; const today = todayISO();
  const list = (items, f) => items.length ? '<div class="stack" style="gap:9px">' + items.map(f).join("") + "</div>" : '<p class="small muted">' + esc(L("مفيش سجلات.", "No records.")) + "</p>";
  return '<div class="page-head"><div><h1>' + esc(pick(c, "name")) + '</h1><p class="sub">' + esc((c.company || "") + (c.email ? " · " + c.email : "") + (c.phone ? " · " + c.phone : "")) + "</p></div>" +
    '<a class="btn btn-ghost" href="#/crm/customers">' + esc(L("رجوع للعملاء", "Back to customers")) + "</a></div>" +
    '<div class="grid g4">' +
      kpi(L("إجمالي الفواتير", "Billed"), fmtMoney(s.billed, true), s.invoices.length + L(" فاتورة", " invoices")) +
      kpi(L("محصّل", "Paid"), fmtMoney(s.paid, true), "") +
      kpi(L("مستحق", "Outstanding"), fmtMoney(s.outstanding, true), L("منه متأخر: ", "overdue: ") + fmtMoney(s.overdue, true)) +
      kpi(L("مهام مفتوحة", "Open tasks"), String(s.openTasks), s.projects.length + L(" مشروع", " projects")) +
    "</div>" +
    '<div class="grid g2" style="margin-top:16px">' +
      card(t("fin.tab.invoices"), "", list(s.invoices, (i) => '<div class="row-between small"><span class="num">' + esc(i.number) + '</span><span class="muted">' + esc(fmtDate(i.due)) + '</span><b class="num">' + fmtMoney(i.amount) + "</b>" + badge(t("fin.inv." + (i.status !== "paid" && i.due < today ? "overdue" : i.status)), i.status === "paid" ? "b-ok" : (i.due < today ? "b-danger" : "b-warn")) + "</div>")) +
      card(t("proj.list"), "", list(s.projects, (p) => '<a class="row-between small" href="#/projects/' + p.id + '"><span>' + esc(pick(p, "name")) + '</span><span class="muted">' + fmtMoney(p.budget, true) + "</span></a>")) +
    "</div>" +
    '<div style="margin-top:16px">' + card(t("crm.tab.leads"), "", list(s.leads, (l) => '<div class="row-between small"><span>' + esc(pick(l, "name")) + '</span><b class="num">' + fmtMoney(l.value, true) + "</b></div>")) + "</div>";
}
