// Investment Case Studio - financial engine. No dependencies.
// Project Riverbend is a hypothetical hotel development used as a case study. Every figure is an assumption.

export const BASE_YEAR = 2027;          // year 0 = decision and start of construction
export const KEYS = 150;
export const ROOM_NIGHTS = KEYS * 365;

// ---------- random numbers ----------
export function rng(seed) {             // mulberry32
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function gauss(r) {
  let u = 0, v = 0;
  while (u === 0) u = r();
  while (v === 0) v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export function normCdf(x) {            // Abramowitz-Stegun 7.1.26
  const t = 1 / (1 + 0.3275911 * Math.abs(x) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x / 2);
  return x >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}
export function normInv(p) {            // Acklam
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const pl = 0.02425;
  if (p <= 0) return -Infinity; if (p >= 1) return Infinity;
  if (p < pl) { const q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - pl) { const q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  const q = p - 0.5, r = q * q;
  return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// ---------- distributions ----------
// Each uncertain input has a distribution. quantile(u) maps a uniform draw to a value; pdf(x) draws the curve.
export const dist = {
  quantile(d, u) {
    if (d.type === 'normal') return d.mean + d.sd * normInv(Math.min(Math.max(u, 1e-9), 1 - 1e-9));
    if (d.type === 'tri') {
      const { min: a, mode: c, max: b } = d, f = (c - a) / (b - a);
      return u < f ? a + Math.sqrt(u * (b - a) * (c - a)) : b - Math.sqrt((1 - u) * (b - a) * (b - c));
    }
    if (d.type === 'discrete') {
      let s = 0;
      for (let i = 0; i < d.values.length; i++) { s += d.p[i]; if (u <= s + 1e-12) return d.values[i]; }
      return d.values[d.values.length - 1];
    }
    return d.value;
  },
  pdf(d, x) {
    if (d.type === 'normal') return Math.exp(-0.5 * ((x - d.mean) / d.sd) ** 2) / (d.sd * Math.sqrt(2 * Math.PI));
    if (d.type === 'tri') {
      const { min: a, mode: c, max: b } = d;
      if (x < a || x > b) return 0;
      return x <= c ? 2 * (x - a) / ((b - a) * (c - a) || 1) : 2 * (b - x) / ((b - a) * (b - c) || 1);
    }
    return 0;
  },
  mean(d) {
    if (d.type === 'normal') return d.mean;
    if (d.type === 'tri') return (d.min + d.mode + d.max) / 3;
    if (d.type === 'discrete') return d.values.reduce((s, v, i) => s + v * d.p[i], 0);
    return d.value;
  },
  base(d) {                              // the single "planning" value used in the base case
    if (d.type === 'normal') return d.mean;
    if (d.type === 'tri') return d.mode;
    if (d.type === 'discrete') return d.values[d.p.indexOf(Math.max(...d.p))];
    return d.value;
  },
  range(d) {
    if (d.type === 'normal') return [d.mean - 3.2 * d.sd, d.mean + 3.2 * d.sd];
    if (d.type === 'tri') return [d.min, d.max];
    if (d.type === 'discrete') return [Math.min(...d.values), Math.max(...d.values)];
    return [d.value, d.value];
  },
};

// ---------- the uncertain inputs ----------
// fmt: how a value is shown. why: one plain sentence a recruiter can read.
export const INPUTS = [
  { key: 'adr', label: 'Room rate (ADR)', short: 'Room rate', group: 'Revenue', unit: '$', fmt: 'dollar',
    d: { type: 'normal', mean: 242, sd: 13 },
    why: 'Average nightly rate once the hotel is stabilised, in 2029 dollars. Set from Kamloops upscale rates plus a premium for a new building.' },
  { key: 'occ', label: 'Market occupancy', short: 'Occupancy', group: 'Revenue', unit: '%', fmt: 'pct0',
    d: { type: 'tri', min: 0.60, mode: 0.71, max: 0.80 },
    why: 'Share of the rooms not covered by the rail contract that sell on a normal night. Skewed: a bad year hurts more than a good year helps.' },
  { key: 'growth', label: 'Rate growth per year', short: 'Rate growth', group: 'Revenue', unit: '%', fmt: 'pct1',
    d: { type: 'normal', mean: 0.025, sd: 0.01 },
    why: 'How fast room rates rise after opening. Roughly inflation, with a band for good and weak tourism years.' },
  { key: 'gop', label: 'Operating margin', short: 'Operating margin', group: 'Operations', unit: '%', fmt: 'pct1',
    d: { type: 'normal', mean: 0.45, sd: 0.025 },
    why: 'Gross operating profit as a share of revenue, after staff, food, energy and sales costs. Wages are the main swing factor in BC.' },
  { key: 'overrun', label: 'Construction cost overrun', short: 'Cost overrun', group: 'Build', unit: '%', fmt: 'pct0s',
    d: { type: 'tri', min: -0.04, mode: 0.04, max: 0.30 },
    why: 'How far the final building cost lands from the budget. Long right tail: overruns are common, savings are small.' },
  { key: 'delay', label: 'Opening delay', short: 'Delay', group: 'Build', unit: 'months', fmt: 'months',
    d: { type: 'discrete', values: [0, 3, 6, 12], p: [0.50, 0.28, 0.14, 0.08] },
    why: 'Months the opening slips past January 2029. Each month costs carry and loses a month of revenue.' },
  { key: 'rate', label: 'Loan interest rate', short: 'Interest rate', group: 'Capital', unit: '%', fmt: 'pct2',
    d: { type: 'normal', mean: 0.0625, sd: 0.0075 },
    why: 'All-in rate on the construction-to-term loan, fixed at opening.' },
  { key: 'exitCap', label: 'Exit cap rate', short: 'Exit cap rate', group: 'Capital', unit: '%', fmt: 'pct2',
    d: { type: 'normal', mean: 0.075, sd: 0.006 },
    why: 'Yield a buyer would ask for in year 10 (value = next year\'s NOI / cap rate). Moves with interest rates. The family can also keep the asset: this only measures value.' },
  { key: 'cannib', label: 'NOI lost at existing hotel', short: 'Cannibalisation', group: 'Portfolio', unit: '$', fmt: 'money',
    d: { type: 'tri', min: 0, mode: 200000, max: 700000 },
    why: 'Profit the family\'s existing Kamloops hotel could lose to the new one each year. A family office owns both, so it counts.' },
];
export const INPUT_KEYS = INPUTS.map(i => i.key);

// Correlations between inputs (Gaussian copula). Pairs not listed are independent.
export const CORR = [
  ['adr', 'occ', 0.45, 'Strong tourism years lift rate and occupancy together'],
  ['rate', 'exitCap', 0.60, 'Buyers price hotels off interest rates'],
  ['occ', 'cannib', 0.30, 'A crowded market raises occupancy pressure on both hotels'],
  ['overrun', 'delay', 0.40, 'Projects that run late usually also run over budget'],
];

// ---------- decision levers (set by the user, not random) ----------
export const DEFAULT_LEVERS = {
  ltc: 0.50,           // loan-to-cost
  railBlock: true,     // contracted rail-guest room nights
  railNights: 8000,
  railDiscount: 0.08,
  gmp: false,          // guaranteed-maximum-price construction contract
  hurdleU: 0.075,       // unlevered after-tax discount rate (project cost of capital)
  hurdleE: 0.10,        // equity hurdle
  taxRate: 0.27,       // BC combined corporate rate
  trials: 5000,
  seed: 20271,
};

// Fixed project facts (assumptions).
export const PROJECT = {
  land: 3.0e6,
  hardPerKey: 182000,          // 150 keys x ~560 sf gross x ~$325/sf
  softPct: 0.12,
  ffePerKey: 26000,
  preOpening: 1.2e6,
  gmpPremium: 0.02,            // a fixed-price contract costs ~3% more up front
  otherRevPct: 0.30,           // food, beverage, meetings and other, as a share of rooms revenue
  mgmtFee: 0.025,              // of total revenue (Invictus self-manages)
  franchiseFee: 0.06,          // of rooms revenue (brand, loyalty, reservations)
  fixedCharges: 0.72e6,        // property tax and insurance, year 1
  costInfl: 0.0275,
  synergy: 0.20e6,             // shared management and procurement with the existing hotel
  reserve: [0.02, 0.03, 0.04], // FF&E reserve, % of revenue, then 4% thereafter
  rampOcc: [0.82, 0.94, 1],
  rampAdr: [0.93, 0.98, 1],
  opsYears: 10,
  sellCost: 0.02,
  amortYears: 25,
  ccaBuilding: 0.04,
  ccaFfe: 0.20,
};

export function baseInputs() {
  const x = {};
  for (const i of INPUTS) x[i.key] = dist.base(i.d);
  return x;
}

// Effective input distributions, after levers (a fixed-price contract narrows the overrun tail).
export function effectiveInputs(levers) {
  return INPUTS.map(i => {
    if (i.key === 'overrun' && levers.gmp) return { ...i, d: { type: 'tri', min: -0.01, mode: 0.01, max: 0.07 } };
    if (i.key === 'delay' && levers.gmp) return { ...i, d: { type: 'discrete', values: [0, 3, 6, 12], p: [0.60, 0.27, 0.10, 0.03] } };
    return i;
  });
}

// ---------- the project model ----------
export function irr(cfs) {
  const npvAt = r => cfs.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
  let lo = -0.95, hi = 1.5, flo = npvAt(lo), fhi = npvAt(hi);
  if (flo * fhi > 0) return NaN;
  for (let k = 0; k < 90; k++) {
    const mid = (lo + hi) / 2, fm = npvAt(mid);
    if (Math.abs(fm) < 1e-4) return mid;
    if (flo * fm < 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; }
  }
  return (lo + hi) / 2;
}
export const npv = (r, cfs) => cfs.reduce((s, c, t) => s + c / (1 + r) ** t, 0);

export function model(x, lv, detail = false) {
  const P = PROJECT;
  const prem = lv.gmp ? 1 + P.gmpPremium : 1;
  const hardBase = KEYS * P.hardPerKey * prem;
  const hard = hardBase * (1 + x.overrun);
  const delay = x.delay;
  const soft = P.softPct * KEYS * P.hardPerKey + hardBase * 0.004 * delay;   // delay adds site overhead
  const ffe = KEYS * P.ffePerKey;
  const pre = P.preOpening * (1 + delay / 24);
  const budget = P.land + KEYS * P.hardPerKey * prem + P.softPct * KEYS * P.hardPerKey + ffe + P.preOpening;
  const total = P.land + hard + soft + ffe + pre;
  const nOps = P.opsYears;
  const T = 2 + nOps;                    // years 0..T-1 ; construction t=0,1 ; operations t=2..T-1 ; exit at end of T-1
  const capex = new Array(T).fill(0);
  capex[0] = P.land + 0.35 * (hard + soft);
  capex[1] = 0.65 * (hard + soft) + ffe + pre;

  // operations
  const rows = [];
  const noiOf = i => {                   // i = operating year index (0 = first year), plus one extra for exit
    const ro = P.rampOcc[Math.min(i, 2)], ra = P.rampAdr[Math.min(i, 2)];
    const adr = x.adr * (1 + x.growth) ** i * ra;
    const block = lv.railBlock ? lv.railNights : 0;
    const marketNights = x.occ * (ROOM_NIGHTS - block) * ro;
    let frac = 1;
    if (i === 0) frac = Math.max(0, 1 - delay / 12);
    const nights = (marketNights + block) * frac;
    const roomsRev = (marketNights * adr + block * adr * (1 - lv.railDiscount)) * frac;
    const otherRev = roomsRev * P.otherRevPct;
    const rev = roomsRev + otherRev;
    const gop = rev * x.gop;
    const fees = P.mgmtFee * rev + P.franchiseFee * roomsRev;
    const fixed = P.fixedCharges * (1 + P.costInfl) ** (i + 2) * (i === 0 ? Math.max(0.5, frac) : 1);
    const reserve = rev * (P.reserve[Math.min(i, 2)]);
    const synergy = P.synergy * (1 + P.costInfl) ** i * frac;
    const noi = gop - fees - fixed - reserve + synergy;
    const cannib = x.cannib * (1 + P.costInfl) ** i * frac;
    return { i, year: BASE_YEAR + 2 + i, occ: nights / ROOM_NIGHTS / (frac || 1), adr, revpar: roomsRev / (ROOM_NIGHTS * (frac || 1)), nights, roomsRev, otherRev, rev, gop, fees, fixed, reserve, synergy, noi, cannib, noiNet: noi - cannib };
  };
  for (let i = 0; i < nOps; i++) rows.push(noiOf(i));
  const exitNoi = noiOf(nOps).noiNet;
  const salePrice = exitNoi / x.exitCap;
  const saleNet = salePrice * (1 - P.sellCost);

  // debt: drawn pro rata with capex, construction interest capitalised, then amortising
  const loanDraw = capex.map(c => c * lv.ltc);
  let bal = 0, capInt = 0;
  for (let t = 0; t < 2; t++) {
    const intr = (bal + loanDraw[t] / 2) * x.rate;
    bal += loanDraw[t] + intr; capInt += intr;
  }
  // delay months of extra capitalised interest
  const delayInt = bal * x.rate * delay / 12;
  bal += delayInt; capInt += delayInt;
  const r = x.rate, n = P.amortYears;
  const pmt = bal > 0 ? bal * r / (1 - (1 + r) ** -n) : 0;

  // tax pools
  let uccB = hard + soft + pre, uccF = ffe;
  let lossU = 0, lossE = 0, ccaSum = 0;
  const cfU = new Array(T).fill(0), cfE = new Array(T).fill(0);
  cfU[0] = -capex[0]; cfU[1] = -capex[1];
  cfE[0] = -(capex[0] - loanDraw[0]); cfE[1] = -(capex[1] - loanDraw[1]);
  let minDscr = Infinity, dscr1 = NaN;
  const sched = [];
  for (let i = 0; i < nOps; i++) {
    const t = i + 2, row = rows[i];
    const ccaB = uccB * P.ccaBuilding, ccaF = uccF * P.ccaFfe;
    uccB -= ccaB; uccF -= ccaF; ccaSum += ccaB + ccaF;
    const interest = bal * r;
    const princ = Math.min(bal, pmt - interest);
    const ds = bal > 0 ? interest + princ : 0;
    // unlevered tax
    let tiU = row.noiNet - ccaB - ccaF - lossU;
    lossU = tiU < 0 ? -tiU : 0;
    const taxU = Math.max(0, tiU) * lv.taxRate;
    // levered tax
    let tiE = row.noiNet - ccaB - ccaF - interest - lossE;
    lossE = tiE < 0 ? -tiE : 0;
    const taxE = Math.max(0, tiE) * lv.taxRate;
    cfU[t] = row.noiNet - taxU;
    cfE[t] = row.noiNet - ds - taxE;
    const dscr = ds > 0 ? row.noi / ds : Infinity;
    if (i >= 1) minDscr = Math.min(minDscr, dscr);  // first (ramp-up) year is covered by an interest reserve
    if (i === 2) dscr1 = dscr;
    sched.push({ year: row.year, open: bal, interest, princ, ds, close: bal - princ, dscr, taxU, taxE, ccaB, ccaF });
    bal -= princ;
  }
  const depBasis = hard + soft + pre + ffe;
  const recapture = Math.min(ccaSum, Math.max(0, saleNet - P.land - (depBasis - ccaSum)));
  const gain = Math.max(0, saleNet - total);
  const exitTax = (recapture * lv.taxRate + gain * 0.5 * lv.taxRate);
  cfU[T - 1] += saleNet - exitTax;
  cfE[T - 1] += saleNet - exitTax - bal;

  const irrU = irr(cfU), irrE = irr(cfE);
  const npvU = npv(lv.hurdleU, cfU), npvE = npv(lv.hurdleE, cfE);
  const equityIn = -(cfE[0] + cfE[1]);
  const equityOut = cfE.slice(2).reduce((s, v) => s + v, 0);
  const stab = rows[Math.min(2, rows.length - 1)];
  const out = {
    irrU, irrE, npvU, npvE, total, budget, hard, soft, ffe, pre, land: P.land,
    equityIn, loan: loanDraw[0] + loanDraw[1], capInt,
    multiple: equityIn > 0 ? equityOut / equityIn : NaN,
    minDscr: minDscr === Infinity ? NaN : minDscr, dscr1,
    yoc: stab.noiNet / total, noiStab: stab.noiNet, revStab: stab.rev,
    salePrice, saleNet, exitTax, exitNoi,
  };
  if (detail) Object.assign(out, { rows, sched, cfU, cfE, capex, loanDraw, T, years: Array.from({ length: T }, (_, t) => BASE_YEAR + t) });
  return out;
}

// NPV split into its parts, for the waterfall.
export function npvParts(m, lv) {
  const d = t => (1 + lv.hurdleU) ** -t;
  const capexPV = -(m.capex[0] * d(0) + m.capex[1] * d(1));
  let opsPV = 0, taxPV = 0;
  m.rows.forEach((row, i) => { opsPV += row.noiNet * d(i + 2); taxPV -= m.sched[i].taxU * d(i + 2); });
  const exitPV = m.saleNet * d(m.T - 1);
  const exitTaxPV = -m.exitTax * d(m.T - 1);
  return [
    { label: 'Build cost', v: capexPV },
    { label: 'Operating profit', v: opsPV },
    { label: 'Income tax', v: taxPV },
    { label: 'Sale value, year 10', v: exitPV },
    { label: 'Tax on sale', v: exitTaxPV },
  ];
}

// ---------- Monte Carlo ----------
function cholesky(A) {
  const n = A.length, L = A.map(() => new Array(n).fill(0));
  for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) {
    let s = A[i][j];
    for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k];
    L[i][j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j][j];
  }
  return L;
}
export function corrMatrix() {
  const n = INPUT_KEYS.length, A = INPUT_KEYS.map((_, i) => INPUT_KEYS.map((_, j) => (i === j ? 1 : 0)));
  for (const [a, b, rho] of CORR) { const i = INPUT_KEYS.indexOf(a), j = INPUT_KEYS.indexOf(b); A[i][j] = A[j][i] = rho; }
  return A;
}
const L_CHOL = cholesky(corrMatrix());

// One correlated draw: returns { u: uniforms by key, x: values by key }.
export function draw(r, inputs) {
  const e = INPUT_KEYS.map(() => gauss(r));
  const z = L_CHOL.map(row => row.reduce((s, l, k) => s + l * e[k], 0));
  const x = {}, u = {};
  inputs.forEach((inp, i) => { u[inp.key] = normCdf(z[i]); x[inp.key] = dist.quantile(inp.d, u[inp.key]); });
  return { x, u };
}

export function simulate(lv, n = lv.trials, seed = lv.seed) {
  const r = rng(seed), inputs = effectiveInputs(lv);
  const out = { n, x: {}, irrU: new Float64Array(n), irrE: new Float64Array(n), npvU: new Float64Array(n), npvE: new Float64Array(n), multiple: new Float64Array(n), minDscr: new Float64Array(n), yoc: new Float64Array(n), total: new Float64Array(n) };
  for (const k of INPUT_KEYS) out.x[k] = new Float64Array(n);
  for (let s = 0; s < n; s++) {
    const { x } = draw(r, inputs);
    const m = model(x, lv);
    for (const k of INPUT_KEYS) out.x[k][s] = x[k];
    out.irrU[s] = m.irrU; out.irrE[s] = m.irrE; out.npvU[s] = m.npvU; out.npvE[s] = m.npvE;
    out.multiple[s] = m.multiple; out.minDscr[s] = m.minDscr; out.yoc[s] = m.yoc; out.total[s] = m.total;
  }
  return out;
}

// ---------- statistics ----------
export function sorted(a) { return Float64Array.from(a).filter(v => Number.isFinite(v)).sort(); }
export function quantile(sortedArr, p) {
  if (!sortedArr.length) return NaN;
  const h = (sortedArr.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
  return sortedArr[lo] + (sortedArr[hi] - sortedArr[lo]) * (h - lo);
}
export function mean(a) { let s = 0, n = 0; for (const v of a) if (Number.isFinite(v)) { s += v; n++; } return s / n; }
export function sd(a) { const m = mean(a); let s = 0, n = 0; for (const v of a) if (Number.isFinite(v)) { s += (v - m) ** 2; n++; } return Math.sqrt(s / (n - 1)); }
export function probBelow(a, k) { let c = 0, n = 0; for (const v of a) if (Number.isFinite(v)) { n++; if (v < k) c++; } return c / n; }
export function summary(a) {
  const s = sorted(a);
  return { mean: mean(s), sd: sd(s), p5: quantile(s, 0.05), p10: quantile(s, 0.10), p50: quantile(s, 0.5), p90: quantile(s, 0.90), p95: quantile(s, 0.95), min: s[0], max: s[s.length - 1], n: s.length,
    es5: (() => { const k = Math.max(1, Math.floor(s.length * 0.05)); let t = 0; for (let i = 0; i < k; i++) t += s[i]; return t / k; })() };
}
export function histogram(a, bins, lo, hi) {
  const s = sorted(a);
  lo = lo ?? s[0]; hi = hi ?? s[s.length - 1];
  const w = (hi - lo) / bins, counts = new Array(bins).fill(0);
  for (const v of s) { const b = Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / w))); counts[b]++; }
  return counts.map((c, i) => ({ x0: lo + i * w, x1: lo + (i + 1) * w, c, f: c / s.length }));
}
function ranks(a) {
  const idx = Array.from(a, (v, i) => i).sort((i, j) => a[i] - a[j]);
  const r = new Float64Array(a.length);
  let i = 0;
  while (i < idx.length) {
    let j = i; while (j + 1 < idx.length && a[idx[j + 1]] === a[idx[i]]) j++;
    const rk = (i + j) / 2; for (let k = i; k <= j; k++) r[idx[k]] = rk; i = j + 1;
  }
  return r;
}
export function spearman(a, b) {
  const keep = []; for (let i = 0; i < a.length; i++) if (Number.isFinite(a[i]) && Number.isFinite(b[i])) keep.push(i);
  const ra = ranks(Float64Array.from(keep, i => a[i])), rb = ranks(Float64Array.from(keep, i => b[i]));
  const ma = mean(ra), mb = mean(rb); let num = 0, da = 0, db = 0;
  for (let i = 0; i < ra.length; i++) { num += (ra[i] - ma) * (rb[i] - mb); da += (ra[i] - ma) ** 2; db += (rb[i] - mb) ** 2; }
  return num / Math.sqrt(da * db);
}
// Share of output variance explained by each input (normalised squared rank correlation).
export function varianceShare(sim, outKey = 'irrE') {
  const rows = INPUT_KEYS.map(k => ({ key: k, rho: spearman(sim.x[k], sim[outKey]) }));
  const tot = rows.reduce((s, r) => s + r.rho * r.rho, 0);
  return rows.map(r => ({ ...r, share: r.rho * r.rho / tot })).sort((a, b) => b.share - a.share);
}

