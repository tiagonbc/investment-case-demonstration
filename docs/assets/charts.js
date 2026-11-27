// Investment Case Studio - hand-written SVG charts. No dependencies.
// Palette validated with the dataviz validator (light surface, all pairs): blue #2a6fc0, orange #d4652a, teal #1f9e78.

export const C = {
  blue: '#2a6fc0', orange: '#d4652a', teal: '#1f9e78',
  ink: '#15181a', ink2: '#4b5559', mut: '#7a8589', grid: '#e6e9e1', axis: '#c9cec4', surface: '#ffffff',
  good: '#2f7d32', warn: '#a8670f', bad: '#b3261e', neutral: '#d9ddd4',
  // diverging: orange (below hurdle) - grey - blue (above hurdle)
  divNeg: ['#a94a17', '#d4652a', '#eb9d6e', '#f6cfb5'],
  divPos: ['#cfe0f5', '#8db6e6', '#4a87d1', '#1f569c'],
};

export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- number formats ----------
export const f = {
  money(v, d) {
    if (!Number.isFinite(v)) return '–';
    const a = Math.abs(v), s = v < 0 ? '−' : '';
    if (a >= 1e9) return s + '$' + (a / 1e9).toFixed(d ?? 2) + 'B';
    if (a >= 1e6) return s + '$' + (a / 1e6).toFixed(d ?? 1) + 'M';
    if (a >= 1e3) return s + '$' + (a / 1e3).toFixed(0) + 'K';
    return s + '$' + a.toFixed(0);
  },
  moneyS(v, d) { return (v > 0 ? '+' : '') + f.money(v, d); },
  pct(v, d = 1) { return Number.isFinite(v) ? (v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(d) + '%' : '–'; },
  pts(v, d = 1) { return Number.isFinite(v) ? (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100).toFixed(d) + ' pts' : '–'; },
  x(v, d = 2) { return Number.isFinite(v) ? v.toFixed(d) + '×' : '–'; },
  dollar(v) { return '$' + Math.round(v); },
  int(v) { return Math.round(v).toLocaleString('en-CA'); },
};
export function fmtBy(kind, v) {
  switch (kind) {
    case 'dollar': return f.dollar(v);
    case 'pct0': return f.pct(v, 0);
    case 'pct0s': return (v > 0 ? '+' : '') + f.pct(v, 0);
    case 'pct1': return f.pct(v, 1);
    case 'pct2': return f.pct(v, 2);
    case 'months': return Math.round(v) + (Math.round(v) === 1 ? ' month' : ' months');
    case 'money': return f.money(v, 2);
    case 'x2': return f.x(v);
    default: return String(v);
  }
}

export function niceTicks(lo, hi, n = 5) {
  const span = hi - lo || 1, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map(m => m * mag).find(s => s >= raw);
  const out = [];
  for (let v = Math.ceil(lo / step - 1e-9) * step; v <= hi + 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out;
}
const lin = (d0, d1, r0, r1) => v => r0 + (v - d0) / (d1 - d0 || 1) * (r1 - r0);

// ---------- tooltip ----------
let tipEl;
export function tip(html, ev) {
  tipEl = tipEl || document.getElementById('tip');
  if (!tipEl) return;
  if (!html) { tipEl.hidden = true; return; }
  tipEl.innerHTML = html; tipEl.hidden = false;
  const pad = 14, w = tipEl.offsetWidth, h = tipEl.offsetHeight;
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + w > window.innerWidth - 8) x = ev.clientX - w - pad;
  if (y + h > window.innerHeight - 8) y = ev.clientY - h - pad;
  tipEl.style.left = Math.max(8, x) + 'px'; tipEl.style.top = Math.max(8, y) + 'px';
}
function hoverRegions(svg, regions) {   // regions: [{x,y,w,h,html,onEnter?}]
  svg.addEventListener('mousemove', ev => {
    const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) * (svg.viewBox.baseVal.width / r.width), sy = (ev.clientY - r.top) * (svg.viewBox.baseVal.height / r.height);
    const hit = regions.find(g => sx >= g.x && sx <= g.x + g.w && sy >= g.y && sy <= g.y + g.h);
    svg.querySelectorAll('.hl').forEach(n => n.classList.remove('hl'));
    if (hit) { if (hit.id) svg.querySelectorAll(`[data-k="${hit.id}"]`).forEach(n => n.classList.add('hl')); tip(hit.html, ev); }
    else tip(null);
  });
  svg.addEventListener('mouseleave', () => { tip(null); svg.querySelectorAll('.hl').forEach(n => n.classList.remove('hl')); });
}
function mount(el, w, h, body, label) {
  el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label || '')}" style="display:block;max-width:100%;height:auto">${body}</svg>`;
  return el.querySelector('svg');
}
const width = (el, fallback = 640, min = 280) => Math.max(min, Math.round(el.clientWidth || el.parentElement?.clientWidth || fallback));

