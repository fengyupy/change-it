const { test, expect } = require('playwright/test');
const { capture } = require('./helpers');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test('A11Y-001 form semantics and live feedback', async ({ page }) => {
  const semantics = await page.evaluate(() => {
    const inputs = Array.from(document.querySelectorAll('input'));
    const fields = inputs.filter(input => input.hasAttribute('aria-describedby')).map(input => {
      const errorId = input.getAttribute('aria-describedby');
      const error = errorId ? document.getElementById(errorId) : null;
      return {
        id: input.id,
        labelCount: input.labels.length,
        errorId,
        errorExists: Boolean(error),
        errorLive: error ? error.getAttribute('aria-live') : null,
      };
    });
    const formStatus = document.querySelector('#form-status');
    const toast = document.querySelector('#toast');
    return {
      fields,
      formStatusRole: formStatus.getAttribute('role'),
      formStatusLive: formStatus.getAttribute('aria-live'),
      toastRole: toast.getAttribute('role'),
      toastLive: toast.getAttribute('aria-live'),
    };
  });
  for (const field of semantics.fields) {
    expect(field.labelCount).toBeGreaterThan(0);
    expect(field.errorExists).toBe(true);
  }
  expect(semantics.formStatusRole).toBe('status');
  expect(semantics.formStatusLive).toBe('polite');
  expect(semantics.toastRole).toBe('status');
  expect(semantics.toastLive).toBe('polite');

  await page.locator('#login-button').click();
  await expect(page.locator('#account')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#password')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#account-error')).toBeVisible();
  await expect(page.locator('#password-error')).toBeVisible();

  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456');
  await page.locator('#login-button').click();
  await expect(page.locator('#login-button')).toHaveAttribute('aria-busy', 'true');
  await page.waitForTimeout(950);
  await expect(page.locator('#form-status')).toContainText('前端校验通过');
});

test('A11Y-002 keyboard main flow and visible focus', async ({ page }, testInfo) => {
  await page.evaluate(() => document.body.focus());
  let accountFocused = false;
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    const id = await page.evaluate(() => document.activeElement?.id);
    if (id === 'account') {
      accountFocused = true;
      break;
    }
  }
  expect(accountFocused).toBe(true);
  const focusVisible = await page.evaluate(() => ({
    matches: document.activeElement.matches(':focus-visible'),
    boxShadow: getComputedStyle(document.activeElement).boxShadow,
  }));
  expect(focusVisible.matches).toBe(true);
  expect(focusVisible.boxShadow).not.toBe('none');

  await page.keyboard.type('explorer@example.com');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('password');
  await page.keyboard.type('123456');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement?.id)).toBe('password-toggle');
  await page.keyboard.press('Enter');
  await expect(page.locator('#password')).toHaveAttribute('type', 'text');

  await page.locator('#server-trigger').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#server-dialog')).toBeVisible();
  await page.locator('#server-dialog .server-option').nth(1).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#selected-server')).toHaveText('星港 02 · 欧洲');

  await page.locator('#remember').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#remember')).toBeChecked();

  await page.locator('#login-button').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#form-status')).toContainText('前端校验通过');
  await capture(page, testInfo, 'a11y-002-keyboard');
});

test('A11Y-003 modal focus trap and focus return', async ({ page }) => {
  await page.locator('#server-trigger').click();
  await expect(page.locator('#server-dialog')).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => Boolean(document.activeElement?.closest('#server-dialog')));
    expect(inside).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#server-dialog')).toBeHidden();
  await expect(page.locator('#server-trigger')).toBeFocused();

  await page.locator('#forgot-button').click();
  await expect(page.locator('#forgot-dialog')).toBeVisible();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    const inside = await page.evaluate(() => Boolean(document.activeElement?.closest('#forgot-dialog')));
    expect(inside).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('#forgot-dialog')).toBeHidden();
  await expect(page.locator('#forgot-button')).toBeFocused();
});

test('A11Y-004 reduced motion is honored', async ({ page }, testInfo) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  await expect(page.getByRole('heading', { name: '星渊回响' })).toBeVisible();
  const reduce = await page.evaluate(() => ({
    media: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    sceneDuration: getComputedStyle(document.querySelector('.scene-art')).animationDuration,
    transitionDuration: getComputedStyle(document.querySelector('.input')).transitionDuration,
  }));
  expect(reduce.media).toBe(true);
  expect(parseFloat(reduce.sceneDuration)).toBeLessThanOrEqual(0.02);
  expect(parseFloat(reduce.transitionDuration)).toBeLessThanOrEqual(0.02);
  await capture(page, testInfo, 'a11y-004-reduced-motion');

  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.reload();
  const normal = await page.evaluate(() => ({
    media: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    sceneDuration: getComputedStyle(document.querySelector('.scene-art')).animationDuration,
  }));
  expect(normal.media).toBe(false);
  expect(parseFloat(normal.sceneDuration)).toBeGreaterThan(0.02);
});

test('A11Y-005 zoom, reflow, and touch targets', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const controls = await page.evaluate(() => {
    const selectors = [
      '#account', '#password', '#password-toggle', '#server-trigger', '.checkbox-label',
      '#forgot-button', '#login-button', '#guest-button',
    ];
    return selectors.map(selector => {
      const el = document.querySelector(selector);
      const rect = el.getBoundingClientRect();
      return { selector, height: rect.height, width: rect.width };
    });
  });
  for (const control of controls) {
    expect(control.height).toBeGreaterThanOrEqual(44);
  }
  for (const selector of ['#account', '#password', '#login-button']) {
    const control = controls.find(item => item.selector === selector);
    expect(control.height).toBeGreaterThanOrEqual(52);
  }

  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    body: document.body.scrollWidth - document.body.clientWidth,
  }));
  expect(Math.max(overflow.doc, overflow.body)).toBeLessThanOrEqual(1);
  await capture(page, testInfo, 'a11y-005-touch-targets');

  await page.setViewportSize({ width: 720, height: 450 });
  const shortOverflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(shortOverflow).toBeLessThanOrEqual(1);
  await page.locator('#login-button').scrollIntoViewIfNeeded();
  await expect(page.locator('#login-button')).toBeVisible();
});
