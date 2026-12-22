# 경제적 자유 대시보드

[![CI](https://github.com/kimjiwook0129/financial-freedom.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/kimjiwook0129/financial-freedom.github.io/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[English](README.md) | **한국어**

순자산 추이를 연도별로 시뮬레이션해 일을 그만둘 수 있는 나이를 예측합니다.

**[대시보드 열기 →](https://kimjiwook0129.github.io/financial-freedom.github.io/)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/dashboard-ko-dark.png">
  <img src="docs/images/dashboard-ko-light.png" alt="왼쪽에는 입력 항목, 오른쪽에는 경제적 자유 달성 나이 54세와 순자산 및 수입·지출 차트">
</picture>

## 주요 기능

- **시뮬레이션:** 목표 수명까지 매년의 순자산, 수입, 지출을 각각의 증가율로 계산
- **주요 시점:** 은퇴, 경제적 자유, 자산 소진 시점을 차트에 표시
- **정확한 값:** 차트를 누른 채 드래그하면 원하는 연도의 값을 확인
- **언어와 통화:** 한국어/영어, 원화/달러를 각각 따로 전환
- **개인정보 보호:** 모든 계산은 브라우저에서 이루어지며 입력한 값을 저장하거나 전송하지 않음

## 계산 방식

현재 나이부터 매년 다음을 반복합니다.

1. 순자산이 연평균 수익률만큼 늘어납니다. 빚은 늘어나지 않습니다.
2. 은퇴 나이 전까지 수입을 더합니다.
3. 지출을 뺍니다.
4. 수입과 지출이 각각의 증가율만큼 늘어납니다.

**경제적 자유 달성 나이**는 그 시점의 순자산만으로 목표 수명까지의 모든 지출을 감당할 수 있는 첫 나이입니다. 마지막 순자산이 0보다 작으면 대신 **자산 소진 나이**를 보여줍니다.

금액은 세후 명목 금액입니다. 원화/달러 전환은 실제 환율이 아니라 편의를 위한 1,000:1 고정 비율입니다.

## 개발

Node.js 22.23.4 이상이 필요합니다.

```bash
npm install
npm run dev       # http://localhost:4321/financial-freedom.github.io/
npm test          # 단위 테스트
npm run test:e2e  # 브라우저 테스트 (`npm run build` 결과물 대상)
```

전체 설정, 배포, 선택 사항인 워커는 [SETUP.ko.md](SETUP.ko.md)를 참고하세요.

[Astro](https://astro.build/), [Tailwind CSS](https://tailwindcss.com/), [Chart.js](https://www.chartjs.org/), [Pretendard](https://github.com/orioncactus/pretendard)로 만들고 [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/), [axe](https://github.com/dequelabs/axe-core)로 테스트합니다.

## 감사의 말

[mickeyhkim.github.io/c](https://mickeyhkim.github.io/c/)에서 영감을 받았습니다.

## 라이선스

[MIT](LICENSE) © 2026 [kimjiwook0129](https://github.com/kimjiwook0129)