// ---------- deterministic sensitivity ----------
export function tornado(lv, outKey = 'irrE') {
  const inputs = effectiveInputs(lv), b = baseInputs();
  for (const i of inputs) b[i.key] = dist.base(i.d);
  const base = model(b, lv)[outKey];
  return inputs.map(i => {
    const lo = dist.quantile(i.d, 0.10), hi = dist.quantile(i.d, 0.90);
    const vLo = model({ ...b, [i.key]: lo }, lv)[outKey], vHi = model({ ...b, [i.key]: hi }, lv)[outKey];
    return { key: i.key, label: i.short, lo, hi, vLo, vHi, base, swing: Math.abs(vHi - vLo) };
  }).sort((a, c) => c.swing - a.swing);
}
// Output as each input moves from -20% to +20% of its base value (spider chart).
export function spider(lv, outKey = 'irrE', steps = [-0.2, -0.1, 0, 0.1, 0.2]) {
  const inputs = effectiveInputs(lv), b = {};
  for (const i of inputs) b[i.key] = dist.base(i.d);
  return inputs.filter(i => !['delay', 'overrun', 'cannib'].includes(i.key)).map(i => ({
    key: i.key, label: i.short,
    pts: steps.map(s => ({ s, v: model({ ...b, [i.key]: b[i.key] * (1 + s) }, lv)[outKey] })),
  }));
}
export function grid(lv, kx, ky, nx = 9, ny = 9, outKey = 'irrE') {
  const inputs = effectiveInputs(lv), b = {};
  for (const i of inputs) b[i.key] = dist.base(i.d);
  const ix = inputs.find(i => i.key === kx), iy = inputs.find(i => i.key === ky);
  const xs = Array.from({ length: nx }, (_, k) => dist.quantile(ix.d, 0.05 + 0.9 * k / (nx - 1)));
  const ys = Array.from({ length: ny }, (_, k) => dist.quantile(iy.d, 0.05 + 0.9 * k / (ny - 1)));
  const z = ys.map(y => xs.map(x => model({ ...b, [kx]: x, [ky]: y }, lv)[outKey]));
  return { xs, ys, z, base: model(b, lv)[outKey], bx: b[kx], by: b[ky] };
}

