# Financial Freedom Dashboard

[![CI](https://github.com/kimjiwook0129/financial-freedom.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/kimjiwook0129/financial-freedom.github.io/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

**English** | [한국어](README.ko.md)

Projects your net worth year by year and estimates the age at which you can stop working.

**[Open the dashboard →](https://kimjiwook0129.github.io/financial-freedom.github.io/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dashboard-dark.png">
  <img src="docs/images/dashboard-light.png" alt="Inputs on the left; on the right, a financial freedom age of 54 above net worth and income charts">
</picture>

## Features

- **Projection:** net worth, income and expenses for every year up to your life expectancy, each with its own growth rate
- **Milestones:** retirement, financial freedom and asset depletion marked on the charts
- **Exact values:** press and drag on a chart to read any year
- **Two languages, two currencies:** Korean or English, KRW or USD, switched independently
- **Private:** everything is calculated in the browser; your numbers are never stored or sent

## How the projection works

Each year, starting from your current age:

1. Net worth grows by the annual return. Debt does not grow.
2. Income is added until the retirement age.
3. Expenses are subtracted.
4. Income and expenses grow by their own rates.

**Financial freedom age** is the first age from which net worth alone covers all expenses up to your life expectancy. If the projection ends below zero, the dashboard shows the **asset depletion age** instead.

Amounts are nominal and after tax. The KRW/USD switch uses a flat 1,000:1 ratio for convenience, not a live exchange rate.

## Development

Requires Node.js 22.23.4 or later.

```bash
npm install
npm run dev       # http://localhost:4321/financial-freedom.github.io/
npm test          # unit tests
npm run test:e2e  # browser tests, against the output of `npm run build`
```

[SETUP.md](SETUP.md) covers the full setup, deployment and the optional worker.

Built with [Astro](https://astro.build/), [Tailwind CSS](https://tailwindcss.com/), [Chart.js](https://www.chartjs.org/) and [Pretendard](https://github.com/orioncactus/pretendard). Tested with [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/) and [axe](https://github.com/dequelabs/axe-core).

## Acknowledgements

Inspired by [mickeyhkim.github.io/c](https://mickeyhkim.github.io/c/).

## License

[MIT](LICENSE) © 2026 [kimjiwook0129](https://github.com/kimjiwook0129)