// Rounded-top bar path (4px data-end anchored to the baseline).
function barPath(x, y0, w, y1, r = 4) {
  const top = Math.min(y0, y1), bot = Math.max(y0, y1), h = bot - top;
  if (h < 0.5) return '';
  const rr = Math.min(r, w / 2, h);
  if (y1 < y0) return `M${x},${bot}V${top + rr}Q${x},${top} ${x + rr},${top}H${x + w - rr}Q${x + w},${top} ${x + w},${top + rr}V${bot}Z`;
  return `M${x},${top}V${bot - rr}Q${x},${bot} ${x + rr},${bot}H${x + w - rr}Q${x + w},${bot} ${x + w},${bot - rr}V${top}Z`;
}
function xAxis(ticks, sx, y, fmt, x0, x1) {
  return `<line x1="${x0}" x2="${x1}" y1="${y}" y2="${y}" stroke="${C.axis}"/>` + ticks.map(t => `<text x="${sx(t)}" y="${y + 16}" class="ax" text-anchor="middle">${esc(fmt(t))}</text>`).join('');
}
function yGrid(ticks, sy, x0, x1, fmt) {
  return ticks.map(t => `<line x1="${x0}" x2="${x1}" y1="${sy(t)}" y2="${sy(t)}" stroke="${C.grid}"/><text x="${x0 - 8}" y="${sy(t) + 4}" class="ax" text-anchor="end">${esc(fmt(t))}</text>`).join('');
}

// ---------- histogram with markers ----------
// opts: bins [{x0,x1,c,f}], fmt, markers [{x,label,color,dash}], split (value: bars below -> orange, above -> blue), height, dots [{x}] (last trial)
export function histogram(el, o) {
  const W = width(el), H = o.height || 260, m = { l: 44, r: 16, t: 38, b: 34 };
  const lo = o.bins[0].x0, hi = o.bins[o.bins.length - 1].x1;
  const sx = lin(lo, hi, m.l, W - m.r);
  const maxF = Math.max(...o.bins.map(b => b.f), 1e-9);
  const sy = lin(0, maxF * 1.12, H - m.b, m.t);
  const yt = niceTicks(0, maxF * 1.1, 3);
  let body = yGrid(yt, sy, m.l, W - m.r, v => (v * 100).toFixed(v < 0.1 ? 1 : 0) + '%');
  const regions = [];
  o.bins.forEach((b, i) => {
    const x = sx(b.x0) + 1, w = Math.max(1, sx(b.x1) - sx(b.x0) - 2);
    const mid = (b.x0 + b.x1) / 2;
    const col = o.split != null ? (mid < o.split ? C.orange : C.blue) : (o.color || C.blue);
    if (b.c > 0) body += `<path data-k="b${i}" class="bar" d="${barPath(x, sy(0), w, sy(b.f))}" fill="${col}"/>`;
    regions.push({ id: 'b' + i, x: sx(b.x0), y: m.t, w: sx(b.x1) - sx(b.x0), h: H - m.b - m.t, html: `<b>${esc(o.fmt(b.x0))} to ${esc(o.fmt(b.x1))}</b><br>${(b.f * 100).toFixed(1)}% of trials (${b.c.toLocaleString('en-CA')})` });
  });
  const xt = niceTicks(lo, hi, Math.max(3, Math.floor(W / 110)));
  body += xAxis(xt.filter(t => t >= lo && t <= hi), sx, H - m.b, o.fmt, m.l, W - m.r);
  const placed = [];
  (o.markers || []).forEach(mk => {
    if (mk.x < lo || mk.x > hi) return;
    const x = sx(mk.x);
    const row = placed.some(px => Math.abs(px - x) < 56) ? 1 : 0;
    if (!row) placed.push(x);
    const ty = m.t - 8 - row * 14;
    body += `<line x1="${x}" x2="${x}" y1="${ty + 3}" y2="${H - m.b}" stroke="${mk.color || C.ink}" stroke-width="${mk.w || 1.5}" ${mk.dash ? 'stroke-dasharray="4 3"' : ''}/>`;
    const anchor = x > W - 90 ? 'end' : x < 90 ? 'start' : 'middle';
    body += `<text x="${x + (anchor === 'end' ? -4 : anchor === 'start' ? 4 : 0)}" y="${ty}" class="mk" text-anchor="${anchor}">${esc(mk.label)}</text>`;
  });
  (o.dots || []).forEach(d => {
    if (d.x < lo || d.x > hi) return;
    body += `<circle cx="${sx(d.x)}" cy="${H - m.b - 6}" r="6" fill="${C.ink}" stroke="#fff" stroke-width="2" class="drop"/>`;
  });
  const svg = mount(el, W, H, body, o.label);
  hoverRegions(svg, regions);
  return { sx, svg };
}