// ---------- decision rule ----------
export function decision(sim, lv) {
  const e = summary(sim.irrE), d = summary(sim.minDscr);
  const pLoss = probBelow(sim.npvU, 0);
  const checks = [
    { label: 'Typical equity return beats the hurdle', test: `Median equity IRR ≥ ${(lv.hurdleE * 100).toFixed(0)}%`, value: e.p50, ok: e.p50 >= lv.hurdleE, fmt: 'pct1' },
    { label: 'Value is created more often than not', test: 'Chance the project destroys value ≤ 30%', value: pLoss, ok: pLoss <= 0.30, fmt: 'pct0' },
    { label: 'The loan stays safe in a bad year', test: 'Debt cover in a 1-in-10 bad case ≥ 1.20×', value: d.p10, ok: !(lv.ltc > 0) || d.p10 >= 1.2, fmt: 'x2' },
    { label: 'Debt is kept modest', test: 'Loan-to-cost ≤ 55%', value: lv.ltc, ok: lv.ltc <= 0.55, fmt: 'pct0' },
  ];
  const passed = checks.filter(c => c.ok).length;
  const verdict = passed === checks.length ? 'Approve' : passed >= checks.length - 1 ? 'Approve with conditions' : 'Do not approve as proposed';
  return { checks, passed, verdict, tone: passed === checks.length ? 'good' : passed >= checks.length - 1 ? 'warn' : 'bad', pLoss };
}

// ---------- break-even: how far can one assumption move before NPV hits zero? ----------
export function breakeven(lv, key, outKey = 'npvU', target = 0) {
  const inputs = effectiveInputs(lv), b = {};
  for (const i of inputs) b[i.key] = dist.base(i.d);
  const f = v => model({ ...b, [key]: v }, lv)[outKey] - target;
  const base = b[key];
  const spans = { adr: [80, 400], occ: [0.2, 0.99], growth: [-0.05, 0.08], gop: [0.2, 0.65], overrun: [-0.2, 1.5], delay: [0, 36], rate: [0.01, 0.2], exitCap: [0.03, 0.2], cannib: [0, 6e6] };
  let [lo, hi] = spans[key];
  let flo = f(lo), fhi = f(hi);
  if (flo * fhi > 0) return { key, base, value: NaN };
  for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2, fm = f(mid); if (flo * fm <= 0) { hi = mid; fhi = fm; } else { lo = mid; flo = fm; } }
  const value = (lo + hi) / 2;
  return { key, base, value, move: base ? value / base - 1 : value - base };
}
