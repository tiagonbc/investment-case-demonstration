// Investment Case Studio - app shell, pages and the board deck. No dependencies.
import * as E from './engine.js';
import * as K from './charts.js';
const { f, C, esc } = K;

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('ics.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ics.' + k, JSON.stringify(v)); } catch { /* private mode */ } },
};

// ---------- state ----------
const ORIGINAL = E.INPUTS.map(i => JSON.parse(JSON.stringify(i.d)));
const savedD = store.get('dists', null);
if (Array.isArray(savedD) && savedD.length === E.INPUTS.length) savedD.forEach((d, i) => { if (d && d.type === E.INPUTS[i].d.type) E.INPUTS[i].d = d; });
const state = {
  lv: { ...E.DEFAULT_LEVERS, ...store.get('levers', {}) },
  seen: new Set(store.get('seen', [])),
  out: 'irrE', spiderOn: 'adr', hx: 'adr', hy: 'occ', cf: 'U', matrix: 'inherent', riskSel: null,
  slide: 0, vote: store.get('vote', null),
  manual: null,
};
// ---------- design options ----------
const LOOKS = {
  original: { label: 'Original', pal: { blue: '#2a6fc0', orange: '#d4652a', teal: '#1f9e78' }, note: 'Major Rock colours, card layout.' },
  modern: { label: 'Modern dashboard', pal: { blue: '#4f5bd5', orange: '#d9672e', teal: '#16a085' }, note: 'Sidebar navigation, KPI cards, product-style analytics.' },
  excel: { label: 'Excel workbook', pal: { blue: '#4472c4', orange: '#e0701f', teal: '#2e9e8f' }, note: 'Ribbon, formula bar, gridlines and sheet tabs; blue font marks inputs.' },
  bench: { label: 'Benchmarked IC memo', pal: { blue: '#2f6aa3', orange: '#c8742a', teal: '#3a9b7d' }, note: 'Investment-committee memo practice: recommendation first, numbered exhibits.' },
};
const lookFromUrl = new URLSearchParams(location.search).get('look');
const DEFAULT_LOOK = 'bench';
const savedLook = store.get('look', DEFAULT_LOOK);
state.look = LOOKS[lookFromUrl] ? lookFromUrl : LOOKS[savedLook] ? savedLook : DEFAULT_LOOK;
function applyLook(l) {
  state.look = l; store.set('look', l);
  document.documentElement.dataset.look = l;
  Object.assign(C, LOOKS[l].pal);
}
applyLook(state.look);
const saveLevers = () => store.set('levers', state.lv);
const saveDists = () => store.set('dists', E.INPUTS.map(i => i.d));

const submitted = lv => ({ ...lv, gmp: false });
const recommended = lv => ({ ...lv, gmp: true, railBlock: true, ltc: Math.min(lv.ltc, 0.5) });

const cache = new Map();
const ckey = (lv, tag) => tag + JSON.stringify([lv, E.INPUTS.map(i => i.d)]);
function memo(tag, lv, fn) { const k = ckey(lv, tag); if (!cache.has(k)) { if (cache.size > 40) cache.clear(); cache.set(k, fn()); } return cache.get(k); }
const sim = lv => memo('sim', lv, () => E.simulate(lv));
const baseX = lv => { const x = {}; for (const i of E.effectiveInputs(lv)) x[i.key] = E.dist.base(i.d); return x; };
const det = lv => memo('det', lv, () => E.model(baseX(lv), lv, true));
const stats = (lv, k) => memo('st' + k, lv, () => E.summary(sim(lv)[k]));
const decide = lv => memo('dec', lv, () => E.decision(sim(lv), lv));
const pLoss = lv => memo('pl', lv, () => E.probBelow(sim(lv).npvU, 0));
const inputBy = k => E.INPUTS.find(i => i.key === k);
const fmtIn = k => v => K.fmtBy(inputBy(k).fmt, v);

function cdfOf(d, v) {
  if (d.type === 'normal') return E.normCdf((v - d.mean) / d.sd);
  if (d.type === 'tri') { const { min: a, mode: c, max: b } = d; if (v <= a) return 0; if (v <= c) return (v - a) ** 2 / ((b - a) * (c - a)); if (v < b) return 1 - (b - v) ** 2 / ((b - a) * (b - c)); return 1; }
  return 0;
}