// ---------- cumulative probability line ----------
export function cdf(el, o) {   // o: sorted Float64Array, fmt, markers, label, height, xlabel
  const W = width(el), H = o.height || 230, m = { l: 44, r: 16, t: 18, b: 34 };
  const s = o.sorted, n = s.length, lo = o.lo ?? s[Math.floor(n * 0.002)], hi = o.hi ?? s[Math.floor(n * 0.998)];
  const sx = lin(lo, hi, m.l, W - m.r), sy = lin(0, 1, H - m.b, m.t);
  let body = yGrid([0, 0.25, 0.5, 0.75, 1], sy, m.l, W - m.r, v => (v * 100) + '%');
  const pts = [];
  const N = 120;
  for (let k = 0; k <= N; k++) { const p = k / N, idx = Math.min(n - 1, Math.floor(p * (n - 1))); const v = s[idx]; if (v >= lo && v <= hi) pts.push([sx(v), sy(1 - p)]); }
  body += `<path d="M${pts.map(p => p.map(v => v.toFixed(1)).join(',')).join('L')}" fill="none" stroke="${C.blue}" stroke-width="2"/>`;
  body += xAxis(niceTicks(lo, hi, Math.max(3, Math.floor(W / 110))).filter(t => t >= lo && t <= hi), sx, H - m.b, o.fmt, m.l, W - m.r);
  (o.markers || []).forEach(mk => { if (mk.x >= lo && mk.x <= hi) body += `<line x1="${sx(mk.x)}" x2="${sx(mk.x)}" y1="${m.t}" y2="${H - m.b}" stroke="${mk.color || C.ink}" stroke-dasharray="4 3"/><text x="${sx(mk.x) + 4}" y="${m.t + 10}" class="mk">${esc(mk.label)}</text>`; });
  body += `<line class="xh" x1="0" x2="0" y1="${m.t}" y2="${H - m.b}" stroke="${C.ink2}" visibility="hidden"/><circle class="xd" r="5" fill="${C.blue}" stroke="#fff" stroke-width="2" visibility="hidden"/>`;
  const svg = mount(el, W, H, body, o.label);
  const xh = svg.querySelector('.xh'), xd = svg.querySelector('.xd');
  svg.addEventListener('mousemove', ev => {
    const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width;
    if (px < m.l || px > W - m.r) { tip(null); xh.setAttribute('visibility', 'hidden'); xd.setAttribute('visibility', 'hidden'); return; }
    const v = lo + (px - m.l) / (W - m.r - m.l) * (hi - lo);
    let a = 0, b = n; while (a < b) { const mid = (a + b) >> 1; if (s[mid] < v) a = mid + 1; else b = mid; }
    const pAbove = 1 - a / n;
    xh.setAttribute('x1', px); xh.setAttribute('x2', px); xh.setAttribute('visibility', 'visible');
    xd.setAttribute('cx', px); xd.setAttribute('cy', sy(pAbove)); xd.setAttribute('visibility', 'visible');
    tip(`<b>${(pAbove * 100).toFixed(0)}% chance</b> of at least ${esc(o.fmt(v))}`, ev);
  });
  svg.addEventListener('mouseleave', () => { tip(null); xh.setAttribute('visibility', 'hidden'); xd.setAttribute('visibility', 'hidden'); });
}

// ---------- small distribution curve (one input) ----------
// o: { d (distribution), quantile fn, pdf fn, fmt, value (marker), samples (Float64Array, optional histogram), height }
export function curve(el, o) {
  const W = width(el, 260, 90), H = o.height || 92, m = o.d.type === 'discrete' ? { l: 22, r: 22, t: 14, b: 20 } : { l: 8, r: 8, t: 8, b: 20 };
  const [lo, hi] = o.range;
  const sx = lin(lo, hi, m.l, W - m.r);
  let body = '';
  let maxY = 0;
  const pts = [];
  if (o.d.type === 'discrete') {
    maxY = Math.max(...o.d.p);
    const sy = lin(0, maxY * 1.15, H - m.b, m.t);
    const bw = Math.min(26, (W - m.l - m.r) / (o.d.values.length * 2));
    o.d.values.forEach((v, i) => { body += `<path d="${barPath(sx(v) - bw / 2, sy(0), bw, sy(o.d.p[i]))}" fill="${C.blue}" opacity=".85"/>` + (W > 170 ? `<text x="${sx(v)}" y="${sy(o.d.p[i]) - 4}" class="ax" text-anchor="middle">${Math.round(o.d.p[i] * 100)}%</text>` : ''); });
    body += `<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="${C.axis}"/>`;
    o.d.values.forEach(v => { body += `<text x="${sx(v)}" y="${H - 6}" class="ax" text-anchor="middle">${esc(o.tick ? o.tick(v) : v)}</text>`; });
    if (o.value != null) body += `<circle class="smp" cx="${sx(o.value)}" cy="${H - m.b}" r="6" fill="${C.ink}" stroke="#fff" stroke-width="2"/>`;
    mount(el, W, H, body, o.label);
    return;
  }
  const N = 80;
  for (let k = 0; k <= N; k++) { const v = lo + (hi - lo) * k / N, y = o.pdf(v); maxY = Math.max(maxY, y); pts.push([v, y]); }
  const sy = lin(0, maxY * 1.12, H - m.b, m.t);
  if (o.samples && o.samples.length > 20) {
    const bins = 24, w = (hi - lo) / bins, cnt = new Array(bins).fill(0);
    for (const v of o.samples) { const b = Math.floor((v - lo) / w); if (b >= 0 && b < bins) cnt[b]++; }
    const dens = cnt.map(c => c / (o.samples.length * w));
    dens.forEach((dv, b) => { if (dv > 0) body += `<rect x="${sx(lo + b * w) + 0.5}" y="${sy(Math.min(dv, maxY * 1.12))}" width="${Math.max(0.5, sx(lo + w) - sx(lo) - 1)}" height="${sy(0) - sy(Math.min(dv, maxY * 1.12))}" fill="${C.blue}" opacity=".18"/>`; });
  }
  const path = pts.map(([v, y]) => `${sx(v).toFixed(1)},${sy(y).toFixed(1)}`).join('L');
  body += `<path d="M${sx(lo)},${sy(0)}L${path}L${sx(hi)},${sy(0)}Z" fill="${C.blue}" opacity=".10"/><path d="M${path}" fill="none" stroke="${C.blue}" stroke-width="2"/>`;
  body += `<line x1="${m.l}" x2="${W - m.r}" y1="${H - m.b}" y2="${H - m.b}" stroke="${C.axis}"/>`;
  if (o.p10 != null) {
    [['P10', o.p10], ['P90', o.p90]].forEach(([l, v]) => { body += `<line x1="${sx(v)}" x2="${sx(v)}" y1="${sy(o.pdf(v))}" y2="${H - m.b}" stroke="${C.mut}" stroke-dasharray="3 3"/>`; });
  }
  body += `<text x="${m.l}" y="${H - 5}" class="ax">${esc(o.fmt(lo))}</text><text x="${W - m.r}" y="${H - 5}" class="ax" text-anchor="end">${esc(o.fmt(hi))}</text>`;
  if (o.base != null) body += `<text x="${sx(o.base)}" y="${H - 5}" class="ax b" text-anchor="middle">${esc(o.fmt(o.base))}</text>`;
  if (o.value != null && o.value >= lo && o.value <= hi) body += `<line x1="${sx(o.value)}" x2="${sx(o.value)}" y1="${sy(o.pdf(o.value))}" y2="${H - m.b}" stroke="${C.ink}" stroke-width="1.5"/><circle class="smp" cx="${sx(o.value)}" cy="${sy(o.pdf(o.value))}" r="6" fill="${C.ink}" stroke="#fff" stroke-width="2"/>`;
  const svg = mount(el, W, H, body, o.label);
  svg.addEventListener('mousemove', ev => {
    const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width;
    const v = lo + (px - m.l) / (W - m.l - m.r) * (hi - lo);
    if (v < lo || v > hi) return tip(null);
    tip(`<b>${esc(o.fmt(v))}</b>${o.cdf ? `<br>${Math.round(o.cdf(v) * 100)}% chance of lower` : ''}`, ev);
  });
  svg.addEventListener('mouseleave', () => tip(null));
}

