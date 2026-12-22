import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const summary = (page: Page, key: string) => page.locator(`[data-summary="${key}"]`);

let problems: string[];

test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(message.text());
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
});

test.afterEach(() => {
  expect(problems).toEqual([]);
});

test('opens with the default projection in Korean, KRW and dark mode', async ({ page }) => {
  await expect(page).toHaveTitle('경제적 자유 대시보드 | Financial Freedom Dashboard');
  await expect(page.locator('html')).toHaveClass('dark');
  await expect(summary(page, 'outcomeValue')).toHaveText('54세');
  await expect(summary(page, 'retirementValue')).toHaveText('2,217,511,348원');
  await expect(summary(page, 'targetValue')).toHaveText('3,136,827,607원');
  await expect(page.locator('#netWorthChart')).toHaveAttribute(
    'aria-label',
    '순자산: 30세 100,000,000원 → 80세 3,136,827,607원',
  );
});

test('recalculates as inputs change', async ({ page }) => {
  await page.fill('#annualExpense', '45000000');
  await page.fill('#retirementAge', '52');
  await expect(page.locator('#annualExpense')).toHaveValue('45,000,000');
  await expect(summary(page, 'outcomeLabel')).toHaveText('자산 소진 나이');
  await expect(summary(page, 'outcomeValue')).toHaveText('53세');
  await expect(summary(page, 'retirementLabel')).toHaveText('은퇴 시점 (52세) 순자산');
});

test('switches every label between Korean and English', async ({ page }) => {
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Financial Freedom Dashboard | 경제적 자유 대시보드');
  await expect(page.getByLabel('Annual Return')).toHaveValue('7.00');
  await expect(summary(page, 'outcomeValue')).toHaveText('Age 54');
  await expect(summary(page, 'retirementValue')).toHaveText('₩2,217,511,348');
  await expect(page.locator('main')).not.toContainText(/[가-힣]/);

  await page.getByRole('button', { name: '한국어' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko');
  await expect(summary(page, 'outcomeValue')).toHaveText('54세');
});

test('converts amounts between KRW and USD', async ({ page }) => {
  await page.getByRole('button', { name: 'USD' }).click();
  await expect(page.locator('#currentNetWorth')).toHaveValue('100,000.00');
  await expect(page.locator('#currentNetWorth')).toHaveAttribute('inputmode', 'decimal');
  await expect(summary(page, 'retirementValue')).toHaveText('$2,217,511.00');
  await page.getByRole('button', { name: 'USD' }).click();
  await expect(page.locator('#currentNetWorth')).toHaveValue('100,000.00');

  await page.getByRole('button', { name: 'KRW' }).click();
  await expect(page.locator('#currentNetWorth')).toHaveValue('100,000,000');
  await expect(summary(page, 'retirementValue')).toHaveText('2,217,511,348원');
});

test('explains invalid input and keeps the last result dimmed', async ({ page }) => {
  await page.fill('#retirementAge', '20');
  await expect(page.locator('#retirementAgeError')).toHaveText('현재 나이보다 커야 합니다');
  await expect(page.locator('#retirementAge')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#results')).toHaveAttribute('data-stale');
  await expect(summary(page, 'outcomeValue')).toHaveText('54세');

  await page.fill('#retirementAge', '60');
  await expect(page.locator('#retirementAgeError')).toBeHidden();
  await expect(page.locator('#results')).not.toHaveAttribute('data-stale');
});

test('follows language, currency and theme changes while an input is invalid', async ({ page }) => {
  const chart = page.locator('#netWorthChart');
  const pixels = () => chart.evaluate((el: HTMLCanvasElement) => el.toDataURL());
  await page.fill('#currentAge', '');
  await page.fill('#annualIncome', '1.5');

  await page.getByRole('button', { name: 'English' }).click();
  await expect(summary(page, 'outcomeValue')).toHaveText('Age 54');
  await expect(chart).toHaveAttribute('aria-label', /^Net Worth: Age 30/);

  // The dimmed result was calculated in KRW, so it must not turn into dollars.
  await page.getByRole('button', { name: 'USD' }).click();
  await expect(summary(page, 'retirementValue')).toHaveText('₩2,217,511,348');
  await expect(page.locator('#currentNetWorth')).toHaveValue('100,000.00');
  await expect(page.locator('#annualIncome')).toHaveValue('1.5');

  const dark = await pixels();
  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect.poll(pixels).not.toBe(dark);

  await page.fill('#currentAge', '30');
  await expect(page.locator('#results')).not.toHaveAttribute('data-stale');
  await expect(summary(page, 'retirementValue')).toHaveText(/^-?\$/);
});

test('groups digits without losing the caret', async ({ page }) => {
  const field = page.locator('#annualIncome');
  await field.fill('');
  await field.pressSequentially('1234567');
  await expect(field).toHaveValue('1,234,567');

  // Caret right after the first separator: Backspace removes the digit before it.
  await field.evaluate((el: HTMLInputElement) => el.setSelectionRange(2, 2));
  await field.press('Backspace');
  await expect(field).toHaveValue('234,567');

  // Caret right before the separator: Delete removes the digit after it.
  await field.evaluate((el: HTMLInputElement) => el.setSelectionRange(3, 3));
  await field.press('Delete');
  await expect(field).toHaveValue('23,467');
  await field.pressSequentially('9');
  await expect(field).toHaveValue('234,967');
});

test('toggles between dark and light', async ({ page }) => {
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const dark = await background();
  await page.getByRole('button', { name: '테마 전환' }).click();
  await expect(page.locator('html')).not.toHaveClass('dark');
  expect(await background()).not.toBe(dark);
});

test('shows chart values only while pressed', async ({ page }) => {
  await page.evaluate(() => document.fonts.ready);
  for (const id of ['netWorthChart', 'cashFlowChart']) {
    const canvas = page.locator(`#${id}`);
    await canvas.scrollIntoViewIfNeeded();
    const pixels = () => canvas.evaluate((el: HTMLCanvasElement) => el.toDataURL());
    const box = await canvas.boundingBox();
    if (!box) throw new Error(`${id} is not visible`);
    const at = (fraction: number) =>
      [box.x + box.width * fraction, box.y + box.height / 2] as const;
    const idle = await pixels();

    await page.mouse.move(...at(0.3));
    expect(await pixels()).toBe(idle);

    await page.mouse.down();
    await expect.poll(pixels).not.toBe(idle);
    await page.mouse.move(...at(0.6));
    await page.mouse.move(...at(0.5));
    const dragged = await pixels();
    await page.mouse.up();
    await expect.poll(pixels).toBe(idle);

    // Pressing straight at the same spot must match: dragging leaves nothing behind.
    await page.mouse.down();
    await expect.poll(pixels).toBe(dragged);
    await page.mouse.up();
  }
});

test('never scrolls sideways', async ({ page }) => {
  await page.getByRole('button', { name: 'English' }).click();
  await page.fill('#currentNetWorth', '999999999999');
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    // Charts resize a frame after the viewport does.
    await expect
      .poll(
        () =>
          page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        { message: `sideways overflow at ${width}px` },
      )
      .toBe(0);
  }
});

test('has no accessibility violations in either theme', async ({ page }) => {
  await page.fill('#retirementAge', '20');
  await page.fill('#retirementAge', '55');
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.getByRole('button', { name: '테마 전환' }).click();
  await page.waitForTimeout(300);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});
