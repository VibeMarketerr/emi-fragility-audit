# EMI Fragility Audit

Stress-test an EMI against a pay cut, a job gap and a salary reset instead of today's salary.

[![CI](https://github.com/VibeMarketerr/emi-fragility-audit/actions/workflows/ci.yml/badge.svg)](https://github.com/VibeMarketerr/emi-fragility-audit/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**[Live demo](https://vibemarketerr.github.io/emi-fragility-audit/)**

![EMI Fragility Audit with a ₹50,000 EMI on a ₹1,00,000 salary, a fragile verdict and a savings curve that runs out in month 19](docs/screenshot.png)

## The idea

Most EMI calculations test against current salary, current expenses and current lifestyle. That is a snapshot, not a stress test. It quietly assumes uninterrupted employment, a stable industry, steady progression and an exit you get to time.

An EMI prices certainty, not probability. So this tool asks a different question: what happens if your career goes through a fragile phase for 12 to 24 months? It runs your numbers through four shocks, shows the verdict next to what the snapshot would have said, and plots your savings month by month so you can see the month they run out.

It does not tell you what to buy. It tells you whether your EMI fits the volatility of your career, not the optimistic version of it.

## From essay to tool

The product is a direct translation of a written framework. Each claim in the essay became a test.

| The essay says an EMI passes only if it... | Feature |
| --- | --- |
| survives a pay cut without lifestyle collapse | **Pay cut** test: EMI share and monthly surplus on reduced income |
| allows job switches without panic timing | **Decision freedom** test: can savings fund the search you want |
| does not force liquidation decisions | **Job gap** test: how much you would have to sell or borrow |
| survives a career reset, not just a bad quarter | **Salary reset** test: the same EMI on a realistic floor salary |
| "requires everything to go right" is fragile | One failed test caps the verdict at *stressed*; the snapshot-versus-stress line shows how far today's numbers flatter you |

## Run it

Needs Node 20 or newer. There are no dependencies to install.

```bash
npm start        # serve the app at http://localhost:4173
npm test         # run the unit tests (node:test)
npm run build    # write the deployable site to dist/
```

The app uses ES modules, which browsers will not load from `file://`, so open it through `npm start` rather than double-clicking `index.html`.

## How it works

Four tests, each classed as resilient, stressed or fragile, then combined into one verdict.

| Test | Question | Fragile when |
| --- | --- | --- |
| Pay cut | Does the EMI hold on reduced income? | EMI takes 50% or more of it, or a deficit empties savings within 12 months |
| Job gap | Do savings cover the months with no income? | The gap needs more than your cover |
| Salary reset | Does the EMI hold on a floor salary? | EMI takes 50% or more of it, or a deficit empties savings within 24 months |
| Decision freedom | Can you search without taking the first offer? | The search you want costs more than your savings |

The full model, every formula and the reasoning behind each threshold are in [docs/METHODOLOGY.md](docs/METHODOLOGY.md).

## Engineering notes

- **Logic apart from the interface.** `src/scoring.js` is pure functions with no DOM access. Everything the page says is derived there, which is what makes it testable.
- **Content as data.** Every sentence the tool shows lives in `src/copy.js`, so changing the voice never touches the scoring rules.
- **Tests that pin behaviour, not just values.** Beyond worked examples, there are property tests: raising the EMI never improves the verdict, and adding savings never worsens it. Another test asserts that three strong results cannot hide one fragile one. A copy test feeds extreme inputs through every sentence to make sure none prints `NaN` or `undefined`.
- **Private by construction.** No backend, no analytics, no third-party requests. Fonts are self-hosted. Share links keep your numbers in the URL fragment (`#emi=60000`), which browsers never send to a server.
- **No framework, no bundler, no runtime dependencies.** The build script only copies files and resolves two placeholder tokens (`__SITE_URL__`, `__REPO_URL__`), so the same source deploys under any GitHub account or custom domain.
- **Accessible.** Real labels on every input, keyboard-reachable controls with visible focus, a text summary for the chart, light and dark themes, and reduced-motion support.
- **Built to be shared.** Open Graph and Twitter cards, JSON-LD, canonical URL, sitemap and robots are in place. The share image is rendered from the real model by `assets/og-card.html`, so it cannot drift from the product.
- **CI and deploy.** GitHub Actions runs the tests on Node 20 and 22, then builds and publishes to GitHub Pages.

## Project layout

```
index.html            page structure, SEO and share metadata
styles.css            design tokens and layout (light and dark)
src/
  scoring.js          the model: tests, verdict, month-by-month simulation
  copy.js             every sentence the tool shows
  examples.js         the one-click example cases
  format.js           Indian digit grouping, lakh and crore shorthand
  state.js            share-link encoding and decoding
  app.js              DOM wiring and the SVG stress curve
test/                 node:test suites
scripts/              build, dev server, placeholder tokens
assets/               fonts, favicon, share image and its source
docs/                 methodology, launch kit, screenshot
.github/workflows/    CI and Pages deploy
```

## Change the rules

Every threshold is in `DEFAULT_THRESHOLDS` at the top of `src/scoring.js`. If you think 35% is too generous or a 12 month phase too short, change the number and run `npm test`; the tests that pin the defaults will tell you what moved.

## Deploy

1. Push to GitHub.
2. In **Settings, Pages**, set the source to **GitHub Actions**.
3. Push to `main`. The workflow builds with your account's URLs filled in.

## Limits

This is a rules-of-thumb model, not financial advice. It ignores inflation, floating-rate resets, tax effects, step-ups in pay, severance, one-off expenses and the fact that some savings are slower to sell than others. See [the methodology](docs/METHODOLOGY.md#what-the-model-leaves-out).

## Licence

MIT, see [LICENSE](LICENSE). The bundled fonts, Archivo and IBM Plex Mono, are licensed under the SIL Open Font License; their licence texts are in `assets/fonts/`.
