# Investment Case Studio

A worked investment case for a family office, built as a work sample by Tiago Costa.

**Project Riverbend** is a hypothetical 150-room hotel development in Kamloops, BC. The app walks it through the eight steps an investment analyst follows before a board decision:

1. **Screen**: mandate fit, public market facts, and the pipeline of ideas it competes with
2. **Model**: budget, sources and uses, a ten-year pro forma, loan schedule, project and equity IRR, NPV, debt cover
3. **Inputs**: a probability distribution for each of nine assumptions, with correlations (Gaussian copula)
4. **Simulate**: Monte Carlo, shown one trial at a time and then as 5,000 trials, with NPV and IRR distributions
5. **Sensitivity**: tornado, spider, two-way grid, variance share and break-even
6. **Risks**: a register in which each risk is priced in IRR points, with owners and mitigations; opportunities
7. **SWOT**: each point backed by a model figure or a public fact, plus TOWS strategies
8. **Board**: a 10-slide investment committee paper with a draft resolution (prints to PDF)

It opens in the **Benchmarked IC memo** design; a Design picker (or `?look=original|modern|excel|bench` in the link) switches to the original, modern dashboard or Excel workbook designs.

Every figure for the project is invented. Public facts are cited where used. Not affiliated with Major Rock or any of its companies.

## Run it

It is a static site with no dependencies. Serve `docs/` with any web server:

```
python -m http.server 8801 --directory docs
```

## Tests

```
node --test tests/engine.test.mjs
```

The engine (`docs/assets/engine.js`) is covered by 19 tests: IRR and NPV, distributions, sources equal uses, loan repayment, monotonic responses, seeded repeatability, achieved correlations, break-evens, and the decision rule.