// ---------- cash flow bars by year (stacked, positive/negative) ----------
// o: years [], series [{key,label,color,values[]}], net [] (line), fmt
export function cashBars(el, o) {
  const W = width(el), H = o.height || 300, m = { l: 56, r: 14, t: 16, b: 34 };
  const n = o.years.length;
  let maxP = 0, minN = 0;
  for (let t = 0; t < n; t++) { let p = 0, q = 0; o.series.forEach(s => { const v = s.values[t]; if (v > 0) p += v; else q += v; }); maxP = Math.max(maxP, p); minN = Math.min(minN, q); }
  const yt = niceTicks(minN, maxP, 5);
  const sy = lin(Math.min(minN, yt[0]), Math.max(maxP, yt[yt.length - 1]), H - m.b, m.t);
  const band = (W - m.l - m.r) / n, bw = Math.min(46, band * 0.62);
  let body = yGrid(yt, sy, m.l, W - m.r, v => f.money(v, 0));
  body += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(0)}" y2="${sy(0)}" stroke="${C.ink2}"/>`;
  const regions = [];
  for (let t = 0; t < n; t++) {
    const x = m.l + band * t + (band - bw) / 2;
    let up = 0, dn = 0;
    o.series.forEach(s => {
      const v = s.values[t]; if (!v) return;
      if (v > 0) { const y0 = sy(up) - (up > 0 ? 1 : 0), y1 = sy(up + v); body += `<path data-k="y${t}" class="bar" d="${barPath(x, y0, bw, y1, up > 0 ? 0 : 4)}" fill="${s.color}"/>`; up += v; }
      else { const y0 = sy(dn) + (dn < 0 ? 1 : 0), y1 = sy(dn + v); body += `<path data-k="y${t}" class="bar" d="${barPath(x, y0, bw, y1, dn < 0 ? 0 : 4)}" fill="${s.color}"/>`; dn += v; }
    });
    const lbl = o.years[t];
    if (n <= 14 || t % 2 === 0) body += `<text x="${x + bw / 2}" y="${H - m.b + 16}" class="ax" text-anchor="middle">${esc(W < 520 ? "'" + String(lbl).slice(2) : lbl)}</text>`;
    const rows = o.series.filter(s => s.values[t]).map(s => `<span class="sw" style="background:${s.color}"></span>${esc(s.label)}: ${f.money(s.values[t], 2)}`).join('<br>');
    regions.push({ id: 'y' + t, x: m.l + band * t, y: m.t, w: band, h: H - m.t - m.b, html: `<b>${lbl}${o.phase ? ' · ' + esc(o.phase(t)) : ''}</b><br>${rows || 'No cash flow'}${o.net ? `<br><b>Net: ${f.money(o.net[t], 2)}</b>` : ''}` });
  }
  if (o.net) {
    const pts = o.net.map((v, t) => `${(m.l + band * t + band / 2).toFixed(1)},${sy(v).toFixed(1)}`);
    body += `<path d="M${pts.join('L')}" fill="none" stroke="${C.ink}" stroke-width="2"/>` + o.net.map((v, t) => `<circle cx="${m.l + band * t + band / 2}" cy="${sy(v)}" r="4" fill="${C.ink}" stroke="#fff" stroke-width="2"/>`).join('');
  }
  const svg = mount(el, W, H, body, o.label);
  hoverRegions(svg, regions);
}

