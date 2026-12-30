const { test, expect } = require('playwright/test');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test('COMP-001 cross-browser feature compatibility', async ({ page }) => {
  const support = await page.evaluate(() => ({
    dialog: typeof HTMLDialogElement !== 'undefined',
    localStorage: (() => { try { return typeof window.localStorage !== 'undefined'; } catch (_) { return false; } })(),
    colorMix: CSS.supports('color', 'color-mix(in oklab, red 50%, transparent)'),
    dvh: CSS.supports('height', '100dvh'),
    reducedMotionQuery: typeof window.matchMedia === 'function',
    focusVisible: typeof CSS.supports === 'function' && CSS.supports('selector(input:focus-visible)'),
  }));
  expect(support.dialog).toBe(true);
  expect(support.localStorage).toBe(true);
  expect(support.colorMix).toBe(true);
  expect(support.dvh).toBe(true);
  expect(support.reducedMotionQuery).toBe(true);
  expect(support.focusVisible).toBe(true);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('#account')).toBeVisible();
  await expect(page.locator('#login-button')).toBeVisible();

  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456');
  await page.locator('#login-button').click();
  await page.waitForTimeout(950);
  await expect(page.locator('#form-status')).toContainText('前端校验通过');
});
