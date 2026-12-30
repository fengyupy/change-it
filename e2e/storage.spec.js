const { test, expect } = require('playwright/test');

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
});

test('REM-001 remember account and restore after refresh', async ({ page }) => {
  await page.locator('#account').fill('  explorer@example.com  ');
  await page.locator('#password').fill('123456');
  await page.locator('label[for="remember"]').click();
  await page.locator('#login-button').click();
  await page.waitForTimeout(950);
  const saved = await page.evaluate(() => ({
    keys: Object.keys(localStorage),
    value: localStorage.getItem('echoes-demo-account'),
  }));
  expect(saved.keys).toEqual(['echoes-demo-account']);
  expect(saved.value).toBe('explorer@example.com');

  await page.goto('/');
  await expect(page.locator('#account')).toHaveValue('explorer@example.com');
  await expect(page.locator('#remember')).toBeChecked();
  await expect(page.locator('#password')).toHaveValue('');
});

test('REM-002 do not remember account', async ({ page }) => {
  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456');
  await page.locator('#login-button').click();
  await page.waitForTimeout(950);
  expect(await page.evaluate(() => localStorage.getItem('echoes-demo-account'))).toBeNull();

  await page.goto('/');
  await expect(page.locator('#account')).toHaveValue('');
  await expect(page.locator('#remember')).not.toBeChecked();
  await expect(page.locator('#password')).toHaveValue('');
});

test('REM-003 unchecking remember clears immediately', async ({ page }) => {
  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456');
  await page.locator('label[for="remember"]').click();
  await page.locator('#login-button').click();
  await page.waitForTimeout(950);
  await page.reload();
  await expect(page.locator('#remember')).toBeChecked();

  await page.locator('label[for="remember"]').click();
  expect(await page.evaluate(() => localStorage.getItem('echoes-demo-account'))).toBeNull();
  await page.goto('/');
  await expect(page.locator('#account')).toHaveValue('');
  await expect(page.locator('#remember')).not.toBeChecked();
});

test('REM-004 storage unavailable fallback', async ({ page }) => {
  await page.addInitScript(() => {
    const blockedStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => { throw new Error('blocked'); },
      clear: () => { throw new Error('blocked'); },
      key: () => { throw new Error('blocked'); },
    };
    Object.defineProperty(window, 'localStorage', { value: blockedStorage, configurable: true });
    Object.defineProperty(window, 'sessionStorage', { value: blockedStorage, configurable: true });
  });

  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: '星渊回响' })).toBeVisible();

  await page.locator('#account').fill('explorer@example.com');
  await page.locator('#password').fill('123456');
  await page.locator('label[for="remember"]').click();
  await page.locator('#login-button').click();
  await expect(page.locator('#toast')).toContainText('当前浏览器限制了本地存储；本次演示仍可继续。');
  await page.waitForTimeout(950);
  await expect(page.locator('#form-status')).toContainText('前端校验通过');
  await page.locator('label[for="remember"]').click();
  await page.waitForTimeout(100);
  expect(errors).toEqual([]);
});