// ---------- waterfall ----------
export function waterfall(el, o) {   // o: steps [{label, v}], total label
  const W = width(el), H = o.height || 280, m = { l: 56, r: 14, t: 22, b: 52 };
  const steps = [...o.steps, { label: o.totalLabel || 'Net present value', v: o.steps.reduce((s, x) => s + x.v, 0), total: true }];
  let run = 0, lo = 0, hi = 0;
  const bars = steps.map(s => { if (s.total) return { ...s, a: 0, b: s.v }; const a = run; run += s.v; lo = Math.min(lo, run, a); hi = Math.max(hi, run, a); return { ...s, a, b: run }; });
  lo = Math.min(lo, bars[bars.length - 1].b); hi = Math.max(hi, bars[bars.length - 1].b);
  const yt = niceTicks(lo, hi, 5);
  const sy = lin(Math.min(lo, yt[0]), Math.max(hi, yt[yt.length - 1]), H - m.b, m.t);
  const band = (W - m.l - m.r) / bars.length, bw = Math.min(70, band * 0.6);
  let body = yGrid(yt, sy, m.l, W - m.r, v => f.money(v, 0));
  body += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(0)}" y2="${sy(0)}" stroke="${C.ink2}"/>`;
  const regions = [];
  bars.forEach((b, i) => {
    const x = m.l + band * i + (band - bw) / 2;
    const col = b.total ? (b.v >= 0 ? C.blue : C.orange) : b.v >= 0 ? C.teal : C.orange;
    const top = Math.min(sy(b.a), sy(b.b)), h = Math.abs(sy(b.a) - sy(b.b));
    body += `<rect data-k="w${i}" class="bar" x="${x}" y="${top}" width="${bw}" height="${Math.max(1, h)}" rx="3" fill="${col}"/>`;
    if (i < bars.length - 1 && !b.total) body += `<line x1="${x + bw}" x2="${x + band}" y1="${sy(b.b)}" y2="${sy(b.b)}" stroke="${C.mut}" stroke-dasharray="2 2"/>`;
    body += `<text x="${x + bw / 2}" y="${top - 6}" class="ax b" text-anchor="middle">${esc(f.moneyS(b.v, 1))}</text>`;
    const words = b.label.split(' '), l1 = [], l2 = [];
    words.forEach(w => ((l1.join(' ') + ' ' + w).length < 13 && !l2.length ? l1 : l2).push(w));
    body += `<text x="${x + bw / 2}" y="${H - m.b + 16}" class="ax" text-anchor="middle">${esc(l1.join(' '))}</text><text x="${x + bw / 2}" y="${H - m.b + 30}" class="ax" text-anchor="middle">${esc(l2.join(' '))}</text>`;
    regions.push({ id: 'w' + i, x: m.l + band * i, y: m.t, w: band, h: H - m.t - m.b, html: `<b>${esc(b.label)}</b><br>${f.moneyS(b.v, 2)} in today's money` });
  });
  const svg = mount(el, W, H, body, o.label);
  hoverRegions(svg, regions);
}

// ---------- tornado ----------
// rows [{label, vLo, vHi, base, lo, hi, fmtIn}], fmt (output), base
export function tornado(el, o) {
  const W = width(el), rowH = 34, m = { l: Math.min(150, W * 0.3), r: 70, t: 30, b: 42 };
  const H = m.t + m.b + rowH * o.rows.length;
  let lo = o.base, hi = o.base;
  o.rows.forEach(r => { lo = Math.min(lo, r.vLo, r.vHi); hi = Math.max(hi, r.vLo, r.vHi); });
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const sx = lin(lo, hi, m.l, W - m.r);
  const xt = niceTicks(lo, hi, Math.max(3, Math.floor(W / 120)));
  let body = xt.map(t => `<line x1="${sx(t)}" x2="${sx(t)}" y1="${m.t - 4}" y2="${H - m.b}" stroke="${C.grid}"/><text x="${sx(t)}" y="${H - m.b + 16}" class="ax" text-anchor="middle">${esc(o.fmt(t))}</text>`).join('');
  if (o.hurdle != null && o.hurdle > lo && o.hurdle < hi) body += `<line x1="${sx(o.hurdle)}" x2="${sx(o.hurdle)}" y1="${m.t - 10}" y2="${H - m.b}" stroke="${C.ink}" stroke-dasharray="4 3"/><text x="${sx(o.hurdle)}" y="${m.t - 14}" class="mk" text-anchor="middle">${esc(o.hurdleLabel || 'Hurdle')}</text>`;
  const regions = [];
  o.rows.forEach((r, i) => {
    const y = m.t + i * rowH + 6, h = rowH - 12;
    const seg = (v, low) => {
      const a = sx(Math.min(o.base, v)), b = sx(Math.max(o.base, v));
      const col = v < o.base ? C.orange : C.blue;
      return `<rect data-k="t${i}" class="bar" x="${a}" y="${y}" width="${Math.max(1, b - a)}" height="${h}" rx="3" fill="${col}"/>`;
    };
    body += seg(r.vLo, true) + seg(r.vHi, false);
    body += `<text x="${m.l - 10}" y="${y + h / 2 + 4}" class="lbl" text-anchor="end">${esc(r.label)}</text>`;
    const vMin = Math.min(r.vLo, r.vHi), vMax = Math.max(r.vLo, r.vHi);
    const inMin = r.vLo <= r.vHi ? r.lo : r.hi, inMax = r.vLo <= r.vHi ? r.hi : r.lo;
    body += `<text x="${sx(vMin) - 5}" y="${y + h / 2 + 4}" class="ax" text-anchor="end">${esc(r.fmtIn(inMin))}</text><text x="${sx(vMax) + 5}" y="${y + h / 2 + 4}" class="ax">${esc(r.fmtIn(inMax))}</text>`;
    regions.push({ id: 't' + i, x: 0, y: m.t + i * rowH, w: W, h: rowH, html: `<b>${esc(r.label)}</b><br>Low case (P10) ${esc(r.fmtIn(r.lo))}: ${esc(o.fmt(r.vLo))}<br>High case (P90) ${esc(r.fmtIn(r.hi))}: ${esc(o.fmt(r.vHi))}<br>Swing: ${esc(o.fmtSwing ? o.fmtSwing(Math.abs(r.vHi - r.vLo)) : o.fmt(Math.abs(r.vHi - r.vLo)))}` });
  });
  body += `<line x1="${sx(o.base)}" x2="${sx(o.base)}" y1="${m.t - 4}" y2="${H - m.b}" stroke="${C.ink2}" stroke-width="1.5"/><text x="${sx(o.base)}" y="${H - 4}" class="ax b" text-anchor="middle">Base ${esc(o.fmt(o.base))}</text>`;
  const svg = mount(el, W, H, body, o.label);
  hoverRegions(svg, regions);
}

