// Engine tests. Run: node --test tests/engine.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../docs/assets/engine.js';

const LV = { ...E.DEFAULT_LEVERS };
const close = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} expected ${b} ± ${tol}, got ${a}`);

test('IRR solves a known cash flow', () => {
  close(E.irr([-100, 110]), 0.10, 1e-6);
  close(E.irr([-1000, 0, 0, 1331]), 0.10, 1e-6);
  assert.ok(Number.isNaN(E.irr([100, 100])), 'no sign change gives NaN');
});

test('NPV at the IRR is zero', () => {
  const cf = [-500, 80, 90, 100, 110, 400];
  close(E.npv(E.irr(cf), cf), 0, 1e-3);
});

test('normal CDF and inverse agree', () => {
  for (const p of [0.01, 0.1, 0.5, 0.9, 0.99]) close(E.normCdf(E.normInv(p)), p, 2e-6, `p=${p}`);
  close(E.normInv(0.975), 1.959964, 1e-5);
});

test('triangular quantile stays in range and hits the mode', () => {
  const d = { type: 'tri', min: -0.04, mode: 0.04, max: 0.30 };
  assert.equal(E.dist.quantile(d, 0), -0.04);
  close(E.dist.quantile(d, 1), 0.30, 1e-12);
  const f = (d.mode - d.min) / (d.max - d.min);
  close(E.dist.quantile(d, f), d.mode, 1e-12);
  close(E.dist.mean(d), 0.10, 1e-12);
});

test('discrete quantile follows the probabilities', () => {
  const d = { type: 'discrete', values: [0, 3, 6, 12], p: [0.5, 0.28, 0.14, 0.08] };
  assert.equal(E.dist.quantile(d, 0.49), 0);
  assert.equal(E.dist.quantile(d, 0.77), 3);
  assert.equal(E.dist.quantile(d, 0.91), 6);
  assert.equal(E.dist.quantile(d, 0.999), 12);
});

test('sources equal uses in the base case', () => {
  const m = E.model(E.baseInputs(), LV, true);
  close(m.land + m.hard + m.soft + m.ffe + m.pre, m.total, 1);
  close(m.equityIn + m.loan, m.total, 1);
  close(m.capex[0] + m.capex[1], m.total, 1);
  close(m.loan / m.total, LV.ltc, 1e-9);
});

test('loan is fully repaid at exit', () => {
  const m = E.model(E.baseInputs(), LV, true);
  const last = m.sched[m.sched.length - 1];
  const exitEquity = m.cfE[m.T - 1] - (m.rows[m.rows.length - 1].noiNet - last.ds - last.taxE);
  close(exitEquity, m.saleNet - m.exitTax - last.close, 1);
  assert.ok(last.close > 0 && last.close < m.loan, 'balance amortises but is not zero after 10 years of a 25-year loan');
});

test('base case is in the calibrated range', () => {
  const m = E.model(E.baseInputs(), LV);
  assert.ok(m.irrU > 0.08 && m.irrU < 0.11, `project IRR ${m.irrU}`);
  assert.ok(m.irrE > m.irrU, 'leverage lifts the equity IRR when the project beats the loan rate');
  assert.ok(m.yoc > 0.085 && m.yoc < 0.10, `yield on cost ${m.yoc}`);
});

test('no loan: equity IRR equals project IRR', () => {
  const m = E.model(E.baseInputs(), { ...LV, ltc: 0 });
  close(m.irrE, m.irrU, 1e-6);
});

test('monotonic responses', () => {
  const b = E.baseInputs();
  const irr = x => E.model({ ...b, ...x }, LV).irrE;
  assert.ok(irr({ adr: 260 }) > irr({ adr: 220 }), 'higher rate, higher IRR');
  assert.ok(irr({ overrun: 0.2 }) < irr({ overrun: 0 }), 'overrun lowers IRR');
  assert.ok(irr({ delay: 12 }) < irr({ delay: 0 }), 'delay lowers IRR');
  assert.ok(irr({ exitCap: 0.09 }) < irr({ exitCap: 0.07 }), 'higher exit cap lowers IRR');
  assert.ok(E.model(b, { ...LV, railBlock: false }).irrE < E.model(b, LV).irrE, 'rail contract adds value');
});

test('simulation is repeatable with a seed', () => {
  const a = E.simulate(LV, 500, 7), b = E.simulate(LV, 500, 7);
  assert.deepEqual(Array.from(a.npvU), Array.from(b.npvU));
});

test('correlations are achieved in the draws', () => {
  const s = E.simulate(LV, 4000, 11);
  // delay takes only four values, and the ties pull its rank correlation down a little
  for (const [a, b, rho] of E.CORR) close(E.spearman(s.x[a], s.x[b]), rho, a === 'delay' || b === 'delay' ? 0.12 : 0.07, `${a}-${b}`);
});

test('skewed risks pull the median below the base case', () => {
  const s = E.simulate(LV, 3000, 3);
  const base = E.model(E.baseInputs(), LV).irrE;
  assert.ok(E.summary(s.irrE).p50 < base);
});

test('fixed-price contract lowers the chance of destroying value', () => {
  const a = E.probBelow(E.simulate({ ...LV, gmp: false }, 3000, 5).npvU, 0);
  const b = E.probBelow(E.simulate({ ...LV, gmp: true }, 3000, 5).npvU, 0);
  assert.ok(b < a, `${b} < ${a}`);
});

test('decision: recommended structure passes, submitted does not fully pass', () => {
  const sub = { ...LV, gmp: false }, rec = { ...LV, gmp: true };
  assert.equal(E.decision(E.simulate(rec), rec).verdict, 'Approve');
  assert.notEqual(E.decision(E.simulate(sub), sub).verdict, 'Approve');
});

test('break-even makes NPV zero', () => {
  for (const k of ['adr', 'occ', 'gop', 'exitCap', 'overrun']) {
    const r = E.breakeven(LV, k);
    assert.ok(Number.isFinite(r.value), k);
    const b = {}; for (const i of E.effectiveInputs(LV)) b[i.key] = E.dist.base(i.d);
    close(E.model({ ...b, [k]: r.value }, LV).npvU, 0, 5e3, k);
  }
});

test('tornado brackets the base and is sorted by swing', () => {
  const t = E.tornado(LV);
  for (let i = 1; i < t.length; i++) assert.ok(t[i - 1].swing >= t[i].swing);
  assert.ok(t.every(r => Number.isFinite(r.vLo) && Number.isFinite(r.vHi)));
});

test('variance shares sum to one', () => {
  const s = E.simulate(LV, 2000, 9);
  close(E.varianceShare(s).reduce((a, r) => a + r.share, 0), 1, 1e-9);
});

test('NPV parts add up to NPV', () => {
  const m = E.model(E.baseInputs(), LV, true);
  close(E.npvParts(m, LV).reduce((a, p) => a + p.v, 0), m.npvU, 1);
});
