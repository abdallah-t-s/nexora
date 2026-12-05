/* ============ NEXORA charts: hand-built SVG, RTL aware, no dependencies ============ */
const PALETTE = ["#7545E8", "#00C9E8", "#25C08A", "#E8A93A", "#F0616D", "#4C8DF6", "#9F8BFF"];

function svgEl(w, h, inner, extra) {
  return '<svg viewBox="0 0 ' + w + " " + h + '" width="100%" height="' + h + '" preserveAspectRatio="none" ' +
    (extra || "") + ' role="img">' + inner + "</svg>";
}

/* Area + line chart. series: [{name, color, points:[numbers]}] labels: [] */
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

/* Grouped bar chart */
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

/* Donut. data: [{label, value, color}] */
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