// ---------- spider (emphasis: one line highlighted, others grey) ----------
export function spider(el, o) {   // o: lines [{key,label,pts:[{s,v}]}], fmt, active, onPick, hurdle
  const W = width(el), H = o.height || 300, m = { l: 50, r: Math.min(120, W * 0.24), t: 16, b: 34 };
  let lo = Infinity, hi = -Infinity;
  o.lines.forEach(l => l.pts.forEach(p => { lo = Math.min(lo, p.v); hi = Math.max(hi, p.v); }));
  const pad = (hi - lo) * 0.06; lo -= pad; hi += pad;
  const sx = lin(-0.2, 0.2, m.l, W - m.r), sy = lin(lo, hi, H - m.b, m.t);
  let body = yGrid(niceTicks(lo, hi, 5), sy, m.l, W - m.r, o.fmt);
  body += xAxis([-0.2, -0.1, 0, 0.1, 0.2], sx, H - m.b, v => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v * 100) + '%', m.l, W - m.r);
  if (o.hurdle != null && o.hurdle > lo && o.hurdle < hi) body += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(o.hurdle)}" y2="${sy(o.hurdle)}" stroke="${C.ink}" stroke-dasharray="4 3"/><text x="${m.l + 4}" y="${sy(o.hurdle) - 5}" class="mk">${esc(o.hurdleLabel || 'Hurdle')}</text>`;
  const order = [...o.lines].sort((a, b) => (a.key === o.active) - (b.key === o.active));
  const ends = order.map(l => ({ l, y: sy(l.pts[l.pts.length - 1].v) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
  order.forEach(l => {
    const on = l.key === o.active, d = 'M' + l.pts.map(p => `${sx(p.s).toFixed(1)},${sy(p.v).toFixed(1)}`).join('L');
    body += `<path d="${d}" fill="none" stroke="${on ? C.blue : '#b9c0bb'}" stroke-width="${on ? 2.5 : 1.6}"/>`;
    body += `<path d="${d}" fill="none" stroke="transparent" stroke-width="14" data-pick="${l.key}" style="cursor:pointer"/>`;
    if (on) body += l.pts.map(p => `<circle cx="${sx(p.s)}" cy="${sy(p.v)}" r="4" fill="${C.blue}" stroke="#fff" stroke-width="2"/>`).join('');
  });
  ends.forEach(({ l, y }) => { const on = l.key === o.active; body += `<text x="${W - m.r + 8}" y="${y + 4}" class="lbl${on ? ' b' : ''}" fill="${on ? C.ink : C.mut}" data-pick="${l.key}" style="cursor:pointer">${esc(l.label)}</text>`; });
  const svg = mount(el, W, H, body, o.label);
  svg.querySelectorAll('[data-pick]').forEach(n => {
    n.addEventListener('click', () => o.onPick && o.onPick(n.dataset.pick));
    n.addEventListener('mousemove', ev => { const l = o.lines.find(x => x.key === n.dataset.pick); tip(`<b>${esc(l.label)}</b><br>` + l.pts.map(p => `${p.s > 0 ? '+' : ''}${Math.round(p.s * 100)}%: ${esc(o.fmt(p.v))}`).join('<br>'), ev); });
    n.addEventListener('mouseleave', () => tip(null));
  });
}

// ---------- heatmap (diverging around a midpoint) ----------
export function heatmap(el, o) {   // o: xs, ys, z, mid, fmt, fmtX, fmtY, xLabel, yLabel, bx, by
  const W = width(el), m = { l: 70, r: 12, t: 12, b: 46 };
  const nx = o.xs.length, ny = o.ys.length;
  const cw = (W - m.l - m.r) / nx, ch = Math.min(38, cw * 0.62), H = m.t + m.b + ch * ny;
  const flat = o.z.flat(), span = Math.max(...flat.map(v => Math.abs(v - o.mid))) || 1;
  const colorFor = v => {
    const d = (v - o.mid) / span;
    if (Math.abs(d) < 0.06) return [C.neutral, C.ink];
    const ramp = d < 0 ? C.divNeg : C.divPos;
    const k = d < 0 ? Math.min(3, Math.floor(-d * 4)) : Math.min(3, Math.floor(d * 4));
    const col = d < 0 ? ramp[3 - k] : ramp[k];
    const dark = d < 0 ? k >= 2 : k >= 2;
    return [col, dark ? '#fff' : C.ink];
  };
  let body = '';
  const regions = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = m.l + i * cw, y = m.t + (ny - 1 - j) * ch, v = o.z[j][i], [col, ink] = colorFor(v);
    body += `<rect data-k="h${i}_${j}" class="cell" x="${x + 1}" y="${y + 1}" width="${cw - 2}" height="${ch - 2}" rx="3" fill="${col}"/>`;
    if (cw > 44) body += `<text x="${x + cw / 2}" y="${y + ch / 2 + 4}" class="cv" text-anchor="middle" fill="${ink}">${esc(o.fmt(v))}</text>`;
    regions.push({ id: `h${i}_${j}`, x, y, w: cw, h: ch, html: `<b>${esc(o.fmt(v))}</b><br>${esc(o.xLabel)}: ${esc(o.fmtX(o.xs[i]))}<br>${esc(o.yLabel)}: ${esc(o.fmtY(o.ys[j]))}` });
  }
  o.xs.forEach((v, i) => { if (nx <= 9 || i % 2 === 0) body += `<text x="${m.l + i * cw + cw / 2}" y="${H - m.b + 16}" class="ax" text-anchor="middle">${esc(o.fmtX(v))}</text>`; });
  o.ys.forEach((v, j) => { body += `<text x="${m.l - 8}" y="${m.t + (ny - 1 - j) * ch + ch / 2 + 4}" class="ax" text-anchor="end">${esc(o.fmtY(v))}</text>`; });
  body += `<text x="${m.l + (W - m.l - m.r) / 2}" y="${H - 8}" class="lbl" text-anchor="middle">${esc(o.xLabel)} →</text>`;
  const svg = mount(el, W, H, body, o.label);
  hoverRegions(svg, regions);
}

// ---------- horizontal bars (variance share etc.) ----------
export function hbars(el, o) {   // o: rows [{label, v, color?, note?}], fmt, max
  const W = width(el), rowH = 30, m = { l: Math.min(150, W * 0.32), r: 60, t: 6, b: 6 };
  const H = m.t + m.b + rowH * o.rows.length;
  const max = o.max || Math.max(...o.rows.map(r => Math.abs(r.v)), 1e-9);
  const sx = lin(0, max, m.l, W - m.r);
  let body = '';
  const regions = [];
  o.rows.forEach((r, i) => {
    const y = m.t + i * rowH + 6, h = rowH - 12;
    body += `<rect data-k="r${i}" class="bar" x="${m.l}" y="${y}" width="${Math.max(1, sx(Math.abs(r.v)) - m.l)}" height="${h}" rx="3" fill="${r.color || C.blue}"/>`;
    body += `<text x="${m.l - 10}" y="${y + h / 2 + 4}" class="lbl" text-anchor="end">${esc(r.label)}</text><text x="${sx(Math.abs(r.v)) + 6}" y="${y + h / 2 + 4}" class="ax b">${esc(o.fmt(r.v))}</text>`;
    regions.push({ id: 'r' + i, x: 0, y: m.t + i * rowH, w: W, h: rowH, html: `<b>${esc(r.label)}</b><br>${esc(o.fmt(r.v))}${r.note ? '<br>' + esc(r.note) : ''}` });
  });
  const svg = mount(el, W, H, body, o.label);
  hoverRegions(svg, regions);
}

// ---------- simple line chart (convergence, DSCR, occupancy) ----------
export function lines(el, o) {   // o: x[], series [{label,color,values,dash}], fmtY, fmtX, refs [{y,label}]
  const W = width(el), H = o.height || 220, m = { l: 50, r: 16, t: 16, b: 30 };
  let lo = Infinity, hi = -Infinity;
  o.series.forEach(s => s.values.forEach(v => { if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } }));
  (o.refs || []).forEach(r => { lo = Math.min(lo, r.y); hi = Math.max(hi, r.y); });
  if (o.zero) lo = Math.min(lo, 0);
  const pad = (hi - lo) * 0.08 || 1; lo -= pad; hi += pad;
  const x0 = o.x[0], x1 = o.x[o.x.length - 1];
  const sx = lin(x0, x1, m.l, W - m.r), sy = lin(lo, hi, H - m.b, m.t);
  let body = yGrid(niceTicks(lo, hi, 4), sy, m.l, W - m.r, o.fmtY);
  body += xAxis(o.xt || niceTicks(x0, x1, Math.max(3, Math.floor(W / 100))), sx, H - m.b, o.fmtX || (v => v), m.l, W - m.r);
  (o.refs || []).forEach(r => { body += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(r.y)}" y2="${sy(r.y)}" stroke="${C.ink}" stroke-dasharray="4 3"/><text x="${W - m.r}" y="${sy(r.y) - 5}" class="mk" text-anchor="end">${esc(r.label)}</text>`; });
  if (o.band) { const b = o.band; body += `<path d="M${o.x.map((x, i) => `${sx(x)},${sy(b.hi[i])}`).join('L')}L${[...o.x].reverse().map((x, k) => { const i = o.x.length - 1 - k; return `${sx(x)},${sy(b.lo[i])}`; }).join('L')}Z" fill="${C.blue}" opacity=".12"/>`; }
  o.series.forEach(s => {
    const pts = o.x.map((x, i) => Number.isFinite(s.values[i]) ? `${sx(x).toFixed(1)},${sy(s.values[i]).toFixed(1)}` : null).filter(Boolean);
    body += `<path d="M${pts.join('L')}" fill="none" stroke="${s.color || C.blue}" stroke-width="2" ${s.dash ? 'stroke-dasharray="5 4"' : ''}/>`;
    if (o.dots) body += o.x.map((x, i) => Number.isFinite(s.values[i]) ? `<circle cx="${sx(x)}" cy="${sy(s.values[i])}" r="4" fill="${s.color || C.blue}" stroke="#fff" stroke-width="2"/>` : '').join('');
  });
  body += `<line class="xh" y1="${m.t}" y2="${H - m.b}" stroke="${C.ink2}" visibility="hidden"/>`;
  const svg = mount(el, W, H, body, o.label);
  const xh = svg.querySelector('.xh');
  svg.addEventListener('mousemove', ev => {
    const r = svg.getBoundingClientRect(), px = (ev.clientX - r.left) * W / r.width;
    let best = 0; o.x.forEach((x, i) => { if (Math.abs(sx(x) - px) < Math.abs(sx(o.x[best]) - px)) best = i; });
    xh.setAttribute('x1', sx(o.x[best])); xh.setAttribute('x2', sx(o.x[best])); xh.setAttribute('visibility', 'visible');
    tip(`<b>${esc((o.fmtX || (v => v))(o.x[best]))}</b><br>` + o.series.map(s => `<span class="sw" style="background:${s.color || C.blue}"></span>${esc(s.label)}: ${esc(o.fmtY(s.values[best]))}`).join('<br>'), ev);
  });
  svg.addEventListener('mouseleave', () => { tip(null); xh.setAttribute('visibility', 'hidden'); });
}

// ---------- risk matrix ----------
export function riskMatrix(el, o) {   // o: risks [{id, title, L, I}], onPick
  const W = Math.min(width(el), 460), m = { l: 44, r: 8, t: 8, b: 40 };
  const cell = (W - m.l - m.r) / 5, H = m.t + m.b + cell * 5;
  const zone = (l, i) => { const s = l * i; return s >= 15 ? '#f1c9b3' : s >= 8 ? '#f6e3c8' : '#e4ecdc'; };
  let body = '';
  for (let l = 1; l <= 5; l++) for (let i = 1; i <= 5; i++) body += `<rect x="${m.l + (i - 1) * cell + 1}" y="${m.t + (5 - l) * cell + 1}" width="${cell - 2}" height="${cell - 2}" rx="4" fill="${zone(l, i)}"/>`;
  const groups = {};
  o.risks.forEach(r => { const k = r.L + '_' + r.I; (groups[k] = groups[k] || []).push(r); });
  const regions = [];
  Object.entries(groups).forEach(([k, rs]) => {
    const [l, i] = k.split('_').map(Number);
    const cx0 = m.l + (i - 1) * cell, cy0 = m.t + (5 - l) * cell;
    rs.forEach((r, n) => {
      const cols = Math.min(rs.length, 2), row = Math.floor(n / 2), col = n % 2;
      const cx = cx0 + cell / 2 + (cols > 1 ? (col - 0.5) * cell * 0.4 : 0), cy = cy0 + cell / 2 + (rs.length > 2 ? (row - 0.5) * cell * 0.36 : 0);
      body += `<g data-k="${r.id}" class="rdot" data-pick="${r.id}" style="cursor:pointer"><circle cx="${cx}" cy="${cy}" r="${Math.min(15, cell * 0.2)}" fill="${C.ink}" stroke="#fff" stroke-width="2"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" class="rid">${esc(r.id)}</text></g>`;
      regions.push({ id: r.id, x: cx - 15, y: cy - 15, w: 30, h: 30, html: `<b>${esc(r.id)} · ${esc(r.title)}</b><br>Likelihood ${r.L}/5 · Impact ${r.I}/5` });
    });
  });
  const lbl = ['Rare', 'Unlikely', 'Possible', 'Likely', 'Almost certain'];
  const ilbl = ['Minor', 'Moderate', 'Major', 'Severe', 'Critical'];
  for (let k = 1; k <= 5; k++) {
    body += `<text x="${m.l - 6}" y="${m.t + (5 - k) * cell + cell / 2 + 4}" class="ax" text-anchor="end">${k}</text>`;
    body += `<text x="${m.l + (k - 1) * cell + cell / 2}" y="${H - m.b + 15}" class="ax" text-anchor="middle">${k}</text>`;
  }
  body += `<text x="${m.l + (W - m.l - m.r) / 2}" y="${H - 6}" class="lbl" text-anchor="middle">Impact →</text><text transform="translate(12 ${m.t + cell * 2.5}) rotate(-90)" class="lbl" text-anchor="middle">Likelihood →</text>`;
  const svg = mount(el, W, H, body, o.label);
  svg.style.maxWidth = W + 'px';
  hoverRegions(svg, regions);
  svg.querySelectorAll('[data-pick]').forEach(n => n.addEventListener('click', () => o.onPick && o.onPick(n.dataset.pick)));
}