// ---------- icons ----------
const P = {
  screen: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  model: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/>',
  inputs: '<path d="M3 20h18"/><path d="M4 20c3 0 4-13 8-13s5 13 8 13"/>',
  simulate: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="15.5" cy="8.5" r="1.3" fill="currentColor"/><circle cx="8.5" cy="15.5" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  sensitivity: '<path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  risks: '<path d="M12 3 2 20h20L12 3z"/><path d="M12 10v4M12 17h.01"/>',
  swot: '<rect x="3" y="3" width="8" height="8" rx="1.5"/><rect x="13" y="3" width="8" height="8" rx="1.5"/><rect x="3" y="13" width="8" height="8" rx="1.5"/><rect x="13" y="13" width="8" height="8" rx="1.5"/>',
  board: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4M8 20h8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  check: '<path d="m5 12 5 5 9-10"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.5h.01"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  play: '<path d="M7 5v14l11-7z"/>',
  print: '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
  full: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  left: '<path d="M15 6l-6 6 6 6"/>',
  right: '<path d="M9 6l6 6-6 6"/>',
  peak: '<path d="M2 20 9 8l4 6 3-4 6 10z"/>',
};
const ico = (k, cls = '') => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[k]}</svg>`;
const pill = (tone, text) => `<span class="pill ${tone}">${ico(tone === 'good' ? 'check' : tone === 'bad' ? 'x' : 'alert')}${esc(text)}</span>`;

// ---------- workflow ----------
const STEPS = [
  { id: 'screen', title: 'Screen', long: 'Screen the opportunity', icon: 'screen', does: 'Mandate fit, market facts and the pipeline it competes with.', out: 'Go / no-go to model it' },
  { id: 'model', title: 'Model', long: 'Build the financial model', icon: 'model', does: 'Budget, sources and uses, 10-year cash flows, IRR, NPV and debt cover.', out: 'Base-case returns' },
  { id: 'inputs', title: 'Inputs', long: 'Put ranges on the assumptions', icon: 'inputs', does: 'A probability curve for each of the 9 assumptions that matter, with correlations.', out: 'Input distributions' },
  { id: 'simulate', title: 'Simulate', long: 'Run the Monte Carlo', icon: 'simulate', does: 'Draw from every curve, rebuild the cash flows, repeat 5,000 times.', out: 'Distribution of NPV and IRR' },
  { id: 'sensitivity', title: 'Sensitivity', long: 'Find what moves the answer', icon: 'sensitivity', does: 'Tornado, spider, two-way grid and break-even for every input.', out: 'The 3 numbers to diligence' },
  { id: 'risks', title: 'Risks', long: 'Risks and opportunities', icon: 'risks', does: 'A register where each risk is priced in IRR points, with owner and mitigation.', out: 'Conditions for approval' },
  { id: 'swot', title: 'SWOT', long: 'SWOT', icon: 'swot', does: 'Strengths, weaknesses, opportunities and threats, each backed by a number.', out: 'Strategy on one page' },
  { id: 'board', title: 'Board', long: 'Board presentation', icon: 'board', does: 'A 10-slide paper with a recommendation, conditions and a vote.', out: 'Approve or decline' },
];
const stepOf = id => STEPS.findIndex(s => s.id === id);

// ---------- shared pieces ----------
function head(id, h1, lead, pqw) {
  const i = stepOf(id), s = STEPS[i];
  return memoStrip() + `<div class="head"><div class="eyebrow">Step ${i + 1} of ${STEPS.length} · ${esc(s.long)}</div><h1>${h1}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div>
  ${pqw ? `<div class="pqw"><div><h4>The question</h4><p>${pqw[0]}</p></div><div><h4>What this page does</h4><p>${pqw[1]}</p></div><div><h4>Why it matters</h4><p>${pqw[2]}</p></div></div>` : ''}`;
}
// Recommendation-first strip (shown in the benchmarked design on every page).
function memoStrip() {
  const rec = recommended(state.lv), d = decide(rec), m = det(rec);
  return `<div class="memo" role="note"><div class="memo-v"><span>Recommendation</span><b>${esc(d.verdict)}</b><em>with a fixed-price build contract and the rail agreement</em></div>
    <div><span>Equity cheque</span><b>${f.money(m.equityIn, 1)}</b></div><div><span>Median equity IRR</span><b>${f.pct(stats(rec, 'irrE').p50)}</b></div>
    <div><span>Chance of value loss</span><b>${f.pct(pLoss(rec), 0)}</b></div><div><span>Median NPV</span><b>${f.money(stats(rec, 'npvU').p50, 1)}</b></div></div>`;
}
function pager(id) {
  const i = stepOf(id), prev = STEPS[i - 1], next = STEPS[i + 1];
  return `<nav class="pager" aria-label="Workflow">${prev ? `<a href="#/${prev.id}"><small>← Step ${i}</small><span>${esc(prev.long)}</span></a>` : `<a href="#/"><small>← Start</small><span>Overview</span></a>`}
  ${next ? `<a class="next" href="#/${next.id}"><small>Step ${i + 2} →</small><span>${esc(next.long)}</span></a>` : `<a class="next" href="#/about"><small>Who built this →</small><span>About Tiago Costa</span></a>`}</nav>`;
}
function leversBar() {
  const lv = state.lv;
  return `<div class="levers noprint" id="levers"><span class="lt">Deal structure</span>
    <label class="lever">Loan-to-cost <input type="range" min="0" max="0.7" step="0.05" value="${lv.ltc}" data-lv="ltc"><output>${f.pct(lv.ltc, 0)}</output></label>
    <label class="tog"><input type="checkbox" data-lv="railBlock" ${lv.railBlock ? 'checked' : ''}>Rail guest contract (${f.int(lv.railNights)} nights)</label>
    <label class="tog"><input type="checkbox" data-lv="gmp" ${lv.gmp ? 'checked' : ''}>Fixed-price build contract</label>
    <label class="lever">Hurdle, equity <input type="range" min="0.07" max="0.15" step="0.005" value="${lv.hurdleE}" data-lv="hurdleE"><output>${f.pct(lv.hurdleE, 1)}</output></label>
    <button class="btn reset" data-reset-lv>Reset</button></div>`;
}
function bindLevers() {
  const el = $('#levers'); if (!el) return;
  $$('input[data-lv]', el).forEach(inp => {
    const k = inp.dataset.lv;
    inp.addEventListener('input', () => { if (inp.type === 'range') inp.nextElementSibling.textContent = k === 'ltc' ? f.pct(+inp.value, 0) : f.pct(+inp.value, 1); });
    inp.addEventListener('change', () => { state.lv[k] = inp.type === 'checkbox' ? inp.checked : +inp.value; saveLevers(); state.manual = null; render(true); });
  });
  $('[data-reset-lv]', el).addEventListener('click', () => { state.lv = { ...E.DEFAULT_LEVERS }; saveLevers(); state.manual = null; render(true); });
}
function verdictBlock(lv, title) {
  const d = decide(lv);
  return `<div class="verdict ${d.tone}"><div class="ico">${ico(d.tone === 'good' ? 'check' : d.tone === 'bad' ? 'x' : 'alert')}</div>
    <div><div class="mut small">${esc(title)}</div><div class="big">${esc(d.verdict)}</div>
    <div class="checks">${d.checks.map(c => `<div class="chkrow"><span style="color:var(--${c.ok ? 'good' : 'bad'})">${ico(c.ok ? 'check' : 'x')}</span><div>${esc(c.label)} <span class="t">· ${esc(c.test)}</span></div><b>${esc(K.fmtBy(c.fmt, c.value))}</b></div>`).join('')}</div>
    <div class="mut small" style="margin-top:10px">${d.passed} of ${d.checks.length} tests passed on ${f.int(lv.trials)} simulated futures.</div></div></div>`;
}
const kpi = (l, v, n, cls = '') => `<div class="kpi ${cls}"><div class="l">${esc(l)}</div><div class="v">${v}</div>${n ? `<div class="n">${n}</div>` : ''}</div>`;
const howto = t => `<div class="howto"><b>How to read it:</b> ${t}</div>`;

// ---------- page: overview ----------
function pageHome() {
  const lv = state.lv, rec = recommended(lv), sub = submitted(lv);
  const m = det(rec), se = stats(rec, 'irrE'), sn = stats(rec, 'npvU');
  const dSub = decide(sub);
  const failed = dSub.checks.filter(c => !c.ok);
  const MAP = [
    ['Industry, market and competitive research', 'Screen', 'screen'], ['Pipeline of opportunities and screening', 'Screen', 'screen'],
    ['Financial models, valuations and sensitivity analyses', 'Model · Sensitivity', 'model'], ['Evaluate key assumptions and drivers', 'Inputs · Simulate', 'inputs'],
    ['Due diligence: risks, implications, mitigation', 'Risks', 'risks'], ['Clear materials for investment decisions', 'Board', 'board'],
    ['Portfolio monitoring and value creation', 'Risks (owners, triggers) · SWOT', 'swot'], ['Tailor the message to the audience', 'Board deck vs. analyst pages', 'board'],
  ];
  return {
    html: memoStrip() + `<div class="head"><div class="eyebrow">Case study · hypothetical hotel development</div>
      <h1>Should the family build a 150-room hotel in Kamloops?</h1>
      <p class="lead">Project Riverbend is an invented ${f.money(m.total, 0)} hotel, worked the way an investment analyst would take it to a family office's investment committee: screen it, model it, put a probability on every assumption, simulate 5,000 futures, price the risks, and write the board paper.</p></div>
      <div class="hero-grid">
        <div>${verdictBlock(rec, 'Recommendation (with a fixed-price build contract and the rail contract signed)')}
          <p class="small mut" style="margin-top:10px">As submitted, without the fixed-price contract: <b>${esc(dSub.verdict)}</b>${failed.length ? ' · fails ' + failed.map(c => esc(c.test.toLowerCase())).join('; ') : ''}. That gap is the reason for the condition.</p></div>
        <div class="kpis">
          ${kpi('Total project cost', f.money(m.total, 1), f.money(m.total / E.KEYS, 0) + ' per room')}
          ${kpi('Family equity', f.money(m.equityIn, 1), f.pct(1 - rec.ltc, 0) + ' of cost, rest is a loan')}
          ${kpi('Equity IRR, base case', f.pct(m.irrE), 'one set of planning numbers')}
          ${kpi('Equity IRR, median', f.pct(se.p50), '1-in-10 bad case ' + f.pct(se.p10), 'sage')}
          ${kpi('Chance it destroys value', f.pct(pLoss(rec), 0), 'NPV below zero at ' + f.pct(rec.hurdleU, 1))}
          ${kpi('Value created, median', f.money(sn.p50, 1), 'net present value', 'hero')}
        </div>
      </div>
      <section class="sec"><div class="sec-h"><div><h2>The workflow</h2><p>Eight steps, in the order an analyst works. Every number flows from one model, so a change on any page updates the board deck.</p></div><a class="btn pri" href="#/screen">Start at step 1 ${ico('arrow')}</a></div>
        <div class="flow">${STEPS.map((s, i) => `<a href="#/${s.id}"><div class="num">STEP ${i + 1}</div><h3>${ico(s.icon)}${esc(s.long)}</h3><p>${esc(s.does)}</p><div class="out">→ ${esc(s.out)}</div></a>`).join('')}</div></section>
      <section class="sec grid g21">
        <div class="card"><h2>What the posting asks, and where it is here</h2><p class="sub">Investment Analyst, Toronto, reporting to the Managing Director for investments and capital allocation.</p>
          <div class="tbl-wrap"><table class="t wrap map"><thead><tr><th>Posting</th><th>In this app</th></tr></thead><tbody>
          ${MAP.map(([a, b, l]) => `<tr><td>${esc(a)}</td><td><a href="#/${l}">${esc(b)}</a></td></tr>`).join('')}</tbody></table></div></div>
        <div class="card"><h2>Ground rules</h2><p class="sub">So nobody mistakes the demo for the real thing.</p>
          <ul class="small" style="padding-left:18px;margin:0;display:grid;gap:8px;color:var(--ink2)">
          <li>Project Riverbend does not exist. The site, the budget, the brand and every forecast are assumptions written for this case.</li>
          <li>Facts about Kamloops tourism and the family's businesses come from public pages and are cited where used.</li>
          <li>Nothing here claims knowledge of Major Rock's plans, deals or numbers. Not affiliated with Major Rock or its companies.</li>
          <li>The model is open: change any assumption on the Inputs page and every chart and slide follows.</li></ul></div>
      </section>
      <section class="sec designs"><div class="sec-h"><div><h2>Three design options</h2><p>Same model, same pages, three ways to present them. The choice is remembered, and a link can open a design directly with <span class="mono">?look=modern</span>, <span class="mono">excel</span> or <span class="mono">bench</span>.</p></div></div>
        <div class="dgrid">${Object.entries(LOOKS).filter(([k]) => k !== 'original').map(([k, L], n) => `<button class="dopt ${state.look === k ? 'on' : ''}" data-look="${k}"><span class="dprev dp-${k}"><i></i><i></i><i></i><i></i></span><b>${String.fromCharCode(65 + n)} · ${esc(L.label)}</b><span>${esc(L.note)}</span></button>`).join('')}</div>
        <p class="small mut" style="margin-top:10px">Design C follows published guidance on investment memos and dashboards: the decision and terms first, a one-page summary, three to five headline figures, sourced assumptions and sparing colour (<a href="https://www.hebbia.com/resources/ic-memo-best-practices">Hebbia</a>, <a href="https://longterminvesting.stanford.edu/sites/g/files/sbiybj23856/files/media/file/addepar-investment-memos-and-decision-making.pdf">Stanford and Addepar</a>, <a href="https://corporatefinanceinstitute.com/resources/fpa/financial-dashboards-that-drive-decisions">CFI</a>, <a href="https://www.techtarget.com/data-technologies/tip/10-dashboard-design-principles-and-best-practices">TechTarget</a>). ${state.look !== 'original' ? '<button class="linkbtn" data-look="original">Back to the original design</button>' : ''}</p></section>
      <section class="sec"><div class="me-card"><div class="av">TC</div><div><h3>Built by Tiago Costa</h3><p>In 2015–16 he wrote the business plan that took EDP Solar, a new distributed solar business unit in Brazil, to EDP's Executive Board, which approved it and ordered a pilot. Same workflow as this app: IRR and NPV against the cost of equity, sensitivities, a risk register, a phased plan. Since 2020 he has also run finance for his family's home-building business.</p></div><a class="btn" href="#/about">His story ${ico('arrow')}</a></div></section>`,
  };
}

// ---------- page: screen ----------
function pageScreen() {
  const lv = state.lv, m = det(lv), d = decide(lv);
  const railShare = lv.railBlock ? lv.railNights / E.ROOM_NIGHTS : 0;
  const score = [
    ['Builds on what the family already runs well', 'Invictus already owns and operates a Kamloops hotel, so management, purchasing and staff training are shared', 'good', 'Strong'],
    ['Long-term hold, no forced sale', 'Permanent family capital; the year-10 sale in the model only measures value', 'good', 'Strong'],
    ['Return beats the cost of capital', `Base-case project IRR ${f.pct(m.irrU)} vs ${f.pct(lv.hurdleU, 1)} hurdle; median after simulation is lower (step 4)`, m.irrU > lv.hurdleU ? 'warn' : 'bad', 'Check in model'],
    ['Downside is survivable', `Loan-to-cost ${f.pct(lv.ltc, 0)}; lowest debt cover in the base case ${f.x(m.minDscr)}`, lv.ltc <= 0.55 ? 'good' : 'warn', lv.ltc <= 0.55 ? 'Yes' : 'Watch'],
    ['Demand is partly contracted', lv.railBlock ? `Rail guests cover ${f.pct(railShare, 0)} of room nights under a contract` : 'No rail contract in this scenario: all demand is open-market', lv.railBlock ? 'good' : 'warn', lv.railBlock ? 'Yes' : 'No'],
    ['Single asset in one market', 'Concentration in Kamloops on top of the existing hotel; cannibalisation is modelled', 'warn', 'Watch'],
    ['Community and environment', 'New jobs, meeting space for local events; an efficient building lowers energy cost (an opportunity on step 6)', 'good', 'Positive'],
  ];
  const pipeline = [
    ['Project Riverbend: 150-room hotel, Kamloops', 'Real estate (Invictus-type)', '~$40M', 'Advance to full model', 'good', 'Fits existing know-how; partly contracted demand; returns near the hurdle, so the risk work decides it.'],
    ['50:50 partnership in a BC building-products distributor', 'Private equity (Alder Bay-type)', 'FCF ~$2.5M', 'Advance next quarter', 'good', 'Inside the $1–5M free-cash-flow range, low debt, owner staying on. Needs a quality-of-earnings review.'],
    ['Industrial strata units, Kamloops', 'Real estate', '~$14M', 'Hold', 'warn', 'Good location, but the going-in yield is below the hurdle at today\'s prices. Revisit if prices soften.'],
    ['Rooftop solar and heat pumps across the family\'s hotels', 'Operations / energy', '~$1.5M', 'Quick study', 'good', 'Small, low-risk and fast: cuts energy cost on assets already owned. The analyst\'s own EDP Solar background applies.'],
    ['Minority stake in a regional tour operator', 'Private equity', '~$6M', 'Decline', 'bad', 'Minority position with no control and thin, seasonal cash flow. Fails the partnership test.'],
  ];
  return {
    html: head('screen', 'Is Project Riverbend worth a full model?',
      'Before building anything, check the idea against the family\'s mandate and the facts on the ground. Most ideas should stop here, cheaply.',
      ['Does a new Kamloops hotel fit how this family invests, and does the market support it?', 'Lays out the thesis, the public facts, a mandate scorecard and the other ideas competing for the same capital.', 'Analyst time and the family\'s capital are both limited. Screening keeps the pipeline honest.']) + `
      <div class="grid g21">
        <div class="card"><h2>The idea in one paragraph</h2><p class="sub">A hypothetical project, written for this case.</p>
          <p>Build a <b>150-room upscale select-service hotel</b> with a restaurant, a bar and about 6,000 sq ft of meeting space on a riverfront site in Kamloops, BC. Construction runs through 2027–28 and the hotel opens in January 2029. The owner operates it under a brand franchise, the way the family already runs its existing Kamloops hotel.</p>
          <p>Kamloops is the overnight stop on two of the family rail company's Canadian routes, so a contract for <b>${f.int(lv.railNights)} rail-guest room nights a year</b>, at an arm's-length rate, would anchor demand from April to October. Meetings and local events fill the shoulder seasons.</p>
          <h3 style="margin-top:14px">The thesis in three lines</h3>
          <ul style="padding-left:18px;margin:8px 0 0;display:grid;gap:6px;color:var(--ink2)">
            <li><b>Contracted base:</b> about ${f.pct(lv.railNights / E.ROOM_NIGHTS, 0)} of room nights are signed before the doors open.</li>
            <li><b>Shared platform:</b> one management team for two hotels saves about ${f.money(E.PROJECT.synergy, 1)} a year.</li>
            <li><b>Patient capital:</b> no forced sale, low debt, so a bad year is survivable.</li></ul></div>
        <div class="card"><h2>Public facts that frame it</h2><p class="sub">From public pages, read November 2026.</p>
          <div class="facts">
            <div class="fact"><div><div class="v">~2M</div></div><div>visitors to Kamloops in 2024, with about $316M of direct spending <div class="s">Tourism Kamloops, quoted in an Invictus Properties news release, Dec 2025</div></div></div>
            <div class="fact"><div><div class="v">2</div></div><div>Rocky Mountaineer routes stop overnight in Kamloops (Vancouver–Banff/Lake Louise and Vancouver–Jasper) <div class="s">rockymountaineer.com route pages</div></div></div>
            <div class="fact"><div><div class="v">150</div></div><div>employees at the family's existing Kamloops hotel, the most-awarded property at the 2025 BC Hotel Association awards <div class="s">Invictus Properties news, 2025</div></div></div>
            <div class="fact"><div><div class="v">35 yrs</div></div><div>of rail tourism; 2.3M+ guests on the Canadian routes, with a US service extended to Salt Lake City in 2026 <div class="s">trade press on the Canyon Spirit rebrand</div></div></div>
          </div></div>
      </div>
      <div class="card sec"><h2>Mandate scorecard</h2><p class="sub">The test any family-office idea has to pass before it gets a model. Live: the return and debt rows update with the deal structure.</p>
        <div class="tbl-wrap"><table class="t wrap"><thead><tr><th>Test</th><th>Evidence</th><th style="text-align:right">Result</th></tr></thead><tbody>
        ${score.map(([a, b, t, l]) => `<tr><td><b>${esc(a)}</b></td><td class="muted">${esc(b)}</td><td style="text-align:right">${pill(t, l)}</td></tr>`).join('')}</tbody></table></div>
        ${howto('green means the idea fits the mandate, amber means it fits with a condition to check in the model, red would stop it here. Riverbend passes with two items to test: the return after uncertainty, and concentration.')}</div>
      <div class="card sec"><h2>The pipeline it competes with</h2><p class="sub">Capital goes to the best idea, not the first one. Five hypothetical ideas screened this quarter.</p>
        <div class="tbl-wrap"><table class="t wrap"><thead><tr><th>Idea</th><th>Type</th><th>Size</th><th>Outcome</th><th>Reason</th></tr></thead><tbody>
        ${pipeline.map(r => `<tr><td><b>${esc(r[0])}</b></td><td class="muted">${esc(r[1])}</td><td>${esc(r[2])}</td><td>${pill(r[4], r[3])}</td><td class="muted">${esc(r[5])}</td></tr>`).join('')}</tbody></table></div></div>
      ${pager('screen')}`,
  };
}

// ---------- page: model ----------
function pageModel() {
  const lv = state.lv, m = det(lv), parts = E.npvParts(m, lv);
  const uses = [['Land', m.land], ['Building (hard cost)', m.hard], ['Design, permits, fees (soft cost)', m.soft], ['Furniture and equipment', m.ffe], ['Pre-opening and launch', m.pre]];
  const years = m.years;
  const rows = m.rows, sched = m.sched;
  const cell = v => `<td class="${v < 0 ? 'neg' : ''}">${f.money(v, 2)}</td>`;
  const line = (label, get, cls = '', fmt) => `<tr class="${cls}"><td>${label}</td>${rows.map((r, i) => fmt ? `<td>${fmt(get(r, i))}</td>` : cell(get(r, i))).join('')}</tr>`;
  return {
    html: head('model', 'What does the base case earn?',
      'One set of planning numbers, built into a ten-year model the way a lender and an owner would read it: what it costs, how it is paid for, what cash comes back, and when.',
      ['If every assumption lands on plan, what return does the family make?', 'Builds the budget, sources and uses, a ten-year pro forma, the loan schedule, and IRR and NPV for the project and for the family\'s equity.', 'It is the starting point. Steps 3 and 4 show why a single base case is not enough.']) + leversBar() + `
      <div class="kpis">
        ${kpi('Total project cost', f.money(m.total, 1), `budget ${f.money(m.budget, 1)} + expected overrun`)}
        ${kpi('Family equity', f.money(m.equityIn, 1), `loan ${f.money(m.loan, 1)}`)}
        ${kpi('Operating profit, year 3', f.money(m.noiStab, 2), `yield on cost ${f.pct(m.yoc)}`)}
        ${kpi('Project IRR', f.pct(m.irrU), `after tax, no debt · hurdle ${f.pct(lv.hurdleU, 1)}`)}
        ${kpi('Equity IRR', f.pct(m.irrE), `with the loan · hurdle ${f.pct(lv.hurdleE, 1)}`, 'sage')}
        ${kpi('NPV', f.money(m.npvU, 1), `value created at ${f.pct(lv.hurdleU, 1)}`, 'hero')}
        ${kpi('Equity multiple', f.x(m.multiple), 'cash back per $1 in')}
        ${kpi('Lowest debt cover', lv.ltc > 0 ? f.x(m.minDscr) : 'No loan', 'operating profit / loan payment')}
      </div>
      <div class="grid g2 sec">
        <div class="card"><h2>Sources and uses</h2><p class="sub">Where the money goes, and who puts it in.</p>
          <div class="tbl-wrap"><table class="t"><thead><tr><th>Uses</th><th>Amount</th><th>Per room</th><th>Share</th></tr></thead><tbody>
          ${uses.map(([l, v]) => `<tr><td>${l}</td><td>${f.money(v, 2)}</td><td>${f.money(v / E.KEYS, 0)}</td><td>${f.pct(v / m.total, 0)}</td></tr>`).join('')}
          <tr class="sum"><td>Total</td><td>${f.money(m.total, 2)}</td><td>${f.money(m.total / E.KEYS, 0)}</td><td>100%</td></tr></tbody>
          <thead><tr><th>Sources</th><th></th><th></th><th></th></tr></thead><tbody>
          <tr><td>Family equity</td><td>${f.money(m.equityIn, 2)}</td><td>${f.money(m.equityIn / E.KEYS, 0)}</td><td>${f.pct(m.equityIn / m.total, 0)}</td></tr>
          <tr><td>Construction-to-term loan</td><td>${f.money(m.loan, 2)}</td><td>${f.money(m.loan / E.KEYS, 0)}</td><td>${f.pct(m.loan / m.total, 0)}</td></tr>
          <tr class="sub"><td>Interest added to the loan while building</td><td>${f.money(m.capInt, 2)}</td><td></td><td></td></tr></tbody></table></div>
          ${howto('the loan is drawn alongside the equity as the building goes up, and the interest during construction is added to the loan. It amortises over 25 years once the hotel opens.')}</div>
        <div class="card"><h2>Where the NPV comes from</h2><p class="sub">Each part in today's money, discounted at ${f.pct(lv.hurdleU, 1)}.</p>
          <div class="chart" id="ch-wf"></div>
          ${howto('the build cost is paid first; ten years of operating profit and the value of the hotel in year 10 pay it back. What is left after tax is the value the project creates over the hurdle.')}</div>
      </div>
      <div class="card sec"><div class="sec-h"><div><h2>Cash flow by year</h2><p>${state.cf === 'U' ? 'The project on its own, as if paid in cash.' : 'What the family puts in and takes out, after the loan.'}</p></div>
        <div class="seg" id="cfseg"><button data-cf="U" class="${state.cf === 'U' ? 'on' : ''}">Project</button><button data-cf="E" class="${state.cf === 'E' ? 'on' : ''}">Family equity</button></div></div>
        <div class="legend">${state.cf === 'U' ? `<span><i class="sw" style="background:${C.orange}"></i>Build cost</span><span><i class="sw" style="background:${C.blue}"></i>Operating cash flow after tax</span><span><i class="sw" style="background:${C.teal}"></i>Sale value, year 10</span>` : `<span><i class="sw" style="background:${C.orange}"></i>Equity put in</span><span><i class="sw" style="background:${C.blue}"></i>Cash to the family after loan and tax</span><span><i class="sw" style="background:${C.teal}"></i>Sale value less the loan</span>`}<span><i class="sw line" style="background:${C.ink}"></i>Net cash flow</span></div>
        <div class="chart" id="ch-cf"></div>
        ${howto('two years of spending, a ramp-up year, then steady cash. The tall last bar is the value of the hotel in year 10, which a family that keeps the asset would hold rather than sell.')}</div>
      <div class="card sec"><h2>Ten-year pro forma</h2><p class="sub">Base case. Operating year 1 is 2029. All figures in nominal Canadian dollars.</p>
        <div class="tbl-wrap"><table class="t"><thead><tr><th></th>${rows.map(r => `<th>${r.year}</th>`).join('')}</tr></thead><tbody>
        ${line('Occupancy', r => r.occ, 'sub', v => f.pct(v, 0))}
        ${line('Average room rate', r => r.adr, 'sub', v => '$' + Math.round(v))}
        ${line('Revenue per available room', r => r.revpar, 'sub', v => '$' + Math.round(v))}
        ${line('Rooms revenue', r => r.roomsRev)}
        ${line('Food, meetings and other', r => r.otherRev)}
        ${line('<b>Total revenue</b>', r => r.rev, 'hl')}
        ${line('Gross operating profit', r => r.gop)}
        ${line('Management and brand fees', r => -r.fees)}
        ${line('Property tax and insurance', r => -r.fixed)}
        ${line('Reserve for furniture and equipment', r => -r.reserve)}
        ${line('Shared services with existing hotel', r => r.synergy)}
        ${line('<b>Operating profit (NOI)</b>', r => r.noi, 'hl')}
        ${line('Profit lost at the existing hotel', r => -r.cannib)}
        ${line('<b>Net to the family\'s portfolio</b>', r => r.noiNet, 'sum')}
        ${line('Loan payment', (r, i) => -sched[i].ds)}
        ${line('Debt cover (NOI / payment)', (r, i) => sched[i].dscr, 'sub', v => Number.isFinite(v) ? f.x(v) : '–')}
        ${line('Income tax (with loan)', (r, i) => -sched[i].taxE)}
        ${line('<b>Cash to the family</b>', (r, i) => m.cfE[i + 2] - (i === rows.length - 1 ? m.saleNet - m.exitTax - sched[sched.length - 1].close : 0), 'sum')}
        </tbody></table></div>
        ${howto('read down a column for one year. NOI is the hotel\'s profit before the loan and tax; it is the number lenders and buyers price. The "net to the portfolio" line takes off what the family\'s existing hotel would lose, because the family owns both.')}</div>
      <div class="grid g2 sec">
        <div class="card"><h2>Debt cover by year</h2><p class="sub">Operating profit divided by the loan payment. Lenders usually ask for at least 1.20×.</p><div class="chart" id="ch-dscr"></div>
          ${howto('above the dashed line the hotel pays its loan with room to spare. The ramp-up year is lowest, which is why the loan carries an interest reserve for year one.')}</div>
        <div class="card"><h2>Fixed assumptions</h2><p class="sub">Not simulated. Change them in a real model, not in a demo.</p>
          <div class="tbl-wrap"><table class="t wrap"><tbody>
          ${[['Rooms', '150 keys, 365 nights'], ['Build cost budget', `${f.money(E.PROJECT.hardPerKey, 0)} per room hard cost; soft cost ${f.pct(E.PROJECT.softPct, 0)} of hard`], ['Food, meetings, other', `${f.pct(E.PROJECT.otherRevPct, 0)} of rooms revenue`], ['Fees', `management ${f.pct(E.PROJECT.mgmtFee, 1)} of revenue, brand ${f.pct(E.PROJECT.franchiseFee, 0)} of rooms revenue`], ['Ramp-up', 'occupancy 82% → 94% → 100% of stabilised; rate 93% → 98% → 100%'], ['Rail contract', `${f.int(lv.railNights)} nights a year at ${f.pct(lv.railDiscount, 0)} below the room rate`], ['Tax', `${f.pct(lv.taxRate, 0)} corporate rate; building and furniture written off at 4% and 20% a year`], ['Sale in year 10', `next year's NOI / exit cap rate, less ${f.pct(E.PROJECT.sellCost, 0)} selling costs and tax`]].map(([a, b]) => `<tr><td><b>${a}</b></td><td class="muted">${b}</td></tr>`).join('')}
          </tbody></table></div></div>
      </div>
      ${pager('model')}`,
    mount() {
      bindLevers();
      $$('#cfseg button').forEach(b => b.addEventListener('click', () => { state.cf = b.dataset.cf; render(true); }));
    },
    draw() {
      K.waterfall($('#ch-wf'), { steps: parts, label: 'NPV waterfall' });
      const T = m.T, U = state.cf === 'U';
      const zero = () => new Array(T).fill(0);
      const s1 = zero(), s2 = zero(), s3 = zero();
      if (U) { s1[0] = -m.capex[0]; s1[1] = -m.capex[1]; for (let t = 2; t < T; t++) s2[t] = m.rows[t - 2].noiNet - m.sched[t - 2].taxU; s3[T - 1] = m.saleNet - m.exitTax; }
      else { s1[0] = m.cfE[0]; s1[1] = m.cfE[1]; const endBal = m.sched[m.sched.length - 1].close; for (let t = 2; t < T; t++) s2[t] = m.cfE[t] - (t === T - 1 ? m.saleNet - m.exitTax - endBal : 0); s3[T - 1] = m.saleNet - m.exitTax - endBal; }
      K.cashBars($('#ch-cf'), { years, label: 'Cash flow by year', phase: t => (t < 2 ? 'construction' : t === 2 ? 'opening year' : 'operating'),
        series: U ? [{ label: 'Build cost', color: C.orange, values: s1 }, { label: 'Operating cash flow after tax', color: C.blue, values: s2 }, { label: 'Sale value, year 10', color: C.teal, values: s3 }]
          : [{ label: 'Equity put in', color: C.orange, values: s1 }, { label: 'Cash to the family', color: C.blue, values: s2 }, { label: 'Sale value less the loan', color: C.teal, values: s3 }],
        net: U ? m.cfU : m.cfE });
      if (lv.ltc > 0) K.lines($('#ch-dscr'), { x: m.rows.map(r => r.year), series: [{ label: 'Debt cover', color: C.blue, values: m.sched.map(s => s.dscr) }], fmtY: v => f.x(v), fmtX: v => v, refs: [{ y: 1.2, label: 'Lender minimum 1.20×' }], dots: true, height: 220, xt: m.rows.map(r => r.year).filter((y, i) => i % 2 === 0) });
      else $('#ch-dscr').innerHTML = '<p class="mut">No loan in this scenario, so there is no debt cover to test.</p>';
    },
  };
}

// ---------- page: inputs ----------
function paramFields(i, idx) {
  const d = i.d, sc = i.fmt.startsWith('pct') ? 100 : i.fmt === 'money' ? 1e-3 : 1;
  const u = i.fmt.startsWith('pct') ? '%' : i.fmt === 'money' ? '$K' : i.fmt === 'dollar' ? '$' : '';
  const fld = (name, label, v) => `<label>${label}${u ? ' (' + u + ')' : ''}<input type="number" step="any" data-i="${idx}" data-p="${name}" value="${+(v * sc).toFixed(3)}"></label>`;
  if (d.type === 'normal') return fld('mean', 'Mean', d.mean) + fld('sd', 'Spread (1 sd)', d.sd);
  if (d.type === 'tri') return fld('min', 'Low', d.min) + fld('mode', 'Most likely', d.mode) + fld('max', 'High', d.max);
  if (d.type === 'discrete') return d.values.map((v, k) => `<label>${v} mo (%)<input type="number" step="any" data-i="${idx}" data-p="p${k}" value="${+(d.p[k] * 100).toFixed(1)}"></label>`).join('');
  return '';
}
function pageInputs() {
  const lv = state.lv, s = sim(lv), eff = E.effectiveInputs(lv);
  const realised = E.CORR.map(([a, b]) => E.spearman(s.x[a], s.x[b]));
  return {
    html: head('inputs', 'How wrong could each assumption be?',
      'A base case picks one number for each assumption. Here each of the nine that matter gets a range and a shape, set from experience and market data. Edit any of them and the whole study reruns.',
      ['For each driver of value, what is the realistic range, and is the risk symmetric?', 'Shows a probability curve for each input, its base value, its 1-in-10 low and high, and the correlations between inputs.', 'Returns depend on the shape of the risk, not only on the average. A cost overrun has a long tail; a saving does not.']) + `
      <div class="levers noprint"><span class="lt">Your edits</span><span class="small">Type a new value and press Enter. ${lv.gmp ? '<b>The fixed-price build contract is on, so the overrun and delay curves shown are the narrower contracted ones.</b>' : 'Turn on the fixed-price contract (step 2) to see the overrun and delay curves narrow.'}</span><button class="btn reset" id="reset-d">Restore all inputs</button></div>
      <div class="incards">${eff.map((i, idx) => {
        const d = i.d, p10 = E.dist.quantile(d, 0.1), p90 = E.dist.quantile(d, 0.9), base = E.dist.base(d);
        const lockd = lv.gmp && (i.key === 'overrun' || i.key === 'delay');
        return `<div class="incard"><div class="ihead"><h3>${esc(i.label)}</h3><span class="grp">${esc(i.group)}</span></div>
          <p class="why">${esc(i.why)}</p><div class="chart" id="cv-${i.key}"></div>
          <div class="stats"><span>Low (P10) <b>${esc(K.fmtBy(i.fmt, p10))}</b></span><span>Base <b>${esc(K.fmtBy(i.fmt, base))}</b></span><span>High (P90) <b>${esc(K.fmtBy(i.fmt, p90))}</b></span></div>
          <div class="params">${lockd ? '<span class="small mut">Set by the fixed-price contract.</span>' : paramFields(E.INPUTS[idx], idx)}</div></div>`;
      }).join('')}</div>
      <div class="card sec"><h2>Inputs that move together</h2><p class="sub">Some risks arrive together. Ignoring that makes the bad cases look rarer than they are.</p>
        <div class="tbl-wrap"><table class="t wrap"><thead><tr><th>Pair</th><th>Why they move together</th><th style="text-align:right">Set</th><th style="text-align:right">Achieved in the ${f.int(lv.trials)} draws</th></tr></thead><tbody>
        ${E.CORR.map(([a, b, rho, why], k) => `<tr><td><b>${esc(inputBy(a).short)} ↔ ${esc(inputBy(b).short)}</b></td><td class="muted">${esc(why)}</td><td style="text-align:right">${rho.toFixed(2)}</td><td style="text-align:right">${realised[k].toFixed(2)}</td></tr>`).join('')}
        </tbody></table></div>
        ${howto('a correlation of 0.45 means that when tourism is strong, room rate and occupancy tend to be strong together. The model draws all nine inputs at once through a Gaussian copula, so the pairs keep these relationships. The last column checks that they did; delay reads a little lower because it takes only four values.')}</div>
      ${pager('inputs')}`,
    mount() {
      $$('input[data-p]').forEach(inp => inp.addEventListener('change', () => {
        const i = E.INPUTS[+inp.dataset.i], p = inp.dataset.p, sc = i.fmt.startsWith('pct') ? 100 : i.fmt === 'money' ? 1e-3 : 1;
        const d = JSON.parse(JSON.stringify(i.d)), v = +inp.value;
        if (!Number.isFinite(v)) return;
        if (p.startsWith('p') && d.type === 'discrete') { d.p[+p.slice(1)] = Math.max(0, v / 100); const t = d.p.reduce((a, b) => a + b, 0) || 1; d.p = d.p.map(x => x / t); }
        else d[p] = v / sc;
        if (d.type === 'tri' && !(d.min < d.max && d.mode >= d.min && d.mode <= d.max)) { inp.style.borderColor = C.bad; return; }
        if (d.type === 'normal' && !(d.sd > 0)) { inp.style.borderColor = C.bad; return; }
        i.d = d; saveDists(); state.manual = null; render(true);
      }));
      $('#reset-d').addEventListener('click', () => { E.INPUTS.forEach((i, k) => { i.d = JSON.parse(JSON.stringify(ORIGINAL[k])); }); saveDists(); state.manual = null; render(true); });
    },
    draw() {
      E.effectiveInputs(lv).forEach(i => {
        const d = i.d, fm = fmtIn(i.key);
        K.curve($('#cv-' + i.key), { d, range: E.dist.range(d), pdf: v => E.dist.pdf(d, v), cdf: v => cdfOf(d, v), fmt: fm, base: E.dist.base(d), p10: E.dist.quantile(d, 0.1), p90: E.dist.quantile(d, 0.9), samples: s.x[i.key], tick: v => v + ' mo', height: 110, label: i.label });
      });
    },
  };
}

// ---------- page: simulate ----------
function newManual() { return { r: E.rng(4242), npvs: [], last: null, timer: null, full: false }; }
function pageSimulate() {
  const lv = state.lv, s = sim(lv), m0 = det(lv);
  if (!state.manual) state.manual = newManual();
  const sn = stats(lv, 'npvU'), se = stats(lv, 'irrE'), su = stats(lv, 'irrU'), smu = stats(lv, 'multiple'), sd = stats(lv, 'minDscr');
  const pl = pLoss(lv), pE = E.probBelow(s.irrE, lv.hurdleE);
  const row = (l, st, fm) => `<tr><td>${l}</td><td>${fm(st.p5)}</td><td>${fm(st.p10)}</td><td><b>${fm(st.p50)}</b></td><td>${fm(st.mean)}</td><td>${fm(st.p90)}</td><td>${fm(st.p95)}</td></tr>`;
  return {
    html: head('simulate', 'What happens across 5,000 possible futures?',
      'Monte Carlo simulation: draw one value from every input curve, rebuild the whole ten-year model with those values, record the NPV and IRR, and repeat. The pile of results is the honest answer.',
      ['What is the range of outcomes, and how likely is a loss?', 'Shows one trial at a time so you can watch the mechanics, then the full 5,000-trial result with probabilities.', 'A board approves a range, not a point. This turns one IRR into the odds of falling short, and shows how bad the bad cases are.']) + leversBar() + `
      <div class="card"><div class="sec-h"><div><h2>Watch it work</h2><p>Each click draws all nine inputs at once (black dots), rebuilds the cash flows, and drops the trial's NPV into the pile.</p></div>
        <div class="simbar" style="margin:0"><button class="btn blue" id="b1">${ico('play')}Draw one trial</button><button class="btn" id="b25">Draw 25</button><button class="btn pri" id="ball">Run all ${f.int(lv.trials)}</button><button class="btn" id="brs">Reset</button></div></div>
        <div class="pipe">
          <div class="stage" id="st-in"><h3><span>1 · Sample the inputs</span><span class="counter" id="cnt"></span></h3><div class="mini-in">${E.INPUTS.map(i => `<div class="mi"><div class="nm"><span>${esc(i.short)}</span><b id="mv-${i.key}">–</b></div><div class="chart" id="mc-${i.key}"></div></div>`).join('')}</div></div>
          <div class="arrow">${ico('arrow')}</div>
          <div class="stage" id="st-cf"><h3><span>2 · Rebuild the cash flows</span></h3><div class="chart" id="mcf"></div><div class="small mut" id="mcf-n">Press "Draw one trial" to start.</div></div>
          <div class="arrow">${ico('arrow')}</div>
          <div class="stage" id="st-out"><h3><span>3 · Record the result</span></h3><div class="mut small">NPV of this trial</div><div class="trialnpv" id="tnpv">–</div><div class="small" id="tirr"></div><div class="small mut" id="tlast" style="margin-top:8px"></div></div>
        </div>
        <h3 style="margin:18px 0 6px">4 · The pile grows into a distribution</h3><div class="chart" id="mh"></div>
        ${howto('each bar counts trials with an NPV in that range. Orange bars lost value against the hurdle, blue bars created it. After a few hundred trials the shape stops changing; that is the distribution below.')}</div>
      <section class="sec"><div class="sec-h"><div><h2>Full result: ${f.int(lv.trials)} trials</h2><p>Same model, same inputs, every trial kept. Seeded, so the numbers are repeatable.</p></div></div>
        <div class="kpis">
          ${kpi('Median NPV', f.money(sn.p50, 1), `base case ${f.money(m0.npvU, 1)}`, 'hero')}
          ${kpi('Chance NPV is below zero', f.pct(pl, 0), 'the project earns less than ' + f.pct(lv.hurdleU, 1))}
          ${kpi('Median equity IRR', f.pct(se.p50), `base case ${f.pct(m0.irrE)}`, 'sage')}
          ${kpi('Chance equity misses the hurdle', f.pct(pE, 0), 'IRR below ' + f.pct(lv.hurdleE, 1))}
          ${kpi('NPV at risk (1 in 20)', f.money(sn.p5, 1), 'worst 5% average ' + f.money(sn.es5, 1))}
          ${kpi('Debt cover, 1-in-10 bad case', lv.ltc > 0 ? f.x(sd.p10) : 'No loan', 'lowest year, after ramp-up')}
        </div>
        <div class="grid g2 sec">
          <div class="card"><h2>Net present value</h2><p class="sub">Value created over the ${f.pct(lv.hurdleU, 1)} hurdle, in today's money.</p><div class="chart" id="h-npv"></div>
            ${howto(`the dashed line is zero. Everything left of it (orange) earns less than the cost of capital. The median sits at ${f.money(sn.p50, 1)}, below the base case of ${f.money(m0.npvU, 1)}.`)}</div>
          <div class="card"><h2>Equity IRR</h2><p class="sub">The family's return with the loan, after tax.</p><div class="chart" id="h-irr"></div>
            ${howto(`the dashed line is the ${f.pct(lv.hurdleE, 1)} hurdle. Debt widens the spread: good years are better, bad years worse.`)}</div>
        </div>
        <div class="grid g2 sec">
          <div class="card"><h2>Chance of reaching a return</h2><p class="sub">Hover to read the odds of an equity IRR of at least any level.</p><div class="chart" id="c-irr"></div>
            ${howto('pick a return on the bottom axis; the line gives the chance of getting at least that much. Where it crosses the hurdle is the chance of success.')}</div>
          <div class="card"><h2>Is 5,000 trials enough?</h2><p class="sub">Running median and the 10th–90th band as trials accumulate.</p><div class="chart" id="c-conv"></div>
            ${howto('the lines flatten well before the end, so more trials would not change the answer. If they were still moving, the study would need more.')}</div>
        </div>
        <div class="card sec"><h2>The numbers behind the charts</h2><p class="sub">Percentiles across all trials. P10 means 1 trial in 10 came out worse.</p>
          <div class="tbl-wrap"><table class="t stats-t"><thead><tr><th>Output</th><th>P5</th><th>P10</th><th>Median</th><th>Mean</th><th>P90</th><th>P95</th></tr></thead><tbody>
          ${row('NPV (project)', sn, v => f.money(v, 1))}${row('Project IRR', su, v => f.pct(v))}${row('Equity IRR', se, v => f.pct(v))}${row('Equity multiple', smu, v => f.x(v))}${lv.ltc > 0 ? row('Lowest debt cover', sd, v => f.x(v)) : ''}
          </tbody></table></div></div>
        <div class="card sec" style="background:var(--sage);border-color:#d5ddbf"><h2>Why the median is below the base case</h2>
          <p style="margin:8px 0 0;color:var(--ink2)">The base case uses the most likely value of each input. But the risks are lopsided: overruns run to +30% while savings stop at −4%, delays only go one way, and occupancy has more room to fall than to rise. Averaging over the real shapes pulls the typical outcome down by <b>${f.pts(se.p50 - m0.irrE)}</b> of equity IRR. A spreadsheet with one scenario cannot show this, and it is the main reason for the fixed-price contract condition.</p></div>
      </section>
      ${pager('simulate')}`,
    mount() {
      bindLevers();
      const M = state.manual;
      const one = () => {
        const { x } = E.draw(M.r, E.effectiveInputs(state.lv));
        const m = E.model(x, state.lv, true);
        M.npvs.push(m.npvU); M.last = { x, m }; M.full = false;
      };
      $('#b1').addEventListener('click', () => { one(); drawPipe(true); });
      $('#b25').addEventListener('click', () => {
        clearInterval(M.timer); let k = 0;
        M.timer = setInterval(() => { one(); drawPipe(true); if (++k >= 25) clearInterval(M.timer); }, 110);
      });
      $('#ball').addEventListener('click', () => { clearInterval(M.timer); M.npvs = Array.from(s.npvU); M.full = true; if (!M.last) one(); drawPipe(false); });
      $('#brs').addEventListener('click', () => { clearInterval(M.timer); state.manual = newManual(); render(true); });
    },
    draw() {
      drawPipe(false);
      const bins = E.histogram(s.npvU, 44, sn.p5 - (sn.p50 - sn.p5) * 0.6, sn.p95 + (sn.p95 - sn.p50) * 0.6);
      K.histogram($('#h-npv'), { bins, fmt: v => f.money(v, 0), split: 0, label: 'NPV distribution', markers: [{ x: 0, label: 'Zero', dash: true }, { x: sn.p50, label: 'Median', color: C.ink2 }, { x: m0.npvU, label: 'Base', color: C.ink2, dash: true }] });
      const ib = E.histogram(s.irrE, 44, Math.max(-0.1, se.p5 - 0.04), se.p95 + 0.04);
      K.histogram($('#h-irr'), { bins: ib, fmt: v => f.pct(v, 0), split: lv.hurdleE, label: 'Equity IRR distribution', markers: [{ x: lv.hurdleE, label: 'Hurdle', dash: true }, { x: se.p50, label: 'Median', color: C.ink2 }] });
      K.cdf($('#c-irr'), { sorted: E.sorted(s.irrE), fmt: v => f.pct(v, 0), markers: [{ x: lv.hurdleE, label: 'Hurdle' }], label: 'Chance of reaching a return' });
      // convergence
      const checkpoints = [], med = [], lo = [], hi = [];
      for (let n = 100; n <= s.n; n = Math.round(n * 1.25)) checkpoints.push(n);
      if (checkpoints[checkpoints.length - 1] !== s.n) checkpoints.push(s.n);
      checkpoints.forEach(n => { const a = E.sorted(s.irrE.subarray(0, n)); med.push(E.quantile(a, 0.5)); lo.push(E.quantile(a, 0.1)); hi.push(E.quantile(a, 0.9)); });
      K.lines($('#c-conv'), { x: checkpoints, series: [{ label: 'Median equity IRR', color: C.blue, values: med }, { label: 'P10', color: C.mut, values: lo, dash: true }, { label: 'P90', color: C.mut, values: hi, dash: true }], fmtY: v => f.pct(v, 1), fmtX: v => f.int(v) + ' trials', xt: [100, 1000, 2000, 3000, 4000, 5000].filter(v => v <= s.n), height: 230, label: 'Convergence' });
    },
  };

  function drawPipe(animate) {
    const M = state.manual; if (!M || !$('#mh')) return;
    const n = M.npvs.length;
    $('#cnt').textContent = n ? `trial ${f.int(n)}` : '';
    E.effectiveInputs(lv).forEach(i => {
      const v = M.last ? M.last.x[i.key] : null;
      $('#mv-' + i.key).textContent = v == null ? '–' : K.fmtBy(i.fmt, v);
      K.curve($('#mc-' + i.key), { d: i.d, range: E.dist.range(i.d), pdf: v2 => E.dist.pdf(i.d, v2), cdf: v2 => cdfOf(i.d, v2), fmt: fmtIn(i.key), value: v, tick: v2 => v2 + 'm', height: 58, label: i.label });
    });
    if (M.last) {
      const m = M.last.m;
      const T = m.T, s1 = new Array(T).fill(0), s2 = new Array(T).fill(0), s3 = new Array(T).fill(0);
      s1[0] = -m.capex[0]; s1[1] = -m.capex[1];
      for (let t = 2; t < T; t++) s2[t] = m.rows[t - 2].noiNet - m.sched[t - 2].taxU;
      s3[T - 1] = m.saleNet - m.exitTax;
      K.cashBars($('#mcf'), { years: m.years, height: 190, series: [{ label: 'Build cost', color: C.orange, values: s1 }, { label: 'Operating cash after tax', color: C.blue, values: s2 }, { label: 'Sale value', color: C.teal, values: s3 }], label: 'This trial cash flows' });
      $('#mcf-n').textContent = `Cost ${f.money(m.total, 1)} · year-3 profit ${f.money(m.noiStab, 2)} · sale ${f.money(m.saleNet, 1)}`;
      const el = $('#tnpv'); el.textContent = f.money(m.npvU, 1); el.className = 'trialnpv ' + (m.npvU < 0 ? 'neg' : 'pos');
      $('#tirr').innerHTML = `Project IRR <b>${f.pct(m.irrU)}</b> · equity IRR <b>${f.pct(m.irrE)}</b>`;
      const lastFew = M.npvs.slice(-6, -1).reverse();
      $('#tlast').innerHTML = M.full ? `All ${f.int(n)} trials loaded.` : lastFew.length ? 'Previous: ' + lastFew.map(v => `<span style="color:${v < 0 ? C.orange : C.blue};font-weight:700">${f.money(v, 1)}</span>`).join(' · ') : '';
      if (animate) { $('#st-out').classList.remove('flash'); void $('#st-out').offsetWidth; $('#st-out').classList.add('flash'); }
    }
    const lo = sn.p5 - (sn.p50 - sn.p5) * 0.6, hi = sn.p95 + (sn.p95 - sn.p50) * 0.6;
    if (n) {
      const bins = E.histogram(Float64Array.from(M.npvs), 40, lo, hi);
      K.histogram($('#mh'), { bins, fmt: v => f.money(v, 0), split: 0, height: 210, markers: [{ x: 0, label: 'Zero', dash: true }], dots: !M.full && M.last ? [{ x: Math.min(hi, Math.max(lo, M.last.m.npvU)) }] : [], label: 'Trial NPVs so far' });
    } else {
      $('#mh').innerHTML = `<div style="height:120px;display:grid;place-items:center;border:1px dashed var(--line2);border-radius:10px" class="mut small">No trials yet</div>`;
    }
  }
}

// ---------- page: sensitivity ----------
const OUTS = {
  irrE: { label: 'Equity IRR', fmt: v => f.pct(v, 1), swing: v => (v * 100).toFixed(1) + ' pts', hurdle: lv => lv.hurdleE, hl: 'Hurdle' },
  irrU: { label: 'Project IRR', fmt: v => f.pct(v, 1), swing: v => (v * 100).toFixed(1) + ' pts', hurdle: lv => lv.hurdleU, hl: 'Hurdle' },
  npvU: { label: 'NPV', fmt: v => f.money(v, 1), swing: v => f.money(v, 1), hurdle: () => 0, hl: 'Zero' },
};
function pageSensitivity() {
  const lv = state.lv, o = OUTS[state.out], s = sim(lv);
  const tor = memo('tor' + state.out, lv, () => E.tornado(lv, state.out));
  const vs = memo('vs' + state.out, lv, () => E.varianceShare(s, state.out));
  const top3 = vs.slice(0, 3).map(t => inputBy(t.key).short.toLowerCase());
  const be = memo('be', lv, () => E.INPUT_KEYS.map(k => E.breakeven(lv, k, k === 'rate' ? 'npvE' : 'npvU', 0)));
  const keys = E.INPUTS.filter(i => i.d.type !== 'discrete');
  const opt = sel => keys.map(i => `<option value="${i.key}" ${i.key === sel ? 'selected' : ''}>${esc(i.short)}</option>`).join('');
  return {
    html: head('sensitivity', 'Which assumptions decide the answer?',
      `Four ways to ask the same question. The simulation, which uses the real shapes of the risks, puts <b>${esc(top3[0])}, ${esc(top3[1])} and ${esc(top3[2])}</b> on top. Those are the numbers to diligence hardest.`,
      ['If we could check only three assumptions before committing, which three?', 'Moves inputs one at a time (tornado, spider), two at a time (grid), and all at once (simulation), and finds each break-even.', 'Diligence time is finite. Spend it where the answer can actually change.']) + leversBar() + `
      <div class="levers noprint" style="background:#fff;border-color:var(--line)"><span class="lt">Measure</span><div class="seg" id="outseg">${Object.entries(OUTS).map(([k, v]) => `<button data-o="${k}" class="${k === state.out ? 'on' : ''}">${v.label}</button>`).join('')}</div></div>
      <div class="card"><h2>Tornado: one input at a time, low case to high case</h2><p class="sub">Each bar moves one assumption from its 1-in-10 low to its 1-in-10 high, holding the rest at base. Longest bar at the top.</p>
        <div class="legend"><span><i class="sw" style="background:${C.orange}"></i>Worse than base</span><span><i class="sw" style="background:${C.blue}"></i>Better than base</span><span><i class="sw dash"></i>${o.hl}</span></div>
        <div class="chart" id="ch-tor"></div>
        ${howto('the numbers at the bar ends are the input values tested. A bar that crosses the dashed line means that assumption alone can flip the decision.')}</div>
      <div class="grid g2 sec">
        <div class="card"><h2>Spider: how steep is each input?</h2><p class="sub">Each line moves one input from −20% to +20% of its base value. Click a line to highlight it.</p><div class="chart" id="ch-spi"></div>
          ${howto('steeper lines matter more per percent of error. Room rate and margin are steep because every extra dollar flows straight to profit; cap rate slopes down because a higher yield means a lower sale value.')}</div>
        <div class="card"><h2>Share of the uncertainty, all inputs at once</h2><p class="sub">From the ${f.int(lv.trials)} simulations: how much of the spread in ${o.label} each input explains.</p>
          <div class="legend"><span><i class="sw" style="background:${C.blue}"></i>Higher input, higher result</span><span><i class="sw" style="background:${C.orange}"></i>Higher input, lower result</span></div><div class="chart" id="ch-vs"></div>
          ${howto('based on rank correlation between each sampled input and the result. Unlike the tornado, this uses the real shapes and correlations, so it is the better guide to where risk sits.')}</div>
      </div>
      <div class="card sec"><div class="sec-h"><div><h2>Two-way grid</h2><p>Pick any two inputs. Each cell reruns the model; colour shows distance from the ${o.hl.toLowerCase()}.</p></div>
        <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><label class="small">Across <select class="sel" id="hx">${opt(state.hx)}</select></label><label class="small">Down <select class="sel" id="hy">${opt(state.hy)}</select></label></div></div>
        <div class="legend"><span><i class="sw" style="background:${C.divNeg[1]}"></i>Below ${o.hl.toLowerCase()}</span><span><i class="sw" style="background:${C.neutral}"></i>Near it</span><span><i class="sw" style="background:${C.divPos[2]}"></i>Above it</span></div>
        <div class="chart" id="ch-grid"></div>
        ${howto('each axis runs from the input\'s 5th to 95th percentile. The neutral cells trace the trade-off line: for example, how much occupancy the hotel needs at each room rate to just earn the hurdle.')}</div>
      <div class="card sec"><h2>Break-even: how far can each assumption move?</h2><p class="sub">The value at which NPV falls to zero, all else at base.${'' }</p>
        <div class="tbl-wrap"><table class="t"><thead><tr><th>Assumption</th><th>Base</th><th>Break-even</th><th>Room to move</th><th>Headroom</th></tr></thead><tbody>
        ${be.map(b => {
          const i = inputBy(b.key), fm = fmtIn(b.key);
          if (!Number.isFinite(b.value)) return `<tr><td>${esc(i.label)}</td><td>${fm(b.base)}</td><td colspan="3" class="muted">Does not reach zero in a realistic range</td></tr>`;
          const rel = ['delay', 'overrun', 'cannib'].includes(b.key) ? null : Math.abs(b.value / b.base - 1);
          const room = b.key === 'delay' ? `${Math.round(b.value)} months late` : b.key === 'overrun' ? `${f.pct(b.value, 0)} over budget` : b.key === 'cannib' ? `${f.money(b.value, 2)} a year` : `${b.value > b.base ? '+' : '−'}${(rel * 100).toFixed(0)}%`;
          const zone = rel == null ? (b.key === 'delay' ? (b.value > 12 ? 'good' : 'warn') : b.key === 'overrun' ? (b.value > 0.2 ? 'good' : 'warn') : (b.value > 0.5e6 ? 'good' : 'warn')) : rel > 0.25 ? 'good' : rel > 0.1 ? 'warn' : 'bad';
          return `<tr><td>${esc(i.label)}${b.key === 'rate' ? ' <span class="muted">(equity NPV)</span>' : ''}</td><td>${fm(b.base)}</td><td><b>${fm(b.value)}</b></td><td>${room}</td><td>${pill(zone, zone === 'good' ? 'Comfortable' : zone === 'warn' ? 'Thin' : 'Tight')}</td></tr>`;
        }).join('')}</tbody></table></div>
        ${howto('"thin" means a realistic miss on that one number erases the value created. Those rows become diligence tasks: an independent market study for rate and occupancy, a labour-cost review for margin.')}</div>
      ${pager('sensitivity')}`,
    mount() {
      bindLevers();
      $$('#outseg button').forEach(b => b.addEventListener('click', () => { state.out = b.dataset.o; render(true); }));
      $('#hx').addEventListener('change', e => { state.hx = e.target.value; if (state.hx === state.hy) state.hy = keys.find(k => k.key !== state.hx).key; render(true); });
      $('#hy').addEventListener('change', e => { state.hy = e.target.value; if (state.hx === state.hy) state.hx = keys.find(k => k.key !== state.hy).key; render(true); });
    },
    draw() {
      K.tornado($('#ch-tor'), { rows: tor.map(t => ({ ...t, fmtIn: fmtIn(t.key) })), base: tor[0].base, fmt: o.fmt, fmtSwing: o.swing, hurdle: o.hurdle(lv), hurdleLabel: o.hl, label: 'Tornado' });
      const sp = memo('spi' + state.out, lv, () => E.spider(lv, state.out));
      const draw = () => K.spider($('#ch-spi'), { lines: sp, fmt: o.fmt, active: state.spiderOn, hurdle: o.hurdle(lv), hurdleLabel: o.hl, onPick: k => { state.spiderOn = k; draw(); }, label: 'Spider' });
      draw();
      K.hbars($('#ch-vs'), { rows: vs.map(r => ({ label: inputBy(r.key).short, v: r.share, color: r.rho < 0 ? C.orange : C.blue, note: (r.rho < 0 ? 'Higher value lowers the result' : 'Higher value raises the result') + ` · rank correlation ${r.rho.toFixed(2)}` })), fmt: v => f.pct(v, 0), label: 'Variance share' });
      const g = memo('grid' + state.out + state.hx + state.hy, lv, () => E.grid(lv, state.hx, state.hy, 9, 7, state.out));
      K.heatmap($('#ch-grid'), { ...g, mid: o.hurdle(lv), fmt: o.fmt, fmtX: fmtIn(state.hx), fmtY: fmtIn(state.hy), xLabel: inputBy(state.hx).label, yLabel: inputBy(state.hy).label, label: 'Two-way grid' });
    },
  };
}

// ---------- risks ----------
// Each risk: stress(x, lv) returns [x', lv'] for the model; L/I inherent and residual on 1-5 scales.
function q(k, p) { const i = E.effectiveInputs(state.lv).find(z => z.key === k); return E.dist.quantile(i.d, p); }
const RISKS = [
  { id: 'R1', title: 'Construction cost overrun', cat: 'Build', owner: 'Development manager', L: 4, I: 4, rL: 2, rI: 3,
    stress: (x, lv) => [{ ...x, overrun: 0.22 }, lv], what: 'Final building cost lands 22% over budget, a 1-in-10 outcome without a fixed-price contract.',
    mit: 'Guaranteed-maximum-price contract with a bonded general contractor; 5% owner contingency; monthly cost-to-complete review against the budget.' },
  { id: 'R2', title: 'Late opening', cat: 'Build', owner: 'Development manager', L: 3, I: 3, rL: 2, rI: 2,
    stress: (x, lv) => [{ ...x, delay: 6 }, lv], what: 'Opening slips six months on permits, trades or long-lead equipment.',
    mit: 'Permits secured before the construction loan closes; liquidated damages in the contract; open in phases if needed.' },
  { id: 'R3', title: 'Weaker market demand', cat: 'Market', owner: 'Investment analyst', L: 3, I: 4, rL: 3, rI: 3,
    stress: (x, lv) => [{ ...x, occ: q('occ', 0.1) }, lv], get what() { return `Market occupancy settles at ${f.pct(q('occ', 0.1), 0)} after new supply or a soft economy.`; },
    mit: 'Independent market and feasibility study before commitment; meeting space targets local and provincial events; joint selling with the existing hotel.' },
  { id: 'R4', title: 'Room rates below plan', cat: 'Market', owner: 'General manager', L: 3, I: 4, rL: 2, rI: 3,
    stress: (x, lv) => [{ ...x, adr: q('adr', 0.1) }, lv], get what() { return `Average rate settles at ${f.dollar(q('adr', 0.1))} instead of ${f.dollar(E.dist.base(inputBy('adr').d))}.`; },
    mit: 'Brand with a strong loyalty programme; revenue-management system shared across both hotels; rail contract rate indexed to inflation.' },
  { id: 'R5', title: 'Wage and operating cost inflation', cat: 'Operations', owner: 'General manager', L: 4, I: 3, rL: 3, rI: 2,
    stress: (x, lv) => [{ ...x, gop: x.gop - 0.03 }, lv], what: 'Margin falls 3 points as BC hospitality wages outpace room rates.',
    mit: 'Design for lean staffing (self check-in, central kitchen with the existing hotel); staff housing partnership to reduce turnover.' },
  { id: 'R6', title: 'Rail contract lost or repriced', cat: 'Commercial', owner: 'Managing Director', L: 2, I: 4, rL: 1, rI: 3,
    stress: (x, lv) => [x, { ...lv, railBlock: false }], what: 'The rail-guest contract does not go ahead or is moved to another hotel.',
    mit: 'Ten-year agreement signed before construction starts, at an arm\'s-length rate approved by an independent director; the project must work without it (it does, just less well).' },
  { id: 'R7', title: 'Cannibalisation of the existing hotel', cat: 'Portfolio', owner: 'Investment analyst', L: 3, I: 2, rL: 2, rI: 2,
    stress: (x, lv) => [{ ...x, cannib: q('cannib', 0.9) }, lv], get what() { return `The existing Kamloops hotel loses ${f.money(q('cannib', 0.9), 2)} a year of profit to the new one.`; },
    mit: 'Different segment and location from the existing hotel; one revenue manager for both; measure it monthly against a pre-opening baseline.' },
  { id: 'R8', title: 'Higher interest rates', cat: 'Capital', owner: 'Director, Finance', L: 3, I: 2, rL: 2, rI: 1,
    stress: (x, lv) => [{ ...x, rate: x.rate + 0.015 }, lv], what: 'The loan reprices 1.5 points higher than planned.',
    mit: 'Loan-to-cost capped at 50%; fix or hedge the rate at opening; the family can prepay from other cash if needed.' },
  { id: 'R9', title: 'Lower value at exit', cat: 'Capital', owner: 'Managing Director', L: 3, I: 3, rL: 3, rI: 2,
    stress: (x, lv) => [{ ...x, exitCap: x.exitCap + 0.01 }, lv], what: 'Buyers ask a 1-point higher yield in year 10, cutting the hotel\'s value by about 12%.',
    mit: 'A family office is not a forced seller: hold through the cycle. The sale is a measure of value, not a plan.' },
  { id: 'R10', title: 'Wildfire and smoke seasons', cat: 'Climate', owner: 'General manager', L: 4, I: 2, rL: 4, rI: 1,
    stress: (x, lv) => [{ ...x, occ: x.occ * 0.96 }, lv], what: 'Two bad smoke or evacuation seasons in ten years cut average occupancy by about 4%.',
    mit: 'Business-interruption insurance; air-filtration in the building design; flexible seasonal staffing; travel-insurance messaging with the rail partner.' },
  { id: 'R11', title: 'Related-party conflict', cat: 'Governance', owner: 'Board', L: 2, I: 3, rL: 1, rI: 2,
    stress: null, what: 'The rail company and the hotel both belong to the family, so the contract terms could favour one side.',
    mit: 'Independent review of the contract rate against market quotes; the board approves it with conflicted members abstaining; terms disclosed in the investment paper.' },
];
const OPPS = [
  { id: 'O1', title: 'New-build rate premium', stress: (x, lv) => [{ ...x, adr: q('adr', 0.9) }, lv], get what() { return `Rates settle at ${f.dollar(q('adr', 0.9))} because the hotel is the newest in the market.`; } },
  { id: 'O2', title: 'Larger rail contract', stress: (x, lv) => [x, { ...lv, railBlock: true, railNights: 12000 }], what: '12,000 rail-guest nights a year instead of 8,000 as the routes grow.' },
  { id: 'O3', title: 'Low-energy building', stress: (x, lv) => [{ ...x, gop: x.gop + 0.01 }, lv], what: 'Heat pumps and rooftop solar add about 1 point of margin through lower energy cost.' },
  { id: 'O4', title: 'Shoulder-season meetings', stress: (x, lv) => [{ ...x, occ: Math.min(0.85, x.occ + 0.04) }, lv], what: 'Local and provincial conferences add about 4 points of occupancy outside the rail season.' },
  { id: 'O5', title: 'Fixed-price contract', stress: (x, lv) => [x, { ...lv, gmp: true }], what: 'Pay about 2% more up front to remove most of the overrun tail (mean overrun falls from +10% to +2%).', simOnly: true },
];
function impact(r, lv) {
  if (!r.stress) return null;
  const x = baseX(lv), [x2, lv2] = r.stress(x, lv);
  const b = E.model(x, lv), s = E.model(x2, lv2);
  return { dIrrE: s.irrE - b.irrE, dNpv: s.npvU - b.npvU };
}
function pageRisks() {
  const lv = state.lv, sn = stats(lv, 'npvU');
  const imps = Object.fromEntries([...RISKS, ...OPPS].map(r => [r.id, memo('imp' + r.id, lv, () => impact(r, lv))]));
  const sorted = [...RISKS].sort((a, b) => (imps[a.id]?.dIrrE ?? 0) - (imps[b.id]?.dIrrE ?? 0));
  const hi = RISKS.filter(r => r.L * r.I >= 12).length, hiR = RISKS.filter(r => r.rL * r.rI >= 12).length;
  return {
    html: head('risks', 'What could go wrong, and what is it worth?',
      'A risk register where every risk that can be modelled is priced in points of equity IRR, with an owner and a mitigation. The mitigations become the conditions in the board paper.',
      ['Which risks could break the investment case, and can we reduce them before committing?', 'Rates each risk for likelihood and impact before and after mitigation, and reruns the model with each risk switched on.', 'Due diligence is about implications and mitigation, not a list of worries. A priced risk can be weighed against its cost to fix.']) + leversBar() + `
      <div class="kpis">
        ${kpi('Risks tracked', RISKS.length, `${RISKS.filter(r => r.stress).length} priced in the model`)}
        ${kpi('High before mitigation', hi, 'likelihood × impact ≥ 12')}
        ${kpi('High after mitigation', hiR, 'what the board accepts', 'sage')}
        ${kpi('NPV at risk (1 in 20)', f.money(sn.p5, 1), 'from the simulation, all risks together', 'hero')}
      </div>
      <div class="grid g12 sec">
        <div class="card sticky-card"><div class="sec-h" style="margin-bottom:6px"><h2>Heat map</h2><div class="seg" id="mseg"><button data-m="inherent" class="${state.matrix === 'inherent' ? 'on' : ''}">Before</button><button data-m="residual" class="${state.matrix === 'residual' ? 'on' : ''}">After mitigation</button></div></div>
          <div class="chart" id="ch-mx"></div>
          ${howto('top right is where the board should look. Switch to "after mitigation" to see each risk move down and left once its mitigation is in place. Click a dot to find it in the list.')}</div>
        <div><div class="sec-h" style="margin-top:0"><div><h2>Register</h2><p>Ordered by the hit to equity IRR if the risk happens, all else at base.</p></div></div>
          <div class="rlist">${sorted.map(r => {
            const im = imps[r.id];
            return `<div class="risk ${state.riskSel === r.id ? 'sel' : ''}" id="risk-${r.id}"><div class="id">${r.id}</div><div><h3>${esc(r.title)}</h3>
              <div class="meta"><span class="tag">${esc(r.cat)}</span><span class="tag">Owner: ${esc(r.owner)}</span><span class="tag">Before ${r.L}×${r.I}=${r.L * r.I}</span><span class="tag">After ${r.rL}×${r.rI}=${r.rL * r.rI}</span></div>
              <p><b>If it happens:</b> ${esc(r.what)}</p><p><b>Mitigation:</b> ${esc(r.mit)}</p></div>
              <div class="q">${im ? `<div class="v neg">${f.pts(im.dIrrE)}</div><div class="l">equity IRR</div><div class="small">${f.moneyS(im.dNpv, 1)} NPV</div>` : `<div class="v">–</div><div class="l">governance, not priced</div>`}</div></div>`;
          }).join('')}</div></div>
      </div>
      <div class="card sec"><h2>Opportunities</h2><p class="sub">The same test in the other direction. Upside the plan does not count on.</p>
        <div class="tbl-wrap"><table class="t wrap"><thead><tr><th>#</th><th>Opportunity</th><th>What it means</th><th style="text-align:right">Equity IRR</th><th style="text-align:right">NPV</th></tr></thead><tbody>
        ${OPPS.map(o => { const im = imps[o.id]; return `<tr><td><b>${o.id}</b></td><td><b>${esc(o.title)}</b></td><td class="muted">${esc(o.what)}</td><td style="text-align:right;color:${im.dIrrE >= 0 ? 'var(--blue-ink)' : 'var(--orange-ink)'}"><b>${f.pts(im.dIrrE)}</b></td><td style="text-align:right">${f.moneyS(im.dNpv, 1)}</td></tr>`; }).join('')}
        </tbody></table></div>
        ${howto('O5 looks negative in the base case because it costs 2% more up front. Its value shows up only in the simulation, where it cuts the chance of destroying value from ' + f.pct(pLoss(submitted(lv)), 0) + ' to ' + f.pct(pLoss({ ...submitted(lv), gmp: true }), 0) + '. That is why a board needs the distribution, not just the base case.')}</div>
      ${pager('risks')}`,
    mount() {
      bindLevers();
      $$('#mseg button').forEach(b => b.addEventListener('click', () => { state.matrix = b.dataset.m; this.draw(); $$('#mseg button').forEach(x => x.classList.toggle('on', x === b)); }));
    },
    draw() {
      const res = state.matrix === 'residual';
      K.riskMatrix($('#ch-mx'), { risks: RISKS.map(r => ({ id: r.id, title: r.title, L: res ? r.rL : r.L, I: res ? r.rI : r.I })), label: 'Risk heat map',
        onPick: id => { state.riskSel = id; $$('.risk').forEach(n => n.classList.toggle('sel', n.id === 'risk-' + id)); $('#risk-' + id).scrollIntoView({ behavior: 'smooth', block: 'center' }); } });
    },
  };
}

// ---------- SWOT ----------
function swotData(lv) {
  const m = det(lv), se = stats(lv, 'irrE');
  const imp = id => memo('imp' + id, lv, () => impact([...RISKS, ...OPPS].find(r => r.id === id), lv));
  return {
    S: [
      ['<b>Operator already in town.</b> One team for two Kamloops hotels: shared management, purchasing and training.', f.money(E.PROJECT.synergy, 1) + '/yr saved'],
      ['<b>Contracted base demand</b> from rail guests who already stop overnight in Kamloops.', lv.railBlock ? f.pct(lv.railNights / E.ROOM_NIGHTS, 0) + ' of nights' : 'off in scenario'],
      ['<b>Patient capital.</b> No fund life, no forced sale; can hold through a bad cycle.', '10+ yr hold'],
      ['<b>Modest debt.</b> The loan is covered comfortably once the hotel is open.', lv.ltc > 0 ? 'cover ' + f.x(m.minDscr) : 'no loan'],
    ],
    W: [
      ['<b>One asset, one market.</b> Adds Kamloops exposure on top of the existing hotel.', '100% Kamloops'],
      ['<b>Seasonal.</b> Rail demand runs April to October; winter depends on meetings and local travel.', '~7-month season'],
      ['<b>Development risk.</b> Build cost has a long right tail before a fixed price is signed.', 'P90 overrun ' + f.pct(q('overrun', 0.9), 0)],
      ['<b>Thin margin over the hurdle.</b> The typical outcome is below the base case.', 'median ' + f.pct(se.p50)],
    ],
    O: [
      ['<b>New-build premium</b> on rate in a market of older hotels.', f.pts(imp('O1').dIrrE) + ' IRR'],
      ['<b>Growing rail volumes</b> could double the contract.', f.pts(imp('O2').dIrrE) + ' IRR'],
      ['<b>Low-energy building</b> (heat pumps, rooftop solar) lowers cost and supports green financing.', f.pts(imp('O3').dIrrE) + ' IRR'],
      ['<b>Destination projects</b> in the city\'s tourism plan bring more events.', '~2M visitors/yr'],
    ],
    T: [
      ['<b>New hotel supply</b> or a soft economy pushes occupancy down.', f.pts(imp('R3').dIrrE) + ' IRR'],
      ['<b>Wage inflation</b> in BC hospitality squeezes margin.', f.pts(imp('R5').dIrrE) + ' IRR'],
      ['<b>Wildfire and smoke seasons</b> in the Interior.', f.pts(imp('R10').dIrrE) + ' IRR'],
      ['<b>Rates and buyer yields</b> rise, lowering value at exit.', f.pts(imp('R9').dIrrE) + ' IRR'],
    ],
  };
}
function pageSwot() {
  const lv = state.lv, d = swotData(lv);
  const box = (k, title, cls) => `<div class="sq ${cls}"><h2><span class="l">${k}</span>${title}</h2><ul>${d[k].map(([t, c]) => `<li><span>${t}</span><span class="chip">${esc(c)}</span></li>`).join('')}</ul></div>`;
  return {
    html: head('swot', 'The strategic picture on one page',
      'Strengths and weaknesses are internal to the project and the family; opportunities and threats come from outside. Every point carries a number from the model or a public fact.',
      ['Taken together, does this project play to the family\'s strengths?', 'Summarises the case, with each point backed by a figure, then turns it into four strategies.', 'Boards remember a good SWOT. A SWOT without numbers is opinion; with them it is analysis.']) + `
      <div class="swot">${box('S', 'Strengths', 's')}${box('W', 'Weaknesses', 'w')}${box('O', 'Opportunities', 'o')}${box('T', 'Threats', 't')}</div>
      <div class="sec"><div class="sec-h"><div><h2>From SWOT to strategy</h2><p>What to do with each pairing (the TOWS matrix).</p></div></div>
        <div class="tows">
          <div><h4>Strengths × Opportunities</h4>Use the existing operator and rail link to win the new-build rate premium from the first season; design the low-energy building in from day one.</div>
          <div><h4>Strengths × Threats</h4>Patient capital and low debt absorb a bad smoke season or a soft year without a forced sale or a covenant breach.</div>
          <div><h4>Weaknesses × Opportunities</h4>Fill the winter with meetings and local events; grow the rail contract to reduce reliance on open-market demand.</div>
          <div><h4>Weaknesses × Threats</h4>Sign a fixed-price build contract and a 10-year rail agreement <b>before</b> committing: these are the two conditions in the board paper.</div>
        </div></div>
      ${pager('swot')}`,
  };
}

// ---------- board deck ----------
function slides() {
  const lv = state.lv, sub = submitted(lv), rec = recommended(lv);
  const mR = det(rec), mS = det(sub), dR = decide(rec), dS = decide(sub);
  const seR = stats(rec, 'irrE'), seS = stats(sub, 'irrE'), snR = stats(rec, 'npvU'), snS = stats(sub, 'npvU');
  const tor = memo('tor' + 'irrE', rec, () => E.tornado(rec, 'irrE')).slice(0, 6);
  const vsR = memo('vs' + 'irrE', rec, () => E.varianceShare(sim(rec), 'irrE')).slice(0, 3).map(r => inputBy(r.key).short);
  const top = [...RISKS].map(r => ({ r, im: memo('imp' + r.id, rec, () => impact(r, rec)) })).filter(x => x.im).sort((a, b) => a.im.dIrrE - b.im.dIrrE).slice(0, 5);
  const sw = swotData(rec);
  const foot = n => `<div class="sf"><span>Project Riverbend · Investment committee paper · Demonstration with invented figures</span><span>${n} / 10</span></div>`;
  const S = [];
  S.push({ t: 'Title', html: `<div class="slide title"><div class="sh"><div class="kick">Investment committee · for decision</div><h2>Project Riverbend: a 150-room hotel in Kamloops</h2><div class="sub2">Request: approve ${f.money(mR.equityIn, 1)} of family equity, released in two stages, subject to two conditions.</div><div class="sub2" style="font-size:.9em;margin-top:2.4em">Prepared by Tiago Costa, Investment Analyst (demonstration) · ${new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'long' })}</div></div>${foot(1)}</div>` });
  S.push({ t: 'Recommendation', html: `<div class="slide"><div class="sh"><div class="kick">Recommendation</div><h2>${esc(dR.verdict)}, on two conditions that remove most of the downside</h2></div>
    <div class="sb"><div class="cols"><div><div class="ask">Approve ${f.money(mR.equityIn, 1)} of equity for a ${f.money(mR.total, 1)} hotel, conditional on:</div>
      <ul style="margin-top:1em"><li><b>A fixed-price build contract</b> within 2% of budget, signed before construction capital is released.</li><li><b>A 10-year rail-guest agreement</b> for ${f.int(rec.railNights)} nights a year at an arm's-length rate, approved by an independent director.</li><li>Loan capped at <b>${f.pct(rec.ltc, 0)} of cost</b>.</li></ul></div>
      <div class="tbl-wrap"><table class="t"><thead><tr><th></th><th>As submitted</th><th>Recommended</th></tr></thead><tbody>
        <tr><td>Median equity IRR</td><td>${f.pct(seS.p50)}</td><td><b>${f.pct(seR.p50)}</b></td></tr>
        <tr><td>1-in-10 bad case IRR</td><td>${f.pct(seS.p10)}</td><td><b>${f.pct(seR.p10)}</b></td></tr>
        <tr><td>Chance of destroying value</td><td>${f.pct(pLoss(sub), 0)}</td><td><b>${f.pct(pLoss(rec), 0)}</b></td></tr>
        <tr><td>Median NPV</td><td>${f.money(snS.p50, 1)}</td><td><b>${f.money(snR.p50, 1)}</b></td></tr>
        <tr><td>Decision tests passed</td><td>${dS.passed} of 4</td><td><b>${dR.passed} of 4</b></td></tr></tbody></table></div></div></div>${foot(2)}</div>` });
  S.push({ t: 'Why this, why now', html: `<div class="slide"><div class="sh"><div class="kick">The opportunity</div><h2>A hotel the family already knows how to run, with demand partly signed in advance</h2></div>
    <div class="sb"><div class="cols3">
      <div class="bk"><div class="l">Contracted demand</div><div class="v">${f.pct(rec.railNights / E.ROOM_NIGHTS, 0)}</div><div class="n">of room nights from rail guests who already stop overnight in Kamloops</div></div>
      <div class="bk"><div class="l">Shared platform</div><div class="v">${f.money(E.PROJECT.synergy, 1)}/yr</div><div class="n">saved by running two Kamloops hotels with one team</div></div>
      <div class="bk"><div class="l">Market</div><div class="v">~2M</div><div class="n">visitors to Kamloops in 2024 (Tourism Kamloops)</div></div></div>
      <ul><li><b>Fits the mandate:</b> long-term hold, modest debt, builds on an existing business, adds local jobs.</li><li><b>Beat four other ideas</b> in this quarter's pipeline on fit and on risk-adjusted return.</li><li><b>Timing:</b> open in January 2029 to catch the rail season; land under option.</li></ul></div>${foot(3)}</div>` });
  S.push({ t: 'Project and funding', html: `<div class="slide"><div class="sh"><div class="kick">The project</div><h2>${f.money(mR.total, 1)}, or ${f.money(mR.total / E.KEYS, 0)} a room, ${f.pct(1 - rec.ltc, 0)} family equity</h2></div>
    <div class="sb"><div class="cols"><div class="tbl-wrap"><table class="t"><thead><tr><th>Uses</th><th>Amount</th></tr></thead><tbody>
      <tr><td>Land</td><td>${f.money(mR.land, 1)}</td></tr><tr><td>Building</td><td>${f.money(mR.hard, 1)}</td></tr><tr><td>Design, permits, fees</td><td>${f.money(mR.soft, 1)}</td></tr><tr><td>Furniture and equipment</td><td>${f.money(mR.ffe, 1)}</td></tr><tr><td>Pre-opening</td><td>${f.money(mR.pre, 1)}</td></tr><tr class="sum"><td>Total</td><td>${f.money(mR.total, 1)}</td></tr></tbody></table></div>
      <div><div class="tbl-wrap"><table class="t"><thead><tr><th>Sources</th><th>Amount</th></tr></thead><tbody><tr><td>Family equity</td><td>${f.money(mR.equityIn, 1)}</td></tr><tr><td>Construction-to-term loan</td><td>${f.money(mR.loan, 1)}</td></tr></tbody></table></div>
      <ul style="margin-top:1em"><li>150 rooms, restaurant, bar, ~6,000 sq ft of meetings.</li><li>Build 2027–28, open January 2029, franchise brand, owner-operated.</li><li><b>Stage 1:</b> land and design. <b>Stage 2:</b> construction, released only at a fixed-price contract.</li></ul></div></div></div>${foot(4)}</div>` });
  S.push({ t: 'Base-case returns', html: `<div class="slide"><div class="sh"><div class="kick">Base case</div><h2>On plan, the hotel earns ${f.pct(mR.irrE)} on equity and pays back ${f.x(mR.multiple, 1)}</h2></div>
    <div class="sb"><div class="cols4"><div class="bk"><div class="l">Equity IRR</div><div class="v">${f.pct(mR.irrE)}</div><div class="n">hurdle ${f.pct(rec.hurdleE, 1)}</div></div><div class="bk"><div class="l">Project IRR</div><div class="v">${f.pct(mR.irrU)}</div><div class="n">hurdle ${f.pct(rec.hurdleU, 1)}</div></div><div class="bk"><div class="l">NPV</div><div class="v">${f.money(mR.npvU, 1)}</div><div class="n">value over the hurdle</div></div><div class="bk"><div class="l">Yield on cost</div><div class="v">${f.pct(mR.yoc)}</div><div class="n">year-3 profit / cost</div></div></div>
      <div class="chart" id="sl-cf" style="flex:1;min-height:0"></div></div>${foot(5)}</div>`,
    draw: el => { const m = mR, T = m.T, a = new Array(T).fill(0), b = new Array(T).fill(0), c = new Array(T).fill(0); a[0] = m.cfE[0]; a[1] = m.cfE[1]; const eb = m.sched[m.sched.length - 1].close; for (let t = 2; t < T; t++) b[t] = m.cfE[t] - (t === T - 1 ? m.saleNet - m.exitTax - eb : 0); c[T - 1] = m.saleNet - m.exitTax - eb; K.cashBars($('#sl-cf', el), { years: m.years, height: 250, series: [{ label: 'Equity in', color: C.orange, values: a }, { label: 'Cash to family', color: C.blue, values: b }, { label: 'Sale less loan', color: C.teal, values: c }], label: 'Equity cash flow' }); } });
  S.push({ t: 'Simulation', html: `<div class="slide"><div class="sh"><div class="kick">Risk-adjusted returns · ${f.int(rec.trials)} simulations</div><h2>The typical outcome is ${f.pct(seR.p50)}, and there is a ${f.pct(pLoss(rec), 0)} chance of falling short of the cost of capital</h2></div>
    <div class="sb"><div class="cols" style="grid-template-columns:1.6fr 1fr"><div class="chart" id="sl-h"></div><div><ul><li>The base case is optimistic: lopsided risks pull the median <b>${f.pts(seR.p50 - mR.irrE)}</b> below it.</li><li>Without the fixed-price contract, the chance of destroying value is <b>${f.pct(pLoss(sub), 0)}</b>.</li><li>1-in-20 worst case NPV: <b>${f.money(snR.p5, 1)}</b>.${rec.ltc > 0 ? ` In a 1-in-10 bad case the loan is still covered <b>${f.x(stats(rec, 'minDscr').p10)}</b> by operating profit${stats(rec, 'minDscr').p10 >= 1.2 ? ', above the 1.20× lender minimum' : ', below the 1.20× lender minimum'}.` : ''}</li></ul></div></div></div>${foot(6)}</div>`,
    draw: el => { const s = sim(rec); K.histogram($('#sl-h', el), { bins: E.histogram(s.npvU, 36, snR.p5 - (snR.p50 - snR.p5) * 0.5, snR.p95 + (snR.p95 - snR.p50) * 0.5), fmt: v => f.money(v, 0), split: 0, height: 230, markers: [{ x: 0, label: 'Zero', dash: true }, { x: snR.p50, label: 'Median', color: C.ink2 }], label: 'NPV distribution' }); } });
  S.push({ t: 'What moves it', html: `<div class="slide"><div class="sh"><div class="kick">Sensitivity</div><h2>${esc(vsR[0])}, ${esc(vsR[1].toLowerCase())} and ${esc(vsR[2].toLowerCase())} decide the answer: they are the diligence priorities</h2></div>
    <div class="sb"><div class="chart" id="sl-t"></div></div>${foot(7)}</div>`,
    draw: el => K.tornado($('#sl-t', el), { rows: tor.map(t => ({ ...t, fmtIn: fmtIn(t.key) })), base: tor[0].base, fmt: v => f.pct(v, 1), fmtSwing: v => (v * 100).toFixed(1) + ' pts', hurdle: rec.hurdleE, hurdleLabel: 'Hurdle', label: 'Tornado' }) });
  S.push({ t: 'Risks', html: `<div class="slide"><div class="sh"><div class="kick">Key risks</div><h2>Five risks matter most; each has an owner and a mitigation in place before commitment</h2></div>
    <div class="sb"><div class="tbl-wrap"><table class="t wrap"><thead><tr><th>Risk</th><th>If it happens</th><th>Mitigation</th><th style="text-align:right">Equity IRR</th></tr></thead><tbody>
    ${top.map(({ r, im }) => `<tr><td><b>${r.id} ${esc(r.title)}</b></td><td>${esc(r.what)}</td><td>${esc(r.mit.split(';')[0])}</td><td style="text-align:right"><b>${f.pts(im.dIrrE)}</b></td></tr>`).join('')}</tbody></table></div></div>${foot(8)}</div>` });
  S.push({ t: 'SWOT', html: `<div class="slide"><div class="sh"><div class="kick">Strategic view</div><h2>Plays to the family's strengths; the weaknesses are fixable before commitment</h2></div>
    <div class="sb"><div class="cols" style="grid-template-columns:1fr 1fr;gap:1em">${[['S', 'Strengths'], ['W', 'Weaknesses'], ['O', 'Opportunities'], ['T', 'Threats']].map(([k, t]) => `<div class="bk"><div class="l">${t}</div><ul style="margin-top:.4em;gap:.25em">${sw[k].slice(0, 3).map(([x, c]) => `<li style="font-size:.85em">${x.replace(/<b>|<\/b>/g, '').split('.')[0]} <b>(${esc(c)})</b></li>`).join('')}</ul></div>`).join('')}</div></div>${foot(9)}</div>` });
  const res = { approve: `RESOLVED that the Board approves an equity commitment of ${f.money(mR.equityIn, 1)} to Project Riverbend, released in two stages, subject to (1) a fixed-price construction contract within 2% of budget and (2) a 10-year rail-guest agreement at an arm's-length rate, with the loan capped at ${f.pct(rec.ltc, 0)} of cost.`, defer: 'RESOLVED that the Board defers a decision and asks management to return with the independent market study, a signed fixed-price bid and the draft rail agreement.', decline: 'RESOLVED that the Board declines Project Riverbend and releases the land option.' };
  S.push({ t: 'Decision', html: `<div class="slide"><div class="sh"><div class="kick">Decision requested</div><h2>Approve, defer or decline</h2></div>
    <div class="sb"><div class="cols"><div><ul><li><b>Stage 1, now:</b> land option, design and permits (${f.money(mR.land + mR.soft * 0.4, 1)}).</li><li><b>Stage 2, at fixed price:</b> construction capital, only once both conditions are met.</li><li><b>Reporting:</b> monthly cost-to-complete during construction; after opening, quarterly occupancy, rate, margin and debt cover against this plan.</li><li><b>Kill switch:</b> if the fixed-price bid comes in more than 8% over budget, return to the Board.</li></ul></div>
      <div><div class="vote noprint">${['approve', 'defer', 'decline'].map(v => `<button data-vote="${v}" class="${v} ${state.vote === v ? 'on' : ''}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div>
      <div class="ask" style="margin-top:1em;font-size:.95em;font-weight:500" id="resol">${state.vote ? esc(res[state.vote]) : 'Choose an option to see the draft resolution.'}</div></div></div></div>${foot(10)}</div>`,
    bind: el => $$('[data-vote]', el).forEach(b => b.addEventListener('click', () => { state.vote = b.dataset.vote; store.set('vote', state.vote); $$('[data-vote]', el).forEach(x => x.classList.toggle('on', x === b)); $('#resol', el).textContent = res[state.vote]; })) });
  return S;
}
function pageBoard() {
  const S = slides();
  state.slide = Math.min(state.slide, S.length - 1);
  return {
    html: head('board', 'The board paper',
      'Everything on the previous pages, cut to ten slides for directors who have fifteen minutes. Live: change the inputs or the deal structure and the slides follow.',
      ['Should the board approve, defer or decline, and on what terms?', 'Presents the recommendation first, then the evidence, the risks and a draft resolution.', 'Directors decide; the analyst\'s job is to make the decision clear, the trade-offs visible and the conditions specific.']) + `
      <div class="deck-bar noprint"><button class="btn" id="prev" aria-label="Previous slide">${ico('left')}</button><span class="count" id="count"></span><button class="btn" id="next" aria-label="Next slide">${ico('right')}</button>
        <button class="btn" id="full">${ico('full')}Present</button><button class="btn" id="print">${ico('print')}Save as PDF</button><span class="small mut">Arrow keys move between slides.</span></div>
      <div class="thumbs noprint" id="thumbs">${S.map((s, i) => `<button data-s="${i}">${i + 1}. ${esc(s.t)}</button>`).join('')}</div>
      <div id="deck"><div class="stage-wrap" id="stage"></div></div>
      <div class="print-all" id="print-all"></div>
      ${pager('board')}`,
    mount() {
      const show = () => {
        const s = S[state.slide];
        $('#stage').innerHTML = s.html;
        $('#count').textContent = `${state.slide + 1} / ${S.length}`;
        $$('#thumbs button').forEach((b, i) => b.classList.toggle('on', i === state.slide));
        if (s.draw) s.draw($('#stage')); if (s.bind) s.bind($('#stage'));
      };
      this._show = show;
      $('#prev').addEventListener('click', () => { state.slide = Math.max(0, state.slide - 1); show(); });
      $('#next').addEventListener('click', () => { state.slide = Math.min(S.length - 1, state.slide + 1); show(); });
      $$('#thumbs button').forEach(b => b.addEventListener('click', () => { state.slide = +b.dataset.s; show(); }));
      keyHandler = e => {
        if (e.target.closest('input,select,textarea')) return;
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || (e.key === ' ' && $('#deck').classList.contains('deck-full'))) { e.preventDefault(); state.slide = Math.min(S.length - 1, state.slide + 1); show(); }
        if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); state.slide = Math.max(0, state.slide - 1); show(); }
        if (e.key === 'Escape' && $('#deck').classList.contains('deck-full')) exitFull();
      };
      const exitFull = () => { $('#deck').classList.remove('deck-full'); $('.exit')?.remove(); show(); };
      $('#full').addEventListener('click', () => {
        const d = $('#deck'); d.classList.add('deck-full');
        const x = document.createElement('button'); x.className = 'btn exit'; x.textContent = 'Exit (Esc)'; x.onclick = exitFull; document.body.appendChild(x);
        show();
      });
      $('#print').addEventListener('click', () => {
        const pa = $('#print-all'); pa.innerHTML = S.map((s, i) => `<div data-p="${i}">${s.html}</div>`).join('');
        S.forEach((s, i) => { const el = pa.querySelector(`[data-p="${i}"]`); if (s.draw) s.draw(el); });
        setTimeout(() => window.print(), 60);
      });
    },
    draw() { this._show && this._show(); },
  };
}
let keyHandler = null;

// ---------- about ----------
function pageAbout() {
  const CMP = [
    ['Wrote the business plan for a new distributed-solar business unit and took it to EDP\'s Executive Board', 'A full investment paper for a new hotel, ending in a board resolution'],
    ['IRR and NPV against the cost of equity, by product and customer segment', 'Project and equity IRR and NPV against two hurdles'],
    ['IRR sensitivity to capex, tariff and the USD exchange rate', 'Tornado, spider, two-way grid and break-even for nine inputs'],
    ['Sources and uses with leverage limits and development-bank funding rules', 'Sources and uses, loan-to-cost lever, debt-cover tests'],
    ['A register of 52 risks with mitigations', 'Eleven risks, each priced in IRR points, with owners'],
    ['Phased rollout: R&D project, then a pilot city, then scale', 'Two-stage capital release with a kill switch'],
    ['Board approved entry into distributed solar on 5 Feb 2016 and ordered the pilot', 'Draft resolution with approve / defer / decline'],
  ];
  const TL = [
    ['2020 – now', 'Financial Director and investor, Barbi (family business, high-end homes, Brazil)', 'Land and project development economics, cash flow planning and unit pricing for a real-estate developer, the same questions Invictus asks of a property.'],
    ['2017 – now', 'Independent systematic trader, own capital', 'Runs more than 20 live strategies in Canadian, US and Brazilian equities and ETFs. Uses Monte Carlo resampling and walk-forward tests to size risk before capital goes in. In markets since February 2009.'],
    ['2014 – 2017', 'EDP Energias do Brasil: Distributed Generation Engineer, EDP Solar', 'Led the launch of EDP Solar, a new business unit, as Brazil\'s net-metering rules opened the market. Wrote the founding business plan, took it to the Executive Board, built the unit to its first customers, and managed an R&D project on solar plus battery storage.'],
    ['2014', 'EDP: Energy Trader', 'Traded and managed the risk of a $2B book of bilateral power contracts on Brazil\'s free market.'],
    ['2009 – 2014', 'BSc Electrical Engineering, UFMG, with an exchange year at Howard University', 'Howard courses in financial modelling and analysis, business and international finance, engineering economics. Thesis: feasibility of grid-connected distributed generation, compared on NPV, IRR and payback.'],
    ['May 2027', 'Level I Candidate in the CFA Program', 'Registered for the May 2027 exam.'],
  ];
  return {
    html: `<div class="head"><div class="eyebrow">About · who built this</div><h1>Tiago Costa</h1>
      <p class="lead">Investment analysis and capital allocation, from both sides of the table. He has written a business plan that a board approved, run the finance of a family real-estate business, and managed his own capital for nine years, judged every day by what it does with real money.</p></div>
      <div class="kpis">${kpi('EDP Solar', 'Board-approved', 'business plan, Feb 2016', 'hero')}${kpi('Family real estate', 'Since 2020', 'Financial Director, Barbi')}${kpi('Own capital', '20+ strategies', 'systematic, since 2017')}${kpi('Based in', 'Waterloo, ON', 'Ontario, an hour from Toronto', 'sage')}</div>
      <section class="sec"><div class="sec-h"><div><h2>EDP Solar, 2015–16: the same workflow, for real</h2><p>The closest thing in his career to this role. He was the analyst who built the case and took it to the Executive Board.</p></div></div>
        <div class="compare"><div class="h">At EDP Solar</div><div class="h">In this case study</div>${CMP.map(([a, b]) => `<div>${esc(a)}</div><div>${esc(b)}</div>`).join('')}</div>
        <p class="small mut" style="margin-top:8px">EDP's internal figures stay confidential: nothing on this page quotes its projections.</p></section>
      <div class="grid g21 sec">
        <div class="card"><h2>Career</h2><div class="timeline">${TL.map(([w, t, p]) => `<div class="tl"><div class="when">${w}</div><div><h3>${esc(t)}</h3><p>${esc(p)}</p></div></div>`).join('')}</div></div>
        <div><div class="card"><h2>Why Major Rock</h2><p>A family office with permanent capital makes decisions the way he has made them with his own: long horizon, low debt, owner's view of cash rather than accounting proxies.</p><p>Real estate, private businesses and hospitality are where his background lands: project finance from EDP, development economics from Barbi, risk discipline from trading.</p></div>
          <div class="card"><h2>About this app</h2><p>He built it himself, as a static site with no libraries: a ten-year model, a correlated Monte Carlo engine and hand-drawn charts, with the engine covered by automated tests. It was written with an AI coding agent working under those tests.</p><p>Any part can be adapted to a real opportunity: the inputs, the structure, the deck template.</p>
            <p style="margin-top:12px"><a class="btn pri" href="https://www.linkedin.com/in/tiagonbc">LinkedIn profile ${ico('arrow')}</a></p></div></div>
      </div>
      <div class="pager"><a href="#/board"><small>← Step 8</small><span>Board presentation</span></a><a class="next" href="#/"><small>Back to</small><span>Overview</span></a></div>`,
  };
}

// ---------- shell ----------
const ROUTES = { '': pageHome, screen: pageScreen, model: pageModel, inputs: pageInputs, simulate: pageSimulate, sensitivity: pageSensitivity, risks: pageRisks, swot: pageSwot, board: pageBoard, about: pageAbout };
let current = null;
function nav(id) {
  $('#steps').innerHTML = `<div class="steps-in">${STEPS.map((s, i) => `<a class="step ${s.id === id ? 'on' : ''} ${state.seen.has(s.id) ? 'seen' : ''}" href="#/${s.id}" ${s.id === id ? 'aria-current="page"' : ''}><span class="n">${i + 1}</span><span class="si">${ico(s.icon)}</span><span class="lbl">${esc(s.title)}</span></a>`).join('')}</div>`;
  $$('.top-links a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#/' + id || (id === '' && a.getAttribute('href') === '#/')));
}
const XL = {
  '': ['Summary!B2', '=IF(AND(MEDIAN(IRR_Equity)>=Hurdle, P_Loss<=30%), "Approve", "Revise")', () => decide(recommended(state.lv)).verdict],
  screen: ['Screen!D4', '=COUNTIFS(Scorecard[Result], "Strong")', () => '2 of 7 tests strong'],
  model: ['Model!N48', '=IRR(Equity_CF[2027]:Equity_CF[2038])', () => f.pct(det(state.lv).irrE)],
  inputs: ['Inputs!C5', '=NORM.INV(RAND(), ADR_Mean, ADR_SD)', () => '$' + E.dist.base(inputBy('adr').d)],
  simulate: ['Trials!B5004', '=PERCENTILE.INC(Trials[NPV], 0.5)', () => f.money(stats(state.lv, 'npvU').p50, 1)],
  sensitivity: ['Sens!C4', '{=TABLE(ADR, Occupancy)}', () => '9 × 7 grid'],
  risks: ['Risks!H3', '=IRR_Base - IRR_Stressed', () => '11 risks priced'],
  swot: ['SWOT!B2', '=XLOOKUP("S", SWOT[Type], SWOT[Point])', () => '16 points'],
  board: ['Board!A1', '=Deck!Resolution', () => 'Slide ' + (state.slide + 1) + ' of 10'],
  about: ['About!A1', '=HYPERLINK("linkedin.com/in/tiagonbc", "Tiago Costa")', () => 'Tiago Costa'],
};
function chrome(id) {
  const pick = $('#lookpick');
  if (pick) {
    pick.innerHTML = Object.entries(LOOKS).map(([k, L]) => `<option value="${k}" ${k === state.look ? 'selected' : ''}>${esc(L.label)}</option>`).join('');
    pick.onchange = () => { applyLook(pick.value); render(true); };
  }
  const x = XL[id] || XL[''];
  const cols = 'ABCDEFGHIJKLMNOPQRSTU'.split('');
  $('#xlbar').innerHTML = `<div class="xl-rib"><span class="xl-file">Project_Riverbend_IC_Model.xlsx</span>${['File', 'Home', 'Insert', 'Page Layout', 'Formulas', 'Data', 'Review', 'View'].map((t, k) => `<span class="${k === 4 ? 'on' : ''}">${t}</span>`).join('')}</div>
    <div class="xl-fx"><span class="xl-name">${esc(x[0])}</span><span class="xl-f">fx</span><span class="xl-formula">${esc(x[1])}</span><span class="xl-val">= ${esc(x[2]())}</span><span class="xl-key"><i class="in">123</i> input <i>123</i> formula</span></div>
    <div class="xl-cols"><span class="xl-corner"></span>${cols.map(c => `<span>${c}</span>`).join('')}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-look]');
  if (!b || !LOOKS[b.dataset.look]) return;
  applyLook(b.dataset.look); render(true);
});
function render(keepScroll = false) {
  const id = (location.hash.replace(/^#\/?/, '').split('?')[0]) || '';
  const fn = ROUTES[id] || pageHome;
  const y = window.scrollY;
  keyHandler = null;
  if (STEPS.some(s => s.id === id)) { state.seen.add(id); store.set('seen', [...state.seen]); }
  nav(id);
  chrome(id);
  const main = $('#main');
  current = fn();
  main.innerHTML = current.html;
  document.title = (id ? (STEPS.find(s => s.id === id)?.long || (id === 'about' ? 'About Tiago Costa' : '')) + ' · ' : '') + 'Investment Case Studio';
  current.mount && current.mount();
  current.draw && current.draw();
  if (keepScroll) window.scrollTo(0, y); else { window.scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
window.addEventListener('hashchange', () => { if (state.manual?.timer) clearInterval(state.manual.timer); render(); });
document.addEventListener('keydown', e => keyHandler && keyHandler(e));
let rz, lastW = window.innerWidth;
window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (Math.abs(window.innerWidth - lastW) > 8) { lastW = window.innerWidth; current?.draw && current.draw(); } }, 160); });
render();
